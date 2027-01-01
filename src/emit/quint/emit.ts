import type {
  ActionStep,
  Binding,
  Charset,
  Expr,
  FnAbstraction,
  FnDef,
  Format,
  Module,
  Ty as TyType,
  TypeAbstraction,
  TypeDecl,
} from "../../ir/ir.ts";
import type { BasisItem, ConstraintMeta } from "../../ir/provenance.ts";
import type { Ident } from "../../ir/name.ts";
import { walkExpr } from "../../ir/transform.ts";
import { Result } from "../../result.ts";
import { knownViolatedIn } from "../../scope/known.ts";
import { checkerOnly, constrained } from "../type-fields.ts";
import type { TypeFieldUses } from "../type-fields.ts";

export type GenerationError = { readonly target: string; readonly reason: string };

export type UncheckedItem = {
  readonly category: "型の抽象" | "関数の抽象";
  readonly target: string;
  readonly text: string;
};

type UnrepresentableKind = "split" | "join" | "listFold" | "listFilter" | "listLit";
type Origin = "root" | "fnBody" | "abstractionBody";
type OwnedExpr = { readonly owner: string; readonly origin: Origin; readonly expr: Expr };

const unrepresentableText = (kind: UnrepresentableKind): string =>
  kind === "split" ? "文字列の分割" : kind === "join" ? "文字列の連結" : "列の式";

const remedyOf = (origin: Origin): string => {
  switch (origin) {
    case "fnBody":
      return "この関数の Quint 向けの抽象 (関数の抽象) の宣言が必要です";
    case "abstractionBody":
      return "関数の抽象の本体は Quint で表せる式で書いてください";
    case "root":
      return "定数、初期状態、アクション、不変条件、到達確認の式には書けません。関数に切り出し、その関数に Quint 向けの抽象 (関数の抽象) を宣言してください";
  }
};

export type QuintOutput = {
  readonly source: string;
  readonly unchecked: readonly UncheckedItem[];
  readonly uncheckedReport: string;
};

const mangle = (t: TyType): string => {
  switch (t.kind) {
    case "bool":
      return "Bool";
    case "int":
      return "Int";
    case "named":
      return t.name;
    case "set":
      return `Set_${mangle(t.elem)}`;
    case "list":
      return `List_${mangle(t.elem)}`;
    case "map":
      return `Map_${mangle(t.key)}_${mangle(t.value)}`;
    case "option":
      return `Option_${mangle(t.inner)}`;
    case "result":
      return `Result_${mangle(t.ok)}_${mangle(t.err)}`;
  }
};

const basisLine = (m: Module, item: BasisItem): string => {
  if (item.kind === "decision") return `${item.id} 設計判断`;
  const requirement = m.requirements.find((r) => r.id === item.id);
  const document = m.documents.find((d) => d.id === requirement?.source.document);
  return requirement === undefined
    ? item.id
    : `${item.id} ${document?.title ?? requirement.source.document} ${requirement.source.section} (${requirement.statement.level})`;
};

const constraintLines = (m: Module, meta: ConstraintMeta): readonly string[] => [
  `制約 ${meta.id}: ${meta.title}`,
  ...meta.basis.map((b) => `  出典: ${basisLine(m, b)}`),
];

const constraintsIn = (e: Expr): readonly ConstraintMeta[] => {
  const found = new Map<string, ConstraintMeta>();
  walkExpr(e, (x) => {
    if (x.kind === "constraint" && !found.has(x.constraint.id)) found.set(x.constraint.id, x.constraint);
    if (x.kind === "match") {
      if (x.constraint !== undefined && !found.has(x.constraint.id)) found.set(x.constraint.id, x.constraint);
      for (const b of x.branches) {
        if (b.constraint !== undefined && !found.has(b.constraint.id)) found.set(b.constraint.id, b.constraint);
      }
    }
  });
  return [...found.values()];
};

const binaryOps = {
  and: "and",
  or: "or",
  implies: "implies",
  eq: "==",
  neq: "!=",
  lt: "<",
  le: "<=",
  gt: ">",
  ge: ">=",
  add: "+",
  sub: "-",
} as const;

const tysOfExpr = (e: Expr): readonly TyType[] => {
  switch (e.kind) {
    case "some":
    case "none":
      return [Ty_option(e.inner)];
    case "ok":
    case "err":
      return [Ty_result(e.okTy, e.errTy)];
    case "match":
      return [e.scrutineeTy];
    case "setLit":
      return [e.elem];
    case "listLit":
      return [{ kind: "list", elem: e.elem }];
    case "mapLit":
      return [e.key, e.value];
    default:
      return [];
  }
};
const Ty_option = (inner: TyType): TyType => ({ kind: "option", inner });
const Ty_result = (ok: TyType, err: TyType): TyType => ({ kind: "result", ok, err });

