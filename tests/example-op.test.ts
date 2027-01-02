import { createHash, scrypt } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { equals } from "../generated/typescript/runtime.ts";
import { PkceRequirement } from "../generated/typescript/session.ts";
import {
  authorizeWithLogin, callback, clientName, codeOf, createAuthorization, createBrowser, createProvider, createRepeatedLogin, credentials, exchange, formBody, issuer, jsonOf,
  locationOf, loginCookieName, pageOf, password, textIn, userInfo, verifiedClaims,
} from "./support/example-op.ts";
import type { Browser, Provider } from "./support/example-op.ts";

vi.mock("node:crypto", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:crypto")>();
  return { ...original, scrypt: vi.fn(original.scrypt) };
});

const basic = (client: string, secret: string) => ({ authorization: `Basic ${Buffer.from(`${client}:${secret}`).toString("base64")}` });

const tokensOf = async (provider: Provider, code: string, verifier: string) =>
  jsonOf(await exchange(provider, { client_id: "public", code, code_verifier: verifier }));

const aliceHint = async (provider: Provider) => {
  const authorization = createAuthorization();
  const code = codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice"));
  return textIn(await tokensOf(provider, code, authorization.verifier), "id_token");
};

describe("認可コードフロー", () => {
  it("新規登録、同意、コードの交換、ID Token の検証、UserInfo まで完了する", async () => {
    const provider = createProvider();
    const browser = createBrowser(provider);
    const authorization = createAuthorization("basic", { prompt: "create" });

    const registration = await pageOf(await browser.open(authorization.parameters));
    expect([registration.status, registration.title]).toEqual([200, "アカウント登録"]);
    const consent = await pageOf(await browser.submit(registration, "register", { username: "alice", password }));
    expect([consent.status, consent.title]).toEqual([200, "情報提供の同意"]);
    const redirected = await browser.submit(consent, "consent");

    expect(redirected.status).toBe(303);
    const location = locationOf(redirected);
    expect(`${location.origin}${location.pathname}`).toBe("https://client.test/callback");
    expect(Object.fromEntries(location.searchParams)).toEqual({ from: "op", code: expect.any(String), state: authorization.state, iss: issuer });
    expect([...browser.cookies.keys()]).toEqual([loginCookieName]);

    const response = await exchange(provider, { code: codeOf(redirected), code_verifier: authorization.verifier }, basic("basic", credentials.basic));
    expect([response.status, response.headers.get("cache-control"), response.headers.get("pragma")]).toEqual([200, "no-store", "no-cache"]);
    const tokens = await jsonOf(response);
    expect([tokens.get("token_type"), tokens.get("expires_in"), tokens.get("scope")]).toEqual(["Bearer", 600, "openid profile"]);
    const claims = await verifiedClaims(provider, textIn(tokens, "id_token"));
    expect(Object.fromEntries(claims)).toEqual({
      iss: issuer, sub: expect.any(String), aud: "basic", iat: 1_800_000_000, exp: 1_800_003_600, auth_time: 1_800_000_000, nonce: authorization.nonce,
      acr: `${issuer}/acr/password`,
    });

    const info = await userInfo(provider, textIn(tokens, "access_token"));
    expect([info.status, info.headers.get("cache-control")]).toEqual([200, "no-store"]);
    expect(Object.fromEntries(await jsonOf(info))).toEqual({ sub: claims.get("sub"), preferred_username: "alice" });
    expect(provider.errors).toEqual([]);
  });

  it("POST の認可リクエストと、client_secret_post のクライアントを受け付ける", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const authorization = createAuthorization("post", { scope: "openid" });
    const login = await pageOf(await browser.openByPost(new URLSearchParams(authorization.parameters).toString(), issuer));
    const consent = await pageOf(await browser.submit(login, "login", { username: "alice", password }));
    const code = codeOf(await browser.submit(consent, "consent"));
    const tokens = await jsonOf(await exchange(provider, { client_id: "post", client_secret: credentials.post, code, code_verifier: authorization.verifier }));
    expect([...(await jsonOf(await userInfo(provider, textIn(tokens, "access_token")))).keys()]).toEqual(["sub"]);
  });

  it("登録内容に無い scope は、同意画面、トークン応答、UserInfo に含めない", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const authorization = createAuthorization("openid-only", { scope: "openid profile" });
    const login = await pageOf(await browser.open(authorization.parameters));
    const consent = await pageOf(await browser.submit(login, "login", { username: "alice", password }));
    expect([consent.body.includes("利用者の識別子"), consent.body.includes("プロフィール")]).toEqual([true, false]);
    const code = codeOf(await browser.submit(consent, "consent"));
    const tokens = await jsonOf(await exchange(provider, { client_id: "openid-only", code, code_verifier: authorization.verifier }));
    expect(tokens.get("scope")).toBe("openid");
    expect([...(await jsonOf(await userInfo(provider, textIn(tokens, "access_token")))).keys()]).toEqual(["sub"]);
    expect(provider.errors).toEqual([]);
  });

  it("ログイン済みで同意済みなら画面を表示せず、id_token_hint の利用者が一致するときだけ成功する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const first = createAuthorization();
    const tokens = await tokensOf(provider, codeOf(await authorizeWithLogin(browser, first, "alice")), first.verifier);
    const hint = textIn(tokens, "id_token");
    expect(locationOf(await browser.open(createAuthorization("public", { prompt: "none", id_token_hint: hint }).parameters)).searchParams.has("code")).toBe(true);
    const forged = `${hint.slice(0, hint.lastIndexOf("."))}.${Buffer.alloc(256).toString("base64url")}`;
    const rejected = await browser.open(createAuthorization("public", { prompt: "none", id_token_hint: forged }).parameters);
    expect(locationOf(rejected).searchParams.get("error")).toBe("invalid_request");
  });

  it("ログイン中の利用者が id_token_hint の利用者と異なれば、prompt=none は login_required を返す", async () => {
    const provider = createProvider(["alice", "bob"]);
    const hint = await aliceHint(provider);
    const browser = createBrowser(provider);
    await authorizeWithLogin(browser, createAuthorization(), "bob");
    expect(locationOf(await browser.open(createAuthorization("public", { prompt: "none" }).parameters)).searchParams.has("code")).toBe(true);

    const authorization = createAuthorization("public", { prompt: "none", id_token_hint: hint });
    const response = await browser.open(authorization.parameters);
    expect(response.status).toBe(303);
    expect(Object.fromEntries(locationOf(response).searchParams)).toEqual({ from: "op", error: "login_required", state: authorization.state, iss: issuer });
  });

  it("id_token_hint の利用者と異なる登録済みの利用者がログインすると、認可コードを発行せず login_required を返す", async () => {
    const provider = createProvider(["alice", "bob"]);
    const hint = await aliceHint(provider);
    codeOf(await authorizeWithLogin(createBrowser(provider), createAuthorization(), "bob"));
    const browser = createBrowser(provider);
    const authorization = createAuthorization("public", { prompt: "login", id_token_hint: hint });
    const login = await pageOf(await browser.open(authorization.parameters));
    const issued = provider.state().session.codes.size;
    const response = await browser.submit(login, "login", { username: "bob", password });

    expect(response.status).toBe(303);
    expect(Object.fromEntries(locationOf(response).searchParams)).toEqual({ from: "op", error: "login_required", state: authorization.state, iss: issuer });
    expect(provider.state().session.codes.size).toBe(issued);
  });

  it("2つのアカウントでログインしていれば、選択したアカウントで完了する", async () => {
    const provider = createProvider(["alice", "bob"]);
    const browser = createBrowser(provider);
    await authorizeWithLogin(browser, createAuthorization(), "alice");
    await authorizeWithLogin(browser, createAuthorization("public", { prompt: "login" }), "bob");
    const authorization = createAuthorization();
    const selection = await pageOf(await browser.open(authorization.parameters));
    expect(selection.title).toBe("アカウントの選択");
    const bob = selection.form("select-account").buttons.find(({ label }) => label === "bob");
    const redirected = await browser.submit(selection, "select-account", { account: bob?.value ?? "" });
    const tokens = await tokensOf(provider, codeOf(redirected), authorization.verifier);
    expect((await jsonOf(await userInfo(provider, textIn(tokens, "access_token")))).get("preferred_username")).toBe("bob");
  });

  it("prompt=none で未ログインなら login_required を返し、Cookie を設定しない", async () => {
    const provider = createProvider();
    const authorization = createAuthorization("public", { prompt: "none" });
    const response = await createBrowser(provider).open(authorization.parameters);
    expect(response.status).toBe(303);
    expect(Object.fromEntries(locationOf(response).searchParams)).toEqual({ from: "op", error: "login_required", state: authorization.state, iss: issuer });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("取り消しで access_denied を返す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const response = await browser.submit(login, "cancel");
    expect([response.status, locationOf(response).searchParams.get("error")]).toEqual([303, "access_denied"]);
    expect(browser.cookies.size).toBe(0);
  });
});

