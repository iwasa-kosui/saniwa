import type { Module, Ty } from "../../ir/ir.ts";
import { walkExpr } from "../../ir/transform.ts";

export const keywords: ReadonlySet<string> = new Set([
  "all", "as", "assert", "break", "bundle", "catch", "const", "continue", "copy", "default", "defer", "else", "ensures", "enum",
  "errdefer", "extern", "fail", "fails", "false", "fn", "for", "fork", "from", "if", "impl", "in", "is", "layer", "let", "linear",
  "loop", "match", "move", "mut", "namespace", "needs", "priv", "provide", "pub", "quote", "race", "race_ok", "recur", "region",
  "requires", "return", "scope", "self", "service", "shareable", "struct", "test", "trait", "true", "try", "type", "view", "where",
  "while", "with_timeout",
]);

export const snake = (name: string): string => name.replace(/[A-Z]/gu, (c) => `_${c.toLowerCase()}`);

const aliasedMembers: ReadonlySet<string> = new Set(["priv"]);
const aliasedLocals: ReadonlySet<string> = new Set([...aliasedMembers, "rules", "saniwa", "std"]);

const renamed = (aliased: ReadonlySet<string>) => (name: string): string => (aliased.has(snake(name)) ? `${snake(name)}_` : snake(name));
const escaped = (plain: (name: string) => string) => (name: string): string => (keywords.has(plain(name)) ? `r#${plain(name)}` : plain(name));

export const plainMember = renamed(aliasedMembers);
export const memberName = escaped(plainMember);

export const plainLocal = renamed(aliasedLocals);
export const localName = escaped(plainLocal);

export const externParamName = escaped(renamed(new Set([...aliasedLocals, "e"])));

export const constName = (name: string): string => snake(name).toUpperCase();

const declaredNames = (m: Module): ReadonlySet<string> => {
  const names = new Set<string>([...m.fns, ...m.externs].flatMap((f) => [f.name, ...f.params.map((p) => p.name)]));
  for (const t of m.types) if (t.kind === "record") for (const f of t.fields) names.add(f.name);
  for (const root of [...m.fns.map((f) => f.body), ...m.consts.map((c) => c.value)]) {
    walkExpr(root, (e) => {
      if ("param" in e) names.add(e.param);
      if ("acc" in e) names.add(e.acc);
      if (e.kind === "let") names.add(e.name);
      if (e.kind === "match") for (const b of e.branches) if (b.binder !== undefined) names.add(b.binder);
    });
  }
  return names;
};

export const collisionsOf = (m: Module): readonly (readonly [string, string, string])[] => {
  const found = new Map<string, string>();
  return [...declaredNames(m)].flatMap((name) => {
    const written = plainLocal(name);
    const previous = found.get(written);
    found.set(written, name);
    return previous === undefined ? [] : [[previous, name, written] as const];
  });
};

export const comment = (s: string): string => s.replace(/\s+/gu, " ").trim();

const escapes: Readonly<Record<string, string>> = { '"': '\\"', "\\": "\\\\", "\n": "\\n", "\r": "\\r", "\t": "\\t", $: "$$" };
export const quote = (s: string): string =>
  `"${s.replace(/["\\$\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (c) => escapes[c] ?? `\\u{${(c.codePointAt(0) ?? 0).toString(16)}}`)}"`;

export const integer = (n: number): string => String(n).replace(/\B(?=(?:\d{3})+$)/gu, "_");

export const indented = (lines: readonly string[]): string => lines.map((l) => l.replace(/^(?=.)/gmu, "    ")).join("\n");

export const braced = (head: string, lines: readonly string[], separator = "\n"): string =>
  lines.length === 0 ? `${head} {}` : `${head} {\n${lines.map((l) => indented([l])).join(separator)}\n}`;

export const doc = (s: string): string => `/// ${comment(s)}`;

export type TypeNames = {
  readonly hashed?: (t: Ty) => void;
};

export const typeText = (t: Ty, names: TypeNames = {}): string => {
  const go = (x: Ty): string => typeText(x, names);
  switch (t.kind) {
    case "bool":
      return "bool";
    case "int":
      return "saniwa.Int";
    case "named":
      return t.name;
    case "set":
      names.hashed?.(t.elem);
      return `Set<${go(t.elem)}>`;
    case "list":
      return `Vec<${go(t.elem)}>`;
    case "map":
      names.hashed?.(t.key);
      return `Map<${go(t.key)}, ${go(t.value)}>`;
    case "option":
      return `Option<${go(t.inner)}>`;
    case "result":
      return `Result<${go(t.ok)}, ${go(t.err)}>`;
  }
};
