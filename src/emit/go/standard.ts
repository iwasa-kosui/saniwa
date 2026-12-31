import { Typer } from "../../cone/typer.ts";
import { Ty } from "../../ir/ir.ts";
import type { ExternDecl } from "../../ir/ir.ts";
import { Result } from "../../result.ts";
import { Doc } from "../doc.ts";
import type { Lowered } from "../implementation/lower.ts";
import { Layout } from "./layout.ts";
import { comment, exported, goModule, goType, localIn } from "./names.ts";

type StandardError = { readonly target: string; readonly reason: string };

// std.go の部品が受け取る値と返す値の形。宣言した型と合わなければ、コンパイルできない Go を出す前に失敗させる
type Shape =
  | "text"
  | "bytes"
  | "bool"
  | { readonly optional: Shape }
  | { readonly fields: Readonly<Record<string, Shape>> }
  | { readonly names: readonly string[] };
type Part = { readonly func: string; readonly input: "text" | "bytes"; readonly output: Shape; readonly failure?: Shape };

const optionalText: Shape = { optional: "text" };
// 標準の部品がある外部関数。キーは DSL の extern の runtime
const parts: Readonly<Record<string, Part>> = {
  "std.ascii": { func: "ASCIIBytes", input: "text", output: "bytes" },
  "std.sha256": { func: "SHA256", input: "bytes", output: "bytes" },
  "std.base64url": { func: "Base64URL", input: "bytes", output: "text" },
  "std.digest": { func: "Digest", input: "text", output: "text" },
  "std.uri.parse": {
    func: "ParseURI",
    input: "text",
    output: {
      fields: {
        scheme: "text", hasAuthority: "bool", userinfo: optionalText, host: "text", port: optionalText,
        path: "text", query: optionalText, fragment: optionalText,
      },
    },
    failure: { names: ["Unparseable", "PercentEncodedHost", "NotLowercase", "TrailingDotHost", "MissingHost"] },
  },
};

const defined = (...lines: readonly Doc[]): Doc => Doc.joined(lines, Doc.hard);

// 外部関数の標準の実装のパッケージ。外部関数が無ければ undefined
export const emitStandard = (l: Lowered, externs: readonly ExternDecl[], packageName: string): Result<string | undefined, readonly StandardError[]> => {
  if (externs.length === 0) return Result.ok(undefined);
  const errors: StandardError[] = [];
  const typer = Typer.of(l.module);
  const fail = (target: string, reason: string): string => {
    errors.push({ target, reason });
    return "nil";
  };
  const qualifier = `${packageName}.`;
  const qualified = (t: Ty): string => goType(t, qualifier);
  const local = localIn([packageName, "parts", "failure"]);
  const declOf = (t: Ty) => (t.kind === "named" ? typer.decls.get(t.name) : undefined);

  // 部品に渡すために、制約を確かめた値から素の値を取り出す
  const raw = (t: Ty, input: Part["input"], value: string, target: string): string => {
    const d = declOf(t);
    if (d?.kind === "bytes" && input === "bytes") return `${value}.Bytes()`;
    if (input === "text" && (d?.kind === "id" || d?.kind === "uri" || d?.kind === "string")) {
      return d.kind === "string" && d.secret === true ? `${value}.Reveal()` : `${value}.String()`;
    }
    return fail(target, "宣言した型の引数を、標準の部品に渡せません");
  };

  // 部品が返す素の値を、制約を確かめながらモデルの型にする
  const convert = (t: Ty, shape: Shape, value: string, target: string): Doc => {
    const d = declOf(t);
    if (shape === "bool" && t.kind === "bool") return value;
    if (shape === "bytes" && d?.kind === "bytes") return `value.Must(${qualifier}Parse${d.name}(${value}))`;
    if (shape === "text" && (d?.kind === "id" || d?.kind === "string" || d?.kind === "uri")) return `value.Must(${qualifier}Parse${d.name}(${value}))`;
    if (typeof shape === "object") {
      if ("optional" in shape && t.kind === "option") {
        const lines: Doc = ["return ", convert(t.inner, shape.optional, "item", target)];
        return ["value.MapOption(", value, ", ", Layout.block(`func(item string) ${qualified(t.inner)} {`, [lines]), ")"];
      }
      if ("names" in shape && d?.kind === "enum" && shape.names.every((n) => d.members.some((x) => x === n))) {
        return `value.Must(${qualifier}Parse${d.name}(string(${value})))`;
      }
      if ("fields" in shape && d?.kind === "record" && d.fields.every((f) => f.name in shape.fields)) {
        return Layout.block(
          `${qualifier}${d.name}{`,
          d.fields.map((f) => [`${exported(f.name)}:${Layout.align}`, convert(f.ty, shape.fields[f.name] ?? "bool", `${value}.${exported(f.name)}`, target), ","]),
        );
      }
    }
    return fail(target, "標準の部品の結果を、宣言した型に変換できません");
  };

  const externMethod = (x: ExternDecl): Doc => {
    const target = `外部関数 ${x.name}`;
    const part = parts[x.runtime];
    if (part === undefined) return fail(target, `標準の部品 ${x.runtime} がありません`);
    const [param, ...others] = x.params;
    if (param === undefined || others.length > 0) return fail(target, "標準の部品は、引数を1つだけ受け取ります");
    if ((x.failure === undefined) !== (part.failure === undefined)) return fail(target, "失敗を返すかどうかが、標準の部品と違います");
    const called = `std.${part.func}(${raw(param.ty, part.input, local(param.name), target)})`;
    const head = (returns: string): string => `func (Externs) ${exported(x.name)}(${local(param.name)} ${qualified(param.ty)}) ${returns} {`;
    const doc = `// ${exported(x.name)}: ${comment(x.summary)}`;
    if (x.failure === undefined || part.failure === undefined) return defined(doc, Layout.block(head(qualified(x.returns)), [["return ", convert(x.returns, part.output, called, target)]]));
    const returns = [`parts, failure, ok := ${called}.Get()`, Layout.block("if !ok {", [[`return value.Err[${qualified(x.returns)}](`, convert(x.failure, part.failure, "failure", target), ")"]])];
    return defined(doc, Layout.block(head(qualified(Ty.result(x.returns, x.failure))), [...returns, [`return value.Ok[${qualified(x.failure)}](`, convert(x.returns, part.output, "parts", target), ")"]]));
  };

  const externSection = [
    defined("// Externs は、外部関数の標準の実装である。", "type Externs struct{}", "", `var _ ${qualifier}Externs = Externs{}`),
    ...externs.map(externMethod),
  ];

  const render = (sections: readonly Doc[]): Result<string, readonly StandardError[]> => {
    const source = Layout.file(
      "standard",
      [`// Package standard は、DSL から生成した ${l.module.name} の外部関数の標準の実装である。DSL を変更し、pnpm gen で再生成する。`],
      sections,
      [`${goModule}/${packageName}`, `${goModule}/std`, `${goModule}/value`],
    );
    return errors.length > 0 ? Result.err(errors) : Result.ok(source);
  };
  return render(externSection);
};
