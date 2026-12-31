import type { Value } from "../../src/eval/eval.ts";
import type { Case } from "./wire.ts";

const none: Value = { kind: "variant", tag: "None" };
const some = (payload: Value): Value => ({ kind: "variant", tag: "Some", payload });
const pending: Value = { kind: "record", fields: { selected: none, done: { kind: "set", items: [] }, authenticated: none } };

const afterAuthenticationAtZero = (maxAge: number, now: number, expected: boolean) => ({
  fn: "needsLogin",
  args: [{ kind: "set", items: [] }, pending, some("a1"), { kind: "map", entries: [["a1", 0]] }, some(maxAge), now] satisfies readonly Value[],
  expected,
});

export const maxAgeBoundary: readonly (Case & { readonly expected: boolean })[] = [
  afterAuthenticationAtZero(86401, 86401, false),
  afterAuthenticationAtZero(86401, 86402, true),
  afterAuthenticationAtZero(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, false),
];
