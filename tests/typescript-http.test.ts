import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import type { webcrypto } from "node:crypto";
import fs from "node:fs";
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { inspect } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { createClientSecret, createOpenIdProvider } from "../generated/typescript/http.ts";
import type { HttpRequest, HttpResponse, Interaction } from "../generated/typescript/http.ts";
import { rs256Signer } from "../generated/typescript/jose.ts";
import { nodeListener } from "../generated/typescript/node.ts";
import * as $ from "../generated/typescript/runtime.ts";
import * as s from "../generated/typescript/session.ts";
import { sqliteDb } from "../generated/typescript/sqlite.ts";
import { emptyState, memoryStore, standardPlugins } from "../generated/typescript/standard.ts";
import type { Store } from "../generated/typescript/standard.ts";
import { digestOf } from "../generated/typescript/std.ts";
import { entryStore, seed } from "../generated/typescript/storage.ts";

const rsa = () => generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
const [key, otherKey] = [rsa(), rsa()];
const settings = s.OpSettings.of({ pkce: s.PkceRequirement.AllClients });
const alice = s.AccountId.from("alice");
const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"; // RFC 7636 Appendix B
const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const callback = "https://client.example/callback";
const secret = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
const withAlice = (state: s.SessionState) => s.SessionState.of({ ...state, accounts: state.accounts.union($.ValueSet.of(alice)) });

const cleanups: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

const stores: Readonly<Record<string, () => Promise<Store>>> = {
  "メモリ": async () => memoryStore(withAlice(emptyState({ settings }))),
  SQLite: async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-http-"));
    const db = sqliteDb(path.join(dir, "op.db"));
    cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }), () => db.close());
    const store = entryStore(db, { settings });
    await seed(store, withAlice);
    return store;
  },
};

const screen = ({ requestId, operation }: Interaction): HttpResponse => ({ status: 200, headers: [["Content-Type", "application/json"]], body: JSON.stringify({ requestId, operation }) });

const opOf = async (store: Store, config: Partial<s.Config> = {}, errors: unknown[] = []) =>
  createOpenIdProvider({
    plugins: standardPlugins(store),
    config: { ...s.modelConfig, codeLifetime: s.Duration.from(60), accessTokenLifetime: s.Duration.from(600), ...config },
    signer: rs256Signer(key),
    host: { claims: async () => ({ name: "Alice" }), interact: async (interaction) => screen(interaction), onError: (error) => void errors.push(error) },
  });
type Op = Awaited<ReturnType<typeof opOf>>;

const header = (response: HttpResponse, name: string): string | undefined => response.headers.find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1];
const locationOf = (response: HttpResponse): URL => new URL(header(response, "location") ?? "about:blank");
const cookieOf = (response: HttpResponse): string => (header(response, "set-cookie") ?? "").split(";")[0] ?? "";

const basic = (id: string, password: string): string => `Basic ${Buffer.from(`${encodeURIComponent(id)}:${encodeURIComponent(password)}`).toString("base64")}`;
const standard = { response_type: "code", client_id: "c1", redirect_uri: callback, scope: "openid profile", state: "a b&c=d", nonce: "n-0S6", code_challenge: challenge, code_challenge_method: "S256" };
type Changes = Readonly<Record<string, string | undefined>>;
const query = (changed: Changes = {}): string => {
  const entries = Object.entries({ ...standard, ...changed }).filter((x): x is [string, string] => x[1] !== undefined);
  return new URLSearchParams(entries).toString();
};
const get = (target: string, cookie?: string): HttpRequest => ({ method: "GET", target, headers: cookie === undefined ? {} : { cookie }, body: "" });
const postForm = (target: string, body: string, headers: Readonly<Record<string, string>> = {}): HttpRequest => ({
  method: "POST", target, body, headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
});
const exchangeBody = (code: string, changed: Changes = {}): string => {
  const entries = Object.entries({ grant_type: "authorization_code", code, redirect_uri: callback, code_verifier: verifier, ...changed }).filter((x): x is [string, string] => x[1] !== undefined);
  return new URLSearchParams(entries).toString();
};
const requestIdOf = (response: HttpResponse): string => String((JSON.parse(response.body) as { requestId: string }).requestId);

