import fs from "node:fs";
import { Typer } from "../../cone/typer.ts";
import type { TypeEnv } from "../../cone/typer.ts";
import type { BinaryOp, Charset, ConstDef, Expr, ExternDecl, FieldInit, FnDef, Format, MatchBranch, Module, Param, RuleDecl, Ty as TyType, TypeDecl } from "../../ir/ir.ts";
import { Ty } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import type { ConstraintMeta } from "../../ir/provenance.ts";
import { Result } from "../../result.ts";
import { lowerActions } from "../implementation/lower.ts";
import { reachableOf } from "../implementation/reachable.ts";
import { Layout } from "./layout.ts";
import type { Block, Node, Statement } from "./layout.ts";
import { accessOf, isUsed, usesOf } from "./ownership.ts";
import { accessorOf, alias, braced, comment, doc, importsOf, integer, quote, rustConstName, rustName, signature, snake, typeText } from "./source.ts";
import { checkerOnly, constrained, singleUnit } from "../type-fields.ts";
import type { TypeFieldUses } from "../type-fields.ts";

export type RustError = { readonly target: string; readonly reason: string };

export type RustOptions = { readonly configurable: readonly string[]; readonly environment: readonly string[] };

export type RustOutput = {
  // generated/rust からの相対パスと内容
  readonly files: ReadonlyMap<string, string>;
  readonly functions: readonly string[];
  readonly omittedFunctions: readonly string[];
  readonly operations: readonly string[];
};

const fixedSources = ["collections.rs", "runtime.rs"];

// 生成物が参照する標準ライブラリの型と、生成物が自分で宣言する型
const takenTypes: readonly string[] = [
  "Charset", "Clone", "Config", "ConfigError", "Err", "Externs", "Format", "Into", "LazyLock", "None", "Ok", "Option", "ParseError", "Result", "RuleDefinition",
  "RuleSeverity", "Rules", "Secret", "Self", "Some", "String", "Vec",
];

const charsets: Readonly<Record<Charset, string>> = { ascii: "Ascii", base64url: "Base64Url", unreserved: "Unreserved", text: "Text", multilineText: "MultilineText" };
const formatNames: Readonly<Record<Format, string>> = { birthdate: "Birthdate", e164: "E164" };

const { text, paren, noted, prefix, infix, link, inside } = Layout;
const call = (callee: string, ...args: readonly Node[]): Node => ({ kind: "call", callee, args });
const method = (target: Node, name: string, ...args: readonly Node[]): Node => link(target, { name, args });
const array = (items: readonly Node[]): Node => ({ kind: "group", open: "[", items });
const blockOf = (value: Node, statements: readonly Statement[] = []): Block => ({ statements, value });

const noteOf = (c: ConstraintMeta): string => `${c.id}: ${comment(c.title)}`;
const notesOf = (c: ConstraintMeta | undefined): readonly string[] => (c === undefined ? [] : [noteOf(c)]);

// 式が表す値の持ち方。
// owned: 値そのもの。place: ほかの値の一部で、借りるか複製する。ref: 参照。lazy: LazyLock の定数
type Term = {
  readonly node: Node;
  readonly kind: "owned" | "place" | "ref" | "lazy";
  // 文の終わりを越えて借りられる
  readonly stable: boolean;
  // 複製せずに取り出せる
  readonly movable: boolean;
};

const owned = (node: Node): Term => ({ node, kind: "owned", stable: false, movable: true });

type Local = { readonly text: string; readonly byRef: boolean; readonly scope: Expr };
type Env = { readonly locals: ReadonlyMap<Ident, Local>; readonly types: TypeEnv };
const emptyEnv: Env = { locals: new Map(), types: new Map() };

const comparisons: Readonly<Partial<Record<BinaryOp, string>>> = { eq: "==", neq: "!=", lt: "<", le: "<=", gt: ">", ge: ">=" };
const negated: Readonly<Partial<Record<BinaryOp, BinaryOp>>> = { eq: "neq", neq: "eq", lt: "ge", le: "gt", gt: "le", ge: "lt" };

const isBranching = (n: Node): boolean => n.kind === "if" || n.kind === "match" || n.kind === "block";

export const typeFields = {
  id: {},
  enum: { members: "used", failureReason: checkerOnly },
  record: { fields: "used" },
  sum: { variants: "used", failures: checkerOnly, failureReason: checkerOnly },
  string: { ...constrained, secret: "used", charset: "used", minLength: "used", maxLength: "used", notBlank: "used", format: "used" },
  bytes: { ...constrained, length: "used" },
  uri: { ...constrained, schemes: "used" },
  duration: { ...constrained, unit: singleUnit, min: "used", max: "used" },
} as const satisfies TypeFieldUses;

