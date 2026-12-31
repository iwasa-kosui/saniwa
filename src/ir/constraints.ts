import type { ActionDef, ActionStep, Binding, Expr, InitAssign, Module, OperationDef, Ty } from "./ir.ts";
import type { Ident, TypeName } from "./name.ts";
import type { ConstraintKind, ConstraintMeta } from "./provenance.ts";
import { referencesFrom } from "./references.ts";
import type { Roots } from "./references.ts";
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

const refsIn = (e: Expr): readonly Ident[] => {
  const found: Ident[] = [];
  walkExpr(e, (x) => {
    if (x.kind === "ref") found.push(x.name);
  });
  return found;
};

const bindsNeededBy = (binds: readonly Binding[], assigns: readonly InitAssign[]): ReadonlySet<Ident> => {
  const needed = new Set(assigns.flatMap((i) => refsIn(i.value)));
  for (const b of [...binds].reverse()) {
    if (needed.has(b.name)) for (const r of refsIn(b.kind === "pick" ? b.from : b.value)) needed.add(r);
  }
  return needed;
};

const responseExprs = (a: ActionDef): readonly Expr[] => (a.response?.kind === "respond" ? [a.response.body] : []);

const responseTypes = (a: ActionDef): readonly Ty[] => (a.response?.kind === "respond" ? [a.response.ty, a.response.refusal.ty] : []);

const operationRoots = (operations: readonly OperationDef[]): Roots => ({
  exprs: operations.flatMap((o) => [...bindExprs(o.binds), ...stepExprs(o.steps), o.reply]),
  names: [],
  types: operations.flatMap((o) => [o.request.ty, o.response]),
});

const actorExprs = (m: Module): readonly Expr[] => [
  ...(m.actorActions ?? []).flatMap((a) => [
    ...bindExprs(a.binds),
    ...stepExprs(a.steps),
    ...(a.exchange === undefined ? [] : [a.exchange.request, ...stepExprs(a.exchange.steps)]),
  ]),
  ...(m.exposures ?? []).flatMap((e) => [...bindExprs(e.binds), ...stepExprs(e.steps)]),
];

const rootsOf = (m: Module): { readonly op: Roots; readonly checkOnly: Roots } => {
  const actors = m.actors ?? [];
  const actorVars: ReadonlySet<Ident> = new Set(actors.flatMap((a) => a.vars));
  const readsActorState = (e: Expr): boolean => refsIn(e).some((name) => actorVars.has(name));
  const opAssigns = m.init.assigns.filter((i) => !actorVars.has(i.variable));
  const actorAssigns = m.init.assigns.filter((i) => actorVars.has(i.variable));
  const opNeeded = bindsNeededBy(m.init.binds, opAssigns);
  const actorNeeded = bindsNeededBy(m.init.binds, actorAssigns);
  const actorOnly = (b: Binding): boolean => actorNeeded.has(b.name) && !opNeeded.has(b.name);
  const generatedOps = operationRoots((m.operations ?? []).filter((o) => o.modelOnly === undefined));
  const modelOps = operationRoots((m.operations ?? []).filter((o) => o.modelOnly !== undefined));
  return {
    op: {
      exprs: [
        ...m.invariants.map((i) => i.formula).filter((f) => !readsActorState(f)),
        ...bindExprs(m.init.binds.filter((b) => !actorOnly(b))),
        ...opAssigns.map((i) => i.value),
        ...generatedOps.exprs,
        ...m.actions.filter((a) => a.actor === undefined).flatMap((a) => [...bindExprs(a.binds), ...stepExprs(a.steps), ...responseExprs(a)]),
      ],
      names: [...m.publicFns, ...m.configRules.flatMap((r) => [r.const, r.fn])],
      types: [...m.vars.filter((v) => !actorVars.has(v.name)).map((v) => v.ty), ...generatedOps.types, ...m.actions.flatMap(responseTypes)],
    },
    checkOnly: {
      exprs: [
        ...[...m.invariants, ...m.reaches].map((p) => p.formula).filter(readsActorState),
        ...bindExprs(m.init.binds.filter(actorOnly)),
        ...actorAssigns.map((i) => i.value),
        ...modelOps.exprs,
        ...actorExprs(m),
      ],
      names: actors.flatMap((a) => [...a.innate, ...a.computes]),
      types: [...m.vars.filter((v) => actorVars.has(v.name)).map((v) => v.ty), ...modelOps.types],
    },
  };
};