describe("認証の水準", () => {
  const configured = `${issuer}/acr/password`;

  it("ID Token の acr は、discovery の acr_values_supported と claims_supported に一致する", async () => {
    const provider = createProvider(["alice"]);
    const authorization = createAuthorization();
    const tokens = await tokensOf(provider, codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice")), authorization.verifier);
    const claims = await verifiedClaims(provider, textIn(tokens, "id_token"));
    const metadata = await jsonOf(await provider.handler(new Request(`${issuer}/.well-known/openid-configuration`)));
    expect(claims.get("acr")).toBe(configured);
    expect(metadata.get("acr_values_supported")).toEqual([configured]);
    expect(metadata.get("claims_supported")).toContain("acr");
  });

  it("設定の時刻より前にログインした利用者の ID Token は acr を含まず、ほかのクレームと署名の検証は acr がある場合と同じである", async () => {
    const provider = createProvider(["alice"], PkceRequirement.AllClients, undefined, undefined, undefined, 1_800_000_010);
    const authorization = createAuthorization();
    const tokens = await tokensOf(provider, codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice")), authorization.verifier);
    const claims = await verifiedClaims(provider, textIn(tokens, "id_token"));
    expect(Object.fromEntries(claims)).toEqual({
      iss: issuer, sub: expect.any(String), aud: "public", iat: 1_800_000_000, exp: 1_800_003_600, auth_time: 1_800_000_000, nonce: authorization.nonce,
    });
    const metadata = await jsonOf(await provider.handler(new Request(`${issuer}/.well-known/openid-configuration`)));
    expect(metadata.get("acr_values_supported")).toEqual([configured]);
  });

  it("acr_values に別の値を指定してもログインが成功し、prompt=none でも設定の値を返す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const acrOf = async (response: Response, verifier: string) =>
      (await verifiedClaims(provider, textIn(await tokensOf(provider, codeOf(response), verifier), "id_token"))).get("acr");
    const first = createAuthorization("public", { acr_values: "urn:example:other" });
    expect(await acrOf(await authorizeWithLogin(browser, first, "alice"), first.verifier)).toBe(configured);
    const silent = createAuthorization("public", { prompt: "none", acr_values: "urn:example:other" });
    expect(await acrOf(await browser.open(silent.parameters), silent.verifier)).toBe(configured);
  });
});

describe("ブラウザの Cookie", () => {
  it("ログインで Cookie の値を替え、古い値ではログインしていない扱いにする", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    await authorizeWithLogin(browser, createAuthorization(), "alice");
    const old = new Map(browser.cookies);

    const authorization = createAuthorization("public", { prompt: "login" });
    const login = await pageOf(await browser.open(authorization.parameters));
    const pending = new Map(browser.cookies);
    const redirected = await browser.submit(login, "login", { password });
    expect(redirected.status).toBe(303);
    expect((await tokensOf(provider, codeOf(redirected), authorization.verifier)).has("access_token")).toBe(true);
    expect(browser.cookies.get(loginCookieName)).not.toBe(old.get(loginCookieName));

    const errorWith = async (cookies: ReadonlyMap<string, string>) =>
      locationOf(await createBrowser(provider, cookies).open(createAuthorization("public", { prompt: "none" }).parameters)).searchParams.get("error");
    expect(await errorWith(old)).toBe("login_required");
    expect(await errorWith(browser.cookies)).toBeNull();
    const completed = createBrowser(provider, pending);
    expect((await pageOf(await completed.submit(login, "login", { password }))).title).toBe("エラー");
    expect([...completed.cookies.keys()]).toEqual([loginCookieName]);
  });

  it("同意の画面で古い Cookie の値を送ると、ログインの画面に戻る", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const authorization = createAuthorization("public", { prompt: "login consent" });
    await authorizeWithLogin(browser, createAuthorization(), "alice");
    const login = await pageOf(await browser.open(authorization.parameters));
    const old = new Map(browser.cookies);
    const consent = await pageOf(await browser.submit(login, "login", { password }));
    const answer = await pageOf(await createBrowser(provider, old).submit(consent, "consent"));
    expect(answer.title).toBe("ログイン");
    expect((await browser.submit(consent, "consent")).status).toBe(303);
  });

  it("Cookie の名前と属性を固定する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const opened = await browser.open(createAuthorization().parameters);
    expect(opened.headers.getSetCookie()).toEqual([expect.stringMatching(/^__Host-saniwa-req-[A-Za-z0-9_-]+=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600$/u)]);
    const loggedIn = await browser.submit(await pageOf(opened), "login", { username: "alice", password });
    expect(loggedIn.headers.getSetCookie()).toEqual([expect.stringMatching(/^__Host-saniwa-login=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax$/u)]);
  });

  it("2つのタブを交互に進めて、両方が完了する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const [left, right] = [createAuthorization("public"), createAuthorization("basic")];
    const leftLogin = await pageOf(await browser.open(left.parameters));
    const rightLogin = await pageOf(await browser.open(right.parameters));
    const leftConsent = await pageOf(await browser.submit(leftLogin, "login", { username: "alice", password }));
    const rightConsent = await pageOf(await browser.submit(rightLogin, "login", { username: "alice", password }));
    expect([rightConsent.title, rightConsent.notice]).toEqual(["情報提供の同意", "必要な手続きが変更されました。内容を確認してください。"]);
    const leftCode = codeOf(await browser.submit(leftConsent, "consent"));
    const rightCode = codeOf(await browser.submit(rightConsent, "consent"));
    expect((await exchange(provider, { client_id: "public", code: leftCode, code_verifier: left.verifier })).status).toBe(200);
    expect((await exchange(provider, { code: rightCode, code_verifier: right.verifier }, basic("basic", credentials.basic))).status).toBe(200);
  });

  it("別のブラウザの操作と、存在しないリクエストの操作に、同じ画面を返す", async () => {
    const provider = createProvider(["alice"]);
    const login = await pageOf(await createBrowser(provider).open(createAuthorization().parameters));
    const before = provider.state();
    const stranger = createBrowser(provider);
    const absent = `/interaction/${"A".repeat(22)}`;
    const account = { account: "x" };
    for (const [operation, sent] of [["login", {}], ["register", {}], ["select-account", account], ["consent", account], ["complete", account], ["complete", {}], ["cancel", {}]] as const) {
      const fields = formBody({ username: "alice", password, ...sent });
      const init = { ...fields, headers: { ...fields.headers, origin: issuer } };
      const other = await pageOf(await stranger.send(login.form("login").action.replace(/login$/u, operation), init));
      const unknown = await pageOf(await stranger.send(`${absent}/${operation}`, init));
      expect([other.status, other.title, other.headers.getSetCookie()]).toEqual([400, "エラー", []]);
      expect(other.body).toBe(unknown.body);
      expect([other.status, [...other.headers]]).toEqual([unknown.status, [...unknown.headers]]);
    }
    expect(equals(provider.state(), before)).toBe(true);
  });
});

