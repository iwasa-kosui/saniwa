import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { evaluateExpr, evaluateFn, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { evaluateRuleSet } from "../src/eval/findings.ts";
import type { Expr } from "../src/ir/ir.ts";
import { walkExpr } from "../src/ir/transform.ts";

const some = (payload: Value): Value => ({ kind: "variant", tag: "Some", payload });
const none: Value = { kind: "variant", tag: "None" };
const tag = (name: string): Value => ({ kind: "variant", tag: name });
const withPayload = (name: string, payload: Value): Value => ({ kind: "variant", tag: name, payload });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items });
const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries });
const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });

const evaluate = (name: string, args: readonly Value[]): Value => {
  const r = evaluateFn(sessionModule, referenceExterns, name, args);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.value;
};

const fieldOf = (v: Value, name: string): Value => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "record") throw new Error(`レコードではありません: ${JSON.stringify(v)}`);
  const found = v.fields[name];
  if (found === undefined) throw new Error(`フィールド ${name} がありません`);
  return found;
};

const payloadOf = (v: Value): Value => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant" || v.payload === undefined) throw new Error(`値を持つ構成子ではありません: ${JSON.stringify(v)}`);
  return v.payload;
};

const single = (method: string, check: string): Value => withPayload("Single", record({ method: tag(method), check: tag(check) }));
const absent = tag("Absent");
const multiple = tag("Multiple");
const ok = (payload: Value): Value => withPayload("Ok", payload);
const err = (name: string): Value => withPayload("Err", tag(name));
const authenticated = (client: string, method: string): Value =>
  withPayload("Authenticated", record({ client, method: tag(method) }));
const identified = (client: string): Value => withPayload("Identified", client);

describe("クライアント認証の判定", () => {
  const authenticate = (client: string, presentation: Value): Value => evaluate("authenticateClient", [client, presentation]);

  it("機密クライアントは、登録した方法で照合に成功したときだけ、認証済みになる", () => {
    expect(authenticate("c1", single("ClientSecretBasic", "Verified"))).toEqual(ok(authenticated("c1", "ClientSecretBasic")));
    expect(authenticate("c4", single("PrivateKeyJwt", "Verified"))).toEqual(ok(authenticated("c4", "PrivateKeyJwt")));
  });

  it("認証方法を省略した登録は client_secret_basic として扱う", () => {
    expect(authenticate("c1", single("ClientSecretBasic", "Verified"))).toEqual(ok(authenticated("c1", "ClientSecretBasic")));
    expect(authenticate("c1", single("ClientSecretPost", "Verified"))).toEqual(err("MethodMismatch"));
  });

  it("登録と異なる方法での認証を、照合に成功していても拒否する", () => {
    expect(authenticate("c1", single("ClientSecretPost", "Verified"))).toEqual(err("MethodMismatch"));
    expect(authenticate("c1", single("ClientSecretJwt", "Verified"))).toEqual(err("MethodMismatch"));
    expect(authenticate("c1", single("PrivateKeyJwt", "Verified"))).toEqual(err("MethodMismatch"));
    expect(authenticate("c4", single("ClientSecretBasic", "Verified"))).toEqual(err("MethodMismatch"));
  });

  it("照合に失敗した認証情報を拒否する", () => {
    expect(authenticate("c1", single("ClientSecretBasic", "Rejected"))).toEqual(err("CredentialRejected"));
    expect(authenticate("c4", single("PrivateKeyJwt", "Rejected"))).toEqual(err("CredentialRejected"));
  });

  it("複数の方法の同時使用を、照合に成功していても拒否する", () => {
    expect(authenticate("c1", multiple)).toEqual(err("MultipleMethods"));
    expect(authenticate("c2", multiple)).toEqual(err("MultipleMethods"));
  });

  it("機密クライアントの認証情報なしの要求を拒否する", () => {
    expect(authenticate("c1", absent)).toEqual(err("CredentialsMissing"));
    expect(authenticate("c4", absent)).toEqual(err("CredentialsMissing"));
  });

  it("公開クライアントは、client_id の提示だけで識別し、認証されたとは扱わない", () => {
    expect(authenticate("c2", absent)).toEqual(ok(identified("c2")));
    expect(authenticate("c3", absent)).toEqual(ok(identified("c3")));
  });

  it("公開クライアントが認証情報を提示したら、照合に成功していても拒否し、認証済みとは扱わない", () => {
    expect(authenticate("c2", single("ClientSecretBasic", "Verified"))).toEqual(err("MethodMismatch"));
    expect(authenticate("c3", single("PrivateKeyJwt", "Verified"))).toEqual(err("MethodMismatch"));
  });

  it("登録されていないクライアントを拒否する", () => {
    expect(authenticate("cx", absent)).toEqual(err("UnknownClient"));
    expect(authenticate("cx", single("ClientSecretBasic", "Verified"))).toEqual(err("UnknownClient"));
    expect(authenticate("cx", multiple)).toEqual(err("UnknownClient"));
  });
});

