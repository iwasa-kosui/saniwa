import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer, request as httpRequest } from "node:http";
import type { IncomingMessage } from "node:http";
import { describe, expect, it } from "vitest";
import { ClientName, createProviderConfig, defaultLoginThrottle, defaultRequestCapacity } from "../examples/typescript-op/config.ts";
import type { RegisteredClient } from "../examples/typescript-op/config.ts";
import { createOpenIdProvider } from "../examples/typescript-op/demo.ts";
import type { RequestSource } from "../examples/typescript-op/domain/request-source.ts";
import { TransportSecurity } from "../examples/typescript-op/domain/response-protection.ts";
import type { OpenerPolicy, TransportSecurityInput } from "../examples/typescript-op/domain/response-protection.ts";
import { ProviderState } from "../examples/typescript-op/execution/state.ts";
import { createSweep } from "../examples/typescript-op/execution/sweep.ts";
import { createHandler } from "../examples/typescript-op/handler.ts";
import { Account, AccountDirectory, Password, Username } from "../examples/typescript-op/host/accounts.ts";
import { generateSigningKey } from "../examples/typescript-op/host/keys.ts";
import { stylesheetDigest } from "../examples/typescript-op/host/layout.ts";
import { hashPassword } from "../examples/typescript-op/host/passwords.ts";
import { createIssuance, systemRandom } from "../examples/typescript-op/host/random.ts";
import { withSecurityHeaders } from "../examples/typescript-op/http/security-headers.ts";
import { createListener } from "../examples/typescript-op/server/node-http.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import type { Store } from "../examples/typescript-op/store/memory.ts";
import { createMemoryThrottleStore } from "../examples/typescript-op/store/throttle.ts";
import { int, none, ValueSet } from "../generated/typescript/runtime.ts";
import { ClientAuthentication, ClientId, ClientRegistration, OpSettings, PkceRequirement, RedirectUri, Scope, ServerUri } from "../generated/typescript/session.ts";
import {
  authorizeWithLogin, callback, codeOf, createAuthorization, createBrowser, exchange, formBody, issuer, jsonOf, loopback, password, textIn,
} from "./support/example-op.ts";
import type { Provider } from "./support/example-op.ts";
import { observeThrottleStore } from "./support/throttle-store.ts";

const client: RegisteredClient = {
  id: ClientId.from("public"),
  name: ClientName.from("public"),
  registration: ClientRegistration.of({
    applicationType: none(), redirectUris: ValueSet.of(RedirectUri.from(callback)), authentication: ClientAuthentication.NoAuthentication,
    scopes: ValueSet.of(Scope.Openid, Scope.Profile),
  }),
};

const signingKey = await generateSigningKey();
const issuance = createIssuance(systemRandom);
const registered = AccountDirectory.register(
  AccountDirectory.empty(),
  Account.of(issuance.accountId(), Username.from("alice"), await hashPassword(Password.from(password), issuance.salt())),
);
if (registered.kind === "Err") throw new Error(registered.value);
const directory = registered.value;

type Settings = { readonly transportSecurity?: TransportSecurityInput; readonly openerPolicy?: OpenerPolicy };

const configured = (transportSecurity: TransportSecurityInput, openerPolicy?: OpenerPolicy, at: string = issuer) =>
  createProviderConfig(ServerUri.from(at), [client], transportSecurity, int(0), defaultLoginThrottle, defaultRequestCapacity, openerPolicy);

const createProvider = ({ transportSecurity = TransportSecurity.NotSent, openerPolicy }: Settings = {}) => {
  const created = configured(transportSecurity, openerPolicy);
  if (created.kind === "Err") throw new Error(created.value);
  const config = created.value;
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
    handler: (request: Request, source: RequestSource = loopback) => handle(request, source),
    throttle,
    errors,
    store,
    state: () => store.read((state) => state),
    advance: (seconds: number) => { now += seconds; },
    sweep: (limit?: number) => createSweep(config, store, throttle.store, clock, limit)(),
    breakStore: () => { broken = true; },
  };
};

type TestProvider = ReturnType<typeof createProvider>;