describe("続行の確認", () => {
  const openedTwice = async ({ hinted } = { hinted: false }) => {
    const provider = createProvider(["alice", "bob"]);
    const first = createAuthorization();
    const firstTokens = await tokensOf(provider, codeOf(await authorizeWithLogin(createBrowser(provider), first, "alice")), first.verifier);
    const browser = createBrowser(provider);
    const authorization = createAuthorization("public", hinted ? { id_token_hint: textIn(firstTokens, "id_token") } : {});
    const left = await pageOf(await browser.open(createAuthorization().parameters));
    const right = await pageOf(await browser.open(authorization.parameters));
    expect((await browser.submit(left, "login", { username: "alice", password })).status).toBe(303);
    return { provider, browser, authorization, right };
  };

  const loginTwice = async (provider: Provider, browser: Browser, username: string) => {
    const opened = await pageOf(await browser.open(createAuthorization("basic", { prompt: "login" }).parameters));
    const account = opened.title === "アカウントの選択" ? opened.form("select-account").buttons.find(({ label }) => label === username) : undefined;
    const login = account === undefined ? opened : await pageOf(await browser.submit(opened, "select-account", { account: account.value }));
    await createBrowser(provider, browser.cookies).submit(login, "login", { username, password });
    expect((await pageOf(await browser.submit(login, "login", { username, password }))).title).toBe("情報提供の同意");
  };

  const usernameOf = async (provider: Provider, redirected: Response, verifier: string) => {
    const tokens = await tokensOf(provider, codeOf(redirected), verifier);
    return (await jsonOf(await userInfo(provider, textIn(tokens, "access_token")))).get("preferred_username");
  };

  it("確認の画面を開いている間に対象のアカウントが替わると、認可コードを返さず、新しい対象で確認の画面を返す", async () => {
    const { provider, browser, authorization, right } = await openedTwice();
    await authorizeWithLogin(createBrowser(provider), createAuthorization(), "bob");
    const alice = await pageOf(await browser.submit(right, "login", { username: "alice", password: "wrong password" }));
    expect(alice.body).toContain("<dd>alice</dd>");
    await loginTwice(provider, browser, "bob");
    const before = provider.state();
    const response = await browser.submit(alice, "complete");
    expect(response.headers.get("location")).toBeNull();
    const bob = await pageOf(response);
    expect([bob.status, bob.title]).toEqual([200, "続行の確認"]);
    expect(bob.body).toContain("<dd>bob</dd>");
    expect(equals(provider.state(), before)).toBe(true);
    expect(await usernameOf(provider, await browser.submit(bob, "complete"), authorization.verifier)).toBe("bob");
  });

  const confirmationAfterFailedLogin = async ({ browser, right }: Awaited<ReturnType<typeof openedTwice>>) =>
    pageOf(await browser.submit(right, "login", { username: "alice", password: "wrong password" }));

  const openedWithAnotherLogin = async () => {
    const opened = await openedTwice({ hinted: true });
    const other = await pageOf(await opened.browser.open(createAuthorization("public", { prompt: "login" }).parameters));
    await opened.browser.submit(other, "login", { username: "bob", password });
    return opened;
  };

  const posted = (browser: Browser, action: string, body: string) =>
    browser.send(action, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: issuer }, body });

  it.each([
    ["誤ったパスワードのログイン", "login", "username=alice&password=wrong+password"],
    ["別のアカウントの正しいパスワードのログイン", "login", new URLSearchParams({ username: "bob", password }).toString()],
    ["入力の無いログイン", "login", ""],
    ["入力の無いアカウント登録", "register", ""],
    ["アカウントの無い選択", "select-account", ""],
    ["アカウントの無い同意", "consent", ""],
  ])("id_token_hint があり2つのアカウントでログイン済みなら、%sの後の確認の画面に、発行の対象のアカウントを表示する", async (_label, operation, body) => {
    const { provider, browser, authorization, right } = await openedWithAnotherLogin();
    const [alice] = [...provider.state().session.accounts];
    const before = provider.state();
    const confirmation = await pageOf(await posted(browser, right.form("login").action.replace(/login$/u, operation), body));
    expect([confirmation.status, confirmation.title]).toEqual([200, "続行の確認"]);
    expect(confirmation.body).toContain("<dd>alice</dd>");
    expect(confirmation.body).not.toContain("bob");
    expect(confirmation.form("complete").fields).toEqual({ account: alice });
    expect(equals(provider.state(), before)).toBe(true);
    expect(await usernameOf(provider, await browser.submit(confirmation, "complete"), authorization.verifier)).toBe("alice");
  });

  it.each([
    ["ログイン済みが1つ", () => openedTwice()],
    ["id_token_hint があり2つのアカウントでログイン済み", openedWithAnotherLogin],
  ])("%sのとき、続行で送られたアカウントが、別の値、欠落、空、重複のどれかなら、完了せずに確認の画面を返す", async (_label, open) => {
    const opened = await open();
    const { provider, browser } = opened;
    const confirmation = await confirmationAfterFailedLogin(opened);
    const { action } = confirmation.form("complete");
    const [alice, bob] = [...provider.state().session.accounts];
    const before = provider.state();
    for (const body of [`account=${bob}`, "account=unknown", "", "account=", `account=${alice}&account=${alice}`, `account=${alice}&account=${bob}`]) {
      const answer = await pageOf(await posted(browser, action, body));
      expect([answer.status, answer.title]).toEqual([200, "続行の確認"]);
      expect(answer.form("complete").fields).toEqual({ account: alice });
    }
    expect(equals(provider.state(), before)).toBe(true);
    expect((await browser.submit(confirmation, "complete")).status).toBe(303);
  });

  it("選択済みのアカウントがあれば、2つのアカウントでログイン済みでも、そのアカウントを表示する", async () => {
    const provider = createProvider(["alice", "bob"]);
    const browser = createBrowser(provider);
    const authorization = createAuthorization();
    const first = await pageOf(await browser.open(authorization.parameters));
    const stale = await pageOf(await browser.submit(first, "login", { username: "alice", password }));
    await browser.submit(await pageOf(await browser.open(createAuthorization().parameters)), "consent");
    const other = await pageOf(await browser.open(createAuthorization("public", { prompt: "login" }).parameters));
    await browser.submit(other, "login", { username: "bob", password });
    const confirmation = await pageOf(await browser.submit(stale, "consent"));
    expect(confirmation.title).toBe("続行の確認");
    expect(confirmation.body).toContain("<dd>alice</dd>");
    expect(confirmation.body).not.toContain("bob");
    expect(await usernameOf(provider, await browser.submit(confirmation, "complete"), authorization.verifier)).toBe("alice");
  });

  it("アカウントが1つに決まらない手続きの完了の送信には、アカウントの選択の画面を返し、発行しない", async () => {
    const provider = createProvider(["alice", "bob"]);
    const browser = createBrowser(provider);
    const stale = await pageOf(await browser.open(createAuthorization().parameters));
    await authorizeWithLogin(browser, createAuthorization(), "alice");
    await authorizeWithLogin(browser, createAuthorization("public", { prompt: "login" }), "bob");
    const [alice] = [...provider.state().session.accounts];
    const before = provider.state();
    const answer = await pageOf(await posted(browser, stale.form("login").action.replace(/login$/u, "complete"), `account=${alice}`));
    expect([answer.status, answer.title]).toEqual([200, "アカウントの選択"]);
    expect(equals(provider.state(), before)).toBe(true);
  });

  it.each([["別のアカウントの正しいパスワード", password], ["誤ったパスワード", "wrong password"]])("%s を送ると、認可コードを返さずに確認の画面を返す", async (_label, sent) => {
    const { provider, browser, authorization, right } = await openedTwice();
    const before = provider.state();
    const response = await browser.submit(right, "login", { username: "bob", password: sent });
    expect(response.headers.get("location")).toBeNull();
    const confirmation = await pageOf(response);
    expect([confirmation.status, confirmation.title, confirmation.notice]).toEqual([200, "続行の確認", "別の画面で手続きが進んだため、続行の確認が必要です。"]);
    expect(confirmation.body).toContain("<dd>alice</dd>");
    expect(confirmation.body).not.toContain("bob");
    expect(equals(provider.state(), before)).toBe(true);

    const redirected = await browser.submit(confirmation, "complete");
    expect([redirected.status, locationOf(redirected).searchParams.get("state")]).toEqual([303, authorization.state]);
    expect(await usernameOf(provider, redirected, authorization.verifier)).toBe("alice");
  });

  it("確認の画面でキャンセルすると access_denied を返す", async () => {
    const { browser, right } = await openedTwice();
    const confirmation = await pageOf(await browser.submit(right, "login", { username: "bob", password }));
    expect(locationOf(await browser.submit(confirmation, "cancel")).searchParams.get("error")).toBe("access_denied");
  });

  it("別のタブで同意が済んだ後の同意には、選択済みのアカウントを示す確認の画面を返す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const left = await pageOf(await browser.open(createAuthorization().parameters));
    const right = await pageOf(await browser.open(createAuthorization().parameters));
    const leftConsent = await pageOf(await browser.submit(left, "login", { username: "alice", password }));
    const rightConsent = await pageOf(await browser.submit(right, "login", { username: "alice", password }));
    expect((await browser.submit(rightConsent, "consent")).status).toBe(303);
    const confirmation = await pageOf(await browser.submit(leftConsent, "consent"));
    expect(confirmation.title).toBe("続行の確認");
    expect(confirmation.body).toContain("<dd>alice</dd>");
    expect((await browser.submit(confirmation, "complete")).status).toBe(303);
  });

  it("必要な操作が残っていれば、続行の送信では完了せず、次の画面を返す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const before = provider.state();
    const complete = { ...formBody({}), headers: { "content-type": "application/x-www-form-urlencoded", origin: issuer } };
    const answer = await pageOf(await browser.send(login.form("login").action.replace(/login$/u, "complete"), complete));
    expect([answer.title, answer.notice]).toEqual(["ログイン", "必要な手続きが変更されました。内容を確認してください。"]);
    expect(equals(provider.state(), before)).toBe(true);
  });

  it("同じ秘密の値でログインを呼び直すと、確認の画面を返さずに完了する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const left = await pageOf(await browser.open(createAuthorization().parameters));
    const repeated = createRepeatedLogin(provider, left, [...browser.cookies.values()][0] ?? "", "alice");
    expect(repeated.login().page.kind).toBe("Interact");
    browser.cookies.set(loginCookieName, repeated.cookie);
    const consent = await pageOf(await browser.open(createAuthorization().parameters));
    expect((await browser.submit(consent, "consent")).status).toBe(303);
    const again = repeated.login();
    expect([again.page.kind, again.loginCookie.kind]).toEqual(["Redirect", "Some"]);
  });
});

