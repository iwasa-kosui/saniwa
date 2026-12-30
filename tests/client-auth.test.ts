import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { evaluateExpr, evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { evaluateRuleSet } from "../src/eval/findings.ts";

const tag = (name: string, payload?: Value): Value =>
  payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload };
const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });

const secret1 = "secret-of-client-1";
const secret2 = "secret-of-client-2";
const basic = (secret: string) => tag("BasicCredentials", secret);
const post = (secret: string) => tag("PostCredentials", secret);
const absent = tag("NoCredentials");

const run = (fn: string, args: readonly Value[]): Value => {
  const r = evaluateFn(sessionModule, referenceExterns, fn, args);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

const authenticated = (client: string, credentials: Value) => run("clientAuthenticated", [client, credentials]);

describe("クライアント認証", () => {
  it.each([
    ["c1", basic(secret1)],
    ["c2", post(secret2)],
    ["c3", absent],
    ["c4", absent],
  ])("%s は、登録した方法と値だけを受け付ける", (client, accepted) => {
    const all = [absent, basic(secret1), basic(secret2), post(secret1), post(secret2)];
    for (const credentials of all) {
      expect(authenticated(client, credentials), key(credentials)).toBe(key(credentials) === key(accepted));
    }
  });

  it("client_secret の前方一致と大文字小文字の違いを受け付けない", () => {
    for (const wrong of [secret1.slice(0, -1), `${secret1}x`, secret1.toUpperCase()]) expect(authenticated("c1", basic(wrong)), wrong).toBe(false);
  });

  it("未登録のクライアントは、認証情報があっても拒否する", () => {
    for (const credentials of [absent, basic(secret1), post(secret2)]) expect(authenticated("cx", credentials)).toBe(false);
  });
});

describe("コードの交換とクライアント認証の順序", () => {
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const uri = "https://client.example/callback";
  const code = (state: Value) =>
    record({
      account: "a1",
      client: "c1",
      redirectUri: uri,
      codeChallenge: run("s256Challenge", [verifier]),
      authTime: 0,
      expiresAt: 2,
      state,
    });
  const exchange = (state: Value, client: string, credentials: Value) => {
    const r = run("exchangeCode", [code(state), record({ client, credentials, redirectUri: uri, verifier }), 0, "t2", "k1"]);
    if (typeof r !== "object" || !("tag" in r)) throw new Error("Result ではありません");
    return r.tag === "Ok" ? "Ok" : key(r.payload ?? false);
  };

  it("認証に成功すれば交換でき、失敗すれば invalid_client になる", () => {
    expect(exchange(tag("Issued"), "c1", basic(secret1))).toBe("Ok");
    expect(exchange(tag("Issued"), "c1", absent)).toBe(key(tag("InvalidClient")));
    expect(exchange(tag("Issued"), "c1", post(secret1))).toBe(key(tag("InvalidClient")));
  });

  it("別のクライアントとして認証に成功しても、コードの発行先でなければ invalid_grant になる", () => {
    expect(exchange(tag("Issued"), "c2", post(secret2))).toBe(key(tag("InvalidGrant")));
  });

  it("使用済みのコードは、認証に成功したときだけ再提示として扱う", () => {
    expect(exchange(tag("Used", "t1"), "c1", basic(secret1))).toBe(key(tag("CodeReplayed")));
    expect(exchange(tag("Used", "t1"), "c1", basic(secret2))).toBe(key(tag("InvalidClient")));
  });
});

describe("登録時の規則: ネイティブクライアントの認証情報", () => {
  const violations = (type: Value, authentication: Value) => {
    const redirectUris: Value = { kind: "set", items: ["https://client.example/callback"] };
    const r = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [record({ applicationType: type, redirectUris, authentication })]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value.violations;
  };

  it("ネイティブクライアントは認証情報を登録できない。web は登録できる", () => {
    for (const method of ["SecretBasic", "SecretPost"]) {
      expect(violations(tag("Some", tag("Native")), tag(method, secret1))).toEqual(["session/registration/native-public-client"]);
      expect(violations(tag("Some", tag("Web")), tag(method, secret1))).toEqual([]);
      expect(violations(tag("None"), tag(method, secret1))).toEqual([]);
    }
    expect(violations(tag("Some", tag("Native")), tag("NoAuthentication"))).toEqual([]);
  });

  it("モデルに登録したクライアントは、すべて登録時の規則に適合する", () => {
    const clients = sessionModule.consts.find((c) => c.name === "registeredClients");
    if (clients === undefined) throw new Error("registeredClients がありません");
    const r = evaluateExpr(sessionModule, referenceExterns, clients.value, new Map());
    if (!r.ok || typeof r.value !== "object" || !("kind" in r.value) || r.value.kind !== "map") throw new Error("Map ではありません");
    for (const [id, registration] of r.value.entries) {
      const f = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [registration]);
      expect(f.ok && f.value.violations, String(id)).toEqual([]);
    }
  });
});
