import type {
  ActionBranch,
  ActionDef,
  ActionStep,
  ActorActionDef,
  ActorDecl,
  ActorKind,
  Binding,
  Charset,
  Format,
  ConfigRule,
  ConstDef,
  Exchange,
  ExposeDef,
  Expr,
  ExternContract,
  ExternDecl,
  FieldDecl,
  FnAbstraction,
  FnDef,
  InitAssign,
  InvariantDef,
  MapEntry,
  MatchBranch,
  Module,
  OperationDef,
  Param,
  ReachDef,
  ReachEvidence,
  Representative,
  ResponseDef,
  RuleDecl,
  RuleSeverity,
  RuleSetDef,
  ScopeDef,
  ScopeValue,
  TypeAbstraction,
  TypeDecl,
  VarDecl,
  VariantDecl,
} from "../ir/ir.ts";
import { expandActorAction, expandExposure } from "../ir/expand.ts";
import { Ty } from "../ir/ir.ts";
import { ConstraintId, ContractClauseId, DecisionId, DocumentId, Ident, IdValue, RequirementId, RuntimeKey, SectionRef, TypeName, VariantName, VectorFile } from "../ir/name.ts";
import type { NameError } from "../ir/name.ts";
import type {
  ApplicabilityDef,
  Basis,
  BasisItem,
  ConstraintMeta,
  DecisionDef,
  DocumentDef,
  KeywordNotice,
  Lack,
  NotAppliedDef,
  RequirementDef,
  SourceDef,
  StatementDef,
  UnaddressedDef,
} from "../ir/provenance.ts";
import { Keyword } from "../ir/provenance.ts";
import type { Result } from "../result.ts";

export class ModelDefinitionError extends Error {}

const unwrap = <T>(r: Result<T, NameError>): T => {
  if (!r.ok) throw new ModelDefinitionError(`${r.error.category}が不正です: ${r.error.text}`);
  return r.value;
};

const ident = (s: string): Ident => unwrap(Ident.parse(s));
const typeName = (s: string): TypeName => unwrap(TypeName.parse(s));
const variantName = (s: string): VariantName => unwrap(VariantName.parse(s));

export interface BoolD { readonly tag: "bool" }
export interface IntD { readonly tag: "int" }
export interface UnitD { readonly tag: "unit" }
export interface IdD<N extends string> { readonly tag: "id"; readonly name: N }
export interface EnumD<N extends string, M extends string> { readonly tag: "enum"; readonly name: N; readonly members: M }
export interface RecD<N extends string, F> { readonly tag: "record"; readonly name: N; readonly fields: F }
export interface SumD<N extends string, V> { readonly tag: "sum"; readonly name: N; readonly cases: V }
export interface StrD<N extends string> { readonly tag: "string"; readonly name: N }
export interface BytesD<N extends string> { readonly tag: "bytes"; readonly name: N }
export interface UriD<N extends string> { readonly tag: "uri"; readonly name: N }
export interface DurD<N extends string> { readonly tag: "duration"; readonly name: N }
export interface SetD<E> { readonly tag: "set"; readonly elem: E }
export interface ListD<E> { readonly tag: "list"; readonly elem: E }
export interface MapD<K, V> { readonly tag: "map"; readonly key: K; readonly value: V }
export interface OptD<I> { readonly tag: "option"; readonly inner: I }
export interface ResD<O, E> { readonly tag: "result"; readonly ok: O; readonly err: E }

export type Raw =
  | { readonly kind: "scalar" }
  | { readonly kind: "unit" }
  | { readonly kind: "enum"; readonly name: TypeName }
  | { readonly kind: "record"; readonly name: TypeName; readonly fields: ReadonlyMap<string, RawT> }
  | { readonly kind: "sum"; readonly name: TypeName; readonly cases: ReadonlyMap<string, RawT> }
  | { readonly kind: "set"; readonly elem: RawT }
  | { readonly kind: "list"; readonly elem: RawT }
  | { readonly kind: "map"; readonly key: RawT; readonly value: RawT }
  | { readonly kind: "option"; readonly inner: RawT }
  | { readonly kind: "result"; readonly ok: RawT; readonly err: RawT };

export interface RawT {
  readonly ty: Ty;
  readonly raw: Raw;
}

export class T<D> implements RawT {
  readonly _d?: D;
  readonly ty: Ty;
  readonly raw: Raw;
  constructor(ty: Ty, raw: Raw) {
    this.ty = ty;
    this.raw = raw;
  }
}

export class NamedT<D> extends T<D> implements Declared {
  readonly decl: TypeDecl;
  readonly name: TypeName;
  constructor(decl: TypeDecl, name: TypeName, raw: Raw) {
    super(Ty.named(name), raw);
    this.decl = decl;
    this.name = name;
  }
}

export interface Declared {
  readonly decl: TypeDecl;
}

const unreachable = (what: string): never => {
  throw new ModelDefinitionError(`DSL の内部の型情報が一致しません: ${what}`);
};

const rawSet = (t: RawT): RawT => (t.raw.kind === "set" ? t.raw.elem : unreachable("Set ではありません"));
const rawList = (t: RawT): RawT => (t.raw.kind === "list" ? t.raw.elem : unreachable("List ではありません"));
const rawMap = (t: RawT): { readonly key: RawT; readonly value: RawT } =>
  t.raw.kind === "map" ? t.raw : unreachable("Map ではありません");
const rawField = (t: RawT, name: string): RawT => {
  if (t.raw.kind !== "record") return unreachable("レコードではありません");
  return t.raw.fields.get(name) ?? unreachable(`フィールド ${name} がありません`);
};

export const boolT = new T<BoolD>(Ty.bool, { kind: "scalar" });
export const intT = new T<IntD>(Ty.int, { kind: "scalar" });
export const unitT = new T<UnitD>(Ty.bool, { kind: "unit" });

type PlainArm<I, R> = { readonly binder: string; readonly fn: (x: X<I>) => R; readonly constraint?: never };
type ArmOf<I, R> = { readonly binder: string; readonly fn: (x: X<I>) => R; readonly constraint?: ConstraintSpec };
export const arm = <I, R>(binder: string, fn: (x: X<I>) => R): PlainArm<I, R> => ({ binder, fn });

export interface JustifiedThunk<R> {
  readonly thunk: () => R;
  readonly constraint: ConstraintSpec;
}

const isJustifiedThunk = (x: unknown): x is JustifiedThunk<unknown> =>
  typeof x === "object" && x !== null && "thunk" in x && "constraint" in x && typeof x.thunk === "function";

export function because<I, R>(spec: ConstraintSpec, a: ArmOf<I, R>): ArmOf<I, R>;
export function because<R>(spec: ConstraintSpec, a: () => R): JustifiedThunk<R>;
export function because<I, R>(spec: ConstraintSpec, a: ArmOf<I, R> | (() => R)): ArmOf<I, R> | JustifiedThunk<R> {
  return typeof a === "function" ? { thunk: a, constraint: spec } : { ...a, constraint: spec };
}

export class X<D> {
  readonly _d?: D;
  readonly expr: Expr;
  readonly t: RawT;
  constructor(expr: Expr, t: RawT) {
    this.expr = expr;
    this.t = t;
  }

