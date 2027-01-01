import type { Value } from "../../src/eval/eval.ts";
import { Ty } from "../../src/ir/ir.ts";
import type { BinaryOp, Expr, FnDef, MatchBranch, Module, QuantifierOp, TypeDecl } from "../../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../../src/ir/name.ts";
import { testMeta } from "../fixtures/provenance.ts";
import { listCases, listFns, listTypes } from "./lists.ts";
import type { Case } from "./wire.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`名前が不正です: ${JSON.stringify(r.error)}`);
  return r.value;
};
const ident = (s: string) => must(Ident.parse(s));
const typeName = (s: string) => must(TypeName.parse(s));
const variantName = (s: string) => must(VariantName.parse(s));

const named = (s: string): Ty => Ty.named(typeName(s));
const ref = (name: string): Expr => ({ kind: "ref", name: ident(name) });
const int = (value: number): Expr => ({ kind: "int", value });
const field = (target: Expr, name: string): Expr => ({ kind: "field", target, name: ident(name) });
const binary = (op: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: "binary", op, left, right });
const letIn = (name: string, value: Expr, body: Expr): Expr => ({ kind: "let", name: ident(name), value, body });
const when = (cond: Expr, whenTrue: Expr, whenFalse: Expr): Expr => ({ kind: "if", cond, whenTrue, whenFalse });
const quantify = (op: QuantifierOp, set: Expr, param: string, body: Expr): Expr => ({ kind: "quantify", op, set, param: ident(param), body });
const contains = (set: Expr, item: Expr): Expr => ({ kind: "contains", set, item });
const keysOf = (map: Expr): Expr => ({ kind: "mapKeys", map });
const get = (map: Expr, key: Expr): Expr => ({ kind: "mapGet", map, key });
const split = (value: Expr): Expr => ({ kind: "split", value, separator: ".", into: typeName("Label") });
const shape = (name: string, payload?: Expr): Expr => ({ kind: "variant", type: typeName("Shape"), name: variantName(name), ...(payload === undefined ? {} : { payload }) });
const color = (member: string): Expr => ({ kind: "enumLit", type: typeName("Color"), member: variantName(member) });
const branch = (variant: string, body: Expr, binder?: string): MatchBranch =>
  binder === undefined ? { variant: variantName(variant), body } : { variant: variantName(variant), binder: ident(binder), body };
const match = (scrutinee: Expr, scrutineeTy: Ty, ...branches: readonly MatchBranch[]): Expr => ({ kind: "match", scrutinee, scrutineeTy, branches });

const types: readonly TypeDecl[] = [
  { kind: "id", name: typeName("Key") },
  { kind: "string", name: typeName("Text"), charset: "ascii" },
  { kind: "string", name: typeName("Label"), charset: "ascii", maxLength: 3 },
  { kind: "string", name: typeName("Password"), charset: "ascii", secret: true },
  { kind: "uri", name: typeName("Link"), schemes: ["https", "app"] },
  { kind: "bytes", name: typeName("Blob"), length: 2 },
  { kind: "enum", name: typeName("Color"), members: [variantName("Red"), variantName("DarkBlue")] },
  { kind: "record", name: typeName("Pair"), fields: [{ name: ident("left"), ty: Ty.int }, { name: ident("right"), ty: Ty.int }] },
  // 構成子の名前が、外側の型とランタイムと JDK の型の名前と重なる
  {
    kind: "sum",
    name: typeName("Shape"),
    variants: [
      { name: variantName("Pair"), payload: named("Pair") },
      { name: variantName("Option"), payload: Ty.option(Ty.int) },
      { name: variantName("Objects"), payload: Ty.list(named("Label")) },
      { name: variantName("Empty") },
    ],
  },
  ...listTypes,
];

const fn = (name: string, params: Readonly<Record<string, Ty>>, returns: Ty, body: Expr): FnDef => ({
  name: ident(name),
  summary: `${name} <a> & \\u000a @param`,
  params: Object.entries(params).map(([p, ty]) => ({ name: ident(p), ty })),
  returns,
  body,
});

const counts = Ty.map(named("Key"), Ty.int);
const numbers = Ty.set(Ty.int);
const pair = named("Pair");
const blob = named("Blob");
const text = named("Text");

