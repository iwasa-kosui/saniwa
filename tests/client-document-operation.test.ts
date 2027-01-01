import { describe, expect, it } from "vitest";
import * as runtime from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import { documentSampleNames } from "../models/session/client-document-samples.ts";
import { sessionModule } from "../models/session/index.ts";
import { ClientIdMetadataDocuments } from "../models/session/types.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Expr, Module } from "../src/ir/ir.ts";

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items });
const none = tag("None");
const some = (payload: Value): Value => tag("Some", payload);

const withConst = (m: Module, name: string, value: Expr): Module => ({ ...m, consts: m.consts.map((c) => (c.name === name ? { ...c, value } : c)) });
const settingOf = (setting: "Disabled" | "Enabled"): Module => withConst(sessionModule, "clientIdMetadataDocuments", ClientIdMetadataDocuments.of(setting).expr);
const enabled = settingOf("Enabled");
const disabled = settingOf("Disabled");

const run = (m: Module, fn: string, ...args: readonly Value[]): Value => {
  const r = evaluateFn(m, referenceExterns, fn, args);
  if (!r.ok) throw new Error(`${fn}: ${r.error.message}`);
  return r.value;
};
const field = (v: Value, name: string): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields[name] : undefined;
  if (found === undefined) throw new Error(`項目 ${name} がありません`);
  return found;
};

const client = "https://client.example/client.json";
const callback = "https://client.example/callback";
const attackerCallback = "https://attacker.example/callback";
const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

const documentOf = (clientId: string, ...redirectUris: readonly string[]): Value =>
  some(record({
    status: 200,
    document: some(record({
      clientId: some(clientId), redirectUris: set(...redirectUris), applicationType: none, authMethods: none, authMethod: none, grantTypes: none, responseTypes: none, credentials: set(),
    })),
  }));

type Started = { readonly clientId?: string; readonly redirectUri?: string; readonly document?: Value; readonly codeChallenge?: Value };
const stateAfter = (m: Module, { clientId = client, redirectUri = callback, document = documentOf(client, callback), codeChallenge = some(challenge) }: Started, pkce = "AllClients"): string => {
  const params = record({
    browser: "b1", client: clientId, redirectUri, prompt: "", maxAge: none, idTokenHint: none, codeChallenge, challengeMethod: "S256", nonce: none, clientState: none,
    responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document,
  });
  const context = record({ accounts: set("a1"), session: { kind: "map", entries: [["a1", 0]] }, consents: set(record({ account: "a1", client: clientId, scope: "openid" })) });
  return key(field(field(run(m, "startRequest", params, context, 0, "k1", "h1", record({ pkce: tag(pkce) })), "request"), "state"));
};
const issued = key(tag("Issued", "k1"));
const notRedirected = (reason: string): string => key(tag("Failed", tag("NotRedirected", tag(reason))));
const redirected = (error: string): string => key(tag("Failed", tag("Redirected", tag(error))));

const authenticated = (m: Module, clientId: string, credentials: Value = tag("NoCredentials")): Value => run(m, "clientAuthenticated", clientId, credentials);
const secret = "secret-of-client-1-abcdefghijklmnopqrstuvwx";