  and(this: X<BoolD>, other: X<BoolD>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "and", left: this.expr, right: other.expr }, boolT);
  }
  or(this: X<BoolD>, other: X<BoolD>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "or", left: this.expr, right: other.expr }, boolT);
  }
  implies(this: X<BoolD>, other: X<BoolD>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "implies", left: this.expr, right: other.expr }, boolT);
  }
  not(this: X<BoolD>): X<BoolD> {
    return new X<BoolD>({ kind: "not", operand: this.expr }, boolT);
  }
  eq(other: X<D>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "eq", left: this.expr, right: other.expr }, boolT);
  }
  neq(other: X<D>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "neq", left: this.expr, right: other.expr }, boolT);
  }
  add(this: X<IntD>, other: X<IntD>): X<IntD> {
    return new X<IntD>({ kind: "binary", op: "add", left: this.expr, right: other.expr }, intT);
  }
  sub(this: X<IntD>, other: X<IntD>): X<IntD> {
    return new X<IntD>({ kind: "binary", op: "sub", left: this.expr, right: other.expr }, intT);
  }
  lt(this: X<IntD>, other: X<IntD>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "lt", left: this.expr, right: other.expr }, boolT);
  }
  le(this: X<IntD>, other: X<IntD>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "le", left: this.expr, right: other.expr }, boolT);
  }
  gt(this: X<IntD>, other: X<IntD>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "gt", left: this.expr, right: other.expr }, boolT);
  }
  ge(this: X<IntD>, other: X<IntD>): X<BoolD> {
    return new X<BoolD>({ kind: "binary", op: "ge", left: this.expr, right: other.expr }, boolT);
  }

  get<F, K extends keyof F & string>(this: X<RecD<string, F>>, key: K): X<F[K]> {
    return new X<F[K]>({ kind: "field", target: this.expr, name: ident(key) }, rawField(this.t, key));
  }
  with<N extends string, F>(this: X<RecD<N, F>>, updates: { readonly [K in keyof F]?: X<F[K]> }): X<RecD<N, F>> {
    const fields = Object.entries(updates).flatMap(([name, value]) =>
      value instanceof X ? [{ name: ident(name), value: value.expr }] : []);
    return new X<RecD<N, F>>({ kind: "with", target: this.expr, updates: fields }, this.t);
  }

  contains<E>(this: X<SetD<E>>, item: X<E>): X<BoolD> {
    return new X<BoolD>({ kind: "contains", set: this.expr, item: item.expr }, boolT);
  }
  union<E>(this: X<SetD<E>>, other: X<SetD<E>>): X<SetD<E>> {
    return new X<SetD<E>>({ kind: "union", left: this.expr, right: other.expr }, this.t);
  }
  exclude<E>(this: X<SetD<E>>, other: X<SetD<E>>): X<SetD<E>> {
    return new X<SetD<E>>({ kind: "exclude", left: this.expr, right: other.expr }, this.t);
  }
  size<E>(this: X<SetD<E>>): X<IntD> {
    return new X<IntD>({ kind: "size", set: this.expr }, intT);
  }
  filter<E>(this: X<SetD<E>>, param: string, f: (x: X<E>) => X<BoolD>): X<SetD<E>> {
    const p = ident(param);
    const body = f(new X<E>({ kind: "ref", name: p }, rawSet(this.t)));
    return new X<SetD<E>>({ kind: "quantify", op: "filter", set: this.expr, param: p, body: body.expr }, this.t);
  }
  exists<E>(this: X<SetD<E>>, param: string, f: (x: X<E>) => X<BoolD>): X<BoolD> {
    const p = ident(param);
    const body = f(new X<E>({ kind: "ref", name: p }, rawSet(this.t)));
    return new X<BoolD>({ kind: "quantify", op: "exists", set: this.expr, param: p, body: body.expr }, boolT);
  }
  forall<E>(this: X<SetD<E>>, param: string, f: (x: X<E>) => X<BoolD>): X<BoolD> {
    const p = ident(param);
    const body = f(new X<E>({ kind: "ref", name: p }, rawSet(this.t)));
    return new X<BoolD>({ kind: "quantify", op: "forall", set: this.expr, param: p, body: body.expr }, boolT);
  }
  map<E, R>(this: X<SetD<E>>, param: string, f: (x: X<E>) => X<R>): X<SetD<R>> {
    const p = ident(param);
    const body = f(new X<E>({ kind: "ref", name: p }, rawSet(this.t)));
    return new X<SetD<R>>(
      { kind: "quantify", op: "mapSet", set: this.expr, param: p, body: body.expr },
      new T<SetD<R>>(Ty.set(body.t.ty), { kind: "set", elem: body.t }),
    );
  }
  fold<E, A>(this: X<SetD<E>>, init: X<A>, acc: string, param: string, f: (acc: X<A>, x: X<E>) => X<A>): X<A> {
    const a = ident(acc);
    const p = ident(param);
    const body = f(new X<A>({ kind: "ref", name: a }, init.t), new X<E>({ kind: "ref", name: p }, rawSet(this.t)));
    return new X<A>({ kind: "fold", set: this.expr, init: init.expr, acc: a, param: p, body: body.expr }, init.t);
  }
  mapBy<E, R>(this: X<SetD<E>>, param: string, f: (x: X<E>) => X<R>): X<MapD<E, R>> {
    const p = ident(param);
    const body = f(new X<E>({ kind: "ref", name: p }, rawSet(this.t)));
    return new X<MapD<E, R>>(
      { kind: "mapBy", set: this.expr, param: p, body: body.expr },
      new T<MapD<E, R>>(Ty.map(rawSet(this.t).ty, body.t.ty), { kind: "map", key: rawSet(this.t), value: body.t }),
    );
  }

  listFold<E, A>(this: X<ListD<E>>, init: X<A>, acc: string, param: string, f: (acc: X<A>, x: X<E>) => X<A>): X<A> {
    const a = ident(acc);
    const p = ident(param);
    const body = f(new X<A>({ kind: "ref", name: a }, init.t), new X<E>({ kind: "ref", name: p }, rawList(this.t)));
    return new X<A>({ kind: "listFold", list: this.expr, init: init.expr, acc: a, param: p, body: body.expr }, init.t);
  }

  at<K, V>(this: X<MapD<K, V>>, key: X<K>): X<V> {
    return new X<V>({ kind: "mapGet", map: this.expr, key: key.expr }, rawMap(this.t).value);
  }
  put<K, V>(this: X<MapD<K, V>>, key: X<K>, value: X<V>): X<MapD<K, V>> {
    return new X<MapD<K, V>>({ kind: "mapPut", map: this.expr, key: key.expr, value: value.expr }, this.t);
  }
  keys<K, V>(this: X<MapD<K, V>>): X<SetD<K>> {
    const key = rawMap(this.t).key;
    return new X<SetD<K>>({ kind: "mapKeys", map: this.expr }, new T<SetD<K>>(Ty.set(key.ty), { kind: "set", elem: key }));
  }
  has<K, V>(this: X<MapD<K, V>>, key: X<K>): X<BoolD> {
    return this.keys().contains(key);
  }
}

export const bool = (value: boolean): X<BoolD> => new X<BoolD>({ kind: "bool", value }, boolT);
export const int = (value: number): X<IntD> => new X<IntD>({ kind: "int", value }, intT);
export const ifElse = <R>(cond: X<BoolD>, whenTrue: X<R>, whenFalse: X<R>): X<R> =>
  new X<R>({ kind: "if", cond: cond.expr, whenTrue: whenTrue.expr, whenFalse: whenFalse.expr }, whenTrue.t);
export const letIn = <A, R>(name: string, value: X<A>, f: (x: X<A>) => X<R>): X<R> => {
  const n = ident(name);
  const body = f(new X<A>({ kind: "ref", name: n }, value.t));
  return new X<R>({ kind: "let", name: n, value: value.expr, body: body.expr }, body.t);
};
export const all = (...conds: readonly X<BoolD>[]): X<BoolD> =>
  conds.reduce((acc, c) => acc.and(c), bool(true));
export const any = (...conds: readonly X<BoolD>[]): X<BoolD> =>
  conds.reduce((acc, c) => acc.or(c), bool(false));

export const setOf = <E>(elem: T<E>): T<SetD<E>> => new T<SetD<E>>(Ty.set(elem.ty), { kind: "set", elem });
export const listOf = <E>(elem: T<E>): T<ListD<E>> => new T<ListD<E>>(Ty.list(elem.ty), { kind: "list", elem });
export const mapOf = <K, V>(key: T<K>, value: T<V>): T<MapD<K, V>> =>
  new T<MapD<K, V>>(Ty.map(key.ty, value.ty), { kind: "map", key, value });
export const optionOf = <I>(inner: T<I>): T<OptD<I>> =>
  new T<OptD<I>>(Ty.option(inner.ty), { kind: "option", inner });
export const resultOf = <O, E>(okT: T<O>, errT: T<E>): T<ResD<O, E>> =>
  new T<ResD<O, E>>(Ty.result(okT.ty, errT.ty), { kind: "result", ok: okT, err: errT });

export const setLit = <E>(elem: T<E>, ...items: readonly X<E>[]): X<SetD<E>> =>
  new X<SetD<E>>({ kind: "setLit", elem: elem.ty, items: items.map((i) => i.expr) }, setOf(elem));
export const listLit = <E>(elem: T<E>, ...items: readonly X<E>[]): X<ListD<E>> =>
  new X<ListD<E>>({ kind: "listLit", elem: elem.ty, items: items.map((i) => i.expr) }, listOf(elem));
export const mapLit = <K, V>(key: T<K>, value: T<V>, entries: readonly (readonly [X<K>, X<V>])[]): X<MapD<K, V>> => {
  const es: MapEntry[] = entries.map(([k, v]) => ({ key: k.expr, value: v.expr }));
  return new X<MapD<K, V>>({ kind: "mapLit", key: key.ty, value: value.ty, entries: es }, mapOf(key, value));
};
export const some = <I>(value: X<I>): X<OptD<I>> =>
  new X<OptD<I>>(
    { kind: "some", value: value.expr, inner: value.t.ty },
    new T<OptD<I>>(Ty.option(value.t.ty), { kind: "option", inner: value.t }),
  );
export const none = <I>(inner: T<I>): X<OptD<I>> => new X<OptD<I>>({ kind: "none", inner: inner.ty }, optionOf(inner));
export const ok = <O, E>(value: X<O>, errT: T<E>): X<ResD<O, E>> =>
  new X<ResD<O, E>>(
    { kind: "ok", value: value.expr, okTy: value.t.ty, errTy: errT.ty },
    new T<ResD<O, E>>(Ty.result(value.t.ty, errT.ty), { kind: "result", ok: value.t, err: errT }),
  );
export const err = <O, E>(okT: T<O>, value: X<E>): X<ResD<O, E>> =>
  new X<ResD<O, E>>(
    { kind: "err", value: value.expr, okTy: okT.ty, errTy: value.t.ty },
    new T<ResD<O, E>>(Ty.result(okT.ty, value.t.ty), { kind: "result", ok: okT, err: value.t }),
  );

export class IdType<N extends string> extends NamedT<IdD<N>> {
  lit(value: string): X<IdD<N>> {
    return new X<IdD<N>>({ kind: "idLit", type: this.name, value: unwrap(IdValue.parse(value)) }, this);
  }
  representatives(): X<SetD<IdD<N>>> {
    return new X<SetD<IdD<N>>>({ kind: "representatives", type: this.name }, setOf(this));
  }
}

