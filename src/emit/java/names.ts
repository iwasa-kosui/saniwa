import type { Ty as TyType } from "../../ir/ir.ts";
import { Doc } from "../doc.ts";

const width = 120;
export const rootPackage = "saniwa";
export const runtimePackage = `${rootPackage}.runtime`;
export const standardPackage = `${rootPackage}.std`;
export const jsonPackage = `${rootPackage}.json`;
export const storagePackage = `${rootPackage}.storage`;
export const josePackage = `${rootPackage}.jose`;
export const httpPackage = `${rootPackage}.http`;
export const openidPackage = `${rootPackage}.openid`;

export const keywords: ReadonlySet<string> = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue", "default", "do",
  "double", "else", "enum", "extends", "false", "final", "finally", "float", "for", "goto", "if", "implements", "import",
  "instanceof", "int", "interface", "long", "native", "new", "null", "package", "private", "protected", "public", "return",
  "short", "static", "strictfp", "super", "switch", "synchronized", "this", "throw", "throws", "transient", "true", "try",
  "void", "volatile", "while", "yield",
]);

const packages = {
  Bytes: runtimePackage,
  Charset: runtimePackage,
  Constraint: runtimePackage,
  Ints: runtimePackage,
  Let: runtimePackage,
  Option: runtimePackage,
  ParseError: runtimePackage,
  Result: runtimePackage,
  Secrets: runtimePackage,
  Setting: runtimePackage,
  Valid: runtimePackage,
  ValueList: runtimePackage,
  ValueMap: runtimePackage,
  ValueSet: runtimePackage,
  StandardFunctions: standardPackage,
  Json: jsonPackage,
  Codec: storagePackage,
  EntryDb: storagePackage,
  MapTable: storagePackage,
  SetTable: storagePackage,
  StoredValueException: storagePackage,
  InstantSource: "java.time",
  Map: "java.util",
  Objects: "java.util",
  ReentrantLock: "java.util.concurrent.locks",
  BiFunction: "java.util.function",
  Function: "java.util.function",
  Supplier: "java.util.function",
  UnaryOperator: "java.util.function",
} as const;
type LibraryName = keyof typeof packages;
export const libraryNames: readonly string[] = Object.keys(packages);
export const languageNames: ReadonlySet<string> = new Set(["Boolean", "Long", "Object", "Override", "String"]);

export const quote = (s: string): string => JSON.stringify(s);
// コメントの中でも、\u で始まる並びは文字として解釈される
export const comment = (s: string): string => s.replace(/\s+/gu, " ").replaceAll("*/", "* /").replaceAll("\\u", "\\\\u");
export const javadoc = (s: string): string => comment(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("@", "&#64;");
export const docComment = (s: string): Doc => `/** ${javadoc(s)} */`;
export const capitalized = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
export const constantName = (s: string): string =>
  s.replace(/([a-z0-9])([A-Z])/gu, "$1_$2").replace(/([A-Z])([A-Z][a-z])/gu, "$1_$2").toUpperCase();

export const isPrimitive = (t: TyType): boolean => t.kind === "bool" || t.kind === "int";

// 1つのファイルで参照する型の名前と import
export type File = {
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
    const qualified = `${packages[name]}.${name}`;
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

// 1つの型を持つファイル。build は、使った型の import を File に集める
export const sourceOf = (ownPackage: string, build: (file: File) => Doc, nested: readonly string[] = []): string => {
  const file = fileOf(ownPackage, new Set(nested));
  const body = build(file);
  const imports = file.imports().map((x) => `import ${x};`);
  const sections: readonly Doc[] = [`package ${ownPackage};`, ...(imports.length === 0 ? [] : [Doc.joined(imports, Doc.hard)]), body];
  const doc = ["// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。", Doc.hard, Doc.joined(sections, [Doc.hard, Doc.hard])];
  return `${Doc.render(doc, width)}\n`;
};

// 要素の間に空行を置く
export const members = (docs: readonly (readonly Doc[])[]): Doc =>
  Doc.block(docs.filter((d) => d.length > 0).flatMap((d, i) => (i === 0 ? d : ["", ...d])));
