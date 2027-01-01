import { describe, expect, it } from "vitest";
import { digestRepresentatives } from "../models/session/abstractions.ts";
import { sessionModule } from "../models/session/index.ts";
import { ApplicationType, ClientAuthentication, ClientId, ClientRegistration, RedirectUri, Scope, scopeMembers, SecretDigest } from "../models/session/types.ts";
import { mapLit, none, setLit } from "../src/dsl/core.ts";
import { evaluateExpr, evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { evaluateRuleSet } from "../src/eval/findings.ts";
import type { Module } from "../src/ir/ir.ts";
import { scopeSubsets } from "./support/oauth-scope-cases.ts";

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none_ = tag("None");
const some = (v: Value): Value => tag("Some", v);
const scopesValue = (members: readonly string[]): Value => ({ kind: "set", items: members.map((m) => tag(m)) });
const field = (v: Value, name: string): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields[name] : undefined;
  if (found === undefined) throw new Error(`フィールド ${name} がありません`);
  return found;
};
const runIn = (m: Module, fn: string, ...args: readonly Value[]): Value => {
  const r = evaluateFn(m, referenceExterns, fn, args);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};
const run = (fn: string, ...args: readonly Value[]): Value => runIn(sessionModule, fn, ...args);

type Member = (typeof scopeMembers)[number];
const words: Readonly<Record<Member, string>> = { Openid: "openid", Profile: "profile", Email: "email", Address: "address", Phone: "phone" };
const subsets: readonly (readonly Member[])[] = Array.from(
  { length: 2 ** scopeMembers.length },
  (_, bits) => scopeMembers.filter((_, i) => (bits & (1 << i)) !== 0),
);

const uri = "https://client.example/callback";

const registeringOnly = (members: readonly Member[]): Module => {
  const clients = mapLit(ClientId, ClientRegistration, [[
    ClientId.lit("c1"),
    ClientRegistration.make({
      applicationType: none(ApplicationType),
      redirectUris: setLit(RedirectUri, RedirectUri.lit(uri)),
      authentication: ClientAuthentication.of("SecretBasic", SecretDigest.lit(digestRepresentatives[0][1])),
      scopes: setLit(Scope, ...members.map((m) => Scope.of(m))),
    }),
  ]]);
  return { ...sessionModule, consts: sessionModule.consts.map((c) => (c.name === "registeredClients" ? { ...c, value: clients.expr } : c)) };
};

