import { describe, expect, it } from "vitest";
import type { Send } from "../examples/typescript-op/client-app/provider.ts";
import { generateSigningKey } from "../examples/typescript-op/host/keys.ts";
import { parseMembers } from "../examples/typescript-op/host/json.ts";
import { add, int, none, some } from "../generated/typescript/runtime.ts";
import { AccountId, ClientId, IdTokenClaims, Nonce, ServerUri } from "../generated/typescript/session.ts";
import { digestOf } from "../generated/typescript/std.ts";
import { clientOrigin, createVisitor, logIn, providerOrigin, startDemo } from "./support/example-demo.ts";
import type { RunningDemo, Visit, Visitor } from "./support/example-demo.ts";
import { loginCookieName } from "./support/example-op.ts";

const accountUrl = new URL("/account", providerOrigin);

const claimsIn = ({ page }: Visit): ReadonlyMap<string, string> =>
  new Map([...page.body.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/gu)].map(([, name = "", value = ""]) => [name, value]));

const replacing = (path: string, replace: (members: Record<string, unknown>) => object) => (send: Send): Send => async (request) => {
  const response = await send(request);
  if (new URL(request.url).pathname !== path) return response;
  return Response.json(replace(Object.fromEntries(parseMembers(await response.text()))));
};

const rewritten = (path: string, name: string, value: string) => (url: URL): URL => {
  if (url.pathname !== path) return url;
  const changed = new URL(url);
  changed.searchParams.set(name, value);
  return changed;
};

const attemptCookies = (visitor: Visitor): readonly string[] =>
  [...visitor.cookiesAt(clientOrigin).keys()].filter((name) => name.startsWith("__Host-saniwa-client-attempt"));

const expectRejected = async (demo: RunningDemo, visit: Visit, notice: string): Promise<void> => {
  expect([visit.page.status, visit.page.title, visit.page.notice]).toEqual([400, "ログインエラー", notice]);
  expect(demo.errors).toEqual([]);
};

describe("クライアントアプリのログイン", () => {
  it("ログインの開始、同意、ID Token の検証、UserInfo の表示まで完了する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const result = await logIn(demo, visitor);

    expect([result.url.href, result.page.status, result.page.title]).toEqual([`${clientOrigin}/`, 200, "ログイン結果"]);
    const claims = claimsIn(result);
    expect([claims.get("iss"), claims.get("aud"), claims.get("preferred_username")]).toEqual([providerOrigin, "demo-client", "demo"]);
    expect(claims.get("nonce")).toMatch(/^[\w-]{43}$/u);
    expect([...visitor.cookiesAt(clientOrigin).keys()]).toEqual(["__Host-saniwa-client-login"]);
    expect(demo.errors).toEqual([]);
  });

  it("認可リクエストに state、nonce、S256 の code_challenge を付け、選択した prompt と max_age を渡す", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const { redirects } = await visitor.submit(await visitor.open(), "login", { prompt: "login", max_age: "60" });
    const parameters = redirects[0]?.searchParams;
    expect([parameters?.get("prompt"), parameters?.get("max_age"), parameters?.get("code_challenge_method")]).toEqual(["login", "60", "S256"]);
    for (const name of ["state", "nonce", "code_challenge"]) expect(parameters?.get(name)).toMatch(/^[\w-]{43}$/u);
    expect(parameters?.has("client_secret")).toBe(false);
  });

  it("OpenID Provider にログイン済みなら prompt=none で完了し、未ログインならエラーコードを表示する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const start = () => visitor.open().then((home) => visitor.submit(home, "login", { prompt: "none" }));
    const rejected = await start();
    await expectRejected(demo, rejected, "OpenID Provider がエラーを返しました。");
    expect(claimsIn(rejected).get("error")).toBe("login_required");

    await visitor.submit(await logIn(demo, visitor), "logout");
    expect((await start()).page.title).toBe("ログイン結果");
  });

  it("max_age=0 では、同意までの時間が過ぎても、再認証の結果を受け付ける", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const login = await visitor.submit(await visitor.open(), "login", { max_age: "0" });
    demo.advance(30);
    const consent = await visitor.submit(login, "login", demo.credentials);
    demo.advance(30);
    expect((await visitor.submit(consent, "consent")).page.title).toBe("ログイン結果");
  });

  it("クライアントのログアウトでは、クライアントのログインだけを終了する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const result = await logIn(demo, visitor);
    const before = new Map(visitor.cookiesAt(clientOrigin));
    const loggedOut = await visitor.submit(result, "logout");

    expect(loggedOut.page.title).toBe("デモ用クライアント");
    expect(visitor.cookiesAt(clientOrigin).size).toBe(0);
    for (const [name, value] of before) visitor.cookiesAt(clientOrigin).set(name, value);
    expect((await visitor.open()).page.title).toBe("デモ用クライアント");
    expect((await visitor.visit(accountUrl)).page.body).toContain("<dd>demo</dd>");
  });

  it.each(["login", "logout"])("別のオリジンからの送信を拒否する: %s", async (operation) => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const home = operation === "login" ? await visitor.open() : await logIn(demo, visitor);
    expect((await visitor.submit(home, operation, {}, "https://attacker.test")).page.status).toBe(403);
    expect((await visitor.open()).page.title).toBe(home.page.title);
  });
});