const typeNamesOfExpr = (e: Expr): readonly string[] => {
  switch (e.kind) {
    case "idLit":
    case "enumLit":
    case "strLit":
    case "durationLit":
    case "record":
    case "variant":
    case "representatives":
      return [e.type];
    case "split":
    case "join":
      return [e.into];
    default:
      return [];
  }
};

export const stepWithoutActors = "stepWithoutActors";

export const hasStepWithoutActors = (m: Module): boolean =>
  m.actions.some((a) => a.actor !== undefined) && m.actions.some((a) => a.actor === undefined);

const abstracted = { unused: "値を代表値に抽象するので、モデルには使わず、検査しない内容の一覧にだけ記録する" } as const;

export const typeFields = {
  id: {},
  enum: { members: "used", failureReason: checkerOnly },
  record: { fields: "used" },
  sum: { variants: "used", failures: checkerOnly, failureReason: checkerOnly },
  string: {
    ...constrained,
    secret: { unused: "代表値に抽象するので、秘密かどうかを区別しない" },
    charset: abstracted,
    minLength: abstracted,
    maxLength: abstracted,
    notBlank: abstracted,
    format: abstracted,
  },
  bytes: { ...constrained, length: abstracted },
  uri: { ...constrained, schemes: abstracted },
  duration: {
    ...constrained,
    unit: "used",
    min: { unused: "整数に抽象し、値の範囲は検査しない" },
    max: { unused: "整数に抽象し、値の範囲は検査しない" },
  },
} as const satisfies TypeFieldUses;