describe("認証済みのクライアントを表す型", () => {
  const recordsOf = (e: Expr, type: string): number => {
    let count = 0;
    walkExpr(e, (x) => {
      if (x.kind === "record" && x.type === type) count += 1;
    });
    return count;
  };
  const variantsOf = (e: Expr, type: string): number => {
    let count = 0;
    walkExpr(e, (x) => {
      if (x.kind === "variant" && x.type === type) count += 1;
    });
    return count;
  };

  it("認証済みのクライアントの値と、クライアントの識別の値を作るのは、authenticateClient だけである", () => {
    const makers = (count: (e: Expr) => number): readonly string[] =>
      [
        ...sessionModule.fns.filter((f) => count(f.body) > 0).map((f) => `関数 ${f.name}`),
        ...sessionModule.consts.filter((c) => count(c.value) > 0).map((c) => `定数 ${c.name}`),
        ...sessionModule.actions
          .filter((a) => a.binds.some((b) => count(b.kind === "pick" ? b.from : b.value) > 0))
          .map((a) => `アクション ${a.name}`),
        ...sessionModule.invariants.filter((i) => count(i.formula) > 0).map((i) => `不変条件 ${i.name}`),
        ...sessionModule.reaches.filter((r) => count(r.formula) > 0).map((r) => `到達確認 ${r.name}`),
      ];
    expect(makers((e) => recordsOf(e, "AuthenticatedClient"))).toEqual(["関数 authenticateClient"]);
    expect(makers((e) => variantsOf(e, "ClientIdentity"))).toEqual(["関数 authenticateClient"]);
  });

  it("コードの交換の判定は、client_id の文字列ではなく、クライアントの識別を受け取る", () => {
    for (const name of ["clientMatches", "exchangeCode"]) {
      const f = sessionModule.fns.find((x) => x.name === name);
      const identity = f?.params.find((p) => p.name === "identity");
      expect(identity?.ty, name).toEqual({ kind: "named", name: "ClientIdentity" });
      expect(f?.params.some((p) => p.ty.kind === "named" && p.name === "client" && p.ty.name === "ClientId"), name).toBe(false);
    }
  });

  it("認証の判定の結果は、失敗か、クライアントの識別である", () => {
    const f = sessionModule.fns.find((x) => x.name === "authenticateClient");
    expect(f?.returns).toEqual({
      kind: "result",
      ok: { kind: "named", name: "ClientIdentity" },
      err: { kind: "named", name: "ClientAuthError" },
    });
  });
});