describe("クライアントアプリの検証", () => {
  it("2つのタブで始めたログインを、交互に進めて両方とも完了する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const first = await visitor.submit(await visitor.open(), "login", { prompt: "login" });
    const second = await visitor.submit(await visitor.open(), "login", { prompt: "login" });
    expect(attemptCookies(visitor)).toHaveLength(2);

    const consent = await visitor.submit(first, "login", demo.credentials);
    expect((await visitor.submit(consent, "consent")).page.title).toBe("ログイン結果");
    expect(attemptCookies(visitor)).toHaveLength(1);
    expect((await visitor.submit(second, "login", demo.credentials)).page.title).toBe("ログイン結果");
    expect(attemptCookies(visitor)).toEqual([]);
    expect(demo.errors).toEqual([]);
  });

  it("片方のタブのログインが失敗しても、もう片方のタブのログインは完了する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const first = await visitor.submit(await visitor.open(), "login");
    const second = await visitor.submit(await visitor.open(), "login");
    await expectRejected(demo, await visitor.submit(first, "cancel"), "OpenID Provider がエラーを返しました。");
    const consent = await visitor.submit(second, "login", demo.credentials);
    expect((await visitor.submit(consent, "consent")).page.title).toBe("ログイン結果");
  });

  it("手続きの Cookie は、state を含まない名前と、手続きの有効期間と同じ Max-Age を持つ", async () => {
    const demo = await startDemo();
    const response = await demo.client(new Request(new URL("/login", clientOrigin), { method: "POST", headers: { origin: clientOrigin } }));
    const state = new URL(response.headers.get("location") ?? "").searchParams.get("state") ?? "";
    const [cookie = "", ...others] = response.headers.getSetCookie();
    expect(others).toEqual([]);
    expect(cookie).toMatch(/^__Host-saniwa-client-attempt-[\w-]{43}=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600$/u);
    expect(cookie).not.toContain(state);
  });

  it("別の手続きの Cookie の値を state に対応する名前で送っても、state の不一致として拒否する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    await visitor.submit(await visitor.open(), "login");
    const cookies = visitor.cookiesAt(clientOrigin);
    const [secret = ""] = cookies.values();
    cookies.set(`__Host-saniwa-client-attempt-${digestOf("other")}`, secret);
    const forged = new URL(`/callback?code=${"a".repeat(43)}&state=other&iss=${encodeURIComponent(providerOrigin)}`, clientOrigin);
    await expectRejected(demo, await visitor.visit(forged), "認可レスポンスの state が一致しません。");
  });

  it("知らない state の認可レスポンスを拒否し、進行中のログインは継続できる", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const login = await visitor.submit(await visitor.open(), "login");
    const forged = new URL(`/callback?code=${"a".repeat(43)}&state=other&iss=${encodeURIComponent(providerOrigin)}`, clientOrigin);
    await expectRejected(demo, await visitor.visit(forged), "ログインの手続きが見つかりません。");

    const consent = await visitor.submit(login, "login", demo.credentials);
    expect((await visitor.submit(consent, "consent")).page.title).toBe("ログイン結果");
  });

  it("認可レスポンスの iss が一致しなければ、認可コードを送信せずに拒否する", async () => {
    const sent: string[] = [];
    const demo = await startDemo((send) => (request) => {
      sent.push(new URL(request.url).pathname);
      return send(request);
    });
    const visitor = createVisitor(demo, undefined, rewritten("/callback", "iss", "https://attacker.test"));
    await expectRejected(demo, await logIn(demo, visitor), "認可レスポンスの iss が一致しません。");
    expect(sent).toEqual(["/.well-known/openid-configuration"]);
  });

  it("使用済みの認可レスポンスと、別のブラウザで受け取った認可レスポンスを拒否する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    const { redirects } = await logIn(demo, visitor);
    const callback = redirects.find(({ pathname }) => pathname === "/callback");
    if (callback === undefined) throw new Error("認可レスポンスがありません");
    await expectRejected(demo, await visitor.visit(callback), "ログインの手続きが見つかりません。");
    await expectRejected(demo, await createVisitor(demo).visit(callback), "ログインの手続きが見つかりません。");
  });

  it("nonce が一致しない ID Token を拒否する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo, undefined, rewritten("/authorize", "nonce", "other"));
    await expectRejected(demo, await logIn(demo, visitor), "ID Token の nonce が一致しません。");
    expect((await visitor.open()).page.title).toBe("デモ用クライアント");
  });

  it("署名の後に内容を変更した ID Token を拒否する", async () => {
    const demo = await startDemo(replacing("/token", (members) => {
      const [header, payload = "", signature] = String(members["id_token"]).split(".");
      const claims = Object.fromEntries(parseMembers(Buffer.from(payload, "base64url").toString("utf8")));
      return { ...members, id_token: [header, Buffer.from(JSON.stringify({ ...claims, sub: "other" })).toString("base64url"), signature].join(".") };
    }));
    await expectRejected(demo, await logIn(demo, createVisitor(demo)), "ID Token の署名が正しくありません。");
  });

  it("alg が none の ID Token を拒否する", async () => {
    const demo = await startDemo(replacing("/token", (members) => {
      const [, payload] = String(members["id_token"]).split(".");
      return { ...members, id_token: `${Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url")}.${payload}.` };
    }));
    await expectRejected(demo, await logIn(demo, createVisitor(demo)), "ID Token の署名アルゴリズムに対応していません。");
  });

  it.each([
    ["iss", { issuer: ServerUri.from("https://attacker.test") }, "ID Token の iss が一致しません。"],
    ["aud", { audience: ClientId.from("other-client") }, "ID Token の aud が一致しません。"],
    ["exp", { expiresAt: int(1_800_000_000) }, "ID Token の有効期限が切れています。"],
    ["nonce の欠落", { nonce: none<Nonce>() }, "ID Token の nonce が一致しません。"],
    ["auth_time", { authTime: int(1_799_999_999) }, "ID Token の auth_time が max_age を満たしていません。"],
    ["sub", {}, "UserInfo の sub が ID Token と一致しません。"],
  ])("正しく署名した ID Token でも内容を検証する: %s", async (_label, changed, notice) => {
    const key = await generateSigningKey();
    const nonces: string[] = [];
    const now = int(1_800_000_000);
    const demo = await startDemo((send) => replacing("/jwks", () => ({ keys: [key.publicJwk] }))(replacing("/token", (members) => ({
      ...members,
      id_token: key.signIdToken(IdTokenClaims.of({
        issuer: ServerUri.from(providerOrigin),
        subject: AccountId.from("other"),
        audience: ClientId.from("demo-client"),
        expiresAt: add(now, int(60)),
        issuedAt: now,
        authTime: now,
        nonce: some(Nonce.from(nonces[0])),
        ...changed,
      })),
    }))(send)));
    const visitor = createVisitor(demo, undefined, (url) => {
      const nonce = url.searchParams.get("nonce");
      if (nonce !== null) nonces.push(nonce);
      return url;
    });
    await expectRejected(demo, await logIn(demo, visitor, { max_age: "0" }), notice);
  });

  it("OpenID Provider に接続できなければ、内容を画面に含めずに通知する", async () => {
    const failure = new Error("connect detail");
    const demo = await startDemo(() => () => Promise.reject(failure));
    const visitor = createVisitor(demo);
    const { page } = await visitor.submit(await visitor.open(), "login");
    expect([page.status, page.notice]).toEqual([502, "OpenID Provider に接続できません。"]);
    expect(page.body).not.toContain("connect detail");
    expect(demo.errors).toEqual([failure]);
  });
});

