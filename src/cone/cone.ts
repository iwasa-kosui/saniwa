import type { ActionBranch, ActionDef, ActionStep, Expr, Module } from "../ir/ir.ts";
import { Ident } from "../ir/name.ts";
import { Result } from "../result.ts";
import { bindingExpr, Definitions, stepExprs } from "./definitions.ts";

export type ConeTarget = {
  readonly invariants: readonly Ident[];
  readonly reaches: readonly Ident[];
};

export type ConeError =
  | { readonly kind: "unknownInvariant"; readonly name: Ident }
  | { readonly kind: "unknownReach"; readonly name: Ident }
  | { readonly kind: "emptyCone" }
  | { readonly kind: "invalidName"; readonly text: string };

export type Removed = {
  readonly vars: readonly Ident[];
  readonly actions: readonly Ident[];
  readonly consts: readonly Ident[];
  readonly fns: readonly Ident[];
  readonly bindings: number;
};

export type Reduction = {
  readonly module: Module;
  readonly vars: readonly Ident[];
  readonly removed: Removed;
};

type ActionPlan = {
  readonly action: ActionDef;
  readonly reads: ReadonlySet<Ident>;
};

const assignsInto = (steps: readonly ActionStep[], cone: ReadonlySet<Ident>): boolean =>
  steps.some((s) => {
    switch (s.kind) {
      case "require":
        return false;
      case "assign":
        return cone.has(s.variable);
      case "match":
        return s.branches.some((b) => assignsInto(b.steps, cone));
    }
  });

const withSteps = (b: ActionBranch, steps: readonly ActionStep[]): ActionBranch =>
  b.binder === undefined ? { variant: b.variant, steps } : { variant: b.variant, binder: b.binder, steps };

const pruneSteps = (steps: readonly ActionStep[], cone: ReadonlySet<Ident>): readonly ActionStep[] =>
  steps.flatMap((s): readonly ActionStep[] => {
    switch (s.kind) {
      case "require":
        return [s];
      case "assign":
        return cone.has(s.variable) ? [s] : [];
      case "match": {
        const branches = s.branches.map((b) => withSteps(b, pruneSteps(b.steps, cone)));
        return branches.every((b) => b.steps.length === 0)
          ? []
          : [{ kind: "match", scrutinee: s.scrutinee, scrutineeTy: s.scrutineeTy, branches }];
      }
    }
  });

const planAction = (d: Definitions, a: ActionDef, cone: ReadonlySet<Ident>): ActionPlan | undefined => {
  if (!assignsInto(a.steps, cone)) return undefined;
  const steps = pruneSteps(a.steps, cone);
  const binds = Definitions.keepBindings(d, a.binds, stepExprs(steps));
  const reads = Definitions.uses(d, [...stepExprs(steps), ...binds.map(bindingExpr)]).vars;
  return { action: { ...a, binds, steps }, reads };
};

const stutterBase = "stutter";
const generatedNames: readonly string[] = ["init", "step", "allInvariants"];

const topLevelNames = (m: Module): ReadonlySet<string> =>
  new Set<string>([
    ...generatedNames,
    ...m.types.map((t) => t.name),
    ...m.externs.map((e) => e.name),
    ...m.consts.map((c) => c.name),
    ...m.fns.map((f) => f.name),
    ...m.vars.map((v) => v.name),
    ...m.actions.map((a) => a.name),
    ...m.invariants.map((i) => i.name),
    ...m.reaches.map((r) => r.name),
  ]);

const stutterAction = (m: Module): Result<ActionDef, ConeError> => {
  const existing = m.actions.find((a) => a.steps.length === 0 && a.binds.length === 0);
  if (existing !== undefined) return Result.ok(existing);
  const taken = topLevelNames(m);
  for (let n = 0; n <= taken.size; n += 1) {
    const text = n === 0 ? stutterBase : `${stutterBase}${n}`;
    if (taken.has(text)) continue;
    const name = Ident.parse(text);
    if (!name.ok) return Result.err({ kind: "invalidName", text: name.error.text });
    return Result.ok({ name: name.value, summary: "錐の中の状態変数を変えない (縮約で他のアクションがすべて除かれたときに補う)", binds: [], steps: [] });
  }
  return Result.err({ kind: "invalidName", text: stutterBase });
};

const targetFormulas = (m: Module, target: ConeTarget): Result<readonly Expr[], ConeError> => {
  const formulas: Expr[] = [];
  for (const name of target.invariants) {
    const found = m.invariants.find((i) => i.name === name);
    if (found === undefined) return Result.err({ kind: "unknownInvariant", name });
    formulas.push(found.formula);
  }
  for (const name of target.reaches) {
    const found = m.reaches.find((r) => r.name === name);
    if (found === undefined) return Result.err({ kind: "unknownReach", name });
    formulas.push(found.formula);
  }
  return Result.ok(formulas);
};