export const emitQuint = (
  m: Module,
  header: readonly string[] = [],
  knownViolated: ReadonlySet<Ident> = knownViolatedIn(m.scopes),
): Result<QuintOutput, readonly GenerationError[]> => {
  const errors: GenerationError[] = [];
  const fail = (target: string, reason: string): void => {
    if (!errors.some((x) => x.target === target && x.reason === reason)) errors.push({ target, reason });
  };

  const typeDecls = new Map(m.types.map((t): [string, TypeDecl] => [t.name, t]));
  const typeAbs = new Map(m.typeAbstractions.map((a): [string, TypeAbstraction] => [a.concrete, a]));
  const fnAbs = new Map(m.fnAbstractions.map((a): [string, FnAbstraction] => [a.fn, a]));
  const fnDefs = new Map(m.fns.map((f): [string, FnDef] => [f.name, f]));
  const externNames = new Set(m.externs.map((x) => x.name));

  const stepExprs = (steps: readonly ActionStep[]): readonly Expr[] =>
    steps.flatMap((s): readonly Expr[] => {
      switch (s.kind) {
        case "require":
          return [s.cond];
        case "assign":
          return [s.value];
        case "match":
          return [s.scrutinee, ...s.branches.flatMap((b) => stepExprs(b.steps))];
      }
    });

  const bindExprs = (binds: readonly Binding[]): readonly Expr[] => binds.map((b) => (b.kind === "pick" ? b.from : b.value));
  const owned = (owner: string, origin: Origin, exprs: readonly Expr[]): readonly OwnedExpr[] =>
    exprs.map((expr) => ({ owner, origin, expr }));

  const rootExprs: readonly OwnedExpr[] = [
    ...m.consts.flatMap((c) => owned(`定数 ${c.name}`, "root", [c.value])),
    ...owned("初期状態", "root", [...bindExprs(m.init.binds), ...m.init.assigns.map((i) => i.value)]),
    ...m.actions.flatMap((a) => owned(`アクション ${a.name}`, "root", [...bindExprs(a.binds), ...stepExprs(a.steps)])),
    ...m.invariants.flatMap((i) => owned(`不変条件 ${i.name}`, "root", [i.formula])),
    ...m.reaches.flatMap((r) => owned(`到達確認 ${r.name}`, "root", [r.formula])),
  ];

  const emittedFns = new Set<string>();
  const exprsByOwner: OwnedExpr[] = [];
  const queue: OwnedExpr[] = [...rootExprs];
  for (const name of m.publicFns) {
    const f = fnDefs.get(name);
    if (f === undefined || emittedFns.has(name)) continue;
    emittedFns.add(name);
    const abs = fnAbs.get(name);
    queue.push({ owner: `関数 ${name}`, origin: abs === undefined ? "fnBody" : "abstractionBody", expr: abs?.body ?? f.body });
  }
  while (queue.length > 0) {
    const item = queue.shift();
    if (item === undefined) break;
    exprsByOwner.push(item);
    walkExpr(item.expr, (e) => {
      if (e.kind === "call") {
        if (externNames.has(e.fn)) {
          fail(`外部関数 ${e.fn}`, `Quint に直接写せません。呼び出し元 ${item.owner} から参照されるため、Quint 向けの抽象 (関数の抽象) の宣言が必要です`);
          return;
        }
        if (!emittedFns.has(e.fn)) {
          emittedFns.add(e.fn);
          const f = fnDefs.get(e.fn);
          if (f === undefined) return;
          const abs = fnAbs.get(e.fn);
          queue.push({ owner: `関数 ${e.fn}`, origin: abs === undefined ? "fnBody" : "abstractionBody", expr: abs?.body ?? f.body });
        }
      }
    });
  }

  for (const item of exprsByOwner) {
    walkExpr(item.expr, (e) => {
      if (e.kind === "split" || e.kind === "join" || e.kind === "listFold" || e.kind === "listFilter" || e.kind === "listLit") {
        fail(item.owner, `${unrepresentableText(e.kind)}は Quint に直接写せません。${remedyOf(item.origin)}`);
      }
    });
  }

  const usedTypeNames = new Set<string>();
  const usedTys: TyType[] = [];
  const addTy = (t: TyType): void => {
    usedTys.push(t);
    switch (t.kind) {
      case "named":
        addTypeName(t.name);
        break;
      case "set":
      case "list":
        addTy(t.elem);
        break;
      case "map":
        addTy(t.key);
        addTy(t.value);
        break;
      case "option":
        addTy(t.inner);
        break;
      case "result":
        addTy(t.ok);
        addTy(t.err);
        break;
      default:
        break;
    }
  };
  const addTypeName = (name: string): void => {
    if (usedTypeNames.has(name)) return;
    usedTypeNames.add(name);
    const d = typeDecls.get(name);
    if (d === undefined) return;
    if (d.kind === "record") d.fields.forEach((f) => addTy(f.ty));
    if (d.kind === "sum") d.variants.forEach((v) => v.payload !== undefined && addTy(v.payload));
  };

  m.vars.forEach((v) => addTy(v.ty));
  m.consts.forEach((c) => addTy(c.ty));
  for (const name of emittedFns) {
    const f = fnDefs.get(name);
    if (f === undefined) continue;
    f.params.forEach((p) => addTy(p.ty));
    addTy(f.returns);
  }
  for (const item of exprsByOwner) {
    walkExpr(item.expr, (e) => {
      typeNamesOfExpr(e).forEach(addTypeName);
      tysOfExpr(e).forEach(addTy);
    });
  }

  for (const t of usedTys) {
    if (t.kind === "list") fail("List 型", "列の型は Quint に直接写せません。この型を使う定義に Quint 向けの抽象の宣言が必要です");
  }

  const concreteKinds = new Set(["string", "uri", "bytes", "duration"]);
  for (const name of usedTypeNames) {
    const d = typeDecls.get(name);
    if (d === undefined || !concreteKinds.has(d.kind)) continue;
    const abs = typeAbs.get(name);
    const kindName = d.kind === "string" ? "文字列型" : d.kind === "uri" ? "URI 型" : d.kind === "bytes" ? "バイト列型" : "期間型";
    if (abs === undefined) fail(`型 ${name}`, `${kindName}は Quint に直接写せません。代表値または整数への抽象 (型の抽象) の宣言が必要です`);
    else if (d.kind === "duration" && abs.kind !== "integer") fail(`型 ${name}`, "期間型の抽象は整数でなければなりません");
    else if (d.kind !== "duration" && abs.kind !== "representatives") fail(`型 ${name}`, `${kindName}の抽象は代表値でなければなりません`);
  }

  for (const item of exprsByOwner) {
    walkExpr(item.expr, (e) => {
      if (e.kind === "strLit") {
        const abs = typeAbs.get(e.type);
        if (abs?.kind === "representatives" && !abs.representatives.some((r) => r.value === e.value)) {
          fail(`型 ${e.type}`, `リテラル ${JSON.stringify(e.value)} に対応する代表値が宣言されていません (${item.owner})`);
        }
      }
      if (e.kind === "representatives" && typeAbs.get(e.type)?.kind !== "representatives") {
        fail(
          `型 ${e.type}`,
          typeDecls.get(e.type)?.kind === "id"
            ? "ID 型の代表値の集合は Quint に定義がありません。ID の集合は、非決定的に選ぶ値の定数として宣言してください"
            : "代表値の集合を参照していますが、代表値への抽象が宣言されていません",
        );
      }
    });
  }

  if (errors.length > 0) return Result.err(errors);

  const needsRepresentatives = new Set<string>();
  for (const item of exprsByOwner) {
    walkExpr(item.expr, (e) => {
      if (e.kind === "representatives") needsRepresentatives.add(e.type);
    });
  }

  const emitTy = (t: TyType): string => {
    switch (t.kind) {
      case "bool":
        return "bool";
      case "int":
        return "int";
      case "named":
        return t.name;
      case "set":
        return `Set[${emitTy(t.elem)}]`;
      case "list":
        return `List[${emitTy(t.elem)}]`;
      case "map":
        return `(${emitTy(t.key)} -> ${emitTy(t.value)})`;
      case "option":
      case "result":
        return mangle(t);
    }
  };

  const pad = (n: number): string => "  ".repeat(n);
  const quote = (s: string): string => JSON.stringify(s);

  const unrepresentable = (kind: UnrepresentableKind): string => {
    fail(`式 ${kind}`, `${unrepresentableText(kind)}は Quint に直接写せません`);
    return "";
  };

  const atomic = (e: Expr, level: number): string => {
    switch (e.kind) {
      case "match":
      case "let":
      case "if":
        return `(${emitExpr(e, level)})`;
      case "durationSeconds":
        return atomic(e.value, level);
      case "constraint":
        return atomic(e.body, level);
      default:
        return emitExpr(e, level);
    }
  };

  const lambda = (param: string, body: Expr, level: number): string => `${param} => ${emitExpr(body, level)}`;

  const emitExpr = (e: Expr, level: number): string => {
    switch (e.kind) {
      case "bool":
        return e.value ? "true" : "false";
      case "int":
        return e.value < 0 ? `(${e.value})` : String(e.value);
      case "idLit":
        return quote(e.value);
      case "enumLit":
        return `${e.type}_${e.member}`;
      case "strLit": {
        const abs = typeAbs.get(e.type);
        const rep = abs?.kind === "representatives" ? abs.representatives.find((r) => r.value === e.value) : undefined;
        return quote(rep?.label ?? e.value);
      }
      case "durationLit":
        return e.seconds < 0 ? `(${e.seconds})` : String(e.seconds);
      case "durationSeconds":
        return emitExpr(e.value, level);
      case "constraint":
        return emitExpr(e.body, level);
      case "ref":
        return e.name;
      case "field":
        return `${atomic(e.target, level)}.${e.name}`;
      case "record":
        return `{ ${e.fields.map((f) => `${f.name}: ${emitExpr(f.value, level)}`).join(", ")} }`;
      case "with":
        return e.updates.reduce((acc, u) => `${acc}.with(${quote(u.name)}, ${emitExpr(u.value, level)})`, atomic(e.target, level));
      case "variant": {
        const name = `${e.type}_${e.name}`;
        return e.payload === undefined ? name : `${name}(${emitExpr(e.payload, level)})`;
      }
      case "some":
        return `${mangle(Ty_option(e.inner))}_Some(${emitExpr(e.value, level)})`;
      case "none":
        return `${mangle(Ty_option(e.inner))}_None`;
      case "ok":
        return `${mangle(Ty_result(e.okTy, e.errTy))}_Ok(${emitExpr(e.value, level)})`;
      case "err":
        return `${mangle(Ty_result(e.okTy, e.errTy))}_Err(${emitExpr(e.value, level)})`;
      case "not":
        return `not(${emitExpr(e.operand, level)})`;
      case "binary":
        return `(${atomic(e.left, level)} ${binaryOps[e.op]} ${atomic(e.right, level)})`;
      case "if":
        return `if (${emitExpr(e.cond, level)}) ${emitExpr(e.whenTrue, level)} else ${emitExpr(e.whenFalse, level)}`;
      case "match": {
        const arms = e.branches.map((b) => {
          const head = `${pad(level + 1)}| ${armName(e.scrutineeTy, b.variant)}`;
          const binder = b.binder === undefined ? (hasPayload(e.scrutineeTy, b.variant) ? "(_)" : "") : `(${b.binder})`;
          return `${head}${binder} => ${emitExpr(b.body, level + 2)}`;
        });
        return `match ${atomic(e.scrutinee, level)} {\n${arms.join("\n")}\n${pad(level)}}`;
      }
      case "let":
        return `{\n${pad(level + 1)}val ${e.name} = ${emitExpr(e.value, level + 1)}\n${pad(level + 1)}${emitExpr(e.body, level + 1)}\n${pad(level)}}`;
      case "call":
        // Quint では、引数の無い定義は値である
        if (e.args.length === 0) return e.fn;
        return `${e.fn}(${e.args.map((a) => emitExpr(a, level)).join(", ")})`;
      case "setLit":
        return `Set(${e.items.map((i) => emitExpr(i, level)).join(", ")})`;
      case "contains":
        return `${atomic(e.set, level)}.contains(${emitExpr(e.item, level)})`;
      case "union":
        return `${atomic(e.left, level)}.union(${emitExpr(e.right, level)})`;
      case "exclude":
        return `${atomic(e.left, level)}.exclude(${emitExpr(e.right, level)})`;
      case "size":
        return `${atomic(e.set, level)}.size()`;
      case "quantify": {
        const method = e.op === "mapSet" ? "map" : e.op;
        return `${atomic(e.set, level)}.${method}(${lambda(e.param, e.body, level)})`;
      }
      case "fold":
        return `${atomic(e.set, level)}.fold(${emitExpr(e.init, level)}, (${e.acc}, ${e.param}) => ${emitExpr(e.body, level)})`;
      case "mapLit":
        return `Map(${e.entries.map((en) => `(${emitExpr(en.key, level)}, ${emitExpr(en.value, level)})`).join(", ")})`;
      case "mapBy":
        return `${atomic(e.set, level)}.mapBy(${lambda(e.param, e.body, level)})`;
      case "mapGet":
        return `${atomic(e.map, level)}.get(${emitExpr(e.key, level)})`;
      case "mapPut":
        return `${atomic(e.map, level)}.put(${emitExpr(e.key, level)}, ${emitExpr(e.value, level)})`;
      case "mapKeys":
        return `${atomic(e.map, level)}.keys()`;
      case "representatives":
        return `reps_${e.type}`;
      case "split":
      case "join":
      case "listFold":
      case "listFilter":
      case "listLit":
        return unrepresentable(e.kind);
    }
  };

  const armName = (scrut: TyType, variant: string): string => {
    switch (scrut.kind) {
      case "option":
      case "result":
        return `${mangle(scrut)}_${variant}`;
      case "named":
        return `${scrut.name}_${variant}`;
      default:
        return variant;
    }
  };

  const hasPayload = (scrut: TyType, variant: string): boolean => {
    switch (scrut.kind) {
      case "option":
        return variant === "Some";
      case "result":
        return true;
      case "named": {
        const d = typeDecls.get(scrut.name);
        return d?.kind === "sum" && d.variants.some((v) => v.name === variant && v.payload !== undefined);
      }
      default:
        return false;
    }
  };

  const out: string[] = [];
  const line = (level: number, text: string): void => {
    out.push(`${pad(level)}${text}`);
  };

  line(0, `module ${m.name} {`);
  for (const h of header) line(1, `// ${h}`);

  const emittedTypeNames = [...usedTypeNames].filter((n) => typeDecls.has(n));
  const decls = m.types.filter((t) => emittedTypeNames.includes(t.name));
  const aliasDecl = (d: TypeDecl): string => {
    switch (d.kind) {
      case "id":
      case "string":
      case "uri":
      case "bytes":
        return `type ${d.name} = str`;
      case "duration":
        return `type ${d.name} = int`;
      case "enum":
        return `type ${d.name} = ${d.members.map((x) => `| ${d.name}_${x}`).join(" ")}`;
      case "record":
        return `type ${d.name} = { ${d.fields.map((f) => `${f.name}: ${emitTy(f.ty)}`).join(", ")} }`;
      case "sum":
        return `type ${d.name} = ${d.variants
          .map((v) => `| ${d.name}_${v.name}${v.payload === undefined ? "" : `(${emitTy(v.payload)})`}`)
          .join(" ")}`;
    }
  };
  for (const d of decls) line(1, aliasDecl(d));

  const builtins = new Map<string, string>();
  for (const t of usedTys) {
    if (t.kind === "option") {
      builtins.set(mangle(t), `type ${mangle(t)} = | ${mangle(t)}_Some(${emitTy(t.inner)}) | ${mangle(t)}_None`);
    } else if (t.kind === "result") {
      builtins.set(mangle(t), `type ${mangle(t)} = | ${mangle(t)}_Ok(${emitTy(t.ok)}) | ${mangle(t)}_Err(${emitTy(t.err)})`);
    }
  }
  for (const k of [...builtins.keys()].sort()) line(1, builtins.get(k) ?? "");

  for (const name of [...needsRepresentatives].sort()) {
    const abs = typeAbs.get(name);
    if (abs?.kind === "representatives") {
      line(1, `pure val reps_${name}: Set[${name}] = Set(${abs.representatives.map((r) => quote(r.label)).join(", ")})`);
    }
  }

  for (const c of m.consts) {
    line(1, `pure val ${c.name}: ${emitTy(c.ty)} = ${emitExpr(c.value, 1)}`);
  }

  for (const f of m.fns) {
    if (!emittedFns.has(f.name)) continue;
    const abs = fnAbs.get(f.name);
    line(1, "");
    line(1, `// ${f.summary}`);
    if (abs !== undefined) line(1, "// Quint 向けの抽象で置換 (具体定義は DSL に保持)");
    for (const meta of constraintsIn(f.body)) for (const text of constraintLines(m, meta)) line(1, `// ${text}`);
    const params = f.params.map((p) => `${p.name}: ${emitTy(p.ty)}`).join(", ");
    const head = f.params.length === 0 ? `pure val ${f.name}` : `pure def ${f.name}(${params})`;
    line(1, `${head}: ${emitTy(f.returns)} = ${emitExpr(abs?.body ?? f.body, 1)}`);
  }

  line(1, "");
  for (const v of m.vars) line(1, `var ${v.name}: ${emitTy(v.ty)}`);

  const varNames = m.vars.map((v) => v.name as string);

  const emitBlock = (steps: readonly ActionStep[], assignedBefore: ReadonlySet<string>, level: number): string => {
    const assigned = new Set(assignedBefore);
    const lines: string[] = [];
    let endsWithMatch = false;
    for (const s of steps) {
      switch (s.kind) {
        case "require":
          lines.push(`${pad(level + 1)}${emitExpr(s.cond, level + 1)},`);
          break;
        case "assign":
          assigned.add(s.variable);
          lines.push(`${pad(level + 1)}${s.variable}' = ${emitExpr(s.value, level + 1)},`);
          break;
        case "match": {
          endsWithMatch = true;
          const arms = s.branches.map((b) => {
            const binder = b.binder === undefined ? (hasPayload(s.scrutineeTy, b.variant) ? "(_)" : "") : `(${b.binder})`;
            return `${pad(level + 2)}| ${armName(s.scrutineeTy, b.variant)}${binder} => ${emitBlock(b.steps, assigned, level + 2)}`;
          });
          lines.push(`${pad(level + 1)}match ${atomic(s.scrutinee, level + 1)} {\n${arms.join("\n")}\n${pad(level + 1)}},`);
          break;
        }
      }
    }
    if (!endsWithMatch) {
      for (const v of varNames) if (!assigned.has(v)) lines.push(`${pad(level + 1)}${v}' = ${v},`);
    }
    return `all {\n${lines.join("\n")}\n${pad(level)}}`;
  };

  line(1, "");
  line(1, "action init = {");
  for (const b of m.init.binds) {
    if (b.kind === "pick") line(2, `nondet ${b.name} = ${atomic(b.from, 2)}.oneOf()`);
    else line(2, `val ${b.name} = ${emitExpr(b.value, 2)}`);
  }
  line(2, "all {");
  for (const i of m.init.assigns) line(3, `${i.variable}' = ${emitExpr(i.value, 3)},`);
  line(2, "}");
  line(1, "}");

  for (const a of m.actions) {
    line(1, "");
    line(1, `// ${a.summary}`);
    const head = `action ${a.name} = {`;
    line(1, head);
    for (const b of a.binds) {
      if (b.kind === "pick") line(2, `nondet ${b.name} = ${atomic(b.from, 2)}.oneOf()`);
      else line(2, `val ${b.name} = ${emitExpr(b.value, 2)}`);
    }
    line(2, emitBlock(a.steps, new Set(), 2).replace(/^/u, ""));
    line(1, "}");
  }

  line(1, "");
  const stepOf = (name: string, actions: Module["actions"]): void => {
    line(1, `action ${name} = any {`);
    for (const a of actions) line(2, `${a.name},`);
    line(1, "}");
  };
  stepOf("step", m.actions);
  if (hasStepWithoutActors(m)) {
    line(1, "");
    stepOf(stepWithoutActors, m.actions.filter((a) => a.actor === undefined));
  }

  for (const i of m.invariants) {
    line(1, "");
    for (const text of constraintLines(m, i.constraint)) line(1, `// ${text}`);
    line(1, `val ${i.name} = ${emitExpr(i.formula, 1)}`);
  }
  if (m.invariants.length > 0) {
    const holding = m.invariants.filter((i) => !knownViolated.has(i.name));
    line(1, "");
    if (holding.length === 0) line(1, "val allInvariants = true");
    else {
      line(1, "val allInvariants = and {");
      for (const i of holding) line(2, `${i.name},`);
      line(1, "}");
    }
  }
  for (const r of m.reaches) {
    line(1, "");
    line(1, `// ${r.summary}`);
    line(1, `val ${r.name} = ${emitExpr(r.formula, 1)}`);
  }
  line(0, "}");

  if (errors.length > 0) return Result.err(errors);

  const unchecked = describeUnchecked(m, emittedFns, usedTypeNames, fnDefs, typeDecls);
  return Result.ok({ source: `${out.join("\n")}\n`, unchecked, uncheckedReport: renderUnchecked(m, unchecked) });
};

