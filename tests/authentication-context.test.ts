import { describe, expect, it } from "vitest";
import { int, none, some, ValueSet } from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import { sessionModule } from "../models/session/index.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { evaluateFn, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";
import { authenticationContextCases, withoutAuthenticationContext } from "./support/authentication-context.ts";

const configured = "https://op.example/acr/password";

const evaluated = (m: Module): readonly Readonly<Record<string, Value>>[] =>
  authenticationContextCases.map(({ fn, args }) => {
    const r = evaluateFn(m, referenceExterns, fn, args as readonly Value[]);
    if (!r.ok) throw new Error(r.error.message);
    if (typeof r.value !== "object" || !("kind" in r.value) || r.value.kind !== "record") throw new Error(`${fn} の結果がレコードではありません`);
    return r.value.fields;
  });

const claimsIn = (metadata: Readonly<Record<string, Value>> | undefined): readonly Value[] => {
  const found = metadata?.["claimsSupported"];
  if (typeof found !== "object" || !("kind" in found) || found.kind !== "set") throw new Error("claimsSupported が集合ではありません");
  return found.items;
};

describe("参照の評価器の認証の水準", () => {
  it("設定に値があれば、ID Token の acr とメタデータの2項目に反映する", () => {
    const [claims, metadata] = evaluated(sessionModule);
    expect(claims?.["acr"]).toEqual({ kind: "variant", tag: "Some", payload: configured });
    expect(metadata?.["acrValuesSupported"]).toEqual({ kind: "variant", tag: "Some", payload: { kind: "set", items: [configured] } });
    expect(claimsIn(metadata)).toContain("acr");
  });

  it("設定に値が無ければ、ID Token の acr とメタデータの2項目を省く", () => {
    const [claims, metadata] = evaluated(withoutAuthenticationContext(sessionModule));
    expect(claims?.["acr"]).toEqual({ kind: "variant", tag: "None" });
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
  const code = session.Code.of({
    account: session.AccountId.from("a1"), client: session.ClientId.from("c1"), redirectUri: session.RedirectUri.from("https://client.example/callback"),
    codeChallenge: none(), nonce: none(), scopes: ValueSet.of(session.Scope.Openid), authTime: int(0), expiresAt: int(100), state: session.CodeState.Issued,
  });
  const rulesWith = (authenticationContext: session.Config["authenticationContext"]) =>
    session.create(standardExterns, { ...session.modelConfig, authenticationContext });
  const claim = session.ClaimName.from("acr");

  it("設定に値があれば、ID Token の acr とメタデータの2項目に反映する", () => {
    const acr = session.AcrValue.from(configured);
    const rules = rulesWith(some(acr));
    expect(rules.idTokenClaimsOf(code, int(0)).acr).toEqual(some(acr));
    const metadata = rules.providerMetadata();
    expect(metadata.acrValuesSupported).toEqual(some(ValueSet.of(acr)));
    expect(metadata.claimsSupported.has(claim)).toBe(true);
  });

  it("設定に値が無ければ、ID Token の acr とメタデータの2項目を省く", () => {
    const rules = rulesWith(none());
    expect(rules.idTokenClaimsOf(code, int(0)).acr).toEqual(none());
    const metadata = rules.providerMetadata();
    expect(metadata.acrValuesSupported).toEqual(none());
    expect(metadata.claimsSupported.has(claim)).toBe(false);
  });

  it("スキームの無い値と 0 を受け付けない", () => {
    expect(session.AcrValue.parse(configured).kind).toBe("Ok");
    for (const bad of ["password", "0", ""]) expect(session.AcrValue.parse(bad).kind, bad).toBe("Err");
  });
});
