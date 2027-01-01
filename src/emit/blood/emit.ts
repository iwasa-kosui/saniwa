import fs from "node:fs";
import { Typer } from "../../cone/typer.ts";
import type { TypeEnv } from "../../cone/typer.ts";
import type { BinaryOp, Charset, ConstDef, Expr, ExternDecl, FieldInit, FnDef, Format, MatchBranch, Module, Param, RuleDecl, Ty as TyType, TypeDecl } from "../../ir/ir.ts";
import { Ty } from "../../ir/ir.ts";
import type { Ident, TypeName } from "../../ir/name.ts";
import type { ConstraintMeta } from "../../ir/provenance.ts";
import { walkExpr } from "../../ir/transform.ts";
import { Result } from "../../result.ts";
import { lowerActions } from "../implementation/lower.ts";
import { reachableOf } from "../implementation/reachable.ts";
import { Layout } from "./layout.ts";
import type { Block, Node, Statement } from "./layout.ts";
import { braced, collisionsOf, comment, constName, doc, externParamName, indented, integer, keywords, localName, memberName, plainMember, quote, typeText } from "./names.ts";
import { checkerOnly, constrained, singleUnit } from "../type-fields.ts";
import type { TypeFieldUses } from "../type-fields.ts";

export type BloodError = { readonly target: string; readonly reason: string };

export type BloodOptions = { readonly configurable: readonly string[]; readonly environment: readonly string[] };

export type BloodOutput = {
  readonly files: ReadonlyMap<string, string>;
  readonly functions: readonly string[];
  readonly omittedFunctions: readonly string[];
  readonly operations: readonly string[];
};

export const bloodVersion = "0.0.30";

// v0.0.30 のコンパイラで測った上限に余裕を持たせた値
const limit = 500;
const nestingLimit = 48;
const chainLimit = 505;
const typeNestingLimit = 24;

const fixedSources = ["runtime.blood"];

const takenTypes: readonly string[] = [
  "Charset", "Clone", "Config", "ConfigError", "Copy", "Discard", "E", "Eq", "Err", "Externs", "Hash", "Map", "None", "Ok", "Option", "Ord", "ParseError",
  "Result", "RuleDefinition", "RuleSeverity", "Rules", "Secret", "Self", "Set", "Show", "Some", "Storable", "String", "Vec",
];

const charsets: Readonly<Record<Charset, string>> = { ascii: "Ascii", base64url: "Base64Url", unreserved: "Unreserved", text: "Text", multilineText: "MultilineText" };
const formatChecks: Readonly<Record<Format, string>> = { birthdate: "check_birthdate", e164: "check_e164" };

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

const { text, paren, noted, not: negation, infix, member, inside } = Layout;
const call = (callee: string, ...args: readonly Node[]): Node => ({ kind: "call", callee, args });
const method = (target: Node, name: string, ...args: readonly Node[]): Node => member(target, name, args);
const array = (items: readonly Node[]): Node => ({ kind: "array", items });
const blockOf = (value: Node, statements: readonly Statement[] = []): Block => ({ statements, value });

const noteOf = (c: ConstraintMeta): string => `${c.id}: ${comment(c.title)}`;
const notesOf = (c: ConstraintMeta | undefined): readonly string[] => (c === undefined ? [] : [noteOf(c)]);

type Term = {
  readonly node: Node;
  readonly kind: "owned" | "place";
  readonly stable: boolean;
};

const owned = (node: Node): Term => ({ node, kind: "owned", stable: false });

type Local = { readonly text: string; readonly stable: boolean };
type Env = { readonly locals: ReadonlyMap<Ident, Local>; readonly types: TypeEnv };
const emptyEnv: Env = { locals: new Map(), types: new Map() };

const comparisons: Readonly<Partial<Record<BinaryOp, string>>> = { eq: "==", neq: "!=", lt: "<", le: "<=", gt: ">", ge: ">=" };
const negated: Readonly<Partial<Record<BinaryOp, BinaryOp>>> = { eq: "neq", neq: "eq", lt: "ge", le: "gt", gt: "le", ge: "lt" };

const isBranching = (n: Node): boolean => n.kind === "if" || n.kind === "match" || n.kind === "block";

const isUsed = (e: Expr, name: Ident): boolean => {
  switch (e.kind) {
    case "ref":
      return e.name === name;
    case "let":
      return isUsed(e.value, name) || (e.name !== name && isUsed(e.body, name));
    default: {
      let found = false;
      walkExpr(e, (x) => {
        if (x.kind === "ref" && x.name === name) found = true;
      });
      return found;
    }
  }
};

