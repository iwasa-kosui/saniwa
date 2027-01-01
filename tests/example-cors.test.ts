import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { BrowserOrigins } from "../examples/typescript-op/browser-origins.ts";
import { ClientName, createProviderConfig } from "../examples/typescript-op/config.ts";
import type { RegisteredClient } from "../examples/typescript-op/config.ts";
import type { RequestSource } from "../examples/typescript-op/domain/request-source.ts";
import { TransportSecurity } from "../examples/typescript-op/domain/response-protection.ts";
import { ProviderState } from "../examples/typescript-op/execution/state.ts";
import { createSweep } from "../examples/typescript-op/execution/sweep.ts";
import { createHandler } from "../examples/typescript-op/handler.ts";
import { Account, AccountDirectory, Password, Username } from "../examples/typescript-op/host/accounts.ts";
import { generateSigningKey } from "../examples/typescript-op/host/keys.ts";
import { hashPassword } from "../examples/typescript-op/host/passwords.ts";
import { createIssuance, systemRandom } from "../examples/typescript-op/host/random.ts";
import { CorsPolicy, withCors } from "../examples/typescript-op/http/cors.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import type { Store } from "../examples/typescript-op/store/memory.ts";
import { equals, int, none, some, ValueSet } from "../generated/typescript/runtime.ts";
import {
  ApplicationType, ClientAuthentication, ClientId, ClientRegistration, ClientSecret, OpSettings, PkceRequirement, RedirectUri, Scope, ServerUri,
} from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import {
  authorizeWithLogin, callback, codeOf, createAuthorization, createBrowser, exchange, formBody, issuer, jsonOf, loopback, pageOf, password, textIn,
} from "./support/example-op.ts";
import type { Provider } from "./support/example-op.ts";
import { observeThrottleStore } from "./support/throttle-store.ts";

const randomText = (): string => randomBytes(32).toString("base64url");
const secrets = { basic: randomText(), post: randomText() };
const digestOf = (text: string) => standardExterns.digestClientSecret(ClientSecret.from(text));
const basic = (client: string, secret: string) => ({ authorization: `Basic ${Buffer.from(`${client}:${secret}`).toString("base64")}` });

const registrationOf = (
  redirectUris: readonly string[],
  authentication: ClientAuthentication = ClientAuthentication.NoAuthentication,
  applicationType?: ApplicationType,
): ClientRegistration =>
  ClientRegistration.of({
    applicationType: applicationType === undefined ? none() : some(applicationType),
    redirectUris: ValueSet.from(redirectUris.map((uri) => RedirectUri.from(uri))),
    authentication,
    scopes: ValueSet.of(Scope.Openid, Scope.Profile),
  });

const clientOf = (id: string, registration: ClientRegistration): RegisteredClient => ({ id: ClientId.from(id), name: ClientName.from(id), registration });

const signingKey = await generateSigningKey();
const created = createProviderConfig(ServerUri.from(issuer), [
  clientOf("public", registrationOf([callback])),
  clientOf("spa", registrationOf(["https://spa.test:443/callback"], ClientAuthentication.NoAuthentication, ApplicationType.Web)),
  clientOf("basic", registrationOf(["https://basic.test/callback"], ClientAuthentication.SecretBasic(digestOf(secrets.basic)))),
  clientOf("post", registrationOf(["https://post.test/callback"], ClientAuthentication.SecretPost(digestOf(secrets.post)))),
  clientOf("native", registrationOf(
    ["https://native.test/callback", "http://127.0.0.1:8080/callback", "com.example.app:/callback"],
    ClientAuthentication.NoAuthentication,
    ApplicationType.Native,
  )),
], TransportSecurity.NotSent, int(0));
if (created.kind === "Err") throw new Error(created.value);
const config = created.value;

const issuance = createIssuance(systemRandom);
const registered = AccountDirectory.register(
  AccountDirectory.empty(),
  Account.of(issuance.accountId(), Username.from("alice"), await hashPassword(Password.from(password), issuance.salt())),
);
if (registered.kind === "Err") throw new Error(registered.value);
const directory = registered.value;

const responses: Response[] = [];

afterEach(() => {
  expect(responses.filter(({ headers }) => headers.has("access-control-allow-credentials"))).toEqual([]);
  responses.length = 0;
});