describe("コードの交換の判定", () => {
  const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const callback = "https://client.example/callback";
  const pkce = some(record({ challenge, method: tag("S256") }));
  const codeOf = (fields: { readonly client?: string; readonly pkce?: Value; readonly state?: Value; readonly expiresAt?: number } = {}): Value =>
    record({
      account: "a1",
      client: fields.client ?? "c1",
      redirectUri: callback,
      pkce: fields.pkce ?? pkce,
      authTime: 0,
      expiresAt: fields.expiresAt ?? 2,
      state: fields.state ?? tag("Issued"),
    });
  const used = withPayload("Used", "t1");
  const inputOf = (fields: { readonly verifier?: Value; readonly redirectUri?: string } = {}): Value =>
    record({ redirectUri: fields.redirectUri ?? callback, verifier: fields.verifier ?? some(verifier) });
  const exchange = (code: Value, input: Value, identity: Value, now = 1): Value => evaluate("exchangeCode", [code, input, identity, now, "t2", "k1"]);
  const c1 = authenticated("c1", "ClientSecretBasic");
  const c4 = authenticated("c4", "PrivateKeyJwt");

  const granted = (result: Value): Value => {
    if (typeof result !== "object" || !("kind" in result) || result.kind !== "variant" || result.tag !== "Ok" || result.payload === undefined) {
      throw new Error(`成功ではありません: ${JSON.stringify(result)}`);
    }
    return result.payload;
  };

  it("認証済みのクライアントが、束縛した値をすべて提示すると成功し、コードを使用済みにしてトークンを発行する", () => {
    const g = granted(exchange(codeOf(), inputOf(), c1));
    expect(fieldOf(fieldOf(g, "code"), "state")).toEqual(withPayload("Used", "t2"));
    expect(fieldOf(fieldOf(g, "token"), "client")).toBe("c1");
    expect(fieldOf(fieldOf(g, "token"), "state")).toEqual(tag("Active"));
  });

  it("公開クライアントは、client_id と code_verifier を提示すると成功する", () => {
    granted(exchange(codeOf({ client: "c2" }), inputOf(), identified("c2")));
  });

  it("code_challenge を持つコードの交換で code_verifier が無ければ、invalid_grant を返す", () => {
    expect(exchange(codeOf(), inputOf({ verifier: none }), c1)).toEqual(err("InvalidGrant"));
  });

  it("code_verifier が保持した code_challenge と一致しなければ、invalid_grant を返す", () => {
    expect(exchange(codeOf(), inputOf({ verifier: some("A".repeat(43)) }), c1)).toEqual(err("InvalidGrant"));
  });

  it("code_challenge を持たないコードの交換に code_verifier が含まれていれば、invalid_grant を返す", () => {
    expect(exchange(codeOf({ pkce: none }), inputOf(), c1)).toEqual(err("InvalidGrant"));
  });

  it("code_challenge を持たないコードは、code_verifier なしで交換できる", () => {
    granted(exchange(codeOf({ pkce: none }), inputOf({ verifier: none }), c1));
  });

  it("redirect_uri、有効期限、client_id が合わなければ、invalid_grant を返す", () => {
    expect(exchange(codeOf(), inputOf({ redirectUri: "https://client.example/callback/" }), c1)).toEqual(err("InvalidGrant"));
    expect(exchange(codeOf(), inputOf(), c1, 2)).toEqual(err("InvalidGrant"));
    expect(exchange(codeOf({ client: "c2" }), inputOf(), c1)).toEqual(err("InvalidGrant"));
    expect(exchange(codeOf({ client: "c1" }), inputOf(), identified("c2"))).toEqual(err("InvalidGrant"));
  });

  it("認証に成功した別のクライアントが、他のクライアントの未使用のコードを提示したら、invalid_grant で拒否する。コードは変えない", () => {
    const code = codeOf();
    expect(exchange(code, inputOf(), c4)).toEqual(err("InvalidGrant"));
    expect(fieldOf(code, "state")).toEqual(tag("Issued"));
  });

  it("認証に成功した別のクライアントが、他のクライアントの使用済みのコードを提示したら、再提示として拒否する", () => {
    expect(exchange(codeOf({ state: used }), inputOf(), c4)).toEqual(err("CodeReplayed"));
  });

  it("使用済みのコードの再提示は、他の値が合っていても拒否する", () => {
    expect(exchange(codeOf({ state: used }), inputOf(), c1)).toEqual(err("CodeReplayed"));
    expect(exchange(codeOf({ client: "c2", state: used }), inputOf(), identified("c2"))).toEqual(err("CodeReplayed"));
  });
});

