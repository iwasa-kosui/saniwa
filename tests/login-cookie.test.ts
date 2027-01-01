import { describe, expect, it } from "vitest";
import { digestOf } from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";

const lowered = lowerActions(sessionModule, implementationOptions);
if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
const model = lowered.value.module;

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items: [...items] });
const map = (...entries: readonly (readonly [Value, Value])[]): Value => ({ kind: "map", entries: entries.map(([k, v]) => [k, v]) });

const evaluate = (fn: string, args: readonly Value[]): string => {
  const r = evaluateFn(model, referenceExterns, fn, args);
  if (!r.ok) throw new Error(r.error.message);
  return key(r.value);
};

const current = digestOf("browser-1".padEnd(43, "x"));
const renewed = digestOf("browser-2".padEnd(43, "x"));
const other = digestOf("browser-3".padEnd(43, "x"));
const before = map([current, map(["a1", 0], ["a2", 0])], [other, map(["a3", 0])]);
const signedIn = map(["a1", 1], ["a2", 0]);

describe("ログイン状態の Cookie の値の入れ替え", () => {
  it("古い値は空になり、新しい値は別のアカウントも引き継ぐ。ほかの値は変わらない", () => {
    expect(evaluate("renewSessions", [before, current, renewed, signedIn])).toBe(
      key(map([current, map()], [other, map(["a3", 0])], [renewed, signedIn])),
    );
  });

  it.each([
    ["ログインの無い値には替えられる", renewed, true],
    ["空になった値には替えられない", "emptied", false],
    ["移し先が今の値と同じなら替えられない", current, false],
    ["移し先にログインがあれば替えられない", other, false],
  ] as const)("%s", (_label, destination, expected) => {
    const sessions = map([current, map(["a1", 0])], [other, map(["a3", 0])], ["emptied", map()]);
    expect(evaluate("renewable", [current, destination, sessions])).toBe(key(expected));
  });

  it("別のリクエストの Cookie の値を示す呼び出しには、値を返さない", () => {
    const request = record({ binding: digestOf("request-1".padEnd(43, "x")) });
    const some: Value = { kind: "variant", tag: "Some", payload: request };
    const presented: Value = { kind: "variant", tag: "Some", payload: digestOf("request-2".padEnd(43, "x")) };
    expect(evaluate("loginCookieOf", [some, presented, signedIn, "a1", "browser-2".padEnd(43, "x")])).toBe(key({ kind: "variant", tag: "None" }));
  });

  const own: Value = { kind: "variant", tag: "Some", payload: digestOf("request-1".padEnd(43, "x")) };
  const pendingState = (sessions: Value): Value =>
    record({
      accounts: set("a1", "a2"),
      sessions,
      consents: set(),
      requests: map([
        "r1",
        record({
          binding: digestOf("request-1".padEnd(43, "x")),
          client: "c1",
          source: { kind: "variant", tag: "Preregistered" },
          redirectUri: "https://client.example/callback",
          scopes: set({ kind: "variant", tag: "Openid" }),
          prompts: set({ kind: "variant", tag: "Login" }),
          maxAge: { kind: "variant", tag: "None" },
          idTokenHint: { kind: "variant", tag: "None" },
          codeChallenge: { kind: "variant", tag: "None" },
          nonce: { kind: "variant", tag: "None" },
          clientState: { kind: "variant", tag: "None" },
          expiresAt: 4,
          state: {
            kind: "variant",
            tag: "Pending",
            payload: record({ selected: { kind: "variant", tag: "None" }, done: set(), authenticated: { kind: "variant", tag: "None" } }),
          },
        }),
      ]),
      codes: map(),
      tokens: map(),
      clock: 1,
      settings: record({ pkce: { kind: "variant", tag: "AllClients" } }),
    });
  const signIn = (secret: string): Value => record({ rid: "r1", actor: current, presented: own, account: "a1", browserSecret: secret });
  const run = (fn: string, state: Value, params: Value) => {
    const r = evaluateFn(model, referenceExterns, fn, [state, params]);
    if (!r.ok) throw new Error(r.error.message);
    return r.value;
  };
  const stateOf = (outcome: Value): Value => {
    if (typeof outcome !== "object" || !("kind" in outcome) || outcome.kind !== "variant" || outcome.tag !== "Applied") throw new Error(key(outcome));
    const payload = outcome.payload;
    if (typeof payload !== "object" || !("kind" in payload) || payload.kind !== "record") throw new Error(key(outcome));
    return payload.fields["state"] ?? payload;
  };
  const sessionsKey = (sessions: Value): string => `sessions:${key(sessions)}`;

  it("ログインは、認証したアカウントと時刻を新しい値に移し、前からのアカウントを引き継ぐ", () => {
    const next = key(run("loginAction", pendingState(map([current, map(["a2", 0])])), signIn("browser-2".padEnd(43, "x"))));
    expect(next.startsWith("Applied(")).toBe(true);
    expect(next).toContain(sessionsKey(map([current, map()], [renewed, map(["a1", 1], ["a2", 0])])));
  });

  it("キーの無い値からの最初のログインは、古い値のキーを空で残す", () => {
    const next = key(run("loginAction", pendingState(map()), signIn("browser-2".padEnd(43, "x"))));
    expect(next).toContain(sessionsKey(map([current, map()], [renewed, map(["a1", 1])])));
  });

  it("ログイン中に別のタブが古い値で送ったログアウトは適用されず、アカウントは新しい値でログインしたまま残る", () => {
    const signedInState = stateOf(run("loginAction", pendingState(map([current, map(["a2", 0])])), signIn("browser-2".padEnd(43, "x"))));
    expect(key(run("logoutAction", signedInState, record({ browser: current, account: "a2" })))).toBe(key({ kind: "variant", tag: "NotApplicable" }));
    expect(key(signedInState)).toContain(sessionsKey(map([current, map()], [renewed, map(["a1", 1], ["a2", 0])])));
  });
});
