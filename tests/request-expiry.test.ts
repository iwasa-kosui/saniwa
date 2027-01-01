import { describe, expect, it } from "vitest";
import { digestOf } from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Expr } from "../src/ir/ir.ts";

const lowered = lowerActions(sessionModule, implementationOptions);
if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
const model = lowered.value.module;

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);
const set = (...items: readonly Value[]): Value => ({ kind: "set", items: [...items] });
const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries: entries.map(([k, v]) => [k, v]) });

const evaluate = (fn: string, ...args: readonly Value[]): Value => {
  const r = evaluateFn(model, referenceExterns, fn, args);
  if (!r.ok) throw new Error(`${fn}: ${r.error.message}`);
  return r.value;
};
const fieldOf = (v: Value | undefined, name: string): Value => {
  const found = typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields[name] : undefined;
  if (found === undefined) throw new Error(`フィールド ${name} がありません`);
  return found;
};
const outcomeOf = (v: Value): { readonly tag: string; readonly payload: Value } => {
  if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant" || v.payload === undefined) throw new Error(key(v));
  return { tag: v.tag, payload: v.payload };
};

const requestSecret = "request-1".padEnd(43, "x");
const otherRequestSecret = "request-2".padEnd(43, "x");
const browserSecret = "browser-1".padEnd(43, "x");
const authorizationCode = "code-1".padEnd(43, "x");
const uri = "https://client.example/callback";
const presented = some(digestOf(requestSecret));

const stateWith = (changed: Readonly<Record<string, Value>> = {}): Value =>
  record({
    accounts: set("a1", "a2"), sessions: map(["b1", map()]), consents: set(), requests: map(), codes: map(), tokens: map(), clock: 10,
    settings: record({ pkce: tag("AllClients") }), ...changed,
  });
const at = (state: Value, clock: number): Value => {
  if (typeof state !== "object" || !("kind" in state) || state.kind !== "record") throw new Error(key(state));
  return record({ ...state.fields, clock });
};
const start = (changed: Readonly<Record<string, Value>> = {}): Value =>
  record({
    rid: "r1", browser: "b1", requestCookies: map(), client: "c1", uri, raw: "", maxAge: none, hint: none, challenge: some("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"), nonce: none,
    clientState: some("s1"), challengeMethod: "S256", responseType: "code", scope: "openid", requestObject: tag("Absent"), malformed: false, document: none, authorizationCode,
    requestSecret, ...changed,
  });
const applied = (fn: string, state: Value, params: Value): Value => {
  const outcome = outcomeOf(evaluate(fn, state, params));
  expect(outcome.tag).toBe("Applied");
  return fieldOf(outcome.payload, "state");
};
const requestIn = (state: Value, rid = "r1"): Value => {
  const requests = fieldOf(state, "requests");
  const found = typeof requests === "object" && "kind" in requests && requests.kind === "map" ? requests.entries.find(([k]) => k === rid) : undefined;
  if (found === undefined) throw new Error(`リクエスト ${rid} がありません`);
  return found[1];
};
const responseTo = (outcome: Value): Value => {
  const { tag: kind, payload } = outcomeOf(outcome);
  return kind === "NotApplicable" ? payload : fieldOf(payload, "response");
};

const operation = (changed: Readonly<Record<string, Value>> = {}): Readonly<Record<string, Value>> => ({ rid: "r1", actor: "b1", presented, ...changed });
const signIn = (account: string): Readonly<Record<string, Value>> => operation({ account, browserSecret });
const loggedIn = map(["b1", map(["a1", 0])]);
const consented = set(record({ account: "a1", client: "c1", source: tag("Preregistered"), scope: tag("Openid") }));

const stages: readonly (readonly [string, string, () => Value, Readonly<Record<string, Value>>])[] = [
  ["選択", "selectAccountAction", () => applied("startRequestAction", stateWith({ sessions: map(["b1", map(["a1", 0], ["a2", 0])]) }), start()), operation({ account: "a1" })],
  ["ログイン", "loginAction", () => applied("startRequestAction", stateWith(), start()), signIn("a1")],
  ["同意", "consentAction", () => applied("startRequestAction", stateWith({ sessions: loggedIn }), start()), operation({ account: "a1" })],
  ["新規登録", "registerAction", () => applied("startRequestAction", stateWith({ accounts: set("a1") }), start({ raw: "create" })), signIn("a2")],
  ["取り消し", "cancelAction", () => applied("startRequestAction", stateWith(), start()), operation()],
  [
    "完了", "completeAction",
    () => applied("consentAction", applied("startRequestAction", stateWith({ sessions: loggedIn }), start()), record(operation({ account: "a1" }))),
    operation({ authorizationCode }),
  ],
];

