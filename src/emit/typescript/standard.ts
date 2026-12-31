import { Typer } from "../../cone/typer.ts";
import type { ExternDecl, Ty } from "../../ir/ir.ts";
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

  const source = `// ${l.module.name}: DSL から生成した外部関数の標準の実装。手で編集しない。DSL を変更し、pnpm gen で再生成する。
import * as $ from "./runtime.ts";
import * as s from "./${l.module.name}.ts";
import * as std from "./std.ts";

/** 外部関数の標準の実装 */
export const standardExterns: s.Externs = {
${externs.map(externOf).join("\n")}
};
`;
  return errors.length > 0 ? Result.err(errors) : Result.ok(source);
};
