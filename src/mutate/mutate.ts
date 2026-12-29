import type { Expr, Module } from "../ir/ir.ts";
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
