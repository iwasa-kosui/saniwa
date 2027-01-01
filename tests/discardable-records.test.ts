import { describe, expect, it } from "vitest";
import * as runtime from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import { digestOf } from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";
import { rewriteFnBody } from "../src/mutate/mutate.ts";
import { fullAttributes } from "./support/user-info-cases.ts";

const lowered = lowerActions(sessionModule, implementationOptions);
if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
const model = lowered.value.module;
const withTokenLifetime = (seconds: number): Module => ({
  ...model,
  consts: model.consts.map((c) => (c.name === "accessTokenLifetime" ? { ...c, value: { kind: "int", value: seconds } } : c)),
});

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);
const set = (...items: readonly Value[]): Value => ({ kind: "set", items: [...items] });
const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries: entries.map(([k, v]) => [k, v]) });

const evaluateIn = (m: Module, fn: string, ...args: readonly Value[]): Value => {
  const r = evaluateFn(m, referenceExterns, fn, args);
  if (!r.ok) throw new Error(`${fn}: ${r.error.message}`);
  return r.value;
};
const evaluate = (fn: string, ...args: readonly Value[]): Value => evaluateIn(model, fn, ...args);

const uri = "https://client.example/callback";
const pending = tag("Pending", record({ selected: none, done: set(), authenticated: none }));
const requestIn = (state: Value): Value =>
  record({
    binding: "h1", client: "c1", source: tag("Preregistered"), redirectUri: uri, scopes: set(tag("Openid")), prompts: set(), maxAge: none, idTokenHint: none, codeChallenge: none, nonce: none, clientState: none,
    expiresAt: 100, state,
  });