export const defineId = <const N extends string>(name: N): IdType<N> => {
  const n = typeName(name);
  return new IdType<N>({ kind: "id", name: n }, n, { kind: "scalar" });
};

export class EnumType<N extends string, M extends string> extends NamedT<EnumD<N, M>> {
  of(member: M): X<EnumD<N, M>> {
    return new X<EnumD<N, M>>({ kind: "enumLit", type: this.name, member: variantName(member) }, this);
  }
}

export const defineEnum = <const N extends string, const M extends string>(
  name: N,
  members: readonly M[],
  options: { readonly failureReason?: true } = {},
): EnumType<N, M> => {
  const n = typeName(name);
  return new EnumType<N, M>(
    { kind: "enum", name: n, members: members.map(variantName), ...(options.failureReason === undefined ? {} : { failureReason: true }) },
    n,
    { kind: "enum", name: n },
  );
};

export class RecordType<N extends string, F> extends NamedT<RecD<N, F>> {
  readonly order: readonly string[];
  constructor(decl: TypeDecl, name: TypeName, raw: Raw, order: readonly string[]) {
    super(decl, name, raw);
    this.order = order;
  }
  make(values: { readonly [K in keyof F]: X<F[K]> }): X<RecD<N, F>> {
    const provided = new Map(Object.entries(values));
    const fields = this.order.map((name) => {
      const v = provided.get(name);
      if (!(v instanceof X)) return unreachable(`フィールド ${name} の値がありません`);
      return { name: ident(name), value: v.expr };
    });
    return new X<RecD<N, F>>({ kind: "record", type: this.name, fields }, this);
  }
}

const isRawT = (x: unknown): x is RawT => typeof x === "object" && x !== null && "ty" in x && "raw" in x;

const rawEntries = (o: { readonly [s: string]: unknown }): readonly (readonly [string, RawT])[] =>
  Object.entries(o).flatMap(([k, v]): (readonly [string, RawT])[] => (isRawT(v) ? [[k, v]] : []));

export const defineRecord = <const N extends string, F>(
  name: N,
  fields: { readonly [K in keyof F]: T<F[K]> },
): RecordType<N, F> => {
  const n = typeName(name);
  const entries = rawEntries(fields);
  const decls: FieldDecl[] = entries.map(([k, t]) => ({ name: ident(k), ty: t.ty }));
  return new RecordType<N, F>(
    { kind: "record", name: n, fields: decls },
    n,
    { kind: "record", name: n, fields: new Map(entries) },
    entries.map(([k]) => k),
  );
};

export class SumType<N extends string, V> extends NamedT<SumD<N, V>> {
  of<K extends keyof V & string>(key: K, ...payload: V[K] extends UnitD ? [] : [X<V[K]>]): X<SumD<N, V>> {
    const first: unknown = payload[0];
    return new X<SumD<N, V>>(
      first instanceof X
        ? { kind: "variant", type: this.name, name: variantName(key), payload: first.expr }
        : { kind: "variant", type: this.name, name: variantName(key) },
      this,
    );
  }
}

export const defineSum = <const N extends string, V>(
  name: N,
  cases: { readonly [K in keyof V]: T<V[K]> },
  options: { readonly failures?: readonly (keyof V & string)[]; readonly failureReason?: true } = {},
): SumType<N, V> => {
  const n = typeName(name);
  const entries = rawEntries(cases);
  const variants: VariantDecl[] = entries.map(([k, t]) =>
    t.raw.kind === "unit" ? { name: variantName(k) } : { name: variantName(k), payload: t.ty });
  return new SumType<N, V>(
    {
      kind: "sum",
      name: n,
      variants,
      ...(options.failures === undefined ? {} : { failures: options.failures.map(variantName) }),
      ...(options.failureReason === undefined ? {} : { failureReason: true }),
    },
    n,
    { kind: "sum", name: n, cases: new Map(entries) },
  );
};

export class StringType<N extends string> extends NamedT<StrD<N>> {
  lit(value: string): X<StrD<N>> {
    return new X<StrD<N>>({ kind: "strLit", type: this.name, value }, this);
  }
  representatives(): X<SetD<StrD<N>>> {
    return new X<SetD<StrD<N>>>({ kind: "representatives", type: this.name }, setOf(this));
  }
}

export const defineString = <const N extends string>(
  name: N,
  constraint: {
    readonly charset: Charset;
    readonly minLength?: number;
    readonly maxLength?: number;
    readonly notBlank?: true;
    readonly format?: Format;
    readonly secret?: true;
    readonly constraint: ConstraintSpec;
  },
): StringType<N> => {
  const n = typeName(name);
  const { constraint: spec, ...rest } = constraint;
  return new StringType<N>({ kind: "string", name: n, ...rest, constraint: metaOf(spec) }, n, { kind: "scalar" });
};

export class BytesType<N extends string> extends NamedT<BytesD<N>> {}

export const defineBytes = <const N extends string>(
  name: N,
  constraint: { readonly length?: number; readonly constraint?: ConstraintSpec },
): BytesType<N> => {
  const n = typeName(name);
  const { constraint: spec, ...rest } = constraint;
  return new BytesType<N>({ kind: "bytes", name: n, ...rest, ...(spec === undefined ? {} : { constraint: metaOf(spec) }) }, n, { kind: "scalar" });
};

export class UriType<N extends string> extends NamedT<UriD<N>> {
  lit(value: string): X<UriD<N>> {
    return new X<UriD<N>>({ kind: "strLit", type: this.name, value }, this);
  }
  representatives(): X<SetD<UriD<N>>> {
    return new X<SetD<UriD<N>>>({ kind: "representatives", type: this.name }, setOf(this));
  }
}

export const defineUri = <const N extends string>(
  name: N,
  constraint: { readonly schemes?: readonly string[]; readonly constraint: ConstraintSpec },
): UriType<N> => {
  const n = typeName(name);
  const { constraint: spec, ...rest } = constraint;
  return new UriType<N>({ kind: "uri", name: n, ...rest, constraint: metaOf(spec) }, n, { kind: "scalar" });
};

export class DurationType<N extends string> extends NamedT<DurD<N>> {
  seconds(value: number): X<DurD<N>> {
    return new X<DurD<N>>({ kind: "durationLit", type: this.name, seconds: value }, this);
  }
}

export const defineDuration = <const N extends string>(
  name: N,
  constraint: { readonly min?: number; readonly max?: number; readonly constraint?: ConstraintSpec },
): DurationType<N> => {
  const n = typeName(name);
  const { constraint: spec, ...rest } = constraint;
  return new DurationType<N>(
    { kind: "duration", name: n, unit: "seconds", ...rest, ...(spec === undefined ? {} : { constraint: metaOf(spec) }) },
    n,
    { kind: "scalar" },
  );
};

export const durationSeconds = <N extends string>(value: X<DurD<N>>): X<IntD> =>
  new X<IntD>({ kind: "durationSeconds", value: value.expr }, intT);

export const split = <A extends string, B extends string>(
  value: X<StrD<A>>,
  separator: string,
  into: StringType<B>,
): X<ListD<StrD<B>>> => new X<ListD<StrD<B>>>({ kind: "split", value: value.expr, separator, into: into.name }, listOf(into));

export const join = <A extends string, B extends string>(
  list: X<ListD<StrD<A>>>,
  separator: string,
  into: StringType<B>,
): X<StrD<B>> => new X<StrD<B>>({ kind: "join", list: list.expr, separator, into: into.name }, into);

export const listFilter = <E>(list: X<ListD<E>>, param: string, f: (x: X<E>) => X<BoolD>): X<ListD<E>> => {
  const p = ident(param);
  const body = f(new X<E>({ kind: "ref", name: p }, rawList(list.t)));
  return new X<ListD<E>>({ kind: "listFilter", list: list.expr, param: p, body: body.expr }, list.t);
};

type SumCases<V, R> = {
  readonly [K in keyof V]: V[K] extends UnitD ? (() => R) | JustifiedThunk<R> : ArmOf<V[K], R> | (() => R) | JustifiedThunk<R>;
};

type StepSumCases<V> = {
  readonly [K in keyof V]: V[K] extends UnitD
    ? () => readonly ActionStep[]
    : PlainArm<V[K], readonly ActionStep[]> | (() => readonly ActionStep[]);
};

interface RawX {
  readonly expr: Expr;
  readonly t: RawT;
}

interface RawArm {
  readonly binder: string;
  fn(v: RawX): unknown;
  readonly constraint?: ConstraintSpec;
}

type RawCase = (() => unknown) | RawArm | JustifiedThunk<unknown>;

const isThunk = (x: unknown): x is () => unknown => typeof x === "function";
const isArm = (x: unknown): x is RawArm =>
  typeof x === "object" && x !== null && "binder" in x && "fn" in x && typeof x.fn === "function";

const caseEntries = (cases: Readonly<Record<string, unknown>>): readonly (readonly [string, RawCase])[] =>
  Object.entries(cases).map(([k, v]): readonly [string, RawCase] => {
    if (isThunk(v) || isArm(v) || isJustifiedThunk(v)) return [k, v];
    return unreachable(`match の腕 ${k} の形が不正です`);
  });

const specOf = (c: RawCase): ConstraintSpec | undefined =>
  typeof c === "function" ? undefined : c.constraint;

