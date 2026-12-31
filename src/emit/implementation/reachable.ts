import type { ActionDef, ActionStep, Expr, Module, Ty } from "../../ir/ir.ts";
import type { Ident, TypeName } from "../../ir/name.ts";
import { walkExpr } from "../../ir/transform.ts";

export type Reachable = {
  readonly fns: ReadonlySet<Ident>;
  readonly externs: ReadonlySet<Ident>;
  readonly consts: ReadonlySet<Ident>;
  readonly types: ReadonlySet<TypeName>;
  readonly historyVars: readonly Ident[];
};

type Assignment = { readonly variable: Ident; readonly value: Expr };
type Flow = { readonly assigns: readonly Assignment[]; readonly others: readonly Expr[] };

const flowOfSteps = (steps: readonly ActionStep[]): Flow => {
  const assigns: Assignment[] = [];
  const others: Expr[] = [];
  for (const s of steps) {
    if (s.kind === "assign") assigns.push(s);
    else if (s.kind === "require") others.push(s.cond);
    else {
      others.push(s.scrutinee);
      for (const b of s.branches) {
        const inner = flowOfSteps(b.steps);
        assigns.push(...inner.assigns);
        others.push(...inner.others);
      }
    }
  }
  return { assigns, others };
};

export const isImplemented = (a: ActionDef): boolean => a.attacker !== true && a.actor === undefined;

const flowOf = (m: Module): Flow => {
  const actions = m.actions.filter(isImplemented);
  const flows = actions.map((a) => flowOfSteps(a.steps));
  return {
    assigns: flows.flatMap((f) => f.assigns),
    others: [
      ...actions.flatMap((a) => a.binds.map((b) => (b.kind === "pick" ? b.from : b.value))),
      ...flows.flatMap((f) => f.others),
    ],
  };
};

const refsOf = (e: Expr): ReadonlySet<Ident> => {
  const found = new Set<Ident>();
  walkExpr(e, (x) => {
    if (x.kind === "ref") found.add(x.name);
  });
  return found;
};

// 規則の入力にも条件にもならず、履歴の更新だけに使う状態変数
const historyVarsIn = (m: Module, flow: Flow): ReadonlySet<Ident> => {
  const history = new Set(m.vars.map((v) => v.name));
  const keep = (e: Expr): boolean => [...refsOf(e)].map((name) => history.delete(name)).some((x) => x);
  for (const e of flow.others) keep(e);
  let changed = true;
  while (changed) changed = flow.assigns.filter((a) => !history.has(a.variable)).map((a) => keep(a.value)).some((x) => x);
  return history;
};

const typesIn = (t: Ty): readonly TypeName[] => {
  switch (t.kind) {
    case "bool":
    case "int":
      return [];
    case "named":
      return [t.name];
    case "set":
    case "list":
      return typesIn(t.elem);
    case "map":
      return [...typesIn(t.key), ...typesIn(t.value)];
    case "option":
      return typesIn(t.inner);
    case "result":
      return [...typesIn(t.ok), ...typesIn(t.err)];
  }
};

const typesOfExpr = (e: Expr): readonly TypeName[] => {
  switch (e.kind) {
    case "idLit":
    case "enumLit":
    case "strLit":
    case "durationLit":
    case "record":
    case "variant":
    case "representatives":
      return [e.type];
    case "some":
    case "none":
      return typesIn(e.inner);
    case "ok":
    case "err":
      return [...typesIn(e.okTy), ...typesIn(e.errTy)];
    case "match":
      return typesIn(e.scrutineeTy);
    case "setLit":
    case "listLit":
      return typesIn(e.elem);
    case "split":
      return [e.into];
    case "mapLit":
      return [...typesIn(e.key), ...typesIn(e.value)];
    default:
      return [];
  }
};

export const historyVarsOf = (m: Module): ReadonlySet<Ident> => historyVarsIn(m, flowOf(m));

export const reachableOf = (m: Module): Reachable => {
  const flow = flowOf(m);
  const history = historyVarsIn(m, flow);
  const fnDefs = new Map(m.fns.map((f) => [f.name, f]));
  const externDefs = new Map(m.externs.map((x) => [x.name, x]));
  const constDefs = new Map(m.consts.map((c) => [c.name, c]));
  const typeDefs = new Map(m.types.map((t) => [t.name, t]));
  const fns = new Set<Ident>();
  const externs = new Set<Ident>();
  const consts = new Set<Ident>();
  const types = new Set<TypeName>();

  const visitType = (name: TypeName): void => {
    if (types.has(name)) return;
    types.add(name);
    const d = typeDefs.get(name);
    if (d?.kind === "record") for (const f of d.fields) typesIn(f.ty).forEach(visitType);
    if (d?.kind === "sum") for (const v of d.variants) if (v.payload !== undefined) typesIn(v.payload).forEach(visitType);
  };
  const visitTy = (t: Ty): void => typesIn(t).forEach(visitType);
  const visitCall = (name: Ident): void => {
    const extern = externDefs.get(name);
    if (extern !== undefined && !externs.has(name)) {
      externs.add(name);
      for (const p of extern.params) visitTy(p.ty);
      visitTy(extern.returns);
      if (extern.failure !== undefined) visitTy(extern.failure);
    }
    const fn = fnDefs.get(name);
    if (fn === undefined || fns.has(name)) return;
    fns.add(name);
    for (const p of fn.params) visitTy(p.ty);
    visitTy(fn.returns);
    visitExpr(fn.body);
  };
  const visitExpr = (root: Expr): void =>
    walkExpr(root, (e) => {
      typesOfExpr(e).forEach(visitType);
      if (e.kind === "call") visitCall(e.fn);
      if (e.kind !== "ref" || consts.has(e.name)) return;
      const c = constDefs.get(e.name);
      if (c === undefined) return;
      consts.add(e.name);
      visitTy(c.ty);
      visitExpr(c.value);
    });

  const callsIn = (root: Expr): void =>
    walkExpr(root, (e) => {
      if (e.kind === "call") visitCall(e.fn);
    });
  for (const e of flow.others) callsIn(e);
  for (const a of flow.assigns) if (!history.has(a.variable)) callsIn(a.value);
  for (const name of m.publicFns) visitCall(name);
  for (const r of m.ruleSets) visitCall(r.fn);

  return { fns, externs, consts, types, historyVars: m.vars.map((v) => v.name).filter((v) => history.has(v)) };
};