type Bindings = Readonly<Record<string, Value>>;

const invariantHolds = (name: string, world: Bindings): boolean => {
  const found = sessionModule.invariants.find((i) => i.name === name);
  if (found === undefined) throw new Error(`不変条件 ${name} がありません`);
  const bindings = new Map<string, Value>([
    ["codes", map()],
    ["tokens", map()],
    ["grants", set()],
    ["requests", map()],
    ["replayed", set()],
    ...Object.entries(world),
  ]);
  const r = evaluateExpr(sessionModule, referenceExterns, found.formula, bindings);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.value === true;
};

const verifierRfc = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const challengeRfc = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

describe("不変条件: 機密クライアントの認証とトークン", () => {
  const token = (client: string): Value => record({ code: "k1", account: "a1", client, state: tag("Active") });
  const grant = (client: string, presentation: Value): Value =>
    record({ code: "k1", token: "t1", client, redirectUri: "https://client.example/callback", verifier: some(verifierRfc), presentation, at: 0 });
  const world = (client: string, presentation: Value): Bindings => ({
    tokens: map(["t1", token(client)]),
    grants: set(grant(client, presentation)),
  });

  it("機密クライアントのトークンは、登録した方法で照合に成功した認証に基づくときだけ成立する", () => {
    expect(invariantHolds("confidentialAuthenticated", world("c1", single("ClientSecretBasic", "Verified")))).toBe(true);
    expect(invariantHolds("confidentialAuthenticated", world("c4", single("PrivateKeyJwt", "Verified")))).toBe(true);
  });

  it("認証情報なし、登録と異なる方法、照合の失敗、複数の方法に基づくトークンは違反する", () => {
    expect(invariantHolds("confidentialAuthenticated", world("c1", absent))).toBe(false);
    expect(invariantHolds("confidentialAuthenticated", world("c1", single("ClientSecretPost", "Verified")))).toBe(false);
    expect(invariantHolds("confidentialAuthenticated", world("c1", single("ClientSecretBasic", "Rejected")))).toBe(false);
    expect(invariantHolds("confidentialAuthenticated", world("c1", multiple))).toBe(false);
    expect(invariantHolds("confidentialAuthenticated", world("c4", single("ClientSecretBasic", "Verified")))).toBe(false);
  });

  it("公開クライアントのトークンは、認証情報の提示に基づかないときだけ成立する", () => {
    expect(invariantHolds("confidentialAuthenticated", world("c2", absent))).toBe(true);
    expect(invariantHolds("confidentialAuthenticated", world("c2", single("ClientSecretBasic", "Verified")))).toBe(false);
  });

  it("トークンに対応する交換の履歴が無ければ違反する", () => {
    expect(invariantHolds("confidentialAuthenticated", { tokens: map(["t1", token("c1")]) })).toBe(false);
  });
});