const describeOrigins = (d: TypeDecl): string => {
  const meta = d.kind === "string" || d.kind === "uri" || d.kind === "bytes" || d.kind === "duration" ? d.constraint : undefined;
  return meta === undefined ? "" : `、制約 ${meta.id} の根拠 ${meta.basis.map((b) => b.id).join("、")}`;
};

const charsetDescriptions: Readonly<Record<Charset, string>> = {
  ascii: "ascii",
  base64url: "base64url",
  unreserved: "unreserved",
  text: "text (制御文字、改行、行と段落の区切り、双方向の埋め込みと分離の制御、非文字を除く Unicode の文字)",
  multilineText: "multilineText (text の文字と改行 LF)",
};

const formatDescriptions: Readonly<Record<Format, string>> = {
  birthdate: "birthdate (実在する YYYY-MM-DD、年を省略した 0000-MM-DD、年だけの YYYY)",
  e164: "e164 (+ の後に、1から9で始まる2桁から15桁の数字)",
};

const describeConstraint = (d: TypeDecl): string => {
  switch (d.kind) {
    case "string":
      return `文字列型 (文字集合 ${charsetDescriptions[d.charset]}${d.minLength === undefined ? "" : `、長さ ${d.minLength} 以上`}${d.maxLength === undefined ? "" : `、長さ ${d.maxLength} 以下`}${d.notBlank === true ? "、空と、空白や表示されない文字だけの値は不可" : ""}${d.format === undefined ? "" : `、書式 ${formatDescriptions[d.format]}`}${describeOrigins(d)})`;
    case "uri":
      return `URI 型 (${d.schemes === undefined ? "スキームの制限なし" : `スキーム ${d.schemes.join("、")}`}${describeOrigins(d)})`;
    case "bytes":
      return `バイト列型${d.length === undefined ? "" : ` (${d.length} バイト)`}${describeOrigins(d)}`;
    case "duration":
      return `期間型 (単位 ${d.unit}${describeOrigins(d)})`;
    default:
      return d.kind;
  }
};

