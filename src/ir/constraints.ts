import type { ActionDef, ActionStep, Binding, Expr, InitAssign, Module, OperationDef } from "./ir.ts";
import type { Ident } from "./name.ts";
import type { ConstraintKind, ConstraintMeta } from "./provenance.ts";
import { walkExpr } from "./transform.ts";
import { knownViolatedIn } from "../scope/known.ts";

export type ConstraintSite =
  | "rule"
  | "unreached"
  | "action"
  | "type"
  | "constant"
  | "extern"
  | "abstraction"
  | "invariant"
  | "reach"
  | "init"
  | "exposure"
  | "checkOnly"
  | "knownViolation";

export type ConstraintUse = {
  readonly meta: ConstraintMeta;
  readonly kind: ConstraintKind;
  readonly host: string;
  readonly site: ConstraintSite;
};

const appliedSites: ReadonlySet<ConstraintSite> = new Set<ConstraintSite>(["rule", "action", "type", "constant", "extern"]);

export const isApplied = (u: ConstraintUse): boolean =>
  u.kind !== "invariant" && u.kind !== "typeAbstraction" && u.kind !== "fnAbstraction" && appliedSites.has(u.site);

export const isInvariant = (u: ConstraintUse): boolean => u.kind === "invariant";

export const isConfirming = (u: ConstraintUse): boolean => isInvariant(u) && u.site !== "knownViolation";

export const isCounted = (u: ConstraintUse): boolean => isApplied(u) || isInvariant(u);

export type ConstraintEntry = { readonly use: ConstraintUse; readonly applied: boolean };

