import fs from "node:fs";
import path from "node:path";
import { Typer } from "../../cone/typer.ts";
import type { TypeEnv } from "../../cone/typer.ts";
import type { BinaryOp, ConstDef, Expr, ExternDecl, FnDef, MatchBranch, Module, Param, RuleDecl, Ty as TyType, TypeDecl } from "../../ir/ir.ts";
import { Ty } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import type { ConstraintMeta } from "../../ir/provenance.ts";
import { walkExpr } from "../../ir/transform.ts";
import { Result } from "../../result.ts";
import { Doc } from "../doc.ts";
import { lowerActions } from "../implementation/lower.ts";
import { reachableOf } from "../implementation/reachable.ts";

export type JavaError = { readonly target: string; readonly reason: string };

export type JavaOptions = { readonly configurable: readonly string[]; readonly environment: readonly string[] };

export type JavaOutput = {
  // 鍵は、生成先のディレクトリからの相対パス
  readonly files: ReadonlyMap<string, string>;
  readonly functions: readonly string[];
  readonly omittedFunctions: readonly string[];
  readonly operations: readonly string[];
};

const width = 120;
const rootPackage = "saniwa";
const runtimePackage = `${rootPackage}.runtime`;
const runtimeDir = path.join(import.meta.dirname, "runtime");

const keywords: ReadonlySet<string> = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue", "default", "do",
  "double", "else", "enum", "extends", "false", "final", "finally", "float", "for", "goto", "if", "implements", "import",
  "instanceof", "int", "interface", "long", "native", "new", "null", "package", "private", "protected", "public", "return",
  "short", "static", "strictfp", "super", "switch", "synchronized", "this", "throw", "throws", "transient", "true", "try",
  "void", "volatile", "while", "yield",
]);
// 引数の無いメソッドとして Object が持つ名前。関数とフィールドには使えない
const objectMethods: ReadonlySet<string> = new Set(["clone", "finalize", "getClass", "hashCode", "notify", "notifyAll", "toString", "wait"]);
// 局所変数が、生成物のフィールドとパッケージの名前を隠さないようにする
const hiddenByLocals: ReadonlySet<string> = new Set(["config", "externs", "java", rootPackage]);

const runtimeNames = ["Bytes", "Charset", "Constraint", "Ints", "Let", "NonNull", "Option", "ParseError", "Result", "ValueList", "ValueMap", "ValueSet"] as const;
type LibraryName = (typeof runtimeNames)[number] | "Map" | "Objects";
const libraryPackages: ReadonlyMap<string, string> = new Map([
  ...runtimeNames.map((n) => [n, runtimePackage] as const),
  ["Map", "java.util"],
  ["Objects", "java.util"],
]);
const languageNames: ReadonlySet<string> = new Set(["Boolean", "Long", "Object", "Override", "String"]);

