import { Ty } from "../ir/ir.ts";
import type { Expr, Module, Ty as TyType, TypeDecl } from "../ir/ir.ts";
import type { Ident, TypeName } from "../ir/name.ts";

export type TypeEnv = ReadonlyMap<Ident, TyType>;

type Signature = { readonly params: readonly TyType[]; readonly returns: TyType };

export type Typer = {
  readonly decls: ReadonlyMap<TypeName, TypeDecl>;
  readonly vars: ReadonlyMap<Ident, TyType>;
  readonly consts: ReadonlyMap<Ident, TyType>;
  readonly signatures: ReadonlyMap<Ident, Signature>;
};

const extend = (env: TypeEnv, name: Ident, t: TyType | undefined): TypeEnv =>
  t === undefined ? env : new Map([...env, [name, t]]);

const elemOf = (t: TyType | undefined): TyType | undefined => (t?.kind === "set" || t?.kind === "list" ? t.elem : undefined);

const variantsOf = (typer: Typer, t: TyType | undefined): ReadonlyMap<string, TyType | undefined> | undefined => {
  switch (t?.kind) {
    case "option":
      return new Map<string, TyType | undefined>([["Some", t.inner], ["None", undefined]]);
    case "result":
      return new Map<string, TyType | undefined>([["Ok", t.ok], ["Err", t.err]]);
    case "named": {
      const d = typer.decls.get(t.name);
      if (d?.kind === "enum") return new Map(d.members.map((x): [string, TyType | undefined] => [x, undefined]));
      if (d?.kind === "sum") return new Map(d.variants.map((v): [string, TyType | undefined] => [v.name, v.payload]));
      return undefined;
    }
    default:
      return undefined;
  }
};

const typeOf = (typer: Typer, e: Expr, env: TypeEnv): TyType | undefined => {
  const go = (x: Expr, scope: TypeEnv = env): TyType | undefined => typeOf(typer, x, scope);
  switch (e.kind) {
    case "bool":
      return Ty.bool;
    case "int":
    case "durationSeconds":
      return Ty.int;
    case "idLit":
    case "enumLit":
    case "strLit":
    case "durationLit":
    case "record":
    case "variant":
      return Ty.named(e.type);
    case "ref":
      return env.get(e.name) ?? typer.consts.get(e.name) ?? typer.vars.get(e.name);
    case "field": {
      const t = go(e.target);
      const d = t?.kind === "named" ? typer.decls.get(t.name) : undefined;
      return d?.kind === "record" ? d.fields.find((f) => f.name === e.name)?.ty : undefined;
    }
    case "with":
      return go(e.target);
    case "constraint":
      return Ty.bool;
    case "some":
    case "none":
      return Ty.option(e.inner);
    case "ok":
    case "err":
      return Ty.result(e.okTy, e.errTy);
    case "not":
    case "contains":
      return Ty.bool;
    case "binary":
      return e.op === "add" || e.op === "sub" ? Ty.int : Ty.bool;
    case "if":
      return go(e.whenTrue) ?? go(e.whenFalse);
    case "match": {
      const variants = variantsOf(typer, go(e.scrutinee));
      for (const b of e.branches) {
        const scope = b.binder === undefined ? env : extend(env, b.binder, variants?.get(b.variant));
        const t = go(b.body, scope);
        if (t !== undefined) return t;
      }
      return undefined;
    }
    case "let":
      return go(e.body, extend(env, e.name, go(e.value)));
    case "call":
      return typer.signatures.get(e.fn)?.returns;
    case "setLit":
      return Ty.set(e.elem);
    case "listLit":
      return Ty.list(e.elem);
    case "union":
    case "exclude":
      return go(e.left) ?? go(e.right);
    case "size":
      return Ty.int;
    case "quantify": {
      const set = go(e.set);
      if (e.op === "filter") return set;
      if (e.op === "exists" || e.op === "forall") return Ty.bool;
      const body = go(e.body, extend(env, e.param, elemOf(set)));
      return body === undefined ? undefined : Ty.set(body);
    }
    case "fold":
    case "listFold":
      return go(e.init);
    case "split":
      return Ty.list(Ty.named(e.into));
    case "join":
      return Ty.named(e.into);
    case "listFilter":
      return go(e.list);
    case "mapLit":
      return Ty.map(e.key, e.value);
    case "mapBy": {
      const elem = elemOf(go(e.set));
      const body = go(e.body, extend(env, e.param, elem));
      return elem === undefined || body === undefined ? undefined : Ty.map(elem, body);
    }
    case "mapGet": {
      const t = go(e.map);
      return t?.kind === "map" ? t.value : undefined;
    }
    case "mapPut":
      return go(e.map);
    case "mapKeys": {
      const t = go(e.map);
      return t?.kind === "map" ? Ty.set(t.key) : undefined;
    }
    case "representatives":
      return Ty.set(Ty.named(e.type));
  }
};

const recordsIn = (typer: Typer, t: TyType, found: Set<TypeName>): void => {
  switch (t.kind) {
    case "bool":
    case "int":
      return;
    case "named": {
      if (found.has(t.name)) return;
      const d = typer.decls.get(t.name);
      if (d?.kind === "record") {
        found.add(t.name);
        for (const f of d.fields) recordsIn(typer, f.ty, found);
      } else if (d?.kind === "sum") {
        for (const v of d.variants) if (v.payload !== undefined) recordsIn(typer, v.payload, found);
      }
      return;
    }
    case "set":
    case "list":
      recordsIn(typer, t.elem, found);
      return;
    case "map":
      recordsIn(typer, t.key, found);
      recordsIn(typer, t.value, found);
      return;
    case "option":
      recordsIn(typer, t.inner, found);
      return;
    case "result":
      recordsIn(typer, t.ok, found);
      recordsIn(typer, t.err, found);
      return;
  }
};

export const Typer = {
  of: (m: Module): Typer => ({
    decls: new Map(m.types.map((t): [TypeName, TypeDecl] => [t.name, t])),
    vars: new Map(m.vars.map((v): [Ident, TyType] => [v.name, v.ty])),
    consts: new Map(m.consts.map((c): [Ident, TyType] => [c.name, c.ty])),
    signatures: new Map<Ident, Signature>([
      ...m.externs.map((x): [Ident, Signature] => [
        x.name,
        { params: x.params.map((p) => p.ty), returns: x.failure === undefined ? x.returns : Ty.result(x.returns, x.failure) },
      ]),
      ...m.fns.map((f): [Ident, Signature] => [f.name, { params: f.params.map((p) => p.ty), returns: f.returns }]),
    ]),
  }),

  typeOf,
  variantsOf,
  elemOf,
  extend,

  recordsIn: (typer: Typer, t: TyType): ReadonlySet<TypeName> => {
    const found = new Set<TypeName>();
    recordsIn(typer, t, found);
    return found;
  },
};
