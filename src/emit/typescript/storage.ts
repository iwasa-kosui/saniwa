import { Typer } from "../../cone/typer.ts";
import type { Ty, TypeDecl } from "../../ir/ir.ts";
import type { TypeName } from "../../ir/name.ts";
import { Result } from "../../result.ts";
import type { Lowered } from "../implementation/lower.ts";
import { unsavedVars } from "../implementation/unsaved.ts";
import type { TypeScriptError } from "./emit.ts";

/** 状態を要素ごとに保存するための、値の変換と表の定義を作る */
export const emitStorage = (l: Lowered): Result<string, readonly TypeScriptError[]> => {
  const errors: TypeScriptError[] = [...unsavedVars(l)];
  const typer = Typer.of(l.module);
  const emitted = new Map<TypeName, string>();
  const order: string[] = [];
  const nameOf = (t: TypeName): string => `${t.charAt(0).toLowerCase()}${t.slice(1)}Codec`;
  const fail = (target: string, reason: string): string => {
    errors.push({ target, reason });
    return "undefined";
  };

  const codec = (t: Ty): string => {
    switch (t.kind) {
      case "int":
        return "e.int";
      case "bool":
        return "e.bool";
      case "option":
        return `e.option(${codec(t.inner)})`;
      case "set":
        return `e.set(${codec(t.elem)})`;
      case "map":
        return `e.map(${codec(t.key)}, ${codec(t.value)})`;
      case "named":
        return named(t.name);
      default:
        return fail(`型 ${t.kind}`, "状態に保存する値に変換できません");
    }
  };

  const bodyOf = (d: TypeDecl): string => {
    switch (d.kind) {
      case "string":
        if (d.secret === true) return fail(`型 ${d.name}`, "秘密の値は、平文で保存できないため、状態に置けません");
        return `e.scalar<s.${d.name}>(s.${d.name})`;
      case "id":
      case "uri":
      case "duration":
        return `e.scalar<s.${d.name}>(s.${d.name})`;
      case "enum":
        return `e.oneOf<s.${d.name}>(s.${d.name})`;
      case "record":
        return `e.record<s.${d.name}>(s.${d.name}, {\n${d.fields.map((f) => `  ${f.name}: ${codec(f.ty)},`).join("\n")}\n})`;
      case "sum":
        return `e.sum<s.${d.name}>({\n${d.variants.map((v) => `  ${v.name}: ${v.payload === undefined ? "undefined" : codec(v.payload)},`).join("\n")}\n})`;
      default:
        return fail(`型 ${d.name}`, "状態に保存する値に変換できません");
    }
  };

  const named = (t: TypeName): string => {
    const done = emitted.get(t);
    if (done !== undefined) return done;
    const d = typer.decls.get(t);
    if (d === undefined) return fail(`型 ${t}`, "宣言がありません");
    const name = nameOf(t);
    emitted.set(t, name);
    const body = bodyOf(d);
    order.push(`const ${name} = ${body};`);
    return name;
  };

  const state = typer.decls.get(l.stateType);
  const fields = state?.kind === "record" ? state.fields : [];
  const tables = fields.flatMap((f): readonly string[] => {
    if (f.ty.kind === "set") return [`  ${f.name}: { kind: "set", item: ${codec(f.ty.elem)} },`];
    if (f.ty.kind === "map") return [`  ${f.name}: { kind: "map", key: ${codec(f.ty.key)}, value: ${codec(f.ty.value)} },`];
    return [];
  });
  const collections = fields.filter((f) => f.ty.kind === "set" || f.ty.kind === "map").map((f) => JSON.stringify(f.name));
  const given = fields.filter((f) => f.ty.kind !== "set" && f.ty.kind !== "map" && !l.environmentVars.includes(f.name)).map((f) => JSON.stringify(f.name));

  const source = `// ${l.module.name}: DSL から生成した、状態を要素ごとに保存するための定義。手で編集しない。DSL を変更し、pnpm gen で再生成する。
import * as e from "./entries.ts";
import * as s from "./${l.module.name}.ts";
import { emptyState } from "./standard.ts";
import type { Store } from "./standard.ts";

${order.join("\n\n")}

/** 状態変数ごとの表。集合は要素をキーとし、Map はキーごとに値を持つ */
export const tables = {
${tables.join("\n")}
} as const satisfies Readonly<Record<string, e.Table>>;

/** 必要な要素だけを読み、変わった要素だけを書く保存先 */
export const entryStore = (db: e.EntryDb, given: Pick<s.${l.stateType}, ${given.join(" | ") || "never"}>): Store =>
  e.entryStore<s.${l.stateType}>(tables, db, (collections) =>
    s.${l.stateType}.of({ ...emptyState(given), ...(collections as Pick<s.${l.stateType}, ${collections.join(" | ")}>) }));

/** 運用者が用意する値 (利用者のアカウントなど) を加える。既にある要素は書き換える */
export const seed = (store: Store, change: (state: s.${l.stateType}) => s.${l.stateType}): Promise<void> =>
  store.update((state) => ({ next: change(state), value: undefined }));
`;
  return errors.length > 0 ? Result.err(errors) : Result.ok(source);
};