describe("認可リクエストの期限の計算", () => {
  it("開始時刻に、設定の有効期間を足す", () => {
    expect([0, 10, 1_800_000_000].map((now) => evaluate("requestExpiryAt", now))).toEqual([4, 14, 1_800_000_004]);
    expect(fieldOf(requestIn(applied("startRequestAction", stateWith(), start())), "expiresAt")).toBe(14);
  });

  it("有効期間の設定は、1秒以上86400秒以下だけを許す", () => {
    expect([0, 1, 86400, 86401].map((seconds) => evaluate("requestLifetimeAllowed", seconds))).toEqual([false, true, true, false]);
  });

  it("モデルの抽象は、maxTime までの期限を変えず、超える期限を maxTime + 1 にする", () => {
    const abstraction = sessionModule.fnAbstractions.find((a) => a.fn === "requestExpiryAt");
    if (abstraction === undefined) throw new Error("requestExpiryAt の抽象がありません");
    const clampedAt = (maxTime: number, startedAt: number): Value => {
      const value: Expr = { kind: "int", value: maxTime };
      const m = {
        ...sessionModule,
        consts: sessionModule.consts.map((c) => (c.name === "maxTime" ? { ...c, value } : c)),
        fns: sessionModule.fns.map((f) => (f.name === abstraction.fn ? { ...f, body: abstraction.body } : f)),
      };
      const r = evaluateFn(m, referenceExterns, "requestExpiryAt", [startedAt]);
      if (!r.ok) throw new Error(r.error.message);
      return r.value;
    };
    expect([0, 1, 2, 3, 4].map((startedAt) => clampedAt(4, startedAt))).toEqual([4, 5, 5, 5, 5]);
    for (const maxTime of [0, 1, 2, 3]) {
      for (let startedAt = 0; startedAt <= maxTime; startedAt += 1) expect(clampedAt(maxTime, startedAt)).toBe(maxTime + 1);
    }
  });
});

describe("期限の前後の操作", () => {
  it.each(stages)("%s は、期限の1秒前まで適用し、期限を変えない", (_label, fn, prepare, params) => {
    const next = applied(fn, at(prepare(), 13), record(params));
    expect(fieldOf(requestIn(next), "expiresAt")).toBe(14);
  });

  it.each(stages)("%s は、期限ちょうどと期限の後に NotPending で拒否し、存在しないリクエストと同じ応答を返す", (_label, fn, prepare, params) => {
    for (const now of [14, 15, 1000]) {
      const state = at(prepare(), now);
      const outcome = evaluate(fn, state, record(params));
      expect(outcomeOf(outcome).tag).toBe("Refused");
      expect(fieldOf(outcomeOf(outcome).payload, "error")).toEqual(tag("NotPending"));
      const unknown = evaluate(fn, state, record({ ...params, rid: "r9" }));
      expect(outcomeOf(unknown).tag).toBe("NotApplicable");
      expect(key(responseTo(outcome))).toBe(key(responseTo(unknown)));
    }
  });

  it("期限を過ぎても、別のリクエストの Cookie を示す操作は WrongBrowser で拒否する", () => {
    const state = at(applied("startRequestAction", stateWith(), start()), 14);
    const outcome = outcomeOf(evaluate("cancelAction", state, record(operation({ presented: some(digestOf(otherRequestSecret)) }))));
    expect([outcome.tag, fieldOf(outcome.payload, "error")]).toEqual(["Refused", tag("WrongBrowser")]);
  });

  it("期限はリクエストごとに数え、先に始めたリクエストの期限切れは、後のリクエストに影響しない", () => {
    const first = applied("startRequestAction", stateWith(), start());
    const both = applied("startRequestAction", at(first, 12), start({ rid: "r2", requestSecret: otherRequestSecret }));
    const later = { ...signIn("a1"), rid: "r2", presented: some(digestOf(otherRequestSecret)) };
    expect(outcomeOf(evaluate("loginAction", at(both, 15), record(signIn("a1")))).tag).toBe("Refused");
    expect(outcomeOf(evaluate("loginAction", at(both, 15), record(later))).tag).toBe("Applied");
    expect(outcomeOf(evaluate("loginAction", at(both, 16), record(later))).tag).toBe("Refused");
  });
});