const payloadRaw = (scrut: RawT, variant: string): RawT | undefined => {
  switch (scrut.raw.kind) {
    case "option":
      return variant === "Some" ? scrut.raw.inner : undefined;
    case "result":
      return variant === "Ok" ? scrut.raw.ok : scrut.raw.err;
    case "sum": {
      const p = scrut.raw.cases.get(variant);
      return p === undefined || p.raw.kind === "unit" ? undefined : p;
    }
    default:
      return undefined;
  }
};

const buildExprBranches = (
  scrut: RawT,
  cases: Readonly<Record<string, unknown>>,
): { readonly branches: MatchBranch[]; readonly result: RawT | undefined } => {
  let result: RawT | undefined;
  const branches: MatchBranch[] = caseEntries(cases).map(([variant, c]) => {
    const spec = specOf(c);
    const justification = spec === undefined ? {} : { constraint: metaOf(spec) };
    if (isThunk(c) || isJustifiedThunk(c)) {
      const body = isThunk(c) ? c() : c.thunk();
      if (body instanceof X) result = result ?? body.t;
      const e = body instanceof X ? body.expr : unreachable("match の腕が式を返していません");
      return { variant: variantName(variant), body: e, ...justification };
    }
    const p = payloadRaw(scrut, variant) ?? unreachable(`${variant} に値がありません`);
    const body = c.fn(new X<unknown>({ kind: "ref", name: ident(c.binder) }, p));
    if (body instanceof X) result = result ?? body.t;
    const e = body instanceof X ? body.expr : unreachable("match の腕が式を返していません");
    return { variant: variantName(variant), binder: ident(c.binder), body: e, ...justification };
  });
  return { branches, result };
};

const matchExpr = <R>(scrut: RawT, scrutExpr: Expr, cases: Readonly<Record<string, unknown>>, whole?: ConstraintSpec): X<R> => {
  const { branches, result } = buildExprBranches(scrut, cases);
  return new X<R>(
    {
      kind: "match",
      scrutinee: scrutExpr,
      scrutineeTy: scrut.ty,
      branches,
      ...(whole === undefined ? {} : { constraint: metaOf(whole) }),
    },
    result ?? unreachable("match に腕がありません"),
  );
};

export const matchOption = <I, R>(
  x: X<OptD<I>>,
  cases: {
    readonly Some: ArmOf<I, X<R>> | (() => X<R>) | JustifiedThunk<X<R>>;
    readonly None: (() => X<R>) | JustifiedThunk<X<R>>;
  },
  whole?: ConstraintSpec,
): X<R> => matchExpr<R>(x.t, x.expr, cases, whole);

export const matchResult = <O, E, R>(
  x: X<ResD<O, E>>,
  cases: {
    readonly Ok: ArmOf<O, X<R>> | (() => X<R>) | JustifiedThunk<X<R>>;
    readonly Err: ArmOf<E, X<R>> | (() => X<R>) | JustifiedThunk<X<R>>;
  },
  whole?: ConstraintSpec,
): X<R> => matchExpr<R>(x.t, x.expr, cases, whole);

export const matchSum = <N extends string, V, R>(x: X<SumD<N, V>>, cases: SumCases<V, X<R>>, whole?: ConstraintSpec): X<R> =>
  matchExpr<R>(x.t, x.expr, cases, whole);

export const matchEnum = <N extends string, M extends string, R>(
  x: X<EnumD<N, M>>,
  cases: { readonly [K in M]: (() => X<R>) | JustifiedThunk<X<R>> },
  whole?: ConstraintSpec,
): X<R> => matchExpr<R>(x.t, x.expr, cases, whole);

export type SectionLocator<S extends string> = (documentUrl: string, section: S) => string;

const listed = <S extends string>(urls: Readonly<Record<S, string>>, section: S): string => {
  if (!Object.hasOwn(urls, section)) throw new ModelDefinitionError(`節 ${section} が URL の対応表にありません`);
  return urls[section];
};

export const numberedAnchors: SectionLocator<string> = (documentUrl, section) => `${documentUrl}#section-${section}`;

export const namedAnchors = <S extends string>(anchors: Readonly<Record<S, string>>): SectionLocator<S> => (documentUrl, section) =>
  `${documentUrl}#${listed(anchors, section)}`;

export const listedUrls = <S extends string>(urls: Readonly<Record<S, string>>): SectionLocator<S> => (_, section) =>
  listed(urls, section);

export interface DocumentSpec<S extends string> {
  readonly id: string;
  readonly title: string;
  readonly version: string;
  readonly url: string;
  readonly sections: SectionLocator<S>;
  readonly keywordNotice: DeclaredNoticeSpec<NoInfer<S>> | UndeclaredNoticeSpec;
}

export interface DeclaredNoticeSpec<S extends string> {
  readonly section: S;
  readonly quote: string;
  readonly verified: boolean;
}

export interface UndeclaredNoticeSpec {
  readonly undeclared: { readonly url: string; readonly note: string };
}

export interface DocumentHandle {
  readonly def: DocumentDef;
}

export interface CitableDocument<S extends string> extends DocumentHandle {
  section(section: S): SourceDef;
}

export const defineDocument = <S extends string>(s: DocumentSpec<S>): CitableDocument<S> => {
  const id = unwrap(DocumentId.parse(s.id));
  const sourceOf = (section: S): SourceDef => ({ document: id, section: unwrap(SectionRef.parse(section)), url: s.sections(s.url, section) });
  const noticeOf = (n: DeclaredNoticeSpec<S> | UndeclaredNoticeSpec): KeywordNotice => {
    if ("undeclared" in n) return { kind: "none", url: n.undeclared.url, note: n.undeclared.note };
    const { section, url } = sourceOf(n.section);
    return { kind: "declared", section, url, quote: n.quote, verified: n.verified };
  };
  return {
    def: {
      id,
      title: s.title,
      version: s.version,
      url: s.url,
      keywordNotice: noticeOf(s.keywordNotice),
    },
    section: sourceOf,
  };
};

export interface StatementSpec extends Omit<StatementDef, "leadIn"> {
  readonly leadIn?: RequirementHandle;
}

export interface RequirementSpec {
  readonly id: string;
  readonly title: string;
  readonly source: SourceDef;
  readonly statement: StatementSpec;
  readonly applicability: ApplicabilityDef;
}

export interface RequirementHandle {
  readonly def: RequirementDef;
}

export const defineRequirement = (s: RequirementSpec): RequirementHandle => {
  const id = unwrap(RequirementId.parse(s.id));
  const { leadIn, ...statement } = s.statement;
  if (!Keyword.appearsIn(statement.level, statement.quote)) {
    throw new ModelDefinitionError(`要求 ${id} の引用に、強さの語 ${statement.level} がありません`);
  }
  return {
    def: {
      id,
      title: s.title,
      source: s.source,
      statement: { ...statement, ...(leadIn === undefined ? {} : { leadIn: leadIn.def.id }) },
      applicability: s.applicability,
    },
  };
};

export interface DecisionSpec {
  readonly id: string;
  readonly title: string;
  readonly reason: string;
  readonly relates?: readonly RequirementHandle[];
}

export interface DecisionHandle {
  readonly def: DecisionDef;
}

export const defineDecision = (s: DecisionSpec): DecisionHandle => ({
  def: {
    id: unwrap(DecisionId.parse(s.id)),
    title: s.title,
    reason: s.reason,
    relates: (s.relates ?? []).map((r) => r.def.id),
  },
});

export const applies = (r: RequirementHandle): BasisItem => ({
  kind: "requirement",
  id: r.def.id,
  treatment: { kind: "asRequired" },
});
export const stricter = (r: RequirementHandle, reason: string): BasisItem => ({
  kind: "requirement",
  id: r.def.id,
  treatment: { kind: "stricter", reason },
});
export const partial = (r: RequirementHandle, reason: string): BasisItem => ({
  kind: "requirement",
  id: r.def.id,
  treatment: { kind: "partial", reason },
});
export const byDecision = (d: DecisionHandle): BasisItem => ({ kind: "decision", id: d.def.id });

export interface ConstraintSpec {
  readonly id: string;
  readonly title: string;
  readonly basis: Basis;
}

const metaOf = (s: ConstraintSpec): ConstraintMeta => ({
  id: unwrap(ConstraintId.parse(s.id)),
  title: s.title,
  basis: s.basis,
});

export const constraint = (s: ConstraintSpec, condition: X<BoolD>): X<BoolD> =>
  new X<BoolD>({ kind: "constraint", constraint: metaOf(s), body: condition.expr }, boolT);

export const unaddressed = (requirement: RequirementHandle, lacks: Lack, reason: string): UnaddressedDef => ({
  requirement: requirement.def.id,
  lacks,
  reason,
});

export const notApplied = (requirement: RequirementHandle, reason: string): NotAppliedDef => ({
  requirement: requirement.def.id,
  reason,
});

export class StateVar<D> extends X<D> {
  readonly decl: VarDecl;
  constructor(decl: VarDecl, t: RawT) {
    super({ kind: "ref", name: decl.name }, t);
    this.decl = decl;
  }
}
export const stateVar = <D>(name: string, t: T<D>): StateVar<D> => new StateVar<D>({ name: ident(name), ty: t.ty }, t);

export class ActorVar<D> extends X<D> {
  readonly variable: VarDecl;
  constructor(variable: VarDecl, t: RawT) {
    super({ kind: "ref", name: variable.name }, t);
    this.variable = variable;
  }
}
export const actorVar = <D>(name: string, t: T<D>): ActorVar<D> => new ActorVar<D>({ name: ident(name), ty: t.ty }, t);