const createProvider = () => {
  let now = 1_800_000_000;
  let broken = false;
  const errors: unknown[] = [];
  const memory = createMemoryStore(
    ProviderState.initial(OpSettings.of({ pkce: PkceRequirement.AllClients }), directory, int(now)),
    (state) => ProviderState.at(state, int(now)),
  );
  const available = () => {
    if (broken) throw new Error("保存先を利用できません");
  };
  const store: Store<ProviderState> = {
    read: (query) => {
      available();
      return memory.read(query);
    },
    transact: (run) => {
      available();
      return memory.transact(run);
    },
  };
  const throttle = observeThrottleStore();
  const clock = () => int(now);
  const handle = createHandler({
    config, store, throttleStore: throttle.store, signingKey, clock, random: systemRandom, reportError: (error) => errors.push(error),
  });
  return {
    handler: async (request: Request, source: RequestSource = loopback) => {
      const response = await handle(request, source);
      responses.push(response);
      return response;
    },
    throttle,
    errors,
    store,
    state: () => store.read((state) => state),
    advance: (seconds: number) => { now += seconds; },
    sweep: (limit?: number) => createSweep(config, store, throttle.store, clock, limit)(),
    breakStore: () => { broken = true; },
  };
};

const send = (provider: Provider, path: string, init: RequestInit = {}) => provider.handler(new Request(`${issuer}${path}`, init));

