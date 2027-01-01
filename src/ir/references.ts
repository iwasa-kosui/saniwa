import type { Expr, Module, Ty } from "./ir.ts";
import type { Ident, TypeName } from "./name.ts";
import { walkScopedExpr } from "./scoped.ts";
import type { Bound } from "./scoped.ts";

export const typesIn = (t: Ty): readonly TypeName[] => {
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

export const typesOfExpr = (e: Expr): readonly TypeName[] => {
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
    case "join":
      return [e.into];
    case "mapLit":
      return [...typesIn(e.key), ...typesIn(e.value)];
    default:
      return [];
  }
};

export type Roots = {
  readonly exprs: readonly Expr[];
  readonly names: readonly Ident[];
  readonly types: readonly Ty[];
};

export type References = { readonly names: ReadonlySet<Ident>; readonly types: ReadonlySet<TypeName> };

export const referencesFrom = (m: Module, roots: Roots, options: { readonly abstractions: boolean }): References => {
  const fns = new Map(m.fns.map((f) => [f.name, f]));
  const externs = new Map(m.externs.map((x) => [x.name, x]));
  const consts = new Map(m.consts.map((c) => [c.name, c]));
  const decls = new Map(m.types.map((t) => [t.name, t]));
  const abstractions = new Map(options.abstractions ? m.fnAbstractions.map((a) => [a.fn, a]) : []);
  const names = new Set<Ident>();
  const types = new Set<TypeName>();
  const queue: { readonly expr: Expr; readonly bound: Bound }[] = roots.exprs.map((expr) => ({ expr, bound: new Set() }));

  const enterType = (name: TypeName): void => {
    if (types.has(name)) return;
    types.add(name);
    const d = decls.get(name);
    if (d?.kind === "record") for (const f of d.fields) enterTy(f.ty);
    if (d?.kind === "sum") for (const v of d.variants) if (v.payload !== undefined) enterTy(v.payload);
  };
  const enterTy = (t: Ty): void => typesIn(t).forEach(enterType);
  const enterName = (name: Ident): void => {
    if (names.has(name)) return;
    names.add(name);
    const c = consts.get(name);
    if (c !== undefined) {
      enterTy(c.ty);
      queue.push({ expr: c.value, bound: new Set() });
    }
    const x = externs.get(name);
    if (x !== undefined) [...x.params.map((p) => p.ty), x.returns, ...(x.failure === undefined ? [] : [x.failure])].forEach(enterTy);
    const f = fns.get(name);
    if (f === undefined) return;
    [...f.params.map((p) => p.ty), f.returns].forEach(enterTy);
    const bound: Bound = new Set(f.params.map((p) => p.name));
    queue.push({ expr: f.body, bound });
    const abstraction = abstractions.get(name);
    if (abstraction !== undefined) queue.push({ expr: abstraction.body, bound });
  };

  roots.types.forEach(enterTy);
  roots.names.forEach(enterName);
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    walkScopedExpr(next.expr, next.bound, (e, bound) => {
      typesOfExpr(e).forEach(enterType);
      if (e.kind === "call") enterName(e.fn);
      if (e.kind === "ref" && !bound.has(e.name) && consts.has(e.name)) enterName(e.name);
    });
  }
  return { names, types };
};
