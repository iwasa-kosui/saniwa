import { describe, expect, it } from "vitest";
import * as runtime from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import { documentSampleNames } from "../models/session/client-document-samples.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { ApplicationType, ClientAuthentication, ClientId, ClientIdMetadataDocuments, ClientRegistration, RedirectUri, Scope } from "../models/session/types.ts";
import { mapLit, none as noValue, setLit } from "../src/dsl/core.ts";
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
  const context = record({ accounts: set("a1"), session: { kind: "map", entries: [["a1", 0]] }, consents: set(record({ account: "a1", client: clientId, source: tag(clientId === client ? "Document" : "Preregistered"), scope: tag("Openid") })) });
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
    applicationType: runtime.none(), redirectUris: runtime.ValueSet.of(own), authentication: session.ClientAuthentication.NoAuthentication, scopes: runtime.ValueSet.of(session.Scope.Openid),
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

  it("許可していない scope は、除いて認可を始める", () => {
    const scopesOf = (m: Module): string => key(field(startedIn(m, documentOf(client, callback), contextWith(false), "", callback, "openid profile email"), "scopes"));
    expect(scopesOf(enabled)).toBe(key(set(tag("Openid"))));
    expect(scopesOf(withConst(enabled, "documentClientScopes", setLit(Scope, Scope.of("Openid"), Scope.of("Profile")).expr))).toBe(key(set(tag("Openid"), tag("Profile"))));
  });

  it("文書に無い redirect_uri は、文書を受け入れても拒否する", () => {
    expect(stateAfter(enabled, { redirectUri: attackerCallback })).toBe(notRedirected("MismatchedRedirectUri"));
    expect(stateAfter(enabled, { document: documentOf(client, attackerCallback) })).toBe(notRedirected("MismatchedRedirectUri"));
  });
});

describe("文書の取得の失敗の分類", () => {
  const served = (status: number, clientId = client): Value =>
    some(record({
      status,
      document: some(record({
        clientId: some(clientId), redirectUris: set(callback), applicationType: none, authMethods: none, authMethod: none, grantTypes: none, responseTypes: none, credentials: set(),
      })),
    }));
  const pageFor = (document: Value): Value => {
    const context = record({ accounts: set("a1"), session: { kind: "map", entries: [] }, consents: set() });
    const params = record({
      browser: "b1", client, redirectUri: callback, prompt: "", maxAge: none, idTokenHint: none, codeChallenge: some(challenge), challengeMethod: "S256", nonce: none, clientState: none,
      responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document,
    });
    const request = field(run(enabled, "startRequest", params, context, 0, "k1", "h1", record({ pkce: tag("AllClients") })), "request");
    return run(enabled, "authorizationResponse", record({ request: some(request), presented: some("h1"), context, now: 0, issued: none, refusal: none }));
  };
  const screen = (reason: string): Value => tag("ShowError", record({ status: 400, reason: tag(reason) }));

  it.each([408, 429, 500, 502, 503, 504, 599])("状態コード %i は、一時的な失敗の画面を返し、リダイレクトしない", (status) => {
    expect(stateAfter(enabled, { document: served(status) })).toBe(notRedirected("ClientDocumentUnavailable"));
    expect(pageFor(served(status))).toEqual(screen("ClientDocumentUnavailable"));
  });

  it.each([204, 302, 404, 410, 499, 600])("状態コード %i は、文書を受け入れない画面を返し、リダイレクトしない", (status) => {
    expect(stateAfter(enabled, { document: served(status) })).toBe(notRedirected("ClientDocumentRejected"));
    expect(pageFor(served(status))).toEqual(screen("ClientDocumentRejected"));
  });

  it("状態コードが 200 の不正な文書は、文書を受け入れない画面を返し、リダイレクトしない", () => {
    const invalid = served(200, "https://attacker.example/client.json");
    expect(stateAfter(enabled, { document: invalid })).toBe(notRedirected("ClientDocumentRejected"));
    expect(pageFor(invalid)).toEqual(screen("ClientDocumentRejected"));
  });

  it("文書の検証の失敗の理由は、状態コードの分類で変えない", () => {
    const response = record({ status: 503, document: none });
    expect(run(enabled, "documentRegistration", client, response)).toEqual(tag("Err", tag("UnexpectedStatus")));
  });
});

