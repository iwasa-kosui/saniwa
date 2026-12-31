import type { ActionBranch, ActionStep, Expr, Module } from "../ir/ir.ts";
import { rewriteExpr, rewriteModule } from "../ir/transform.ts";

export type Mutation = {
  readonly name: string;
  readonly target: string;
  readonly summary: string;
  readonly apply: (m: Module) => Module;
};

export const replaceCalls = (m: Module, fn: string, replacement: (args: readonly Expr[]) => Expr): Module =>
  rewriteModule(m, (e) => (e.kind === "call" && e.fn === fn ? replacement(e.args) : e));

export const rewriteFnBody = (m: Module, fn: string, f: (e: Expr) => Expr): Module => ({
  ...m,
  fns: m.fns.map((def) => (def.name === fn ? { ...def, body: rewriteExpr(def.body, f) } : def)),
});

export const constantFalse: Expr = { kind: "bool", value: false };
export const constantTrue: Expr = { kind: "bool", value: true };

const rewriteArmIn = (
  steps: readonly ActionStep[],
  scrutineeFn: string,
  variant: string,
  f: (steps: readonly ActionStep[]) => readonly ActionStep[],
): readonly ActionStep[] =>
  steps.map((step): ActionStep => {
    if (step.kind !== "match") return step;
    const targeted = step.scrutinee.kind === "call" && step.scrutinee.fn === scrutineeFn;
    return {
      ...step,
      branches: step.branches.map((b): ActionBranch => {
        const inner = rewriteArmIn(b.steps, scrutineeFn, variant, f);
        const next = targeted && b.variant === variant ? f(inner) : inner;
        return b.binder === undefined ? { variant: b.variant, steps: next } : { variant: b.variant, binder: b.binder, steps: next };
      }),
    };
  });

export const rewriteMatchArm = (
  m: Module,
  action: string,
  scrutineeFn: string,
  variant: string,
  f: (steps: readonly ActionStep[]) => readonly ActionStep[],
): Module => ({
  ...m,
  actions: m.actions.map((a) => (a.name === action ? { ...a, steps: rewriteArmIn(a.steps, scrutineeFn, variant, f) } : a)),
});