const send = (provider: Provider, path: string, init: RequestInit = {}) => provider.handler(new Request(`${issuer}${path}`, init));

const origin = "https://client.test";

const authorizePath = (overrides: Readonly<Record<string, string>> = {}) =>
  `/authorize?${new URLSearchParams(createAuthorization("public", overrides).parameters).toString()}`;

const exchangeSucceeded = async (provider: TestProvider) => {
  const authorization = createAuthorization();
  const code = codeOf(await authorizeWithLogin(createBrowser(provider), authorization, "alice"));
  return exchange(provider, { client_id: "public", code, code_verifier: authorization.verifier }, { origin });
};

type Kind = "HTML" | "転送" | "その他";
type Case = readonly [string, number, Kind, (provider: TestProvider) => Promise<Response>];

const cases: readonly Case[] = [
  ["ログイン画面", 200, "HTML", (provider) => send(provider, authorizePath())],
  ["認可のエラー画面", 400, "HTML", (provider) => send(provider, authorizePath({ client_id: "unknown" }))],
  ["Discovery", 200, "その他", (provider) => send(provider, "/.well-known/openid-configuration")],
  ["JWKS", 200, "その他", (provider) => send(provider, "/jwks")],
  ["トークンの成功", 200, "その他", exchangeSucceeded],
  ["トークンの失敗", 400, "その他", (provider) => exchange(provider, { client_id: "public" })],
  ["UserInfo の 401", 401, "その他", (provider) => send(provider, "/userinfo")],
  ["認可の転送", 303, "転送", (provider) => send(provider, authorizePath({ prompt: "none" }))],
  ["POST から GET への転送", 303, "転送", (provider) => send(provider, "/authorize", formBody(createAuthorization().parameters))],
  ["404", 404, "その他", (provider) => send(provider, "/unknown")],
  ["405", 405, "その他", (provider) => send(provider, "/token")],
  ["413", 413, "その他", (provider) => send(provider, "/token", formBody({ code: "a".repeat(64 * 1024) }))],
  ["500", 500, "その他", (provider) => {
    provider.breakStore();
    return send(provider, "/userinfo", { headers: { authorization: `Bearer ${randomBytes(32).toString("base64url")}` } });
  }],
  ["プリフライト", 204, "その他", (provider) => send(provider, "/token", { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } })],
];

const htmlPolicy = `default-src 'none'; style-src 'sha256-${stylesheetDigest}'; base-uri 'none'; frame-ancestors 'none'`;
const sharedHeadersOf = ({ headers }: Response) =>
  [headers.get("x-content-type-options"), headers.get("x-frame-options"), headers.get("content-security-policy")];
const shared = ["nosniff", "DENY", "frame-ancestors 'none'"];

const sent = (maxAgeSeconds: number, subdomains: "Included" | "Excluded" = "Excluded"): TransportSecurityInput =>
  ({ kind: "Sent", maxAgeSeconds, subdomains });