export type ConstHandle<D> = X<D> & { readonly def: ConstDef };
const constDef = (name: string, role: ConstDef["role"], t: RawT, value: Expr, spec?: ConstraintSpec): ConstDef => ({
  name: ident(name),
  ty: t.ty,
  value,
  role,
  ...(spec === undefined ? {} : { constraint: metaOf(spec) }),
});
export const constant = <D>(name: string, t: T<D>, value: X<NoInfer<D>>, spec: ConstraintSpec): ConstHandle<D> => {
  const def = constDef(name, "fixed", t, value.expr, spec);
  return Object.assign(new X<D>({ kind: "ref", name: def.name }, t), { def });
};
export const choice = <D>(name: string, t: T<D>, value: X<NoInfer<D>>): ConstHandle<D> => {
  const def = constDef(name, "choice", t, value.expr);
  return Object.assign(new X<D>({ kind: "ref", name: def.name }, t), { def });
};

export interface FnSpec {
  readonly name: string;
  readonly summary: string;
  readonly exception?: string;
}

export type P<A> = readonly [name: string, t: T<A>];

interface FnCore<R> {
  readonly def: FnDef;
  readonly name: Ident;
  readonly returnsT: T<R>;
  readonly paramsT: readonly RawT[];
}
const callOf = <R>(core: FnCore<R>, args: readonly RawX[]): X<R> =>
  new X<R>({ kind: "call", fn: core.name, args: args.map((a) => a.expr) }, core.returnsT);

const makeFn = <R>(
  s: FnSpec,
  params: readonly (readonly [string, RawT])[],
  ret: T<R>,
  body: (...args: RawX[]) => RawX,
): FnCore<R> => {
  const ps: Param[] = params.map(([n, t]) => ({ name: ident(n), ty: t.ty }));
  const args = params.map(([n, t]): RawX => ({ expr: { kind: "ref", name: ident(n) }, t }));
  const result = body(...args);
  return {
    def: {
      name: ident(s.name),
      summary: s.summary,
      params: ps,
      returns: ret.ty,
      body: result.expr,
      ...(s.exception === undefined ? {} : { exception: { reason: s.exception } }),
    },
    name: ident(s.name),
    returnsT: ret,
    paramsT: params.map(([, t]) => t),
  };
};

export interface Fn0<R> extends FnCore<R> { call(): X<R> }
export interface Fn1<A, R> extends FnCore<R> { call(a: X<A>): X<R> }
export interface Fn2<A, B, R> extends FnCore<R> { call(a: X<A>, b: X<B>): X<R> }
export interface Fn3<A, B, C, R> extends FnCore<R> { call(a: X<A>, b: X<B>, c: X<C>): X<R> }
export interface Fn4<A, B, C, D, R> extends FnCore<R> { call(a: X<A>, b: X<B>, c: X<C>, d: X<D>): X<R> }
export interface Fn5<A, B, C, D, E, R> extends FnCore<R> {
  call(a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>): X<R>;
}
export interface Fn6<A, B, C, D, E, F, R> extends FnCore<R> {
  call(a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>, f: X<F>): X<R>;
}
export interface Fn7<A, B, C, D, E, F, G, R> extends FnCore<R> {
  call(a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>, f: X<F>, g: X<G>): X<R>;
}
export interface Fn8<A, B, C, D, E, F, G, H, R> extends FnCore<R> {
  call(a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>, f: X<F>, g: X<G>, h: X<H>): X<R>;
}

export const fn0 = <R>(s: FnSpec, ret: T<R>, body: () => X<R>): Fn0<R> => {
  const core = makeFn(s, [], ret, () => body());
  return { ...core, call: () => callOf(core, []) };
};
export const fn1 = <A, R>(s: FnSpec, p1: P<A>, ret: T<R>, body: (a: X<A>) => X<R>): Fn1<A, R> => {
  const core = makeFn(s, [p1], ret, (a) => body(argOf<A>(a, p1[1])));
  return { ...core, call: (a) => callOf(core, [a]) };
};
export const fn2 = <A, B, R>(s: FnSpec, p1: P<A>, p2: P<B>, ret: T<R>, body: (a: X<A>, b: X<B>) => X<R>): Fn2<A, B, R> => {
  const core = makeFn(s, [p1, p2], ret, (a, b) => body(argOf<A>(a, p1[1]), argOf<B>(b, p2[1])));
  return { ...core, call: (a, b) => callOf(core, [a, b]) };
};
export const fn3 = <A, B, C, R>(
  s: FnSpec, p1: P<A>, p2: P<B>, p3: P<C>, ret: T<R>, body: (a: X<A>, b: X<B>, c: X<C>) => X<R>,
): Fn3<A, B, C, R> => {
  const core = makeFn(s, [p1, p2, p3], ret, (a, b, c) => body(argOf<A>(a, p1[1]), argOf<B>(b, p2[1]), argOf<C>(c, p3[1])));
  return { ...core, call: (a, b, c) => callOf(core, [a, b, c]) };
};
export const fn4 = <A, B, C, D, R>(
  s: FnSpec, p1: P<A>, p2: P<B>, p3: P<C>, p4: P<D>, ret: T<R>,
  body: (a: X<A>, b: X<B>, c: X<C>, d: X<D>) => X<R>,
): Fn4<A, B, C, D, R> => {
  const core = makeFn(s, [p1, p2, p3, p4], ret, (a, b, c, d) =>
    body(argOf<A>(a, p1[1]), argOf<B>(b, p2[1]), argOf<C>(c, p3[1]), argOf<D>(d, p4[1])));
  return { ...core, call: (a, b, c, d) => callOf(core, [a, b, c, d]) };
};
export const fn5 = <A, B, C, D, E, R>(
  s: FnSpec, p1: P<A>, p2: P<B>, p3: P<C>, p4: P<D>, p5: P<E>, ret: T<R>,
  body: (a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>) => X<R>,
): Fn5<A, B, C, D, E, R> => {
  const core = makeFn(s, [p1, p2, p3, p4, p5], ret, (a, b, c, d, e) =>
    body(argOf<A>(a, p1[1]), argOf<B>(b, p2[1]), argOf<C>(c, p3[1]), argOf<D>(d, p4[1]), argOf<E>(e, p5[1])));
  return { ...core, call: (a, b, c, d, e) => callOf(core, [a, b, c, d, e]) };
};
export const fn6 = <A, B, C, D, E, F, R>(
  s: FnSpec, p1: P<A>, p2: P<B>, p3: P<C>, p4: P<D>, p5: P<E>, p6: P<F>, ret: T<R>,
  body: (a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>, f: X<F>) => X<R>,
): Fn6<A, B, C, D, E, F, R> => {
  const core = makeFn(s, [p1, p2, p3, p4, p5, p6], ret, (a, b, c, d, e, f) =>
    body(argOf<A>(a, p1[1]), argOf<B>(b, p2[1]), argOf<C>(c, p3[1]), argOf<D>(d, p4[1]), argOf<E>(e, p5[1]), argOf<F>(f, p6[1])));
  return { ...core, call: (a, b, c, d, e, f) => callOf(core, [a, b, c, d, e, f]) };
};
export const fn7 = <A, B, C, D, E, F, G, R>(
  s: FnSpec, p1: P<A>, p2: P<B>, p3: P<C>, p4: P<D>, p5: P<E>, p6: P<F>, p7: P<G>, ret: T<R>,
  body: (a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>, f: X<F>, g: X<G>) => X<R>,
): Fn7<A, B, C, D, E, F, G, R> => {
  const core = makeFn(s, [p1, p2, p3, p4, p5, p6, p7], ret, (a, b, c, d, e, f, g) =>
    body(argOf<A>(a, p1[1]), argOf<B>(b, p2[1]), argOf<C>(c, p3[1]), argOf<D>(d, p4[1]), argOf<E>(e, p5[1]), argOf<F>(f, p6[1]), argOf<G>(g, p7[1])));
  return { ...core, call: (a, b, c, d, e, f, g) => callOf(core, [a, b, c, d, e, f, g]) };
};

export const fn8 = <A, B, C, D, E, F, G, H, R>(
  s: FnSpec, p1: P<A>, p2: P<B>, p3: P<C>, p4: P<D>, p5: P<E>, p6: P<F>, p7: P<G>, p8: P<H>, ret: T<R>,
  body: (a: X<A>, b: X<B>, c: X<C>, d: X<D>, e: X<E>, f: X<F>, g: X<G>, h: X<H>) => X<R>,
): Fn8<A, B, C, D, E, F, G, H, R> => {
  const core = makeFn(s, [p1, p2, p3, p4, p5, p6, p7, p8], ret, (a, b, c, d, e, f, g, h) =>
    body(argOf<A>(a, p1[1]), argOf<B>(b, p2[1]), argOf<C>(c, p3[1]), argOf<D>(d, p4[1]), argOf<E>(e, p5[1]), argOf<F>(f, p6[1]), argOf<G>(g, p7[1]), argOf<H>(h, p8[1])));
  return { ...core, call: (a, b, c, d, e, f, g, h) => callOf(core, [a, b, c, d, e, f, g, h]) };
};

const argOf = <A>(a: RawX | undefined, t: RawT): X<A> =>
  new X<A>((a ?? unreachable("引数が足りません")).expr, t);

export interface ExternContractSpec {
  readonly clauses: readonly { readonly id: string; readonly text: string }[];
  readonly vectors: string;
}