describe("完了の送信の応答", () => {
  const requestCookiesOf = (browser: Browser) => new Map([...browser.cookies].filter(([name]) => name !== loginCookieName));

  const sameAnswerTo = async (provider: Provider, cookies: ReadonlyMap<string, string>, action: string) => {
    const [alice, bob] = [...provider.state().session.accounts];
    const answers = [];
    for (const body of [`account=${alice}`, `account=${bob}`, "", `account=${alice}&account=${alice}`]) {
      const init = { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: issuer }, body };
      const response = await createBrowser(provider, cookies).send(action, init);
      answers.push({ status: response.status, headers: [...response.headers], body: await response.text() });
    }
    const [first, ...others] = answers;
    for (const other of others) expect(other).toEqual(first);
    return first;
  };

  const awaitingConsent = async () => {
    const provider = createProvider(["alice", "bob"]);
    const owner = createBrowser(provider);
    const authorization = createAuthorization();
    const login = await pageOf(await owner.open(authorization.parameters));
    const consent = await pageOf(await owner.submit(login, "login", { username: "alice", password }));
    const action = consent.form("consent").action.replace(/consent$/u, "complete");
    return { provider, owner, authorization, consent, action };
  };

  const loggedInAsBob = async (provider: Provider) => {
    const browser = createBrowser(provider);
    await authorizeWithLogin(browser, createAuthorization(), "bob");
    return browser.cookies;
  };

  it.each([
    ["リクエストの Cookie の値だけを持つ", async (_provider: Provider) => new Map<string, string>()],
    ["別のアカウントでログイン済みの", loggedInAsBob],
  ])("対象のアカウントでログインしていない、%sブラウザには、送った値によらず同じ応答を返す", async (_label, loginOf) => {
    const { provider, owner, authorization, consent, action } = await awaitingConsent();
    const cookies = new Map([...(await loginOf(provider)), ...requestCookiesOf(owner)]);
    const before = provider.state();
    const answer = await sameAnswerTo(provider, cookies, action);
    expect(answer?.status).toBe(200);
    expect(answer?.body).toContain("<h1>ログイン</h1>");
    expect(equals(provider.state(), before)).toBe(true);
    const tokens = await tokensOf(provider, codeOf(await owner.submit(consent, "consent")), authorization.verifier);
    expect((await jsonOf(await userInfo(provider, textIn(tokens, "access_token")))).get("preferred_username")).toBe("alice");
  });

  it("対象のアカウントが決まっていない手続きでも、未ログインのブラウザには、送った値によらず同じ応答を返す", async () => {
    const provider = createProvider(["alice", "bob"]);
    const owner = createBrowser(provider);
    const login = await pageOf(await owner.open(createAuthorization().parameters));
    const before = provider.state();
    const answer = await sameAnswerTo(provider, owner.cookies, login.form("login").action.replace(/login$/u, "complete"));
    expect(answer?.status).toBe(200);
    expect(answer?.body).toContain("<h1>ログイン</h1>");
    expect(equals(provider.state(), before)).toBe(true);
    const consent = await pageOf(await owner.submit(login, "login", { username: "alice", password }));
    expect(codeOf(await owner.submit(consent, "consent"))).not.toBe("");
  });

  type Awaiting = Awaited<ReturnType<typeof awaitingConsent>>;

  it.each([
    ["発行済み", async ({ owner, consent }: Awaiting) => { await owner.submit(consent, "consent"); }, "この手続きは完了しています。"],
    ["取り消し済み", async ({ owner, consent }: Awaiting) => { await owner.submit(consent, "cancel"); }, "access_denied"],
    ["期限切れ", async ({ provider }: Awaiting) => { provider.advance(600); }, "手続きが無効か、有効期限が切れています。"],
  ])("%sの手続きでは、送った値によらず同じ応答を返す", async (_label, finish, expected) => {
    const procedure = await awaitingConsent();
    const { provider, owner, action } = procedure;
    const senders = [new Map(owner.cookies), requestCookiesOf(owner)];
    await finish(procedure);
    const before = provider.state();
    for (const cookies of senders) {
      const answer = await sameAnswerTo(provider, cookies, action);
      expect(JSON.stringify(answer)).toContain(expected);
    }
    expect(equals(provider.state(), before)).toBe(true);
  });
});

