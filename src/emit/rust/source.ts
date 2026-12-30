// 生成する Rust の原稿を組み立てる、名前、注釈、宣言の形
import type { Ty } from "../../ir/ir.ts";
import { Layout } from "./layout.ts";

const keywords: ReadonlySet<string> = new Set([
  "abstract", "as", "async", "await", "become", "box", "break", "const", "continue", "crate", "do", "dyn", "else", "enum", "extern",
  "false", "final", "fn", "for", "gen", "if", "impl", "in", "let", "loop", "macro", "match", "mod", "move", "mut", "override", "priv",
  "pub", "ref", "return", "self", "static", "struct", "super", "trait", "true", "try", "type", "typeof", "unsafe", "unsized", "use",
  "virtual", "where", "while", "yield",
]);

// DSL の名前は下線を含まないので、異なる名前が同じ名前になることはない
export const snake = (name: string): string => name.replace(/[A-Z]/gu, (c) => `_${c.toLowerCase()}`);

export const rustName = (name: string): string => (keywords.has(snake(name)) ? `${snake(name)}_` : snake(name));

export const rustConstName = (name: string): string => snake(name).toUpperCase();

export const comment = (s: string): string => s.replace(/\s+/gu, " ").trim();

const escapes: Readonly<Record<string, string>> = { '"': '\\"', "\\": "\\\\", "\n": "\\n", "\r": "\\r", "\t": "\\t" };
export const quote = (s: string): string =>
  `"${s.replace(/["\\\p{Cc}\p{Cf}]/gu, (c) => escapes[c] ?? `\\u{${(c.codePointAt(0) ?? 0).toString(16)}}`)}"`;

export const integer = (n: number): string => String(n).replace(/\B(?=(?:\d{3})+$)/gu, "_");

export const indented = (lines: readonly string[]): string => lines.map((l) => l.replace(/^(?=.)/gmu, "    ")).join("\n");

export const braced = (head: string, lines: readonly string[], separator = "\n"): string =>
  lines.length === 0 ? `${head} {}` : `${head} {\n${lines.map((l) => indented([l])).join(separator)}\n}`;

// 角括弧は、rustdoc では項目へのリンクになる
export const doc = (s: string): string => `/// ${comment(s).replace(/[[\]]/gu, "\\$&")}`;

export const alias = (name: string): readonly string[] => (rustName(name) === name ? [] : [`#[doc(alias = ${quote(name)})]`]);

export const signature = (name: string, params: readonly string[], returns: string, end: string, level: number): string => {
  const line = `fn ${name}(${params.join(", ")}) -> ${returns}${end}`;
  const outer = level + (end === ";" ? 0 : 4);
  return outer + Layout.width(line) <= Layout.maxWidth ? line : `fn ${name}(\n${indented(params.map((p) => `${p},`))}\n) -> ${returns}${end}`;
};

export type TypeNames = {
  readonly runtime: (name: string) => string;
  readonly named: (name: string) => string;
  // 集合の要素と Map のキーは、順序で比べる
  readonly ordered?: (t: Ty) => void;
};

export const typeText = (t: Ty, names: TypeNames): string => {
  const go = (x: Ty): string => typeText(x, names);
  switch (t.kind) {
    case "bool":
      return "bool";
    case "int":
      return names.runtime("Int");
    case "named":
      return names.named(t.name);
    case "set":
      names.ordered?.(t.elem);
      return `${names.runtime("Set")}<${go(t.elem)}>`;
    case "list":
      return `Vec<${go(t.elem)}>`;
    case "map":
      names.ordered?.(t.key);
      return `${names.runtime("Map")}<${go(t.key)}, ${go(t.value)}>`;
    case "option":
      return `Option<${go(t.inner)}>`;
    case "result":
      return `Result<${go(t.ok)}, ${go(t.err)}>`;
  }
};

// 標準の部品も使う、バイト列や文字列を読む関数の名前
export const accessorOf = (d: { readonly kind: "id" | "string" | "uri" | "bytes"; readonly secret?: true }): string =>
  d.kind === "bytes" ? "as_bytes" : d.secret === true ? "reveal" : "as_str";

// rustfmt と同じく、型の名前を先に、関数の名前を後に並べる
const byImportOrder = (a: string, b: string): number => {
  const lower = (s: string): number => (/^[a-z]/u.test(s) ? 1 : 0);
  return lower(a) - lower(b) || (a < b ? -1 : a > b ? 1 : 0);
};

export const importsOf = (from: string, imported: ReadonlySet<string>): string => {
  const names = [...imported].sort(byImportOrder);
  const line = `use ${from}::${names.length === 1 ? names.join("") : `{${names.join(", ")}}`};`;
  if (line.length <= Layout.maxWidth) return line;
  const lines: string[] = [];
  for (const name of names) {
    const last = lines.at(-1);
    if (last !== undefined && `    ${last} ${name},`.length <= Layout.maxWidth) lines[lines.length - 1] = `${last} ${name},`;
    else lines.push(`${name},`);
  }
  return `use ${from}::{\n${indented(lines)}\n};`;
};
