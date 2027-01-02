import { describe, expect, it } from "vitest";
import { digestOf } from "../generated/typescript/std.ts";
import { digestRepresentatives, grantedScopeTable, responseTypeRepresentatives, scopeTable, secretRepresentatives, serverUriRepresentatives } from "../models/session/abstractions.ts";
import { sessionModule } from "../models/session/index.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { fuzzyScopeParams, scopeSubsets } from "./support/oauth-scope-cases.ts";
import { fullAttributes } from "./support/user-info-cases.ts";

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);
const run = (fn: string, ...args: readonly Value[]): Value => {
  const r = evaluateFn(sessionModule, referenceExterns, fn, args);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};
const abstracted = (fn: string, ...args: readonly Value[]): Value => {
  const abstraction = sessionModule.fnAbstractions.find((a) => a.fn === fn);
  if (abstraction === undefined) throw new Error(`関数 ${fn} の抽象がありません`);
  const m = { ...sessionModule, fns: sessionModule.fns.map((f) => (f.name === fn ? { ...f, body: abstraction.body, params: abstraction.params } : f)) };
  const r = evaluateFn(m, referenceExterns, fn, args);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

describe("検査に使う対応表", () => {
  it("scope の対応表が、具体定義と一致する", () => {
    for (const [, scope, understood] of scopeTable) {
      const expected = key({ kind: "set", items: understood.map((member) => tag(member)) });
      expect(key(run("requestedScopes", scope)), scope).toBe(expected);
      expect(key(abstracted("requestedScopes", scope)), scope).toBe(expected);
      expect(key(abstracted("parseRegisteredScopes", scope)), scope).toBe(key(run("parseRegisteredScopes", scope)));
    }
    expect(responseTypeRepresentatives.map(([, v]) => v)).toContain("code");
  });

  it("与えた scope の32通りを、固定した順の空白区切りの文字列にする", () => {
    expect(new Set(scopeSubsets.map((s) => s.value)).size).toBe(32);
    for (const { scopes, value } of scopeSubsets) expect(run("grantedScope", scopes), value).toBe(value);
  });

  it("与えた scope の対応表が、32通りのすべてで具体定義と一致する", () => {
    expect(grantedScopeTable).toHaveLength(32);
    for (const { scopes, value } of scopeSubsets) expect(abstracted("grantedScope", scopes), value).toBe(run("grantedScope", scopes));
  });

  it("応答の scope を認可リクエストの scope として解釈すると、同じ集合に戻る", () => {
    for (const { scopes, value } of scopeSubsets) expect(key(run("requestedScopes", run("grantedScope", scopes))), value).toBe(key(scopes));
  });

  it.each(fuzzyScopeParams)("揺れのある scope %j は、対応する値だけを集める", (scope, expected) => {
    expect(key(run("requestedScopes", scope))).toBe(key({ kind: "set", items: expected.map((member) => tag(member)) }));
  });

  it("発行者とエンドポイントの解釈の対応表が、参照実装の解釈と一致する", () => {
    for (const [, uri] of serverUriRepresentatives) expect(key(abstracted("parseServerUri", uri)), uri).toBe(key(run("parseServerUri", uri)));
  });
});

describe("設定の規則", () => {
  it("発行者は https で、クエリもフラグメントも userinfo も含まない", () => {
    for (const good of ["https://op.example", "https://op.example/tenant", "https://op.example:8443"]) expect(run("issuerAllowed", good), good).toBe(true);
    for (const bad of ["http://op.example", "https://op.example?x", "https://op.example#x", "https://u@op.example", "op.example", "https://OP.example"]) {
      expect(run("issuerAllowed", bad), bad).toBe(false);
    }
  });

  it("ID Token の有効期間は1秒以上86400秒以下とする", () => {
    expect(run("idTokenLifetimeAllowed", 0)).toBe(false);
    expect(run("idTokenLifetimeAllowed", 1)).toBe(true);
    expect(run("idTokenLifetimeAllowed", 86400)).toBe(true);
    expect(run("idTokenLifetimeAllowed", 86401)).toBe(false);
  });
});

describe("認可リクエストのパラメーターの検証", () => {
  const params = (changed: Readonly<Record<string, Value>>): Value =>
    record({
      browser: "b1", client: "c1", redirectUri: "https://client.example/callback", prompt: "", maxAge: none, idTokenHint: none,
      codeChallenge: some("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), challengeMethod: "S256", nonce: none, clientState: none,
      responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document: none, ...changed,
    });
  const errorOf = (changed: Readonly<Record<string, Value>>): string => {
    const given = params(changed);
    const scope = typeof changed["scope"] === "string" ? changed["scope"] : "openid";
    return key(run("parameterError", given, run("requestedScopes", scope)));
  };
  const expected = (name: string): string => key(some(tag(name)));

  it("受け付ける値では、エラーを返さない", () => {
    expect(errorOf({})).toBe(key(none));
    expect(errorOf({ scope: "profile openid email" })).toBe(key(none));
    expect(errorOf({ codeChallenge: none, challengeMethod: "" })).toBe(key(none));
  });

  it("誤りごとに、対応するエラーを返す", () => {
    for (const challengeMethod of ["", "plain", "s256", "S512"]) expect(errorOf({ challengeMethod }), challengeMethod).toBe(expected("InvalidRequest"));
    for (const scope of ["", "profile", "OPENID", "openid2", "openid\tprofile"]) expect(errorOf({ scope }), scope).toBe(expected("InvalidScope"));
    for (const responseType of ["token", "id_token", "code id_token", "CODE"]) expect(errorOf({ responseType }), responseType).toBe(expected("UnsupportedResponseType"));
    expect(errorOf({ responseType: "" })).toBe(expected("InvalidRequest"));
    expect(errorOf({ requestObject: tag("Request") })).toBe(expected("RequestNotSupported"));
    expect(errorOf({ requestObject: tag("RequestUri") })).toBe(expected("RequestUriNotSupported"));
    expect(errorOf({ malformed: true, requestObject: tag("Request"), responseType: "token" })).toBe(expected("InvalidRequest"));
  });
});

describe("トークンエンドポイントの規則", () => {
  const uri = "https://client.example/callback";
  const secretText = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
  const postSecretText = "secret-of-client-2-abcdefghijklmnopqrstuvwx";
  const secret = tag("BasicCredentials", secretText);
  const basicOf = (client: string): Value => tag("BasicHeader", record({ client, secret: secretText }));
  const noHeader = tag("NoHeader");
  const unusableHeader = tag("UnusableHeader");
  const noSecret = tag("NoSecret");
  const unreadableSecret = tag("UnreadableSecret");
  const sentSecret = tag("ReadableSecret", postSecretText);
  const code = "code-of-request-1-abcdefghijklmnopqrstuvwxy";
  const check = (changed: Readonly<Record<string, Value>>): string =>
    key(run("checkTokenRequest", record({
      malformed: false, grantType: "authorization_code", code: some(code), redirectUri: some(uri), verifier: none, client: some("c1"), header: basicOf("c1"), bodySecret: noSecret, ...changed,
    })));
  const rejected = (name: string): string => key(tag("Err", tag(name)));
  const accepted = (client: string, credentials: Value): string =>
    key(tag("Ok", record({ code: digestOf(code), input: record({ client, credentials, redirectUri: uri, verifier: none }) })));

  it("検証に通れば、コードの交換の入力にする", () => {
    expect(check({})).toBe(key(tag("Ok", record({ code: digestOf(code), input: record({ client: "c1", credentials: secret, redirectUri: uri, verifier: none }) }))));
  });

  it("誤りごとに、決めた順序でエラーを返す", () => {
    expect(check({ malformed: true })).toBe(rejected("InvalidRequest"));
    expect(check({ malformed: true, client: none })).toBe(rejected("InvalidRequest"));
    expect(check({ grantType: "", client: none })).toBe(rejected("InvalidRequest"));
    expect(check({ grantType: "refresh_token", client: none })).toBe(rejected("UnsupportedGrantType"));
    expect(check({ client: none, header: noHeader })).toBe(rejected("InvalidClient"));
    expect(check({ client: some("cx"), header: basicOf("cx"), code: none })).toBe(rejected("InvalidClient"));
    expect(check({ header: noHeader })).toBe(rejected("InvalidClient"));
    expect(check({ code: none })).toBe(rejected("InvalidRequest"));
    expect(check({ redirectUri: none })).toBe(rejected("InvalidRequest"));
  });

  it("本文の client_secret と、認証情報の無い公開クライアントを受け付ける", () => {
    expect(check({ client: some("c2"), header: noHeader, bodySecret: sentSecret })).toBe(accepted("c2", tag("PostCredentials", postSecretText)));
    expect(check({ client: some("c3"), header: noHeader })).toBe(accepted("c3", tag("NoCredentials")));
    expect(check({ client: none })).toBe(accepted("c1", secret));
  });

  it.each([
    ["機密クライアント", some("c1")],
    ["公開クライアント", some("c3")],
    ["client_id の無いリクエスト", none],
  ] as const)("読み取れない Authorization ヘッダーは、%sでも invalid_client にする", (_name, client) => {
    expect(check({ client, header: unusableHeader })).toBe(rejected("InvalidClient"));
  });

  it("読み取れない本文の client_secret は、invalid_client にする", () => {
    for (const client of ["c2", "c3"]) expect(check({ client: some(client), header: noHeader, bodySecret: unreadableSecret }), client).toBe(rejected("InvalidClient"));
  });

  it("Authorization ヘッダーと本文の client_id が異なれば、invalid_request にする", () => {
    expect(check({ client: some("c3") })).toBe(rejected("InvalidRequest"));
    expect(check({ client: some("c3"), grantType: "refresh_token" })).toBe(rejected("InvalidRequest"));
  });

  it.each([
    ["Basic と読み取れる client_secret", basicOf("c1"), sentSecret],
    ["Basic と読み取れない client_secret", basicOf("c1"), unreadableSecret],
    ["読み取れないヘッダーと読み取れる client_secret", unusableHeader, sentSecret],
    ["読み取れないヘッダーと読み取れない client_secret", unusableHeader, unreadableSecret],
  ] as const)("2つの認証の方法の併用 (%s) は、invalid_request にする", (_name, header, bodySecret) => {
    expect(check({ header, bodySecret })).toBe(rejected("InvalidRequest"));
  });

  it("読み取れない認証情報より、対応しない grant_type を先に返す", () => {
    expect(check({ header: unusableHeader, grantType: "refresh_token" })).toBe(rejected("UnsupportedGrantType"));
  });

  it("invalid_client は 401 と Basic の WWW-Authenticate で、invalid_request は 400 で WWW-Authenticate なしで返す", () => {
    const response = (status: number, error: string, challenge: Value): string =>
      key(record({ status, error, challenge, cacheControl: "no-store", pragma: "no-cache" }));
    expect(key(run("tokenErrorResponse", tag("InvalidClient")))).toBe(response(401, "invalid_client", some('Basic realm="op", charset="UTF-8"')));
    expect(key(run("tokenErrorResponse", tag("InvalidRequest")))).toBe(response(400, "invalid_request", none));
  });

  it("該当するコードが無い交換は、無効なコードと同じ応答にする", () => {
    for (const failure of [none, some(tag("InvalidGrant")), some(tag("CodeReplayed"))]) expect(key(run("tokenErrorOf", failure))).toBe(key(tag("InvalidGrant")));
  });
});

describe("ダイジェスト", () => {
  it("公開されている SHA-256 の値と一致する", () => {
    // FIPS 180-4 の例。入力は abc
    expect(Buffer.from(digestOf("abc"), "base64url").toString("hex")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("登録したクライアントのダイジェストは、代表値の秘密から計算した値である", () => {
    for (const [i, [, secret]] of secretRepresentatives.entries()) expect(digestRepresentatives[i]?.[1]).toBe(digestOf(secret));
  });
});

describe("アクセストークンと UserInfo の規則", () => {
  const token = (changed: Readonly<Record<string, Value>> = {}): Value =>
    record({
      account: "a1", client: "c1", code: "k1", state: tag("Active"), scopes: { kind: "set", items: [tag("Openid"), tag("Email")] }, expiresAt: 100,
      idToken: record({ issuer: "https://op.example", subject: "a1", audience: "c1", issuedAt: 0, expiresAt: 100, authTime: 0, nonce: none, acr: none }), ...changed,
    });
  const invalid = key(tag("Err", tag("Rejected", tag("InvalidToken"))));

  it("期限の直前まで使え、期限からは使えない", () => {
    expect(key(run("userInfo", some(token()), 99, some(fullAttributes())))).toContain("email_verified");
    for (const [found, now] of [[some(token()), 100], [some(token({ state: tag("Revoked") })), 0], [none, 0]] as const) {
      expect(key(run("userInfo", found, now, some(fullAttributes())))).toBe(invalid);
    }
  });

  it("scope ごとに、OpenID Connect Core 5.4 のクレームだけを返す", () => {
    const names = (...scopes: readonly string[]): readonly Value[] => {
      const found = run("releasedClaims", { kind: "set", items: scopes.map((member) => tag(member)) });
      if (typeof found !== "object" || !("kind" in found) || found.kind !== "set") throw new Error("集合ではありません");
      return [...found.items].sort();
    };
    expect(names("Openid")).toEqual([]);
    expect(names("Email")).toEqual(["email", "email_verified"]);
    expect(names("Address", "Phone")).toEqual(["address", "phone_number", "phone_number_verified"]);
    expect(names("Profile")).toHaveLength(14);
  });

  it("成功したトークン応答は、与えた scope がどれでも scope を返す", () => {
    for (const { scopes, value } of scopeSubsets) {
      const response = run("tokenResponse", "a".repeat(43), token({ scopes }), 0);
      expect(typeof response === "object" && "kind" in response && response.kind === "record" ? response.fields["scope"] : undefined, value).toBe(value);
    }
  });

  it("有効期間は1秒以上1時間以下とする", () => {
    for (const [seconds, allowed] of [[0, false], [1, true], [3600, true], [3601, false]] as const) expect(run("accessTokenLifetimeAllowed", seconds), String(seconds)).toBe(allowed);
  });
});

describe("メタデータ", () => {
  const metadata = run("providerMetadata");
  const itemsOf = (name: string): readonly Value[] => {
    const found = typeof metadata === "object" && "kind" in metadata && metadata.kind === "record" ? metadata.fields[name] : undefined;
    if (typeof found !== "object" || !("kind" in found) || found.kind !== "set") throw new Error(name);
    return found.items;
  };

  it("公開する prompt の値は、prompt の解釈が受け付ける値と一致する", () => {
    const accepted = ["none", "login", "consent", "select_account", "create", "LOGIN", "bogus"].filter((x) => key(run("promptOfToken", x)) !== key(none));
    expect([...itemsOf("promptValuesSupported")].sort()).toEqual([...accepted].sort());
  });

  it("公開する scope は、対応する scope の値の文字列と一致する", () => {
    const declared = sessionModule.types.find((t) => t.name === "Scope");
    const strings = declared?.kind === "enum" ? declared.members.map((member) => run("scopeToken", tag(member))) : [];
    expect([...itemsOf("scopesSupported")].sort()).toEqual(["address", "email", "openid", "phone", "profile"]);
    expect([...itemsOf("scopesSupported")].sort()).toEqual([...strings].sort());
  });

  it("公開する認証の方法は、登録できる認証の方法と同じ数である", () => {
    const declared = sessionModule.types.find((t) => t.name === "ClientAuthentication");
    expect(itemsOf("tokenEndpointAuthMethodsSupported")).toHaveLength(declared?.kind === "sum" ? declared.variants.length : 0);
  });
});
