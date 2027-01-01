import { describe, expect, it } from "vitest";
import { int, none, some, ValueSet } from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import { digestOf } from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateFn, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";
import { applyScope } from "../src/scope/apply.ts";
import { authenticationContextCases, authenticationTimes, withoutAuthenticationContext } from "./support/authentication-context.ts";

const configured = "https://op.example/acr/password";

const evaluated = (m: Module) => {
  const results = authenticationContextCases.map(({ fn, args }) => {
    const r = evaluateFn(m, referenceExterns, fn, args as readonly Value[]);
    if (!r.ok) throw new Error(r.error.message);
    if (typeof r.value !== "object" || !("kind" in r.value) || r.value.kind !== "record") throw new Error(`${fn} の結果がレコードではありません`);
    return r.value.fields;
  });
  return { claims: results.slice(0, authenticationTimes.length), metadata: results.at(-1) };
};

const claimsIn = (metadata: Readonly<Record<string, Value>> | undefined): readonly Value[] => {
  const found = metadata?.["claimsSupported"];
  if (typeof found !== "object" || !("kind" in found) || found.kind !== "set") throw new Error("claimsSupported が集合ではありません");
  return found.items;
};

describe("参照の評価器の認証の水準", () => {
  it("認証の時刻が設定の時刻より後の ID Token にだけ acr を含め、メタデータの2項目は時刻によらず公開する", () => {
    const { claims, metadata } = evaluated(sessionModule);
    expect(claims.map((c) => c["acr"])).toEqual([
      { kind: "variant", tag: "None" }, { kind: "variant", tag: "None" }, { kind: "variant", tag: "Some", payload: configured },
    ]);
    expect(metadata?.["acrValuesSupported"]).toEqual({ kind: "variant", tag: "Some", payload: { kind: "set", items: [configured] } });
    expect(claimsIn(metadata)).toContain("acr");
  });

  it("設定に値が無ければ、ID Token の acr とメタデータの2項目を省く", () => {
    const { claims, metadata } = evaluated(withoutAuthenticationContext(sessionModule));
    expect(claims.map((c) => c["acr"])).toEqual(authenticationTimes.map(() => ({ kind: "variant", tag: "None" })));
    expect(metadata?.["acrValuesSupported"]).toEqual({ kind: "variant", tag: "None" });
    expect(claimsIn(metadata)).not.toContain("acr");
  });

  it("スキームの無い値と 0 を受け付けない", () => {
    const type = sessionModule.types.find((t) => t.name === "AcrValue");
    if (type === undefined) throw new Error("AcrValue がありません");
    expect(describeConstraintViolation(type, configured)).toBeUndefined();
    for (const bad of ["password", "0", ""]) expect(describeConstraintViolation(type, bad), bad).toBeDefined();
  });
});

describe("TypeScript の生成物の認証の水準", () => {
  const codeAuthenticatedAt = (authTime: number) => session.Code.of({
    account: session.AccountId.from("a1"), client: session.ClientId.from("c1"), source: session.RegistrationSource.Preregistered, redirectUri: session.RedirectUri.from("https://client.example/callback"),
    codeChallenge: none(), nonce: none(), scopes: ValueSet.of(session.Scope.Openid), authTime: int(authTime), expiresAt: int(100), state: session.CodeState.Issued,
  });
  const rulesWith = (authenticationContext: session.Config["authenticationContext"]) =>
    session.create(standardExterns, { ...session.modelConfig, authenticationContext });
  const claim = session.ClaimName.from("acr");

  it("認証の時刻が設定の時刻より後の ID Token にだけ acr を含め、メタデータの2項目は時刻によらず公開する", () => {
    const acr = session.AcrValue.from(configured);
    const rules = rulesWith(some(session.AuthenticationContext.of({ value: acr, satisfiedByLoginsAfter: int(1) })));
    expect(authenticationTimes.map((t) => rules.idTokenClaimsOf(codeAuthenticatedAt(t), int(2)).acr)).toEqual([none(), none(), some(acr)]);
    const metadata = rules.providerMetadata();
    expect(metadata.acrValuesSupported).toEqual(some(ValueSet.of(acr)));
    expect(metadata.claimsSupported.has(claim)).toBe(true);
  });

  it("設定に値が無ければ、ID Token の acr とメタデータの2項目を省く", () => {
    const rules = rulesWith(none());
    expect(authenticationTimes.map((t) => rules.idTokenClaimsOf(codeAuthenticatedAt(t), int(2)).acr)).toEqual([none(), none(), none()]);
    const metadata = rules.providerMetadata();
    expect(metadata.acrValuesSupported).toEqual(none());
    expect(metadata.claimsSupported.has(claim)).toBe(false);
  });

  it("スキームの無い値と 0 を受け付けない", () => {
    expect(session.AcrValue.parse(configured).kind).toBe("Ok");
    for (const bad of ["password", "0", ""]) expect(session.AcrValue.parse(bad).kind, bad).toBe("Err");
  });
});