export interface ExternSpec {
  readonly name: string;
  readonly summary: string;
  readonly runtime: string;
  readonly constraint: ConstraintSpec;
  readonly contract?: ExternContractSpec;
}

const contractOf = (c: ExternContractSpec): ExternContract => ({
  clauses: c.clauses.map((x) => ({ id: unwrap(ContractClauseId.parse(x.id)), text: x.text })),
  vectors: unwrap(VectorFile.parse(c.vectors)),
});

export interface ExternHandle<R> {
  readonly decl: ExternDecl;
  readonly name: Ident;
  readonly resultT: T<R>;
}

const makeExtern = <R>(s: ExternSpec, params: readonly (readonly [string, RawT])[], ret: RawT, failure: RawT | undefined, resultT: T<R>): ExternHandle<R> => {
  const base = {
    name: ident(s.name),
    summary: s.summary,
    params: params.map(([n, t]): Param => ({ name: ident(n), ty: t.ty })),
    returns: ret.ty,
    runtime: unwrap(RuntimeKey.parse(s.runtime)),
    constraint: metaOf(s.constraint),
    ...(s.contract === undefined ? {} : { contract: contractOf(s.contract) }),
  };
  const decl: ExternDecl = failure === undefined ? base : { ...base, failure: failure.ty };
  return { decl, name: decl.name, resultT };
};

export interface Ext1<A, R> extends ExternHandle<R> { call(a: X<A>): X<R> }
export interface Ext2<A, B, R> extends ExternHandle<R> { call(a: X<A>, b: X<B>): X<R> }

const extCall = <R>(h: ExternHandle<R>, args: readonly RawX[]): X<R> =>
  new X<R>({ kind: "call", fn: h.name, args: args.map((a) => a.expr) }, h.resultT);

export const extern1 = <A, R>(s: ExternSpec, p1: P<A>, ret: T<R>): Ext1<A, R> => {
  const h = makeExtern(s, [p1], ret, undefined, ret);
  return { ...h, call: (a) => extCall(h, [a]) };
};
export const extern1Failing = <A, R, E>(s: ExternSpec, p1: P<A>, ret: T<R>, failure: T<E>): Ext1<A, ResD<R, E>> => {
  const result = resultOf(ret, failure);
  const h = makeExtern(s, [p1], ret, failure, result);
  return { ...h, call: (a) => extCall(h, [a]) };
};
export const extern2 = <A, B, R>(s: ExternSpec, p1: P<A>, p2: P<B>, ret: T<R>): Ext2<A, B, R> => {
  const h = makeExtern(s, [p1, p2], ret, undefined, ret);
  return { ...h, call: (a, b) => extCall(h, [a, b]) };
};

export type ActionBody = { readonly binds: readonly Binding[]; readonly steps: readonly ActionStep[]; readonly response?: ResponseDef };
export type StepsBody = ActionBody & { readonly response?: never };
export type DeclaredBody = ActionBody & { readonly response: ResponseDef };
export type PlainBody = StepsBody & { readonly exchange?: never; readonly reply?: never };
export type ReplyBody<R> = StepsBody & { readonly reply: X<R>; readonly exchange?: never };
export type SendBody = StepsBody & { readonly exchange: Exchange; readonly reply?: never };

const picking = <E, B extends ActionBody>(
  name: string,
  from: X<SetD<E>>,
  origin: { readonly origin?: "generated" },
  k: (x: X<E>) => B,
): B => {
  const n = ident(name);
  const rest = k(new X<E>({ kind: "ref", name: n }, rawSet(from.t)));
  return { ...rest, binds: [{ kind: "pick", name: n, from: from.expr, ...origin }, ...rest.binds] };
};

export const pick = <E, B extends ActionBody>(name: string, from: X<SetD<E>>, k: (x: X<E>) => B): B => picking(name, from, {}, k);

// 実装が乱数で作る識別子か秘密の値を選ぶ。検査では pick と同じに扱い、実装では呼び出し側が値を作る
export const generated = <D extends IdD<string> | StrD<string>, B extends ActionBody>(name: string, from: X<SetD<D>>, k: (x: X<D>) => B): B =>
  picking(name, from, { origin: "generated" }, k);

export const bind = <A, B extends ActionBody>(name: string, value: X<A>, k: (x: X<A>) => B): B => {
  const n = ident(name);
  const rest = k(new X<A>({ kind: "ref", name: n }, value.t));
  return { ...rest, binds: [{ kind: "let", name: n, value: value.expr }, ...rest.binds] };
};
export const steps = (...s: readonly ActionStep[]): StepsBody => ({ binds: [], steps: s });

export const respond = <Res, E>(
  responseT: T<Res>,
  refusal: P<E>,
  applied: string,
  body: (refusal: X<OptD<E>>, applied: X<BoolD>) => X<Res>,
  inner: PlainBody,
): DeclaredBody => {
  const [name, t] = refusal;
  const n = ident(name);
  const a = ident(applied);
  const result = body(new X<OptD<E>>({ kind: "ref", name: n }, optionOf(t)), new X<BoolD>({ kind: "ref", name: a }, boolT));
  return { ...inner, response: { kind: "respond", ty: responseT.ty, refusal: { name: n, ty: t.ty }, applied: a, body: result.expr } };
};

export const withoutResponse = (reason: string, inner: PlainBody): DeclaredBody => ({ ...inner, response: { kind: "withoutResponse", reason } });

export const reply = <R>(response: X<R>, ...s: readonly ActionStep[]): ReplyBody<R> => ({ binds: [], steps: s, reply: response });

export interface OperationHandle<Req, Res> {
  readonly def: OperationDef;
  readonly requestT: T<Req>;
  readonly responseT: T<Res>;
}

const requestName = "request";

export const operation = <Req, Res>(
  name: string,
  requestT: T<Req>,
  responseT: T<Res>,
  body: (request: X<Req>) => ReplyBody<Res>,
  options: { readonly modelOnly?: string } = {},
): OperationHandle<Req, Res> => {
  const request = ident(requestName);
  const result = body(new X<Req>({ kind: "ref", name: request }, requestT));
  return {
    def: {
      name: ident(name),
      request: { name: request, ty: requestT.ty },
      response: responseT.ty,
      binds: result.binds,
      steps: result.steps,
      reply: result.reply.expr,
      ...(options.modelOnly === undefined ? {} : { modelOnly: options.modelOnly }),
    },
    requestT,
    responseT,
  };
};

export const send = <Req, Res>(
  target: OperationHandle<Req, Res>,
  request: X<NoInfer<Req>>,
  binder: string,
  receive: (response: X<Res>) => readonly ActionStep[],
  ...own: readonly ActionStep[]
): SendBody => {
  const n = ident(binder);
  const received = receive(new X<Res>({ kind: "ref", name: n }, target.responseT));
  return { binds: [], steps: own, exchange: { operation: target.def.name, request: request.expr, binder: n, steps: received } };
};

type ActorVars = Readonly<Record<string, ActorVar<unknown>>>;

export interface ActorHandle<V extends ActorVars> {
  readonly def: ActorDecl;
  readonly own: V;
}

export const actor = <V extends ActorVars>(
  name: string,
  options: {
    readonly kind: ActorKind;
    readonly vars: V;
    readonly innate: readonly { readonly def: ConstDef }[];
    readonly computes?: readonly { readonly name: Ident }[];
  },
): ActorHandle<V> => ({
  def: {
    name: ident(name),
    kind: options.kind,
    vars: Object.values(options.vars).map((v) => v.variable.name),
    innate: options.innate.map((c) => c.def.name),
    computes: (options.computes ?? []).map((f) => f.name),
  },
  own: options.vars,
});

export const actorAction = <V extends ActorVars>(
  owner: ActorHandle<V>,
  name: string,
  summary: string,
  body: (own: V) => PlainBody | SendBody,
): ActorActionDef => {
  const result = body(owner.own);
  return {
    actor: owner.def.name,
    name: ident(name),
    summary,
    binds: result.binds,
    steps: result.steps,
    ...(result.exchange === undefined ? {} : { exchange: result.exchange }),
  };
};

export const expose = <From extends ActorVars, To extends ActorVars>(
  name: string,
  from: ActorHandle<From>,
  to: ActorHandle<To>,
  spec: ConstraintSpec,
  body: (source: From, destination: To) => PlainBody,
): ExposeDef => {
  const result = body(from.own, to.own);
  return {
    name: ident(name),
    from: from.def.name,
    to: to.def.name,
    binds: result.binds,
    steps: result.steps,
    constraint: metaOf(spec),
  };
};

export const guard = (cond: X<BoolD>): ActionStep => ({ kind: "require", cond: cond.expr });
const assignment = (variable: Ident, value: Expr): ActionStep => ({ kind: "assign", variable, value });
export const assign = <D>(v: StateVar<D>, value: X<NoInfer<D>>): ActionStep => assignment(v.decl.name, value.expr);
export const assignOwn = <D>(v: ActorVar<D>, value: X<NoInfer<D>>): ActionStep => assignment(v.variable.name, value.expr);