const preflight = (provider: Provider, path: string, origin: string) =>
  send(provider, path, { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST", "access-control-request-headers": "authorization" } });

const corsHeadersOf = (response: Response) =>
  Object.fromEntries([...response.headers].filter(([name]) => name === "vary" || name.startsWith("access-control-")));

const allowed = "https://client.test";

const allowedHeaders = { "access-control-allow-origin": allowed, "access-control-expose-headers": "WWW-Authenticate", vary: "Origin" };

const preflightHeaders = (origin: string, methods: string) => ({
  "access-control-allow-origin": origin,
  "access-control-allow-methods": methods,
  "access-control-allow-headers": "Authorization, Content-Type",
});

const metadataPaths = ["/.well-known/openid-configuration", "/jwks"] as const;

const exchangeWithPkce = async (provider: Provider, origin: string) => {
  const authorization = createAuthorization();
  const code = codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice"));
  return exchange(provider, { client_id: "public", code, code_verifier: authorization.verifier }, { origin });
};

const expectRefused = async (origin: string) => {
  const provider = createProvider();
  for (const path of ["/token", "/userinfo"]) {
    const response = await preflight(provider, path, origin);
    expect([response.status, corsHeadersOf(response)]).toEqual([204, { vary: "Origin" }]);
  }
  expect(corsHeadersOf(await exchange(provider, { client_id: "public" }, { origin }))).toEqual({ vary: "Origin" });
  expect(corsHeadersOf(await send(provider, "/userinfo", { headers: { origin } }))).toEqual({ vary: "Origin" });
};

describe("プリフライト", () => {
  it.each([["/token", "POST"], ["/userinfo", "GET, POST"]])("許可したオリジンの %s には、経路のメソッドとヘッダーを返す", async (path, methods) => {
    const response = await preflight(createProvider(), path, allowed);
    expect([response.status, await response.text()]).toEqual([204, ""]);
    expect(corsHeadersOf(response)).toEqual({ ...preflightHeaders(allowed, methods), vary: "Origin" });
  });

  it.each(metadataPaths)("%s は、どのオリジンにも * を返す", async (path) => {
    for (const origin of ["https://other.test", "null"]) {
      const response = await preflight(createProvider(), path, origin);
      expect([response.status, await response.text()]).toEqual([204, ""]);
      expect(corsHeadersOf(response)).toEqual(preflightHeaders("*", "GET"));
    }
  });

  it("Origin と Access-Control-Request-Method の両方がない OPTIONS は、405 を返す", async () => {
    const provider = createProvider();
    const withoutMethod = await send(provider, "/token", { method: "OPTIONS", headers: { origin: allowed } });
    expect([withoutMethod.status, withoutMethod.headers.get("allow"), corsHeadersOf(withoutMethod)]).toEqual([405, "POST", allowedHeaders]);
    const withoutOrigin = await send(provider, "/token", { method: "OPTIONS", headers: { "access-control-request-method": "POST" } });
    expect([withoutOrigin.status, withoutOrigin.headers.get("allow"), corsHeadersOf(withoutOrigin)]).toEqual([405, "POST", { vary: "Origin" }]);
  });
});

describe("許可するオリジン", () => {
  it.each([
    "https://other.test",
    "null",
    "https://client.test:8443",
    "https://client.test:443",
    "http://client.test",
    "https://client.test.other.test",
    "https://client.test/",
    "https://CLIENT.test",
  ])("登録した値と完全一致しない %s は許可しない", expectRefused);

  it.each([
    "https://basic.test",
    "https://post.test",
    "https://native.test",
    "http://127.0.0.1:8080",
    "com.example.app:",
  ])("秘密クライアントとネイティブクライアントのオリジン %s は許可しない", expectRefused);

  it("リダイレクト URI に既定のポートがあれば、ポートを省いたオリジンを許可する", async () => {
    const response = await preflight(createProvider(), "/token", "https://spa.test");
    expect(corsHeadersOf(response)).toEqual({ ...preflightHeaders("https://spa.test", "POST"), vary: "Origin" });
  });

  it("リダイレクト URI のホスト名を小文字にしたオリジンだけを許可する", () => {
    const origins = BrowserOrigins.of([registrationOf(["https://UPPER.test/callback"])], config.rules.effectiveApplicationType);
    expect(BrowserOrigins.match(origins, "https://upper.test")).toEqual(some("https://upper.test"));
    expect(BrowserOrigins.match(origins, "https://UPPER.test")).toEqual(none());
  });

  it("URL として解析できないリダイレクト URI があっても設定を作成し、ほかの URI のオリジンだけを許可する", () => {
    const tolerant = createProviderConfig(ServerUri.from(issuer), [
      clientOf("public", registrationOf(["https://1.2.3.400/cb", "https://valid.test/callback"])),
    ], TransportSecurity.NotSent, int(0));
    if (tolerant.kind === "Err") throw new Error(tolerant.value);
    const { browserOrigins } = tolerant.value;
    expect(BrowserOrigins.match(browserOrigins, "https://valid.test")).toEqual(some("https://valid.test"));
    expect(BrowserOrigins.match(browserOrigins, "https://1.2.3.400")).toEqual(none());
  });

  it("https ではないリダイレクト URI のオリジンは許可しない", () => {
    const origins = BrowserOrigins.of([registrationOf(["http://plain.test/callback", "com.example.app:/callback"])], config.rules.effectiveApplicationType);
    for (const origin of ["http://plain.test", "https://plain.test", "null", undefined, null]) expect(BrowserOrigins.match(origins, origin)).toEqual(none());
  });
});

describe("実際の応答", () => {
  it("公開クライアントが、許可したオリジンから token と userinfo を利用できる", async () => {
    const provider = createProvider();
    const tokens = await exchangeWithPkce(provider, allowed);
    expect([tokens.status, corsHeadersOf(tokens)]).toEqual([200, allowedHeaders]);
    const accessToken = textIn(await jsonOf(tokens), "access_token");
    const claims = await send(provider, "/userinfo", { headers: { authorization: `Bearer ${accessToken}`, origin: allowed } });
    expect([claims.status, corsHeadersOf(claims)]).toEqual([200, allowedHeaders]);
    expect((await jsonOf(claims)).get("preferred_username")).toBe("alice");
  });

  it("エラーの応答にもヘッダーを付ける", async () => {
    const provider = createProvider();
    const headers = { origin: allowed };
    const large = formBody({ code: "a".repeat(64 * 1024) });
    const failures = [
      [400, await exchange(provider, { grant_type: "password", client_id: "public" }, headers)],
      [401, await exchange(provider, { code: randomText(), code_verifier: randomText() }, { ...headers, ...basic("basic", randomText()) })],
      [401, await send(provider, "/userinfo", { headers })],
      [405, await send(provider, "/token", { headers })],
      [405, await send(provider, "/userinfo", { method: "DELETE", headers })],
      [413, await send(provider, "/token", { ...large, headers: { ...large.headers, ...headers } })],
    ] as const;
    for (const [status, response] of failures) expect([response.status, corsHeadersOf(response)]).toEqual([status, allowedHeaders]);
  });

  it("予期しないエラーの応答にもヘッダーを付ける", async () => {
    const provider = createProvider();
    provider.breakStore();
    const token = await exchange(provider, { client_id: "public", code: randomText(), code_verifier: randomText() }, { origin: allowed });
    const claims = await send(provider, "/userinfo", { headers: { authorization: `Bearer ${randomText()}`, origin: allowed } });
    for (const response of [token, claims]) expect([response.status, corsHeadersOf(response)]).toEqual([500, allowedHeaders]);
    expect(provider.errors).toHaveLength(2);
  });

  it("Origin が無い要求でも、token と userinfo に Vary: Origin を付ける", async () => {
    const provider = createProvider();
    expect(corsHeadersOf(await exchange(provider, { client_id: "public" }))).toEqual({ vary: "Origin" });
    expect(corsHeadersOf(await send(provider, "/userinfo"))).toEqual({ vary: "Origin" });
  });

  it.each(metadataPaths)("%s は、Origin の有無によらず * を返し、Vary を付けない", async (path) => {
    const provider = createProvider();
    for (const init of [{}, { headers: { origin: "https://other.test" } }]) {
      const response = await send(provider, path, init);
      expect([response.status, corsHeadersOf(response)]).toEqual([200, { "access-control-allow-origin": "*" }]);
    }
  });

  it("許可しないオリジンからの token の要求も処理し、Access-Control のヘッダーだけを付けない", async () => {
    const tokens = await exchangeWithPkce(createProvider(), "https://other.test");
    expect([tokens.status, corsHeadersOf(tokens)]).toEqual([200, { vary: "Origin" }]);
    expect(textIn(await jsonOf(tokens), "access_token")).not.toBe("");
  });

  it("元の status、本文、Vary、複数の Set-Cookie を保つ", async () => {
    const headers = new Headers({ vary: "Accept-Encoding", "content-type": "text/plain" });
    headers.append("set-cookie", "first=1");
    headers.append("set-cookie", "second=2");
    const response = withCors(
      CorsPolicy.RegisteredOrigins(config.browserOrigins),
      new Headers({ origin: allowed }),
      new Response("body", { status: 202, headers }),
    );
    expect([response.status, await response.text()]).toEqual([202, "body"]);
    expect(response.headers.get("content-type")).toBe("text/plain");
    expect(response.headers.get("vary")).toBe("Accept-Encoding, Origin");
    expect(response.headers.getSetCookie()).toEqual(["first=1", "second=2"]);
  });
});

describe("CORS を許可しない経路", () => {
  const interaction = `/interaction/${"A".repeat(22)}/login`;

  it.each(["/authorize", "/account", interaction])("%s のプリフライトには 405 を返す", async (path) => {
    const response = await preflight(createProvider(), path, allowed);
    expect([response.status, corsHeadersOf(response)]).toEqual([405, {}]);
  });

  it("認可エンドポイントと画面の応答には、CORS のヘッダーを付けない", async () => {
    const provider = createProvider();
    const headers = { origin: allowed };
    const query = new URLSearchParams(createAuthorization().parameters).toString();
    const form = formBody(createAuthorization().parameters);
    for (const response of [
      await send(provider, `/authorize?${query}`, { headers }),
      await send(provider, "/authorize", { ...form, headers: { ...form.headers, ...headers } }),
      await send(provider, "/account", { headers }),
    ]) {
      expect(corsHeadersOf(response)).toEqual({});
    }
  });

  it("CORS を許可したオリジンからでも、画面の POST を拒否する", async () => {
    const provider = createProvider();
    const browser = createBrowser(provider);
    const login = await pageOf(await browser.open(createAuthorization().parameters));
    const before = provider.state();
    const submitted = await browser.submit(login, "login", { username: "alice", password }, allowed);
    const logout = formBody({ account: "x" });
    const loggedOut = await browser.send("/account", { ...logout, headers: { ...logout.headers, origin: allowed } });
    for (const response of [submitted, loggedOut]) expect([response.status, corsHeadersOf(response)]).toEqual([403, {}]);
    expect(equals(provider.state(), before)).toBe(true);
  });
});