const codeIn = (state: Value): Value =>
  record({ account: "a1", client: "c1", source: tag("Preregistered"), redirectUri: uri, codeChallenge: some("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), nonce: none, scopes: set(tag("Openid")), authTime: 0, expiresAt: 100, state });
const tokenIn = (state: Value, expiresAt: number): Value =>
  record({
    code: "k1", account: "a1", client: "c1", scopes: set(tag("Openid")), expiresAt, state,
    idToken: record({ issuer: "https://op.example", subject: "a1", audience: "c1", expiresAt: 200, issuedAt: 0, authTime: 0, nonce: none, acr: none }),
  });
const active = tag("Active");
const revoked = tag("Revoked");

const authorizationCode = "code-1".padEnd(43, "x");
const accessToken = "token-1".padEnd(43, "x");
const codeId = digestOf(authorizationCode);
const tokenId = digestOf(accessToken);
const exchange = (token = accessToken): Value =>
  record({
    codeId, client: "c1", credentials: tag("BasicCredentials", "secret-of-client-1-abcdefghijklmnopqrstuvwx"), uri,
    verifier: some("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), accessToken: token,
  });
const stateWith = (codes: Value, tokens: Value, clock: number): Value =>
  record({
    accounts: set("a1"), sessions: map(), consents: set(), requests: map(), codes, tokens, clock, settings: record({ pkce: tag("AllClients") }),
  });
const fieldOf = (v: Value, name: string): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields[name] : undefined;
  if (found === undefined) throw new Error(`フィールド ${name} がありません: ${key(v)}`);
  return found;
};
const entryOf = (v: Value, k: string): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "map" ? v.entries.find(([x]) => x === k) : undefined;
  if (found === undefined) throw new Error(`キー ${k} がありません`);
  return found[1];
};
const outcomeOf = (v: Value): { readonly tag: string; readonly payload: Value } => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant") throw new Error(key(v));
  return { tag: v.tag, payload: v.payload ?? record({}) };
};

describe("消してよい認可リクエスト", () => {
  it.each([
    ["操作待ち", pending],
    ["発行済み", tag("Issued", "k1")],
    ["失敗", tag("Failed", tag("NotRedirected", tag("UnknownClient")))],
  ])("%s のリクエストは、期限の前は消さず、期限から消してよい", (_label, state) => {
    expect([0, 99, 100, 101].map((now) => evaluate("requestDiscardable", requestIn(state), now))).toEqual([false, false, true, true]);
  });
});

describe("消してよいアクセストークン", () => {
  it.each([["有効", active], ["失効済み", revoked]])("%s のトークンは、期限の前は消さず、期限から消してよい", (_label, state) => {
    expect([0, 99, 100, 101].map((now) => evaluate("tokenDiscardable", tokenIn(state, 100), now))).toEqual([false, false, true, true]);
  });

  it("消してよい時刻には、UserInfo の結果は記録が無い場合と同じであり、その直前は異なる", () => {
    const shown = (now: number) => key(evaluate("userInfo", some(tokenIn(active, 100)), now, some(fullAttributes())));
    const unknown = (now: number) => key(evaluate("userInfo", none, now, some(fullAttributes())));
    expect(shown(99)).not.toBe(unknown(99));
    expect([shown(100), shown(101)]).toEqual([unknown(100), unknown(101)]);
  });
});

describe("消してよい認可コード", () => {
  const unused = codeIn(tag("Issued"));
  const used = codeIn(tag("Used", tokenId));
  const withToken = (token: Value): Value => map([tokenId, token]);

  it("未使用のコードは、期限の前は消さず、期限から消してよい", () => {
    expect([0, 99, 100, 101].map((now) => evaluate("codeDiscardable", unused, map(), now))).toEqual([false, false, true, true]);
  });

  it.each([["有効", active], ["失効済み", revoked]])("使用済みのコードは、%s のトークンがコードの期限より長く残る間は消さず、トークンの期限から消してよい", (_label, state) => {
    const judged = [0, 99, 100, 101, 159, 160, 161].map((now) => evaluate("codeDiscardable", used, withToken(tokenIn(state, 160)), now));
    expect(judged).toEqual([false, false, false, false, false, true, true]);
  });

  it("使用済みのコードは、トークンがコードの期限より先に期限を過ぎれば、コードの期限を待たずに消してよい", () => {
    expect([49, 50].map((now) => evaluate("codeDiscardable", used, withToken(tokenIn(active, 50)), now))).toEqual([false, true]);
  });

  it("使用済みのコードは、発行したトークンの記録が無ければ、期限によらず消してよい", () => {
    expect([0, 100].map((now) => evaluate("codeDiscardable", used, map(), now))).toEqual([true, true]);
  });

  it("使用済みのコードは、別のコードのトークンの期限では判定しない", () => {
    const other = (expiresAt: number): readonly [Value, Value] => [digestOf("token-9".padEnd(43, "x")), tokenIn(active, expiresAt)];
    const judge = (tokens: Value) => evaluate("codeDiscardable", used, tokens, 120);
    expect(judge(map(other(160)))).toBe(true);
    expect(judge(map(other(50), [tokenId, tokenIn(active, 160)]))).toBe(false);
    expect(judge(map(other(160), [tokenId, tokenIn(active, 50)]))).toBe(true);
  });

  it("使用済みのコードをコードの期限だけで消す誤りは、トークンがコードの期限より長く残る場合に検出できる", () => {
    const mistaken = rewriteFnBody(model, "codeDiscardable", (e) => {
      const unusedBranch = e.kind === "match" ? e.branches.find((b) => b.variant === "Issued") : undefined;
      return e.kind === "match" && unusedBranch !== undefined
        ? { ...e, branches: e.branches.map((b) => (b.variant === "Used" ? { ...unusedBranch, variant: b.variant } : b)) }
        : e;
    });
    const judge = (m: Module, expiresAt: number, now: number) => evaluateIn(m, "codeDiscardable", used, withToken(tokenIn(active, expiresAt)), now);
    expect([judge(mistaken, 160, 100), judge(model, 160, 100)]).toEqual([true, false]);
  });
});

describe("一部だけを読み込んだトークンの記録", () => {
  const rules = session.create(standardExterns, session.modelConfig);
  const claims = session.IdTokenClaims.of({
    issuer: session.ServerUri.from("https://op.example"), subject: session.AccountId.from("a1"), audience: session.ClientId.from("c1"),
    expiresAt: runtime.int(200), issuedAt: runtime.int(0), authTime: runtime.int(0), nonce: runtime.none(), acr: runtime.none(),
  });
  const code = (state: session.CodeState) =>
    session.Code.of({
      account: session.AccountId.from("a1"), client: session.ClientId.from("c1"), source: session.RegistrationSource.Preregistered, redirectUri: session.RedirectUri.from(uri), codeChallenge: runtime.none(), nonce: runtime.none(),
      scopes: runtime.ValueSet.of(session.Scope.Openid), authTime: runtime.int(0), expiresAt: runtime.int(100), state,
    });
  const token = (expiresAt: number) =>
    session.Token.of({
      code: session.CodeId.from("k1"), account: session.AccountId.from("a1"), client: session.ClientId.from("c1"), scopes: runtime.ValueSet.of(session.Scope.Openid),
      expiresAt: runtime.int(expiresAt), idToken: claims, state: session.TokenState.Active,
    });
  const [issued, other] = [session.TokenId.from("t1"), session.TokenId.from("t9")];
  const used = code(session.CodeState.Used(issued));
  const judge = (tokens: runtime.ValueMap<session.TokenId, session.Token>, judged = used) => rules.codeDiscardable(judged, tokens, runtime.int(120));
  const loaded = (present: readonly (readonly [session.TokenId, session.Token])[], absent: readonly session.TokenId[] = []) =>
    runtime.ValueMap.partial("tokens", present, absent);

  it("使用済みのコードから発行したトークンを読み込んでいなければ、消してよいとは答えずに失敗する", () => {
    for (const tokens of [loaded([]), loaded([[other, token(50)]]), loaded([[other, token(160)]], [session.TokenId.from("t8")])]) {
      let missing: unknown;
      try {
        judge(tokens);
      } catch (e) {
        missing = e;
      }
      if (!(missing instanceof runtime.NotLoaded)) throw new Error("読み込んでいないトークンを参照したのに、失敗しません");
      expect([missing.table, missing.key]).toEqual(["tokens", { value: issued }]);
    }
  });

  it("発行したトークンだけを読み込むか、無いことを確認していれば、判定できる", () => {
    expect([judge(loaded([[issued, token(160)]])), judge(loaded([[issued, token(120)]])), judge(loaded([], [issued]))]).toEqual([false, true, true]);
  });

  it("未使用のコードの判定では、トークンの記録を参照しない", () => {
    expect(judge(loaded([]), code(session.CodeState.Issued))).toBe(true);
  });
});

describe("認可コードの記録を消した後の交換", () => {
  const issuedAt = (now: number): Value => stateWith(map([codeId, codeIn(tag("Issued"))]), map(), now);
  const exchangedBy = (m: Module, now: number): Value => {
    const outcome = outcomeOf(evaluateIn(m, "exchangeAction", issuedAt(now), exchange()));
    expect(outcome.tag).toBe("Applied");
    return outcome.payload;
  };
  const at = (state: Value, clock: number, codes: Value = fieldOf(state, "codes")): Value => stateWith(codes, fieldOf(state, "tokens"), clock);
  const judged = (m: Module, state: Value, now: number): Value =>
    evaluateIn(m, "codeDiscardable", entryOf(fieldOf(state, "codes"), codeId), fieldOf(state, "tokens"), now);
  const errorOf = (outcome: Value): string => {
    const { tag: kind, payload } = outcomeOf(outcome);
    const failure = kind === "NotApplicable" ? none : some(kind === "AppliedWithError" ? fieldOf(payload, "error") : payload);
    return key(evaluate("tokenErrorOf", failure));
  };
  const second = exchange("token-2".padEnd(43, "x"));

  it("有効期間の設定を短く変えても、変更の前に発行したトークンが有効な間は、使用済みのコードを消さない", () => {
    const [long, short] = [withTokenLifetime(600), withTokenLifetime(1)];
    const exchanged = exchangedBy(long, 90);
    expect(fieldOf(entryOf(fieldOf(exchanged, "tokens"), tokenId), "expiresAt")).toBe(690);
    expect([101, 689, 690].map((now) => judged(short, exchanged, now))).toEqual([false, false, true]);
  });

  it("消してはいけない時刻に使用済みのコードを消すと、再提示で有効なトークンを失効させられない", () => {
    const m = withTokenLifetime(600);
    const exchanged = exchangedBy(m, 90);
    const tokenStateAfter = (codes?: Value): Value => {
      const outcome = outcomeOf(evaluateIn(m, "exchangeAction", at(exchanged, 200, codes), second));
      const tokens = outcome.tag === "AppliedWithError" ? fieldOf(fieldOf(outcome.payload, "state"), "tokens") : fieldOf(exchanged, "tokens");
      return fieldOf(entryOf(tokens, tokenId), "state");
    };
    expect(judged(m, exchanged, 200)).toBe(false);
    expect([tokenStateAfter(), tokenStateAfter(map())]).toEqual([revoked, active]);
  });

  it("消してよい時刻には、コードの交換のエラーは、記録がある場合と無い場合で同じである", () => {
    const m = withTokenLifetime(600);
    const exchanged = exchangedBy(m, 90);
    for (const [state, now] of [[issuedAt(0), 100], [exchanged, 690]] as const) {
      expect(errorOf(evaluateIn(m, "exchangeAction", at(state, now), second))).toBe(errorOf(evaluateIn(m, "exchangeAction", at(state, now, map()), second)));
    }
    expect(outcomeOf(evaluateIn(m, "exchangeAction", at(issuedAt(0), 99), second)).tag).toBe("Applied");
  });
});