const calleesOf = (e: Expr, acc: Set<string>): void => {
  walkExpr(e, (x) => {
    if (x.kind === "call") acc.add(x.fn);
  });
};

const describeUnchecked = (
  m: Module,
  emittedFns: ReadonlySet<string>,
  usedTypeNames: ReadonlySet<string>,
  fnDefs: ReadonlyMap<string, FnDef>,
  typeDecls: ReadonlyMap<string, TypeDecl>,
): readonly UncheckedItem[] => {
  const items: UncheckedItem[] = [];
  for (const a of m.typeAbstractions) {
    const d = typeDecls.get(a.concrete);
    if (d === undefined) continue;
    const used = usedTypeNames.has(a.concrete) ? "" : "(生成対象から参照されない)";
    if (a.kind === "representatives") {
      items.push({
        category: "型の抽象",
        target: a.concrete,
        text: `${describeConstraint(d)}を代表値 ${a.representatives.length} 個 (${a.representatives.map((r) => r.label).join("、")}) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。${a.excluded.join(" ")}${used}`,
      });
    } else {
      items.push({
        category: "型の抽象",
        target: a.concrete,
        text: `${describeConstraint(d)}を整数に抽象。単位の換算と値の範囲の検査は範囲外。${a.excluded.join(" ")}${used}`,
      });
    }
  }
  for (const a of m.fnAbstractions) {
    const f = fnDefs.get(a.fn);
    if (f === undefined) continue;
    const reach = new Set<string>();
    const queue = [f.body];
    const seen = new Set<string>();
    while (queue.length > 0) {
      const e = queue.shift();
      if (e === undefined) break;
      calleesOf(e, reach);
      for (const name of reach) {
        if (seen.has(name)) continue;
        seen.add(name);
        const callee = fnDefs.get(name);
        if (callee !== undefined) queue.push(callee.body);
      }
    }
    const externs = m.externs.filter((x) => seen.has(x.name)).map((x) => x.name);
    const helpers = [...seen].filter((n) => fnDefs.has(n));
    const parts = [
      externs.length > 0 ? `外部関数 ${externs.join("、")} の計算` : "",
      helpers.length > 0 ? `具体定義が呼ぶ関数 ${helpers.join("、")}` : "",
    ].filter((x) => x !== "");
    const concreteOnly = emittedFns.has(a.fn) ? "" : "(生成対象から参照されない)";
    items.push({
      category: "関数の抽象",
      target: a.fn,
      text: `具体定義 (${f.summary}) を、代表値の間の対応を表す抽象本体に置換。${parts.length > 0 ? `${parts.join("と")}は検査していない。` : ""}${a.excluded.join(" ")}${concreteOnly}`,
    });
  }
  return items;
};