describe("アカウントの画面", () => {
  it("ログイン中のアカウントを表示し、ログアウトを適用する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    expect((await visitor.visit(accountUrl)).page.body).toContain("ログイン中のアカウントはありません。");
    await logIn(demo, visitor);

    const accounts = await visitor.visit(accountUrl);
    expect([accounts.page.status, accounts.page.title]).toEqual([200, "ログイン中のアカウント"]);
    const loggedOut = await visitor.submit(accounts, "account");
    expect([loggedOut.url.href, loggedOut.page.notice]).toEqual([accountUrl.href, undefined]);
    expect(loggedOut.page.body).toContain("ログイン中のアカウントはありません。");
  });

  it("古い Cookie の値で送ったログアウトは完了と表示せず、最新の Cookie でログイン中のアカウントを表示する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    await logIn(demo, visitor);
    const cookies = visitor.cookiesAt(providerOrigin);
    const stale = cookies.get(loginCookieName) ?? "";
    const accounts = await visitor.visit(accountUrl);
    await visitor.submit(await visitor.open(), "logout");
    const login = await visitor.submit(await visitor.open(), "login", { prompt: "login" });
    await visitor.submit(login, "login", demo.credentials);
    expect(cookies.get(loginCookieName)).not.toBe(stale);

    const form = accounts.page.form("account");
    const response = await demo.provider(new Request(accountUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: providerOrigin, cookie: `${loginCookieName}=${stale}` },
      body: new URLSearchParams(form.fields).toString(),
    }));
    expect([response.status, response.headers.getSetCookie()]).toEqual([303, []]);
    const { page } = await visitor.visit(new URL(response.headers.get("location") ?? "", accountUrl));
    expect(page.notice).toBe("ログアウトを適用できませんでした。ログイン中のアカウントを確認してください。");
    expect(page.body).toContain("<dd>demo</dd>");
  });

  it("別のオリジンからのログアウトを拒否する", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    await logIn(demo, visitor);
    const refused = await visitor.submit(await visitor.visit(accountUrl), "account", {}, clientOrigin);
    expect(refused.page.status).toBe(403);
    expect((await visitor.visit(accountUrl)).page.body).toContain("<dd>demo</dd>");
  });

  it("ログアウトを二重に送信しても、適用できなかったとは通知しない", async () => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    await logIn(demo, visitor);
    const accounts = await visitor.visit(accountUrl);
    await visitor.submit(accounts, "account");
    const { page } = await visitor.submit(accounts, "account");
    expect([page.status, page.notice]).toEqual([200, undefined]);
    expect(page.body).toContain("ログイン中のアカウントはありません。");
  });

  it.each(["", "account=", "account=other", "account=a&account=b"])("対象のアカウントがログイン中でない送信では通知しない: %s", async (body) => {
    const demo = await startDemo();
    const visitor = createVisitor(demo);
    await logIn(demo, visitor);
    const headers = { "content-type": "application/x-www-form-urlencoded", origin: providerOrigin };
    const { page } = await visitor.visit(accountUrl, { method: "POST", headers, body });
    expect([page.status, page.notice]).toEqual([200, undefined]);
    expect(page.body).toContain("<dd>demo</dd>");
  });
});
