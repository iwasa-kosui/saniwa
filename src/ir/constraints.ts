import type { ActionStep, Binding, Expr, Module } from "./ir.ts";
import type { Ident } from "./name.ts";
import type { ConstraintKind, ConstraintMeta } from "./provenance.ts";
import { walkExpr } from "./transform.ts";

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
  | "init";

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

export const reachableFns = (m: Module): ReadonlySet<Ident> => {
  const fns = new Map(m.fns.map((f): [Ident, Expr] => [f.name, f.body]));
  const reached = new Set<Ident>();
  const queue: Expr[] = [
    ...m.consts.map((c) => c.value),
    ...m.invariants.map((i) => i.formula),
    ...bindExprs(m.init.binds),
    ...m.init.assigns.map((i) => i.value),
    ...m.actions.flatMap((a) => [...bindExprs(a.binds), ...stepExprs(a.steps)]),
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

export const collectConstraints = (m: Module): readonly ConstraintUse[] => {
  const reached = reachableFns(m);
  return collectUses(m, reached);
};

const collectUses = (m: Module, reached: ReadonlySet<Ident>): readonly ConstraintUse[] => [
  ...m.types.flatMap((t): readonly ConstraintUse[] =>
    (t.kind === "string" || t.kind === "uri" || t.kind === "bytes" || t.kind === "duration") && t.constraint !== undefined
      ? [{ meta: t.constraint, kind: "type", host: `型 ${t.name}`, site: "type" }]
      : []),
  ...m.externs.map((e): ConstraintUse => ({ meta: e.constraint, kind: "computation", host: `外部関数 ${e.name}`, site: "extern" })),
  ...m.consts.flatMap((c): readonly ConstraintUse[] =>
    c.constraint === undefined ? [] : [{ meta: c.constraint, kind: "constant", host: `定数 ${c.name}`, site: "constant" }]),
  ...m.consts.flatMap((c) => conditionsIn(`定数 ${c.name}`, "constant", [c.value])),
  ...m.fns.flatMap((f) => conditionsIn(`関数 ${f.name}`, reached.has(f.name) ? "rule" : "unreached", [f.body])),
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
  ...m.invariants.map((i): ConstraintUse => ({ meta: i.constraint, kind: "invariant", host: `不変条件 ${i.name}`, site: "invariant" })),
  ...m.invariants.flatMap((i) => conditionsIn(`不変条件 ${i.name}`, "invariant", [i.formula])),
  ...m.reaches.flatMap((r) => conditionsIn(`到達確認 ${r.name}`, "reach", [r.formula])),
  ...conditionsIn("初期状態", "init", [...bindExprs(m.init.binds), ...m.init.assigns.map((i) => i.value)]),
  ...m.actions.flatMap((a) => conditionsIn(`アクション ${a.name}`, "action", [...bindExprs(a.binds), ...stepExprs(a.steps)])),
];
