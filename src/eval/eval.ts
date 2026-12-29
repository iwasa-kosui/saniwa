import { createHash } from "node:crypto";
import type { Expr, Module } from "../ir/ir.ts";
import { Result } from "../result.ts";

export type Value =
  | boolean
  | number
  | string
  | Uint8Array
  | { readonly kind: "list"; readonly items: readonly Value[] }
  | { readonly kind: "set"; readonly items: readonly Value[] }
  | { readonly kind: "variant"; readonly tag: string; readonly payload?: Value };

export type EvalError = { readonly message: string };

export type ExternImplementations = Readonly<Record<string, (args: readonly Value[]) => Result<Value, EvalError>>>;

const fail = (message: string): Result<never, EvalError> => Result.err({ message });

export const key = (v: Value): string => {
  if (typeof v === "object" && "kind" in v) {
    if (v.kind === "list") return `[${v.items.map(key).join(",")}]`;
    if (v.kind === "set") return `{${v.items.map(key).sort().join(",")}}`;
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

export const referenceExterns: ExternImplementations = {
  "std.ascii": ([text]) =>
    typeof text === "string" && [...text].every((c) => c.charCodeAt(0) < 128) ? Result.ok(new Uint8Array(Buffer.from(text, "ascii"))) : fail("ASCII ではありません"),
  "std.sha256": ([input]) =>
    input instanceof Uint8Array ? Result.ok(new Uint8Array(createHash("sha256").update(input).digest())) : fail("バイト列ではありません"),
  "std.base64url": ([digest]) =>
    digest instanceof Uint8Array ? Result.ok(base64url(digest)) : fail("バイト列ではありません"),
};

type Env = ReadonlyMap<string, Value>;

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

const evaluate = (m: Module, externs: ExternImplementations, e: Expr, env: Env): Result<Value, EvalError> => {
  const go = (x: Expr, scope: Env = env): Result<Value, EvalError> => evaluate(m, externs, x, scope);
  const many = (xs: readonly Expr[]): Result<readonly Value[], EvalError> => Result.collect(xs.map((x) => go(x)));
  switch (e.kind) {
    case "bool":
    case "int":
      return Result.ok(e.value);
    case "strLit":
      return Result.ok(e.value);
    case "enumLit":
      return Result.ok({ kind: "variant", tag: e.member });
    case "idLit":
      return Result.ok(e.value);
    case "ref": {
      const v = env.get(e.name);
      return v === undefined ? fail(`名前 ${e.name} が未束縛です`) : Result.ok(v);
    }
    case "some":
      return Result.map(go(e.value), (payload): Value => ({ kind: "variant", tag: "Some", payload }));
    case "none":
      return Result.ok({ kind: "variant", tag: "None" });
    case "ok":
      return Result.map(go(e.value), (payload): Value => ({ kind: "variant", tag: "Ok", payload }));
    case "err":
      return Result.map(go(e.value), (payload): Value => ({ kind: "variant", tag: "Err", payload }));
    case "not":
      return Result.andThen(go(e.operand), (v) => (typeof v === "boolean" ? Result.ok(!v) : fail("not の対象が真偽ではありません")));
    case "binary": {
      const l = go(e.left);
      if (!l.ok) return l;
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
        default:
          return fail(`演算 ${e.op} は未対応です`);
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
        return r.ok ? Result.ok({ kind: "variant", tag: "Ok", payload: r.value }) : Result.ok({ kind: "variant", tag: "Err", payload: r.error.message });
      }
      return evaluateFn(m, externs, e.fn, args.value);
    }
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
    default:
      return fail(`式 ${e.kind} は未対応です`);
  }
};
