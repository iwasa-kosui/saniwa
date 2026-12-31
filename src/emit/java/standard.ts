import { Typer } from "../../cone/typer.ts";
import type { ExternDecl, Param, Ty } from "../../ir/ir.ts";
import { Doc } from "../doc.ts";
import { constantName, keywords, members } from "./names.ts";
import type { File } from "./names.ts";

// 標準の部品がある外部関数。キーは DSL の extern の runtime
const parts: Readonly<Record<string, string>> = {
  "std.ascii": "asciiBytes",
  "std.sha256": "sha256",
  "std.base64url": "base64url",
  "std.digest": "digest",
  "std.uri.parse": "parseUri",
};

type Input = {
  readonly typer: Typer;
  readonly externs: readonly ExternDecl[];
  readonly externReturns: (x: ExternDecl) => Ty;
  readonly fail: (target: string, reason: string) => string;
};

/** 生成する型の名前と、そのファイルの中身 */
export type Additions = readonly (readonly [name: string, build: (file: File) => Doc])[];

// 外部関数の標準の実装
export const emitStandard = ({ typer, externs, externReturns, fail }: Input): Additions => {
  const declOf = (t: Ty) => (t.kind === "named" ? typer.decls.get(t.name) : undefined);
  const call = (fn: Doc, args: readonly Doc[]): Doc => [fn, Doc.list("(", args, ")")];

  // 引数の名前が、予約語か、生成するメソッドの中で使う名前と重ならないようにする
  const local = (name: string): string => (keywords.has(name) || ["failure", "found"].includes(name) ? `${name}_2` : name);

  // モデルの値から、部品に渡す素の値を取り出す
  const raw = (p: Param, target: string): string => {
    const d = declOf(p.ty);
    const name = local(p.name);
    if (p.ty.kind === "bool" || p.ty.kind === "int") return name;
    switch (d?.kind) {
      case "string":
        return d.secret === true ? `${name}.reveal()` : `${name}.value()`;
      case "id":
      case "uri":
      case "bytes":
        return `${name}.value()`;
      case "duration":
        return `${name}.seconds()`;
      default:
        return fail(target, `引数 ${p.name} を、標準の部品に渡せる値に変換できません`);
    }
  };

  // 部品が返す素の値を、制約を確かめながらモデルの型にする
  const converted = (t: Ty, value: string, target: string, file: File): Doc => {
    if (t.kind === "bool" || t.kind === "int") return value;
    if (t.kind === "option" && ["id", "string", "uri", "bytes", "duration"].includes(declOf(t.inner)?.kind ?? "")) return `${value}.map(${file.type(t.inner)}::of)`;
    const d = declOf(t);
    switch (d?.kind) {
      case "id":
      case "string":
      case "uri":
      case "bytes":
      case "duration":
        return `${file.own(d.name)}.of(${value})`;
      case "enum":
        return [`switch (${value}) `, Doc.block(d.members.map((name) => `case ${constantName(name)} -> ${file.own(d.name)}.${constantName(name)};`))];
      case "record":
        return call(`new ${file.own(d.name)}`, d.fields.map((f) => converted(f.ty, `${value}.${f.name}()`, target, file)));
      default:
        return fail(target, "標準の部品の結果を、宣言した型に変換できません");
    }
  };

  const externMethod = (x: ExternDecl, file: File): readonly Doc[] => {
    const target = `外部関数 ${x.name}`;
    const part = parts[x.runtime];
    if (part === undefined) return [fail(target, `標準の部品 ${x.runtime} がありません`)];
    const invoked = `${file.library("StandardFunctions")}.${part}(${x.params.map((p) => raw(p, target)).join(", ")})`;
    const result = file.library("Result");
    const body: Doc =
      x.failure === undefined
        ? ["return ", converted(x.returns, invoked, target, file), ";"]
        : [
            `return switch (${invoked}) `,
            Doc.block([
              [`case ${result}.Ok(var found) -> `, call(`${result}.ok`, [converted(x.returns, "found", target, file)]), ";"],
              [`case ${result}.Err(var failure) -> `, call(`${result}.err`, [converted(x.failure, "failure", target, file)]), ";"],
            ]),
            ";",
          ];
    return [
      "@Override",
      [`public ${file.type(externReturns(x))} ${x.name}`, Doc.list("(", x.params.map((p) => `${file.type(p.ty)} ${local(p.name)}`), ")"), " ", Doc.block([body])],
    ];
  };
  const externsFile = (file: File): Doc => [
    "/** 外部関数の標準の実装。JDK だけを使う */",
    Doc.hard,
    "public final class StandardExterns implements Externs ",
    members(externs.map((x) => externMethod(x, file))),
  ];

  return [["StandardExterns", externsFile]];
};
