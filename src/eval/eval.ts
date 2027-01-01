import { createHash } from "node:crypto";
import type { Expr, Module } from "../ir/ir.ts";
import { Result } from "../result.ts";
import { splitUri } from "./uri.ts";

export type Value =
  | boolean
  | number
  | string
  | Uint8Array
  | { readonly kind: "list"; readonly items: readonly Value[] }
  | { readonly kind: "set"; readonly items: readonly Value[] }
  | { readonly kind: "record"; readonly fields: Readonly<Record<string, Value>> }
  | { readonly kind: "map"; readonly entries: readonly (readonly [Value, Value])[] }
  | { readonly kind: "variant"; readonly tag: string; readonly payload?: Value };

export type EvalError = { readonly message: string; readonly failure?: Value };

export type ExternImplementations = Readonly<Record<string, (args: readonly Value[]) => Result<Value, EvalError>>>;

const fail = (message: string): Result<never, EvalError> => Result.err({ message });

export const key = (v: Value): string => {
  if (typeof v === "object" && "kind" in v) {
    if (v.kind === "list") return `[${v.items.map(key).join(",")}]`;
    if (v.kind === "set") return `{${v.items.map(key).sort().join(",")}}`;
    if (v.kind === "record") return `<${Object.entries(v.fields).map(([k, x]) => `${k}:${key(x)}`).sort().join(",")}>`;
    if (v.kind === "map") return `[${v.entries.map(([k, x]) => `${key(k)}=>${key(x)}`).sort().join(",")}]`;
    return v.payload === undefined ? v.tag : `${v.tag}(${key(v.payload)})`;
  }
  if (v instanceof Uint8Array) return `0x${Buffer.from(v).toString("hex")}`;
  return JSON.stringify(v);
};

const dedupe = (items: readonly Value[]): readonly Value[] => {
  const seen = new Map<string, Value>();
  for (const i of items) seen.set(key(i), i);
  return [...seen.values()];
};

const base64url = (b: Uint8Array): string => Buffer.from(b).toString("base64url");

const variantOf = (tag: string, payload?: Value): Value =>
  payload === undefined ? { kind: "variant", tag } : { kind: "variant", tag, payload };

const noneValue: Value = variantOf("None");
const someValue = (payload: Value): Value => variantOf("Some", payload);

const optionOf = (text: string | undefined): Value => (text === undefined ? noneValue : someValue(text));

const interpretUri = (text: Value | undefined): Result<Value, EvalError> => {
  if (typeof text !== "string") return fail("文字列ではありません");
  const split = splitUri(text);
  if (!split.ok) return Result.err({ message: split.error, failure: variantOf(split.error) });
  const c = split.value;
  return Result.ok({
    kind: "record",
    fields: {
      scheme: c.scheme,
      hasAuthority: c.hasAuthority,
      userinfo: optionOf(c.userinfo),
      host: c.host,
      port: optionOf(c.port),
      path: c.path,
      query: optionOf(c.query),
      fragment: optionOf(c.fragment),
    },
  });
};

export const referenceExterns: ExternImplementations = {
  "std.ascii": ([text]) =>
    typeof text === "string" && [...text].every((c) => c.charCodeAt(0) < 128) ? Result.ok(new Uint8Array(Buffer.from(text, "ascii"))) : fail("ASCII ではありません"),
  "std.sha256": ([input]) =>
    input instanceof Uint8Array ? Result.ok(new Uint8Array(createHash("sha256").update(input).digest())) : fail("バイト列ではありません"),
  "std.base64url": ([digest]) =>
    digest instanceof Uint8Array ? Result.ok(base64url(digest)) : fail("バイト列ではありません"),
  "std.digest": ([text]) =>
    typeof text === "string" && [...text].every((c) => c.charCodeAt(0) < 128)
      ? Result.ok(base64url(new Uint8Array(createHash("sha256").update(Buffer.from(text, "ascii")).digest())))
      : fail("ASCII ではありません"),
  "std.uri.parse": ([text]) => interpretUri(text),
};

type Env = ReadonlyMap<string, Value>;

const itemsOf = (v: Value | undefined): readonly Value[] | undefined =>
  typeof v === "object" && "kind" in v && v.kind === "set" ? v.items : undefined;
