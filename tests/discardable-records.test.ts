import { describe, expect, it } from "vitest";
import { digestOf } from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Module } from "../src/ir/ir.ts";
import { rewriteFnBody } from "../src/mutate/mutate.ts";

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
    binding: "h1", client: "c1", redirectUri: uri, scopes: set("openid"), prompts: set(), maxAge: none, idTokenHint: none, codeChallenge: none, nonce: none, clientState: none,
    expiresAt: 100, state,
  });
const codeIn = (state: Value): Value =>
  record({ account: "a1", client: "c1", redirectUri: uri, codeChallenge: some("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), nonce: none, scopes: set("openid"), authTime: 0, expiresAt: 100, state });
const tokenIn = (state: Value, expiresAt: number): Value =>
  record({
    code: "k1", account: "a1", client: "c1", scopes: set("openid"), expiresAt, state,
    idToken: record({ issuer: "https://op.example", subject: "a1", audience: "c1", expiresAt: 200, issuedAt: 0, authTime: 0, nonce: none }),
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
    const shown = (now: number) => key(evaluate("userInfo", some(tokenIn(active, 100)), now));
    const unknown = (now: number) => key(evaluate("userInfo", none, now));
    expect(shown(99)).not.toBe(unknown(99));
    expect([shown(100), shown(101)]).toEqual([unknown(100), unknown(101)]);
  });
});

describe("消してよい認可コード", () => {
  const unused = codeIn(tag("Issued"));
  const used = codeIn(tag("Used", tokenId));

  it("未使用のコードは、期限の前は消さず、期限から消してよい", () => {
    expect([0, 99, 100, 101].map((now) => evaluate("codeDiscardable", unused, none, now))).toEqual([false, false, true, true]);
  });

  it.each([["有効", active], ["失効済み", revoked]])("使用済みのコードは、%s のトークンがコードの期限より長く残る間は消さず、トークンの期限から消してよい", (_label, state) => {
    const judged = [0, 99, 100, 101, 159, 160, 161].map((now) => evaluate("codeDiscardable", used, some(tokenIn(state, 160)), now));
    expect(judged).toEqual([false, false, false, false, false, true, true]);
  });

  it("使用済みのコードは、トークンがコードの期限より先に期限を過ぎれば、コードの期限を待たずに消してよい", () => {
    expect([49, 50].map((now) => evaluate("codeDiscardable", used, some(tokenIn(active, 50)), now))).toEqual([false, true]);
  });

  it("使用済みのコードは、発行したトークンの記録が無ければ、期限によらず消してよい", () => {
    expect([0, 100].map((now) => evaluate("codeDiscardable", used, none, now))).toEqual([true, true]);
  });

  it("使用済みのコードをコードの期限だけで消す誤りは、トークンがコードの期限より長く残る場合に検出できる", () => {
    const mistaken = rewriteFnBody(model, "codeDiscardable", (e) => {
      const unusedBranch = e.kind === "match" ? e.branches.find((b) => b.variant === "Issued") : undefined;
      return e.kind === "match" && unusedBranch !== undefined
        ? { ...e, branches: e.branches.map((b) => (b.variant === "Used" ? { ...unusedBranch, variant: b.variant } : b)) }
        : e;
    });
    const judge = (m: Module, expiresAt: number, now: number) => evaluateIn(m, "codeDiscardable", used, some(tokenIn(active, expiresAt)), now);
    expect([judge(mistaken, 160, 100), judge(model, 160, 100)]).toEqual([true, false]);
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
    evaluateIn(m, "codeDiscardable", entryOf(fieldOf(state, "codes"), codeId), some(entryOf(fieldOf(state, "tokens"), tokenId)), now);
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