/** ログインと同意を済ませて、認可応答を得る */
const signIn = async (op: Op, changed: Changes = {}): Promise<{ readonly response: HttpResponse; readonly cookie: string }> => {
  const first = await op.handle(get(`/authorize?${query(changed)}`));
  const cookie = cookieOf(first);
  const at = get("/", cookie);
  const login = await op.login(at, requestIdOf(first), alice);
  if (login.kind !== "Responded") throw new Error(login.reason);
  if (login.response.status === 303) return { response: login.response, cookie };
  const consent = await op.consent(at, requestIdOf(first));
  if (consent.kind !== "Responded") throw new Error(consent.reason);
  return { response: consent.response, cookie };
};
const issue = async (op: Op): Promise<string> => locationOf((await signIn(op)).response).searchParams.get("code") ?? "";

describe.each(Object.keys(stores))("ソケット越しの認可コードフロー (%s)", (name) => {
  const listen = async (op: Op): Promise<string> => {
    // ログインと同意の画面を持つ、OP を組み込む側のサーバー
    const app = async (request: HttpRequest): Promise<HttpResponse> => {
      if (request.target !== "/screen") return op.handle(request);
      const form = new URLSearchParams(request.body);
      const requestId = form.get("requestId") ?? "";
      const acted = form.get("operation") === "Login" ? await op.login(request, requestId, alice) : await op.consent(request, requestId);
      return acted.kind === "Responded" ? acted.response : { status: 403, headers: [], body: acted.reason };
    };
    const server: Server = createServer(nodeListener(app));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    cleanups.push(() => new Promise<void>((resolve) => void server.close(() => resolve())));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  };

  it("メタデータの取得から、ID Token の署名の検証まで通る", async () => {
    const make = stores[name];
    if (make === undefined) throw new Error(name);
    const base = await listen(await opOf(await make()));
    const at = (uri: string): string => `${base}${new URL(uri).pathname}`;
    const before = Math.floor(Date.now() / 1000);

    const discovery = await fetch(`${base}/.well-known/openid-configuration`);
    expect(discovery.headers.get("content-type")).toBe("application/json");
    const metadata = (await discovery.json()) as Readonly<Record<string, string>>;
    expect(metadata).toEqual({
      issuer: "https://op.example",
      authorization_endpoint: "https://op.example/authorize",
      token_endpoint: "https://op.example/token",
      jwks_uri: "https://op.example/jwks",
      scopes_supported: ["address", "email", "openid", "phone", "profile"],
      userinfo_endpoint: "https://op.example/userinfo",
      claims_supported: [
        "address", "birthdate", "email", "email_verified", "family_name", "gender", "given_name", "locale", "middle_name", "name", "nickname", "phone_number", "phone_number_verified",
        "picture", "preferred_username", "profile", "sub", "updated_at", "website", "zoneinfo",
      ],
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
      token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
      code_challenge_methods_supported: ["S256"],
      prompt_values_supported: ["consent", "create", "login", "none", "select_account"],
      request_parameter_supported: false,
      request_uri_parameter_supported: false,
      authorization_response_iss_parameter_supported: true,
    });

    const first = await fetch(`${at(metadata["authorization_endpoint"] ?? "")}?${query()}`, { redirect: "manual" });
    expect(first.status).toBe(200);
    const setCookie = first.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/^__Host-op_browser=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax$/u);
    const cookie = setCookie.split(";")[0] ?? "";
    let shown = (await first.json()) as { requestId: string; operation: string };
    expect(shown.operation).toBe("Login");
    const submit = (): Promise<Response> => fetch(`${base}/screen`, { method: "POST", redirect: "manual", headers: { cookie }, body: new URLSearchParams(shown) });
    shown = (await (await submit()).json()) as typeof shown;
    expect(shown.operation).toBe("Consent");
    const redirected = await submit();
    expect(redirected.status).toBe(303);
    expect(redirected.headers.get("cache-control")).toBe("no-store");
    const location = new URL(redirected.headers.get("location") ?? "");
    expect(location.origin + location.pathname).toBe(callback);
    expect(location.searchParams.get("state")).toBe("a b&c=d");
    expect(location.searchParams.get("iss")).toBe("https://op.example");
    expect(location.searchParams.get("error")).toBeNull();

    const exchange = (): Promise<Response> =>
      fetch(at(metadata["token_endpoint"] ?? ""), {
        method: "POST",
        headers: { authorization: basic("c1", secret), "content-type": "application/x-www-form-urlencoded" },
        body: exchangeBody(location.searchParams.get("code") ?? ""),
      });
    const exchanged = await exchange();
    expect(exchanged.status).toBe(200);
    expect(exchanged.headers.get("cache-control")).toBe("no-store");
    expect(exchanged.headers.get("pragma")).toBe("no-cache");
    const tokens = (await exchanged.json()) as Readonly<Record<string, string>>;
    expect(Object.keys(tokens).sort()).toEqual(["access_token", "expires_in", "id_token", "scope", "token_type"]);
    expect(tokens).toMatchObject({ token_type: "Bearer", expires_in: 600, scope: "openid profile" });
    const profile = await fetch(at(metadata["userinfo_endpoint"] ?? ""), { headers: { authorization: `Bearer ${tokens["access_token"]}` } });
    expect([profile.status, profile.headers.get("cache-control"), await profile.json()]).toEqual([200, "no-store", { sub: "alice", name: "Alice" }]);

    // 検証は、実装の verify を使わず、公開された鍵だけで行う
    const { keys } = (await (await fetch(at(metadata["jwks_uri"] ?? ""))).json()) as { keys: readonly (webcrypto.JsonWebKey & { kid: string })[] };
    const [head = "", payload = "", signature = ""] = (tokens["id_token"] ?? "").split(".");
    const parsed = JSON.parse(Buffer.from(head, "base64url").toString()) as { alg: string; kid: string };
    expect(parsed.alg).toBe("RS256");
    const jwk = keys.find((k) => k.kid === parsed.kid);
    if (jwk === undefined) throw new Error("署名の鍵が公開されていません");
    expect(verify("sha256", Buffer.from(`${head}.${payload}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(signature, "base64url"))).toBe(true);
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as Readonly<Record<string, unknown>>;
    expect(claims).toMatchObject({ iss: metadata["issuer"], sub: "alice", aud: "c1", nonce: "n-0S6" });
    expect(Number(claims["exp"]) - Number(claims["iat"])).toBe(3600);
    expect(Number(claims["iat"])).toBeGreaterThanOrEqual(before);
    expect(Number(claims["auth_time"])).toBeGreaterThanOrEqual(before);
    expect(Number(claims["auth_time"])).toBeLessThanOrEqual(Number(claims["iat"]));

    const replayed = await exchange();
    expect(replayed.status).toBe(400);
    expect(await replayed.json()).toEqual({ error: "invalid_grant" });
  });

  it("2回目の認可リクエストは、画面を出さずにコードを返す", async () => {
    const make = stores[name];
    if (make === undefined) throw new Error(name);
    const op = await opOf(await make());
    const { cookie } = await signIn(op);
    const again = await op.handle(get(`/authorize?${query({ prompt: "none", state: undefined })}`, cookie));
    expect(again.status).toBe(303);
    expect(header(again, "set-cookie")).toBeUndefined();
    expect([...locationOf(again).searchParams.keys()]).toEqual(["code", "iss"]);
  });

  it("本文が上限を超えれば 413 を返す", async () => {
    const make = stores[name];
    if (make === undefined) throw new Error(name);
    const base = await listen(await opOf(await make()));
    expect((await fetch(`${base}/token`, { method: "POST", body: "a".repeat(70_000) })).status).toBe(413);
  });
});

describe("node:http への接続", () => {
  it("204 の応答には Content-Length を付けない", async () => {
    const server = createServer(nodeListener(async () => ({ status: 204, headers: [], body: "" })));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    cleanups.push(() => new Promise<void>((resolve) => void server.close(() => resolve())));
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    expect([response.status, response.headers.get("content-length")]).toEqual([204, null]);
  });
});

const memoryOp = async (config: Partial<s.Config> = {}, errors: unknown[] = []): Promise<Op> => opOf(memoryStore(withAlice(emptyState({ settings }))), config, errors);

describe("認可エンドポイント", () => {
  const errorOf = async (op: Op, target: string): Promise<string | null> => {
    const response = await op.handle(get(target));
    expect(response.status, target).toBe(303);
    expect(header(response, "location")?.startsWith(`${callback}?`), target).toBe(true);
    const { searchParams } = locationOf(response);
    expect(searchParams.get("code")).toBeNull();
    expect(searchParams.get("iss")).toBe("https://op.example");
    return searchParams.get("error");
  };

  it("client_id か redirect_uri が無いか、重複するか、登録と違えば、リダイレクトしない", async () => {
    const op = await memoryOp();
    const targets = [
      query({ client_id: undefined }), query({ client_id: "" }), query({ client_id: "unknown" }), `${query()}&client_id=c1`,
      query({ redirect_uri: undefined }), query({ redirect_uri: "https://attacker.example/callback" }), `${query()}&redirect_uri=${encodeURIComponent(callback)}`,
      query({ redirect_uri: "javascript:alert(1)" }), query({ redirect_uri: `${callback}/../x` }),
    ];
    for (const target of targets) {
      const response = await op.handle(get(`/authorize?${target}`));
      expect(response.status, target).toBe(400);
      expect(header(response, "location"), target).toBeUndefined();
    }
  });

  it("パラメーターの誤りを、対応するエラーで返す", async () => {
    const op = await memoryOp();
    const cases: readonly (readonly [Changes, string])[] = [
      [{ response_type: undefined }, "invalid_request"],
      [{ response_type: "token" }, "unsupported_response_type"],
      [{ scope: undefined }, "invalid_scope"],
      [{ scope: "profile" }, "invalid_scope"],
      [{ code_challenge_method: undefined }, "invalid_request"],
      [{ code_challenge_method: "plain" }, "invalid_request"],
      [{ code_challenge: undefined }, "invalid_request"],
      [{ code_challenge: "short" }, "invalid_request"],
      [{ request: "x" }, "request_not_supported"],
      [{ request_uri: "https://client.example/request" }, "request_uri_not_supported"],
      [{ response_mode: "fragment" }, "invalid_request"],
      [{ max_age: "-1" }, "invalid_request"],
      [{ id_token_hint: "x.y.z" }, "invalid_request"],
      [{ nonce: "n".repeat(513) }, "invalid_request"],
      [{ prompt: "none" }, "login_required"],
      [{ prompt: "none login" }, "invalid_request"],
    ];
    for (const [changed, error] of cases) expect(await errorOf(op, `/authorize?${query(changed)}`), JSON.stringify(changed)).toBe(error);
  });

  it("重複したパラメーターと、読めないパラメーターを拒否する", async () => {
    const op = await memoryOp();
    for (const added of ["&nonce=other", "&unknown=1&unknown=1", "&display=%zz", "&%ff=1", "&nonce="]) expect(await errorOf(op, `/authorize?${query()}${added}`), added).toBe("invalid_request");
    const repeated = await op.handle(get(`/authorize?${query()}&state=second`));
    expect(locationOf(repeated).searchParams.get("error")).toBe("invalid_request");
    expect(locationOf(repeated).searchParams.has("state")).toBe(false);
  });

  it("知らないパラメーターと、値の無いパラメーターを無視する", async () => {
    const op = await memoryOp();
    const response = await op.handle(get(`/authorize?${query()}&unknown=1&max_age=&request=&response_mode=query`));
    expect(response.status).toBe(200);
  });

  it("上限を超える max_age も受け付ける", async () => {
    const op = await memoryOp();
    for (const max_age of ["2592000", "9".repeat(400)]) expect((await op.handle(get(`/authorize?${query({ max_age })}`))).status).toBe(200);
  });

  it("redirect_uri にあるクエリを残す", async () => {
    const [, first] = [...s.modelConfig.registeredClients][0] ?? [];
    if (first === undefined) throw new Error("クライアントがありません");
    const uri = `${callback}?tenant=1`;
    const registeredClients = s.modelConfig.registeredClients.put(s.ClientId.from("c1"), s.ClientRegistration.of({ ...first, redirectUris: $.ValueSet.of(s.RedirectUri.from(uri)) }));
    const op = await memoryOp({ registeredClients });
    const response = await op.handle(get(`/authorize?${query({ redirect_uri: uri, prompt: "none" })}`));
    expect(header(response, "location")).toMatch(/^https:\/\/client\.example\/callback\?tenant=1&error=login_required&/u);
  });

  it("POST は、同じパラメーターの GET に変える", async () => {
    const op = await memoryOp();
    const posted = await op.handle(postForm("/authorize", `${query()}&x=#\r\n日`));
    expect(posted.status).toBe(303);
    expect(header(posted, "location")).toBe(`/authorize?${query()}&x=%23%0D%0A%E6%97%A5`);
    expect((await op.handle(get(header(posted, "location") ?? ""))).status).toBe(200);
    expect((await op.handle({ ...postForm("/authorize", query()), headers: {} })).status).toBe(415);
    const refused = await op.handle({ ...get("/authorize"), method: "PUT" });
    expect([refused.status, header(refused, "allow")]).toEqual([405, "GET, POST"]);
  });

  it("id_token_hint のアカウントと異なるログインを拒否し、ほかの鍵で署名した値を拒否する", async () => {
    const op = await memoryOp();
    const hintFrom = (signer: ReturnType<typeof rs256Signer>, claims: object) => signer.sign({ iss: "https://op.example", ...claims });
    const bob = await hintFrom(rs256Signer(key), { sub: "bob", exp: 1 });
    const first = await op.handle(get(`/authorize?${query({ id_token_hint: bob })}`));
    expect(first.status).toBe(200);
    const acted = await op.login(get("/", cookieOf(first)), requestIdOf(first), alice);
    expect(acted.kind === "Responded" ? locationOf(acted.response).searchParams.get("error") : acted.reason).toBe("login_required");
    expect(await errorOf(op, `/authorize?${query({ id_token_hint: await hintFrom(rs256Signer(otherKey), { sub: "alice" }) })}`)).toBe("invalid_request");
    expect(await errorOf(op, `/authorize?${query({ id_token_hint: await hintFrom(rs256Signer(key), { sub: "alice", iss: "https://other.example" }) })}`)).toBe("invalid_request");
  });

  it("操作は、認可リクエストを始めたブラウザだけが行える", async () => {
    const op = await memoryOp();
    const [mine, other] = [await op.handle(get(`/authorize?${query()}`)), await op.handle(get(`/authorize?${query()}`))];
    const id = requestIdOf(mine);
    expect(await op.login(get("/", cookieOf(other)), id, alice)).toEqual({ kind: "Refused", reason: "WrongBrowser" });
    expect(await op.login(get("/"), id, alice)).toEqual({ kind: "Refused", reason: "WrongBrowser" });
    expect(await op.login(get("/", cookieOf(mine)), "unknown", alice)).toEqual({ kind: "Refused", reason: "UnknownRequest" });
    const cancelled = await op.cancel(get("/", cookieOf(mine)), id);
    expect(cancelled.kind === "Responded" ? locationOf(cancelled.response).searchParams.get("error") : cancelled.reason).toBe("access_denied");
  });
});

describe("トークンエンドポイント", () => {
  const errorOf = (response: HttpResponse): readonly unknown[] => {
    expect(header(response, "cache-control")).toBe("no-store");
    expect(header(response, "content-type")).toBe("application/json");
    expect(header(response, "www-authenticate")).toBe(response.status === 401 ? 'Basic realm="op", charset="UTF-8"' : undefined);
    return [response.status, (JSON.parse(response.body) as { error: string }).error];
  };
  const authorization = basic("c1", secret);

  it("クライアントの認証の失敗は、どの方法でも 401 と invalid_client にする", async () => {
    const op = await memoryOp();
    const code = await issue(op);
    const failures: readonly HttpRequest[] = [
      postForm("/token", exchangeBody(code), { authorization: basic("c1", "wrong") }),
      postForm("/token", exchangeBody(code), { authorization: basic("unknown", secret) }),
      postForm("/token", exchangeBody(code), { authorization: "Basic !!!" }),
      postForm("/token", exchangeBody(code), { authorization: `Basic ${Buffer.from("c1").toString("base64")}` }),
      postForm("/token", exchangeBody(code), { authorization: `Basic ${Buffer.from("c1:%zz").toString("base64")}` }),
      postForm("/token", exchangeBody(code), { authorization: "Bearer token" }),
      postForm("/token", exchangeBody(code)),
      postForm("/token", exchangeBody(code, { client_id: "c1" })),
      postForm("/token", exchangeBody(code, { client_id: "c1", client_secret: secret })),
    ];
    for (const request of failures) expect(errorOf(await op.handle(request)), JSON.stringify(request)).toEqual([401, "invalid_client"]);
    // 失敗しても、コードは使える
    expect((await op.handle(postForm("/token", exchangeBody(code), { authorization }))).status).toBe(200);
  });

  it("形式の誤りと、対応しない grant_type を拒否する", async () => {
    const op = await memoryOp();
    const code = await issue(op);
    const send = async (body: string, headers: Readonly<Record<string, string>> = {}) => errorOf(await op.handle(postForm("/token", body, { authorization, ...headers })));
    expect(await send(`${exchangeBody(code)}&code=${code}`)).toEqual([400, "invalid_request"]);
    expect(await send(`${exchangeBody(code)}&x=%zz`)).toEqual([400, "invalid_request"]);
    expect(await send(exchangeBody(code, { client_id: "c1", client_secret: secret }))).toEqual([400, "invalid_request"]);
    expect(await send(exchangeBody(code, { client_id: "c2" }))).toEqual([400, "invalid_request"]);
    expect(await send(exchangeBody(code, { redirect_uri: undefined }))).toEqual([400, "invalid_request"]);
    expect(await send(exchangeBody(code, { code: undefined }))).toEqual([400, "invalid_request"]);
    expect(await send(exchangeBody(code, { grant_type: undefined }))).toEqual([400, "invalid_request"]);
    expect(await send(exchangeBody(code, { grant_type: "refresh_token" }))).toEqual([400, "unsupported_grant_type"]);
    expect(await send(exchangeBody(code), { "content-type": "application/json" })).toEqual([400, "invalid_request"]);
    expect(await send(exchangeBody("u".repeat(43)))).toEqual([400, "invalid_grant"]);
    expect(await send(exchangeBody(code, { code_verifier: verifier.replace("d", "e") }))).toEqual([400, "invalid_grant"]);
    expect(await send(exchangeBody(code, { code_verifier: undefined }))).toEqual([400, "invalid_grant"]);
    expect(await send(exchangeBody(code, { redirect_uri: `${callback}/` }))).toEqual([400, "invalid_grant"]);
    const got = await op.handle(get("/token"));
    expect([got.status, header(got, "allow")]).toEqual([405, "POST"]);
    expect((await op.handle(postForm("/token", exchangeBody(code, { client_id: "c1" }), { authorization }))).status).toBe(200);
  });

  it("Basic の識別子と秘密を、form の符号化で復号する", async () => {
    const [, first] = [...s.modelConfig.registeredClients][0] ?? [];
    if (first === undefined) throw new Error("クライアントがありません");
    const id = "c:1 é";
    const created = createClientSecret({ ...standardPlugins(memoryStore(emptyState({ settings }))) });
    const password = created.secret.reveal();
    const op = await memoryOp({
      registeredClients: s.modelConfig.registeredClients.put(s.ClientId.from(id), s.ClientRegistration.of({ ...first, authentication: s.ClientAuthentication.SecretBasic(created.digest) })),
    });
    const code = locationOf((await signIn(op, { client_id: id })).response).searchParams.get("code") ?? "";
    const plus = `Basic ${Buffer.from(`${encodeURIComponent(id).replaceAll("%20", "+")}:${encodeURIComponent(password).replace(/^./u, (c) => `%${c.charCodeAt(0).toString(16)}`)}`).toString("base64")}`;
    expect((await op.handle(postForm("/token", exchangeBody(code), { authorization: plus }))).status).toBe(200);
  });

  it("失敗の応答と記録に、秘密も理由も出さない", async () => {
    const errors: unknown[] = [];
    const store = memoryStore(withAlice(emptyState({ settings })));
    const op = await opOf(store, {}, errors);
    const code = await issue(op);
    const wrong = "wrong-secret-value";
    const response = await op.handle(postForm("/token", exchangeBody(code), { authorization: basic("c1", wrong) }));
    expect(JSON.stringify(response)).not.toContain(wrong);
    expect(response.body).toBe('{"error":"invalid_client"}');

    const broken = await opOf({ update: () => Promise.reject(new Error("接続先 db.internal に失敗")) }, {}, errors);
    const failed = await broken.handle(postForm("/token", exchangeBody(code), { authorization }));
    expect([failed.status, failed.body]).toEqual([500, "Internal Server Error"]);
    expect(errors).toHaveLength(1);
    expect(String(errors[0])).not.toContain(secret);
  });
});

describe("保存する状態", () => {
  it("認可コード、アクセストークン、Cookie の値、client_secret を、平文で残さない", async () => {
    const authorization = basic("c1", secret);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-plain-"));
    cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
    const db = sqliteDb(path.join(dir, "op.db"));
    const store = entryStore(db, { settings });
    await seed(store, withAlice);
    const op = await opOf(store);
    const { response, cookie } = await signIn(op);
    const code = locationOf(response).searchParams.get("code") ?? "";
    const exchanged = JSON.parse((await op.handle(postForm("/token", exchangeBody(code), { authorization }))).body) as { access_token: string };
    const plain = [code, exchanged.access_token, cookie.split("=")[1] ?? "", secret];
    for (const value of plain) expect(value).toHaveLength(43);
    // 保存した値を読まれても、その値では認証できない
    expect((await op.handle({ ...get("/userinfo"), headers: { authorization: `Bearer ${digestOf(exchanged.access_token)}` } })).status).toBe(401);
    expect((await op.handle(postForm("/token", exchangeBody(code), { authorization: basic("c1", digestOf(secret)) }))).status).toBe(401);
    db.close();
    // 保存先のファイルを、そのまま読む
    const stored = fs.readdirSync(dir).map((name) => fs.readFileSync(path.join(dir, name), "latin1")).join("\n") + inspect(s.modelConfig, { depth: 20 });
    expect(stored).toContain(digestOf(code));
    expect(stored).toContain(digestOf(exchanged.access_token));
    for (const value of plain) expect(stored).not.toContain(value);
  });
});

describe("鍵と署名", () => {
  it("公開する鍵の組に、秘密の値を含めない", async () => {
    const response = await (await memoryOp()).handle(get("/jwks"));
    const { keys } = JSON.parse(response.body) as { keys: readonly object[] };
    expect(keys.map((k) => Object.keys(k).sort())).toEqual([["alg", "e", "kid", "kty", "n", "use"]]);
  });

  it("鍵を替えても、前の鍵で署名した ID Token を検証できる", async () => {
    const old = await rs256Signer(otherKey).sign({ sub: "alice" });
    const rotated = rs256Signer(key, [createPublicKey(otherKey)]);
    expect(await rotated.verify(old)).toEqual({ sub: "alice" });
    expect(rotated.jwks().keys).toHaveLength(2);
    expect(await rs256Signer(key).verify(old)).toBeUndefined();
  });

  it("改ざんした値と、alg を変えた値を拒否する", async () => {
    const signer = rs256Signer(key);
    const [head = "", payload = "", signature = ""] = (await signer.sign({ sub: "alice" })).split(".");
    const encode = (x: object): string => Buffer.from(JSON.stringify(x)).toString("base64url");
    const { kid } = JSON.parse(Buffer.from(head, "base64url").toString()) as { kid: string };
    const forged = [
      `${head}.${encode({ sub: "bob" })}.${signature}`, `${encode({ alg: "none", kid })}.${payload}.`, `${encode({ alg: "HS256", kid })}.${payload}.${signature}`,
      `${head}.${payload}.${signature}=`, `${head}.${payload}`, `${head}.${payload}.${signature}.x`, "",
    ];
    for (const jwt of forged) expect(await signer.verify(jwt), jwt).toBeUndefined();
  });

  it("短い鍵、RSA でない鍵、公開鍵では起動しない", () => {
    expect(() => rs256Signer(generateKeyPairSync("rsa", { modulusLength: 1024 }).privateKey)).toThrow("2048 ビット以上");
    expect(() => rs256Signer(generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey)).toThrow("2048 ビット以上");
    expect(() => rs256Signer(createPublicKey(key))).toThrow("秘密鍵");
  });
});

describe("設定", () => {
  it("発行者とエンドポイントにパスがあれば、メタデータのパスもそれに従う", async () => {
    const uri = (x: string) => s.ServerUri.from(`https://login.example/tenant${x}`);
    const op = await memoryOp({ issuer: uri(""), endpoints: s.Endpoints.of({ authorization: uri("/authorize"), token: uri("/token"), userInfo: uri("/userinfo"), jwks: uri("/jwks") }) });
    const response = await op.handle(get("/tenant/.well-known/openid-configuration"));
    expect(JSON.parse(response.body)).toMatchObject({ issuer: "https://login.example/tenant", token_endpoint: "https://login.example/tenant/token" });
    expect((await op.handle(get("/.well-known/openid-configuration"))).status).toBe(404);
  });

  it("パスが重なるエンドポイントでは起動しない", async () => {
    const at = s.ServerUri.from;
    await expect(memoryOp({ endpoints: s.Endpoints.of({ authorization: at("https://a.example/x"), token: at("https://b.example/x"), userInfo: at("https://a.example/z"), jwks: at("https://a.example/y") }) })).rejects.toThrow("パスが重なっています");
  });
});
