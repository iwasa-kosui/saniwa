import { describe, expect, it } from "vitest";
import { digestOf } from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { evaluateExpr, evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { evaluateRuleSet } from "../src/eval/findings.ts";

const tag = (name: string, payload?: Value): Value =>
  payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload };
const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });

const secret1 = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
const secret2 = "secret-of-client-2-abcdefghijklmnopqrstuvwx";
const digest1 = digestOf(secret1);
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
      source: tag("Preregistered"),
      redirectUri: uri,
      codeChallenge: tag("Some", run("s256Challenge", [verifier])),
      nonce: tag("None"),
      authTime: 0,
      scopes: { kind: "set", items: [tag("Openid")] },
      expiresAt: 2,
      state,
    });
  const exchange = (state: Value, client: string, credentials: Value) => {
    const r = run("exchangeCode", [code(state), record({ client, credentials, redirectUri: uri, verifier: tag("Some", verifier) }), 0, "t2", "k1"]);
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

  it("使用済みのコードを、発行先と異なるクライアントが認証に成功して提示しても、再提示とせず invalid_grant にする", () => {
    expect(exchange(tag("Used", "t1"), "c2", post(secret2))).toBe(key(tag("InvalidGrant")));
    expect(exchange(tag("Used", "t1"), "c4", absent)).toBe(key(tag("InvalidGrant")));
    expect(exchange(tag("Used", "t1"), "c3", absent)).toBe(key(tag("InvalidGrant")));
  });

  it("使用済みのコードを、発行先と異なるクライアントが認証に失敗して提示したら、invalid_client にする", () => {
    expect(exchange(tag("Used", "t1"), "c2", post(secret1))).toBe(key(tag("InvalidClient")));
    expect(exchange(tag("Used", "t1"), "cx", absent)).toBe(key(tag("InvalidClient")));
  });
});

describe("登録時の規則: ネイティブクライアントの認証情報", () => {
  const violations = (type: Value, authentication: Value) => {
    const redirectUris: Value = { kind: "set", items: ["https://client.example/callback"] };
    const r = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [record({ applicationType: type, redirectUris, authentication, scopes: { kind: "set", items: [tag("Openid")] } })]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value.violations;
  };

  it("ネイティブクライアントは認証情報を登録できない。web は登録できる", () => {
    for (const method of ["SecretBasic", "SecretPost"]) {
      expect(violations(tag("Some", tag("Native")), tag(method, digest1))).toEqual(["session/registration/native-public-client"]);
      expect(violations(tag("Some", tag("Web")), tag(method, digest1))).toEqual([]);
      expect(violations(tag("None"), tag(method, digest1))).toEqual([]);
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

describe("PKCE の設定", () => {
  const uri = "https://client.example/callback";
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const other = "A".repeat(43);
  const challenge = tag("Some", run("s256Challenge", [verifier]));
  const settings = (pkce: string) => record({ pkce: tag(pkce) });
  const required = (pkce: string, authentication: Value) => run("pkceRequired", [settings(pkce), authentication]);

  it("公開クライアントには常に必須で、機密クライアントには設定で選ぶ", () => {
    for (const pkce of ["PublicClients", "AllClients"]) expect(required(pkce, tag("NoAuthentication")), pkce).toBe(true);
    for (const method of ["SecretBasic", "SecretPost"]) {
      expect(required("AllClients", tag(method, digest1))).toBe(true);
      expect(required("PublicClients", tag(method, digest1))).toBe(false);
    }
  });

  const start = (client: string, redirectUri: string, codeChallenge: Value, pkce: string): string => {
    const params = record({ browser: "b1", client, redirectUri, prompt: "none", maxAge: tag("None"), idTokenHint: tag("None"), codeChallenge, nonce: tag("None"), clientState: tag("None"), challengeMethod: "S256", responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document: tag("None") });
    const ctx = record({
      accounts: { kind: "set", items: ["a1"] },
      session: { kind: "map", entries: [["a1", 0]] },
      consents: { kind: "set", items: [record({ account: "a1", client, source: tag("Preregistered"), scope: tag("Openid") })] },
    });
    const started = run("startRequest", [params, ctx, 0, "k1", "h1", settings(pkce)]);
    if (typeof started !== "object" || !("kind" in started) || started.kind !== "record") throw new Error("レコードではありません");
    const request = started.fields["request"];
    if (typeof request !== "object" || !("kind" in request) || request.kind !== "record") throw new Error("レコードではありません");
    return key(request.fields["state"] ?? false);
  };
  const issued = key(tag("Issued", "k1"));
  const invalidRequest = key(tag("Failed", tag("Redirected", tag("InvalidRequest"))));

  it("必須なのに code_challenge が無いリクエストは invalid_request になる", () => {
    const publicUri = "https://127.0.0.1:8443/callback";
    expect(start("c1", uri, tag("None"), "AllClients")).toBe(invalidRequest);
    expect(start("c1", uri, tag("None"), "PublicClients")).toBe(issued);
    expect(start("c4", publicUri, tag("None"), "PublicClients")).toBe(invalidRequest);
    expect(start("c4", publicUri, challenge, "PublicClients")).toBe(issued);
  });

  it("code_challenge と code_verifier は、両方あって一致するか、両方無いときだけ受け付ける", () => {
    const matches = (codeChallenge: Value, presented: Value) =>
      run("verifierMatches", [
        record({ account: "a1", client: "c1", source: tag("Preregistered"), redirectUri: uri, codeChallenge, nonce: tag("None"), authTime: 0, expiresAt: 2, state: tag("Issued") }),
        presented,
      ]);
    expect(matches(challenge, tag("Some", verifier))).toBe(true);
    expect(matches(challenge, tag("Some", other))).toBe(false);
    expect(matches(challenge, tag("None"))).toBe(false);
    expect(matches(tag("None"), tag("Some", verifier))).toBe(false);
    expect(matches(tag("None"), tag("None"))).toBe(true);
  });
});