describe("文書で登録するクライアントの交換", () => {
  it("認証情報が無いときだけ認証に成功する", () => {
    expect(authenticated(enabled, client, tag("BasicCredentials", secret))).toBe(false);
    expect(authenticated(enabled, client, tag("PostCredentials", secret))).toBe(false);
    for (const other of ["http://client.example/client.json", "https://client.example/", "https://op.example"]) expect(authenticated(enabled, other), other).toBe(false);
  });
});

describe("登録の内容が変わる前に発行したコード", () => {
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
      scopes: runtime.ValueSet.of(session.Scope.Openid),
    })]]),
  });
  const deregisteredRules = session.create(standardExterns, { ...session.modelConfig, registeredClients: runtime.ValueMap.from<session.ClientId, session.ClientRegistration>([]) });
  const publicRules = session.create(standardExterns, {
    ...session.modelConfig,
    registeredClients: runtime.ValueMap.from([[url, session.ClientRegistration.of({
      applicationType: runtime.none(), redirectUris: runtime.ValueSet.of(uri), authentication: session.ClientAuthentication.NoAuthentication, scopes: runtime.ValueSet.of(session.Scope.Openid),
    })]]),
  });
  const published: runtime.Option<session.DocumentResponse> = runtime.some(session.DocumentResponse.of({
    status: runtime.int(200),
    document: runtime.some(session.ClientDocument.of({
      clientId: runtime.some(url), redirectUris: runtime.ValueSet.of(uri), applicationType: runtime.none(), authMethods: runtime.none(), authMethod: runtime.none(),
      grantTypes: runtime.none(), responseTypes: runtime.none(), credentials: runtime.ValueSet.of(),
    })),
  }));
  const codeIssued = (codeChallenge: runtime.Option<session.CodeChallenge>, rules: typeof registeredRules = registeredRules): session.Code => {
    const openid = session.Scope.Openid;
    const source = rules.registrationSourceOf(url);
    const { code } = rules.startRequest(
      session.StartParams.of({
        browser: session.BrowserId.from("b1"), client: url, redirectUri: uri, prompt: session.PromptParam.from(""), maxAge: runtime.none(), idTokenHint: runtime.none(), codeChallenge,
        challengeMethod: session.ChallengeMethodParam.from("S256"), nonce: runtime.none(), clientState: runtime.none(), responseType: session.ResponseTypeParam.from("code"),
        scope: session.ScopeParam.from("openid"), requestObject: session.RequestObjectUse.Absent, malformed: false, document: source === session.RegistrationSource.Document ? published : runtime.none(),
      }),
      session.Context.of({
        accounts: runtime.ValueSet.of(account), session: runtime.ValueMap.from([[account, runtime.int(0)]]), consents: runtime.ValueSet.of(session.Consent.of({ account, client: url, source, scope: openid })),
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
  const usedCodeOf = (code: session.Code, presented: string): session.Code => {
    const r = registeredRules.exchangeCode(
      code, session.ExchangeInput.of({ client: url, credentials: withSecret, redirectUri: uri, verifier: runtime.some(session.CodeVerifier.from(presented)) }),
      runtime.int(0), session.TokenId.from("t1"), codeId,
    );
    if (r.kind !== "Ok") throw new Error("コードを交換できません");
    return r.value.code;
  };

  it("使用済みのコードは、登録を取り消した後に提示しても、再利用と判定せず、交換だけを拒否する", () => {
    const used = usedCodeOf(codeIssued(runtime.some(session.CodeChallenge.from(challenge))), verifier);
    expect([exchanged(registeredRules, used, withSecret, verifier), exchanged(deregisteredRules, used, withoutCredentials, verifier)]).toEqual(["CodeReplayed", "InvalidGrant"]);
  });

  it("code_challenge の無いコードは、登録を取り消した後に、秘密なしで交換できない", () => {
    const code = codeIssued(runtime.none());
    expect([exchanged(registeredRules, code, withSecret), exchanged(registeredRules, code, withoutCredentials)]).toEqual(["交換した", "InvalidClient"]);
    expect([exchanged(deregisteredRules, code, withoutCredentials), exchanged(deregisteredRules, code, withSecret)]).toEqual(["InvalidGrant", "InvalidClient"]);
  });

  it("code_challenge のあるコードは、登録を取り消した後に、code_verifier が一致しても交換できない", () => {
    const code = codeIssued(runtime.some(session.CodeChallenge.from(challenge)));
    expect([
      exchanged(deregisteredRules, code, withoutCredentials), exchanged(deregisteredRules, code, withoutCredentials, "A".repeat(43)), exchanged(deregisteredRules, code, withoutCredentials, verifier),
    ]).toEqual(["InvalidGrant", "InvalidGrant", "InvalidGrant"]);
  });

  it("文書で登録するクライアントに発行したコードは、事前の登録へ切り替えた後に交換できない", () => {
    const code = codeIssued(runtime.some(session.CodeChallenge.from(challenge)), deregisteredRules);
    expect([exchanged(registeredRules, code, withSecret, verifier), exchanged(publicRules, code, withoutCredentials, verifier)]).toEqual(["InvalidGrant", "InvalidGrant"]);
  });

  it("出どころが変わらなければ、事前の登録のクライアントも、文書で登録するクライアントも交換できる", () => {
    const codeChallenge = runtime.some(session.CodeChallenge.from(challenge));
    expect([
      exchanged(registeredRules, codeIssued(codeChallenge), withSecret, verifier),
      exchanged(publicRules, codeIssued(codeChallenge, publicRules), withoutCredentials, verifier),
      exchanged(deregisteredRules, codeIssued(codeChallenge, deregisteredRules), withoutCredentials, verifier),
    ]).toEqual(["交換した", "交換した", "交換した"]);
  });
});

const registrationsOf = (m: Module, entries: readonly (readonly [string, string])[]): Module => {
  const table = mapLit(ClientId, ClientRegistration, []).expr;
  const id = ClientId.lit("c1").expr;
  if (table.kind !== "mapLit" || id.kind !== "idLit") throw new Error("式の形が想定と異なります");
  return withConst(m, "registeredClients", {
    ...table,
    entries: entries.map(([clientId, uri]) => ({
      key: { kind: "strLit", type: id.type, value: clientId },
      value: ClientRegistration.make({
        applicationType: noValue(ApplicationType), redirectUris: setLit(RedirectUri, RedirectUri.lit(uri)), authentication: ClientAuthentication.of("NoAuthentication"),
        scopes: setLit(Scope, Scope.of("Openid")),
      }).expr,
    })),
  });
};

const sameSourceConsent = (clientId: string, source: "Preregistered" | "Document"): Value => record({ account: "a1", client: clientId, source: tag(source), scope: tag("Openid") });
const contextWith = (loggedIn: boolean, ...consents: readonly Value[]): Value =>
  record({ accounts: set("a1"), session: { kind: "map", entries: loggedIn ? [["a1", 0]] : [] }, consents: set(...consents) });

const startedIn = (m: Module, document: Value, context: Value, prompt = "", redirectUri = callback, scope = "openid"): Value => {
  const params = record({
    browser: "b1", client, redirectUri, prompt, maxAge: none, idTokenHint: none, codeChallenge: some(challenge), challengeMethod: "S256", nonce: none, clientState: none,
    responseType: "code", scope, requestObject: tag("Absent"), malformed: false, document,
  });
  return field(run(m, "startRequest", params, context, 0, "k1", "h1", record({ pkce: tag("AllClients") })), "request");
};
const stateTag = (request: Value): string => {
  const state = field(request, "state");
  if (typeof state !== "object" || !("kind" in state) || state.kind !== "variant") throw new Error(key(state));
  return state.tag;
};
const payloadOf = (v: Value): Value => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant" || v.payload === undefined) throw new Error(key(v));
  return v.payload;
};
const responseIn = (m: Module, request: Value, context: Value, refusal: Value = none): Value =>
  run(m, "authorizationResponse", record({ request: some(request), presented: some("h1"), context, now: 0, issued: none, refusal }));
const unknownClientPage = tag("ShowError", record({ status: 400, reason: tag("UnknownClient") }));

type Change = { readonly before: Module; readonly document: Value; readonly after: Module };
const documentBefore = { before: enabled, document: documentOf(client, callback) };
const registrationBefore = { before: registrationsOf(enabled, [[client, callback]]), document: none };

const changes: readonly (readonly [string, Change])[] = [
  ["文書で始めた後に、設定を Disabled にする", { ...documentBefore, after: disabled }],
  ["事前の登録で始めた後に、登録を取り消す", { ...registrationBefore, after: registrationsOf(enabled, []) }],
  ["文書で始めた後に、redirect_uri の違う登録を追加する", { ...documentBefore, after: registrationsOf(enabled, [[client, attackerCallback]]) }],
  ["文書で始めた後に、redirect_uri の同じ登録を追加する", { ...documentBefore, after: registrationsOf(enabled, [[client, callback]]) }],
  ["事前の登録で始めた後に、登録の redirect_uri を変える", { ...registrationBefore, after: registrationsOf(enabled, [[client, attackerCallback]]) }],
];

type Operated = { readonly fn: string; readonly request: Value; readonly context: Value; readonly args: readonly Value[] };
const operationsOf = ({ before, document }: Change): readonly Operated[] => {
  const signedOut = contextWith(false);
  const signedIn = contextWith(true);
  const login = startedIn(before, document, signedOut);
  const consent = startedIn(before, document, signedIn);
  const consented = payloadOf(run(before, "giveConsent", consent, some("h1"), "a1", signedIn, 0));
  const ready = field(consented, "request");
  const readyContext = field(consented, "context");
  const select = startedIn(before, document, signedIn, "select_account");
  const create = startedIn(before, document, signedOut, "create");
  return [
    { fn: "loginAccount", request: login, context: signedOut, args: [login, some("h1"), "a1", signedOut, 0] },
    { fn: "giveConsent", request: consent, context: signedIn, args: [consent, some("h1"), "a1", signedIn, 0] },
    { fn: "cancelRequest", request: login, context: signedOut, args: [login, some("h1"), 0] },
    { fn: "completeRequest", request: ready, context: readyContext, args: [ready, some("h1"), readyContext, 0, "k1"] },
    { fn: "selectAccount", request: select, context: signedIn, args: [select, some("h1"), "a1", signedIn, 0] },
    { fn: "registerAccount", request: create, context: signedOut, args: [create, some("h1"), "a2", signedOut, 0] },
  ];
};
const cancelledIn = (m: Module, document: Value): Value => payloadOf(run(m, "cancelRequest", startedIn(m, document, contextWith(false)), some("h1"), 0));

describe("認可の開始の後に、設定か登録内容が変わる", () => {
  it.each(changes)("%sと、操作を拒否し、画面もリダイレクトも返さない", (_label, change) => {
    for (const { fn, request, context, args } of operationsOf(change)) {
      expect(stateTag(request), fn).toBe("Pending");
      expect(run(change.after, fn, ...args), fn).toEqual(tag("Err", tag("NotPending")));
      for (const refusal of [none, some(tag("NotPending"))]) expect(responseIn(change.after, request, context, refusal), fn).toEqual(unknownClientPage);
    }
    expect(responseIn(change.after, cancelledIn(change.before, change.document), contextWith(false))).toEqual(unknownClientPage);
  });

  it.each(changes)("%s場合でも、別のブラウザには固定の画面を返し、期限の後は拒否の理由を変えない", (_label, change) => {
    const [login] = operationsOf(change);
    if (login === undefined) throw new Error("操作がありません");
    expect(run(change.after, "loginAccount", login.request, some("h2"), "a1", login.context, 0)).toEqual(tag("Err", tag("WrongBrowser")));
    const other = run(change.after, "authorizationResponse", record({ request: some(login.request), presented: some("h2"), context: login.context, now: 0, issued: none, refusal: none }));
    expect(other).toEqual(tag("ShowError", record({ status: 400, reason: tag("UnknownRequest") })));
    expect(run(change.after, "loginAccount", login.request, some("h1"), "a1", login.context, 4)).toEqual(tag("Err", tag("NotPending")));
    const expired = run(change.after, "authorizationResponse", record({ request: some(login.request), presented: some("h1"), context: login.context, now: 4, issued: none, refusal: none }));
    expect(expired).toEqual(tag("ShowError", record({ status: 400, reason: tag("UnknownRequest") })));
  });

  it.each([["文書", documentBefore], ["事前の登録", registrationBefore]] as const)("%sで始めて何も変わらなければ、操作を受け付け、画面とリダイレクトを返す", (_label, unchanged) => {
    for (const { fn, request, context, args } of operationsOf({ ...unchanged, after: unchanged.before })) {
      expect(stateTag(request), fn).toBe("Pending");
      const result = run(unchanged.before, fn, ...args);
      expect(typeof result === "object" && "kind" in result && result.kind === "variant" ? result.tag : key(result), fn).toBe("Ok");
      expect(key(responseIn(unchanged.before, request, context)), fn).not.toBe(key(unknownClientPage));
    }
    const redisplayed = responseIn(unchanged.before, cancelledIn(unchanged.before, unchanged.document), contextWith(false));
    expect(field(payloadOf(redisplayed), "destination")).toBe(callback);
  });
});

describe("出どころの異なる同意", () => {
  const registered = registrationsOf(enabled, [[client, callback]]);
  const deregistered = registrationsOf(enabled, []);
  const attackerDocument = documentOf(client, attackerCallback);
  const consentedAsRegistered = (): Value => {
    const signedIn = contextWith(true);
    const pending = startedIn(registered, none, signedIn);
    return field(payloadOf(run(registered, "giveConsent", pending, some("h1"), "a1", signedIn, 0)), "context");
  };

  it("登録を取り消した後の同じ URL の文書は、登録に対する同意を再利用せず、同意の画面を返す", () => {
    const context = consentedAsRegistered();
    expect(field(context, "consents")).toEqual(set(sameSourceConsent(client, "Preregistered")));
    const request = startedIn(deregistered, attackerDocument, context, "", attackerCallback);
    expect(stateTag(request)).toBe("Pending");
    expect(field(payloadOf(responseIn(deregistered, request, context)), "screen")).toEqual(tag("Consent", record({ account: some("a1"), scopes: set(tag("Openid")) })));
  });

  it("文書に対する同意は、同じ URL を登録した後のリクエストに再利用しない", () => {
    expect(stateTag(startedIn(registered, none, contextWith(true, sameSourceConsent(client, "Document"))))).toBe("Pending");
  });

  it("同じ出どころの同意は再利用する", () => {
    expect(stateTag(startedIn(registered, none, consentedAsRegistered()))).toBe("Issued");
    expect(stateTag(startedIn(deregistered, documentOf(client, callback), contextWith(true, sameSourceConsent(client, "Document"))))).toBe("Issued");
  });

  it("出どころを無視する変異では、登録に対する同意を再利用する", () => {
    const mutant = mutants.find((m) => m.name === "ignoreConsentSource");
    if (mutant === undefined) throw new Error("変異がありません");
    expect(stateTag(startedIn(mutant.apply(deregistered), attackerDocument, consentedAsRegistered(), "", attackerCallback))).toBe("Issued");
  });
});

describe("検査に使う文書の代表値", () => {
  it("検査範囲 clientDocument は、すべての代表値を選ぶ", () => {
    const value = sessionModule.scopes.find((s) => s.name === "clientDocument")?.values.find((v) => v.name === "documentChoices")?.value;
    expect(value?.kind === "setLit" ? value.items.length : 0).toBe(documentSampleNames.length);
  });
});