export const emitRust = (model: Module, options: RustOptions): Result<RustOutput, readonly RustError[]> => {
  const lowered = lowerActions(model, options);
  if (!lowered.ok) return lowered;
  const { module: m, environment, operations } = lowered.value;
  const errors: RustError[] = [];
  const typer = Typer.of(m);
  const reachable = reachableOf(m);
  const constDefs = new Map(m.consts.map((c) => [c.name as string, c]));
  const externNames: ReadonlySet<string> = new Set(m.externs.map((x) => x.name));

  const fail = (target: string, reason: string): Node => {
    if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
    return text("()");
  };

  // ランタイムから取り込む名前
  const imported = new Set<string>();
  const rt = (name: string): string => {
    imported.add(name);
    return name;
  };

  const isSecretDecl = (d: TypeDecl | undefined): boolean => d?.kind === "string" && d.secret === true;
  const isSecret = (t: TyType): boolean => t.kind === "named" && isSecretDecl(typer.decls.get(t.name));
  // 秘密を含む型は、順序とハッシュを持たない
  const holdsSecret = (t: TyType): boolean => {
    switch (t.kind) {
      case "bool":
      case "int":
        return false;
      case "named": {
        const d = typer.decls.get(t.name);
        return isSecretDecl(d) || (d !== undefined && partsOf(d).some(holdsSecret));
      }
      case "set":
      case "list":
        return holdsSecret(t.elem);
      case "map":
        return holdsSecret(t.key) || holdsSecret(t.value);
      case "option":
        return holdsSecret(t.inner);
      case "result":
        return holdsSecret(t.ok) || holdsSecret(t.err);
    }
  };
  const partsOf = (d: TypeDecl): readonly TyType[] =>
    d.kind === "record" ? d.fields.map((f) => f.ty) : d.kind === "sum" ? d.variants.flatMap((v) => v.payload ?? []) : [];
  const ordered = (t: TyType): void => {
    if (holdsSecret(t)) fail(`型 ${Ty.show(t)}`, "秘密を含む値を、集合の要素か Map のキーにしています");
  };
  const rustType = (t: TyType): string => typeText(t, { runtime: rt, named: (name) => name, ordered });

  const isCopyDecl = (d: TypeDecl | undefined): boolean =>
    d?.kind === "enum" || d?.kind === "duration" || (d?.kind === "sum" && d.variants.every((v) => v.payload === undefined));
  const isCopy = (t: TyType): boolean => {
    switch (t.kind) {
      case "bool":
      case "int":
        return true;
      case "named":
        return isCopyDecl(typer.decls.get(t.name));
      case "option":
        return isCopy(t.inner);
      case "result":
        return isCopy(t.ok) && isCopy(t.err);
      default:
        return false;
    }
  };
  const paramType = (t: TyType): string => (isCopy(t) ? rustType(t) : t.kind === "list" ? `&[${rustType(t.elem)}]` : `&${rustType(t)}`);

  const bodyEmitter = (target: string, constant: boolean) => {
    const bind = (env: Env, name: Ident, t: TyType | undefined, byRef: boolean, scope: Expr): readonly [string, Env] => {
      const base = rustName(name);
      const local = ["literal", "split", "join", "filter_list"].includes(base) ? `${base}_` : base;
      return [local, { locals: new Map([...env.locals, [name, { text: local, byRef, scope }]]), types: Typer.extend(env.types, name, t) }];
    };

    const typeOf = (e: Expr, env: Env): TyType => {
      const t = Typer.typeOf(typer, e, env.types);
      if (t === undefined) fail(target, `式 ${e.kind} の型を決められません`);
      return t ?? Ty.bool;
    };
    const elemOf = (e: Expr, env: Env): TyType => {
      const t = typeOf(e, env);
      if (t.kind === "set" || t.kind === "list") return t.elem;
      fail(target, `式 ${e.kind} の要素の型を決められません`);
      return Ty.bool;
    };

    const toOwned = (t: Term, ty: TyType): Node => {
      if (t.kind === "owned") return t.node;
      if (isCopy(ty)) return t.kind === "place" ? t.node : prefix("*", t.node);
      return t.movable ? t.node : method(t.node, ty.kind === "list" ? "to_vec" : "clone");
    };
    const toRef = (t: Term): Node => (t.kind === "ref" ? t.node : prefix("&", t.node));
    // let や match のように、参照の型が自動で合わない位置に置く参照
    const toPlainRef = (t: Term): Node => (t.kind === "lazy" ? prefix("&*", t.node) : toRef(t));

    const value = (e: Expr, env: Env, typed = true): Node => toOwned(term(e, env, typed), typeOf(e, env));
    const receiver = (e: Expr, env: Env): Node => term(e, env, false).node;
    const argument = (e: Expr, env: Env): Node => (isCopy(typeOf(e, env)) ? value(e, env) : toRef(term(e, env, true)));
    const borrowed = (e: Expr, env: Env): Node => toRef(term(e, env, true));

    const literal = (type: string, content: string): Node => call(rt("literal"), call(`${type}::parse`, text(content)));

    const fields = (all: readonly FieldInit[], env: Env) => all.map((f) => ({ name: rustName(f.name), value: value(f.value, env) }));

    // 繰り返し評価する関数。要素は参照で受け取り、複製の軽い値は受け取るときに取り出す
    const itemParam = (name: Ident, t: TyType, body: Expr, env: Env): readonly [string, Env] => {
      const [local, next] = bind(env, name, t, !isCopy(t), body);
      if (!isUsed(body, name)) return [`_${local}`, next];
      return [isCopy(t) ? `&${local}` : local, next];
    };
    const itemClosure = (name: Ident, t: TyType, body: Expr, env: Env, typed: boolean): Node => {
      const [param, scope] = itemParam(name, t, body, env);
      return { kind: "closure", params: [param], body: block(body, scope, true, typed) };
    };
    const foldClosure = (e: { readonly acc: Ident; readonly param: Ident; readonly body: Expr }, acc: TyType, elem: TyType, env: Env): Node => {
      const [accName, withAcc] = bind(env, e.acc, acc, false, e.body);
      const [param, scope] = itemParam(e.param, elem, e.body, withAcc);
      const unused = e.acc === e.param || !isUsed(e.body, e.acc);
      return { kind: "closure", params: [unused ? `_${accName}` : accName, param], body: block(e.body, scope, true, true) };
    };

    const reference = (e: Expr & { readonly kind: "ref" }, env: Env): Term => {
      const local = env.locals.get(e.name);
      if (local !== undefined) {
        const node = text(local.text);
        if (local.byRef) return { node, kind: "ref", stable: true, movable: false };
        const movable = usesOf(local.scope, { root: e.name, path: [] }) === 1;
        return { node, kind: movable ? "owned" : "place", stable: true, movable };
      }
      const c = constDefs.get(e.name);
      if (c === undefined) return owned(fail(target, `名前 ${e.name} を参照できません。状態変数は実装に含めません`));
      if (c.role === "choice") return owned(fail(target, `検査のために値を選ぶ定数 ${e.name} を参照しています。実装には値がありません`));
      if (!options.configurable.includes(e.name)) return { node: text(rustConstName(e.name)), kind: "lazy", stable: true, movable: false };
      if (constant) return owned(fail(target, `定数の値が、配備ごとに変わる設定 ${e.name} を参照しています`));
      return { node: link(link(text("self"), { name: "config" }), { name: rustName(e.name) }), kind: "place", stable: true, movable: false };
    };

    const fieldTerm = (e: Expr & { readonly kind: "field" }, env: Env): Term => {
      const t = term(e.target, env, false);
      const node = link(t.node, { name: rustName(e.name) });
      const access = accessOf(e);
      const local = access === undefined ? undefined : env.locals.get(access.root);
      if (access !== undefined && local !== undefined && !local.byRef) {
        return { node, kind: "place", stable: true, movable: usesOf(local.scope, access) === 1 };
      }
      return { node, kind: "place", stable: t.stable, movable: t.movable };
    };

    // typed は、書いた位置から型が決まるか。決まらなければ、空の集合や None に型を添える
    const term = (e: Expr, env: Env, typed: boolean): Term => {
      switch (e.kind) {
        case "bool":
          return owned(text(String(e.value)));
        case "int":
          return owned(call(`${rt("Int")}::new`, text(integer(e.value))));
        case "idLit":
        case "strLit":
          return owned(literal(e.type, quote(e.value)));
        case "durationLit":
          return owned(literal(e.type, integer(e.seconds)));
        case "enumLit":
          return owned(text(`${e.type}::${e.member}`));
        case "durationSeconds":
          return owned(method(receiver(e.value, env), "seconds"));
        case "ref":
          return reference(e, env);
        case "field":
          return fieldTerm(e, env);
        case "record":
          return owned({ kind: "struct", name: e.type, fields: fields(e.fields, env) });
        case "with": {
          const t = typeOf(e.target, env);
          return owned({ kind: "struct", name: rustType(t), fields: fields(e.updates, env), base: toOwned(term(e.target, env, true), t) });
        }
        case "variant":
          return owned(e.payload === undefined ? text(`${e.type}::${e.name}`) : call(`${e.type}::${e.name}`, value(e.payload, env)));
        case "some":
          return owned(call(typed ? "Some" : `Some::<${rustType(e.inner)}>`, value(e.value, env)));
        case "none":
          return owned(text(typed ? "None" : `None::<${rustType(e.inner)}>`));
        case "ok":
        case "err": {
          const name = e.kind === "ok" ? "Ok" : "Err";
          return owned(call(typed ? name : `${name}::<${rustType(e.okTy)}, ${rustType(e.errTy)}>`, value(e.value, env)));
        }
        case "constraint":
          return owned(noted([noteOf(e.constraint)], value(e.body, env)));
        case "not":
          return owned(not(e.operand, env));
        case "binary":
          return owned(binary(e.op, e.left, e.right, env));
        case "if":
          return owned(branchOf(e, env, false, typed));
        case "match":
          return owned(matchOf(e, env, false, typed));
        case "let":
          return owned({ kind: "block", block: block(e, env, false, typed) });
        case "call": {
          const self = text("self");
          const args = e.args.map((a) => argument(a, env));
          if (constant) return owned(fail(target, `定数の値が関数 ${e.fn} を呼び出しています`));
          return owned(method(externNames.has(e.fn) ? link(self, { name: "externs" }) : self, rustName(e.fn), ...args));
        }
        case "setLit": {
          if (e.items.length === 0) return owned(call(typed ? `${rt("Set")}::new` : `${rt("Set")}::<${rustType(e.elem)}>::new`));
          return owned(call(`${rt("Set")}::from`, array(e.items.map((i) => value(i, env)))));
        }
        case "contains":
          return owned(
            e.set.kind === "mapKeys"
              ? method(receiver(e.set.map, env), "contains_key", borrowed(e.item, env))
              : method(receiver(e.set, env), "contains", borrowed(e.item, env)),
          );
        case "union":
          return owned(union(e, env));
        case "exclude":
          return owned(method(receiver(e.left, env), "exclude", borrowed(e.right, env)));
        case "size":
          return owned(method(receiver(e.set, env), "size"));
        case "quantify": {
          const set = receiver(e.set, env);
          const f = itemClosure(e.param, elemOf(e.set, env), e.body, env, false);
          if (e.op === "filter" || e.op === "mapSet") return owned(method(set, e.op === "filter" ? "filter" : "map", f));
          return owned(method(method(set, "iter"), e.op === "exists" ? "any" : "all", f));
        }
        case "fold":
        case "listFold": {
          const items = e.kind === "fold" ? e.set : e.list;
          const f = foldClosure(e, typeOf(e.init, env), elemOf(items, env), env);
          return owned(method(method(receiver(items, env), "iter"), "fold", value(e.init, env, false), f));
        }
        case "listLit":
          return owned(e.items.length === 0 ? call(typed ? "Vec::new" : `Vec::<${rustType(e.elem)}>::new`) : call("Vec::from", array(e.items.map((i) => value(i, env)))));
        case "join": {
          const part = `${rustType(elemOf(e.list, env))}::as_str`;
          return owned(call(rt("join"), toRef(term(e.list, env, false)), text(quote(e.separator)), text(part), text(e.into)));
        }
        case "listFilter": {
          const f = itemClosure(e.param, elemOf(e.list, env), e.body, env, false);
          return owned(call(rt("filter_list"), toRef(term(e.list, env, false)), f));
        }
        case "split":
          if (isSecret(typeOf(e.value, env))) return owned(fail(target, "秘密の文字列を分割しています"));
          return owned(call(rt("split"), method(receiver(e.value, env), "as_str"), text(quote(e.separator)), text(e.into)));
        case "mapLit": {
          if (e.entries.length === 0) return owned(call(typed ? `${rt("Map")}::new` : `${rt("Map")}::<${rustType(e.key)}, ${rustType(e.value)}>::new`));
          const entries = e.entries.map((en): Node => ({ kind: "group", open: "(", items: [value(en.key, env), value(en.value, env)] }));
          return owned(call(rt("literal"), call(`${rt("Map")}::parse`, array(entries))));
        }
        case "mapBy":
          return owned(method(receiver(e.set, env), "to_map", itemClosure(e.param, elemOf(e.set, env), e.body, env, false)));
        case "mapGet": {
          const map = term(e.map, env, false);
          const safe = isBranching(map.node) ? paren(map.node) : map.node;
          return { node: { kind: "index", target: safe, key: borrowed(e.key, env) }, kind: "place", stable: map.stable, movable: false };
        }
        case "mapPut":
          return owned(method(receiver(e.map, env), "put", value(e.key, env), value(e.value, env)));
        case "mapKeys":
          return owned(method(receiver(e.map, env), "keys"));
        case "representatives":
          return owned(fail(target, `型 ${e.type} の代表値の集合は、検査だけで使う値です`));
      }
    };

    // 3つ以上の集合や、分岐で選ぶ集合の和は、注釈を添えられるように並べて書く
    const union = (e: Expr & { readonly kind: "union" }, env: Env): Node => {
      const operands = (x: Expr): readonly Expr[] => (x.kind === "union" ? [...operands(x.left), ...operands(x.right)] : [x]);
      const all = operands(e);
      const plain = all.every((x) => !["if", "match", "let"].includes(x.kind));
      return all.length === 2 && plain
        ? method(receiver(e.left, env), "union", borrowed(e.right, env))
        : call(`${rt("Set")}::union_all`, array(all.map((x) => value(x, env))));
    };

    const not = (e: Expr, env: Env): Node => {
      if (e.kind === "constraint") return noted([noteOf(e.constraint)], not(e.body, env));
      if (e.kind === "not") return value(e.operand, env);
      const flipped = e.kind === "binary" ? negated[e.op] : undefined;
      if (e.kind === "binary" && flipped !== undefined) return binary(flipped, e.left, e.right, env);
      return prefix("!", value(e, env));
    };

    const operand = (n: Node): Node =>
      inside(n, (x) => (isBranching(x) || x.kind === "struct" || (x.kind === "infix" && ["&&", "||"].includes(x.symbol)) ? paren(x) : x));

    // 比べる2つの値を、参照どうしか、値どうしにそろえる
    const compared = (left: Expr, right: Expr, env: Env): readonly [Node, Node] => {
      const l = term(left, env, true);
      const r = term(right, env, true);
      const side = (t: Term): Node => {
        const n = t.kind === "lazy" || (t.kind === "ref" && !(l.kind === "ref" && r.kind === "ref")) ? prefix("*", t.node) : t.node;
        return inside(n, (x) => (x.kind === "infix" || isBranching(x) || x.kind === "struct" ? paren(x) : x));
      };
      return [side(l), side(r)];
    };

    const equality = (op: "eq" | "neq", left: Expr, right: Expr, env: Env): Node => {
      if (left.kind === "none" && right.kind !== "none") return equality(op, right, left, env);
      if (right.kind === "none") return method(receiver(left, env), op === "eq" ? "is_none" : "is_some");
      if (left.kind === "strLit" || left.kind === "idLit") {
        if (right.kind !== "strLit" && right.kind !== "idLit") return equality(op, right, left, env);
      }
      const isBare = (e: Expr): boolean => e.kind === "variant" && e.payload === undefined;
      if (isBare(left) && !isBare(right)) return equality(op, right, left, env);
      if (right.kind === "variant" && right.payload === undefined && holdsSecret(typeOf(right, env))) {
        const matched = call("matches!", receiver(left, env), text(`${right.type}::${right.name}`));
        return op === "eq" ? matched : prefix("!", matched);
      }
      const symbol = comparisons[op] ?? "";
      if ((right.kind === "strLit" || right.kind === "idLit") && !isSecret(Ty.named(right.type))) return infix(symbol, method(receiver(left, env), "as_str"), text(quote(right.value)));
      return infix(symbol, ...compared(left, right, env));
    };

    const binary = (op: BinaryOp, left: Expr, right: Expr, env: Env): Node => {
      switch (op) {
        case "eq":
        case "neq":
          return equality(op, left, right, env);
        case "and":
        case "or":
        case "implies": {
          const symbol = op === "and" ? "&&" : "||";
          const operands = (e: Expr): readonly Node[] => (e.kind === "binary" && e.op === op && op !== "implies" ? [...operands(e.left), ...operands(e.right)] : [operand(value(e, env))]);
          return infix(symbol, ...(op === "implies" ? [operand(not(left, env)), operand(value(right, env))] : [...operands(left), ...operands(right)]));
        }
        case "add":
        case "sub":
          return infix(op === "add" ? "+" : "-", ...compared(left, right, env));
        case "lt":
        case "le":
        case "gt":
        case "ge":
          return infix(comparisons[op] ?? "", ...compared(left, right, env));
      }
    };

    const condition = (e: Expr, env: Env): { readonly notes: readonly string[]; readonly cond: Node } => {
      const n = value(e, env);
      return n.kind === "noted" ? { notes: n.notes, cond: n.node } : { notes: [], cond: n };
    };

    // returns は、この式の値がそのまま関数の結果になり、return で抜けられるか
    const branchOf = (e: Expr & { readonly kind: "if" }, env: Env, returns: boolean, typed: boolean): Node => {
      const { notes, cond } = condition(e.cond, env);
      return noted(notes, { kind: "if", cond, whenTrue: block(e.whenTrue, env, returns, typed), whenFalse: block(e.whenFalse, env, returns, typed) });
    };

    const matchOf = (e: Expr & { readonly kind: "match" }, env: Env, returns: boolean, typed: boolean): Node => {
      const scrutinee = term(e.scrutinee, env, false);
      const byValue = isCopy(e.scrutineeTy) || scrutinee.kind === "owned" || scrutinee.movable;
      const variants = Typer.variantsOf(typer, e.scrutineeTy);
      const scope = e.scrutineeTy.kind === "named" ? `${e.scrutineeTy.name}::` : "";
      const arm = (b: MatchBranch) => {
        const payload = variants?.get(b.variant);
        const name = `${scope}${b.variant}`;
        if (payload === undefined) return { pattern: name, body: annotated(notesOf(b.constraint), block(b.body, env, returns, typed)) };
        const used = b.binder !== undefined && isUsed(b.body, b.binder);
        const [local, inner] = b.binder === undefined ? ["_", env] : bind(env, b.binder, payload, !byValue, b.body);
        return { pattern: `${name}(${used ? local : "_"})`, body: annotated(notesOf(b.constraint), block(b.body, inner, returns, typed)) };
      };
      const examined = byValue ? toOwned(scrutinee, e.scrutineeTy) : toPlainRef(scrutinee);
      const lifted = examined.kind === "noted" ? examined.notes : [];
      const bare = examined.kind === "noted" ? examined.node : examined;
      return noted([...notesOf(e.constraint), ...lifted], {
        kind: "match",
        scrutinee: bare.kind === "struct" ? paren(bare) : bare,
        arms: e.branches.map(arm),
      });
    };

    const annotated = (notes: readonly string[], b: Block): Block => {
      const [first, ...rest] = b.statements;
      return first === undefined ? { ...b, value: noted(notes, b.value) } : { ...b, statements: [{ ...first, notes: [...notes, ...first.notes] }, ...rest] };
    };

    const block = (e: Expr, env: Env, returns: boolean, typed: boolean): Block => {
      switch (e.kind) {
        case "constraint":
          return annotated([noteOf(e.constraint)], block(e.body, env, returns, typed));
        case "if": {
          const isSimple = (x: Expr): boolean => !["if", "match", "let", "constraint"].includes(x.kind);
          if (!returns || isSimple(e.whenFalse) || !isSimple(e.whenTrue)) return blockOf(branchOf(e, env, returns, typed));
          const { notes, cond } = condition(e.cond, env);
          const rest = block(e.whenFalse, env, returns, typed);
          return { ...rest, statements: [{ kind: "guard", notes, cond, value: value(e.whenTrue, env, typed) }, ...rest.statements] };
        }
        case "let": {
          if (!isUsed(e.body, e.name)) return block(e.body, env, returns, typed);
          const t = typeOf(e.value, env);
          const bound = term(e.value, env, false);
          const byRef = !isCopy(t) && bound.kind !== "owned" && !bound.movable && bound.stable;
          const [name, scope] = bind(env, e.name, t, byRef, e.body);
          const node = byRef ? toPlainRef(bound) : toOwned(bound, t);
          const statement: Statement =
            node.kind === "noted" ? { kind: "let", notes: node.notes, name, value: node.node } : { kind: "let", notes: [], name, value: node };
          const rest = block(e.body, scope, returns, typed);
          return { ...rest, statements: [statement, ...rest.statements] };
        }
        case "match":
          return blockOf(matchOf(e, env, returns, typed));
        default:
          return blockOf(value(e, env, typed));
      }
    };

    const params = (ps: readonly Param[], body: Expr): { readonly docs: readonly string[]; readonly env: Env } => {
      let env = emptyEnv;
      const docs: string[] = [];
      for (const p of ps) {
        const [name, next] = bind(env, p.name, p.ty, !isCopy(p.ty), body);
        docs.push(`${isUsed(body, p.name) ? name : `_${name}`}: ${paramType(p.ty)}`);
        env = next;
      }
      return { docs, env };
    };

    return { value, block, params };
  };

  const derives = (d: TypeDecl): string => {
    const secret = holdsSecret(Ty.named(d.name));
    return `${secret ? "/// 秘密を含むので、順序とハッシュを持たない\n" : ""}#[derive(Clone, ${isCopyDecl(d) ? "Copy, " : ""}Debug, PartialEq, Eq${secret ? "" : ", PartialOrd, Ord, Hash"})]`;
  };

  const option = (v: number | undefined): string => (v === undefined ? "None" : `Some(${integer(v)})`);

  const newtype = (d: TypeDecl, inner: string, input: readonly [string, string], checked: string, accessor: readonly [string, string, string]): string => {
    const [name, ty] = input;
    const [accessorName, accessorType, accessorBody] = accessor;
    const self = accessorType.startsWith("&") ? "&self" : "self";
    const wrapped = isSecretDecl(d) ? link(text(checked), { name: "map", args: [text("Secret::new")] }) : text(checked);
    const parsed = link(wrapped, { name: "map", args: [text("Self")] });
    return [
      `${derives(d)}\npub struct ${d.name}(${inner});`,
      braced(
        `impl ${d.name}`,
        [
          `pub fn parse(${name}: ${ty}) -> Result<Self, ${rt("ParseError")}> {\n    ${Layout.write(parsed, 8, 8, 0).replace(/\n {4}/gu, "\n")}\n}`,
          `pub fn ${accessorName}(${self}) -> ${accessorType} {\n    ${accessorBody}\n}`,
        ],
        "\n\n",
      ),
    ].join("\n\n");
  };

  const textType = (d: TypeDecl & { readonly kind: "id" | "string" | "uri" }, checked: string): string =>
    isSecretDecl(d)
      ? newtype(d, rt("Secret"), ["text", "impl Into<String>"], checked, [accessorOf(d), "&str", "self.0.reveal()"])
      : newtype(d, "String", ["text", "impl Into<String>"], checked, [accessorOf(d), "&str", "&self.0"]);

  const typeDecl = (d: TypeDecl): string => {
    const note = "constraint" in d && d.constraint !== undefined ? `${doc(noteOf(d.constraint))}\n` : "";
    const name = quote(d.name);
    switch (d.kind) {
      case "id":
        return textType(d, `${rt("check_id")}(${name}, text.into())`);
      case "string": {
        const limits = `${rt("Charset")}::${charsets[d.charset]}, ${option(d.minLength)}, ${option(d.maxLength)}`;
        const checked = ((): string => {
          if (d.format !== undefined) return `${rt("check_formatted_string")}(${name}, text.into(), ${limits}, ${d.notBlank === true}, ${rt("Format")}::${formatNames[d.format]})`;
          return `${rt(d.notBlank === true ? "check_non_blank_string" : "check_string")}(${name}, text.into(), ${limits})`;
        })();
        return `${note}${textType(d, checked)}`;
      }
      case "uri": {
        const schemes = d.schemes === undefined ? "None" : `Some(&[${d.schemes.map(quote).join(", ")}])`;
        return `${note}${textType(d, `${rt("check_uri")}(${name}, text.into(), ${schemes})`)}`;
      }
      case "bytes":
        return `${note}${newtype(d, "Vec<u8>", ["bytes", "impl Into<Vec<u8>>"], `${rt("check_bytes")}(${name}, bytes.into(), ${option(d.length)})`, [accessorOf(d), "&[u8]", "&self.0"])}`;
      case "duration":
        return `${note}${newtype(d, rt("Int"), ["seconds", "i64"], `${rt("check_seconds")}(${name}, seconds, ${option(d.min)}, ${option(d.max)})`, ["seconds", "Int", "self.0"])}`;
      case "enum":
        return `${derives(d)}\n${braced(`pub enum ${d.name}`, d.members.map((x) => `${x},`))}`;
      case "record":
        return `${derives(d)}\n${braced(`pub struct ${d.name}`, d.fields.map((f) => `pub ${rustName(f.name)}: ${rustType(f.ty)},`))}`;
      case "sum":
        return `${derives(d)}\n${braced(`pub enum ${d.name}`, d.variants.map((v) => (v.payload === undefined ? `${v.name},` : `${v.name}(${rustType(v.payload)}),`)))}`;
    }
  };

  const fnDef = (f: FnDef): string => {
    const body = bodyEmitter(`関数 ${f.name}`, false);
    const { docs, env } = body.params(f.params, f.body);
    return [
      doc(f.summary),
      ...alias(f.name),
      `pub ${signature(rustName(f.name), ["&self", ...docs], rustType(f.returns), " {", 4)}`,
      `    ${Layout.writeBlock(body.block(f.body, env, true, true), 8).replace(/\n {4}/gu, "\n")}`,
      "}",
    ].join("\n");
  };

  const constValue = (c: ConstDef): Node => bodyEmitter(`定数 ${c.name}`, true).value(c.value, emptyEnv);
  const constNote = (c: ConstDef): readonly string[] => (c.constraint === undefined ? [] : [doc(noteOf(c.constraint))]);

  const externFn = (x: ExternDecl): string =>
    [
      doc(`${x.summary} (${x.runtime})${x.contract === undefined ? "" : `。契約のテストベクター: ${x.contract.vectors}`}`),
      ...alias(x.name),
      signature(rustName(x.name), ["&self", ...x.params.map((p) => `${rustName(p.name)}: ${paramType(p.ty)}`)], rustType(x.failure === undefined ? x.returns : Ty.result(x.returns, x.failure)), ";", 4),
    ].join("\n");

  const ruleDefinitions = (): readonly string[] =>
    [...new Set(m.ruleSets.map((r) => r.ids))].map((ids) => {
      const rules = m.ruleSets.filter((r) => r.ids === ids).flatMap((r) => r.rules);
      const decl = typer.decls.get(ids);
      const members: readonly string[] = decl?.kind === "enum" ? decl.members : [];
      const definition = (member: string): Node => {
        const found: readonly RuleDecl[] = rules.filter((r) => r.member === member);
        const [rule] = found;
        if (rule === undefined || found.length > 1) return fail(`規則 ${ids}.${member}`, `定義が ${found.length} 件あります。1件でなければなりません`);
        return {
          kind: "struct",
          name: rt("RuleDefinition"),
          fields: [
            { name: "constraint", value: text(quote(rule.constraint.id)) },
            { name: "title", value: text(quote(rule.constraint.title)) },
            { name: "field", value: text(quote(rule.field)) },
            { name: "severity", value: text(`${rt("RuleSeverity")}::${rule.severity === "violation" ? "Violation" : "Warning"}`) },
          ],
        };
      };
      const body: Node = { kind: "match", scrutinee: text("self"), arms: members.map((x) => ({ pattern: `Self::${x}`, body: blockOf(definition(x)) })) };
      return `impl ${ids} {\n    /// 規則の制約と重さ\n    pub const fn definition(self) -> RuleDefinition {\n        ${Layout.write(body, 8, 8, 0)}\n    }\n}`;
    });

  for (const name of takenTypes) if (m.types.some((t) => (t.name as string) === name)) fail(`型 ${name}`, "生成物が使う名前と重なっています");
  for (const t of m.types) {
    const names: readonly string[] = t.kind === "enum" ? t.members : t.kind === "sum" ? t.variants.map((v) => v.name) : [];
    if (names.includes("Self")) fail(`型 ${t.name}`, "構成子 Self は、Rust の予約語と重なっています");
  }
  for (const f of m.fns) if (["new", "config"].includes(f.name)) fail(`名前 ${f.name}`, "生成物が使う名前と重なっています");
  if (["collections", "runtime"].includes(m.name)) fail(`モジュール ${m.name}`, "ランタイムの名前と重なっています");
  for (const name of options.configurable) {
    if (constDefs.get(name)?.role !== "fixed") fail(`設定 ${name}`, "モデルに、値を固定した定数としての宣言がありません");
  }

  const fns = m.fns.filter((f) => reachable.fns.has(f.name));
  const omitted = m.fns.filter((f) => !reachable.fns.has(f.name));
  const externs = m.externs.filter((x) => reachable.externs.has(x.name));
  const consts = m.consts.filter((c) => reachable.consts.has(c.name) && c.role === "fixed");
  const configured = consts.filter((c) => options.configurable.includes(c.name));
  const embedded = consts.filter((c) => !options.configurable.includes(c.name));
  const types = m.types.filter((t) => reachable.types.has(t.name));

  const embeddedConst = (c: ConstDef): string => {
    const head = `pub static ${rustConstName(c.name)}: LazyLock<${rustType(c.ty)}> =`;
    const written = Layout.writeAssigned(call("LazyLock::new", { kind: "closure", params: [], body: blockOf(constValue(c)) }), 0, Layout.width(head), 1);
    return [...constNote(c), ...alias(c.name), `${head}${written};`].join("\n");
  };

  // 設定値が条件に反すれば、規則を作らない
  const constructor = (): string => {
    const checked = configured.flatMap((c) => m.configRules.filter((r) => r.const === c.name).map((r) => {
      const value = `rules.config.${rustName(c.name)}`;
      return `if !rules.${rustName(r.fn)}(${isCopy(c.ty) ? "" : "&"}${value}) {\n    return Err(${rt("ConfigError")} { setting: ${quote(c.name)} });\n}`;
    }));
    const returns = `Result<Self, ${rt("ConfigError")}>`;
    const body = checked.length === 0 ? ["Ok(Self { externs, config })"] : ["let rules = Self { externs, config };", ...checked, "Ok(rules)"];
    return `/// 設定値が条件に反すれば失敗する\n${braced(`pub fn new(externs: E, config: Config) -> ${returns}`, body)}`;
  };

  const items: readonly string[] = [
    ...types.map(typeDecl),
    ...ruleDefinitions(),
    ...embedded.map(embeddedConst),
    `/// 配備ごとに実装を渡す外部関数\n${braced("pub trait Externs", externs.map(externFn), "\n\n")}`,
    `/// 配備ごとに値を渡す設定\n#[derive(Clone, Debug, PartialEq, Eq)]\n${braced(
      "pub struct Config",
      configured.map((c) => [...constNote(c), `pub ${rustName(c.name)}: ${rustType(c.ty)},`].join("\n")),
    )}`,
    `impl Config {\n    /// モデル検査で使う設定。本番では使わない\n    pub fn model_checking() -> Self {\n        ${Layout.write(
      { kind: "struct", name: "Self", fields: configured.map((c) => ({ name: rustName(c.name), value: constValue(c) })) },
      8,
      8,
      0,
    )}\n    }\n}`,
    "/// 外部関数と、条件を満たす設定を束ねた、規則と状態遷移。どの関数も、引数から結果を計算するだけで、状態を持たない\n#[derive(Clone, Debug)]\npub struct Rules<E> {\n    externs: E,\n    config: Config,\n}",
    braced("impl<E: Externs> Rules<E>", [constructor(), "pub const fn config(&self) -> &Config {\n    &self.config\n}", ...fns.map(fnDef)], "\n\n"),
  ];

  const crate = `saniwa-${snake(m.name).replaceAll("_", "-")}`;
  if (errors.length > 0) return Result.err(errors);

  const module = rustName(m.name);
  const header = [
    `//! ${m.name}: DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。`,
    "//!",
    "//! 関数とフィールドの名前は、DSL の名前の大文字を、下線と小文字に置き換えたものである。",
    `//! 検査用の履歴だけに使う関数は含まない: ${omitted.length === 0 ? "なし" : omitted.map((f) => f.name).join("、")}`,
    `//! 環境が起こすので含まないアクション: ${environment.length === 0 ? "なし" : environment.join("、")}`,
  ].join("\n");
  const uses = [...(imported.size === 0 ? [] : [importsOf("crate::runtime", imported)]), ...(embedded.length === 0 ? [] : ["use std::sync::LazyLock;"])].join("\n");
  const source = `${[header, ...(uses === "" ? [] : [uses]), ...items].join("\n\n")}\n`;

  const files = new Map<string, string>([
    [".gitignore", "/target\n"],
    ["Cargo.lock", `# This file is automatically @generated by Cargo.\n# It is not intended for manual editing.\nversion = 4\n\n[[package]]\nname = "${crate}"\nversion = "0.1.0"\n`],
    ["Cargo.toml", `[package]\nname = "${crate}"\nversion = "0.1.0"\nedition = "2024"\nrust-version = "1.85"\npublish = false\n`],
    ["rustfmt.toml", `max_width = ${Layout.maxWidth}\nuse_small_heuristics = "Max"\n`],
    ["src/lib.rs", `//! DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。\n#![forbid(unsafe_code)]\n// 畳み込みと場合分けは、DSL に書いた形のまま出力する\n#![allow(clippy::manual_map, clippy::manual_try_fold, clippy::unnecessary_fold)]\n// 操作の結果は1つずつ返し、多くを並べて持つことはないので、構成子の大きさの差を許す\n#![allow(clippy::large_enum_variant)]\n\n${["collections", "runtime", module].toSorted().map((x) => `pub mod ${x};\n`).join("")}`],
    ...fixedSources.map((file) => [`src/${file}`, fs.readFileSync(new URL(`./${file}`, import.meta.url), "utf8")] as const),
    [`src/${module}.rs`, source],
  ]);
  return Result.ok({ files, functions: fns.map((f) => f.name), omittedFunctions: omitted.map((f) => f.name), operations });
};