describe("全応答に付けるヘッダー", () => {
  it.each(cases)("%s の応答に付ける", async (_label, status, kind, respond) => {
    const response = await respond(createProvider());
    expect(response.status).toBe(status);
    expect(sharedHeadersOf(response)).toEqual(kind === "HTML" ? ["nosniff", "DENY", htmlPolicy] : shared);
  });

  it("CORS の応答のヘッダーと Vary を変えない", async () => {
    const provider = createProvider({ transportSecurity: sent(31_536_000) });
    const corsHeadersOf = (response: Response) =>
      Object.fromEntries([...response.headers].filter(([name]) => name === "vary" || name.startsWith("access-control-")));
    const tokens = await exchangeSucceeded(provider);
    expect(corsHeadersOf(tokens)).toEqual({ "access-control-allow-origin": origin, "access-control-expose-headers": "WWW-Authenticate", vary: "Origin" });
    expect(textIn(await jsonOf(tokens), "access_token")).not.toBe("");
    expect(corsHeadersOf(await send(provider, "/token", { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } }))).toEqual({
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST",
      "access-control-allow-headers": "Authorization, Content-Type",
      vary: "Origin",
    });
    expect(corsHeadersOf(await send(provider, "/jwks", { headers: { origin } }))).toEqual({ "access-control-allow-origin": "*" });
  });

  it("応答に既にある値を変えず、status、本文、複数の Set-Cookie を保つ", async () => {
    const headers = new Headers({ "x-frame-options": "SAMEORIGIN", "content-security-policy": "default-src 'none'" });
    headers.append("set-cookie", "first=1");
    headers.append("set-cookie", "second=2");
    const response = withSecurityHeaders(new Response("body", { status: 202, headers }));
    expect([response.status, await response.text()]).toEqual([202, "body"]);
    expect(sharedHeadersOf(response)).toEqual(["nosniff", "SAMEORIGIN", "default-src 'none', frame-ancestors 'none'"]);
    expect(response.headers.getSetCookie()).toEqual(["first=1", "second=2"]);
  });

  const policyAfter = (policy: string) =>
    withSecurityHeaders(new Response(null, { headers: { "content-security-policy": policy } })).headers.get("content-security-policy");

  it.each([
    "default-src 'none'",
    "default-src 'none'; report-uri /frame-ancestors",
    "frame-ancestors-report 'none'",
  ])("frame-ancestors の無い CSP は変えずに、frame-ancestors の CSP を加える: %s", (policy) => {
    expect(policyAfter(policy)).toBe(`${policy}, frame-ancestors 'none'`);
  });

  it.each([
    "frame-ancestors 'self'",
    "default-src 'none';Frame-Ancestors https://client.test",
    "default-src 'none' ; FRAME-ANCESTORS 'none'",
    "default-src 'none', frame-ancestors 'self'",
  ])("frame-ancestors のある CSP には何も足さない: %s", (policy) => {
    expect(policyAfter(policy)).toBe(policy);
  });

  it.each([204, 303, 304])("本文の無い状態コード %s の応答にも付ける", (status) => {
    const response = withSecurityHeaders(new Response(null, { status }));
    expect([response.status, response.body, sharedHeadersOf(response)]).toEqual([status, null, shared]);
  });

  it("ハンドラーを通らない 400 の応答にも付ける", async () => {
    const handled: string[] = [];
    const listener = createListener("https://localhost", async (request) => {
      handled.push(request.url);
      return new Response(null);
    }, () => undefined);
    const server = createServer(listener).listen(0, "127.0.0.1");
    try {
      await once(server, "listening");
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      const received = await new Promise<IncomingMessage>((resolve, reject) => {
        httpRequest({ host: "127.0.0.1", port, path: "https://attacker.test/path", agent: false }, resolve).on("error", reject).end();
      });
      received.resume();
      await once(received, "end");
      const { headers } = received;
      expect([received.statusCode, headers["x-content-type-options"], headers["x-frame-options"], headers["content-security-policy"]]).toEqual([400, ...shared]);
      expect(handled).toEqual([]);
    } finally {
      server.close();
      await once(server, "close");
    }
  });
});