const describeValue = (e: Expr, typeAbs: ReadonlyMap<string, TypeAbstraction>): string => {
  switch (e.kind) {
    case "idLit":
      return e.value;
    case "int":
      return String(e.value);
    case "durationLit":
      return `${e.seconds} 秒`;
    case "strLit": {
      const abs = typeAbs.get(e.type);
      const rep = abs?.kind === "representatives" ? abs.representatives.find((r) => r.value === e.value) : undefined;
      return rep === undefined ? JSON.stringify(e.value) : `${rep.label}`;
    }
    case "some":
      return describeValue(e.value, typeAbs);
    case "none":
      return "なし";
    default:
      return "(式)";
  }
};

const describeChoice = (e: Expr, typeAbs: ReadonlyMap<string, TypeAbstraction>): string =>
  e.kind === "setLit" ? e.items.map((i) => describeValue(i, typeAbs)).join("、") : describeValue(e, typeAbs);

const renderScopes = (m: Module): readonly string[] => {
  if (m.scopes.length === 0) return [];
  const typeAbs = new Map(m.typeAbstractions.map((a): [string, TypeAbstraction] => [a.concrete, a]));
  const lines: string[] = ["## 検査範囲 (scope)", ""];
  lines.push("各 scope は、純粋関数と不変条件の定義を共有する。scope ごとに変えるのは、非決定的に選ぶ値の集合、有効にするアクション、対象の不変条件、到達確認である。", "");
  for (const sc of m.scopes) {
    lines.push(`### ${sc.name}`, "", sc.summary, "");
    for (const v of sc.values) lines.push(`- ${v.name}: ${describeChoice(v.value, typeAbs)}`);
    lines.push(`- 有効なアクション: ${sc.actions.join("、")}`);
    lines.push(`- 対象の不変条件: ${sc.invariants.join("、")}`);
    for (const k of sc.knownViolations ?? []) lines.push(`- 違反を期待する不変条件: ${k.invariant}。理由: ${k.reason}`);
    lines.push(`- 到達確認: ${sc.reaches.join("、")}`);
    lines.push(`- 変異: ${sc.mutants.length === 0 ? "なし" : sc.mutants.join("、")}`, "");
  }
  lines.push("## scope の値の絞り込みで検査から外れるもの (判定に影響する)", "");
  lines.push("- 値の組み合わせ: 各 scope は、その scope が選ぶ値の直積だけを探索する。異なる scope の値をまたぐ組み合わせは、どの scope でも探索していない。");
  lines.push("- 個数: アカウント、ブラウザ、クライアント、リクエスト、コード、トークンの個数は、どの scope でも有限である。個数を増やした場合の振る舞いは検査していない。");
  for (const c of m.consts.filter((x) => x.role === "choice" && x.value.kind === "setLit")) {
    if (c.value.kind !== "setLit") continue;
    const used = new Set(
      m.scopes.flatMap((sc) => {
        const v = sc.values.find((x) => x.name === c.name)?.value;
        return v?.kind === "setLit" ? v.items.map((i) => JSON.stringify(i)) : [];
      }),
    );
    const unused = c.value.items.filter((i) => !used.has(JSON.stringify(i)));
    if (unused.length > 0) lines.push(`- ${c.name}: どの scope にも含まれない値 ${unused.map((i) => describeValue(i, typeAbs)).join("、")}`);
  }
  const unusedActions = m.actions.filter((a) => !m.scopes.some((sc) => sc.actions.includes(a.name)));
  if (unusedActions.length > 0) lines.push(`- どの scope でも有効にしないアクション: ${unusedActions.map((a) => a.name).join("、")}`);
  const unusedInvariants = m.invariants.filter((i) => !m.scopes.some((sc) => sc.invariants.includes(i.name)));
  if (unusedInvariants.length > 0) lines.push(`- どの scope の対象にもならない不変条件: ${unusedInvariants.map((i) => i.name).join("、")}`);
  for (const sc of m.scopes) for (const text of sc.excluded) lines.push(`- ${sc.name}: ${text}`);
  lines.push("");
  return lines;
};