describe("文書による登録の設定", () => {
  it("Enabled では、文書を検証して認可を始め、Disabled では、文書を渡しても未登録とする", () => {
    expect([stateAfter(enabled, {}), stateAfter(disabled, {})]).toEqual([issued, notRedirected("UnknownClient")]);
    expect([stateAfter(enabled, { document: none }), stateAfter(disabled, { document: none })]).toEqual([notRedirected("ClientDocumentUnavailable"), notRedirected("UnknownClient")]);
  });

  it("Disabled では、文書を使わず、交換を認証せず、画面に値を渡さない", () => {
    expect([run(enabled, "usesMetadataDocument", client), run(disabled, "usesMetadataDocument", client)]).toEqual([true, false]);
    expect([authenticated(enabled, client), authenticated(disabled, client)]).toEqual([true, false]);
    expect(run(disabled, "clientPresentation", client, callback)).toEqual(none);
  });

  it("メタデータは、設定に従って対応の有無を明示する", () => {
    expect([enabled, disabled].map((m) => field(run(m, "providerMetadata"), "clientIdMetadataDocumentSupported"))).toEqual([true, false]);
  });

  it("登録済みのクライアントの開始と交換は、設定によって変わらない", () => {
    for (const m of [enabled, disabled]) {
      expect(stateAfter(m, { clientId: "c1", document: none })).toBe(issued);
      expect(stateAfter(m, { clientId: "cx", document: none })).toBe(notRedirected("UnknownClient"));
      expect([authenticated(m, "c1", tag("BasicCredentials", secret)), authenticated(m, "c1"), authenticated(m, "c4"), authenticated(m, "cx")]).toEqual([true, false, true, false]);
    }
  });
});

describe("URL の client_id を登録したクライアント", () => {
  const url = session.ClientId.from(client);
  const own = session.RedirectUri.from(callback);
  const attackers = session.RedirectUri.from(attackerCallback);
  const registration = session.ClientRegistration.of({
    applicationType: runtime.none(), redirectUris: runtime.ValueSet.of(own), authentication: session.ClientAuthentication.NoAuthentication,
  });
  const rules = session.create(standardExterns, { ...session.modelConfig, registeredClients: runtime.ValueMap.from([[url, registration]]) });
  const published = (clientId: session.ClientId): runtime.Option<session.DocumentResponse> =>
    runtime.some(session.DocumentResponse.of({
      status: runtime.int(200),
      document: runtime.some(session.ClientDocument.of({
        clientId: runtime.some(clientId), redirectUris: runtime.ValueSet.of(attackers), applicationType: runtime.none(), authMethods: runtime.none(), authMethod: runtime.none(),
        grantTypes: runtime.none(), responseTypes: runtime.none(), credentials: runtime.ValueSet.of(),
      })),
    }));

  it("文書を使わず、文書の redirect_uri でなく登録内容を使う", () => {
    expect(rules.usesMetadataDocument(url)).toBe(false);
    expect(rules.clientPresentation(url, own)).toEqual(runtime.none());
    for (const document of [runtime.none<session.DocumentResponse>(), published(url), published(session.ClientId.from("https://attacker.example/client.json"))]) {
      expect(runtime.equals(rules.registrationOf(url, document), runtime.ok(registration))).toBe(true);
    }
  });
});

describe("文書で登録するクライアントの開始", () => {
  it("PKCE の設定によらず、code_challenge を必須とする", () => {
    for (const pkce of ["PublicClients", "AllClients"]) expect(stateAfter(enabled, { codeChallenge: none }, pkce), pkce).toBe(notRedirected("UntrustedDestination"));
    expect(stateAfter(enabled, { clientId: "c1", document: none, codeChallenge: none })).toBe(redirected("InvalidRequest"));
  });

  it("文書に無い redirect_uri は、文書を受け入れても拒否する", () => {
    expect(stateAfter(enabled, { redirectUri: attackerCallback })).toBe(notRedirected("MismatchedRedirectUri"));
    expect(stateAfter(enabled, { document: documentOf(client, attackerCallback) })).toBe(notRedirected("MismatchedRedirectUri"));
  });
});

describe("文書で登録するクライアントの交換", () => {
  it("認証情報が無いときだけ認証に成功する", () => {
    expect(authenticated(enabled, client, tag("BasicCredentials", secret))).toBe(false);
    expect(authenticated(enabled, client, tag("PostCredentials", secret))).toBe(false);
    for (const other of ["http://client.example/client.json", "https://client.example/", "https://op.example"]) expect(authenticated(enabled, other), other).toBe(false);
  });
});

