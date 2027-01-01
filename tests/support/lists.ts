import type { Value } from "../../src/eval/eval.ts";
import { Ty } from "../../src/ir/ir.ts";
import type { Expr, FnDef, TypeDecl } from "../../src/ir/ir.ts";
import { Ident, TypeName } from "../../src/ir/name.ts";
import type { Case } from "./wire.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`名前が不正です: ${JSON.stringify(r.error)}`);
  return r.value;
};
const ident = (s: string) => must(Ident.parse(s));
const typeName = (s: string) => must(TypeName.parse(s));

const word = Ty.named(typeName("Word"));
const sentence = Ty.named(typeName("Sentence"));
const ref = (name: string): Expr => ({ kind: "ref", name: ident(name) });
const words = (...values: readonly string[]): Expr => ({ kind: "listLit", elem: word, items: values.map((value): Expr => ({ kind: "strLit", type: typeName("Word"), value })) });
const contains = (set: string, item: string): Expr => ({ kind: "contains", set: ref(set), item: ref(item) });
const listFilter = (list: Expr, param: string, body: Expr): Expr => ({ kind: "listFilter", list, param: ident(param), body });
const join = (list: Expr, separator: string): Expr => ({ kind: "join", list, separator, into: typeName("Sentence") });
const otherwise = (flag: string, whenTrue: Expr): Expr => ({ kind: "if", cond: ref(flag), whenTrue, whenFalse: { kind: "strLit", type: typeName("Sentence"), value: "x" } });

export const listTypes: readonly TypeDecl[] = [
  { kind: "string", name: typeName("Word"), charset: "ascii" },
  { kind: "string", name: typeName("Sentence"), charset: "ascii" },
];

const fn = (name: string, params: Readonly<Record<string, Ty>>, returns: Ty, body: Expr): FnDef => ({
  name: ident(name),
  summary: `列の確認用の関数 ${name}`,
  params: Object.entries(params).map(([p, ty]) => ({ name: ident(p), ty })),
  returns,
  body,
});

export const listFns: readonly FnDef[] = [
  fn("grantedWords", { allowed: Ty.set(word) }, sentence, join(listFilter(words("openid", "profile", "email", "openid"), "word", contains("allowed", "word")), " ")),
  fn("joinedWords", { given: Ty.list(word) }, sentence, join(ref("given"), " ")),
  fn("keptWords", { given: Ty.list(word), allowed: Ty.set(word) }, Ty.list(word), listFilter(ref("given"), "word", contains("allowed", "word"))),
  fn("keptNumbers", { numbers: Ty.list(Ty.int), limit: Ty.int }, Ty.list(Ty.int), listFilter(ref("numbers"), "n", { kind: "binary", op: "gt", left: ref("n"), right: ref("limit") })),
  // Rust のランタイム関数と同じ名前の束縛
  fn("joinBinders", { given: Ty.list(word), allowed: Ty.set(word) }, sentence, {
    kind: "let",
    name: ident("join"),
    value: ref("given"),
    body: join(listFilter(ref("join"), "filterList", contains("allowed", "filterList")), ", "),
  }),
  fn("emptyFiltered", { flag: Ty.bool }, sentence, otherwise("flag", join(listFilter(words(), "word", ref("flag")), " "))),
  fn("emptyJoined", { flag: Ty.bool }, sentence, otherwise("flag", join(words(), " "))),
];

const list = (...items: readonly Value[]): Value => ({ kind: "list", items });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items });

export const listCases: readonly Case[] = [
  { fn: "grantedWords", args: [set()] },
  { fn: "grantedWords", args: [set("profile")] },
  { fn: "grantedWords", args: [set("email", "openid")] },
  { fn: "grantedWords", args: [set("email", "profile", "openid")] },
  { fn: "joinedWords", args: [list()] },
  { fn: "joinedWords", args: [list("a")] },
  { fn: "joinedWords", args: [list("a b", "c")] },
  { fn: "joinedWords", args: [list("b", "a", "b")] },
  { fn: "joinedWords", args: [list("", "")] },
  { fn: "keptWords", args: [list(), set("a")] },
  { fn: "keptWords", args: [list("a"), set("a")] },
  { fn: "keptWords", args: [list("a"), set()] },
  { fn: "keptWords", args: [list("a", "b"), set()] },
  { fn: "keptWords", args: [list("c", "a", "b", "a"), set("a", "c")] },
  { fn: "keptWords", args: [list("a b", "a"), set("a b")] },
  { fn: "keptNumbers", args: [list(), 0] },
  { fn: "keptNumbers", args: [list(1), 0] },
  { fn: "keptNumbers", args: [list(1, 2), 9] },
  { fn: "keptNumbers", args: [list(3, 1, 2, 3), 1] },
  { fn: "joinBinders", args: [list("b", "a, c", "d", "b"), set("b", "a, c")] },
  { fn: "emptyFiltered", args: [true] },
  { fn: "emptyFiltered", args: [false] },
  { fn: "emptyJoined", args: [true] },
  { fn: "emptyJoined", args: [false] },
];