export const constraintEntries = (uses: readonly ConstraintUse[]): readonly ConstraintEntry[] => {
  const byId = new Map<string, ConstraintEntry>();
  for (const u of uses) {
    const known = byId.get(u.meta.id);
    if (known === undefined) byId.set(u.meta.id, { use: u, applied: isApplied(u) });
    else if (!known.applied && isApplied(u)) byId.set(u.meta.id, { use: u, applied: true });
  }
  return [...byId.values()];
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

const conditionsIn = (host: string, site: ConstraintSite, exprs: readonly Expr[]): readonly ConstraintUse[] => {
  const found: ConstraintUse[] = [];
  for (const e of exprs) {
    walkExpr(e, (x) => {
      if (x.kind === "constraint") found.push({ meta: x.constraint, kind: "condition", host, site });
      if (x.kind === "match") {
        if (x.constraint !== undefined) found.push({ meta: x.constraint, kind: "match", host, site });
        for (const b of x.branches) {
          if (b.constraint !== undefined) found.push({ meta: b.constraint, kind: "branch", host, site });
        }
      }
    });
  }
  return found;
};

type Roots = {
  readonly actions: readonly ActionDef[];
  readonly operations: readonly OperationDef[];
  readonly assigns: readonly InitAssign[];
};

const opRootsOf = (m: Module): Roots => {
  const actorVars: ReadonlySet<Ident> = new Set((m.actors ?? []).flatMap((a) => a.vars));
  return {
    actions: m.actions.filter((a) => a.actor === undefined),
    operations: (m.operations ?? []).filter((o) => o.modelOnly === undefined),
    assigns: m.init.assigns.filter((i) => !actorVars.has(i.variable)),
  };
};

const reachedFrom = (m: Module, roots: Roots): ReadonlySet<Ident> => {
  const fns = new Map(m.fns.map((f): [Ident, Expr] => [f.name, f.body]));
  const reached = new Set<Ident>();
  const queue: Expr[] = [
    ...m.consts.map((c) => c.value),
    ...m.invariants.map((i) => i.formula),
    ...bindExprs(m.init.binds),
    ...roots.assigns.map((i) => i.value),
    ...roots.operations.flatMap((o) => [...bindExprs(o.binds), ...stepExprs(o.steps), o.reply]),
    ...roots.actions.flatMap((a) => [...bindExprs(a.binds), ...stepExprs(a.steps)]),
  ];
  const enter = (name: Ident): void => {
    const body = fns.get(name);
    if (body === undefined || reached.has(name)) return;
    reached.add(name);
    queue.push(body);
  };
  m.publicFns.forEach(enter);
  for (let e = queue.pop(); e !== undefined; e = queue.pop()) {
    walkExpr(e, (x) => {
      if (x.kind === "call") enter(x.fn);
    });
  }
  return reached;
};

type Reached = { readonly applied: ReadonlySet<Ident>; readonly any: ReadonlySet<Ident> };

export const collectConstraints = (m: Module): readonly ConstraintUse[] => {
  const everything: Roots = { actions: m.actions, operations: m.operations ?? [], assigns: m.init.assigns };
  return collectUses(m, { applied: reachedFrom(m, opRootsOf(m)), any: reachedFrom(m, everything) });
};

const siteOfFn = (reached: Reached, name: Ident): ConstraintSite =>
  reached.applied.has(name) ? "rule" : reached.any.has(name) ? "checkOnly" : "unreached";

const actorConditions = (m: Module): readonly ConstraintUse[] => [
  ...(m.actorActions ?? []).flatMap((a) =>
    conditionsIn(`登場人物のアクション ${a.name}`, "checkOnly", [
      ...bindExprs(a.binds),
      ...stepExprs(a.steps),
      ...(a.exchange === undefined ? [] : [a.exchange.request, ...stepExprs(a.exchange.steps)]),
    ])),
  ...(m.exposures ?? []).flatMap((e) => conditionsIn(`露出 ${e.name}`, "checkOnly", [...bindExprs(e.binds), ...stepExprs(e.steps)])),
];

const collectUses = (m: Module, reached: Reached): readonly ConstraintUse[] => [
  ...m.types.flatMap((t): readonly ConstraintUse[] =>
    (t.kind === "string" || t.kind === "uri" || t.kind === "bytes" || t.kind === "duration") && t.constraint !== undefined
      ? [{ meta: t.constraint, kind: "type", host: `型 ${t.name}`, site: "type" }]
      : []),
  ...m.externs.map((e): ConstraintUse => ({ meta: e.constraint, kind: "computation", host: `外部関数 ${e.name}`, site: "extern" })),
  ...m.consts.flatMap((c): readonly ConstraintUse[] =>
    c.constraint === undefined ? [] : [{ meta: c.constraint, kind: "constant", host: `定数 ${c.name}`, site: "constant" }]),
  ...m.consts.flatMap((c) => conditionsIn(`定数 ${c.name}`, "constant", [c.value])),
  ...m.fns.flatMap((f) => conditionsIn(`関数 ${f.name}`, siteOfFn(reached, f.name), [f.body])),
  ...m.typeAbstractions.map((a): ConstraintUse => ({
    meta: a.constraint,
    kind: "typeAbstraction",
    host: `型の抽象 ${a.concrete}`,
    site: "abstraction",
  })),
  ...m.fnAbstractions.map((a): ConstraintUse => ({
    meta: a.constraint,
    kind: "fnAbstraction",
    host: `関数の抽象 ${a.fn}`,
    site: "abstraction",
  })),
  ...m.fnAbstractions.flatMap((a) => conditionsIn(`関数の抽象 ${a.fn}`, "abstraction", [a.body])),
  ...m.invariants.map((i): ConstraintUse => ({
    meta: i.constraint,
    kind: "invariant",
    host: `不変条件 ${i.name}`,
    site: knownViolatedIn(m.scopes).has(i.name) ? "knownViolation" : "invariant",
  })),
  ...m.invariants.flatMap((i) => conditionsIn(`不変条件 ${i.name}`, "invariant", [i.formula])),
  ...m.reaches.flatMap((r) => conditionsIn(`到達確認 ${r.name}`, "reach", [r.formula])),
  ...conditionsIn("初期状態", "init", [...bindExprs(m.init.binds), ...m.init.assigns.map((i) => i.value)]),
  ...(m.exposures ?? []).map((e): ConstraintUse => ({ meta: e.constraint, kind: "exposure", host: `露出 ${e.name}`, site: "exposure" })),
  ...(m.operations ?? []).flatMap((o) =>
    conditionsIn(`操作 ${o.name}`, o.modelOnly === undefined ? "action" : "checkOnly", [...bindExprs(o.binds), ...stepExprs(o.steps), o.reply])),
  ...actorConditions(m),
  ...opRootsOf(m).actions.flatMap((a) => conditionsIn(`アクション ${a.name}`, "action", [...bindExprs(a.binds), ...stepExprs(a.steps)])),
];