describe("期限の前後の応答", () => {
  const issued = (): Value => applied("startRequestAction", stateWith({ sessions: loggedIn, consents: consented }), start());
  const states: readonly (readonly [string, () => Value])[] = [
    ["操作待ち", () => applied("startRequestAction", stateWith(), start())],
    ["発行済み", issued],
    ["取り消しによる失敗", () => applied("cancelAction", applied("startRequestAction", stateWith(), start()), record(operation()))],
    ["宛先の誤りによる失敗", () => applied("startRequestAction", stateWith(), start({ client: "cx" }))],
  ];
  const shown = (state: Value, now: number, request: Value, changed: Readonly<Record<string, Value>> = {}): string =>
    key(evaluate("authorizationResponse", record({
      request, presented, context: record({ accounts: fieldOf(state, "accounts"), session: map(), consents: set() }), now, issued: none, refusal: none, ...changed,
    })));

  it.each(states)("%s のリクエストの現在の画面は、期限までは状態で決め、期限からは存在しないリクエストと同じにする", (_label, prepare) => {
    const state = prepare();
    const request = some(requestIn(state));
    expect(shown(state, 13, request)).not.toBe(shown(state, 13, none));
    for (const changed of [{}, { refusal: some(tag("NotPending")) }, { issued: some(authorizationCode) }]) {
      for (const now of [14, 15]) expect(shown(state, now, request, changed)).toBe(shown(state, now, none));
    }
  });

  it("開始の呼び直しは、期限までの残り秒数を Max-Age として返し、期限からは Cookie の値を返さない", () => {
    const state = applied("startRequestAction", stateWith(), start());
    const cookieAt = (now: number): Value => fieldOf(responseTo(evaluate("startRequestAction", at(state, now), start())), "requestCookie");
    expect([10, 11, 13].map(cookieAt)).toEqual([4, 3, 1].map((maxAge) => some(record({ secret: requestSecret, maxAge }))));
    expect([14, 15].map(cookieAt)).toEqual([none, none]);
  });

  it.each([["ログイン", "loginAction", "a1", ""], ["新規登録", "registerAction", "a3", "create"]])("%s の呼び直しは、期限までは新しい Cookie の値を返し、期限からは返さない", (_label, fn, account, raw) => {
    const signedIn = applied(fn, applied("startRequestAction", stateWith(), start({ raw })), record(signIn(account)));
    const cookieAt = (now: number): Value => fieldOf(responseTo(evaluate(fn, at(signedIn, now), record(signIn(account)))), "loginCookie");
    expect(cookieAt(13)).toEqual(some(browserSecret));
    expect([14, 15].map(cookieAt)).toEqual([none, none]);
  });
});

describe("期限と、ほかの記録", () => {
  it("期限の前に発行した認可コードは、リクエストの期限を過ぎても交換できる", () => {
    const pending = applied("consentAction", applied("startRequestAction", stateWith({ sessions: loggedIn }), start()), record(operation({ account: "a1" })));
    const issued = applied("completeAction", at(pending, 13), record(operation({ authorizationCode })));
    const exchange = record({
      codeId: digestOf(authorizationCode), client: "c1", credentials: tag("BasicCredentials", "secret-of-client-1-abcdefghijklmnopqrstuvwx"), uri,
      verifier: some("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), accessToken: "token-1".padEnd(43, "x"),
    });
    expect(outcomeOf(evaluate("exchangeAction", at(issued, 14), exchange)).tag).toBe("Applied");
  });

  it("空になった Cookie の値のキーを期限の後に消しても、ログインの呼び直しは、終了したログイン状態を復活させない", () => {
    const signedIn = applied("loginAction", applied("startRequestAction", stateWith(), start()), record(signIn("a1")));
    const renewed = digestOf(browserSecret);
    const loggedOut = outcomeOf(evaluate("logoutAction", signedIn, record({ browser: renewed, account: "a1" })));
    expect(loggedOut.tag).toBe("Applied");
    const swept = (now: number): Value => {
      const state = at(loggedOut.payload, now);
      if (typeof state !== "object" || !("kind" in state) || state.kind !== "record") throw new Error(key(state));
      return record({ ...state.fields, sessions: map(["b1", map()]) });
    };
    expect(outcomeOf(evaluate("loginAction", swept(13), record(signIn("a1")))).tag).toBe("Applied");
    expect(outcomeOf(evaluate("loginAction", swept(14), record(signIn("a1")))).tag).toBe("Refused");
  });
});