describe("ログイン中のアカウントの画面へのリンク", () => {
  const link = '<a href="/account" target="_blank" rel="noopener">ログアウトの画面を新しいタブで開く</a>';

  it("同意の画面、アカウントの選択の画面、続行の確認の画面に表示する", async () => {
    const provider = createProvider(["alice", "bob"]);
    const browser = createBrowser(provider);
    const left = await pageOf(await browser.open(createAuthorization().parameters));
    const right = await pageOf(await browser.open(createAuthorization().parameters));
    const consent = await pageOf(await browser.submit(left, "login", { username: "alice", password }));
    const rightConsent = await pageOf(await browser.submit(right, "login", { username: "alice", password }));
    await browser.submit(rightConsent, "consent");
    const confirmation = await pageOf(await browser.submit(consent, "consent"));
    await authorizeWithLogin(browser, createAuthorization("public", { prompt: "login" }), "bob");
    const selection = await pageOf(await browser.open(createAuthorization().parameters));

    expect([consent, selection, confirmation].map(({ title, body }) => [title, body.includes(link)]))
      .toEqual([["情報提供の同意", true], ["アカウントの選択", true], ["続行の確認", true]]);
  });

  it("ログインの画面とアカウント登録の画面には表示しない", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    await authorizeWithLogin(browser, createAuthorization(), "alice");
    const login = await pageOf(await browser.open(createAuthorization("public", { prompt: "login" }).parameters));
    const create = await pageOf(await browser.open(createAuthorization("public", { prompt: "create" }).parameters));

    expect([login, create].map(({ title, body }) => [title, body.includes('href="/account"')]))
      .toEqual([["ログイン", false], ["アカウント登録", false]]);
  });

  it("同意の画面のリンク先でログアウトした後は、同意を送信しても認可コードを発行せず、ログインの画面に戻る", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const consent = await pageOf(await browser.submit(login, "login", { username: "alice", password }));
    const href = /<a href="([^"]*)" target="_blank" rel="noopener">ログアウトの画面を新しいタブで開く<\/a>/u.exec(consent.body)?.[1];
    expect(href).toBe("/account");
    await browser.submit(await pageOf(await browser.send(href ?? "")), "account");
    const issued = provider.state().session.codes.size;
    const response = await browser.submit(consent, "consent");

    expect(response.headers.get("location")).toBeNull();
    expect((await pageOf(response)).title).toBe("ログイン");
    expect(provider.state().session.codes.size).toBe(issued);
  });
});

describe("認可リクエストの期限", () => {
  const signedIn = async (usernames: readonly string[]) => {
    const provider = createProvider(["alice", "bob"]);
    const browser = createBrowser(provider);
    for (const username of usernames) await authorizeWithLogin(browser, createAuthorization("public", { prompt: "login" }), username);
    return { provider, browser };
  };
  const opened = async (usernames: readonly string[], overrides: Readonly<Record<string, string>> = {}) => {
    const { provider, browser } = await signedIn(usernames);
    return { provider, browser, page: await pageOf(await browser.open(createAuthorization("public", overrides).parameters)) };
  };
  const stages = {
    login: async () => ({ ...(await opened([])), fields: { username: "alice", password } }),
    register: async () => ({ ...(await opened([], { prompt: "create" })), fields: { username: "carol", password } }),
    "select-account": async () => {
      const selection = await opened(["alice", "bob"]);
      return { ...selection, fields: { account: selection.page.form("select-account").buttons[0]?.value ?? "" } };
    },
    consent: async () => ({ ...(await opened(["alice"], { prompt: "consent" })), fields: {} }),
    complete: async () => {
      const { provider, browser } = await signedIn(["alice"]);
      browser.cookies.delete(loginCookieName);
      const right = await pageOf(await browser.open(createAuthorization().parameters));
      const left = await pageOf(await browser.open(createAuthorization().parameters));
      await browser.submit(left, "login", { username: "alice", password });
      return { provider, browser, page: await pageOf(await browser.submit(right, "login", { username: "alice", password: "wrong password" })), fields: {} };
    },
    cancel: async () => ({ ...(await opened([])), fields: {} }),
  };
  const operations = ["login", "register", "select-account", "consent", "complete", "cancel"] as const;

  it.each(operations)("期限の1秒前の操作を適用する: %s", async (operation) => {
    const { provider, browser, page, fields } = await stages[operation]();
    provider.advance(599);
    const before = provider.state();
    expect([200, 303]).toContain((await browser.submit(page, operation, fields)).status);
    expect(equals(provider.state(), before)).toBe(false);
  });

  it.each(operations.flatMap((operation) => [600, 601].map((seconds) => [operation, seconds] as const)))("期限からは、存在しないリクエストと同じ応答を返す: %s、%i 秒後", async (operation, seconds) => {
    const { provider, browser, page, fields } = await stages[operation]();
    provider.advance(seconds);
    const before = provider.state();
    const form = page.form(operation);
    const sent = formBody({ ...form.fields, ...fields });
    const init = { ...sent, headers: { ...sent.headers, origin: issuer } };
    const answerTo = async (path: string) => {
      const response = await pageOf(await browser.send(path, init));
      return { cookies: response.headers.getSetCookie(), rest: [response.status, response.body, [...response.headers].filter(([name]) => name !== "set-cookie")] };
    };
    const expired = await answerTo(form.action);
    const unknown = await answerTo(`/interaction/${"A".repeat(22)}/${operation}`);
    expect(expired.rest).toEqual(unknown.rest);
    expect(expired.rest[0]).toBe(400);
    expect(expired.rest[1]).toContain("手続きが無効か、有効期限が切れています。サービスの画面から操作をやり直してください。");
    expect(expired.cookies).toEqual([expect.stringMatching(/^__Host-saniwa-req-[A-Za-z0-9_-]+=; .*; Max-Age=0$/u)]);
    expect(await answerTo(form.action)).toEqual(unknown);
    expect(equals(provider.state(), before)).toBe(true);
  });

  it("操作しても期限を延長せず、期限までのログインは次のリクエストで使える", async () => {
    const { provider, browser, page, fields } = await stages.login();
    provider.advance(599);
    const consent = await pageOf(await browser.submit(page, "login", fields));
    expect(consent.title).toBe("情報提供の同意");
    provider.advance(1);
    expect((await browser.submit(consent, "consent")).status).toBe(400);
    expect((await pageOf(await browser.open(createAuthorization().parameters))).title).toBe("情報提供の同意");
  });

  it("期限をまたいで同じ秘密の値でログインを呼び直すと、新しい Cookie の値を返さず、もう一度ログインを求める", async () => {
    const { provider, browser, page } = await stages.login();
    const repeated = createRepeatedLogin(provider, page, [...browser.cookies.values()][0] ?? "", "alice");
    provider.advance(599);
    expect([repeated.login().loginCookie.kind, repeated.login().loginCookie.kind]).toEqual(["Some", "Some"]);
    provider.advance(1);
    const late = repeated.login();
    expect([late.page.kind, late.loginCookie.kind]).toEqual(["ShowError", "None"]);
    expect((await pageOf(await browser.open(createAuthorization().parameters))).title).toBe("ログイン");
  });

  it("期限の前に発行した認可コードは、リクエストの期限の後も交換できる", async () => {
    const { provider, browser } = await signedIn([]);
    const authorization = createAuthorization();
    const login = await pageOf(await browser.open(authorization.parameters));
    provider.advance(590);
    const consent = await pageOf(await browser.submit(login, "login", { username: "alice", password }));
    const code = codeOf(await browser.submit(consent, "consent"));
    provider.advance(20);
    expect((await exchange(provider, { client_id: "public", code, code_verifier: authorization.verifier })).status).toBe(200);
  });
});

