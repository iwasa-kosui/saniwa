import fs from "node:fs";
import path from "node:path";
import { Typer } from "../../cone/typer.ts";
import type { TypeEnv } from "../../cone/typer.ts";
import type { BinaryOp, ConstDef, Expr, ExternDecl, FnDef, Format, MatchBranch, Module, Param, RuleDecl, Ty as TyType, TypeDecl } from "../../ir/ir.ts";
import { Ty } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import type { ConstraintMeta } from "../../ir/provenance.ts";
import { children, walkExpr } from "../../ir/transform.ts";
import { Result } from "../../result.ts";
import { Doc } from "../doc.ts";
import { lowerActions } from "../implementation/lower.ts";
import { reachableOf } from "../implementation/reachable.ts";
import { Layout } from "./layout.ts";
import { comment, exported, goModule, goType, quote, reserved, unexported } from "./names.ts";
import { emitStandard } from "./standard.ts";
import { checkerOnly, constrained, singleUnit } from "../type-fields.ts";
import type { TypeFieldUses } from "../type-fields.ts";

export type GoError = { readonly target: string; readonly reason: string };

export type GoOptions = { readonly configurable: readonly string[]; readonly environment: readonly string[] };

export type GoOutput = {
  // generated/go からの相対パスと、その内容
  readonly files: ReadonlyMap<string, string>;
  readonly functions: readonly string[];
  readonly omittedFunctions: readonly string[];
  readonly operations: readonly string[];
};

export const goRuntime = path.join(import.meta.dirname, "runtime.go");
export const goStd = path.join(import.meta.dirname, "std.go");

const bindersOf = (e: Expr): readonly Ident[] => {
  switch (e.kind) {
    case "quantify":
    case "mapBy":
    case "listFilter":
      return [e.param];
    case "fold":
    case "listFold":
      return [e.acc, e.param];
    default:
      return [];
  }
};

// 使わない変数を宣言すると、Go はコンパイルに失敗する。同名の束縛で隠れた参照と、生成しない let の中の参照を除いて数える
const uses = (e: Expr, name: Ident): boolean => {
  switch (e.kind) {
    case "ref":
      return e.name === name;
    case "let":
      return (uses(e.body, e.name) && uses(e.value, name)) || (e.name !== name && uses(e.body, name));
    case "match":
      return uses(e.scrutinee, name) || e.branches.some((b) => b.binder !== name && uses(b.body, name));
    default: {
      const hidden = bindersOf(e).includes(name) && "body" in e ? e.body : undefined;
      return children(e).some((c) => c !== hidden && uses(c, name));
    }
  }
};

type Env = { readonly names: ReadonlyMap<Ident, string>; readonly types: TypeEnv };
const emptyEnv: Env = { names: new Map(), types: new Map() };

type Body = { readonly target: string; readonly constant: boolean };

const comparisons: Readonly<Partial<Record<BinaryOp, string>>> = {
  add: "Add",
  sub: "Sub",
  lt: "Less",
  le: "LessOrEqual",
  gt: "Greater",
  ge: "GreaterOrEqual",
};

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