const renderModelOnly = (m: Module): readonly string[] => {
  const items = (m.operations ?? []).flatMap((o) => (o.modelOnly === undefined ? [] : [`- ${o.name}: ${o.modelOnly}`]));
  return items.length === 0 ? [] : ["## 実装へ生成しない操作", "", ...items, ""];
};

const renderUnchecked = (m: Module, items: readonly UncheckedItem[]): string => {
  const lines: string[] = [`# ${m.name}: モデル検査から外れた内容`, ""];
  lines.push("Quint の検査は、次の抽象を前提にしている。抽象で置き換えた具体定義の内容は、モデル検査では確認していない。", "");
  lines.push("## 確認した範囲", "");
  for (const c of m.consts) {
    if (c.value.kind === "setLit") lines.push(`- ${c.name}: ${c.value.items.length} 個の値の集合から選ぶ`);
  }
  for (const b of m.init.binds) {
    if (b.kind === "pick" && b.from.kind === "setLit") lines.push(`- 初期状態の ${b.name}: ${b.from.items.length} 通りから選ぶ`);
  }
  lines.push("- 時刻: 0 から maxTime までの整数。期間は秒を論理時刻の目盛りとして扱う", "");
  for (const cat of ["型の抽象", "関数の抽象"] as const) {
    lines.push(`## ${cat}`, "");
    const group = items.filter((i) => i.category === cat);
    if (group.length === 0) lines.push("なし", "");
    for (const i of group) lines.push(`- ${i.target}: ${i.text}`);
    lines.push("");
  }
  lines.push(...renderScopes(m));
  lines.push(...renderModelOnly(m));
  return `${lines.join("\n").trimEnd()}\n`;
};