const buildStepBranches = (
  scrut: RawT,
  cases: Readonly<Record<string, unknown>>,
): ActionBranch[] =>
  caseEntries(cases).map(([variant, c]) => {
    if (isThunk(c)) {
      return { variant: variantName(variant), steps: stepsOf(c()) };
    }
    if (isJustifiedThunk(c) || c.constraint !== undefined) return unreachable("アクションの腕には根拠を付けられません");
    const p = payloadRaw(scrut, variant) ?? unreachable(`${variant} に値がありません`);
    const body = c.fn(new X<unknown>({ kind: "ref", name: ident(c.binder) }, p));
    return { variant: variantName(variant), binder: ident(c.binder), steps: stepsOf(body) };
  });

const isStep = (x: unknown): x is ActionStep =>
  typeof x === "object" && x !== null && "kind" in x && (x.kind === "require" || x.kind === "assign" || x.kind === "match");

const isStepList = (x: unknown): x is readonly ActionStep[] => Array.isArray(x) && x.every(isStep);

const stepsOf = (x: unknown): readonly ActionStep[] =>
  isStepList(x) ? x : unreachable("アクションの腕がステップの列を返していません");

export const stepMatchOption = <I>(
  x: X<OptD<I>>,
  cases: { readonly Some: PlainArm<I, readonly ActionStep[]> | (() => readonly ActionStep[]); readonly None: () => readonly ActionStep[] },
): ActionStep => ({ kind: "match", scrutinee: x.expr, scrutineeTy: x.t.ty, branches: buildStepBranches(x.t, cases) });

export const stepMatchResult = <O, E>(
  x: X<ResD<O, E>>,
  cases: {
    readonly Ok: PlainArm<O, readonly ActionStep[]> | (() => readonly ActionStep[]);
    readonly Err: PlainArm<E, readonly ActionStep[]> | (() => readonly ActionStep[]);
  },
): ActionStep => ({ kind: "match", scrutinee: x.expr, scrutineeTy: x.t.ty, branches: buildStepBranches(x.t, cases) });

export const stepMatchSum = <N extends string, V>(x: X<SumD<N, V>>, cases: StepSumCases<V>): ActionStep => ({
  kind: "match",
  scrutinee: x.expr,
  scrutineeTy: x.t.ty,
  branches: buildStepBranches(x.t, cases),
});

export const action = (
  name: string,
  summary: string,
  body: PlainBody | (DeclaredBody & { readonly exchange?: never; readonly reply?: never }),
): ActionDef => ({
  name: ident(name),
  summary,
  binds: body.binds,
  steps: body.steps,
  ...(body.response === undefined ? {} : { response: body.response }),
});

// 攻撃者の動作を宣言する。検査では普通のアクションと同じに動き、実装には生成しない。攻撃者の知識も、検査だけに使う状態として扱う
export const attackerAction = (name: string, summary: string, body: PlainBody): ActionDef => ({ ...action(name, summary, body), attacker: true });

export const initial = <D>(v: StateVar<D> | ActorVar<D>, value: X<NoInfer<D>>): ActionStep =>
  assignment(v instanceof StateVar ? v.decl.name : v.variable.name, value.expr);

export const invariant = (name: string, spec: ConstraintSpec, formula: X<BoolD>): InvariantDef => ({
  name: ident(name),
  constraint: metaOf(spec),
  formula: formula.expr,
});

export const demonstrates = (requirement: RequirementHandle, reason: string): ReachEvidence => ({
  requirement: requirement.def.id,
  reason,
});

export const reach = (name: string, summary: string, formula: X<BoolD>, evidence: readonly ReachEvidence[] = []): ReachDef => ({
  name: ident(name),
  summary,
  ...(evidence.length === 0 ? {} : { evidence }),
  formula: formula.expr,
});

export const abstractRepresentatives = (
  type: NamedT<unknown>,
  representatives: readonly (readonly [label: string, value: string])[],
  excluded: readonly string[],
  spec: ConstraintSpec,
): TypeAbstraction => ({
  kind: "representatives",
  concrete: type.name,
  representatives: representatives.map(([label, value]): Representative => ({ label: unwrap(IdValue.parse(label)), value })),
  excluded,
  constraint: metaOf(spec),
});

export const abstractInteger = (type: NamedT<unknown>, excluded: readonly string[], spec: ConstraintSpec): TypeAbstraction => ({
  kind: "integer",
  concrete: type.name,
  excluded,
  constraint: metaOf(spec),
});

const abstractionOf = <R>(core: FnCore<R>, excluded: readonly string[], spec: ConstraintSpec, body: RawX): FnAbstraction => ({
  fn: core.name,
  params: core.def.params,
  returns: core.def.returns,
  body: body.expr,
  excluded,
  constraint: metaOf(spec),
});

const argsOf = (f: FnCore<unknown>): readonly RawX[] =>
  f.def.params.map((p, i): RawX => ({ expr: { kind: "ref", name: p.name }, t: f.paramsT[i] ?? unreachable("引数の型") }));

export const abstractFn1 = <A, R>(
  f: Fn1<A, R>, excluded: readonly string[], spec: ConstraintSpec, body: (a: X<A>) => X<R>,
): FnAbstraction => {
  const [a] = argsOf(f);
  return abstractionOf(f, excluded, spec, body(argOf<A>(a, f.paramsT[0] ?? unreachable("引数の型"))));
};
export const abstractFn2 = <A, B, R>(
  f: Fn2<A, B, R>, excluded: readonly string[], spec: ConstraintSpec, body: (a: X<A>, b: X<B>) => X<R>,
): FnAbstraction => {
  const [a, b] = argsOf(f);
  return abstractionOf(f, excluded, spec, body(
    argOf<A>(a, f.paramsT[0] ?? unreachable("引数の型")),
    argOf<B>(b, f.paramsT[1] ?? unreachable("引数の型")),
  ));
};

export const scopeValue = <D>(handle: ConstHandle<D>, value: X<NoInfer<D>>): ScopeValue => ({
  name: handle.def.name,
  value: value.expr,
});

export interface ScopeSpec {
  readonly name: string;
  readonly summary: string;
  readonly values: readonly ScopeValue[];
  readonly actions: readonly { readonly name: Ident }[];
  readonly invariants: readonly InvariantDef[];
  readonly reaches: readonly ReachDef[];
  readonly mutants: readonly string[];
  readonly excluded: readonly string[];
  readonly knownViolations?: readonly { readonly invariant: { readonly name: Ident }; readonly reason: string }[];
}

export const defineScope = (s: ScopeSpec): ScopeDef => ({
  name: ident(s.name),
  summary: s.summary,
  values: s.values,
  actions: s.actions.map((a) => a.name),
  invariants: s.invariants.map((i) => i.name),
  reaches: s.reaches.map((r) => r.name),
  mutants: s.mutants.map(ident),
  excluded: s.excluded,
  ...(s.knownViolations === undefined
    ? {}
    : { knownViolations: s.knownViolations.map((k) => ({ invariant: k.invariant.name, reason: k.reason })) }),
});

export interface ModuleSpec {
  readonly name: string;
  readonly documents: readonly DocumentHandle[];
  readonly requirements: readonly RequirementHandle[];
  readonly decisions: readonly DecisionHandle[];
  readonly unaddressed: readonly UnaddressedDef[];
  readonly notApplied: readonly NotAppliedDef[];
  readonly types: readonly Declared[];
  readonly externs: readonly { readonly decl: ExternDecl }[];
  readonly consts: readonly { readonly def: ConstDef }[];
  readonly fns: readonly { readonly def: FnDef }[];
  readonly publicFns?: readonly { readonly name: Ident }[];
  readonly ruleSets?: readonly { readonly ruleSet: RuleSetDef }[];
  readonly configRules?: readonly ConfigRule[];
  readonly vars: readonly { readonly decl: VarDecl }[];
  readonly init: PlainBody;
  readonly actions: readonly ActionDef[];
  readonly invariants: readonly InvariantDef[];
  readonly reaches: readonly ReachDef[];
  readonly typeAbstractions: readonly TypeAbstraction[];
  readonly fnAbstractions: readonly FnAbstraction[];
  readonly scopes: readonly ScopeDef[];
  readonly actors?: readonly { readonly def: ActorDecl; readonly own: ActorVars }[];
  readonly operations?: readonly { readonly def: OperationDef }[];
  readonly actorActions?: readonly ActorActionDef[];
  readonly exposures?: readonly ExposeDef[];
}

// 設定値が満たす条件を宣言する
export const configRule = <D>(value: ConstHandle<D>, fn: Fn1<D, BoolD>): ConfigRule => ({ const: value.def.name, fn: fn.name });

export const defineModule = (s: ModuleSpec): Module => {
  const actors = s.actors ?? [];
  const operations = (s.operations ?? []).map((o) => o.def);
  const expanded = [
    ...(s.actorActions ?? []).flatMap((a) => expandActorAction(a, operations) ?? []),
    ...(s.exposures ?? []).map(expandExposure),
  ];
  return {
    name: ident(s.name),
    documents: s.documents.map((d) => d.def),
    requirements: s.requirements.map((r) => r.def),
    decisions: s.decisions.map((d) => d.def),
    unaddressed: s.unaddressed,
    notApplied: s.notApplied,
    types: s.types.map((t) => t.decl),
    externs: s.externs.map((e) => e.decl),
    consts: s.consts.map((c) => c.def),
    fns: s.fns.map((f) => f.def),
    publicFns: [...(s.publicFns ?? []).map((f) => f.name), ...(s.configRules ?? []).map((r) => r.fn)],
    configRules: s.configRules ?? [],
    ruleSets: (s.ruleSets ?? []).map((r) => r.ruleSet),
    vars: [...s.vars.map((v) => v.decl), ...actors.flatMap((a) => Object.values(a.own).map((v) => v.variable))],
    init: {
      binds: s.init.binds,
      assigns: s.init.steps.map((step): InitAssign =>
        step.kind === "assign"
          ? { variable: step.variable, value: step.value }
          : unreachable("init には代入だけを書けます")),
    },
    actions: [...s.actions, ...expanded],
    invariants: s.invariants,
    reaches: s.reaches,
    typeAbstractions: s.typeAbstractions,
    fnAbstractions: s.fnAbstractions,
    scopes: s.scopes,
    ...(s.actors === undefined ? {} : { actors: s.actors.map((a) => a.def) }),
    ...(s.operations === undefined ? {} : { operations }),
    ...(s.actorActions === undefined ? {} : { actorActions: s.actorActions }),
    ...(s.exposures === undefined ? {} : { exposures: s.exposures }),
  };
};