export const emitBlood = (model: Module, options: BloodOptions): Result<BloodOutput, readonly BloodError[]> => {
  const lowered = lowerActions(model, options);
  if (!lowered.ok) return lowered;
  const { module: m, environment, operations } = lowered.value;
  const errors: BloodError[] = [];
  const typer = Typer.of(m);
  const reachable = reachableOf(m);
  const constDefs = new Map(m.consts.map((c) => [c.name as string, c]));
  const externNames: ReadonlySet<string> = new Set(m.externs.map((x) => x.name));

  const fail = (target: string, reason: string): Node => {
    if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
    return text("()");
  };

  const isSecretDecl = (d: TypeDecl | undefined): boolean => d?.kind === "string" && d.secret === true;
  const isSecret = (t: TyType): boolean => t.kind === "named" && isSecretDecl(typer.decls.get(t.name));
  const partsOf = (d: TypeDecl): readonly TyType[] =>
    d.kind === "record" ? d.fields.map((f) => f.ty) : d.kind === "sum" ? d.variants.flatMap((v) => v.payload ?? []) : [];
  const contains = (t: TyType, found: (t: TyType) => boolean): boolean => {
    if (found(t)) return true;
    switch (t.kind) {
      case "bool":
      case "int":
        return false;
      case "named": {
        const d = typer.decls.get(t.name);
        return d !== undefined && partsOf(d).some((x) => contains(x, found));
      }
      case "set":
      case "list":
        return contains(t.elem, found);
      case "map":
        return contains(t.key, found) || contains(t.value, found);
      case "option":
        return contains(t.inner, found);
      case "result":
        return contains(t.ok, found) || contains(t.err, found);
    }
  };
  const holdsSecret = (t: TyType): boolean => contains(t, isSecret);
  const holdsCollection = (t: TyType): boolean => contains(t, (x) => x.kind === "set" || x.kind === "map");
  const hashed = (t: TyType): void => {
    if (holdsSecret(t)) fail(`型 ${Ty.show(t)}`, "秘密を含む値を、集合の要素か Map のキーにしています");
    if (holdsCollection(t)) fail(`型 ${Ty.show(t)}`, "集合か Map を含む値を、集合の要素か Map のキーにしています");
  };
  const namedDepths = new Map<TypeName, number>();
  const typeDepth = (t: TyType): number => {
    switch (t.kind) {
      case "bool":
      case "int":
        return 0;
      case "named": {
        const known = namedDepths.get(t.name);
        if (known !== undefined) return known;
        const d = typer.decls.get(t.name);
        const depth = d === undefined ? 0 : 1 + Math.max(0, ...partsOf(d).map(typeDepth));
        namedDepths.set(t.name, depth);
        return depth;
      }
      case "set":
      case "list":
        return 1 + typeDepth(t.elem);
      case "map":
        return 1 + Math.max(typeDepth(t.key), typeDepth(t.value));
      case "option":
        return 1 + typeDepth(t.inner);
      case "result":
        return 1 + Math.max(typeDepth(t.ok), typeDepth(t.err));
    }
  };
  const bounded = (t: TyType): void => {
    const depth = typeDepth(t);
    if (depth > typeNestingLimit) fail(`型 ${Ty.show(t)}`, `型の入れ子が ${depth} 段です。上限は ${typeNestingLimit} 段です`);
  };
  const bloodType = (t: TyType): string => {
    bounded(t);
    return typeText(t, { hashed });
  };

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

  const toOwned = (t: Term, ty: TyType): Node => (t.kind === "owned" || isCopy(ty) ? t.node : method(t.node, "clone"));

  const bodyEmitter = (target: string, constant: boolean) => {
    const bind = (env: Env, name: Ident, t: TyType | undefined, stable: boolean): readonly [string, Env] => {
      const local = localName(name);
      return [local, { locals: new Map([...env.locals, [name, { text: local, stable }]]), types: Typer.extend(env.types, name, t) }];
    };
    const unused = (local: string): string => `_${local.replace(/^r#/u, "")}`;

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

    const value = (e: Expr, env: Env, typed = true): Node => toOwned(term(e, env, typed), typeOf(e, env));
    const borrowed = (e: Expr, env: Env, typed = true): Node => term(e, env, typed).node;

    const literal = (type: TypeName, content: string): Node => {
      const d = typer.decls.get(type);
      if (d?.kind !== "id" && d?.kind !== "string" && d?.kind !== "uri") return fail(target, `型 ${type} のリテラルは書けません`);
      const field = isSecretDecl(d) ? { name: "secret", value: call("saniwa.Secret.new", text(quote(content))) } : { name: "text", value: text(quote(content)) };
      return { kind: "struct", name: type, fields: [field] };
    };

    const intLiteral = (n: number): Node => call("saniwa.Int.new", text(integer(n)));

    const fields = (all: readonly FieldInit[], env: Env) => all.map((f) => ({ name: memberName(f.name), value: value(f.value, env) }));

    const closure = (name: Ident, t: TyType, body: Expr, env: Env, typed: boolean): Node => {
      const [local, scope] = bind(env, name, t, false);
      return { kind: "closure", params: [isUsed(body, name) ? local : unused(local)], body: block(body, scope, false, typed) };
    };
    const foldClosure = (e: { readonly acc: Ident; readonly param: Ident; readonly body: Expr }, acc: TyType, elem: TyType, env: Env): Node => {
      const [accName, withAcc] = bind(env, e.acc, acc, false);
      const [param, scope] = bind(withAcc, e.param, elem, false);
      const accUnused = e.acc === e.param || !isUsed(e.body, e.acc);
      return {
        kind: "closure",
        params: [`move ${accUnused ? unused(accName) : accName}: ${bloodType(acc)}`, isUsed(e.body, e.param) ? param : unused(param)],
        body: block(e.body, scope, false, true),
      };
    };

    const reference = (e: Expr & { readonly kind: "ref" }, env: Env): Term => {
      const local = env.locals.get(e.name);
      if (local !== undefined) return { node: text(local.text), kind: "place", stable: local.stable };
      const c = constDefs.get(e.name);
      if (c === undefined) return owned(fail(target, `名前 ${e.name} を参照できません。状態変数は実装に含めません`));
      if (c.role === "choice") return owned(fail(target, `検査のために値を選ぶ定数 ${e.name} を参照しています。実装には値がありません`));
      if (!options.configurable.includes(e.name)) return { node: text(constName(e.name)), kind: "place", stable: false };
      if (constant) return owned(fail(target, `定数の値が、配備ごとに変わる設定 ${e.name} を参照しています`));
      return { node: member(member(text("rules"), "config"), memberName(e.name)), kind: "place", stable: true };
    };

    const updated = (e: Expr & { readonly kind: "with" }, env: Env): Node => {
      const t = typeOf(e.target, env);
      const d = t.kind === "named" ? typer.decls.get(t.name) : undefined;
      if (d?.kind !== "record") return fail(target, "更新する値がレコードではありません");
      const direct = (x: Expr): boolean => x.kind === "ref" || (x.kind === "field" && direct(x.target));
      const base = direct(e.target) ? borrowed(e.target, env) : text("base_");
      const record: Node = {
        kind: "struct",
        name: d.name,
        fields: d.fields.map((f) => {
          const found = e.updates.find((u) => u.name === f.name);
          return {
            name: memberName(f.name),
            value: found === undefined ? toOwned({ node: member(base, memberName(f.name)), kind: "place", stable: false }, f.ty) : value(found.value, env),
          };
        }),
      };
      if (direct(e.target)) return record;
      return { kind: "block", block: blockOf(record, [{ kind: "let", notes: [], name: "base_", value: value(e.target, env) }]) };
    };

    const term = (e: Expr, env: Env, typed: boolean): Term => {
      const inferred = Typer.typeOf(typer, e, env.types);
      if (inferred !== undefined) bounded(inferred);
      switch (e.kind) {
        case "bool":
          return owned(text(String(e.value)));
        case "int":
          return owned(intLiteral(e.value));
        case "idLit":
        case "strLit":
          return owned(literal(e.type, e.value));
        case "durationLit":
          return owned({ kind: "struct", name: e.type, fields: [{ name: "amount", value: intLiteral(e.seconds) }] });
        case "enumLit":
          return owned(text(`${e.type}.${e.member}`));
        case "durationSeconds":
          return owned(method(borrowed(e.value, env), "seconds"));
        case "ref":
          return reference(e, env);
        case "field": {
          const t = term(e.target, env, false);
          return { node: member(t.node, memberName(e.name)), kind: "place", stable: t.stable };
        }
        case "record":
          return owned({ kind: "struct", name: e.type, fields: fields(e.fields, env) });
        case "with":
          return owned(updated(e, env));
        case "variant":
          return owned(e.payload === undefined ? text(`${e.type}.${e.name}`) : call(`${e.type}.${e.name}`, value(e.payload, env)));
        case "some":
          return owned(call(typed ? ".Some" : `Option<${bloodType(e.inner)}>.Some`, value(e.value, env)));
        case "none":
          return owned(text(typed ? ".None" : `Option<${bloodType(e.inner)}>.None`));
        case "ok":
        case "err": {
          const name = e.kind === "ok" ? "Ok" : "Err";
          return owned(call(typed ? `.${name}` : `Result<${bloodType(e.okTy)}, ${bloodType(e.errTy)}>.${name}`, value(e.value, env)));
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
          const args = e.args.map((a) => borrowed(a, env));
          if (constant) return owned(fail(target, `定数の値が関数 ${e.fn} を呼び出しています`));
          const receiver = externNames.has(e.fn) ? member(text("rules"), "externs") : text("rules");
          return owned(method(receiver, memberName(e.fn), ...args));
        }
        case "setLit":
          hashed(e.elem);
          return owned(e.items.length === 0 ? call(`Set.new<${bloodType(e.elem)}>`) : call(`saniwa.set_of<${bloodType(e.elem)}>`, array(e.items.map((i) => value(i, env)))));
        case "contains":
          return owned(
            e.set.kind === "mapKeys"
              ? method(borrowed(e.set.map, env, false), "contains", borrowed(e.item, env))
              : method(borrowed(e.set, env, false), "contains", borrowed(e.item, env)),
          );
        case "union":
          return owned(call("saniwa.set_union", borrowed(e.left, env, false), borrowed(e.right, env, false)));
        case "exclude":
          return owned(call("saniwa.set_exclude", borrowed(e.left, env, false), borrowed(e.right, env, false)));
        case "size":
          return owned(call("saniwa.set_size", borrowed(e.set, env, false)));
        case "quantify": {
          const set = borrowed(e.set, env, false);
          const f = closure(e.param, elemOf(e.set, env), e.body, env, false);
          if (e.op === "mapSet") hashed(elemOf(e, env));
          if (e.op === "filter" || e.op === "mapSet") return owned(call(e.op === "filter" ? "saniwa.set_filter" : "saniwa.set_map", set, f));
          return owned(call(e.op === "exists" ? "saniwa.set_any" : "saniwa.set_all", set, f));
        }
        case "fold":
        case "listFold": {
          const items = e.kind === "fold" ? e.set : e.list;
          const f = foldClosure(e, typeOf(e.init, env), elemOf(items, env), env);
          const source = borrowed(items, env, false);
          return owned(call(e.kind === "fold" ? "saniwa.set_fold" : "saniwa.fold", source, value(e.init, env, false), f));
        }
        case "listLit":
          return owned(e.items.length === 0 ? call(`Vec.new<${bloodType(e.elem)}>`) : call(`saniwa.list_of<${bloodType(e.elem)}>`, array(e.items.map((i) => value(i, env)))));
        case "join": {
          const elem = elemOf(e.list, env);
          if (isSecret(elem) || isSecret(Ty.named(e.into))) return owned(fail(target, "秘密の文字列を連結しています"));
          const isText = (t: TyType): boolean => {
            const d = t.kind === "named" ? typer.decls.get(t.name) : undefined;
            return d?.kind === "id" || d?.kind === "string" || d?.kind === "uri";
          };
          if (!isText(elem) || !isText(Ty.named(e.into))) return owned(fail(target, `文字列を連結して、型 ${e.into} の値を作れません`));
          const part = method(method(text("item"), "as_str"), "to_owned");
          const read: Node = { kind: "closure", params: ["item"], body: blockOf(part) };
          const joined = call("saniwa.join", borrowed(e.list, env, false), text(quote(e.separator)), read);
          return owned({ kind: "struct", name: e.into, fields: [{ name: "text", value: joined }] });
        }
        case "listFilter":
          return owned(call("saniwa.filter_list", borrowed(e.list, env, false), closure(e.param, elemOf(e.list, env), e.body, env, false)));
        case "split": {
          const source = typeOf(e.value, env);
          if (isSecret(source)) return owned(fail(target, "秘密の文字列を分割しています"));
          const into = typer.decls.get(e.into);
          if (into?.kind !== "id" && into?.kind !== "string" && into?.kind !== "uri") return owned(fail(target, `文字列を分割して、型 ${e.into} の値を作れません`));
          const part = method(text("part"), "clone");
          const wrapped = isSecretDecl(into) ? { name: "secret", value: call("saniwa.Secret.new", text("part")) } : { name: "text", value: part };
          const wrap: Node = { kind: "closure", params: ["part"], body: blockOf({ kind: "struct", name: e.into, fields: [wrapped] }) };
          return owned(call("saniwa.split", method(method(borrowed(e.value, env, false), "as_str"), "to_owned"), text(quote(e.separator)), wrap));
        }
        case "mapLit": {
          hashed(e.key);
          if (e.entries.length === 0) return owned(call(`Map.new<${bloodType(e.key)}, ${bloodType(e.value)}>`));
          const entries = e.entries.map((en): Node => ({ kind: "tuple", items: [value(en.key, env), value(en.value, env)] }));
          return owned(call(`saniwa.map_of<${bloodType(e.key)}, ${bloodType(e.value)}>`, array(entries)));
        }
        case "mapBy":
          return owned(call("saniwa.map_by", borrowed(e.set, env, false), closure(e.param, elemOf(e.set, env), e.body, env, false)));
        case "mapGet":
          return owned(call("saniwa.map_at", borrowed(e.map, env, false), borrowed(e.key, env)));
        case "mapPut":
          return owned(call("saniwa.map_put", borrowed(e.map, env, false), value(e.key, env), value(e.value, env)));
        case "mapKeys":
          return owned(call("saniwa.map_keys", borrowed(e.map, env, false)));
        case "representatives":
          return owned(fail(target, `型 ${e.type} の代表値の集合は、検査だけで使う値です`));
      }
    };

    const not = (e: Expr, env: Env): Node => {
      if (e.kind === "constraint") return noted([noteOf(e.constraint)], not(e.body, env));
      if (e.kind === "not") return value(e.operand, env);
      const flipped = e.kind === "binary" ? negated[e.op] : undefined;
      if (e.kind === "binary" && flipped !== undefined) return binary(flipped, e.left, e.right, env);
      return negation(value(e, env));
    };

    const operand = (n: Node): Node =>
      inside(n, (x) => (isBranching(x) || x.kind === "struct" || x.kind === "is" || (x.kind === "infix" && ["&&", "||"].includes(x.symbol)) ? paren(x) : x));

    const side = (e: Expr, env: Env, typed = true): Node =>
      inside(borrowed(e, env, typed), (x) => (x.kind === "infix" || x.kind === "is" || x.kind === "struct" || isBranching(x) ? paren(x) : x));

    const equality = (op: "eq" | "neq", left: Expr, right: Expr, env: Env): Node => {
      const isText = (e: Expr): boolean => e.kind === "strLit" || e.kind === "idLit";
      const isBare = (e: Expr): boolean => e.kind === "variant" && e.payload === undefined;
      if (left.kind === "none" && right.kind !== "none") return equality(op, right, left, env);
      if (right.kind === "none") return method(borrowed(left, env, false), op === "eq" ? "is_none" : "is_some");
      if (isText(left) && !isText(right)) return equality(op, right, left, env);
      if (isBare(left) && !isBare(right)) return equality(op, right, left, env);
      const type = typeOf(left, env);
      const apart = (matched: Node): Node => (op === "eq" ? matched : negation(matched));
      if (type.kind === "named" && isSecret(type)) return apart(call(`${type.name}.same_as`, borrowed(left, env), borrowed(right, env)));
      if (right.kind === "variant" && right.payload === undefined && holdsSecret(type)) {
        return apart({ kind: "is", target: side(left, env), pattern: `.${right.name}` });
      }
      const symbol = comparisons[op] ?? "";
      if (right.kind === "strLit" || right.kind === "idLit") return infix(symbol, method(borrowed(left, env, false), "as_str"), text(quote(right.value)));
      return infix(symbol, side(left, env, false), side(right, env));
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
          return method(borrowed(left, env), op, borrowed(right, env));
        case "lt":
        case "le":
        case "gt":
        case "ge":
          return infix(comparisons[op] ?? "", side(left, env), side(right, env));
      }
    };

    const condition = (e: Expr, env: Env): { readonly notes: readonly string[]; readonly cond: Node } => {
      const n = value(e, env);
      return n.kind === "noted" ? { notes: n.notes, cond: n.node } : { notes: [], cond: n };
    };

    const branchOf = (e: Expr & { readonly kind: "if" }, env: Env, returns: boolean, typed: boolean): Node => {
      const { notes, cond } = condition(e.cond, env);
      return noted(notes, { kind: "if", cond, whenTrue: block(e.whenTrue, env, returns, typed), whenFalse: block(e.whenFalse, env, returns, typed) });
    };

    const matchOf = (e: Expr & { readonly kind: "match" }, env: Env, returns: boolean, typed: boolean): Node => {
      const examined = borrowed(e.scrutinee, env, false);
      const variants = Typer.variantsOf(typer, e.scrutineeTy);
      const arm = (b: MatchBranch) => {
        const payload = variants?.get(b.variant);
        const name = `.${b.variant}`;
        if (payload === undefined) return { pattern: name, body: annotated(notesOf(b.constraint), block(b.body, env, returns, typed)) };
        const used = b.binder !== undefined && isUsed(b.body, b.binder);
        const [local, inner] = b.binder === undefined ? ["_", env] : bind(env, b.binder, payload, false);
        return { pattern: `${name}(${used ? local : "_"})`, body: annotated(notesOf(b.constraint), block(b.body, inner, returns, typed)) };
      };
      const lifted = examined.kind === "noted" ? examined.notes : [];
      const scrutinee = examined.kind === "noted" ? examined.node : examined;
      return noted([...notesOf(e.constraint), ...lifted], { kind: "match", scrutinee, arms: e.branches.map(arm) });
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
          const aliased = bound.kind === "place" && bound.stable && bound.node.kind !== "text";
          const [name, scope] = bind(env, e.name, t, false);
          const node = aliased ? bound.node : toOwned(bound, t);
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

    const params = (ps: readonly Param[], body: Expr): { readonly declared: readonly string[]; readonly env: Env } => {
      let env = emptyEnv;
      const declared: string[] = [];
      for (const p of ps) {
        const [name, next] = bind(env, p.name, p.ty, true);
        declared.push(`${isUsed(body, p.name) ? name : unused(name)}: ${bloodType(p.ty)}`);
        env = next;
      }
      return { declared, env };
    };

    return { value, block, params };
  };

  const signature = (head: string, params: readonly string[], returns: string, level: number): string => {
    const line = `${head}(${params.join(", ")}) -> ${returns}`;
    return level + line.length + 2 <= Layout.maxWidth ? line : `${head}(\n${indented(params.map((p) => `${p},`))}\n) -> ${returns}`;
  };

  const attributes = (traits: readonly string[]): readonly string[] => (traits.length === 0 ? [] : [`@derive(${traits.join(", ")})`]);

  const derives = (d: TypeDecl): readonly string[] => {
    const t = Ty.named(d.name);
    if (holdsSecret(t)) return [];
    return [
      ...(isCopyDecl(d) ? ["Copy"] : []),
      "std.Eq",
      ...(holdsCollection(t) ? [] : ["std.Hash"]),
      ...(d.kind === "enum" || (d.kind === "sum" && isCopyDecl(d)) ? ["std.Show"] : []),
    ];
  };

  const declared = (d: TypeDecl, head: string, lines: readonly string[]): string => [...attributes(derives(d)), braced(head, lines)].join("\n");

  const option = (v: number | undefined): string => (v === undefined ? ".None" : `.Some(${integer(v)})`);

  const parser = (name: string, input: string, checked: string, pattern: string, made: string): string =>
    [
      `pub fn ${name}.parse(${input}) -> Result<${name}, saniwa.ParseError> {`,
      `    match ${checked} {`,
      `        .Ok(${pattern}) => .Ok(${made}),`,
      "        .Err(error) => .Err(error.clone()),",
      "    }",
      "}",
    ].join("\n");

  const textType = (d: TypeDecl & { readonly kind: "id" | "string" | "uri" }, checked: string): readonly string[] =>
    isSecretDecl(d)
      ? [
          declared(d, `pub struct ${d.name}`, ["priv secret: saniwa.Secret"]),
          parser(d.name, "text: str", checked, "_", `${d.name} { secret: saniwa.Secret.new(text) }`),
          `pub fn ${d.name}.reveal(value: ${d.name}) -> view str { value.secret.reveal() }`,
          `pub fn ${d.name}.same_as(left: ${d.name}, right: ${d.name}) -> bool { left.secret.same_as(right.secret) }`,
        ]
      : [
          declared(d, `pub struct ${d.name}`, ["priv text: str"]),
          parser(d.name, "text: str", checked, "_", `${d.name} { text: text.clone() }`),
          `pub fn ${d.name}.as_str(value: ${d.name}) -> view str { value.text }`,
        ];

  const typeDecl = (d: TypeDecl): string => {
    const note = "constraint" in d && d.constraint !== undefined ? `${doc(noteOf(d.constraint))}\n` : "";
    const name = quote(d.name);
    const items = (all: readonly string[]): string => `${note}${all.join("\n\n")}`;
    switch (d.kind) {
      case "id":
        return items(textType(d, `saniwa.check_id(${name}, text)`));
      case "string": {
        const checker = d.notBlank === true ? "check_non_blank_string" : "check_string";
        const checked = `saniwa.${checker}(${name}, text, .${charsets[d.charset]}, ${option(d.minLength)}, ${option(d.maxLength)})`;
        return items(textType(d, d.format === undefined ? checked : `saniwa.${formatChecks[d.format]}(${name}, text, ${checked})`));
      }
      case "uri": {
        const schemes = d.schemes === undefined ? ".None" : `.Some([${d.schemes.map(quote).join(", ")}])`;
        return items(textType(d, `saniwa.check_uri(${name}, text, ${schemes})`));
      }
      case "bytes":
        return items([
          declared(d, `pub struct ${d.name}`, ["priv bytes: Vec<u8>"]),
          parser(d.name, "move bytes: Vec<u8>", `saniwa.check_bytes(${name}, bytes.len(), ${option(d.length)})`, "_", `${d.name} { bytes }`),
          `pub fn ${d.name}.as_bytes(value: ${d.name}) -> [u8] from { value } { value.bytes.view_of() }`,
        ]);
      case "duration":
        return items([
          declared(d, `pub struct ${d.name}`, ["priv amount: saniwa.Int"]),
          parser(d.name, "seconds: i64", `saniwa.check_seconds(${name}, seconds, ${option(d.min)}, ${option(d.max)})`, "amount", `${d.name} { amount }`),
          `pub fn ${d.name}.seconds(value: ${d.name}) -> saniwa.Int { value.amount }`,
        ]);
      case "enum":
        return declared(d, `pub enum ${d.name}`, d.members.map((x) => `${x},`));
      case "record":
        return declared(d, `pub struct ${d.name}`, d.fields.map((f) => `pub ${memberName(f.name)}: ${bloodType(f.ty)}`));
      case "sum":
        return declared(d, `pub enum ${d.name}`, d.variants.map((v) => (v.payload === undefined ? `${v.name},` : `${v.name}(${bloodType(v.payload)}),`)));
    }
  };

  const within = (target: string, body: Block): Block => {
    const size = Layout.sizeOf(body);
    const counted: readonly (readonly [string, number])[] = [["let", size.lets], ["&& と ||", size.operators], ["else if", size.elseIfs]];
    for (const [label, n] of counted) {
      if (n > limit) fail(target, `1つの関数に並ぶ ${label} が ${n} 個あります。確認した上限は ${limit} 個です`);
    }
    const depth = Layout.depthOf(body);
    if (depth.nesting > nestingLimit) fail(target, `式の入れ子の深さが ${depth.nesting} です。上限は ${nestingLimit} です`);
    if (depth.chain > chainLimit) fail(target, `let、&&、||、else if、式の入れ子を合わせた深さが ${depth.chain} です。上限は ${chainLimit} です`);
    return depth.nesting > nestingLimit || depth.chain > chainLimit ? blockOf(text("()")) : body;
  };

  const fnDef = (f: FnDef): string => {
    const body = bodyEmitter(`関数 ${f.name}`, false);
    const { declared: params, env } = body.params(f.params, f.body);
    const written = within(`関数 ${f.name}`, body.block(f.body, env, true, true));
    return [
      doc(f.summary),
      `pub ${signature(`fn Rules.${memberName(f.name)}<E: Externs>`, ["rules: Rules<E>", ...params], bloodType(f.returns), 4)} {`,
      `    ${Layout.writeBlock(written, 4)}`,
      "}",
    ].join("\n");
  };

  const constValue = (c: ConstDef): Node => within(`定数 ${c.name}`, blockOf(bodyEmitter(`定数 ${c.name}`, true).value(c.value, emptyEnv))).value;
  const constNote = (c: ConstDef): readonly string[] => (c.constraint === undefined ? [] : [doc(noteOf(c.constraint))]);

  const externFn = (x: ExternDecl): string =>
    [
      doc(`${x.summary} (${x.runtime})${x.contract === undefined ? "" : `。契約のテストベクター: ${x.contract.vectors}`}`),
      signature(
        `fn ${memberName(x.name)}`,
        ["e: Self", ...x.params.map((p) => `${externParamName(p.name)}: ${bloodType(p.ty)}`)],
        bloodType(x.failure === undefined ? x.returns : Ty.result(x.returns, x.failure)),
        4,
      ),
    ].join("\n");

  const ruleDefinitions = (): readonly string[] =>
    [...new Set(m.ruleSets.map((r) => r.ids))].map((ids) => {
      const rules = m.ruleSets.filter((r) => r.ids === ids).flatMap((r) => r.rules);
      const decl = typer.decls.get(ids);
      const members: readonly string[] = decl?.kind === "enum" ? decl.members : [];
      const definition = (name: string): Node => {
        const found: readonly RuleDecl[] = rules.filter((r) => r.member === name);
        const [rule] = found;
        if (rule === undefined || found.length > 1) return fail(`規則 ${ids}.${name}`, `定義が ${found.length} 件あります。1件でなければなりません`);
        return {
          kind: "struct",
          name: "saniwa.RuleDefinition",
          fields: [
            { name: "constraint", value: text(quote(rule.constraint.id)) },
            { name: "title", value: text(quote(rule.constraint.title)) },
            { name: "field", value: text(quote(rule.field)) },
            { name: "severity", value: text(`saniwa.RuleSeverity.${rule.severity === "violation" ? "Violation" : "Warning"}`) },
          ],
        };
      };
      const body: Node = { kind: "match", scrutinee: text("rule"), arms: members.map((x) => ({ pattern: `.${x}`, body: blockOf(definition(x)) })) };
      return `/// 規則の制約と重さ\npub fn ${ids}.definition(rule: ${ids}) -> saniwa.RuleDefinition {\n    ${Layout.write(body, 4, 4, 0)}\n}`;
    });

  for (const name of takenTypes) if (m.types.some((t) => (t.name as string) === name)) fail(`型 ${name}`, "生成物が使う名前と重なっています");
  for (const t of m.types) {
    const names: readonly string[] = t.kind === "enum" ? t.members : t.kind === "sum" ? t.variants.map((v) => v.name) : [];
    if (names.includes("Self")) fail(`型 ${t.name}`, "構成子 Self は、Blood の予約語と重なっています");
  }
  for (const f of m.fns) if (["new", "config", "clone"].includes(plainMember(f.name))) fail(`名前 ${f.name}`, "生成物が使う名前と重なっています");
  const reservedMethods = [...m.fns.filter((f) => plainMember(f.name) === "copy"), ...m.externs.filter((x) => ["copy", "clone", "to_owned"].includes(plainMember(x.name)))];
  for (const f of reservedMethods) fail(`名前 ${f.name}`, "Blood が予約するメソッド名と重なっています");
  for (const [first, second, written] of collisionsOf(m)) fail(`名前 ${second}`, `生成物で ${first} と同じ名前 ${written} になります`);
  for (const c of m.consts) if (m.types.some((t) => (t.name as string) === constName(c.name))) fail(`定数 ${c.name}`, "生成物が使う名前と重なっています");
  if (["runtime", "saniwa", "std"].includes(m.name)) fail(`モジュール ${m.name}`, "ランタイムの名前と重なっています");
  if (keywords.has(m.name) || m.name === "blood") fail(`モジュール ${m.name}`, "Blood の予約語と重なっています");
  if (m.name === "tests") fail(`モジュール ${m.name}`, "Blood がテストとして扱うファイルの名前になります");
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
  for (const t of types) bounded(Ty.named(t.name));
  for (const t of types) {
    const handled = typeFields[t.kind];
    for (const key of Object.keys(t)) if (key !== "kind" && key !== "name" && !Object.hasOwn(handled, key)) fail(`型 ${t.name}`, `Blood の生成器が扱わない指定 ${key} があります`);
  }

  const embeddedConst = (c: ConstDef): string => {
    const head = `pub const ${constName(c.name)}: ${bloodType(c.ty)} = `;
    return [...constNote(c), `${head}${Layout.write(constValue(c), 0, head.length, 0)}`].join("\n");
  };

  const constructor = (): string => {
    const checked = configured.flatMap((c) => m.configRules.filter((r) => r.const === c.name).map((r) =>
      `if !rules.${memberName(r.fn)}(rules.config.${memberName(c.name)}) {\n    return .Err(saniwa.ConfigError { setting: ${quote(c.name)} })\n}`));
    const body = checked.length === 0 ? [".Ok(Rules { externs, config })"] : ["let rules = Rules { externs, config }", ...checked, ".Ok(rules)"];
    const head = signature("pub fn Rules.new<E: Externs>", ["move externs: E", "move config: Config"], "Result<Rules<E>, saniwa.ConfigError>", 0);
    return `/// 設定値が条件に反すれば失敗する\n${braced(head, body)}`;
  };

  const items: readonly string[] = [
    ...types.map(typeDecl),
    ...ruleDefinitions(),
    ...embedded.map(embeddedConst),
    `/// 配備ごとに実装を渡す外部関数\n${braced("pub trait Externs", externs.map(externFn), "\n\n")}`,
    `/// 配備ごとに値を渡す設定\n${[
      ...attributes(configured.some((c) => holdsSecret(c.ty)) ? [] : ["std.Eq"]),
      braced("pub struct Config", configured.map((c) => [...constNote(c), `pub ${memberName(c.name)}: ${bloodType(c.ty)}`].join("\n"))),
    ].join("\n")}`,
    `/// モデル検査で使う設定。本番では使わない\npub fn Config.model_checking() -> Config {\n    ${Layout.write(
      { kind: "struct", name: "Config", fields: configured.map((c) => ({ name: memberName(c.name), value: constValue(c) })) },
      4,
      4,
      0,
    )}\n}`,
    "/// 外部関数と、条件を満たす設定を束ねた、規則と状態遷移。どの関数も、引数から結果を計算するだけで、状態を持たない\npub struct Rules<E> {\n    priv externs: E\n    priv config: Config\n}",
    constructor(),
    "pub fn Rules.config<E: Externs>(rules: Rules<E>) -> view Config { rules.config }",
    ...fns.map(fnDef),
  ];

  const packageName = `saniwa-${m.name.replace(/[A-Z]/gu, (c) => `-${c.toLowerCase()}`)}`;
  const header = [
    `// ${m.name}: DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。`,
    "//",
    "// 関数とフィールドの名前は、DSL の名前の大文字を、下線と小文字に置き換えたものである。",
    "// Blood の予約語と同じ名前には r# を付ける。priv は priv_ にする。",
    "//",
    "// 使う前に確認する制限:",
    `// - Blood ${bloodVersion} は pre-alpha で、版の間の互換性を保証しない。`,
    "// - 整数が安全な整数の範囲を超えるか、Map に無いキーを引くと trap し、プロセスが終了する。",
    "// - Map と Set のハッシュには乱数の種が無い。攻撃者が選ぶキーの数は、呼び出し側が制限する。",
    "// - std.json は、対になっていないサロゲートを U+FFFD に置き換える。JSON から値を作る呼び出し側は、置き換えの後の値を受け取る。",
    "// - 状態の部分的な読み込みに対応しない。呼び出し側は、集合と Map の全体を渡す。",
    "//",
    `// 検査用の履歴だけに使う関数は含まない: ${omitted.length === 0 ? "なし" : omitted.map((f) => f.name).join("、")}`,
    `// 環境が起こすので含まないアクション: ${environment.length === 0 ? "なし" : environment.join("、")}`,
  ].join("\n");
  const source = `${[header, `namespace ${m.name}`, ...items].join("\n\n")}\n`;

  const generatedNote = "// DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。";
  const manifest = [generatedNote, "Package {", `    name: "${packageName}"`, '    version: "0.1.0"', "}", ""].join("\n");
  const workspace = [
    generatedNote,
    "Workspace {",
    '    members: ["."]',
    `    toolchain: "${bloodVersion}"`,
    "}",
    "",
  ].join("\n");

  const written: readonly (readonly [string, string])[] = [
    ["workspace.blood", workspace],
    ["package.blood", manifest],
    ...fixedSources.map((file) => [file, fs.readFileSync(new URL(`./${file}`, import.meta.url), "utf8")] as const),
    [`${m.name}.blood`, source],
  ];
  const overlapping = new Set(written.map(([name]) => name.toLowerCase())).size !== written.length;
  if (overlapping) fail(`モジュール ${m.name}`, "生成するファイルの名前が重なっています");
  if (errors.length > 0) return Result.err(errors);
  const files = new Map<string, string>(written);
  return Result.ok({ files, functions: fns.map((f) => f.name), omittedFunctions: omitted.map((f) => f.name), operations });
};