describe("不変条件: 認証の失敗でコードとトークンの状態が変わらない", () => {
  const code = (state: Value): Value =>
    record({ account: "a1", client: "c1", redirectUri: "https://client.example/callback", pkce: none, authTime: 0, expiresAt: 2, state });
  const token = (state: Value): Value => record({ code: "k1", account: "a1", client: "c1", state });
  const grant = record({
    code: "k1",
    token: "t1",
    client: "c1",
    redirectUri: "https://client.example/callback",
    verifier: none,
    presentation: single("ClientSecretBasic", "Verified"),
    at: 0,
  });

  it("使用済みのコードに、対応する交換の成功が無ければ違反する", () => {
    expect(invariantHolds("authFailureKeepsState", { codes: map(["k1", code(withPayload("Used", "t1"))]) })).toBe(false);
    expect(invariantHolds("authFailureKeepsState", { codes: map(["k1", code(withPayload("Used", "t1"))]), grants: set(grant) })).toBe(true);
    expect(invariantHolds("authFailureKeepsState", { codes: map(["k1", code(tag("Issued"))]) })).toBe(true);
  });

  it("失効したトークンに、クライアント認証を通過した再提示が無ければ違反する", () => {
    const revoked = map(["t1", token(tag("Revoked"))]);
    expect(invariantHolds("authFailureKeepsState", { tokens: revoked })).toBe(false);
    expect(invariantHolds("authFailureKeepsState", { tokens: revoked, replayed: set("k1") })).toBe(true);
    expect(invariantHolds("authFailureKeepsState", { tokens: map(["t1", token(tag("Active"))]) })).toBe(true);
  });
});

describe("不変条件: PKCE", () => {
  const codeWith = (client: string, pkce: Value): Value =>
    record({ account: "a1", client, redirectUri: "https://client.example/callback", pkce, authTime: 0, expiresAt: 2, state: withPayload("Used", "t1") });
  const withChallenge = some(record({ challenge: challengeRfc, method: tag("S256") }));
  const grantWith = (client: string, verifier: Value): Value =>
    record({
      code: "k1",
      token: "t1",
      client,
      redirectUri: "https://client.example/callback",
      verifier,
      presentation: client === "c2" ? absent : single("ClientSecretBasic", "Verified"),
      at: 0,
    });
  const token = (client: string): Value => record({ code: "k1", account: "a1", client, state: tag("Active") });
  const world = (client: string, pkce: Value, verifier: Value): Bindings => ({
    codes: map(["k1", codeWith(client, pkce)]),
    tokens: map(["t1", token(client)]),
    grants: set(grantWith(client, verifier)),
  });

  it("公開クライアントのトークンは、コードが code_challenge を持ち、一致する code_verifier を提示したときだけ成立する", () => {
    expect(invariantHolds("publicClientPkceVerified", world("c2", withChallenge, some(verifierRfc)))).toBe(true);
    expect(invariantHolds("publicClientPkceVerified", world("c2", none, none))).toBe(false);
    expect(invariantHolds("publicClientPkceVerified", world("c2", withChallenge, none))).toBe(false);
    expect(invariantHolds("publicClientPkceVerified", world("c2", withChallenge, some("A".repeat(43))))).toBe(false);
    expect(invariantHolds("publicClientPkceVerified", world("c1", none, none))).toBe(true);
  });

  it("code_challenge を持たないコードの交換に code_verifier が提示されていれば違反する", () => {
    expect(invariantHolds("pkceDowngradeRejected", world("c1", none, none))).toBe(true);
    expect(invariantHolds("pkceDowngradeRejected", world("c1", none, some(verifierRfc)))).toBe(false);
    expect(invariantHolds("pkceDowngradeRejected", world("c1", withChallenge, some(verifierRfc)))).toBe(true);
  });

  const requestWith = (client: string, challenge: Value, method: Value, state: Value): Value =>
    record({
      browser: "b1",
      client,
      redirectUri: "https://client.example/callback",
      prompts: set(),
      maxAge: none,
      idTokenHint: none,
      codeChallenge: challenge,
      codeChallengeMethod: method,
      pkce: none,
      state,
    });
  const pending = withPayload("Pending", record({ selected: none, done: set(), authenticated: none }));
  const failed = withPayload("Failed", withPayload("Redirected", tag("InvalidRequest")));
  const requests = (r: Value): Bindings => ({ requests: map(["q1", r]) });

  it("受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 を送っているときだけ成立する", () => {
    expect(invariantHolds("pkceMethodS256Only", requests(requestWith("c1", some(challengeRfc), some("S256"), pending)))).toBe(true);
    expect(invariantHolds("pkceMethodS256Only", requests(requestWith("c1", none, none, pending)))).toBe(true);
    expect(invariantHolds("pkceMethodS256Only", requests(requestWith("c1", some(challengeRfc), some("plain"), pending)))).toBe(false);
    expect(invariantHolds("pkceMethodS256Only", requests(requestWith("c1", some(challengeRfc), none, pending)))).toBe(false);
    expect(invariantHolds("pkceMethodS256Only", requests(requestWith("c1", none, some("S256"), pending)))).toBe(false);
    expect(invariantHolds("pkceMethodS256Only", requests(requestWith("c1", some(challengeRfc), some("plain"), failed)))).toBe(true);
  });

  it("受け付けたリクエストは、公開クライアントと、方針が必須の機密クライアントで、code_challenge を送っているときだけ成立する", () => {
    expect(invariantHolds("pkceRequiredEnforced", requests(requestWith("c2", none, none, pending)))).toBe(false);
    expect(invariantHolds("pkceRequiredEnforced", requests(requestWith("c1", none, none, pending)))).toBe(false);
    expect(invariantHolds("pkceRequiredEnforced", requests(requestWith("c1", some(challengeRfc), some("S256"), pending)))).toBe(true);
    expect(invariantHolds("pkceRequiredEnforced", requests(requestWith("c2", none, none, failed)))).toBe(true);
  });

  it("交換に成功したコードは、公開クライアントのとき、方針が必須の機密クライアントのとき、code_challenge を持つ", () => {
    expect(invariantHolds("pkceRequiredEnforced", world("c1", none, none))).toBe(false);
    expect(invariantHolds("pkceRequiredEnforced", world("c2", none, none))).toBe(false);
    expect(invariantHolds("pkceRequiredEnforced", world("c1", withChallenge, some(verifierRfc)))).toBe(true);
    expect(invariantHolds("pkceRequiredEnforced", world("c2", withChallenge, some(verifierRfc)))).toBe(true);
  });
});

