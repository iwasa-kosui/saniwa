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
    ["空になった値には替えられる", "emptied", true],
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

  it("ログインは、認証したアカウントと時刻を新しい値に移し、前からのアカウントを引き継ぐ", () => {
    const secret = "browser-2".padEnd(43, "x");
    const state = record({
      accounts: set("a1", "a2"),
      sessions: map([current, map(["a2", 0])]),
      consents: set(),
      requests: map([
        "r1",
        record({
          binding: digestOf("request-1".padEnd(43, "x")),
          client: "c1",
          redirectUri: "https://client.example/callback",
          scopes: set("openid"),
          prompts: set({ kind: "variant", tag: "Login" }),
          maxAge: { kind: "variant", tag: "None" },
          idTokenHint: { kind: "variant", tag: "None" },
          codeChallenge: { kind: "variant", tag: "None" },
          nonce: { kind: "variant", tag: "None" },
          clientState: { kind: "variant", tag: "None" },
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
    const params = record({
      rid: "r1",
      actor: current,
      presented: { kind: "variant", tag: "Some", payload: digestOf("request-1".padEnd(43, "x")) },
      account: "a1",
      browserSecret: secret,
    });
    const r = evaluateFn(model, referenceExterns, "loginAction", [state, params]);
    if (!r.ok) throw new Error(r.error.message);
    const next = key(r.value);
    expect(next.startsWith("Applied(")).toBe(true);
    expect(next).toContain(`sessions:${key(map([current, map()], [renewed, map(["a1", 1], ["a2", 0])]))}`);
  });
});