export const emitGo = (model: Module, options: GoOptions): Result<GoOutput, readonly GoError[]> => {
  const lowered = lowerActions(model, { ...options, deferMappings: true });
  if (!lowered.ok) return lowered;
  const { module: m, environment, operations } = lowered.value;
  const errors: GoError[] = [...lowered.value.deferred];
  const typer = Typer.of(m);
  const reachable = reachableOf(m);
  const constDefs = new Map(m.consts.map((c) => [c.name as string, c]));
  const packageName = m.name.toLowerCase();

  const fail = (target: string, reason: string): string => {
    if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
    return "nil";
  };

  const fns = m.fns.filter((f) => reachable.fns.has(f.name));
  const omitted = m.fns.filter((f) => !reachable.fns.has(f.name));
  const externs = m.externs.filter((x) => reachable.externs.has(x.name));
  const consts = m.consts.filter((c) => reachable.consts.has(c.name) && c.role === "fixed");
  const isConfigurable = (name: string): boolean => options.configurable.includes(name);
  const configured = consts.filter((c) => isConfigurable(c.name));
  const embedded = consts.filter((c) => !isConfigurable(c.name));
  const types = m.types.filter((t) => reachable.types.has(t.name));
  const externNames: ReadonlySet<Ident> = new Set(m.externs.map((x) => x.name));
  const globals: ReadonlySet<string> = new Set([...reserved, ...embedded.map((c) => c.name)]);

  // 規則が使う更新だけを、レコードのメソッドにする
  const updated = new Map<string, Set<string>>();

  const isSum = (t: TyType | undefined): boolean => t?.kind === "named" && typer.decls.get(t.name)?.kind === "sum";
  const isSecret = (t: TyType | undefined): boolean => {
    const d = t?.kind === "named" ? typer.decls.get(t.name) : undefined;
    return d?.kind === "string" && d.secret === true;
  };
  const isEnum = (t: TyType): boolean => t.kind === "named" && typer.decls.get(t.name)?.kind === "enum";

  // 直和の値を渡すと、Go は構成子の型を推論する。直和の型を求めるときだけ、型引数を書く
  const typeArgs = (...ts: readonly TyType[]): string => (ts.some(isSum) ? `[${ts.map((t) => goType(t)).join(", ")}]` : "");

  const func = (head: string, returns: string, lines: readonly Doc[]): Doc => {
    const [only, ...rest] = lines;
    const short = only === undefined || rest.length > 0 ? undefined : Layout.short([head, ` ${returns} { `, only, " }"]);
    return short ?? Layout.block(`${head} ${returns} {`, lines);
  };

  const note = (c: ConstraintMeta | undefined): readonly Doc[] => (c === undefined ? [] : [`// ${c.id}: ${comment(c.title)}`]);

  const bodyEmitter = ({ target, constant }: Body) => {
    const used = new Set<string>();

    const fresh = (base: string): string => {
      let candidate = base;
      for (let i = 2; globals.has(candidate) || used.has(candidate); i += 1) candidate = `${base}${i}`;
      used.add(candidate);
      return candidate;
    };
    const bind = (env: Env, name: Ident, t: TyType | undefined): readonly [string, Env] => {
      const go = fresh(name);
      return [go, { names: new Map([...env.names, [name, go]]), types: Typer.extend(env.types, name, t) }];
    };

    const typeOf = (e: Expr, env: Env): TyType => {
      const t = Typer.typeOf(typer, e, env.types);
      if (t !== undefined) return t;
      fail(target, `式 ${e.kind} の型を決められません`);
      return Ty.bool;
    };
    const elemOf = (set: Expr, env: Env): TyType => {
      const t = Typer.elemOf(typeOf(set, env));
      if (t !== undefined) return t;
      fail(target, `式 ${set.kind} の要素の型を決められません`);
      return Ty.bool;
    };

    const call = (fn: Doc, args: readonly Doc[]): Doc => Layout.list([fn, "("], args, ")");
    // 最後の引数が複数の行にわたる関数で、残りの引数が短ければ、関数の本体だけを改行する
    const callWith = (fn: Doc, args: readonly Doc[], last: Doc): Doc => {
      const head = Layout.short([fn, "(", ...args.flatMap((a) => [a, ", "])]);
      return head === undefined || Layout.short(last) !== undefined ? call(fn, [...args, last]) : [head, last, ")"];
    };

    const lambda = (binders: readonly (readonly [Ident, TyType])[], returns: TyType, body: Expr, env: Env): Doc => {
      let scope = env;
      const params: string[] = [];
      for (const [name, t] of binders) {
        const [go, next] = bind(scope, name, t);
        params.push(`${uses(body, name) ? go : "_"} ${goType(t)}`);
        scope = next;
      }
      return func(`func(${params.join(", ")})`, goType(returns), statements(body, scope));
    };
    const isBlock = (e: Expr): boolean => ["if", "match", "let"].includes(e.kind);
    const invoked = (e: Expr, env: Env): Doc => [Layout.block(`func() ${goType(typeOf(e, env))} {`, statements(e, env)), "()"];

    const infixOf = (e: Expr, env: Env): string | undefined => {
      if (e.kind !== "binary") return undefined;
      switch (e.op) {
        case "and":
          return "&&";
        case "or":
        case "implies":
          return "||";
        case "eq":
        case "neq":
          return typeOf(e.left, env).kind === "bool" ? "==" : undefined;
        default:
          return undefined;
      }
    };
    const operand = (e: Expr, env: Env): Doc => (infixOf(e, env) === undefined ? expr(e, env) : ["(", expr(e, env), ")"]);
    const term = (e: Expr, env: Env): Doc => (infixOf(e, env) === "==" ? expr(e, env) : operand(e, env));

    const chain = (op: BinaryOp, e: Expr): readonly Expr[] => (e.kind === "binary" && e.op === op ? [...chain(op, e.left), ...chain(op, e.right)] : [e]);

    const infix = (symbol: string, items: readonly Doc[]): Doc => {
      const [first, ...rest] = items;
      return Doc.group([first ?? "", Doc.indent(rest.map((x) => [` ${symbol}`, Doc.line, x]))]);
    };

    const binary = (e: Extract<Expr, { readonly kind: "binary" }>, env: Env): Doc => {
      switch (e.op) {
        case "and":
        case "or":
          return infix(e.op === "and" ? "&&" : "||", chain(e.op, e).map((x) => term(x, env)));
        case "implies":
          return infix("||", [["!", operand(e.left, env)], term(e.right, env)]);
        case "eq":
        case "neq": {
          const t = typeOf(e.left, env);
          if (t.kind === "bool") return [operand(e.left, env), e.op === "eq" ? " == " : " != ", operand(e.right, env)];
          const negation = e.op === "eq" ? "" : "!";
          if (isSecret(t)) return [negation, expr(e.left, env), argument(".SameAs", e.right, env)];
          const [bare, other] = e.right.kind === "variant" ? [e.right, e.left] : [e.left, e.right];
          if (bare.kind === "variant" && bare.payload === undefined) return [negation, argument(`value.Is[${bare.type}${bare.name}]`, other, env)];
          return [negation, call(`value.Equal${typeArgs(t)}`, [expr(e.left, env), expr(e.right, env)])];
        }
        default:
          return [expr(e.left, env), call(`.${comparisons[e.op] ?? fail(target, `演算 ${e.op} を生成できません`)}`, [expr(e.right, env)])];
      }
    };

    const expr = (e: Expr, env: Env): Doc => {
      switch (e.kind) {
        case "bool":
          return String(e.value);
        case "int":
          return `value.IntOf(${e.value})`;
        case "idLit":
        case "strLit":
          return `value.Must(Parse${e.type}(${quote(e.value)}))`;
        case "durationLit":
          return `value.Must(Parse${e.type}(${e.seconds}))`;
        case "enumLit":
          return `${e.type}${e.member}`;
        case "durationSeconds":
          return [expr(e.value, env), ".Seconds()"];
        case "ref": {
          const local = env.names.get(e.name);
          if (local !== undefined) return local;
          const c = constDefs.get(e.name);
          if (c === undefined) return fail(target, `名前 ${e.name} を参照できません。状態変数は実装に含めません`);
          if (c.role === "choice") return fail(target, `検査のために値を選ぶ定数 ${e.name} を参照しています。実装には値がありません`);
          if (!isConfigurable(e.name)) return e.name;
          return constant ? fail(target, `定数の値が設定 ${e.name} を参照しています`) : `p.config.${exported(e.name)}`;
        }
        case "field":
          return [expr(e.target, env), `.${exported(e.name)}`];
        case "record":
          return Layout.list(`${e.type}{`, e.fields.map((f) => [`${exported(f.name)}:${Layout.align}`, expr(f.value, env)]), "}");
        case "with": {
          const t = typeOf(e.target, env);
          const record = goType(t);
          const fields = updated.get(record) ?? new Set();
          updated.set(record, fields);
          return [
            expr(e.target, env),
            e.updates.map((f): Doc => {
              fields.add(f.name);
              return argument(`.With${exported(f.name)}`, f.value, env);
            }),
          ];
        }
        case "variant":
          return e.payload === undefined ? `${e.type}${e.name}{}` : Layout.list(`${e.type}${e.name}{`, [expr(e.payload, env)], "}");
        case "some":
          return argument(`value.Some${typeArgs(e.inner)}`, e.value, env);
        case "none":
          return `value.None[${goType(e.inner)}]()`;
        case "ok":
          return argument(`value.Ok[${goType(e.errTy)}${isSum(e.okTy) ? `, ${goType(e.okTy)}` : ""}]`, e.value, env);
        case "err":
          return argument(`value.Err[${goType(e.okTy)}${isSum(e.errTy) ? `, ${goType(e.errTy)}` : ""}]`, e.value, env);
        case "constraint":
          return [`/* ${e.constraint.id} */ `, operand(e.body, env)];
        case "not":
          return ["!", operand(e.operand, env)];
        case "binary":
          return binary(e, env);
        case "if":
        case "match":
        case "let":
          return invoked(e, env);
        case "call":
          return call(`${externNames.has(e.fn) ? "p.externs" : "p"}.${exported(e.fn)}`, e.args.map((a) => expr(a, env)));
        case "setLit":
          return call(`value.SetOf${e.items.length === 0 ? `[${goType(e.elem)}]` : typeArgs(e.elem)}`, e.items.map((i) => expr(i, env)));
        case "contains":
          return e.set.kind === "mapKeys"
            ? [expr(e.set.map, env), argument(".Has", e.item, env)]
            : [expr(e.set, env), argument(".Has", e.item, env)];
        case "union":
        case "exclude":
          return [expr(e.left, env), argument(`.${exported(e.kind)}`, e.right, env)];
        case "size":
          return [expr(e.set, env), ".Size()"];
        case "quantify": {
          const elem = elemOf(e.set, env);
          const over = (returns: TyType): Doc => lambda([[e.param, elem]], returns, e.body, env);
          if (e.op === "mapSet") return callWith("value.MapSet", [expr(e.set, env)], over(typeOf(e.body, { ...env, types: Typer.extend(env.types, e.param, elem) })));
          return [expr(e.set, env), callWith({ exists: ".Exists", forall: ".ForAll", filter: ".Filter" }[e.op], [], over(Ty.bool))];
        }
        case "fold":
        case "listFold": {
          const list = e.kind === "listFold";
          const items = list ? e.list : e.set;
          const acc = typeOf(e.init, env);
          return callWith(
            `value.${list ? "FoldList" : "FoldSet"}${typeArgs(acc)}`,
            [expr(items, env), expr(e.init, env)],
            lambda([[e.acc, acc], [e.param, elemOf(items, env)]], acc, e.body, env),
          );
        }
        case "listLit":
          return call(`value.ListOf${e.items.length === 0 ? `[${goType(e.elem)}]` : typeArgs(e.elem)}`, e.items.map((i) => expr(i, env)));
        case "join": {
          const elem = goType(elemOf(e.list, env));
          return callWith(
            "value.Join",
            [expr(e.list, env), quote(e.separator), `func(item ${elem}) value.Text { return item.text }`],
            `func(text value.Text) ${e.into} { return ${e.into}{text} }`,
          );
        }
        case "listFilter": {
          const elem = elemOf(e.list, env);
          return [expr(e.list, env), callWith(".Filter", [], lambda([[e.param, elem]], Ty.bool, e.body, env))];
        }
        case "split":
          return callWith("value.Split", [[expr(e.value, env), ".text"], quote(e.separator)], `func(text value.Text) ${e.into} { return ${e.into}{text} }`);
        case "mapLit":
          return call(
            `value.MapOf${e.entries.length === 0 ? `[${goType(e.key)}, ${goType(e.value)}]` : ""}`,
            e.entries.map((en) => call(`value.EntryOf${typeArgs(e.key, e.value)}`, [expr(en.key, env), expr(en.value, env)])),
          );
        case "mapBy": {
          const elem = elemOf(e.set, env);
          const returns = typeOf(e.body, { ...env, types: Typer.extend(env.types, e.param, elem) });
          return callWith("value.MapBy", [expr(e.set, env)], lambda([[e.param, elem]], returns, e.body, env));
        }
        case "mapGet":
          return [expr(e.map, env), argument(".Get", e.key, env)];
        case "mapPut":
          return [expr(e.map, env), call(".Put", [expr(e.key, env), expr(e.value, env)])];
        case "mapKeys":
          return [expr(e.map, env), ".Keys()"];
        case "representatives":
          return fail(target, `型 ${e.type} の代表値の集合は、検査だけで使う値です`);
      }
    };

    const argument = (fn: Doc, e: Expr, env: Env): Doc => (isBlock(e) ? callWith(fn, [], expr(e, env)) : call(fn, [expr(e, env)]));

    const statements = (e: Expr, env: Env): readonly Doc[] => {
      switch (e.kind) {
        case "constraint":
          return [...note(e.constraint), ...statements(e.body, env)];
        case "if": {
          const constrained = e.cond.kind === "constraint" ? e.cond : undefined;
          return [
            ...note(constrained?.constraint),
            Layout.block(["if ", expr(constrained?.body ?? e.cond, env), " {"], statements(e.whenTrue, env)),
            ...statements(e.whenFalse, env),
          ];
        }
        case "let": {
          if (!uses(e.body, e.name)) return statements(e.body, env);
          const t = typeOf(e.value, env);
          const [name, scope] = bind(env, e.name, t);
          return [[isSum(t) ? `var ${name} ${goType(t)} = ` : `${name} := `, expr(e.value, env)], ...statements(e.body, scope)];
        }
        case "match":
          return [...note(e.constraint), ...match(e, env)];
        default:
          return [["return ", expr(e, env)]];
      }
    };

    const match = (e: Extract<Expr, { readonly kind: "match" }>, env: Env): readonly Doc[] => {
      const variants = Typer.variantsOf(typer, e.scrutineeTy);
      for (const name of variants?.keys() ?? []) {
        if (!e.branches.some((b) => b.variant === name)) fail(target, `構成子 ${name} の腕がありません`);
      }
      const scrutinee = expr(e.scrutinee, env);
      const branchOf = (name: string): MatchBranch | undefined => e.branches.find((b) => b.variant === name);
      const enter = (name: string): { readonly bound: string | undefined; readonly lines: () => readonly Doc[] } => {
        const b = branchOf(name);
        if (b === undefined) return { bound: undefined, lines: () => [] };
        if (b.binder === undefined || !uses(b.body, b.binder)) return { bound: undefined, lines: () => [...note(b.constraint), ...statements(b.body, env)] };
        const [bound, scope] = bind(env, b.binder, variants?.get(name));
        return { bound, lines: () => [...note(b.constraint), ...statements(b.body, scope)] };
      };

      switch (e.scrutineeTy.kind) {
        case "option": {
          const some = enter("Some");
          const head: Doc = some.bound === undefined ? ["if ", scrutinee, ".IsSome() {"] : [`if ${some.bound}, ok := `, scrutinee, ".Get(); ok {"];
          return [Layout.block(head, some.lines()), ...enter("None").lines()];
        }
        case "result": {
          const ok = enter("Ok");
          const err = enter("Err");
          if (ok.bound === undefined) {
            const head: Doc = err.bound === undefined ? ["if !", scrutinee, ".IsOk() {"] : [`if _, ${err.bound}, ok := `, scrutinee, ".Get(); !ok {"];
            return [Layout.block(head, err.lines()), ...ok.lines()];
          }
          return [[`${ok.bound}, ${err.bound ?? "_"}, ok := `, scrutinee, ".Get()"], Layout.block("if !ok {", err.lines()), ...ok.lines()];
        }
        default:
          break;
      }

      const type = goType(e.scrutineeTy);
      const { scrutinee: s } = e;
      const scrutineeName = fresh(s.kind === "field" || s.kind === "ref" ? s.name : unexported(type));
      const clause = (b: MatchBranch): Doc => {
        const { bound, lines } = enter(b.variant);
        return [`case ${type}${b.variant}:`, Doc.indent([Doc.hard, Doc.joined([...(bound === undefined ? [] : [`${bound} := ${scrutineeName}.Value`]), ...lines()], Doc.hard)])];
      };
      const head: Doc = isEnum(e.scrutineeTy)
        ? [`switch ${scrutineeName} := `, scrutinee, `; ${scrutineeName} {`]
        : [`switch ${scrutineeName} := `, s.kind === "variant" ? [`${type}(`, scrutinee, ")"] : scrutinee, ".(type) {"];
      return [switchOf(head, e.branches.map(clause), unexpected(scrutineeName))];
    };

    const params = (ps: readonly Param[]): { readonly docs: readonly Doc[]; readonly env: Env } => {
      let env = emptyEnv;
      const docs: Doc[] = [];
      for (const p of ps) {
        const [name, next] = bind(env, p.name, p.ty);
        docs.push(`${name} ${goType(p.ty)}`);
        env = next;
      }
      return { docs, env };
    };

    return { expr, statements, params };
  };

  // 宣言に無い値は、どの腕の結果にもせず、必ず止める
  const switchOf = (head: Doc, clauses: readonly Doc[], otherwise: string): Doc => [
    head,
    clauses.map((c) => [Doc.hard, c]),
    Doc.hard,
    "default:",
    Doc.indent([Doc.hard, otherwise]),
    Doc.hard,
    "}",
  ];
  const unexpected = (scrutinee: string): string => `panic(value.Unexpected(${scrutinee}))`;

  // 生成物のパッケージで宣言する名前と、その由来
  const claims = new Map<string, string>();
  const claim = (name: string, target: string): void => {
    const owner = claims.get(name);
    if (owner === undefined) claims.set(name, target);
    else fail(target, `名前 ${name} が、${owner} の生成物と重なっています`);
  };
  for (const name of ["Externs", "Config", "ModelConfig", "Provider", "New", "RuleDefinition", "RuleSeverity", "RuleSeverityViolation", "RuleSeverityWarning"]) {
    claim(name, "生成物の共通部分");
  }

  // gofmt は、型の表記が30文字以上の構造体を1行に書かない
  const holder = (name: string, field: string, holds: string): Doc =>
    holds.length < 30 ? `type ${name} struct{ ${field} ${holds} }` : Layout.block(`type ${name} struct {`, [`${field} ${holds}`]);

  const method = (receiver: string, head: string, lines: readonly Doc[], doc?: string): readonly Doc[] => [
    "",
    ...(doc === undefined ? [] : [`// ${doc}`]),
    Layout.block(`func (${receiver}) ${head} {`, lines),
  ];
  const writeKey = (receiver: string, lines: readonly Doc[]): readonly Doc[] =>
    method(receiver, "WriteKey(key *value.Key)", lines, "WriteKey は、値の比較に使う表現を書き出す。");

  type Scalar = { readonly field: string; readonly holds: string; readonly input: string; readonly parser: string; readonly what: string };
  const texts: Scalar = { field: "text", holds: "value.Text", input: "string", parser: "ParseText", what: "文字列" };
  const scalar = (d: TypeDecl, s: Scalar, rules: readonly string[], accessor: Doc): readonly Doc[] => {
    claim(`Parse${d.name}`, `型 ${d.name}`);
    return [
      `type ${d.name} struct{ ${s.field} ${s.holds} }`,
      "",
      `// Parse${d.name} は、制約に反する${s.what}をエラーにする。`,
      Layout.block(`func Parse${d.name}(input ${s.input}) (${d.name}, error) {`, [
        `parsed, err := value.${s.parser}(${[quote(d.name), "input", ...rules].join(", ")})`,
        `return ${d.name}{parsed}, err`,
      ]),
      accessor,
      ...writeKey(`v ${d.name}`, [`v.${s.field}.WriteKey(key)`]),
    ];
  };
  const textAccessor = (d: TypeDecl): Doc =>
    Doc.joined(method(`v ${d.name}`, "String() string", ["return v.text.String()"], "String は、文字列を取り出す。"), Doc.hard);
  const secrets: Scalar = { field: "secret", holds: "value.Secret", input: "string", parser: "ParseSecret", what: "文字列" };
  const secretAccessors = (d: TypeDecl): Doc => {
    const on = (head: string, line: string, doc: string): readonly Doc[] => method(`v ${d.name}`, head, [line], doc);
    return Doc.joined(
      [
        ...on("Reveal() string", "return v.secret.Reveal()", "Reveal は、秘密の値を取り出す。"),
        ...on(`SameAs(other ${d.name}) bool`, "return v.secret.SameAs(other.secret)", "SameAs は、値が一致するか判定する。比較の時間から値を推測されない。"),
        ...on("String() string", "return v.secret.String()", "String は、値を出さない。"),
        ...on("GoString() string", "return v.secret.GoString()", "GoString は、値を出さない。"),
        ...on("Format(state fmt.State, verb rune)", "v.secret.Format(state, verb)", "Format は、どの書式でも値を出さない。"),
        ...on("MarshalText() ([]byte, error)", "return v.secret.MarshalText()", "MarshalText は、値を出さない。"),
        ...on("MarshalJSON() ([]byte, error)", "return v.secret.MarshalJSON()", "MarshalJSON は、値を出さない。"),
      ],
      Doc.hard,
    );
  };
  const limit = (rule: string, n: number | undefined): readonly string[] => (n === undefined ? [] : [`value.${rule}(${n})`]);

  const typeDecl = (d: TypeDecl): Doc => {
    const target = `型 ${d.name}`;
    claim(d.name, target);
    const constraint = "constraint" in d ? note(d.constraint) : [];
    const lines = ((): readonly Doc[] => {
      switch (d.kind) {
        case "id":
          return scalar(d, texts, ["value.NonEmpty"], textAccessor(d));
        case "string": {
          const charset = { ascii: "ASCII", base64url: "Base64URL", unreserved: "Unreserved", text: "UnicodeText", multilineText: "MultilineText" }[d.charset];
          const blank = d.notBlank === true ? ["value.NotBlank"] : [];
          const formatRules: Readonly<Record<Format, string>> = { birthdate: "value.BirthdateFormat", e164: "value.E164Format" };
          const format = d.format === undefined ? [] : [formatRules[d.format]];
          const rules = [`value.${charset}`, ...limit("MinLength", d.minLength), ...limit("MaxLength", d.maxLength), ...blank, ...format];
          return d.secret === true ? scalar(d, secrets, rules, secretAccessors(d)) : scalar(d, texts, rules, textAccessor(d));
        }
        case "uri":
          return scalar(d, texts, ["value.URI", ...(d.schemes === undefined ? [] : [`value.Schemes(${d.schemes.map(quote).join(", ")})`])], textAccessor(d));
        case "bytes":
          return scalar(
            d,
            { field: "bytes", holds: "value.Bytes", input: "[]byte", parser: "ParseBytes", what: "バイト列" },
            limit("ByteLength", d.length),
            Doc.joined(method(`v ${d.name}`, "Bytes() []byte", ["return v.bytes.Bytes()"], "Bytes は、バイト列の写しを返す。"), Doc.hard),
          );
        case "duration":
          return scalar(
            d,
            { field: "seconds", holds: "value.Int", input: "int64", parser: "ParseSeconds", what: "秒数" },
            [...limit("MinSeconds", d.min), ...limit("MaxSeconds", d.max)],
            Doc.joined(method(`v ${d.name}`, "Seconds() value.Int", ["return v.seconds.Add(value.IntOf(0))"], "Seconds は、秒数を返す。"), Doc.hard),
          );
        case "enum": {
          const members = d.members.map((x) => `${d.name}${x}`);
          [`Parse${d.name}`, ...members].forEach((x) => claim(x, target));
          const inCase = (line: string): Doc => [Doc.group(["case ", Doc.indent(Doc.joined(members, [",", Doc.line])), ":"]), Doc.indent([Doc.hard, line])];
          return [
            `type ${d.name} string`,
            "",
            Layout.block("const (", d.members.map((x) => `${d.name}${x}${Layout.align}${d.name} = ${quote(x)}`), ")"),
            "",
            `// Parse${d.name} は、宣言に無い名前をエラーにする。`,
            Layout.block(`func Parse${d.name}(input string) (${d.name}, error) {`, [
              switchOf(`switch parsed := ${d.name}(input); parsed {`, [inCase("return parsed, nil")], `return "", &value.ParseError{Type: ${quote(d.name)}, Reason: "宣言に無い名前です"}`),
            ]),
            ...writeKey(`v ${d.name}`, [switchOf("switch v {", [inCase("key.Variant(string(v))")], unexpected("v"))]),
          ];
        }
        case "record": {
          const changed = d.fields.filter((f) => updated.get(d.name)?.has(f.name) === true);
          const names = ["WriteKey", ...changed.map((f) => `With${exported(f.name)}`), ...d.fields.map((f) => exported(f.name))];
          for (const name of names.filter((x, i) => names.indexOf(x) !== i)) fail(target, `フィールドかメソッドの名前 ${name} が重なっています`);
          return [
            d.fields.length === 0 ? `type ${d.name} struct{}` : Layout.block(`type ${d.name} struct {`, d.fields.map((f) => `${exported(f.name)}${Layout.align}${goType(f.ty)}`)),
            ...changed.flatMap((f) =>
              method(`r ${d.name}`, `With${exported(f.name)}(next ${goType(f.ty)}) ${d.name}`, [`r.${exported(f.name)} = next`, "return r"], `With${exported(f.name)} は、${exported(f.name)} だけを変えた写しを返す。`)),
            ...writeKey(`r ${d.name}`, [Layout.list("key.Fields(", d.fields.map((f) => `r.${exported(f.name)}`), ")")]),
          ];
        }
        case "sum":
          return [
            `// ${d.name} は、${d.variants.map((v) => `${d.name}${v.name}`).join("、")} のどれかである。`,
            Layout.block(`type ${d.name} interface {`, ["value.Keyed", `is${d.name}()`]),
            ...d.variants.flatMap((v) => {
              const name = `${d.name}${v.name}`;
              claim(name, target);
              return [
                "",
                `// ${name} は、${d.name} の構成子である。`,
                v.payload === undefined ? `type ${name} struct{}` : holder(name, "Value", goType(v.payload)),
                "",
                `func (${name}) is${d.name}() {}`,
                ...writeKey(v.payload === undefined ? name : `v ${name}`, [`key.Variant(${quote(v.name)}${v.payload === undefined ? "" : ", v.Value"})`]),
              ];
            }),
          ];
      }
    })();
    return Doc.joined([...constraint, ...lines], Doc.hard);
  };

  const fnDef = (f: FnDef): Doc => {
    const body = bodyEmitter({ target: `関数 ${f.name}`, constant: false });
    const { docs, env } = body.params(f.params);
    const name = exported(f.name);
    // 操作は、利用者の入力を受け取る入り口である。入力の書き忘れを、処理を始める前に止める
    const [, input] = f.params;
    const checked = operations.includes(f.name) && input !== undefined ? [`value.MustBeSet(${env.names.get(input.name) ?? ""})`] : [];
    return [
      `// ${name}: ${comment(f.summary)}`,
      Doc.hard,
      Layout.block([Layout.list(`func (p *Provider) ${name}(`, docs, ")"), ` ${goType(f.returns)} {`], [...checked, ...body.statements(f.body, env)]),
    ];
  };

  const constValue = (c: ConstDef): Doc => {
    const target = `定数 ${c.name}`;
    walkExpr(c.value, (e) => {
      if (e.kind === "call") fail(target, `定数の値が関数 ${e.fn} を呼び出しています`);
    });
    return bodyEmitter({ target, constant: true }).expr(c.value, emptyEnv);
  };

  const embeddedConst = (c: ConstDef): Doc => {
    const target = `定数 ${c.name}`;
    claim(c.name, target);
    claim(exported(c.name), target);
    return Doc.joined(
      [
        [`var ${c.name}${isSum(c.ty) ? ` ${goType(c.ty)}` : ""} = `, constValue(c)],
        "",
        ...note(c.constraint),
        Layout.block(`func ${exported(c.name)}() ${goType(c.ty)} {`, [`return ${c.name}`]),
      ],
      Doc.hard,
    );
  };

  const externMethod = (x: ExternDecl): readonly Doc[] => [
    `// ${exported(x.name)}: ${comment(x.summary)} (${x.runtime})${x.contract === undefined ? "" : `。契約のテストベクター: ${x.contract.vectors}`}`,
    [
      Layout.list(`${exported(x.name)}(`, x.params.map((p) => `${reserved.has(p.name) ? `${p.name}2` : p.name} ${goType(p.ty)}`), ")"),
      ` ${goType(x.failure === undefined ? x.returns : Ty.result(x.returns, x.failure))}`,
    ],
  ];

  const ruleDefinitions = (): readonly Doc[] =>
    [...new Set(m.ruleSets.map((r) => r.ids))].map((ids) => {
      const rules = m.ruleSets.filter((r) => r.ids === ids).flatMap((r) => r.rules);
      const decl = typer.decls.get(ids);
      const members: readonly string[] = decl?.kind === "enum" ? decl.members : [];
      const entry = (member: string): Doc => {
        const found: readonly RuleDecl[] = rules.filter((r) => r.member === member);
        const [rule] = found;
        if (rule === undefined || found.length > 1) return fail(`規則 ${ids}.${member}`, `定義が ${found.length} 件あります。1件でなければなりません`);
        const fields = [
          `Constraint:${Layout.align}${quote(rule.constraint.id)},`,
          `Title:${Layout.align}${quote(rule.constraint.title)},`,
          `Field:${Layout.align}${quote(rule.field)},`,
          `Severity:${Layout.align}RuleSeverity${exported(rule.severity)},`,
        ];
        return [`case ${ids}${member}:`, Doc.indent([Doc.hard, Layout.block("return RuleDefinition{", fields)])];
      };
      return [
        "// Definition は、規則の出典となる制約と、違反したときの重さを返す。",
        Doc.hard,
        Layout.block(`func (v ${ids}) Definition() RuleDefinition {`, [switchOf("switch v {", members.map(entry), unexpected("v"))]),
      ];
    });

  const commonRuleTypes: readonly Doc[] =
    m.ruleSets.length === 0
      ? []
      : [
          Doc.joined(
            [
              "// RuleSeverity は、規則に反したときの重さである。",
              "type RuleSeverity string",
              "",
              Layout.block("const (", ["Violation", "Warning"].map((x) => `RuleSeverity${x}${Layout.align}RuleSeverity = ${quote(unexported(x))}`), ")"),
              "",
              "// RuleDefinition は、規則の出典となる制約と、対象のフィールドと、重さである。",
              Layout.block("type RuleDefinition struct {", [`Constraint${Layout.align}string`, `Title${Layout.align}string`, `Field${Layout.align}string`, `Severity${Layout.align}RuleSeverity`]),
            ],
            Doc.hard,
          ),
        ];

  if (reserved.has(packageName)) fail(`モジュール ${m.name}`, "パッケージ名が、Go の予約語か、ランタイムのパッケージと重なっています");
  for (const c of consts) if (reserved.has(c.name)) fail(`名前 ${c.name}`, "Go の予約語か、生成物が使う名前と重なっています");
  for (const name of options.configurable) {
    if (constDefs.get(name)?.role !== "fixed") fail(`設定 ${name}`, "モデルに、値を固定した定数としての宣言がありません");
  }

  // レコードの更新のメソッドは、関数と定数が使うものだけを作る。型より先に、関数と定数を組み立てる
  const functionDocs = fns.map(fnDef);
  const constDocs = embedded.map(embeddedConst);
  const configValues = configured.map((c): Doc => [`${exported(c.name)}:${Layout.align}`, constValue(c), ","]);
  const typeDocs = types.map(typeDecl);

  const configRules = m.configRules
    .filter((r) => isConfigurable(r.const))
    .map((r) => Layout.block(`if !p.${exported(r.fn)}(config.${exported(r.const)}) {`, [`return nil, &value.ConfigError{Name: ${quote(r.const)}}`]));
  const checks: readonly Doc[] = [
    ...(externs.length === 0 ? [] : [Layout.block("if externs == nil {", ['panic("Externs がありません")'])]),
    ...(configured.length === 0 ? [] : [Layout.list("value.MustBeSet(", configured.map((c) => `config.${exported(c.name)}`), ")")]),
  ];
  const configFields = configured.flatMap((c): readonly Doc[] => [...note(c.constraint), `${exported(c.name)}${Layout.align}${goType(c.ty)}`]);

  const file = (doc: readonly string[], sections: readonly Doc[]): string =>
    Layout.file(packageName, doc, sections, [`${goModule}/value`]);

  const provider = file(
    [
      `// Package ${packageName} は、DSL から生成した OpenID Provider の規則と状態遷移を提供する。DSL を変更し、pnpm gen で再生成する。`,
      "//",
      `// 検査用の履歴だけに使う関数は含まない: ${omitted.length === 0 ? "なし" : omitted.map((f) => f.name).join("、")}`,
      "//",
      `// 環境が起こすので含まないアクション: ${environment.length === 0 ? "なし" : environment.join("、")}`,
    ],
    [
      Doc.joined(["// Externs は、配備ごとに実装を渡す外部関数である。", externs.length === 0 ? "type Externs interface{}" : Layout.block("type Externs interface {", externs.flatMap(externMethod))], Doc.hard),
      Doc.joined(["// Config は、配備ごとに値を渡す設定である。", configFields.length === 0 ? "type Config struct{}" : Layout.block("type Config struct {", configFields)], Doc.hard),
      Doc.joined(["// ModelConfig は、モデル検査で使う設定を返す。本番では使わない。", Layout.block("func ModelConfig() Config {", configValues.length === 0 ? ["return Config{}"] : [Layout.block("return Config{", configValues)])], Doc.hard),
      Doc.joined(["// Provider は、規則と状態遷移を純粋関数として提供する。New で作る。", Layout.block("type Provider struct {", [`externs${Layout.align}Externs`, `config${Layout.align}Config`])], Doc.hard),
      Doc.joined(
        [
          "// New は、外部関数と設定から Provider を作る。設定値が条件に反すればエラーを返す。どちらかに書き忘れがあれば panic する。",
          Layout.block("func New(externs Externs, config Config) (*Provider, error) {", [...checks, "p := &Provider{externs: externs, config: config}", ...configRules, "return p, nil"]),
        ],
        Doc.hard,
      ),
      ...functionDocs,
    ],
  );
  const declarations = file([], [...typeDocs, ...commonRuleTypes, ...ruleDefinitions(), ...constDocs]);

  const standard = emitStandard(lowered.value, externs, packageName);
  if (!standard.ok) errors.push(...standard.error);
  if (errors.length > 0 || !standard.ok) return Result.err(errors);
  return Result.ok({
    files: new Map([
      ["go.mod", `module ${goModule}\n\ngo 1.23\n`],
      ["value/value.go", fs.readFileSync(goRuntime, "utf8")],
      [`${packageName}/types.go`, declarations],
      [`${packageName}/provider.go`, provider],
      ...(standard.value === undefined
        ? []
        : [["std/std.go", fs.readFileSync(goStd, "utf8")] as const, ["standard/standard.go", standard.value] as const]),
    ]),
    functions: fns.map((f) => f.name),
    omittedFunctions: omitted.map((f) => f.name),
    operations,
  });
};