describe("認可リクエストごとの Cookie の本数の上限", () => {
  const prefix = "__Host-saniwa-req-";
  const namesIn = (browser: Browser) => [...browser.cookies.keys()].filter((name) => name.startsWith(prefix));
  const removedBy = (response: Response) =>
    response.headers.getSetCookie().filter((cookie) => cookie.endsWith("; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0")).map((cookie) => cookie.slice(0, cookie.indexOf("=")));
  const abandoned = async (count: number) => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const pages = [];
    for (let i = 0; i < count; i += 1) {
      const response = await browser.open(createAuthorization().parameters);
      expect(removedBy(response)).toEqual([]);
      pages.push(await pageOf(response));
      provider.advance(1);
    }
    return { provider, browser, pages, names: namesIn(browser) };
  };

  it("放置した手続きが上限を超えると、最も古い Cookie だけを削除し、新しい手続きを完了できる", async () => {
    const { provider, browser, pages, names } = await abandoned(10);
    expect(names).toHaveLength(10);
    const authorization = createAuthorization();
    const opened = await browser.open(authorization.parameters);
    expect(removedBy(opened)).toEqual(names.slice(0, 1));
    expect(namesIn(browser)).toHaveLength(10);
    expect(namesIn(browser).slice(0, 9)).toEqual(names.slice(1));

    const consent = await pageOf(await browser.submit(await pageOf(opened), "login", { username: "alice", password }));
    const code = codeOf(await browser.submit(consent, "consent"));
    expect((await exchange(provider, { client_id: "public", code, code_verifier: authorization.verifier })).status).toBe(200);

    const [oldest, second] = pages;
    if (oldest === undefined || second === undefined) throw new Error("放置した手続きがありません");
    expect((await pageOf(await browser.submit(oldest, "login", { username: "alice", password }))).title).toBe("エラー");
    const continuation = await pageOf(await browser.submit(second, "login", { username: "alice", password }));
    expect((await browser.submit(continuation, "complete")).status).toBe(303);
  });

  it("Cookie を発行しない開始は、上限ちょうどの Cookie を残し、記録の無い Cookie を削除する", async () => {
    const { browser, names } = await abandoned(10);
    const redirected = await browser.open(createAuthorization("public", { prompt: "none" }).parameters);
    expect([redirected.status, removedBy(redirected)]).toEqual([303, []]);
    const unknown = `${prefix}${Buffer.from("unknown").toString("base64url")}`;
    browser.cookies.set(unknown, "A".repeat(43));
    const again = await browser.open(createAuthorization("public", { prompt: "none" }).parameters);
    expect([again.status, removedBy(again)]).toEqual([303, [unknown]]);
    expect(namesIn(browser)).toEqual(names);
  });

  it("名前から識別子を作れない Cookie、記録の無い Cookie、値を読み取れない Cookie を削除し、ほかの Cookie を残す", async () => {
    const { browser, names } = await abandoned(9);
    const [first = ""] = names;
    browser.cookies.set(first, "unreadable");
    const nameOf = (text: string) => `${prefix}${Buffer.from(text).toString("base64url")}`;
    const unidentified = [prefix, `${prefix}%%%`, `${nameOf("rest")}~`, `${prefix}_w`];
    const unknown = Array.from({ length: 30 }, (_, i) => nameOf(`planted-${i}`));
    for (const name of [...unidentified, ...unknown]) browser.cookies.set(name, "A".repeat(43));
    browser.cookies.set("other", "1");
    const opened = await browser.open(createAuthorization().parameters);
    expect(opened.status).toBe(200);
    expect(removedBy(opened).sort()).toEqual([first, ...unidentified, ...unknown].sort());
    expect(namesIn(browser).slice(0, 8)).toEqual(names.slice(1));
    expect(browser.cookies.get("other")).toBe("1");
  });

  it("同じ名前の Cookie が2つあれば、値を読み取れない Cookie として削除する", async () => {
    const { provider, browser, names: [name = ""] } = await abandoned(1);
    const value = browser.cookies.get(name) ?? "";
    const path = `/authorize?${new URLSearchParams(createAuthorization().parameters).toString()}`;
    const response = await provider.handler(new Request(new URL(path, issuer), { headers: { cookie: `${name}=${value}; ${name}=${value}` } }));
    expect(removedBy(response)).toEqual([name]);
  });
});

describe("別サイトからの POST の認可リクエスト", () => {
  const clientSite = "https://client.test";
  const encoded = (parameters: Readonly<Record<string, string>>) => new URLSearchParams(parameters).toString();

  it("ログイン済みの利用者の prompt=none が成功する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    await authorizeWithLogin(browser, createAuthorization(), "alice");
    const authorization = createAuthorization("public", { prompt: "none" });
    const response = await browser.openByPost(encoded(authorization.parameters), clientSite);
    expect(Object.fromEntries(locationOf(response).searchParams)).toEqual({ from: "op", code: expect.any(String), state: authorization.state, iss: issuer });
  });

  it("ログイン状態の Cookie が無ければ、重複と空の値を含むパラメーターを変えずに、自分の認可エンドポイントへの GET に移す", async () => {
    const provider = createProvider();
    const before = provider.state();
    const parameters = `${encoded(createAuthorization().parameters)}&scope=openid&prompt=&login_hint=%E3%81%82+%26%23`;
    const response = await createBrowser(provider).send("/authorize?client_id=ignored", { ...formBody({}), body: parameters }, clientSite);
    expect([response.status, response.headers.getSetCookie()]).toEqual([303, []]);
    const location = locationOf(response);
    expect(`${location.origin}${location.pathname}`).toBe(`${issuer}/authorize`);
    expect([...location.searchParams]).toEqual([...new URLSearchParams(parameters)]);
    expect(equals(provider.state(), before)).toBe(true);
    expect(locationOf(await createBrowser(provider).openByPost(parameters, clientSite)).searchParams.get("error")).toBe("invalid_request");
  });

  it("ログイン状態の Cookie があれば、GET に移さずに処理する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    await authorizeWithLogin(browser, createAuthorization(), "alice");
    const response = await browser.send("/authorize", formBody(createAuthorization().parameters));
    expect(locationOf(response).searchParams.has("code")).toBe(true);
  });
});

describe("エラーの画面になったリクエスト", () => {
  it("送られたリクエストの Cookie だけを削除する", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const [name = ""] = browser.cookies.keys();
    const stranger = createBrowser(provider, new Map([[name, "A".repeat(43)], ["other", "kept"]]));
    const response = await stranger.submit(login, "cancel");
    expect(response.status).toBe(400);
    expect(response.headers.getSetCookie()).toEqual([`${name}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`]);
    expect([...stranger.cookies.keys()]).toEqual(["other"]);
  });

  it.each(["login", "register"])("Cookie の一致しない送信と、存在しないリクエストへの送信では、パスワードを計算しない: %s", async (operation) => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const opened = await pageOf(await browser.open(createAuthorization("public", operation === "register" ? { prompt: "create" } : {}).parameters));
    const { action } = opened.form(operation);
    const fields = formBody({ username: operation === "register" ? "bob" : "alice", password });
    const init = { ...fields, headers: { ...fields.headers, origin: issuer } };
    vi.mocked(scrypt).mockClear();
    for (const path of [action, `/interaction/${"A".repeat(22)}/${operation}`]) {
      expect((await createBrowser(provider).send(path, init)).status).toBe(400);
    }
    expect(scrypt).not.toHaveBeenCalled();
    expect((await browser.send(action, init)).status).toBe(200);
    expect(scrypt).toHaveBeenCalledTimes(1);
  });
});

