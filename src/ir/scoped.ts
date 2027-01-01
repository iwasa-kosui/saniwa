import type { ActionStep, Binding, Expr } from "./ir.ts";
import type { Ident } from "./name.ts";
import { children } from "./transform.ts";

export type Bound = ReadonlySet<Ident>;

export type ExprVisit = (e: Expr, bound: Bound, yieldsValue: boolean) => void;

const scopedChildren = (e: Expr, bound: Bound, value: boolean): readonly (readonly [Expr, Bound, boolean])[] => {
  const here = (x: Expr, yields: boolean = value): readonly [Expr, Bound, boolean] => [x, bound, yields];
  const under = (x: Expr, names: readonly Ident[], yields: boolean = value): readonly [Expr, Bound, boolean] => [
    x,
    new Set([...bound, ...names]),
    yields,
  ];
  switch (e.kind) {
    case "let":
      return [here(e.value), under(e.body, [e.name])];
    case "match":
      return [here(e.scrutinee), ...e.branches.map((b) => under(b.body, b.binder === undefined ? [] : [b.binder]))];
    case "if":
      return [here(e.cond, false), here(e.whenTrue), here(e.whenFalse)];
    case "quantify":
      return [here(e.set), under(e.body, [e.param], value && e.op === "mapSet")];
    case "mapBy":
      return [here(e.set), under(e.body, [e.param])];
    case "fold":
      return [here(e.set), here(e.init), under(e.body, [e.acc, e.param])];
    case "listFold":
      return [here(e.list), here(e.init), under(e.body, [e.acc, e.param])];
    case "listFilter":
      return [here(e.list), under(e.body, [e.param], false)];
    case "binary":
      return e.op === "eq" || e.op === "neq" ? [here(e.left, false), here(e.right, false)] : [here(e.left), here(e.right)];
    case "contains":
      return [here(e.set, false), here(e.item, false)];
    case "mapGet":
      return [here(e.map), here(e.key, false)];
    default:
      return children(e).map((x) => here(x));
  }
};

export const walkScopedExpr = (e: Expr, bound: Bound, visit: ExprVisit, yieldsValue: boolean = true): void => {
  visit(e, bound, yieldsValue);
  for (const [child, inner, yields] of scopedChildren(e, bound, yieldsValue)) walkScopedExpr(child, inner, visit, yields);
};

export type ScopedVisit = {
  readonly expr: (e: Expr, bound: Bound) => void;
  readonly assign: (variable: Ident) => void;
};

export const walkScopedBinds = (binds: readonly Binding[], bound: Bound, visit: ScopedVisit): Bound =>
  binds.reduce((inner, b) => {
    visit.expr(b.kind === "pick" ? b.from : b.value, inner);
    return new Set([...inner, b.name]);
  }, bound);

export const walkScopedSteps = (steps: readonly ActionStep[], bound: Bound, visit: ScopedVisit): void => {
  for (const s of steps) {
    switch (s.kind) {
      case "require":
        visit.expr(s.cond, bound);
        break;
      case "assign":
        visit.expr(s.value, bound);
        visit.assign(s.variable);
        break;
      case "match":
        visit.expr(s.scrutinee, bound);
        for (const b of s.branches) walkScopedSteps(b.steps, b.binder === undefined ? bound : new Set([...bound, b.binder]), visit);
        break;
    }
  }
};

export const stepBinders = (steps: readonly ActionStep[]): readonly Ident[] =>
  steps.flatMap((s) =>
    s.kind === "match" ? s.branches.flatMap((b) => [...(b.binder === undefined ? [] : [b.binder]), ...stepBinders(b.steps)]) : []);