const fns: readonly FnDef[] = [
  fn("sameBlob", { a: blob, b: blob }, Ty.bool, binary("eq", ref("a"), ref("b"))),
  fn("blobKnown", { blobs: Ty.set(blob), b: blob }, Ty.bool, contains(ref("blobs"), ref("b"))),
  // 秘密の比較と分割
  fn("samePassword", { a: named("Password"), b: named("Password") }, Ty.bool, binary("eq", ref("a"), ref("b"))),
  fn("splitPassword", { source: named("Password") }, Ty.list(named("Label")), split(ref("source"))),
  fn("splitText", { source: text }, Ty.list(named("Label")), split(ref("source"))),
  fn("sameParts", { a: text, b: text }, Ty.bool, binary("eq", split(ref("a")), split(ref("b")))),
  fn("listed", { a: Ty.int }, Ty.list(Ty.int), { kind: "listLit", elem: Ty.int, items: [ref("a"), int(1), ref("a")] }),
  fn("total", { ns: numbers }, Ty.int, { kind: "fold", set: ref("ns"), init: int(0), acc: ident("acc"), param: ident("n"), body: binary("add", ref("acc"), ref("n")) }),
  // Map の値とラムダ式の引数どうしの比較。Long を参照で比べると、大きい値で誤る
  fn("allSame", { m: counts }, Ty.bool, quantify("forall", keysOf(ref("m")), "a", quantify("forall", keysOf(ref("m")), "b", binary("eq", get(ref("m"), ref("a")), get(ref("m"), ref("b")))))),
  fn("someShared", { a: numbers, b: numbers }, Ty.bool, quantify("exists", ref("a"), "p", quantify("exists", ref("b"), "q", binary("eq", ref("p"), ref("q"))))),
  fn("allDiffer", { a: numbers, b: numbers }, Ty.bool, quantify("forall", ref("a"), "p", quantify("forall", ref("b"), "q", binary("neq", ref("p"), ref("q"))))),
  fn("doubledHas", { ns: numbers, n: Ty.int }, Ty.bool, contains(quantify("mapSet", ref("ns"), "x", binary("add", ref("x"), ref("x"))), ref("n"))),
  fn("keep", { ns: numbers, limit: Ty.int }, numbers, quantify("filter", ref("ns"), "n", binary("implies", binary("gt", ref("n"), int(1)), binary("le", ref("n"), ref("limit"))))),
  fn("without", { a: numbers, b: numbers }, numbers, { kind: "exclude", left: { kind: "union", left: ref("a"), right: { kind: "setLit", elem: Ty.int, items: [int(9)] } }, right: ref("b") }),
  fn("letInside", { n: Ty.int, m: Ty.int }, Ty.bool, binary("eq", letIn("x", binary("add", ref("n"), int(1)), letIn("y", binary("add", ref("x"), ref("x")), binary("sub", ref("y"), int(3)))), ref("m"))),
  // Java の予約語、文脈で決まる予約語、生成物のフィールドと同じ名前、入れ子の同名の束縛
  fn(
    "shadowed",
    { new: Ty.int, config: Ty.int, record: Ty.int, when: Ty.int, sealed: numbers },
    Ty.int,
    letIn("new", binary("add", ref("new"), ref("config")), letIn("new", binary("add", ref("new"), ref("record")), {
      kind: "fold",
      set: ref("sealed"),
      init: ref("when"),
      acc: ident("new"),
      param: ident("config"),
      body: binary("add", ref("new"), ref("config")),
    })),
  ),
  fn("swapped", { p: pair }, pair, { kind: "with", target: ref("p"), updates: [{ name: ident("left"), value: field(ref("p"), "right") }, { name: ident("right"), value: field(ref("p"), "left") }] }),
  fn("reordered", { a: Ty.int, b: Ty.int }, pair, { kind: "record", type: typeName("Pair"), fields: [{ name: ident("right"), value: ref("a") }, { name: ident("left"), value: ref("b") }] }),
  fn(
    "shapeOf",
    { p: pair, o: Ty.option(Ty.int), t: text, c: named("Color") },
    named("Shape"),
    when(
      binary("eq", ref("c"), color("Red")),
      when(binary("eq", ref("o"), { kind: "none", inner: Ty.int }), shape("Pair", ref("p")), shape("Option", ref("o"))),
      when(binary("lt", field(ref("p"), "left"), int(2)), shape("Objects", split(ref("t"))), shape("Empty")),
    ),
  ),
  fn(
    "shapeSize",
    { s: named("Shape"), flag: Ty.bool },
    Ty.int,
    match(
      when(ref("flag"), ref("s"), shape("Empty")),
      named("Shape"),
      branch("Pair", binary("add", field(ref("p"), "left"), field(ref("p"), "right")), "p"),
      branch("Option", match(ref("o"), Ty.option(Ty.int), branch("Some", ref("n"), "n"), branch("None", int(0))), "o"),
      branch("Objects", { kind: "listFold", list: ref("labels"), init: int(0), acc: ident("acc"), param: ident("label"), body: binary("add", ref("acc"), int(1)) }, "labels"),
      branch("Empty", int(-1)),
    ),
  ),
  fn("isPair", { p: pair }, Ty.bool, match(shape("Pair", ref("p")), named("Shape"), branch("Pair", binary("eq", ref("q"), ref("p")), "q"), branch("Option", { kind: "bool", value: false }), branch("Objects", { kind: "bool", value: false }), branch("Empty", { kind: "bool", value: false }))),
  fn("sameFlags", { a: Ty.bool, b: Ty.bool }, Ty.bool, binary("eq", ref("a"), binary("neq", ref("b"), { kind: "bool", value: true }))),
  fn("wrapped", { n: Ty.int, r: Ty.result(Ty.int, named("Color")) }, Ty.bool, binary("eq", { kind: "ok", value: ref("n"), okTy: Ty.int, errTy: named("Color") }, ref("r"))),
  fn("incremented", { ns: numbers, n: Ty.int }, Ty.int, get({ kind: "mapBy", set: ref("ns"), param: ident("x"), body: binary("add", ref("x"), int(1)) }, ref("n"))),
  fn("replaced", { m: counts, k: named("Key"), n: Ty.int }, counts, { kind: "mapPut", map: ref("m"), key: ref("k"), value: ref("n") }),
  fn("literal", { n: Ty.int }, Ty.int, get({ kind: "mapLit", key: Ty.int, value: Ty.int, entries: [{ key: int(0), value: int(7) }, { key: int(1), value: ref("n") }] }, ref("n"))),
  fn("colored", { c: named("Color") }, Ty.set(named("Color")), {
    kind: "union",
    left: match(ref("c"), named("Color"), { ...branch("Red", { kind: "setLit", elem: named("Color"), items: [] }), constraint: testMeta("red") }, branch("DarkBlue", { kind: "setLit", elem: named("Color"), items: [ref("c")] })),
    right: { kind: "setLit", elem: named("Color"), items: [] },
  }),
  ...listFns,
];