describe("登録を取り消した機密クライアントのコード", () => {
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const url = session.ClientId.from(client);
  const uri = session.RedirectUri.from(callback);
  const account = session.AccountId.from("a1");
  const codeId = session.CodeId.from("k1");
  const clientSecret = session.ClientSecret.from(secret);
  const registeredRules = session.create(standardExterns, {
    ...session.modelConfig,
    registeredClients: runtime.ValueMap.from([[url, session.ClientRegistration.of({
      applicationType: runtime.none(), redirectUris: runtime.ValueSet.of(uri),
      authentication: session.ClientAuthentication.SecretBasic(session.SecretDigest.from("SEo5Oba9s6cF06CdL5Qqorx0wpXIDpia33J-AUzdFwQ")),
    })]]),
  });
  const deregisteredRules = session.create(standardExterns, { ...session.modelConfig, registeredClients: runtime.ValueMap.from<session.ClientId, session.ClientRegistration>([]) });
  const codeIssued = (codeChallenge: runtime.Option<session.CodeChallenge>): session.Code => {
    const openid = session.ScopeToken.from("openid");
    const { code } = registeredRules.startRequest(
      session.StartParams.of({
        browser: session.BrowserId.from("b1"), client: url, redirectUri: uri, prompt: session.PromptParam.from(""), maxAge: runtime.none(), idTokenHint: runtime.none(), codeChallenge,
        challengeMethod: session.ChallengeMethodParam.from("S256"), nonce: runtime.none(), clientState: runtime.none(), responseType: session.ResponseTypeParam.from("code"),
        scope: session.ScopeParam.from("openid"), requestObject: session.RequestObjectUse.Absent, malformed: false, document: runtime.none(),
      }),
      session.Context.of({
        accounts: runtime.ValueSet.of(account), session: runtime.ValueMap.from([[account, runtime.int(0)]]), consents: runtime.ValueSet.of(session.Consent.of({ account, client: url, scope: openid })),
      }),
      runtime.int(0), codeId, session.RequestBindingId.from("h1"), session.OpSettings.of({ pkce: session.PkceRequirement.PublicClients }),
    );
    if (code.kind !== "Some") throw new Error("コードが発行されていません");
    return code.value;
  };
  const exchanged = (rules: typeof registeredRules, code: session.Code, credentials: session.ClientCredentials, presented?: string): string => {
    const r = rules.exchangeCode(
      code,
      session.ExchangeInput.of({ client: url, credentials, redirectUri: uri, verifier: presented === undefined ? runtime.none() : runtime.some(session.CodeVerifier.from(presented)) }),
      runtime.int(0), session.TokenId.from("t1"), codeId,
    );
    return r.kind === "Ok" ? "交換した" : r.value.kind;
  };
  const withSecret = session.ClientCredentials.BasicCredentials(clientSecret);
  const withoutCredentials = session.ClientCredentials.NoCredentials;

  it("code_challenge の無いコードは、登録を取り消した後に、秘密なしで交換できない", () => {
    const code = codeIssued(runtime.none());
    expect([exchanged(registeredRules, code, withSecret), exchanged(registeredRules, code, withoutCredentials)]).toEqual(["交換した", "InvalidClient"]);
    expect([exchanged(deregisteredRules, code, withoutCredentials), exchanged(deregisteredRules, code, withSecret)]).toEqual(["InvalidGrant", "InvalidClient"]);
  });

  it("code_challenge のあるコードは、code_verifier が無ければ交換できない", () => {
    const code = codeIssued(runtime.some(session.CodeChallenge.from(challenge)));
    expect([
      exchanged(deregisteredRules, code, withoutCredentials), exchanged(deregisteredRules, code, withoutCredentials, "A".repeat(43)), exchanged(deregisteredRules, code, withoutCredentials, verifier),
    ]).toEqual(["InvalidGrant", "InvalidGrant", "交換した"]);
  });
});

describe("検査に使う文書の代表値", () => {
  it("検査範囲 clientDocument は、すべての代表値を選ぶ", () => {
    const value = sessionModule.scopes.find((s) => s.name === "clientDocument")?.values.find((v) => v.name === "documentChoices")?.value;
    expect(value?.kind === "setLit" ? value.items.length : 0).toBe(documentSampleNames.length);
  });
});
