import type { Ty } from "../../ir/ir.ts";

export const goModule = "github.com/iwasa-kosui/saniwa/generated/go";

const keywords = [
  "break", "case", "chan", "const", "continue", "default", "defer", "else", "fallthrough", "for", "func", "go", "goto", "if",
  "import", "interface", "map", "package", "range", "return", "select", "struct", "switch", "type", "var",
];
const predeclared = [
  "any", "append", "bool", "byte", "cap", "clear", "close", "comparable", "complex", "complex128", "complex64", "copy", "delete",
  "error", "false", "float32", "float64", "imag", "init", "int", "int16", "int32", "int64", "int8", "iota", "len", "main", "make", "max",
  "min", "new", "nil", "panic", "print", "println", "real", "recover", "rune", "string", "true", "uint", "uint16", "uint32",
  "uint64", "uint8", "uintptr",
];

// Go の予約語と、生成物が使う局所の名前とパッケージ名
export const reserved: ReadonlySet<string> = new Set([...keywords, ...predeclared, "value", "std", "standard", "errors", "fmt", "context", "sync", "p", "ok"]);

// Go では、大文字で始まる名前だけをパッケージの外から使える
export const exported = (name: string): string => `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
export const unexported = (name: string): string => `${name.charAt(0).toLowerCase()}${name.slice(1)}`;

/** 生成物のほかの名前と重ならない、引数の名前を作る */
export const localIn = (taken: readonly string[]) => (name: string): string => (reserved.has(name) || taken.includes(name) ? `${name}2` : name);

export const goType = (t: Ty, qualifier = ""): string => {
  const go = (x: Ty): string => goType(x, qualifier);
  switch (t.kind) {
    case "bool":
      return "bool";
    case "int":
      return "value.Int";
    case "named":
      return `${qualifier}${t.name}`;
    case "set":
      return `value.Set[${go(t.elem)}]`;
    case "list":
      return `value.List[${go(t.elem)}]`;
    case "map":
      return `value.Map[${go(t.key)}, ${go(t.value)}]`;
    case "option":
      return `value.Option[${go(t.inner)}]`;
    case "result":
      return `value.Result[${go(t.ok)}, ${go(t.err)}]`;
  }
};

export const comment = (s: string): string => s.replace(/\s+/gu, " ");
export const quote = (s: string): string => JSON.stringify(s).replaceAll("\uFEFF", "\\uFEFF");