// session のモデルが使わない式と、名前の衝突を集めたモデル
export const synthetic: Module = {
  name: ident("synthetic"),
  documents: [],
  requirements: [],
  decisions: [],
  unaddressed: [],
  notApplied: [],
  types,
  externs: [],
  consts: [
    { name: ident("sampleLink"), ty: named("Link"), role: "fixed", value: { kind: "strLit", type: typeName("Link"), value: "app:/x" } },
    { name: ident("sampleText"), ty: text, role: "fixed", value: { kind: "strLit", type: typeName("Text"), value: "a.\"\\u0041.bbbb" } },
    { name: ident("sampleParts"), ty: text, role: "fixed", value: { kind: "strLit", type: typeName("Text"), value: "a..b" } },
    { name: ident("twoLabels"), ty: Ty.list(named("Label")), role: "fixed", value: split({ kind: "ref", name: ident("sampleText") }) },
  ],
  fns: [
    ...fns,
    fn("isSample", { link: named("Link") }, Ty.bool, binary("eq", ref("link"), ref("sampleLink"))),
    fn("isTwo", { t: text }, Ty.bool, binary("or", binary("eq", split(ref("t")), ref("twoLabels")), binary("eq", ref("t"), ref("sampleParts")))),
  ],
  configRules: [],
  publicFns: [...fns.map((f) => f.name), ident("isSample"), ident("isTwo")],
  ruleSets: [],
  vars: [],
  init: { binds: [], assigns: [] },
  actions: [],
  invariants: [],
  reaches: [],
  typeAbstractions: [
    {
      kind: "representatives",
      concrete: typeName("Link"),
      representatives: [],
      excluded: [],
      constraint: testMeta("link"),
    },
  ],
  fnAbstractions: [],
  scopes: [],
};

const large = 1_000_000;
const sharedCounts = (last: number): Value => ({ kind: "map", entries: [["key1", large], ["key2", last]] });

// 乱数の入力では作れない、Long のキャッシュの範囲を超える値
export const syntheticCases: readonly Case[] = [
  { fn: "allSame", args: [sharedCounts(large)] },
  { fn: "allSame", args: [sharedCounts(large + 1)] },
  { fn: "someShared", args: [{ kind: "set", items: [large] }, { kind: "set", items: [large, 1] }] },
  { fn: "allDiffer", args: [{ kind: "set", items: [large] }, { kind: "set", items: [large, 1] }] },
  { fn: "splitText", args: ["..a.bcdef."] },
  { fn: "splitText", args: [""] },
  { fn: "splitPassword", args: ["abc.d"] },
  { fn: "samePassword", args: ["abc", "abc"] },
  { fn: "samePassword", args: ["abc", "abd"] },
  { fn: "samePassword", args: ["abc", "abcd"] },
  { fn: "isTwo", args: ["a.b"] },
  ...listCases,
];
