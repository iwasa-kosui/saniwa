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
import { emitStandard } from "./standard.ts";
import { reachableOf } from "../implementation/reachable.ts";
import { checkerOnly, constrained, singleUnit } from "../type-fields.ts";
import type { TypeFieldUses } from "../type-fields.ts";

export type TypeScriptError = { readonly target: string; readonly reason: string };

export type TypeScriptOptions = { readonly configurable: readonly string[]; readonly environment: readonly string[] };

export type TypeScriptOutput = {
  readonly source: string;
  readonly standard: string;
  readonly functions: readonly string[];
  readonly omittedFunctions: readonly string[];
  readonly operations: readonly string[];
};

const width = 120;

const reserved: ReadonlySet<string> = new Set([
  "abstract", "any", "arguments", "async", "await", "boolean", "break", "case", "catch", "class", "config", "const", "continue",
  "create", "debugger", "default", "delete", "do", "else", "enum", "eval", "export", "extends", "externs", "false", "finally",
  "for", "function", "if", "implements", "import", "in", "instanceof", "interface", "let", "modelConfig", "never", "new", "null",
  "number", "object", "package", "private", "protected", "public", "return", "static", "string", "super", "switch", "symbol",
  "this", "throw", "true", "try", "type", "typeof", "undefined", "unknown", "var", "void", "while", "with", "yield",
]);

const quote = (s: string): string => JSON.stringify(s);
const comment = (s: string): string => s.replace(/\s+/gu, " ").replaceAll("*/", "* /");
const docComment = (s: string): Doc => `/** ${comment(s)} */`;

export const tsType = (t: TyType): string => {
  switch (t.kind) {
    case "bool":
      return "boolean";
    case "int":
      return "$.Int";
    case "named":
      return t.name;
    case "set":
      return `$.ValueSet<${tsType(t.elem)}>`;
    case "list":
      return `readonly (${tsType(t.elem)})[]`;
    case "map":
      return `$.ValueMap<${tsType(t.key)}, ${tsType(t.value)}>`;
    case "option":
      return `$.Option<${tsType(t.inner)}>`;
    case "result":
      return `$.Result<${tsType(t.ok)}, ${tsType(t.err)}>`;
  }
};

type Env = { readonly names: ReadonlyMap<Ident, string>; readonly types: TypeEnv };

const operators: Readonly<Partial<Record<BinaryOp, string>>> = { and: "&&", or: "||", lt: "<", le: "<=", gt: ">", ge: ">=" };

const refersTo = (e: Expr, name: Ident): boolean => {
  let found = false;
  walkExpr(e, (x) => {
    if (x.kind === "ref" && x.name === name) found = true;
  });
  return found;
};

const isPrimary = (e: Expr): boolean => !["binary", "if", "strLit", "idLit", "durationLit", "constraint"].includes(e.kind);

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