const entriesOf = (v: Value | undefined): readonly (readonly [Value, Value])[] | undefined =>
  typeof v === "object" && "kind" in v && v.kind === "map" ? v.entries : undefined;
const fieldsOf = (v: Value | undefined): Readonly<Record<string, Value>> | undefined =>
  typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields : undefined;
const numbers = (l: Value, r: Value): readonly [number, number] | undefined =>
  typeof l === "number" && typeof r === "number" ? [l, r] : undefined;

export const evaluateFn = (
  m: Module,
  externs: ExternImplementations,
  name: string,
  args: readonly Value[],
  body?: Expr,
): Result<Value, EvalError> => {
  const fn = m.fns.find((f) => f.name === name);
  if (fn === undefined) return fail(`関数 ${name} がありません`);
  const env: Env = new Map(fn.params.map((p, i): [string, Value] => [p.name, args[i] ?? false]));
  return evaluate(m, externs, body ?? fn.body, env);
};

export const evaluateExpr = (
  m: Module,
  externs: ExternImplementations,
  e: Expr,
  bindings: ReadonlyMap<string, Value>,
): Result<Value, EvalError> => evaluate(m, externs, e, bindings);

const evaluate = (m: Module, externs: ExternImplementations, e: Expr, env: Env): Result<Value, EvalError> => {
  const go = (x: Expr, scope: Env = env): Result<Value, EvalError> => evaluate(m, externs, x, scope);
  const many = (xs: readonly Expr[]): Result<readonly Value[], EvalError> => Result.collect(xs.map((x) => go(x)));
  switch (e.kind) {
    case "bool":
    case "int":
      return Result.ok(e.value);
    case "strLit":
      return Result.ok(e.value);
    case "durationLit":
      return Result.ok(e.seconds);
    case "durationSeconds":
      return go(e.value);
    case "field":
      return Result.andThen(go(e.target), (t) => {
        const found = fieldsOf(t)?.[e.name];
        return found === undefined ? fail(`フィールド ${e.name} がありません`) : Result.ok(found);
      });
    case "record":
      return Result.map(many(e.fields.map((f) => f.value)), (values): Value => ({
        kind: "record",
        fields: Object.fromEntries(e.fields.map((f, i): [string, Value] => [f.name, values[i] ?? false])),
      }));
    case "with":
      return Result.andThen(go(e.target), (t) => {
        const fields = fieldsOf(t);
        if (fields === undefined) return fail("with の対象がレコードではありません");
        return Result.map(many(e.updates.map((u) => u.value)), (values): Value => ({
          kind: "record",
          fields: { ...fields, ...Object.fromEntries(e.updates.map((u, i): [string, Value] => [u.name, values[i] ?? false])) },
        }));
      });
    case "variant":
      return e.payload === undefined
        ? Result.ok({ kind: "variant", tag: e.name } satisfies Value)
        : Result.map(go(e.payload), (payload): Value => ({ kind: "variant", tag: e.name, payload }));
    case "enumLit":
      return Result.ok({ kind: "variant", tag: e.member });
    case "idLit":
      return Result.ok(e.value);
    case "ref": {
      const v = env.get(e.name);
      if (v !== undefined) return Result.ok(v);
      const constant = m.consts.find((c) => c.name === e.name);
      return constant === undefined ? fail(`名前 ${e.name} が未束縛です`) : evaluate(m, externs, constant.value, new Map());
    }
    case "some":
      return Result.map(go(e.value), (payload): Value => ({ kind: "variant", tag: "Some", payload }));
    case "none":
      return Result.ok({ kind: "variant", tag: "None" });
    case "ok":
      return Result.map(go(e.value), (payload): Value => ({ kind: "variant", tag: "Ok", payload }));
    case "err":
      return Result.map(go(e.value), (payload): Value => ({ kind: "variant", tag: "Err", payload }));
    case "constraint":
      return go(e.body);
    case "not":
      return Result.andThen(go(e.operand), (v) => (typeof v === "boolean" ? Result.ok(!v) : fail("not の対象が真偽ではありません")));
    case "binary": {
      const l = go(e.left);
      if (!l.ok) return l;
      if (e.op === "and" && l.value !== true) return Result.ok(false);
      if (e.op === "or" && l.value === true) return Result.ok(true);
      if (e.op === "implies" && l.value !== true) return Result.ok(true);
      const r = go(e.right);
      if (!r.ok) return r;
      switch (e.op) {
        case "eq":
          return Result.ok(key(l.value) === key(r.value));
        case "neq":
          return Result.ok(key(l.value) !== key(r.value));
        case "and":
          return Result.ok(l.value === true && r.value === true);
        case "or":
          return Result.ok(l.value === true || r.value === true);
        case "implies":
          return Result.ok(l.value !== true || r.value === true);
        default: {
          const n = numbers(l.value, r.value);
          if (n === undefined) return fail(`演算 ${e.op} の対象が整数ではありません`);
          switch (e.op) {
            case "add":
              return Result.ok(n[0] + n[1]);
            case "sub":
              return Result.ok(n[0] - n[1]);
            case "lt":
              return Result.ok(n[0] < n[1]);
            case "le":
              return Result.ok(n[0] <= n[1]);
            case "gt":
              return Result.ok(n[0] > n[1]);
            default:
              return Result.ok(n[0] >= n[1]);
          }
        }
      }
    }
    case "if":
      return Result.andThen(go(e.cond), (c) => (c === true ? go(e.whenTrue) : go(e.whenFalse)));
    case "let":
      return Result.andThen(go(e.value), (v) => go(e.body, new Map([...env, [e.name, v]])));
    case "match":
      return Result.andThen(go(e.scrutinee), (v) => {
        if (typeof v !== "object" || !("kind" in v) || v.kind !== "variant") return fail("match の対象が構成子ではありません");
        const b = e.branches.find((x) => x.variant === v.tag);
        if (b === undefined) return fail(`構成子 ${v.tag} の腕がありません`);
        const scope: Env = b.binder !== undefined && v.payload !== undefined ? new Map([...env, [b.binder, v.payload]]) : env;
        return go(b.body, scope);
      });
    case "call": {
      const extern = m.externs.find((x) => x.name === e.fn);
      const args = many(e.args);
      if (!args.ok) return args;
      if (extern !== undefined) {
        const impl = externs[extern.runtime];
        if (impl === undefined) return fail(`外部関数 ${e.fn} の実行時の実装がありません`);
        const r = impl(args.value);
        if (extern.failure === undefined) return r;
        return r.ok
          ? Result.ok({ kind: "variant", tag: "Ok", payload: r.value })
          : Result.ok({ kind: "variant", tag: "Err", payload: r.error.failure ?? r.error.message });
      }
      return evaluateFn(m, externs, e.fn, args.value);
    }
    case "listLit":
      return Result.map(many(e.items), (items): Value => ({ kind: "list", items }));
    case "setLit":
      return Result.map(many(e.items), (items): Value => ({ kind: "set", items: dedupe(items) }));
    case "union":
      return Result.andThen(go(e.left), (l) =>
        Result.andThen(go(e.right), (r) =>
          typeof l === "object" && "kind" in l && l.kind === "set" && typeof r === "object" && "kind" in r && r.kind === "set"
            ? Result.ok({ kind: "set", items: dedupe([...l.items, ...r.items]) } satisfies Value)
            : fail("union の対象が集合ではありません")));
    case "split":
      return Result.andThen(go(e.value), (v) =>
        typeof v === "string"
          ? Result.ok({ kind: "list", items: v === "" ? [] : v.split(e.separator) } satisfies Value)
          : fail("split の対象が文字列ではありません"));
    case "join":
      return Result.andThen(go(e.list), (l): Result<Value, EvalError> => {
        if (typeof l !== "object" || !("kind" in l) || l.kind !== "list") return fail("join の対象が列ではありません");
        const parts = l.items.filter((x) => typeof x === "string");
        return parts.length === l.items.length ? Result.ok(parts.join(e.separator)) : fail("join の要素が文字列ではありません");
      });
    case "listFilter":
      return Result.andThen(go(e.list), (l): Result<Value, EvalError> => {
        if (typeof l !== "object" || !("kind" in l) || l.kind !== "list") return fail("listFilter の対象が列ではありません");
        const results = Result.collect(l.items.map((item) => go(e.body, new Map([...env, [e.param, item]]))));
        return Result.map(results, (kept): Value => ({ kind: "list", items: l.items.filter((_, i) => kept[i] === true) }));
      });
    case "listFold":
      return Result.andThen(go(e.list), (l) => {
        if (typeof l !== "object" || !("kind" in l) || l.kind !== "list") return fail("listFold の対象が列ではありません");
        const init = go(e.init);
        if (!init.ok) return init;
        let acc: Value = init.value;
        for (const item of l.items) {
          const next = go(e.body, new Map([...env, [e.acc, acc], [e.param, item]]));
          if (!next.ok) return next;
          acc = next.value;
        }
        return Result.ok(acc);
      });
    case "contains":
      return Result.andThen(go(e.set), (s) =>
        Result.map(go(e.item), (item) => (itemsOf(s) ?? []).some((x) => key(x) === key(item))));
    case "size":
      return Result.andThen(go(e.set), (s) => {
        const items = itemsOf(s);
        return items === undefined ? fail("size の対象が集合ではありません") : Result.ok(items.length);
      });
    case "exclude":
      return Result.andThen(go(e.left), (l) =>
        Result.andThen(go(e.right), (r) => {
          const left = itemsOf(l);
          const right = itemsOf(r);
          if (left === undefined || right === undefined) return fail("exclude の対象が集合ではありません");
          return Result.ok({ kind: "set", items: left.filter((x) => !right.some((y) => key(x) === key(y))) } satisfies Value);
        }));
    case "quantify":
      return Result.andThen(go(e.set), (s): Result<Value, EvalError> => {
        const items = itemsOf(s);
        if (items === undefined) return fail("量化の対象が集合ではありません");
        const results = Result.collect(items.map((item) => go(e.body, new Map([...env, [e.param, item]]))));
        if (!results.ok) return results;
        switch (e.op) {
          case "exists":
            return Result.ok(results.value.some((v) => v === true));
          case "forall":
            return Result.ok(results.value.every((v) => v === true));
          case "filter":
            return Result.ok({ kind: "set", items: items.filter((_, i) => results.value[i] === true) } satisfies Value);
          case "mapSet":
            return Result.ok({ kind: "set", items: dedupe(results.value) } satisfies Value);
        }
      });
    case "fold":
      return Result.andThen(go(e.set), (s) => {
        const items = itemsOf(s);
        if (items === undefined) return fail("fold の対象が集合ではありません");
        const init = go(e.init);
        if (!init.ok) return init;
        let acc: Value = init.value;
        for (const item of items) {
          const next = go(e.body, new Map([...env, [e.acc, acc], [e.param, item]]));
          if (!next.ok) return next;
          acc = next.value;
        }
        return Result.ok(acc);
      });
    case "mapLit":
      return Result.map(many(e.entries.flatMap((en) => [en.key, en.value])), (values): Value => ({
        kind: "map",
        entries: e.entries.map((_, i): readonly [Value, Value] => [values[2 * i] ?? false, values[2 * i + 1] ?? false]),
      }));
    case "mapKeys":
      return Result.andThen(go(e.map), (m) => {
        const entries = entriesOf(m);
        return entries === undefined ? fail("mapKeys の対象が Map ではありません") : Result.ok({ kind: "set", items: entries.map(([k]) => k) } satisfies Value);
      });
    case "mapGet":
      return Result.andThen(go(e.map), (m) =>
        Result.andThen(go(e.key), (k) => {
          const found = entriesOf(m)?.find(([x]) => key(x) === key(k));
          return found === undefined ? fail("Map にキーがありません") : Result.ok(found[1]);
        }));
    case "mapPut":
      return Result.andThen(go(e.map), (m) =>
        Result.andThen(go(e.key), (k) =>
          Result.andThen(go(e.value), (v) => {
            const entries = entriesOf(m);
            if (entries === undefined) return fail("mapPut の対象が Map ではありません");
            return Result.ok({ kind: "map", entries: [...entries.filter(([x]) => key(x) !== key(k)), [k, v]] } satisfies Value);
          })));
    case "mapBy":
      return Result.andThen(go(e.set), (s) => {
        const items = itemsOf(s);
        if (items === undefined) return fail("mapBy の対象が集合ではありません");
        const values = Result.collect(items.map((item) => go(e.body, new Map([...env, [e.param, item]]))));
        return Result.map(values, (vs): Value => ({ kind: "map", entries: items.map((item, i): readonly [Value, Value] => [item, vs[i] ?? false]) }));
      });
    default:
      return fail(`式 ${e.kind} は未対応です`);
  }
};