const params = (changed: Readonly<Record<string, Value>>): Value =>
  record({
    browser: "b1", client: "c1", redirectUri: uri, prompt: "", maxAge: none_, idTokenHint: none_,
    codeChallenge: some("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), challengeMethod: "S256", nonce: none_, clientState: none_,
    responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document: none_, ...changed,
  });
const context = record({ accounts: { kind: "set", items: ["a1"] }, session: { kind: "map", entries: [] }, consents: { kind: "set", items: [] } });
const startIn = (m: Module, changed: Readonly<Record<string, Value>>): Value =>
  field(runIn(m, "startRequest", params(changed), context, 0, "k1", "h1", record({ pkce: tag("AllClients") })), "request");
const failureOf = (error: string): string => key(tag("Failed", tag("Redirected", tag(error))));

describe("クライアントの登録内容による scope の制限", () => {
  it("openid を含む登録の16通りと、要求の32通りのすべてで、結果は共通部分になる", () => {
    const registrations = subsets.filter((s) => s.includes("Openid"));
    expect(registrations).toHaveLength(16);
    for (const registered of registrations) {
      const m = registeringOnly(registered);
      for (const requested of subsets) {
        const scope = requested.map((member) => words[member]).join(" ");
        const request = startIn(m, { scope });
        const label = `登録 ${registered.join(",")} 要求 ${scope}`;
        expect(key(field(request, "scopes")), label).toBe(key(scopesValue(requested.filter((member) => registered.includes(member)))));
        const state = key(field(request, "state"));
        if (requested.includes("Openid")) expect(state.includes("Failed"), label).toBe(false);
        else expect(state, label).toBe(failureOf("InvalidScope"));
      }
    }
  });

  it("要求と登録の重複、余分な空白、未知の値が混ざっても、結果は共通部分になる", () => {
    const request = startIn(registeringOnly(["Openid", "Openid", "Profile"]), { scope: "  email openid   unknown openid profile profile " });
    expect(key(field(request, "scopes"))).toBe(key(scopesValue(["Openid", "Profile"])));
  });

  it("登録内容が openid だけを除くと、openid を含む要求は invalid_scope で失敗する", () => {
    const request = startIn(registeringOnly(["Profile", "Email"]), { scope: "openid profile" });
    expect(key(field(request, "state"))).toBe(failureOf("InvalidScope"));
    expect(key(field(request, "scopes"))).toBe(key(scopesValue(["Profile"])));
  });

  it("エラーの優先順位は、scope を除いても変わらない", () => {
    const m = registeringOnly(["Profile"]);
    const errorOf = (changed: Readonly<Record<string, Value>>): string => key(field(startIn(m, { scope: "openid", ...changed }), "state"));
    expect(errorOf({ malformed: true })).toBe(failureOf("InvalidRequest"));
    expect(errorOf({ requestObject: tag("Request") })).toBe(failureOf("RequestNotSupported"));
    expect(errorOf({ requestObject: tag("RequestUri") })).toBe(failureOf("RequestUriNotSupported"));
    expect(errorOf({ responseType: "token" })).toBe(failureOf("UnsupportedResponseType"));
    expect(errorOf({ challengeMethod: "plain" })).toBe(failureOf("InvalidScope"));
    expect(errorOf({ prompt: "unknown" })).toBe(failureOf("InvalidScope"));
  });

  it("宛先の誤りで失敗するリクエストの scope は空にする", () => {
    const request = startIn(sessionModule, { client: "cx", scope: "openid profile" });
    expect(key(field(request, "scopes"))).toBe(key(scopesValue([])));
  });

  it("登録内容を減らしても、発行済みのコードから作るトークンの scope は変わらない", () => {
    const code = record({
      account: "a1", client: "c1", source: tag("Preregistered"), redirectUri: uri, codeChallenge: none_, nonce: none_, scopes: scopesValue(["Openid", "Profile"]), authTime: 0, expiresAt: 2, state: tag("Issued"),
    });
    const input = record({ client: "c1", credentials: tag("BasicCredentials", "secret-of-client-1-abcdefghijklmnopqrstuvwx"), redirectUri: uri, verifier: none_ });
    const exchanged = runIn(registeringOnly(["Openid"]), "exchangeCode", code, input, 0, "t1", "k1");
    if (typeof exchanged !== "object" || !("kind" in exchanged) || exchanged.kind !== "variant" || exchanged.tag !== "Ok" || exchanged.payload === undefined) {
      throw new Error(key(exchanged));
    }
    expect(key(field(field(exchanged.payload, "token"), "scopes"))).toBe(key(scopesValue(["Openid", "Profile"])));
  });
});

describe("登録する scope の解析", () => {
  const parsed = (members: readonly Member[]): string => key(tag("Ok", scopesValue(members)));
  const rejected = key(tag("Err", tag("UnknownValue")));

  it("対応する値の32通りを、集合にする", () => {
    for (const { scopes, value } of scopeSubsets) expect(key(run("parseRegisteredScopes", value)), value).toBe(key(tag("Ok", scopes)));
  });

  it.each([
    ["", []],
    ["    ", []],
    ["  openid   profile  ", ["Openid", "Profile"]],
    ["openid openid", ["Openid"]],
  ] as const)("余分な空白と重複を持つ %j は、認可リクエストと同じように扱う", (raw, members) => {
    expect(key(run("parseRegisteredScopes", raw))).toBe(parsed(members));
  });

  it.each(["openid offline_access", "unknown", "OpenID", "openid Profile", "openid2", "openid\tprofile", '"openid"'])("対応しない値を含む %j は、失敗にする", (raw) => {
    expect(key(run("parseRegisteredScopes", raw))).toBe(rejected);
  });
});

describe("登録内容の検査", () => {
  const registration = (members: readonly Member[]): Value =>
    record({ applicationType: none_, redirectUris: { kind: "set", items: [uri] }, authentication: tag("NoAuthentication"), scopes: scopesValue(members) });
  const violationsOf = (members: readonly Member[]) => {
    const r = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [registration(members)]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value.violations;
  };
  const allowed = (members: readonly Member[]): Value => run("registeredClientsAllowed", { kind: "map", entries: [["c1", registration(members)]] });

  it("openid の無い登録内容は違反になり、起動時の設定の検査で拒否する", () => {
    expect(violationsOf(["Openid"])).toEqual([]);
    expect(violationsOf(["Profile", "Email"])).toEqual(["session/registration/scopes-openid"]);
    expect(violationsOf([])).toEqual(["session/registration/scopes-openid"]);
    expect([allowed(["Openid"]), allowed(["Profile"])]).toEqual([true, false]);
  });

  it("モデルに登録した全クライアントの scope は openid を含む", () => {
    const clients = sessionModule.consts.find((c) => c.name === "registeredClients");
    if (clients === undefined) throw new Error("registeredClients がありません");
    const r = evaluateExpr(sessionModule, referenceExterns, clients.value, new Map());
    if (!r.ok || typeof r.value !== "object" || !("kind" in r.value) || r.value.kind !== "map") throw new Error("Map ではありません");
    expect(r.value.entries).toHaveLength(4);
    for (const [client, entry] of r.value.entries) expect(key(field(entry, "scopes")), String(client)).toContain("Openid");
  });
});

describe("Client ID Metadata Document のクライアントの scope", () => {
  const document = record({
    clientId: some("https://client.example/client.json"), redirectUris: { kind: "set", items: [uri] }, applicationType: none_, authMethods: none_, authMethod: none_,
    grantTypes: none_, responseTypes: none_, credentials: { kind: "set", items: [] },
  });

  it("文書の内容によらず、OP の設定の値にする。既定は openid だけとする", () => {
    expect(key(field(run("registrationOfDocument", document), "scopes"))).toBe(key(scopesValue(["Openid"])));
    const configured = {
      ...sessionModule,
      consts: sessionModule.consts.map((c) => (c.name === "documentClientScopes" ? { ...c, value: setLit(Scope, Scope.of("Openid"), Scope.of("Email")).expr } : c)),
    };
    expect(key(field(runIn(configured, "registrationOfDocument", document), "scopes"))).toBe(key(scopesValue(["Openid", "Email"])));
  });

  it("設定の値は openid を含む", () => {
    expect(run("documentClientScopesAllowed", scopesValue(["Openid", "Profile"]))).toBe(true);
    expect(run("documentClientScopesAllowed", scopesValue(["Profile"]))).toBe(false);
    expect(run("documentClientScopesAllowed", scopesValue([]))).toBe(false);
  });
});
