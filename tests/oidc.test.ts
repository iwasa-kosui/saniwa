import { describe, expect, it } from "vitest";
import { responseTypeRepresentatives, scopeTable, serverUriRepresentatives } from "../models/session/abstractions.ts";
import { sessionModule } from "../models/session/index.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";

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
    for (const [, scope, openid] of scopeTable) {
      expect(run("includesOpenid", scope), scope).toBe(openid);
      expect(abstracted("includesOpenid", scope), scope).toBe(openid);
    }
    expect(responseTypeRepresentatives.map(([, v]) => v)).toContain("code");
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

  it("ID Token の有効期間は1秒以上とする", () => {
    expect(run("idTokenLifetimeAllowed", 0)).toBe(false);
    expect(run("idTokenLifetimeAllowed", 1)).toBe(true);
  });
});

describe("認可リクエストのパラメーターの検証", () => {
  const params = (changed: Readonly<Record<string, Value>>): Value =>
    record({
      browser: "b1", client: "c1", redirectUri: "https://client.example/callback", prompt: "", maxAge: none, idTokenHint: none,
      codeChallenge: some("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), challengeMethod: "S256", nonce: none,
      responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, ...changed,
    });
  const errorOf = (changed: Readonly<Record<string, Value>>): string => key(run("parameterError", params(changed)));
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