type Sites = {
  readonly fn: (name: Ident) => ConstraintSite;
  readonly const: (name: Ident) => ConstraintSite;
  readonly extern: (name: Ident) => ConstraintSite;
  readonly type: (name: TypeName) => ConstraintSite;
};

const sitesOf = (m: Module): Sites => {
  const roots = rootsOf(m);
  const byCheck = referencesFrom(m, roots.checkOnly, { abstractions: true });
  const generated: Roots = { ...roots.op, names: [...roots.op.names, ...m.ruleSets.map((r) => r.fn)] };
  const direct = referencesFrom(m, generated, { abstractions: true });
  const constNames = m.consts.map((c) => c.name);
  const unused = constNames.filter((n) => !byCheck.names.has(n) && !direct.names.has(n));
  const byOp = referencesFrom(m, { ...generated, names: [...generated.names, ...unused] }, { abstractions: true });
  const checkOnly = (name: Ident): boolean => byCheck.names.has(name) && !byOp.names.has(name);
  const applied = referencesFrom(
    m,
    { ...roots.op, names: [...roots.op.names, ...constNames.filter((n) => !checkOnly(n))] },
    { abstractions: false },
  );
  return {
    fn: (name) => (applied.names.has(name) ? "rule" : byCheck.names.has(name) ? "checkOnly" : "unreached"),
    const: (name) => (checkOnly(name) ? "checkOnly" : "constant"),
    extern: (name) => (checkOnly(name) ? "checkOnly" : "extern"),
    type: (name) => (byCheck.types.has(name) && !byOp.types.has(name) ? "checkOnly" : "type"),
  };
};

export const collectConstraints = (m: Module): readonly ConstraintUse[] => collectUses(m, sitesOf(m));

const actorConditions = (m: Module): readonly ConstraintUse[] => [
  ...(m.actorActions ?? []).flatMap((a) =>
    conditionsIn(`登場人物のアクション ${a.name}`, "checkOnly", [
      ...bindExprs(a.binds),
      ...stepExprs(a.steps),
      ...(a.exchange === undefined ? [] : [a.exchange.request, ...stepExprs(a.exchange.steps)]),
    ])),
  ...(m.exposures ?? []).flatMap((e) => conditionsIn(`露出 ${e.name}`, "checkOnly", [...bindExprs(e.binds), ...stepExprs(e.steps)])),
];

const collectUses = (m: Module, sites: Sites): readonly ConstraintUse[] => [
  ...m.types.flatMap((t): readonly ConstraintUse[] =>
    (t.kind === "string" || t.kind === "uri" || t.kind === "bytes" || t.kind === "duration") && t.constraint !== undefined
      ? [{ meta: t.constraint, kind: "type", host: `型 ${t.name}`, site: sites.type(t.name) }]
      : []),
  ...m.externs.map((e): ConstraintUse => ({ meta: e.constraint, kind: "computation", host: `外部関数 ${e.name}`, site: sites.extern(e.name) })),
  ...m.consts.flatMap((c): readonly ConstraintUse[] =>
    c.constraint === undefined ? [] : [{ meta: c.constraint, kind: "constant", host: `定数 ${c.name}`, site: sites.const(c.name) }]),
  ...m.consts.flatMap((c) => conditionsIn(`定数 ${c.name}`, sites.const(c.name), [c.value])),
  ...m.fns.flatMap((f) => conditionsIn(`関数 ${f.name}`, sites.fn(f.name), [f.body])),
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
  ...m.actions.filter((a) => a.actor === undefined).flatMap((a) => conditionsIn(`アクション ${a.name}`, "action", [...bindExprs(a.binds), ...stepExprs(a.steps), ...responseExprs(a)])),
];