const quote = (s: string): string => JSON.stringify(s);
// コメントの中でも、\u で始まる並びは文字として解釈される
const comment = (s: string): string => s.replace(/\s+/gu, " ").replaceAll("*/", "* /").replaceAll("\\u", "\\\\u");
const javadoc = (s: string): string => comment(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("@", "&#64;");
const docComment = (s: string): Doc => `/** ${javadoc(s)} */`;
const capitalized = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const constantName = (s: string): string =>
  s.replace(/([a-z0-9])([A-Z])/gu, "$1_$2").replace(/([A-Z])([A-Z][a-z])/gu, "$1_$2").toUpperCase();

const refersTo = (e: Expr, name: Ident): boolean => {
  let found = false;
  walkExpr(e, (x) => {
    if (x.kind === "ref" && x.name === name) found = true;
  });
  return found;
};

const isPrimitive = (t: TyType): boolean => t.kind === "bool" || t.kind === "int";

// 1つのファイルで参照する型の名前と import
type File = {
  readonly library: (name: LibraryName) => string;
  readonly own: (name: string) => string;
  readonly type: (t: TyType) => string;
  readonly boxed: (t: TyType) => string;
  readonly imports: () => readonly string[];
};

// nested は、入れ子の型の名前。同じ名前の外側の型は、パッケージ名を付けて参照する
const fileOf = (ownPackage: string, nested: ReadonlySet<string>): File => {
  const imports = new Set<string>();
  const library = (name: LibraryName): string => {
    const qualified = `${libraryPackages.get(name) ?? ""}.${name}`;
    if (nested.has(name)) return qualified;
    imports.add(qualified);
    return name;
  };
  const own = (name: string): string => (nested.has(name) ? `${ownPackage}.${name}` : name);
  const boxed = (t: TyType): string => (t.kind === "bool" ? "Boolean" : t.kind === "int" ? "Long" : type(t));
  const type = (t: TyType): string => {
    switch (t.kind) {
      case "bool":
        return "boolean";
      case "int":
        return "long";
      case "named":
        return own(t.name);
      case "set":
        return `${library("ValueSet")}<${boxed(t.elem)}>`;
      case "list":
        return `${library("ValueList")}<${boxed(t.elem)}>`;
      case "map":
        return `${library("ValueMap")}<${boxed(t.key)}, ${boxed(t.value)}>`;
      case "option":
        return `${library("Option")}<${boxed(t.inner)}>`;
      case "result":
        return `${library("Result")}<${boxed(t.ok)}, ${boxed(t.err)}>`;
    }
  };
  return { library, own, type, boxed, imports: () => [...imports].sort() };
};

type Env = { readonly names: ReadonlyMap<Ident, string>; readonly scope: ReadonlySet<string>; readonly types: TypeEnv };
const emptyEnv: Env = { names: new Map(), scope: new Set(), types: new Map() };

// 値を返す文。switch 式の腕では yield、関数とラムダ式では return になる
type Exit = "return" | "yield";

const Level = { conditional: 0, or: 1, and: 2, equality: 3, comparison: 4, unary: 5, primary: 6 } as const;
type Level = (typeof Level)[keyof typeof Level];

const comparisons: Readonly<Partial<Record<BinaryOp, string>>> = { lt: "<", le: "<=", gt: ">", ge: ">=" };
const primitiveKinds: ReadonlySet<Expr["kind"]> = new Set(["bool", "int", "binary", "not", "contains", "size", "durationSeconds", "field", "call"]);
const quantifiers = { exists: "anyMatch", forall: "allMatch", filter: "filter" } as const;

const needsStatements = (e: Expr): boolean =>
  e.kind === "let" ||
  (e.kind === "if" && (e.cond.kind === "constraint" || [e.whenTrue, e.whenFalse].some((x) => ["let", "match", "if"].includes(x.kind))));

export const emitJava = (model: Module, options: JavaOptions): Result<JavaOutput, readonly JavaError[]> => {
  const lowered = lowerActions(model, options);
  if (!lowered.ok) return lowered;
  const { module: m, environment, operations } = lowered.value;
  const errors: JavaError[] = [];
  const typer = Typer.of(m);
  const reachable = reachableOf(m);
  const constDefs = new Map(m.consts.map((c) => [c.name as string, c]));
  const configurable: ReadonlySet<string> = new Set(options.configurable);
  const ownPackage = `${rootPackage}.${m.name.toLowerCase()}`;
  const provider = `${capitalized(m.name)}Provider`;

  const fail = (target: string, reason: string): string => {
    if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
    return "null";
  };

  const declOf = (t: TyType | undefined): TypeDecl | undefined => (t?.kind === "named" ? typer.decls.get(t.name) : undefined);

  const splitTargets = new Set<string>();
  for (const root of [...m.fns.map((f) => f.body), ...m.consts.map((c) => c.value)]) {
    walkExpr(root, (e) => {
      if (e.kind === "split") splitTargets.add(e.into);
    });
  }

  const bodyEmitter = (target: string, file: File, constant: (c: ConstDef) => string) => {
    const bind = (env: Env, name: Ident, t: TyType | undefined): readonly [string, Env] => {
      let candidate: string = name;
      for (let i = 2; keywords.has(candidate) || hiddenByLocals.has(candidate) || env.scope.has(candidate); i += 1) candidate = `${name}_${i}`;
      return [
        candidate,
        { names: new Map([...env.names, [name, candidate]]), scope: new Set([...env.scope, candidate]), types: Typer.extend(env.types, name, t) },
      ];
    };

    const typeOf = (e: Expr, env: Env): TyType | undefined => Typer.typeOf(typer, e, env.types);
    const typed = (e: Expr, env: Env, show: (t: TyType) => string): string => {
      const t = typeOf(e, env);
      return t === undefined ? fail(target, `式 ${e.kind} の型を決められません`) : show(t);
    };
    const boxedOf = (e: Expr, env: Env): string => typed(e, env, file.boxed);
    const elemOf = (items: Expr, env: Env): TyType | undefined => Typer.elemOf(typeOf(items, env));

    const call = (fn: Doc, args: readonly Doc[]): Doc => [fn, Doc.list("(", args, ")")];
    const generic = (owner: Doc, method: string, args: readonly Doc[], witness: string | undefined): Doc =>
      call([owner, ".", witness === undefined ? "" : `<${witness}>`, method], args);

    const equality = (left: Expr, right: Expr, env: Env): "operator" | "method" | "nullSafe" => {
      const t = typeOf(left, env) ?? typeOf(right, env);
      if (t === undefined) {
        fail(target, `式 ${left.kind} の型を決められません`);
        return "method";
      }
      if (declOf(t)?.kind === "enum") return "operator";
      if (!isPrimitive(t)) return "method";
      // ラムダ式の引数や Map の値は Long や Boolean なので、両辺がそうなら == は参照を比べてしまう
      return primitiveKinds.has(left.kind) || primitiveKinds.has(right.kind) ? "operator" : "nullSafe";
    };

    const levelOf = (e: Expr, env: Env): Level => {
      if (e.kind === "if" || e.kind === "match") return Level.conditional;
      if (e.kind === "not") return Level.unary;
      if (e.kind !== "binary") return Level.primary;
      switch (e.op) {
        case "or":
        case "implies":
          return Level.or;
        case "and":
          return Level.and;
        case "add":
        case "sub":
          return Level.primary;
        case "eq":
          return equality(e.left, e.right, env) === "operator" ? Level.equality : Level.primary;
        case "neq":
          return equality(e.left, e.right, env) === "operator" ? Level.equality : Level.unary;
        default:
          return Level.comparison;
      }
    };
    const operand = (e: Expr, env: Env, least: Level, inferred = true): Doc =>
      levelOf(e, env) >= least ? expr(e, env, inferred) : ["(", expr(e, env, inferred), ")"];
    const receiver = (e: Expr, env: Env): Doc => operand(e, env, Level.primary, false);

    const lambda = (binders: readonly (readonly [Ident, TyType | undefined])[], body: Expr, env: Env): Doc => {
      let scope = env;
      const names: string[] = [];
      for (const [name, t] of binders) {
        const [java, next] = bind(scope, name, t);
        names.push(java);
        scope = next;
      }
      const head = `${names.length === 1 ? names.join("") : `(${names.join(", ")})`} -> `;
      return needsStatements(body) ? [head, Doc.block(statements(body, scope, "return"))] : [head, expr(body, scope)];
    };

    // inferred は、代入先の型から型引数が決まる場所かどうか。決まらない場所では型引数を書く
    const expr = (e: Expr, env: Env, inferred = true): Doc => {
      const witness = (show: () => string): string | undefined => (inferred ? undefined : show());
      switch (e.kind) {
        case "bool":
          return String(e.value);
        case "int":
          return `${e.value}L`;
        case "idLit":
        case "strLit":
          return `${file.own(e.type)}.of(${quote(e.value)})`;
        case "durationLit":
          return `${file.own(e.type)}.of(${e.seconds}L)`;
        case "enumLit":
          return `${file.own(e.type)}.${constantName(e.member)}`;
        case "durationSeconds":
          return [receiver(e.value, env), ".seconds()"];
        case "ref": {
          const local = env.names.get(e.name);
          if (local !== undefined) return local;
          const c = constDefs.get(e.name);
          if (c === undefined) return fail(target, `名前 ${e.name} を参照できません。状態変数は実装に含めません`);
          if (c.role === "choice") return fail(target, `検査のために値を選ぶ定数 ${e.name} を参照しています。実装には値がありません`);
          return constant(c);
        }
        case "field":
          return [receiver(e.target, env), `.${e.name}()`];
        case "record": {
          const decl = typer.decls.get(e.type);
          if (decl?.kind !== "record") return fail(target, `型 ${e.type} はレコードではありません`);
          return call(
            `new ${file.own(e.type)}`,
            decl.fields.map((f) => {
              const init = e.fields.find((x) => x.name === f.name);
              return init === undefined ? fail(target, `型 ${e.type} のフィールド ${f.name} の値がありません`) : expr(init.value, env);
            }),
          );
        }
        case "with":
          return [receiver(e.target, env), e.updates.map((f) => call(`.with${capitalized(f.name)}`, [expr(f.value, env)]))];
        case "variant":
          return call(`new ${file.own(e.type)}.${e.name}`, e.payload === undefined ? [] : [expr(e.payload, env)]);
        case "some":
          return generic(file.library("Option"), "some", [expr(e.value, env)], witness(() => file.boxed(e.inner)));
        case "none":
          return generic(file.library("Option"), "none", [], witness(() => file.boxed(e.inner)));
        case "ok":
        case "err":
          return generic(file.library("Result"), e.kind, [expr(e.value, env)], witness(() => `${file.boxed(e.okTy)}, ${file.boxed(e.errTy)}`));
        case "constraint":
          return [`/* ${e.constraint.id} */ `, operand(e.body, env, Level.primary)];
        case "not":
          return ["!", operand(e.operand, env, Level.unary)];
        case "binary":
          return binary(e.op, e.left, e.right, env);
        case "if":
          return Doc.group([
            operand(e.cond, env, Level.equality),
            Doc.indent([Doc.line, "? ", operand(e.whenTrue, env, Level.or, inferred), Doc.line, ": ", expr(e.whenFalse, env, inferred)]),
          ]);
        case "match":
          return [
            e.constraint === undefined ? "" : `/* ${e.constraint.id} */ `,
            "switch (",
            scrutinee(e.scrutinee, e.scrutineeTy, env),
            ") ",
            Doc.block(e.branches.flatMap((b) => branch(b, e.scrutineeTy, env, inferred))),
          ];
        case "let": {
          const body = lambda([[e.name, typeOf(e.value, env)]], e.body, env);
          return generic(file.library("Let"), "in", [expr(e.value, env), body], `${boxedOf(e.value, env)}, ${boxedOf(e, env)}`);
        }
        case "call":
          return call(e.fn, e.args.map((a) => expr(a, env)));
        case "setLit":
        case "listLit":
          return generic(file.library(e.kind === "setLit" ? "ValueSet" : "ValueList"), "of", e.items.map((i) => expr(i, env)), witness(() => file.boxed(e.elem)));
        case "contains":
          return e.set.kind === "mapKeys"
            ? [receiver(e.set.map, env), call(".containsKey", [expr(e.item, env)])]
            : [receiver(e.set, env), call(".contains", [expr(e.item, env)])];
        case "union":
        case "exclude":
          return [receiver(e.left, env), call(`.${e.kind}`, [expr(e.right, env)])];
        case "size":
          return [receiver(e.set, env), ".size()"];
        case "quantify": {
          const elem = elemOf(e.set, env);
          const body = lambda([[e.param, elem]], e.body, env);
          if (e.op !== "mapSet") return [receiver(e.set, env), call(`.${quantifiers[e.op]}`, [body])];
          return generic(receiver(e.set, env), "map", [body], witness(() => boxedOf(e.body, extended(env, e.param, elem))));
        }
        case "fold":
        case "listFold": {
          const items = e.kind === "fold" ? e.set : e.list;
          const binders = [[e.acc, typeOf(e.init, env)], [e.param, elemOf(items, env)]] as const;
          return generic(receiver(items, env), "fold", [expr(e.init, env), lambda(binders, e.body, env)], boxedOf(e.init, env));
        }
        case "split":
          return generic(
            file.library("ValueList"),
            "split",
            [[receiver(e.value, env), ".value()"], quote(e.separator), `${file.own(e.into)}::fromSplit`],
            witness(() => file.own(e.into)),
          );
        case "mapLit":
          return generic(
            file.library("ValueMap"),
            "ofEntries",
            e.entries.map((en) => call(`${file.library("Map")}.entry`, [expr(en.key, env), expr(en.value, env)])),
            witness(() => `${file.boxed(e.key)}, ${file.boxed(e.value)}`),
          );
        case "mapBy": {
          const elem = elemOf(e.set, env);
          return generic(
            receiver(e.set, env),
            "associateWith",
            [lambda([[e.param, elem]], e.body, env)],
            witness(() => boxedOf(e.body, extended(env, e.param, elem))),
          );
        }
        case "mapGet":
          return [receiver(e.map, env), call(".get", [expr(e.key, env)])];
        case "mapPut":
          return [receiver(e.map, env), call(".put", [expr(e.key, env), expr(e.value, env)])];
        case "mapKeys":
          return [receiver(e.map, env), ".keys()"];
        case "representatives":
          return fail(target, `型 ${e.type} の代表値の集合は、検査だけで使う値です`);
      }
    };

    const extended = (env: Env, name: Ident, t: TyType | undefined): Env => ({ ...env, types: Typer.extend(env.types, name, t) });

    const binary = (op: BinaryOp, left: Expr, right: Expr, env: Env): Doc => {
      const infix = (symbol: string, l: Doc, r: Doc): Doc => Doc.group([l, Doc.indent([Doc.line, `${symbol} `, r])]);
      // or の中の and は、優先順位で決まるが、読みやすさのために括弧で囲む
      const disjunct = (e: Expr): Doc => operand(e, env, levelOf(e, env) === Level.or ? Level.or : Level.equality);
      switch (op) {
        case "and":
          return infix("&&", operand(left, env, Level.and), operand(right, env, Level.and));
        case "or":
          return infix("||", disjunct(left), disjunct(right));
        case "implies":
          return infix("||", ["!", operand(left, env, Level.unary)], disjunct(right));
        case "add":
        case "sub":
          return call(`${file.library("Ints")}.${op}`, [expr(left, env), expr(right, env)]);
        case "eq":
        case "neq":
          switch (equality(left, right, env)) {
            case "operator":
              return infix(op === "eq" ? "==" : "!=", operand(left, env, Level.unary, false), operand(right, env, Level.unary, false));
            case "method":
              return [op === "eq" ? "" : "!", receiver(left, env), call(".equals", [expr(right, env, false)])];
            case "nullSafe":
              return [op === "eq" ? "" : "!", call(`${file.library("Objects")}.equals`, [expr(left, env, false), expr(right, env, false)])];
          }
      }
      const symbol = comparisons[op] ?? fail(target, `演算 ${op} を生成できません`);
      return infix(symbol, operand(left, env, Level.unary), operand(right, env, Level.unary));
    };

    // 構成子の式は sealed interface より狭い型になるので、すべての構成子で分岐できる型へ戻す
    const scrutinee = (e: Expr, t: TyType, env: Env): Doc =>
      declOf(t)?.kind === "sum" && ["variant", "if", "match"].includes(e.kind)
        ? generic(file.library("Let"), "as", [expr(e, env)], file.type(t))
        : expr(e, env, false);

    const pattern = (b: MatchBranch, t: TyType, env: Env): readonly [string, Env] => {
      if (declOf(t)?.kind === "enum") return [constantName(b.variant), env];
      const owner = t.kind === "option" ? file.library("Option") : t.kind === "result" ? file.library("Result") : file.type(t);
      const payload = Typer.variantsOf(typer, t)?.get(b.variant);
      if (payload === undefined) return [`${owner}.${b.variant}()`, env];
      const [name, scope] = bind(env, b.binder ?? ("ignored" as Ident), payload);
      return [`${owner}.${b.variant}(var ${name})`, scope];
    };

    const note = (c: ConstraintMeta | undefined): readonly Doc[] => (c === undefined ? [] : [`// ${c.id}: ${comment(c.title)}`]);

    // 腕の本体の先頭にある制約は、case の前にまとめて書く
    const branch = (b: MatchBranch, t: TyType, env: Env, inferred: boolean): readonly Doc[] => {
      const notes: Doc[] = [...note(b.constraint)];
      const [label, scope] = pattern(b, t, env);
      let { body } = b;
      while (body.kind === "constraint") {
        notes.push(...note(body.constraint));
        body = body.body;
      }
      if (body.kind === "match") {
        const { constraint, ...rest } = body;
        notes.push(...note(constraint));
        body = rest;
      }
      const value = needsStatements(body) ? Doc.block(statements(body, scope, "yield", inferred)) : [expr(body, scope, inferred), ";"];
      return [...notes, [`case ${label} -> `, value]];
    };

    const statements = (e: Expr, env: Env, exit: Exit, inferred = true): readonly Doc[] => {
      switch (e.kind) {
        case "constraint":
          return [...note(e.constraint), ...statements(e.body, env, exit, inferred)];
        case "if": {
          const constrained = e.cond.kind === "constraint" ? e.cond : undefined;
          return [
            ...note(constrained?.constraint),
            ["if (", expr(constrained?.body ?? e.cond, env), ") ", Doc.block(statements(e.whenTrue, env, exit, inferred))],
            ...statements(e.whenFalse, env, exit, inferred),
          ];
        }
        case "let": {
          if (!refersTo(e.body, e.name)) return statements(e.body, env, exit, inferred);
          const [name, scope] = bind(env, e.name, typeOf(e.value, env));
          return [[`${typed(e.value, env, file.type)} ${name} = `, expr(e.value, env), ";"], ...statements(e.body, scope, exit, inferred)];
        }
        case "match": {
          const { constraint, ...rest } = e;
          return [...note(constraint), [`${exit} `, expr(rest, env, inferred), ";"]];
        }
        default:
          return [[`${exit} `, expr(e, env, inferred), ";"]];
      }
    };

    return { expr, statements, bind };
  };

  // 要素の間に空行を置く
  const members = (docs: readonly (readonly Doc[])[]): Doc =>
    Doc.block(docs.filter((d) => d.length > 0).flatMap((d, i) => (i === 0 ? d : ["", ...d])));

  const described = (c: ConstraintMeta | undefined): readonly Doc[] => (c === undefined ? [] : [docComment(`${c.id}: ${c.title}`), Doc.hard]);

  type Field = { readonly name: string; readonly ty: TyType };

  const compactConstructor = (name: string, fields: readonly Field[], file: File): readonly Doc[] => {
    const checks = fields.filter((f) => !isPrimitive(f.ty)).map((f) => `${file.library("Objects")}.requireNonNull(${f.name}, ${quote(f.name)});`);
    return checks.length === 0 ? [] : [[`public ${name} `, Doc.block(checks)]];
  };

  type ValueDecl = Extract<TypeDecl, { readonly kind: "id" | "string" | "uri" | "bytes" | "duration" }>;

  const rulesOf = (d: ValueDecl, file: File): readonly string[] => {
    const limit = (rule: string, value: number | undefined, suffix = ""): readonly string[] => (value === undefined ? [] : [`${rule}(${value}${suffix})`]);
    switch (d.kind) {
      case "id":
        return ["notEmpty()"];
      case "string":
        return [`charset(${file.library("Charset")}.${d.charset.toUpperCase()})`, ...limit("minLength", d.minLength), ...limit("maxLength", d.maxLength)];
      case "uri":
        return ["absoluteUri()", ...(d.schemes === undefined ? [] : [`schemes(${d.schemes.map(quote).join(", ")})`])];
      case "bytes":
        return limit("byteLength", d.length);
      case "duration":
        return ["safeInteger()", ...limit("atLeast", d.min, "L"), ...limit("atMost", d.max, "L")];
    }
  };

  const valueType = (d: ValueDecl, file: File): Doc => {
    const { name } = d;
    const component = d.kind === "duration" ? "seconds" : "value";
    const base = d.kind === "duration" ? "long" : d.kind === "bytes" ? file.library("Bytes") : "String";
    const constraint = file.library("Constraint");
    const constraintField: readonly Doc[] = [
      [
        `private static final ${constraint}<${base === "long" ? "Long" : base}> CONSTRAINT =`,
        Doc.indent([Doc.hard, Doc.list(`${constraint}.of(`, [quote(name), ...rulesOf(d, file).map((r) => `${constraint}.${r}`)], ")"), ";"]),
      ],
    ];
    const factory = (value: string): readonly Doc[] => [
      "/** 制約に反すれば例外を投げる。 */",
      [`public static ${name} of(${base} ${component}) `, Doc.block([`return new ${name}(${value});`])],
    ];
    const parse: readonly Doc[] = [
      "/** 制約に反すれば失敗を返す。 */",
      [
        `public static ${file.library("Result")}<${name}, ${file.library("ParseError")}> parse(${base} ${component}) `,
        Doc.block([`return CONSTRAINT.parse(${component}, ${name}::new);`]),
      ],
    ];
    const doc = "constraint" in d ? described(d.constraint) : [];
    if (!splitTargets.has(name)) {
      return [
        doc,
        `public record ${name}(${base} ${component}) `,
        members([constraintField, [[`public ${name} `, Doc.block([`CONSTRAINT.require(${component});`])]], factory(component), parse]),
      ];
    }
    // 分割した要素は制約を検査しない。record の構築子は公開されるので、構築子を隠せる class にする
    return [
      doc,
      `public final class ${name} `,
      members([
        constraintField,
        ["private final String value;"],
        [[`private ${name}(String value) `, Doc.block(["this.value = value;"])]],
        factory("CONSTRAINT.require(value)"),
        parse,
        [
          "/** 文字列を分割した要素を、制約を検査せずに包む。制約に反する要素を受け入れるかは、規則が決める。 */",
          [`static ${name} fromSplit(String part) `, Doc.block([`return new ${name}(part);`])],
        ],
        [["public String value() ", Doc.block(["return value;"])]],
        ["@Override", ["public boolean equals(Object other) ", Doc.block([`return other instanceof ${name} that && value.equals(that.value);`])]],
        ["@Override", ["public int hashCode() ", Doc.block(["return value.hashCode();"])]],
        ["@Override", ["public String toString() ", Doc.block([`return "${name}[value=" + value + "]";`])]],
      ]),
    ];
  };

  const typeDecl = (d: TypeDecl, file: File): Doc => {
    switch (d.kind) {
      case "id":
      case "string":
      case "uri":
      case "bytes":
      case "duration":
        return valueType(d, file);
      case "enum":
        return [`public enum ${d.name} `, Doc.block([Doc.joined(d.members.map(constantName), [",", Doc.hard])])];
      case "record": {
        const wither = (field: Field): readonly Doc[] => [
          [
            `public ${d.name} with${capitalized(field.name)}(${file.type(field.ty)} ${field.name}) `,
            Doc.block([["return ", Doc.list(`new ${d.name}(`, d.fields.map((f) => f.name), ")"), ";"]]),
          ],
        ];
        return [
          `public record ${d.name}`,
          Doc.list("(", d.fields.map((f) => `${file.type(f.ty)} ${f.name}`), ")"),
          " ",
          members([compactConstructor(d.name, d.fields, file), ...d.fields.map(wither)]),
        ];
      }
      case "sum":
        return [
          `public sealed interface ${d.name} `,
          members(
            d.variants.map((v): readonly Doc[] => {
              const fields: readonly Field[] = v.payload === undefined ? [] : [{ name: "value", ty: v.payload }];
              const components = fields.map((f) => `${file.type(f.ty)} ${f.name}`).join("");
              return [[`record ${v.name}(${components}) implements ${d.name} `, Doc.block(compactConstructor(v.name, fields, file))]];
            }),
          ),
        ];
    }
  };

  const fns = m.fns.filter((f) => reachable.fns.has(f.name));
  const omitted = m.fns.filter((f) => !reachable.fns.has(f.name));
  const externs = m.externs.filter((x) => reachable.externs.has(x.name));
  const consts = m.consts.filter((c) => reachable.consts.has(c.name) && c.role === "fixed");
  const configured = consts.filter((c) => configurable.has(c.name));
  const embedded = consts.filter((c) => !configurable.has(c.name));
  const types = m.types.filter((t) => reachable.types.has(t.name));

  type Params = { readonly docs: readonly Doc[]; readonly names: readonly string[]; readonly references: readonly string[]; readonly env: Env };
  const paramsOf = (ps: readonly Param[], file: File, body: ReturnType<typeof bodyEmitter>): Params =>
    ps.reduce<Params>(
      (found, p) => {
        const [name, env] = body.bind(found.env, p.name, p.ty);
        return {
          docs: [...found.docs, `${file.type(p.ty)} ${name}`],
          names: [...found.names, name],
          references: isPrimitive(p.ty) ? found.references : [...found.references, name],
          env,
        };
      },
      { docs: [], names: [], references: [], env: emptyEnv },
    );

  const externReturns = (x: ExternDecl): TyType => (x.failure === undefined ? x.returns : Ty.result(x.returns, x.failure));
  const externParams = (x: ExternDecl, file: File): Params =>
    paramsOf(x.params, file, bodyEmitter(`外部関数 ${x.name}`, file, (c) => c.name));

  const constValue = (c: ConstDef, file: File): Doc => {
    const target = `定数 ${c.name}`;
    walkExpr(c.value, (e) => {
      if (e.kind === "call") fail(target, `定数の値が関数 ${e.fn} を呼び出しています`);
    });
    const constant = (x: ConstDef): string =>
      configurable.has(x.name) ? fail(target, `定数の値が設定 ${x.name} を参照しています`) : `${provider}.${constantName(x.name)}`;
    return bodyEmitter(target, file, constant).expr(c.value, emptyEnv);
  };

  const externsFile = (file: File): Doc => [
    "/** 配備ごとに実装を渡す外部関数 */",
    Doc.hard,
    "public interface Externs ",
    members(
      externs.map((x) => [
        docComment(`${x.summary} (${x.runtime})${x.contract === undefined ? "" : `。契約のテストベクター: ${x.contract.vectors}`}`),
        [`${file.type(externReturns(x))} ${x.name}`, Doc.list("(", externParams(x, file).docs, ")"), ";"],
      ]),
    ),
  ];

  const configFile = (file: File): Doc => [
    Doc.joined(
      [
        "/**",
        " * 配備ごとに値を渡す設定。",
        " *",
        ...configured.map((c) => ` * @param ${c.name} ${c.constraint === undefined ? "" : javadoc(`${c.constraint.id}: ${c.constraint.title}`)}`),
        " */",
      ],
      Doc.hard,
    ),
    Doc.hard,
    "public record Config",
    Doc.list("(", configured.map((c) => `${file.type(c.ty)} ${c.name}`), ")"),
    " ",
    members([
      compactConstructor("Config", configured, file),
      [
        "/** モデル検査で使う設定。本番では使わない */",
        ["public static Config forModelChecking() ", Doc.block([["return ", Doc.list("new Config(", configured.map((c) => constValue(c, file)), ")"), ";"]])],
      ],
    ]),
  ];

  const ruleDefinitionFile = (file: File): Doc => [
    "/** 規則が施行する制約と、違反の重さ */",
    Doc.hard,
    "public record RuleDefinition(String constraint, String title, String field, Severity severity) ",
    members([
      [["public enum Severity ", Doc.block([Doc.joined(["VIOLATION", "WARNING"], [",", Doc.hard])])]],
      [["public RuleDefinition ", Doc.block([`${file.library("NonNull")}.all(constraint, title, field, severity);`])]],
    ]),
  ];

  const ruleSetFile = (ids: string): Doc => {
    const rules = m.ruleSets.filter((r) => r.ids === ids).flatMap((r) => r.rules);
    const decl = m.types.find((t) => t.name === ids);
    const entry = (member: string): Doc => {
      const found: readonly RuleDecl[] = rules.filter((r) => r.member === member);
      const [rule] = found;
      if (rule === undefined || found.length > 1) return fail(`規則 ${ids}.${member}`, `定義が ${found.length} 件あります。1件でなければなりません`);
      const args = [quote(rule.constraint.id), quote(rule.constraint.title), quote(rule.field), `RuleDefinition.Severity.${rule.severity.toUpperCase()}`];
      return [`case ${constantName(member)} -> `, Doc.list("new RuleDefinition(", args, ")"), ";"];
    };
    return [
      docComment(`${ids} の規則ごとの定義`),
      Doc.hard,
      `public final class ${ids}Definitions `,
      members([
        [`private ${ids}Definitions() {}`],
        [[`public static RuleDefinition of(${ids} rule) `, Doc.block([["return switch (rule) ", Doc.block(decl?.kind === "enum" ? decl.members.map(entry) : []), ";"]])]],
      ]),
    ];
  };

  const providerFile = (file: File): Doc => {
    const objects = file.library("Objects");
    const constant = (c: ConstDef): string => (configurable.has(c.name) ? `config.${c.name}()` : constantName(c.name));
    const method = (f: FnDef): readonly Doc[] => {
      const body = bodyEmitter(`関数 ${f.name}`, file, constant);
      const { docs, references, env } = paramsOf(f.params, file, body);
      const checks = references.length === 0 ? [] : [`${file.library("NonNull")}.all(${references.join(", ")});`];
      return [
        docComment(f.summary),
        [`public ${file.type(f.returns)} ${f.name}`, Doc.list("(", docs, ")"), " ", Doc.block([...checks, ...body.statements(f.body, env, "return")])],
      ];
    };
    const externMethod = (x: ExternDecl): readonly Doc[] => {
      const { docs, names } = externParams(x, file);
      const returns = externReturns(x);
      const invoked = `externs.${x.name}(${names.join(", ")})`;
      const checked = isPrimitive(returns) ? invoked : `${objects}.requireNonNull(${invoked}, ${quote(x.name)})`;
      return [[`private ${file.type(returns)} ${x.name}`, Doc.list("(", docs, ")"), " ", Doc.block([`return ${checked};`])]];
    };
    const summary = [
      "/**",
      ` * ${m.name} の OpenID Provider の規則と状態遷移。`,
      " *",
      ` * <p>検査用の履歴だけに使う関数は含まない: ${omitted.length === 0 ? "なし" : omitted.map((f) => f.name).join("、")}`,
      " *",
      ` * <p>環境が起こすので含まないアクション: ${environment.length === 0 ? "なし" : environment.join("、")}`,
      " */",
    ];
    return [
      Doc.joined(summary, Doc.hard),
      Doc.hard,
      `public final class ${provider} `,
      members([
        ...embedded.map((c): readonly Doc[] => [
          [...described(c.constraint), `public static final ${file.type(c.ty)} ${constantName(c.name)} =`, Doc.indent([Doc.hard, constValue(c, file), ";"])],
        ]),
        ["private final Externs externs;", "private final Config config;"],
        [
          [
            `public ${provider}(Externs externs, Config config) `,
            Doc.block([`this.externs = ${objects}.requireNonNull(externs, "externs");`, `this.config = ${objects}.requireNonNull(config, "config");`]),
          ],
        ],
        ...fns.map(method),
        ...externs.map(externMethod),
      ]),
    ];
  };

  const typeClash = "生成物が使う名前と重なっています";
  const nameClash = "Java の予約語か、生成物が使う名前と重なっています";
  const ruleIds = [...new Set(m.ruleSets.map((r) => r.ids as string))];
  const takenTypes: ReadonlySet<string> = new Set([
    "Externs",
    "Config",
    "RuleDefinition",
    provider,
    ...ruleIds.map((ids) => `${ids}Definitions`),
    ...libraryPackages.keys(),
    ...languageNames,
  ]);
  const duplicated = (names: readonly string[]): readonly string[] => [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
  const isReserved = (name: string): boolean => keywords.has(name) || objectMethods.has(name);
  for (const t of types) {
    if (takenTypes.has(t.name)) fail(`型 ${t.name}`, typeClash);
    if (t.kind === "enum") for (const n of duplicated(t.members.map(constantName))) fail(`型 ${t.name}`, `値の名前 ${n} が重なっています`);
    if (t.kind === "record") for (const f of t.fields) if (isReserved(f.name)) fail(`型 ${t.name} のフィールド ${f.name}`, nameClash);
    if (t.kind === "sum") for (const v of t.variants) if (v.name === (t.name as string) || languageNames.has(v.name)) fail(`型 ${t.name} の構成子 ${v.name}`, typeClash);
  }
  for (const { name } of [...m.fns, ...externs, ...configured]) if (isReserved(name)) fail(`名前 ${name}`, nameClash);
  for (const n of duplicated(embedded.map((c) => constantName(c.name)))) fail(`定数 ${n}`, "名前が重なっています");
  for (const name of options.configurable) {
    if (constDefs.get(name)?.role !== "fixed") fail(`設定 ${name}`, "モデルに、値を固定した定数としての宣言がありません");
  }

  const files = new Map<string, string>();
  for (const name of fs.readdirSync(runtimeDir).sort()) files.set(`${runtimePackage.replaceAll(".", "/")}/${name}`, fs.readFileSync(path.join(runtimeDir, name), "utf8"));
  const add = (name: string, build: (file: File) => Doc, nested: readonly string[] = []): void => {
    const file = fileOf(ownPackage, new Set(nested));
    const body = build(file);
    const imports = file.imports().map((x) => `import ${x};`);
    const sections: readonly Doc[] = [`package ${ownPackage};`, ...(imports.length === 0 ? [] : [Doc.joined(imports, Doc.hard)]), body];
    const doc = ["// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。", Doc.hard, Doc.joined(sections, [Doc.hard, Doc.hard])];
    files.set(`${ownPackage.replaceAll(".", "/")}/${name}.java`, `${Doc.render(doc, width)}\n`);
  };
  for (const t of types) add(t.name, (file) => typeDecl(t, file), t.kind === "sum" ? t.variants.map((v) => v.name) : []);
  if (ruleIds.length > 0) add("RuleDefinition", ruleDefinitionFile);
  for (const ids of ruleIds) add(`${ids}Definitions`, () => ruleSetFile(ids));
  add("Externs", externsFile);
  add("Config", configFile);
  add(provider, providerFile);

  return errors.length > 0
    ? Result.err(errors)
    : Result.ok({ files, functions: fns.map((f) => f.name), omittedFunctions: omitted.map((f) => f.name), operations });
};