const closeOver = (d: Definitions, m: Module, start: ReadonlySet<Ident>): ReadonlySet<Ident> => {
  let cone = start;
  for (;;) {
    const grown = new Set(cone);
    for (const a of m.actions) {
      const plan = planAction(d, a, cone);
      if (plan !== undefined) for (const v of plan.reads) grown.add(v);
    }
    if (grown.size === cone.size) return cone;
    cone = grown;
  }
};

const coneOf = (m: Module, target: ConeTarget): Result<ReadonlySet<Ident>, ConeError> => {
  const formulas = targetFormulas(m, target);
  if (!formulas.ok) return formulas;
  const d = Definitions.of(m);
  return Result.ok(closeOver(d, m, Definitions.uses(d, formulas.value).vars));
};

const bindingCount = (m: Module): number =>
  m.init.binds.length + m.actions.reduce((n, a) => n + a.binds.length, 0);

const reduce = (m: Module, target: ConeTarget): Result<Reduction, ConeError> => {
  const formulas = targetFormulas(m, target);
  if (!formulas.ok) return formulas;
  const d = Definitions.of(m);
  const cone = closeOver(d, m, Definitions.uses(d, formulas.value).vars);
  if (cone.size === 0) return Result.err({ kind: "emptyCone" });

  const planned = m.actions.flatMap((a) => {
    const plan = planAction(d, a, cone);
    return plan === undefined ? [] : [plan.action];
  });
  const stutter = planned.length === 0 ? stutterAction(m) : Result.ok(undefined);
  if (!stutter.ok) return stutter;
  const plans = stutter.value === undefined ? planned : [stutter.value];
  const assigns = m.init.assigns.filter((i) => cone.has(i.variable));
  const initBinds = Definitions.keepBindings(d, m.init.binds, assigns.map((i) => i.value));

  const used = Definitions.uses(d, [
    ...formulas.value,
    ...plans.flatMap((a) => [...stepExprs(a.steps), ...a.binds.map(bindingExpr)]),
    ...assigns.map((i) => i.value),
    ...initBinds.map(bindingExpr),
  ]);

  // 展開前の定義は、縮約で除いた状態変数を参照することがある
  const { actors: _actors, operations: _operations, actorActions: _actorActions, exposures: _exposures, ...expanded } = m;
  const module: Module = {
    ...expanded,
    consts: m.consts.filter((c) => used.consts.has(c.name)),
    fns: m.fns.filter((f) => used.fns.has(f.name)),
    publicFns: m.publicFns.filter((name) => used.fns.has(name)),
    ruleSets: m.ruleSets.filter((rs) => used.fns.has(rs.fn)),
    configRules: m.configRules.filter((r) => used.fns.has(r.fn) && used.consts.has(r.const)),
    vars: m.vars.filter((v) => cone.has(v.name)),
    init: { binds: initBinds, assigns },
    // 応答は実装にだけ生成するため、Quint には渡さない
    actions: plans.map(({ actor: _actor, response: _response, ...action }) => action),
    invariants: m.invariants.filter((i) => target.invariants.includes(i.name)),
    reaches: m.reaches.filter((r) => target.reaches.includes(r.name)),
    fnAbstractions: m.fnAbstractions.filter((a) => used.fns.has(a.fn)),
    scopes: [],
  };
  return Result.ok({
    module,
    vars: module.vars.map((v) => v.name),
    removed: {
      vars: m.vars.filter((v) => !cone.has(v.name)).map((v) => v.name),
      actions: m.actions.filter((a) => !plans.some((p) => p.name === a.name)).map((a) => a.name),
      consts: m.consts.filter((c) => !used.consts.has(c.name)).map((c) => c.name),
      fns: m.fns.filter((f) => !used.fns.has(f.name)).map((f) => f.name),
      bindings: bindingCount(m) - bindingCount(module),
    },
  });
};

export const Cone = { of: coneOf, reduce } as const;

export type NamedCone = { readonly name: string; readonly vars: ReadonlySet<Ident> };

const unionOf = (a: ReadonlySet<Ident>, b: ReadonlySet<Ident>): ReadonlySet<Ident> => new Set([...a, ...b]);

const distance = (a: ReadonlySet<Ident>, b: ReadonlySet<Ident>): number =>
  [...a].filter((v) => !b.has(v)).length + [...b].filter((v) => !a.has(v)).length;

export const groupByCone = (cones: readonly NamedCone[], slack: number): readonly (readonly string[])[] => {
  const groups: { readonly names: readonly string[]; readonly vars: ReadonlySet<Ident> }[] = [];
  const ordered = [...cones].sort((a, b) => b.vars.size - a.vars.size);
  for (const c of ordered) {
    const index = groups.findIndex((g) => distance(g.vars, c.vars) <= slack);
    const g = groups[index];
    if (g === undefined) groups.push({ names: [c.name], vars: c.vars });
    else groups[index] = { names: [...g.names, c.name], vars: unionOf(g.vars, c.vars) };
  }
  return groups.map((g) => cones.map((c) => c.name).filter((n) => g.names.includes(n)));
};