describe("検査範囲 authenticationContext の手順の実行", () => {
  const scope = sessionModule.scopes.find((s) => s.name === "authenticationContext");
  if (scope === undefined) throw new Error("検査範囲 authenticationContext がありません");
  const lowered = lowerActions(applyScope(sessionModule, scope), { environment: implementationOptions.environment });
  if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));

  const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
  const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
  const noneValue = tag("None");
  const someValue = (v: Value): Value => tag("Some", v);
  const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries });
  const set = (...items: readonly Value[]): Value => ({ kind: "set", items });

  const authorizationCode = "code-1".padEnd(43, "x");
  const requestSecret = "request-1".padEnd(43, "x");
  const browserSecret = "browser-2".padEnd(43, "x");
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
  const uri = "https://client.example/callback";
  const presented = someValue(digestOf(requestSecret));

  const exchangedAt = (authTime: number): Readonly<Record<string, Value>> => {
    let state: Value = record({
      accounts: set("a1"),
      sessions: map(["b1", map(["a1", 0])]),
      consents: set(record({ account: "a1", client: "c1", source: tag("Preregistered"), scope: tag("Openid") })),
      requests: map(),
      codes: map(),
      tokens: map(),
      clock: authTime,
      settings: record({ pkce: tag("AllClients") }),
    });
    const apply = (fn: string, params: Readonly<Record<string, Value>>): void => {
      const r = evaluateFn(lowered.value.module, referenceExterns, fn, [state, record(params)]);
      if (!r.ok) throw new Error(`${fn}: ${r.error.message}`);
      const v = r.value;
      if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant" || v.tag !== "Applied") throw new Error(`${fn} を適用できません: ${JSON.stringify(v)}`);
      const payload = v.payload;
      if (typeof payload !== "object" || !("kind" in payload) || payload.kind !== "record") throw new Error(`${fn} の結果がレコードではありません`);
      state = payload.fields["state"] ?? payload;
    };
    const loginRequired = authTime > 0;
    apply("startRequestAction", {
      rid: "q1", browser: "b1", requestCookies: map(), client: "c1", uri, raw: loginRequired ? "login" : "", maxAge: noneValue, hint: noneValue, nonce: noneValue,
      clientState: noneValue, challengeMethod: "S256", responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false,
      challenge: someValue(challenge), authorizationCode, requestSecret, document: noneValue,
    });
    if (loginRequired) {
      apply("loginAction", { rid: "q1", actor: "b1", presented, account: "a1", browserSecret });
      apply("completeAction", { rid: "q1", actor: digestOf(browserSecret), presented, authorizationCode });
    }
    apply("exchangeAction", {
      codeId: digestOf(authorizationCode), client: "c1", credentials: tag("BasicCredentials", "secret-of-client-1-abcdefghijklmnopqrstuvwx"), uri,
      verifier: someValue(verifier), accessToken: "token-1".padEnd(43, "x"),
    });
    const fieldsOf = (v: Value | undefined): Readonly<Record<string, Value>> => {
      if (v === undefined || typeof v !== "object" || !("kind" in v) || v.kind !== "record") throw new Error("レコードではありません");
      return v.fields;
    };
    const tokens = fieldsOf(state)["tokens"];
    if (tokens === undefined || typeof tokens !== "object" || !("kind" in tokens) || tokens.kind !== "map") throw new Error("tokens がありません");
    return fieldsOf(fieldsOf(tokens.entries[0]?.[1])["idToken"]);
  };

  it.each([
    ["設定の時刻より前", 0, noneValue],
    ["設定の時刻と同じ", 1, noneValue],
    ["設定の時刻より後", 2, someValue(configured)],
  ])("認証の時刻が%sの認可を、交換まで進める", (_label, authTime, acr) => {
    const claims = exchangedAt(authTime);
    expect([claims["authTime"], claims["acr"]]).toEqual([authTime, acr]);
  });
});