describe("状態を変えない要求", () => {
  it.each([["別のオリジン", "https://attacker.test"], ["null", "null"], ["Origin が無い", ""]])("Origin を検証する: %s", async (_label, origin) => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const before = provider.state();
    const response = await browser.send(login.form("login").action, {
      ...formBody({ username: "alice", password }),
      headers: { "content-type": "application/x-www-form-urlencoded", ...(origin === "" ? {} : { origin }) },
    });
    expect([response.status, response.headers.getSetCookie()]).toEqual([403, []]);
    expect(equals(provider.state(), before)).toBe(true);
  });

  it.each([
    ["誤ったパスワード", { username: "alice", password: "wrong password" }],
    ["未登録のユーザー名", { username: "nobody", password }],
    ["パスワードが無い", { username: "alice", password: "" }],
  ])("認証の失敗は同じ画面にする: %s", async (_label, fields) => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const before = provider.state();
    const response = await browser.submit(login, "login", fields);
    expect(response.headers.getSetCookie()).toEqual([]);
    const page = await pageOf(response);
    expect([page.status, page.title, page.notice]).toEqual([200, "ログイン", "ユーザー名またはパスワードが正しくありません。"]);
    expect(equals(provider.state(), before)).toBe(true);
  });

  it("登録済みのユーザー名と、形式に合わない入力では、登録しない", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const registration = await pageOf(await browser.open(createAuthorization("public", { prompt: "create" }).parameters));
    const before = provider.state();
    const duplicated = await pageOf(await browser.submit(registration, "register", { username: "alice", password: "another password" }));
    expect([duplicated.title, duplicated.notice]).toEqual(["アカウント登録", "このユーザー名は登録済みです。"]);
    const short = await pageOf(await browser.submit(registration, "register", { username: "bob", password: "short" }));
    expect(short.notice).toBe("ユーザー名またはパスワードの形式が正しくありません。");
    expect(equals(provider.state(), before)).toBe(true);
  });

  it.each([
    ["client_id の欠落", "client_id", []],
    ["client_id の重複", "client_id", ["public", "public"]],
    ["client_id の未登録", "client_id", ["unknown"]],
    ["redirect_uri の欠落", "redirect_uri", []],
    ["redirect_uri の空の値", "redirect_uri", [""]],
    ["redirect_uri の重複", "redirect_uri", [callback, callback]],
    ["redirect_uri の形式の誤り", "redirect_uri", ["not a uri"]],
    ["redirect_uri の未登録", "redirect_uri", ["https://attacker.test/callback"]],
  ])("宛先が正しくなければ、リダイレクトせずエラーの画面にする: %s", async (_label, name, values) => {
    const provider = createProvider();
    const parameters = new URLSearchParams(createAuthorization().parameters);
    parameters.delete(name);
    for (const value of values) parameters.append(name, value);
    const response = await createBrowser(provider).send(`/authorize?${parameters.toString()}`);
    expect([response.headers.get("location"), response.headers.getSetCookie()]).toEqual([null, []]);
    const page = await pageOf(response);
    expect([page.status, page.title]).toEqual([400, "エラー"]);
    expect(page.body).toContain(name === "client_id" ? "リクエスト元のサービスを確認できません" : "サービスの戻り先を確認できません");
  });

  it.each([
    ["scope の重複", "scope=openid", "invalid_request"],
    ["max_age の形式の誤り", "max_age=-1", "invalid_request"],
    ["request", "request=x", "request_not_supported"],
    ["request_uri", "request_uri=https%3A%2F%2Fclient.test%2Fr", "request_uri_not_supported"],
  ])("ほかのパラメーターの誤りは、リダイレクトで返す: %s", async (_label, extra, error) => {
    const provider = createProvider();
    const response = await createBrowser(provider).send(`/authorize?${new URLSearchParams(createAuthorization().parameters).toString()}&${extra}`);
    expect(locationOf(response).searchParams.get("error")).toBe(error);
  });
});

