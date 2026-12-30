import { Typer } from "../../cone/typer.ts";
import type { ExternDecl, Ty } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import { Result } from "../../result.ts";
import type { Lowered } from "../implementation/lower.ts";
import { tsType } from "./emit.ts";
import type { TypeScriptError } from "./emit.ts";

// 標準の部品がある外部関数。キーは DSL の extern の runtime
const parts: Readonly<Record<string, string>> = {
  "std.ascii": "asciiBytes",
  "std.sha256": "sha256",
  "std.base64url": "base64url",
  "std.digest": "digestOf",
  "std.uri.parse": "parseUri",
};

const capitalized = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

export const emitStandard = (l: Lowered, externs: readonly ExternDecl[]): Result<string, readonly TypeScriptError[]> => {
  const errors: TypeScriptError[] = [];
  const typer = Typer.of(l.module);
  const fail = (target: string, reason: string): string => {
    errors.push({ target, reason });
    return "undefined";
  };

  const qualified = (t: Ty): string => tsType(t).replace(/(?<![$.\w])[A-Z]\w*/gu, (name) => (l.module.types.some((x) => x.name === name) ? `s.${name}` : name));

  // 部品が返す素の値を、制約を確かめながらモデルの型にする
  const convert = (t: Ty, value: string, target: string): string => {
    if (t.kind === "bool" || t.kind === "int") return value;
    if (t.kind === "option") {
      const inner = qualified(t.inner);
      return `${value}.kind === "Some" ? $.some<${inner}>(${convert(t.inner, `${value}.value`, target)}) : $.none<${inner}>()`;
    }
    const d = t.kind === "named" ? typer.decls.get(t.name) : undefined;
    switch (d?.kind) {
      case "id":
      case "string":
      case "uri":
      case "bytes":
      case "duration":
        return `s.${d.name}.from(${value})`;
      case "enum":
        return `s.${d.name}[${value}]`;
      case "record":
        return `s.${d.name}.of({\n${d.fields.map((f) => `      ${f.name}: ${convert(f.ty, `${value}.${f.name}`, target)},`).join("\n")}\n    })`;
      default:
        return fail(target, "標準の部品の結果を、宣言した型に変換できません");
    }
  };

  const isSecret = (t: Ty): boolean => {
    const d = t.kind === "named" ? typer.decls.get(t.name) : undefined;
    return d?.kind === "string" && d.secret === true;
  };

  const externOf = (x: ExternDecl): string => {
    const target = `外部関数 ${x.name}`;
    const part = parts[x.runtime];
    if (part === undefined) return fail(target, `標準の部品 ${x.runtime} がありません`);
    const names = x.params.map((p) => p.name).join(", ");
    // 秘密の値は、部品に渡すときだけ取り出す
    const args = x.params.map((p) => (isSecret(p.ty) ? `${p.name}.reveal()` : p.name)).join(", ");
    if (x.failure === undefined) return `  ${x.name}: (${names}) => ${convert(x.returns, `std.${part}(${args})`, target)},`;
    const types = `${qualified(x.returns)}, ${qualified(x.failure)}`;
    return [
      `  ${x.name}: (${names}) => {`,
      `    const r = std.${part}(${args});`,
      `    if (r.kind === "Err") return $.err<${types}>(${convert(x.failure, "r.value", target)});`,
      `    return $.ok<${types}>(${convert(x.returns, "r.value", target)});`,
      "  },",
    ].join("\n");
  };

  const state = l.stateType;
  const stateDecl = typer.decls.get(state);
  const fields = stateDecl?.kind === "record" ? stateDecl.fields : [];
  for (const v of l.environmentVars) {
    if (fields.find((f) => f.name === v)?.ty.kind !== "int") fail(`状態変数 ${v}`, "標準の時計から与えられるのは、整数の状態変数だけです");
  }
  if (l.environmentVars.length > 1) fail("環境のアクション", "標準の時計から与えられる状態変数は1つだけです");
  const given = fields.filter((f) => !["set", "map"].includes(f.ty.kind) && !l.environmentVars.includes(f.name));
  const initial = (name: Ident, t: Ty): string => {
    if (t.kind === "set") return `    ${name}: $.ValueSet.of<${qualified(t.elem)}>(),`;
    if (t.kind === "map") return `    ${name}: $.ValueMap.of<${qualified(t.key)}, ${qualified(t.value)}>(),`;
    return l.environmentVars.includes(name) ? `    ${name}: $.int(0),` : `    ${name}: given.${name},`;
  };

  const operation = (name: Ident): string => {
    const fn = l.module.fns.find((f) => f.name === name);
    const made = l.generatedInputs.get(name) ?? [];
    const prefix = capitalized(name);
    const input = `s.${prefix}Input`;
    const own = made.length === 0 ? `$.Fields<${input}>` : `Omit<$.Fields<${input}>, ${made.map((p) => JSON.stringify(p.name)).join(" | ")}>`;
    const ids = made.map((p) => `${p.name}: s.${tsType(p.ty)}.from(plugins.newId())`);
    return [
      `    /** ${fn?.summary ?? ""} */`,
      `    ${name}: (input: ${own}): Promise<Executed<${input}, s.${prefix}Outcome>> => {`,
      `      const params = ${input}.of({ ${["...input", ...ids].join(", ")} });`,
      `      return execute(params, (state) => core.${name}(state, params));`,
      "    },",
    ].join("\n");
  };
  const saves = l.operations.some((name) => l.module.types.some((t) => t.name === `${capitalized(name)}Failure`));

  const source = `// ${l.module.name}: DSL から生成した標準プラグインと実行層。手で編集しない。DSL を変更し、pnpm gen で再生成する。
import * as $ from "./runtime.ts";
import * as s from "./${l.module.name}.ts";
import * as std from "./std.ts";

/** 外部関数の標準の実装 */
export const standardExterns: s.Externs = {
${externs.map(externOf).join("\n")}
};

/** 状態の保存先。update は、読み出しから保存までを、ほかの update と重ならないように行う */
export type Store = {
  readonly update: <T>(run: (state: s.${state}) => { readonly next: s.${state} | undefined; readonly value: T }) => Promise<T>;
};

/** 何も登録していない状態 */
export const emptyState = (given: Pick<s.${state}, ${given.map((f) => JSON.stringify(f.name)).join(" | ") || "never"}>): s.${state} =>
  s.${state}.of({
${fields.map((f) => initial(f.name, f.ty)).join("\n")}
  });

/** メモリ上の保存先。プロセスが終われば消える。期限の切れた値も消さない */
export const memoryStore = (initial: s.${state}): Store & { readonly current: () => s.${state} } => {
  let state = initial;
  return {
    current: () => state,
    update: async (run) => {
      const { next, value } = run(state);
      if (next !== undefined) state = next;
      return value;
    },
  };
};

export type Plugins = {
  readonly externs: s.Externs;
  readonly clock: () => $.Int;
  /** 推測できない、重複しない識別子を作る */
  readonly newId: () => string;
  readonly store: Store;
};

export const standardPlugins = (store: Store): Plugins => ({
  externs: standardExterns,
  clock: std.systemClock,
  newId: std.randomId,
  store,
});

/** 実行した操作。params は、作った識別子を含む入力 */
export type Executed<P, O> = { readonly params: P; readonly outcome: O };

type Outcome =
  | { readonly kind: "Applied"; readonly value: s.${state} }${saves ? `\n  | { readonly kind: "AppliedWithError"; readonly value: { readonly state: s.${state} } }` : ""}
  | { readonly kind: "Refused" }
  | { readonly kind: "NotApplicable" };

const nextOf = (outcome: Outcome): s.${state} | undefined => {
  switch (outcome.kind) {
    case "Applied":
      return outcome.value;${saves ? `
    case "AppliedWithError":
      return outcome.value.state;` : ""}
    case "Refused":
    case "NotApplicable":
      return undefined;
  }
};

/** 状態の読み出し、時刻、識別子の作成、保存を、規則につなぐ */
export const createProvider = (plugins: Plugins, config: s.Config) => {
  const core = s.create(plugins.externs, config);
  const execute = <P, O extends Outcome>(params: P, run: (state: s.${state}) => O): Promise<Executed<P, O>> =>
    plugins.store.update((state) => {
      const outcome = run(${l.environmentVars.length === 0 ? "state" : `s.${state}.of({ ...state, ${l.environmentVars.map((v) => `${v}: plugins.clock()`).join(", ")} })`});
      return { next: nextOf(outcome), value: { params, outcome } };
    });
  return {
${l.operations.map(operation).join("\n")}
  };
};
`;
  return errors.length > 0 ? Result.err(errors) : Result.ok(source);
};