describe("認可リクエストの PKCE の判定", () => {
  const validate = (clientType: string, challenge: Value, method: Value, confidentialRequired: boolean): Value =>
    evaluate("validatePkce", [tag(clientType), challenge, method, confidentialRequired]);
  const accepted = ok(some(record({ challenge: challengeRfc, method: tag("S256") })));
  const unused = ok(none);

  it("S256 を送ったリクエストを受け付け、code_challenge と S256 を保持する", () => {
    for (const clientType of ["Public", "Confidential"]) {
      for (const required of [true, false]) {
        expect(validate(clientType, some(challengeRfc), some("S256"), required)).toEqual(accepted);
      }
    }
  });

  it("plain と未知の方法を拒否する", () => {
    expect(validate("Public", some(challengeRfc), some("plain"), true)).toEqual(err("UnsupportedMethod"));
    expect(validate("Confidential", some(challengeRfc), some("plain"), false)).toEqual(err("UnsupportedMethod"));
    expect(validate("Public", some(challengeRfc), some("S512"), true)).toEqual(err("UnsupportedMethod"));
  });

  it("code_challenge_method の省略を、既定の plain として拒否する", () => {
    expect(validate("Public", some(challengeRfc), none, true)).toEqual(err("UnsupportedMethod"));
    expect(validate("Confidential", some(challengeRfc), none, false)).toEqual(err("UnsupportedMethod"));
  });

  it("code_challenge が無い code_challenge_method を拒否する", () => {
    expect(validate("Public", none, some("S256"), true)).toEqual(err("MethodWithoutChallenge"));
    expect(validate("Confidential", none, some("plain"), false)).toEqual(err("MethodWithoutChallenge"));
  });

  it("公開クライアントには、方針にかかわらず PKCE を必須とする", () => {
    expect(validate("Public", none, none, true)).toEqual(err("ChallengeRequired"));
    expect(validate("Public", none, none, false)).toEqual(err("ChallengeRequired"));
  });

  it("機密クライアントには、方針が必須のときだけ PKCE を必須とし、必須でなければ PKCE なしで受け付ける", () => {
    expect(validate("Confidential", none, none, true)).toEqual(err("ChallengeRequired"));
    expect(validate("Confidential", none, none, false)).toEqual(unused);
  });

  const startParams = (client: string, challenge: Value, method: Value): Value =>
    record({
      browser: "b1",
      client,
      redirectUri: client === "c1" ? "https://client.example/callback" : "https://client.example/callback/",
      prompt: "",
      maxAge: none,
      idTokenHint: none,
      codeChallenge: challenge,
      codeChallengeMethod: method,
    });
  const context = record({ accounts: set("a1"), session: map(["a1", 0]), consents: set(record({ account: "a1", client: "c1" }), record({ account: "a1", client: "c2" })) });
  const start = (params: Value, confidentialRequired: boolean): Value => evaluate("startRequest", [params, context, 0, "k1", confidentialRequired]);
  const stateOf = (started: Value): Value => fieldOf(fieldOf(started, "request"), "state");
  const rejected = withPayload("Failed", withPayload("Redirected", tag("InvalidRequest")));

  it("不正な PKCE のパラメーターのリクエストは、invalid_request の失敗になり、コードを発行しない", () => {
    const bad = start(startParams("c2", some(challengeRfc), some("plain")), true);
    expect(stateOf(bad)).toEqual(rejected);
    expect(fieldOf(bad, "code")).toEqual(none);
    expect(stateOf(start(startParams("c2", none, none), true))).toEqual(rejected);
    expect(stateOf(start(startParams("c1", none, none), true))).toEqual(rejected);
  });

  it("受け付けたリクエストは、code_challenge と code_challenge_method を保持し、発行したコードに S256 の code_challenge を紐づける", () => {
    const started = start(startParams("c1", some(challengeRfc), some("S256")), true);
    const request = fieldOf(started, "request");
    expect(fieldOf(request, "codeChallenge")).toEqual(some(challengeRfc));
    expect(fieldOf(request, "codeChallengeMethod")).toEqual(some("S256"));
    expect(fieldOf(request, "pkce")).toEqual(some(record({ challenge: challengeRfc, method: tag("S256") })));
    const code = payloadOf(fieldOf(started, "code"));
    expect(fieldOf(code, "pkce")).toEqual(some(record({ challenge: challengeRfc, method: tag("S256") })));
  });

  it("方針が必須でないとき、PKCE なしの機密クライアントのリクエストを受け付け、code_challenge の無いコードを発行する", () => {
    const started = start(startParams("c1", none, none), false);
    const code = payloadOf(fieldOf(started, "code"));
    expect(fieldOf(code, "pkce")).toEqual(none);
  });
});