describe("トークンエンドポイント", () => {
  const issuedTo = async (client: string, overrides: Readonly<Record<string, string>> = {}, pkce: PkceRequirement = PkceRequirement.AllClients) => {
    const provider = createProvider(["alice"], pkce);
    const authorization = createAuthorization(client, overrides);
    return { provider, verifier: authorization.verifier, code: codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice")) };
  };
  const failureOf = async (response: Response) => [response.status, (await jsonOf(response)).get("error"), response.headers.get("cache-control")];

  it("認可コードの再利用を拒否し、発行済みのアクセストークンを失効させる", async () => {
    const { provider, code, verifier } = await issuedTo("public");
    const accessToken = textIn(await tokensOf(provider, code, verifier), "access_token");
    expect((await userInfo(provider, accessToken)).status).toBe(200);
    expect(await failureOf(await exchange(provider, { client_id: "public", code, code_verifier: verifier }))).toEqual([400, "invalid_grant", "no-store"]);
    const revoked = await userInfo(provider, accessToken);
    expect([revoked.status, revoked.headers.get("www-authenticate")]).toEqual([401, 'Bearer realm="op", error="invalid_token"']);
  });

  it("同じ認可コードの交換が並行しても、1回だけ成功する", async () => {
    const { provider, code, verifier } = await issuedTo("public");
    const responses = await Promise.all(Array.from({ length: 5 }, () => exchange(provider, { client_id: "public", code, code_verifier: verifier })));
    expect(responses.map(({ status }) => status).toSorted()).toEqual([200, 400, 400, 400, 400]);
  });

  it("同じ同意の送信が並行しても、認可コードを1つだけ返す", async () => {
    const provider = createProvider(["alice"]);
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const consent = await pageOf(await browser.submit(login, "login", { username: "alice", password }));
    const responses = await Promise.all([browser.submit(consent, "consent"), browser.submit(consent, "consent")]);
    expect(responses.map(({ status }) => status).toSorted()).toEqual([303, 400]);
  });

  it("期限を過ぎた認可コードとアクセストークンを拒否する", async () => {
    const { provider, code, verifier } = await issuedTo("public");
    const other = await issuedTo("public");
    const accessToken = textIn(await tokensOf(provider, code, verifier), "access_token");
    provider.advance(600);
    expect((await userInfo(provider, accessToken)).status).toBe(401);
    other.provider.advance(60);
    expect(await failureOf(await exchange(other.provider, { client_id: "public", code: other.code, code_verifier: other.verifier }))).toEqual([400, "invalid_grant", "no-store"]);
  });

  it.each([
    ["公開クライアントの Bearer の Authorization", "public", { client_id: "public" }, { authorization: "Bearer x" }, 401, "invalid_client"],
    ["空の Authorization", "public", { client_id: "public" }, { authorization: "" }, 401, "invalid_client"],
    ["2つの Authorization", "basic", {}, { authorization: `${basic("basic", credentials.basic).authorization}, Basic eDp5` }, 400, "invalid_request"],
    ["ヘッダーと本文の併用", "basic", { client_id: "basic", client_secret: credentials.basic }, basic("basic", credentials.basic), 400, "invalid_request"],
    ["ヘッダーと本文の client_id の食い違い", "basic", { client_id: "public" }, basic("basic", credentials.basic), 400, "invalid_request"],
    ["復号できない Basic", "basic", {}, { authorization: "Basic %%%" }, 401, "invalid_client"],
    ["正しくない client_secret", "basic", {}, basic("basic", credentials.post), 401, "invalid_client"],
    ["公開クライアントの client_assertion", "public", { client_id: "public", client_assertion: "a.b.c" }, {}, 401, "invalid_client"],
    ["公開クライアントの client_assertion_type だけ", "public", { client_id: "public", client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer" }, {}, 401, "invalid_client"],
    ["client_id の無い client_assertion", "public", { client_assertion: "a.b.c" }, {}, 401, "invalid_client"],
    ["Basic と client_assertion の併用", "basic", { client_assertion: "a.b.c" }, basic("basic", credentials.basic), 400, "invalid_request"],
    ["client_secret と client_assertion の併用", "post", { client_id: "post", client_secret: credentials.post, client_assertion: "a.b.c" }, {}, 400, "invalid_request"],
    ["形式に合わない client_secret と client_assertion の併用", "post", { client_id: "post", client_secret: "short", client_assertion: "a.b.c" }, {}, 400, "invalid_request"],
    ["形式に合わない本文の client_secret", "post", { client_id: "post", client_secret: "short" }, {}, 401, "invalid_client"],
    ["形式に合わない code_verifier", "public", { client_id: "public", code_verifier: "short" }, {}, 400, "invalid_request"],
    ["対応しない grant_type", "public", { client_id: "public", grant_type: "password" }, {}, 400, "unsupported_grant_type"],
  ])("%s を拒否し、認可コードを使用済みにしない", async (_label, client, fields: Readonly<Record<string, string>>, headers: Readonly<Record<string, string>>, status, error) => {
    const { provider, code, verifier } = await issuedTo(client);
    const before = provider.state();
    const response = await exchange(provider, { code, code_verifier: verifier, ...fields }, headers);
    expect(response.headers.get("www-authenticate")).toBe(status === 401 ? 'Basic realm="op", charset="UTF-8"' : null);
    expect(await failureOf(response)).toEqual([status, error, "no-store"]);
    expect(equals(provider.state(), before)).toBe(true);
  });

  it("重複したパラメーターと、フォームでない本文は invalid_request にする", async () => {
    const { provider, code, verifier } = await issuedTo("public");
    const body = new URLSearchParams({ grant_type: "authorization_code", redirect_uri: callback, client_id: "public", code, code_verifier: verifier });
    const send = (contentType: string, text: string) =>
      provider.handler(new Request(`${issuer}/token`, { method: "POST", headers: { "content-type": contentType }, body: text }));
    expect(await failureOf(await send("application/x-www-form-urlencoded", `${body.toString()}&code=${code}`))).toEqual([400, "invalid_request", "no-store"]);
    expect(await failureOf(await send("application/json", JSON.stringify(Object.fromEntries(body))))).toEqual([400, "invalid_request", "no-store"]);
    expect((await send("application/x-www-form-urlencoded;charset=UTF-8", `${body.toString()}&client_secret=`)).status).toBe(200);
  });

  it("code_challenge の無い認可リクエストのコードは、code_verifier の形式によらず、付けた交換を拒否する", async () => {
    const issued = await issuedTo("basic", { code_challenge: "", code_challenge_method: "" }, PkceRequirement.PublicClients);
    const exchangeWith = (fields: Readonly<Record<string, string>>) => exchange(issued.provider, { code: issued.code, ...fields }, basic("basic", credentials.basic));
    expect(await failureOf(await exchangeWith({ code_verifier: "short" }))).toEqual([400, "invalid_request", "no-store"]);
    expect(await failureOf(await exchangeWith({ code_verifier: issued.verifier }))).toEqual([400, "invalid_grant", "no-store"]);
    expect((await exchangeWith({})).status).toBe(200);
  });
});

describe("UserInfo エンドポイント", () => {
  it("アクセストークンを本文でも受け付け、URL と、2つの方法での送信は拒否する", async () => {
    const provider = createProvider(["alice"]);
    const authorization = createAuthorization();
    const tokens = await tokensOf(provider, codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice")), authorization.verifier);
    const accessToken = textIn(tokens, "access_token");
    const statusOf = async (path: string, init: RequestInit = {}) => (await provider.handler(new Request(`${issuer}${path}`, init))).status;
    const form = formBody({ access_token: accessToken });
    expect(await statusOf("/userinfo", form)).toBe(200);
    expect(await statusOf(`/userinfo?access_token=${accessToken}`)).toBe(400);
    expect(await statusOf("/userinfo", { ...form, headers: { ...form.headers, authorization: `Bearer ${accessToken}` } })).toBe(400);
    const missing = await provider.handler(new Request(`${issuer}/userinfo`));
    expect([missing.status, missing.headers.get("www-authenticate")]).toEqual([401, 'Bearer realm="op"']);
  });
});

describe("メタデータ", () => {
  it("discovery の値と経路が一致し、JWKS は公開鍵だけを返す", async () => {
    const provider = createProvider();
    const get = async (url: string) => provider.handler(new Request(url));
    const response = await get(`${issuer}/.well-known/openid-configuration`);
    expect([response.status, response.headers.get("content-type")]).toEqual([200, "application/json"]);
    const metadata = await jsonOf(response);
    expect(metadata.get("issuer")).toBe(issuer);
    expect(metadata.get("code_challenge_methods_supported")).toEqual(["S256"]);
    for (const name of ["authorization_endpoint", "token_endpoint", "userinfo_endpoint", "jwks_uri"]) {
      expect((await get(textIn(metadata, name))).status).not.toBe(404);
    }
    const keys = (await jsonOf(await get(textIn(metadata, "jwks_uri")))).get("keys");
    expect(keys).toEqual([{ kty: "RSA", use: "sig", alg: "RS256", kid: expect.any(String), n: expect.any(String), e: "AQAB" }]);
  });
});

describe("画面", () => {
  it("クライアント名とアカウント名の HTML をエスケープする", async () => {
    const provider = createProvider();
    const browser = createBrowser(provider);
    const username = `"><script>alert('2')</script>`;
    const registration = await pageOf(await browser.open(createAuthorization("public", { prompt: "create" }).parameters));
    const consent = await pageOf(await browser.submit(registration, "register", { username, password }));
    const suggested = await pageOf(await browser.open(createAuthorization("public", { prompt: "login" }).parameters));
    const selection = await pageOf(await browser.open(createAuthorization("public", { prompt: "select_account" }).parameters));
    for (const page of [registration, consent, suggested, selection]) {
      expect(page.body).not.toContain("<img");
      expect(page.body).not.toContain("<script");
      expect(page.body).toContain("&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt; &amp; Co");
    }
    expect(consent.body).toContain("&quot;&gt;&lt;script&gt;");
    expect(suggested.form("login").fields["username"]).toBe(username);
    expect(selection.form("select-account").buttons.map(({ label }) => label)).toEqual([username]);
    expect(clientName).toContain("<img");
  });

  it("キャッシュ、埋め込み、スクリプトを禁止し、スタイルのダイジェストが一致する", async () => {
    const provider = createProvider();
    const page = await pageOf(await createBrowser(provider).open(createAuthorization().parameters));
    const style = /<style>([\s\S]*?)<\/style>/u.exec(page.body)?.[1] ?? "";
    const digest = createHash("sha256").update(style).digest("base64");
    expect(page.headers.get("content-security-policy")).toBe(`default-src 'none'; style-src 'sha256-${digest}'; base-uri 'none'; frame-ancestors 'none'`);
    expect([page.headers.get("cache-control"), page.headers.get("referrer-policy")]).toEqual(["no-store", "same-origin"]);
  });
});

describe("規則が決めていない応答", () => {
  it("存在しない経路、対応しないメソッド、上限を超える本文を拒否する", async () => {
    const provider = createProvider();
    const statusOf = async (path: string, init: RequestInit = {}) => (await provider.handler(new Request(`${issuer}${path}`, init))).status;
    expect(await statusOf("/unknown")).toBe(404);
    expect(await statusOf("/interaction/short/login", formBody({}))).toBe(404);
    expect(await statusOf(`/interaction/${"A".repeat(22)}/unknown`, formBody({}))).toBe(404);
    const method = await provider.handler(new Request(`${issuer}/token`));
    expect([method.status, method.headers.get("allow")]).toEqual([405, "POST"]);
    expect(await statusOf("/token", formBody({ code: "x".repeat(65 * 1024) }))).toBe(413);
  });

  it("内部のエラーは、内容を応答に含めずに通知する", async () => {
    const provider = createProvider();
    const request = new Request(`${issuer}/token`, formBody({}));
    await request.text();
    const response = await provider.handler(request);
    expect([response.status, await response.text()]).toEqual([500, "サーバーでエラーが発生しました。\n"]);
    expect(provider.errors).toHaveLength(1);
  });
});