export interface FindingsFields<I extends string, M extends string> {
  readonly violations: SetD<EnumD<I, M>>;
  readonly warnings: SetD<EnumD<I, M>>;
  readonly unevaluated: SetD<EnumD<I, M>>;
}

export type FindingsD<N extends string, I extends string, M extends string> = RecD<N, FindingsFields<I, M>>;

export class RuleKit<I extends string, M extends string, N extends string> {
  readonly ids: EnumType<I, M>;
  readonly findings: RecordType<N, FindingsFields<I, M>>;
  constructor(ids: EnumType<I, M>, findings: RecordType<N, FindingsFields<I, M>>) {
    this.ids = ids;
    this.findings = findings;
  }
  none(): X<SetD<EnumD<I, M>>> {
    return setLit(this.ids);
  }
  only(member: M): X<SetD<EnumD<I, M>>> {
    return setLit(this.ids, this.ids.of(member));
  }
  empty(): X<FindingsD<N, I, M>> {
    return this.findings.make({ violations: this.none(), warnings: this.none(), unevaluated: this.none() });
  }
  get types(): readonly Declared[] {
    return [this.ids, this.findings];
  }
}

export const defineRuleKit = <const I extends string, const M extends string, const N extends string>(
  idsName: I,
  members: readonly M[],
  findingsName: N,
): RuleKit<I, M, N> => {
  const ids = defineEnum(idsName, members);
  const findings = defineRecord<N, FindingsFields<I, M>>(findingsName, {
    violations: setOf(ids),
    warnings: setOf(ids),
    unevaluated: setOf(ids),
  });
  return new RuleKit(ids, findings);
};

interface RuleBase<M extends string> {
  readonly member: M;
  readonly constraint: ConstraintSpec;
  readonly field: string;
  readonly severity: RuleSeverity;
  readonly appliesWhen?: X<BoolD>;
}

export interface PlainRule<M extends string> extends RuleBase<M> {
  readonly holds: X<BoolD>;
}

export interface GatedRule<M extends string> extends RuleBase<M> {
  readonly holds: X<BoolD>;
}

export interface RuleGate<M extends string, Pt, E> {
  readonly member: M;
  readonly constraint: ConstraintSpec;
  readonly field: string;
  readonly value: X<ResD<Pt, E>>;
  readonly rules: (parts: X<Pt>) => readonly GatedRule<M>[];
}

export const ruleGate = <M extends string, Pt, E>(gate: RuleGate<M, Pt, E>): RuleGate<M, Pt, E> => gate;

export interface RuleBody<I extends string, M extends string, N extends string, Pt = unknown, E = unknown> {
  readonly rules?: readonly PlainRule<M>[];
  readonly gate?: RuleGate<M, Pt, E>;
  readonly finish?: (own: X<FindingsD<N, I, M>>) => X<FindingsD<N, I, M>>;
}

type Lowered<I extends string, M extends string, N extends string> = {
  readonly result: X<FindingsD<N, I, M>>;
  readonly rules: readonly RuleDecl[];
  readonly gate?: M;
};

const ruleDeclOf = <M extends string>(r: RuleBase<M>, gated: boolean): RuleDecl => ({
  member: variantName(r.member),
  constraint: metaOf(r.constraint),
  field: ident(r.field),
  severity: r.severity,
  gated,
});

const gateBinder = "parts";

const okTypeOf = (value: RawT): RawT => (value.raw.kind === "result" ? value.raw.ok : unreachable("Result ではありません"));

const lowerRules = <I extends string, M extends string, N extends string, Pt, E>(
  kit: RuleKit<I, M, N>,
  body: RuleBody<I, M, N, Pt, E>,
): Lowered<I, M, N> => {
  type Members = X<SetD<EnumD<I, M>>>;
  const unionOf = (items: readonly Members[]): Members => {
    const [first, ...rest] = items;
    return first === undefined ? kit.none() : rest.reduce((acc, item) => acc.union(item), first);
  };
  const check = (r: RuleBase<M>, holds: X<BoolD>): X<BoolD> => (r.appliesWhen === undefined ? holds : r.appliesWhen.implies(holds));
  const failure = (r: RuleBase<M>, holds: X<BoolD>): Members =>
    ifElse(constraint(r.constraint, check(r, holds)), kit.none(), kit.only(r.member));
  const skipped = (r: RuleBase<M>): Members =>
    r.appliesWhen === undefined ? kit.only(r.member) : ifElse(constraint(r.constraint, r.appliesWhen), kit.only(r.member), kit.none());

  const plain = body.rules ?? [];
  const plainOf = (severity: RuleSeverity): readonly Members[] =>
    plain.filter((r) => r.severity === severity).map((r) => failure(r, r.holds));
  const gate = body.gate;
  const gatedRules = gate === undefined ? [] : gate.rules(new X<Pt>({ kind: "ref", name: ident(gateBinder) }, okTypeOf(gate.value.t)));
  const own =
    gate === undefined
      ? kit.findings.make({ violations: unionOf(plainOf("violation")), warnings: unionOf(plainOf("warning")), unevaluated: kit.none() })
      : matchResult(
          gate.value,
          {
            Ok: arm(gateBinder, () => {
              const gatedOf = (severity: RuleSeverity): readonly Members[] =>
                gatedRules.filter((r) => r.severity === severity).map((r) => failure(r, r.holds));
              return kit.findings.make({
                violations: unionOf([...plainOf("violation"), ...gatedOf("violation")]),
                warnings: unionOf([...plainOf("warning"), ...gatedOf("warning")]),
                unevaluated: kit.none(),
              });
            }),
            Err: () =>
              kit.findings.make({
                violations: unionOf([...plainOf("violation"), kit.only(gate.member)]),
                warnings: unionOf(plainOf("warning")),
                unevaluated: unionOf(gatedRules.map(skipped)),
              }),
          },
          gate.constraint,
        );
  const rules = [
    ...plain.map((r) => ruleDeclOf(r, false)),
    ...(gate === undefined
      ? []
      : [ruleDeclOf({ member: gate.member, constraint: gate.constraint, field: gate.field, severity: "violation" }, false),
         ...gatedRules.map((r) => ruleDeclOf(r, true))]),
  ];
  const result = body.finish === undefined ? own : body.finish(own);
  return gate === undefined ? { result, rules } : { result, rules, gate: gate.member };
};

const ruleSetOf = <I extends string, M extends string, N extends string>(
  kit: RuleKit<I, M, N>,
  fnName: Ident,
  lowered: Lowered<I, M, N>,
): RuleSetDef => ({
  fn: fnName,
  ids: kit.ids.name,
  findings: kit.findings.name,
  ...(lowered.gate === undefined ? {} : { gate: variantName(lowered.gate) }),
  rules: lowered.rules,
});

export interface RuleFn1<A, F> extends Fn1<A, F> { readonly ruleSet: RuleSetDef }
export interface RuleFn2<A, B, F> extends Fn2<A, B, F> { readonly ruleSet: RuleSetDef }

export const ruleFn1 = <A, I extends string, M extends string, N extends string, Pt = unknown, E = unknown>(
  s: FnSpec,
  kit: RuleKit<I, M, N>,
  p1: P<A>,
  body: (a: X<A>) => RuleBody<I, M, N, Pt, E>,
): RuleFn1<A, FindingsD<N, I, M>> => {
  const lowered = lowerRules(kit, body(new X<A>({ kind: "ref", name: ident(p1[0]) }, p1[1])));
  const core = makeFn(s, [p1], kit.findings, () => lowered.result);
  return { ...core, call: (a) => callOf(core, [a]), ruleSet: ruleSetOf(kit, core.name, lowered) };
};

export const ruleFn2 = <A, B, I extends string, M extends string, N extends string, Pt = unknown, E = unknown>(
  s: FnSpec,
  kit: RuleKit<I, M, N>,
  p1: P<A>,
  p2: P<B>,
  body: (a: X<A>, b: X<B>) => RuleBody<I, M, N, Pt, E>,
): RuleFn2<A, B, FindingsD<N, I, M>> => {
  const lowered = lowerRules(
    kit,
    body(new X<A>({ kind: "ref", name: ident(p1[0]) }, p1[1]), new X<B>({ kind: "ref", name: ident(p2[0]) }, p2[1])),
  );
  const core = makeFn(s, [p1, p2], kit.findings, () => lowered.result);
  return { ...core, call: (a, b) => callOf(core, [a, b]), ruleSet: ruleSetOf(kit, core.name, lowered) };
};