describe("HSTS", () => {
  const transportSecurityOf = ({ headers }: Response) => headers.get("strict-transport-security");

  it.each(cases)("送る設定では、%s の応答に付ける", async (_label, status, _kind, respond) => {
    const response = await respond(createProvider({ transportSecurity: sent(31_536_000) }));
    expect([response.status, transportSecurityOf(response)]).toEqual([status, "max-age=31536000"]);
  });

  it.each(cases)("送らない設定では、%s の応答に付けない", async (_label, status, _kind, respond) => {
    const response = await respond(createProvider());
    expect([response.status, transportSecurityOf(response)]).toEqual([status, null]);
  });

  it.each([
    [sent(0), "max-age=0"],
    [sent(63_072_000), "max-age=63072000"],
    [sent(31_536_000, "Included"), "max-age=31536000; includeSubDomains"],
  ])("設定した期間とサブドメインの指定を値にする: %o", async (transportSecurity, value) => {
    expect(transportSecurityOf(await send(createProvider({ transportSecurity }), "/jwks"))).toBe(value);
  });

  const composed = async (transportSecurity: TransportSecurityInput, openerPolicy?: OpenerPolicy, at: string = issuer) => createOpenIdProvider({
    issuer: ServerUri.from(at), users: [], clients: [client], signingKey, openStore: createMemoryStore, openThrottleStore: createMemoryThrottleStore,
    clock: () => int(1_800_000_000), random: systemRandom, reportError: () => undefined, transportSecurity,
    ...(openerPolicy === undefined ? {} : { openerPolicy }),
  });

  it.each([-1, 1.5, 63_072_001, Number.POSITIVE_INFINITY])("範囲外の期間は失敗を返す: %s", async (maxAge) => {
    const failure = { kind: "Err", value: "InvalidHstsMaxAge" };
    expect(configured(sent(maxAge))).toEqual(failure);
    expect(await composed(sent(maxAge))).toEqual(failure);
  });

  it.each(["included", "", undefined])("型の外のサブドメインの指定は失敗を返す: %s", async (subdomains) => {
    const failure = { kind: "Err", value: "InvalidHstsSubdomains" };
    const security: TransportSecurityInput = { kind: "Sent", maxAgeSeconds: 31_536_000, subdomains: subdomains as "Included" };
    expect(configured(security)).toEqual(failure);
    expect(await composed(security)).toEqual(failure);
  });

  it.each(["same_origin", "unsafe-none", ""])("型の外の COOP の値は失敗を返す: %s", async (openerPolicy) => {
    const failure = { kind: "Err", value: "InvalidOpenerPolicy" };
    expect(configured(TransportSecurity.NotSent, openerPolicy as OpenerPolicy)).toEqual(failure);
    expect(await composed(TransportSecurity.NotSent, openerPolicy as OpenerPolicy)).toEqual(failure);
  });

  it.each([sent(31_536_000), sent(0)])("発行者が https でなければ、送る設定は失敗を返す: %o", async (transportSecurity) => {
    const failure = { kind: "Err", value: "InvalidHstsIssuerScheme" };
    expect(configured(transportSecurity, undefined, "http://op.test")).toEqual(failure);
    expect(await composed(transportSecurity, undefined, "http://op.test")).toEqual(failure);
  });

  it("発行者が https でなくても、HSTS の判定は送らない設定を拒まない", () => {
    expect(TransportSecurity.parse(TransportSecurity.NotSent, ServerUri.from("http://op.test"))).toEqual({ kind: "Ok", value: { kind: "NotSent" } });
  });

  it("発行者が https でなく、送らない設定の場合は、生成物の規則が今までどおり拒む", () => {
    expect(() => configured(TransportSecurity.NotSent, undefined, "http://op.test")).toThrow("設定 issuer が条件に反しています");
  });

  it("createOpenIdProvider に渡した HSTS と COOP の設定が働く", async () => {
    const provider = await composed(sent(31_536_000), "same-origin");
    if (provider.kind === "Err") throw new Error(provider.value);
    const response = await provider.value.handler(new Request(`${issuer}${authorizePath()}`), loopback);
    expect([response.headers.get("strict-transport-security"), response.headers.get("cross-origin-opener-policy")]).toEqual(["max-age=31536000", "same-origin"]);
  });
});

describe("COOP", () => {
  const openerPolicyOf = ({ headers }: Response) => headers.get("cross-origin-opener-policy");

  it.each(cases)("設定を省略すると、%s の応答に付けない", async (_label, status, _kind, respond) => {
    const response = await respond(createProvider());
    expect([response.status, openerPolicyOf(response)]).toEqual([status, null]);
  });

  it.each(["same-origin", "same-origin-allow-popups"] as const)("%s を設定すると、HTML の応答にだけ付け、転送には付けない", async (openerPolicy) => {
    for (const [label, status, kind, respond] of cases) {
      const response = await respond(createProvider({ openerPolicy }));
      expect([label, response.status, openerPolicyOf(response)]).toEqual([label, status, kind === "HTML" ? openerPolicy : null]);
    }
  });
});