export const emitTypeScript = (model: Module, options: TypeScriptOptions): Result<TypeScriptOutput, readonly TypeScriptError[]> => {
  const lowered = lowerActions(model, { ...options, deferMappings: true });
  if (!lowered.ok) return lowered;
  const { module: m, environment, operations } = lowered.value;
  const errors: TypeScriptError[] = [...lowered.value.deferred];
  const typer = Typer.of(m);
  const reachable = reachableOf(m);
  const constDefs = new Map(m.consts.map((c) => [c.name as string, c]));
  const globals: ReadonlySet<string> = new Set([...reserved, ...m.fns.map((f) => f.name), ...m.externs.map((x) => x.name), ...m.consts.map((c) => c.name)]);

  const fail = (target: string, reason: string): string => {
    if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
    return "undefined";
  };

  const isSecret = (t: TyType | undefined): boolean => {
    const d = t?.kind === "named" ? typer.decls.get(t.name) : undefined;
    return d?.kind === "string" && d.secret === true;
  };
  const isPrimitive = (t: TyType | undefined): boolean => {
    if (t === undefined) return false;
    if (t.kind === "bool" || t.kind === "int") return true;
    if (t.kind !== "named" || isSecret(t)) return false;
    const kind = typer.decls.get(t.name)?.kind;
    return kind !== undefined && ["id", "enum", "string", "uri", "duration"].includes(kind);
  };

  const isEnum = (t: TyType): boolean => t.kind === "named" && typer.decls.get(t.name)?.kind === "enum";

  const bodyEmitter = (target: string) => {
    const used = new Set<string>();
    let temporaries = 0;

    const bind = (env: Env, name: Ident, t: TyType | undefined, unused = false): readonly [string, Env] => {
      const base = unused ? `_${name}` : name;
      let candidate: string = base;
      for (let i = 2; globals.has(candidate) || used.has(candidate); i += 1) candidate = `${base}_${i}`;
      used.add(candidate);
      return [candidate, { names: new Map([...env.names, [name, candidate]]), types: Typer.extend(env.types, name, t) }];
    };

    const typeOf = (e: Expr, env: Env): TyType | undefined => Typer.typeOf(typer, e, env.types);
    const typeText = (e: Expr, env: Env): string => {
      const t = typeOf(e, env);
      return t === undefined ? fail(target, `式 ${e.kind} の型を決められません`) : tsType(t);
    };
    const elemOf = (set: Expr, env: Env): TyType | undefined => Typer.elemOf(typeOf(set, env));

    const atom = (e: Expr, env: Env): Doc => (isPrimary(e) ? expr(e, env) : ["(", expr(e, env), ")"]);
    const call = (fn: Doc, args: readonly Doc[]): Doc => [fn, Doc.list("(", args, ")")];
    const make = (type: string, fields: readonly Doc[]): Doc => [`${type}.of(`, Doc.list("{", fields, "}", true), ")"];

    const arrow = (params: readonly string[], body: Expr, env: Env): Doc => {
      const head = `(${params.join(", ")}) => `;
      return body.kind === "match" || body.kind === "let" ? [head, Doc.block(statements(body, env))] : [head, expr(body, env)];
    };
    const lambda = (binders: readonly (readonly [Ident, TyType | undefined])[], body: Expr, env: Env): Doc => {
      let scope = env;
      const names: string[] = [];
      for (const [name, t] of binders) {
        const [js, next] = bind(scope, name, t, !refersTo(body, name));
        names.push(js);
        scope = next;
      }
      return arrow(names, body, scope);
    };
    const invoked = (e: Expr, env: Env): Doc => ["((): ", typeText(e, env), " => ", Doc.block(statements(e, env)), ")()"];

    const expr = (e: Expr, env: Env): Doc => {
      switch (e.kind) {
        case "bool":
          return String(e.value);
        case "int":
          return `$.int(${e.value})`;
        case "idLit":
        case "strLit":
          if (isSecret(Ty.named(e.type))) return `${e.type}.from(${quote(e.value)})`;
          return `${quote(e.value)} as ${e.type}`;
        case "durationLit":
          return `${e.seconds} as ${e.type}`;
        case "enumLit":
          return `${e.type}.${e.member}`;
        case "durationSeconds":
          return call("$.seconds", [expr(e.value, env)]);
        case "ref": {
          const local = env.names.get(e.name);
          if (local !== undefined) return local;
          const c = constDefs.get(e.name);
          if (c === undefined) return fail(target, `名前 ${e.name} を参照できません。状態変数は実装に含めません`);
          if (c.role === "choice") return fail(target, `検査のために値を選ぶ定数 ${e.name} を参照しています。実装には値がありません`);
          return e.name;
        }
        case "field":
          return [atom(e.target, env), `.${e.name}`];
        case "record":
          return make(e.type, e.fields.map((f) => [`${f.name}: `, expr(f.value, env)]));
        case "with":
          return make(typeText(e.target, env), [
            ["...", atom(e.target, env)],
            ...e.updates.map((f) => [`${f.name}: `, expr(f.value, env)]),
          ]);
        case "variant":
          return e.payload === undefined ? `${e.type}.${e.name}` : call(`${e.type}.${e.name}`, [expr(e.payload, env)]);
        case "some":
          return call(`$.some<${tsType(e.inner)}>`, [expr(e.value, env)]);
        case "none":
          return `$.none<${tsType(e.inner)}>()`;
        case "ok":
        case "err":
          return call(`$.${e.kind}<${tsType(e.okTy)}, ${tsType(e.errTy)}>`, [expr(e.value, env)]);
        case "constraint":
          return [`/* ${e.constraint.id} */ `, atom(e.body, env)];
        case "not":
          return ["!", atom(e.operand, env)];
        case "binary":
          return binary(e.op, e.left, e.right, env);
        case "if":
          return Doc.group([atom(e.cond, env), Doc.indent([Doc.line, "? ", atom(e.whenTrue, env), Doc.line, ": ", atom(e.whenFalse, env)])]);
        case "match":
        case "let":
          return invoked(e, env);
        case "call": {
          const extern = m.externs.some((x) => x.name === e.fn);
          return call(extern ? `externs.${e.fn}` : e.fn, e.args.map((a) => expr(a, env)));
        }
        case "setLit":
          return call(`$.ValueSet.of<${tsType(e.elem)}>`, e.items.map((i) => expr(i, env)));
        case "contains":
          return [atom(e.set.kind === "mapKeys" ? e.set.map : e.set, env), call(".has", [expr(e.item, env)])];
        case "union":
        case "exclude":
          return [atom(e.left, env), call(`.${e.kind}`, [expr(e.right, env)])];
        case "size":
          return [atom(e.set, env), ".size"];
        case "quantify": {
          const method = { exists: "some", forall: "every", filter: "filter", mapSet: "map" }[e.op];
          return [atom(e.set, env), call(`.${method}`, [lambda([[e.param, elemOf(e.set, env)]], e.body, env)])];
        }
        case "fold":
          return [
            atom(e.set, env),
            call(`.fold<${typeText(e.init, env)}>`, [
              expr(e.init, env),
              lambda([[e.acc, typeOf(e.init, env)], [e.param, elemOf(e.set, env)]], e.body, env),
            ]),
          ];
        case "listLit":
          return Doc.list("[", e.items.map((i) => expr(i, env)), "]");
        case "split":
          return call(`$.split<${e.into}>`, [expr(e.value, env), quote(e.separator)]);
        case "join":
          return call(`$.join<${e.into}>`, [expr(e.list, env), quote(e.separator)]);
        case "listFilter": {
          const elem = elemOf(e.list, env);
          if (elem === undefined) return fail(target, "listFilter の要素の型を決められません");
          return call(`$.filterList<${tsType(elem)}>`, [expr(e.list, env), lambda([[e.param, elem]], e.body, env)]);
        }
        case "listFold": {
          const elem = elemOf(e.list, env);
          if (elem === undefined) return fail(target, "listFold の要素の型を決められません");
          return call(`$.foldList<${typeText(e.init, env)}, ${tsType(elem)}>`, [
            expr(e.list, env),
            expr(e.init, env),
            lambda([[e.acc, typeOf(e.init, env)], [e.param, elem]], e.body, env),
          ]);
        }
        case "mapLit":
          return call(
            `$.ValueMap.of<${tsType(e.key)}, ${tsType(e.value)}>`,
            e.entries.map((en) => Doc.list("[", [expr(en.key, env), expr(en.value, env)], "]")),
          );
        case "mapBy":
          return [atom(e.set, env), call(".toMap", [lambda([[e.param, elemOf(e.set, env)]], e.body, env)])];
        case "mapGet":
          return [atom(e.map, env), call(".get", [expr(e.key, env)])];
        case "mapPut":
          return [atom(e.map, env), call(".put", [expr(e.key, env), expr(e.value, env)])];
        case "mapKeys":
          return [atom(e.map, env), ".keys()"];
        case "representatives":
          return fail(target, `型 ${e.type} の代表値の集合は、検査だけで使う値です`);
      }
    };

    const binary = (op: BinaryOp, left: Expr, right: Expr, env: Env): Doc => {
      const l = atom(left, env);
      const r = atom(right, env);
      const infix = (symbol: string, a: Doc = l): Doc => Doc.group([a, Doc.indent([` ${symbol}`, Doc.line, r])]);
      switch (op) {
        case "eq":
        case "neq": {
          if (isSecret(typeOf(left, env) ?? typeOf(right, env))) {
            const same: Doc = [l, call(".sameAs", [expr(right, env)])];
            return op === "eq" ? same : ["!", same];
          }
          const [bare, other] = right.kind === "variant" ? [right, left] : [left, right];
          if (bare.kind === "variant" && bare.payload === undefined) {
            const matches = call("$.isKind", [expr(other, env), quote(bare.name)]);
            return op === "eq" ? matches : ["!", matches];
          }
          if (isPrimitive(typeOf(left, env) ?? typeOf(right, env))) return infix(op === "eq" ? "===" : "!==");
          const equal = call("$.equals", [expr(left, env), expr(right, env)]);
          return op === "eq" ? equal : ["!", equal];
        }
        case "implies":
          return infix("||", ["!", l]);
        case "add":
        case "sub":
          return call(`$.${op}`, [expr(left, env), expr(right, env)]);
        default:
          return infix(operators[op] ?? fail(target, `演算 ${op} を生成できません`));
      }
    };

    const note = (c: ConstraintMeta | undefined): readonly Doc[] => (c === undefined ? [] : [`// ${c.id}: ${comment(c.title)}`]);

    const branch = (b: MatchBranch, value: string, payload: TyType | undefined, env: Env): Doc => {
      const lines: Doc[] = [...note(b.constraint)];
      let scope = env;
      if (b.binder !== undefined && refersTo(b.body, b.binder)) {
        const [name, next] = bind(env, b.binder, payload);
        lines.push(`const ${name} = ${value}.value;`);
        scope = next;
      }
      return [`case ${quote(b.variant)}: `, Doc.block([...lines, ...statements(b.body, scope)])];
    };

    const statements = (e: Expr, env: Env): readonly Doc[] => {
      switch (e.kind) {
        case "constraint":
          return [...note(e.constraint), ...statements(e.body, env)];
        case "if": {
          const constrained = e.cond.kind === "constraint" ? e.cond : undefined;
          return [
            ...note(constrained?.constraint),
            ["if (", expr(constrained?.body ?? e.cond, env), ") ", Doc.block(statements(e.whenTrue, env))],
            ...statements(e.whenFalse, env),
          ];
        }
        case "let": {
          if (!refersTo(e.body, e.name)) return statements(e.body, env);
          const [name, scope] = bind(env, e.name, typeOf(e.value, env));
          return [[`const ${name} = `, expr(e.value, env), ";"], ...statements(e.body, scope)];
        }
        case "match": {
          const simple = e.scrutinee.kind === "ref" ? env.names.get(e.scrutinee.name) : undefined;
          const value = simple ?? `$${(temporaries += 1)}`;
          const variants = Typer.variantsOf(typer, e.scrutineeTy);
          return [
            ...note(e.constraint),
            ...(simple === undefined ? [[`const ${value} = `, expr(e.scrutinee, env), ";"]] : []),
            [
              `switch (${isEnum(e.scrutineeTy) ? value : `${value}.kind`}) `,
              Doc.block(e.branches.map((b) => branch(b, value, variants?.get(b.variant), env))),
            ],
          ];
        }
        default:
          return [["return ", expr(e, env), ";"]];
      }
    };

    const params = (ps: readonly Param[], body: Expr): { readonly docs: readonly Doc[]; readonly env: Env } => {
      let env: Env = { names: new Map(), types: new Map() };
      const docs: Doc[] = [];
      for (const p of ps) {
        const [name, next] = bind(env, p.name, p.ty, !refersTo(body, p.name));
        docs.push(`${name}: ${tsType(p.ty)}`);
        env = next;
      }
      return { docs, env };
    };

    return { expr, statements, params };
  };

  const limitsOf = (entries: readonly (readonly [string, string | number | true | readonly string[] | undefined])[]): string => {
    const present = entries.filter(([, v]) => v !== undefined);
    return present.length === 0 ? "{}" : `{ ${present.map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")} }`;
  };

  const branded = (d: TypeDecl, base: string, parser: string, limits?: string): Doc => [
    `export type ${d.name} = $.Brand<${base}, ${quote(d.name)}>;`,
    Doc.hard,
    `export const ${d.name} = $.${parser}<${d.name}>(${quote(d.name)}${limits === undefined ? "" : `, ${limits}`});`,
  ];

  const typeDecl = (d: TypeDecl): Doc => {
    const constraint = "constraint" in d && d.constraint !== undefined ? [docComment(`${d.constraint.id}: ${d.constraint.title}`), Doc.hard] : [];
    switch (d.kind) {
      case "id":
        return branded(d, "string", "idType");
      case "string":
        if (d.secret === true) return [constraint, branded(d, "$.Secret", "secretType", limitsOf([["charset", d.charset], ["minLength", d.minLength], ["maxLength", d.maxLength], ["notBlank", d.notBlank], ["format", d.format]]))];
        return [constraint, branded(d, "string", "stringType", limitsOf([["charset", d.charset], ["minLength", d.minLength], ["maxLength", d.maxLength], ["notBlank", d.notBlank], ["format", d.format]]))];
      case "uri":
        return [constraint, branded(d, "string", "uriType", limitsOf([["schemes", d.schemes]]))];
      case "bytes":
        return [constraint, branded(d, "Uint8Array", "bytesType", limitsOf([["length", d.length]]))];
      case "duration":
        return [constraint, branded(d, "number", "durationType", limitsOf([["min", d.min], ["max", d.max]]))];
      case "enum":
        return [
          ["export type ", d.name, " =", Doc.group(Doc.indent([Doc.line, Doc.joined(d.members.map(quote), [Doc.line, "| "])])), ";"],
          Doc.hard,
          [`export const ${d.name} = `, Doc.list("{", d.members.map((x) => `${x}: ${quote(x)}`), "}", true), " as const;"],
        ];
      case "record":
        return [
          [`export type ${d.name} = $.Brand<`, Doc.block(d.fields.map((f) => `readonly ${f.name}: ${tsType(f.ty)};`)), `, ${quote(d.name)}>;`],
          Doc.hard,
          [
            `export const ${d.name} = `,
            Doc.block([
              [`of: (fields: $.Fields<${d.name}>): ${d.name} =>`, Doc.indent([Doc.hard, "(", Doc.list("{", d.fields.map((f) => `${f.name}: fields.${f.name}`), "}", true), ` as ${d.name}),`])],
            ]),
            ";",
          ],
        ];
      case "sum":
        return [
          [
            `export type ${d.name} =`,
            Doc.indent(
              d.variants.map((v) => [
                Doc.hard,
                `| { readonly kind: ${quote(v.name)}${v.payload === undefined ? "" : `; readonly value: ${tsType(v.payload)}`} }`,
              ]),
            ),
            ";",
          ],
          Doc.hard,
          [
            `export const ${d.name} = `,
            Doc.block(
              d.variants.map((v) =>
                v.payload === undefined
                  ? `${v.name}: { kind: ${quote(v.name)} } as ${d.name},`
                  : `${v.name}: (value: ${tsType(v.payload)}): ${d.name} => ({ kind: ${quote(v.name)}, value }),`),
            ),
            ";",
          ],
        ];
    }
  };

  const fnDef = (f: FnDef): Doc => {
    const body = bodyEmitter(`関数 ${f.name}`);
    const { docs, env } = body.params(f.params, f.body);
    return [docComment(f.summary), Doc.hard, `const ${f.name} = `, Doc.list("(", docs, ")"), `: ${tsType(f.returns)} => `, Doc.block(body.statements(f.body, env)), ";"];
  };

  const constValue = (c: ConstDef): Doc => {
    const target = `定数 ${c.name}`;
    walkExpr(c.value, (e) => {
      if (e.kind === "call") fail(target, `定数の値が関数 ${e.fn} を呼び出しています`);
    });
    return bodyEmitter(target).expr(c.value, { names: new Map(), types: new Map() });
  };
  const constNote = (c: ConstDef): readonly Doc[] => (c.constraint === undefined ? [] : [docComment(`${c.constraint.id}: ${c.constraint.title}`), Doc.hard]);

  const externType = (x: ExternDecl): Doc => [
    docComment(`${x.summary} (${x.runtime})${x.contract === undefined ? "" : `。契約のテストベクター: ${x.contract.vectors}`}`),
    Doc.hard,
    `readonly ${x.name}: `,
    Doc.list("(", x.params.map((p) => `${p.name}: ${tsType(p.ty)}`), ")"),
    ` => ${tsType(x.failure === undefined ? x.returns : Ty.result(x.returns, x.failure))};`,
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
        return [
          `${member}: `,
          Doc.list(
            "{",
            [`constraint: ${quote(rule.constraint.id)}`, `title: ${quote(rule.constraint.title)}`, `field: ${quote(rule.field)}`, `severity: ${quote(rule.severity)}`],
            "}",
            true,
          ),
          ",",
        ];
      };
      return [`export const ${ids}Definitions: Readonly<Record<${ids}, RuleDefinition>> = `, Doc.block(members.map(entry)), ";"];
    });

  const ownTypeNames = ["Externs", "Config", "RuleDefinition", ...new Set(m.ruleSets.map((r) => `${r.ids}Definitions`))];
  for (const name of [...ownTypeNames, "Readonly", "Record", "Uint8Array"]) {
    if (m.types.some((t) => (t.name as string) === name)) fail(`型 ${name}`, "生成物が使う名前と重なっています");
  }
  for (const name of [...m.fns.map((f) => f.name), ...m.consts.map((c) => c.name)]) {
    if (reserved.has(name)) fail(`名前 ${name}`, "TypeScript の予約語か、生成物が使う名前と重なっています");
  }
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

  const sections: readonly Doc[] = [
    [
      `// ${m.name}: DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。`,
      Doc.hard,
      `// 検査用の履歴だけに使う関数は含まない: ${omitted.length === 0 ? "なし" : omitted.map((f) => f.name).join("、")}`,
      Doc.hard,
      `// 環境が起こすので含まないアクション: ${environment.length === 0 ? "なし" : environment.join("、")}`,
      Doc.hard,
      'import * as $ from "./runtime.ts";',
    ],
    ...types.map(typeDecl),
    ...(m.ruleSets.length === 0
      ? []
      : ['export type RuleDefinition = { readonly constraint: string; readonly title: string; readonly field: string; readonly severity: "violation" | "warning" };']),
    ...ruleDefinitions(),
    ...embedded.map((c): Doc => [...constNote(c), `export const ${c.name}: ${tsType(c.ty)} = `, constValue(c), ";"]),
    ["/** 配備ごとに実装を渡す外部関数 */", Doc.hard, "export type Externs = ", Doc.block(externs.map(externType)), ";"],
    [
      "/** 配備ごとに値を渡す設定 */",
      Doc.hard,
      "export type Config = ",
      Doc.block(configured.map((c) => [...constNote(c), `readonly ${c.name}: ${tsType(c.ty)};`])),
      ";",
    ],
    ["/** モデル検査で使う設定。本番では使わない */", Doc.hard, "export const modelConfig: Config = ", Doc.block(configured.map((c) => [`${c.name}: `, constValue(c), ","])), ";"],
    [
      `export const create = (${externs.length === 0 ? "_externs" : "externs"}: Externs, ${configured.length === 0 ? "_config" : "config"}: Config) => `,
      Doc.block([
        ...(configured.length === 0 ? [] : [[Doc.list("const {", configured.map((c) => c.name), "}", true), " = config;"], ""]),
        ...fns.flatMap((f) => [fnDef(f), ""]),
        ...m.configRules
          .filter((r) => options.configurable.includes(r.const))
          .map((r) => `$.requireConfig(${quote(r.const)}, ${r.fn}(${r.const}));`),
        ["return ", Doc.block(fns.map((f) => `${f.name},`)), ";"],
      ]),
      ";",
    ],
  ];
  const source = `${Doc.render(Doc.joined(sections, [Doc.hard, Doc.hard]), width)}\n`;
  const standard = emitStandard(lowered.value, externs);
  if (!standard.ok) errors.push(...standard.error);
  return errors.length > 0 || !standard.ok
    ? Result.err(errors)
    : Result.ok({ source, standard: standard.value, functions: fns.map((f) => f.name), omittedFunctions: omitted.map((f) => f.name), operations });
};