describe("登録時の規則: client type と application_type と認証方法の組み合わせ", () => {
  type Row = {
    readonly application: "Web" | "Native" | undefined;
    readonly clientType: "Confidential" | "Public";
    readonly method: string | undefined;
    readonly violations: readonly string[];
    readonly warnings: readonly string[];
  };
  const rows: readonly Row[] = [
    { application: "Web", clientType: "Public", method: "None", violations: [], warnings: [] },
    { application: "Web", clientType: "Public", method: "ClientSecretBasic", violations: ["public-client-no-authentication"], warnings: [] },
    { application: "Web", clientType: "Public", method: undefined, violations: ["public-client-no-authentication"], warnings: [] },
    { application: "Web", clientType: "Public", method: "PrivateKeyJwt", violations: ["public-client-no-authentication"], warnings: [] },
    { application: "Web", clientType: "Confidential", method: undefined, violations: [], warnings: ["symmetric-secret-warned"] },
    { application: "Web", clientType: "Confidential", method: "ClientSecretBasic", violations: [], warnings: ["symmetric-secret-warned"] },
    { application: "Web", clientType: "Confidential", method: "ClientSecretPost", violations: [], warnings: ["client-secret-post-warned", "symmetric-secret-warned"] },
    { application: "Web", clientType: "Confidential", method: "ClientSecretJwt", violations: [], warnings: ["symmetric-secret-warned"] },
    { application: "Web", clientType: "Confidential", method: "PrivateKeyJwt", violations: [], warnings: [] },
    { application: "Web", clientType: "Confidential", method: "None", violations: ["confidential-client-authenticates"], warnings: [] },
    { application: undefined, clientType: "Confidential", method: "PrivateKeyJwt", violations: [], warnings: [] },
    { application: "Native", clientType: "Public", method: "None", violations: [], warnings: [] },
    { application: "Native", clientType: "Public", method: "ClientSecretPost", violations: ["public-client-no-authentication"], warnings: ["client-secret-post-warned"] },
    { application: "Native", clientType: "Confidential", method: "PrivateKeyJwt", violations: ["native-client-is-public"], warnings: [] },
    { application: "Native", clientType: "Confidential", method: undefined, violations: ["native-client-is-public"], warnings: ["symmetric-secret-warned"] },
    { application: "Native", clientType: "Confidential", method: "None", violations: ["confidential-client-authenticates", "native-client-is-public"], warnings: [] },
  ];

  const findings = (row: Row) => {
    const value = record({
      applicationType: row.application === undefined ? none : some(tag(row.application)),
      clientType: tag(row.clientType),
      tokenEndpointAuthMethod: row.method === undefined ? none : some(tag(row.method)),
      redirectUris: set(row.application === "Native" ? "com.example.app:/callback" : "https://client.example/callback"),
    });
    const r = evaluateRuleSet(sessionModule, referenceExterns, "registrationFindings", [value]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value;
  };
  const slugs = (ids: readonly string[]): readonly string[] => ids.map((i) => i.replace("session/registration/", "")).sort();

  for (const row of rows) {
    const label = `${row.application ?? "省略"} / ${row.clientType} / ${row.method ?? "省略"}`;
    it(`${label}: 違反 ${row.violations.join("、") || "なし"}、警告 ${row.warnings.join("、") || "なし"}`, () => {
      const f = findings(row);
      expect(slugs(f.violations)).toEqual([...row.violations].sort());
      expect(slugs(f.warnings)).toEqual([...row.warnings].sort());
      expect(f.unevaluated).toEqual([]);
    });
  }

  it("client type は、application_type とは別のフィールドとして登録内容に持ち、既定値を持たない", () => {
    const registration = sessionModule.types.find((t) => t.name === "ClientRegistration");
    expect(registration?.kind === "record" && registration.fields.map((f) => [f.name, f.ty])).toEqual([
      ["applicationType", { kind: "option", inner: { kind: "named", name: "ApplicationType" } }],
      ["clientType", { kind: "named", name: "ClientType" }],
      ["tokenEndpointAuthMethod", { kind: "option", inner: { kind: "named", name: "ClientAuthMethod" } }],
      ["redirectUris", { kind: "set", elem: { kind: "named", name: "RedirectUri" } }],
    ]);
  });

  it("認証方法の省略時の既定値は client_secret_basic である", () => {
    expect(evaluate("effectiveAuthMethod", [none])).toEqual(tag("ClientSecretBasic"));
    expect(evaluate("effectiveAuthMethod", [some(tag("None"))])).toEqual(tag("None"));
    expect(evaluate("effectiveAuthMethod", [some(tag("ClientSecretPost"))])).toEqual(tag("ClientSecretPost"));
  });
});
