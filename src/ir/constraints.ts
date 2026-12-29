import type { ActionStep, Binding, Expr, Module } from "./ir.ts";
import type { ConstraintKind, ConstraintMeta } from "./provenance.ts";
import { walkExpr } from "./transform.ts";

export type ConstraintUse = {
  readonly meta: ConstraintMeta;
  readonly kind: ConstraintKind;
  readonly host: string;
};

const stepExprs = (steps: readonly ActionStep[]): readonly Expr[] =>
  steps.flatMap((s): readonly Expr[] => {
    switch (s.kind) {
      case "require":
        return [s.cond];
      case "assign":
        return [s.value];
      case "match":
        return [s.scrutinee, ...s.branches.flatMap((b) => stepExprs(b.steps))];
    }
  });

const bindExprs = (binds: readonly Binding[]): readonly Expr[] => binds.map((b) => (b.kind === "pick" ? b.from : b.value));

const conditionsIn = (host: string, exprs: readonly Expr[]): readonly ConstraintUse[] => {
  const found: ConstraintUse[] = [];
  for (const e of exprs) {
    walkExpr(e, (x) => {
      if (x.kind === "constraint") found.push({ meta: x.constraint, kind: "condition", host });
    });
  }
  return found;
};

export const collectConstraints = (m: Module): readonly ConstraintUse[] => [
  ...m.types.flatMap((t): readonly ConstraintUse[] =>
    (t.kind === "string" || t.kind === "uri" || t.kind === "bytes" || t.kind === "duration") && t.constraint !== undefined
      ? [{ meta: t.constraint, kind: "type", host: `型 ${t.name}` }]
      : []),
  ...m.externs.map((e): ConstraintUse => ({ meta: e.constraint, kind: "computation", host: `外部関数 ${e.name}` })),
  ...m.consts.flatMap((c): readonly ConstraintUse[] =>
    c.constraint === undefined ? [] : [{ meta: c.constraint, kind: "constant", host: `定数 ${c.name}` }]),
  ...m.consts.flatMap((c) => conditionsIn(`定数 ${c.name}`, [c.value])),
  ...m.fns.flatMap((f) => conditionsIn(`関数 ${f.name}`, [f.body])),
  ...m.typeAbstractions.map((a): ConstraintUse => ({ meta: a.constraint, kind: "typeAbstraction", host: `型の抽象 ${a.concrete}` })),
  ...m.fnAbstractions.map((a): ConstraintUse => ({ meta: a.constraint, kind: "fnAbstraction", host: `関数の抽象 ${a.fn}` })),
  ...m.fnAbstractions.flatMap((a) => conditionsIn(`関数の抽象 ${a.fn}`, [a.body])),
  ...m.invariants.map((i): ConstraintUse => ({ meta: i.constraint, kind: "invariant", host: `不変条件 ${i.name}` })),
  ...m.invariants.flatMap((i) => conditionsIn(`不変条件 ${i.name}`, [i.formula])),
  ...m.reaches.flatMap((r) => conditionsIn(`到達確認 ${r.name}`, [r.formula])),
  ...conditionsIn("初期状態", [...bindExprs(m.init.binds), ...m.init.assigns.map((i) => i.value)]),
  ...m.actions.flatMap((a) => conditionsIn(`アクション ${a.name}`, [...bindExprs(a.binds), ...stepExprs(a.steps)])),
];
