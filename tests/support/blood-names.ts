import fs from "node:fs";
import path from "node:path";
import { sessionModule } from "../../models/session/index.ts";
import { bloodVersion } from "../../src/emit/blood/emit.ts";
import { keywords } from "../../src/emit/blood/names.ts";
import { Ty } from "../../src/ir/ir.ts";
import type { ConstDef, Expr, ExternDecl, FnDef, Module, Ty as TyType, TypeDecl } from "../../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../../src/ir/name.ts";
import { testMeta } from "../fixtures/provenance.ts";
import { runBlood } from "./blood.ts";

const listed = (s: string): readonly string[] => s.split(/\s+/u).filter((x) => x !== "");

const camel = (s: string): string => s.replace(/_([a-z])/gu, (_, c: string) => c.toUpperCase());
const pascal = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

const words: readonly string[] = [
  ...[...keywords].map(camel),
  ...listed(`abstract alloc async aux await become bench blood box catch con core crate dep do effect entry environ export final handle
    handler import lambda lpt1 com1 macro main bin build deps examples lib src target unitTests vendor memory mod module nul override perform prn raise resume sealed static super switch
    tests typeof unsafe unsized use var virtual void when workspace package yield`),
  ...listed(`bool char str never unit i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64`),
  ...listed(`add cmp contains copy clone drop eq err filterList get hash insert isNone isSome join len map ne none ok option push result set show
    some sub toOwned vec`),
  ...listed(`amount asBytes asStr base bytes config definition e error externs left modelChecking new parse part priv reveal right rule
    rules runtime sameAs saniwa seconds secret session std text value`),
];

const typeWords: readonly string[] = [
  ...words.map(pascal),
  ...listed(`Array Arc BadInput Bytes CFn Cell Charset ConfigError Debug Default Discard Display Duration E Error Externs File Fn From
    Into Iter Json Linear MutPtr Mutex Never Ord ParseError Path Ptr Rc RuleDefinition RuleSeverity Rules Secret Send Shareable Storable
    String Sync Table Task Unit`),
];

const parsed = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false }, s: string): T => {
  if (!r.ok) throw new Error(`名前として使えません: ${s}`);
  return r.value;
};
const ident = (s: string): Ident => parsed(Ident.parse(s), s);
const typeName = (s: string): TypeName => parsed(TypeName.parse(s), s);
const variantName = (s: string): VariantName => parsed(VariantName.parse(s), s);

export const nameTable = {
  ident: [...new Set(words)].filter((w) => Ident.parse(w).ok),
  type: [...new Set(typeWords)].filter((w) => TypeName.parse(w).ok),
};

type Parts = {
  readonly types?: readonly TypeDecl[];
  readonly externs?: readonly ExternDecl[];
  readonly consts?: readonly ConstDef[];
  readonly fns?: readonly FnDef[];
  readonly configurable?: readonly string[];
};

const named = (s: string): TyType => Ty.named(typeName(s));
const ref = (s: string): Expr => ({ kind: "ref", name: ident(s) });
const lit = (value: number): Expr => ({ kind: "int", value });
const eq = (left: Expr, right: Expr): Expr => ({ kind: "binary", op: "eq", left, right });
const and = (left: Expr, right: Expr): Expr => ({ kind: "binary", op: "and", left, right });
const cond = (c: Expr, whenTrue: Expr, whenFalse: Expr): Expr => ({ kind: "if", cond: c, whenTrue, whenFalse });
const call = (name: string, ...args: readonly Expr[]): Expr => ({ kind: "call", fn: ident(name), args });
const field = (target: Expr, name: string): Expr => ({ kind: "field", target, name: ident(name) });
const param = ([name, ty]: readonly [string, TyType]) => ({ name: ident(name), ty });
const fn = (name: string, params: Readonly<Record<string, TyType>>, returns: TyType, body: Expr): FnDef => ({
  name: ident(name),
  summary: `試験用の関数 ${name}`,
  params: Object.entries(params).map(param),
  returns,
  body,
});
const extern = (name: string, params: Readonly<Record<string, TyType>>, returns: TyType): ExternDecl => ({
  name: ident(name),
  summary: `試験用の外部関数 ${name}`,
  params: Object.entries(params).map(param),
  returns,
  runtime: "std.ascii" as ExternDecl["runtime"],
  constraint: testMeta(name),
});

const chain = (all: readonly string[], initial: Expr, step: (word: string, previous: Expr) => Expr): Expr => {
  const bound = (i: number): Expr => (i === 0 ? initial : ref(`held${i - 1}`));
  return all.reduceRight<Expr>((body, word, i) => ({ kind: "let", name: ident(`held${i}`), value: step(word, bound(i)), body }), bound(all.length));
};

const account = named("HeldAccount");
const accountType: TypeDecl = { kind: "id", name: typeName("HeldAccount") };
const partType: TypeDecl = { kind: "id", name: typeName("HeldPart") };
const lineType: TypeDecl = { kind: "id", name: typeName("HeldLine") };
const fieldsOf = (name: string, all: readonly string[]): TypeDecl => ({ kind: "record", name: typeName(name), fields: all.map((w) => ({ name: ident(w), ty: account })) });
const byWord = (all: readonly string[], ty: TyType): Readonly<Record<string, TyType>> => Object.fromEntries(all.map((w) => [w, ty]));
const record = (type: string, all: readonly string[], value: (word: string) => Expr): Expr => ({
  kind: "record",
  type: typeName(type),
  fields: all.map((w) => ({ name: ident(w), value: value(w) })),
});

const constants = (all: readonly string[], sum: string): Parts => ({
  consts: all.map((w): ConstDef => ({ name: ident(w), ty: Ty.int, value: lit(1), role: "fixed" })),
  fns: [fn(sum, {}, Ty.int, chain(all, lit(0), (w, previous) => ({ kind: "binary", op: "add", left: previous, right: ref(w) })))],
});

const fold = (set: Expr, init: Expr, acc: string, element: string): Expr => ({
  kind: "fold",
  set,
  init,
  acc: ident(acc),
  param: ident(element),
  body: cond(eq(ref(acc), ref(element)), ref(acc), ref(element)),
});

export const identPositions = {
  function: (all) => ({
    fns: [...all.map((w) => fn(w, { given: Ty.int }, Ty.int, ref("given"))), fn("callFunctions", { given: Ty.int }, Ty.int, chain(all, ref("given"), (w, previous) => call(w, previous)))],
  }),
  extern: (all) => ({
    types: [accountType],
    externs: all.map((w) => extern(w, { given: account }, account)),
    fns: [fn("callExterns", { given: account }, account, chain(all, ref("given"), (w, previous) => call(w, previous)))],
  }),
  externParameter: (all) => ({
    types: [accountType],
    externs: all.map((w) => extern(`takes${pascal(w)}`, { [w]: account }, account)),
    fns: [fn("callTaking", { given: account }, account, chain(all, ref("given"), (w, previous) => call(`takes${pascal(w)}`, previous)))],
  }),
  field: (all) => ({
    types: [accountType, fieldsOf("HeldFields", all)],
    fns: [
      fn("buildFields", { given: account }, named("HeldFields"), record("HeldFields", all, () => ref("given"))),
      fn("readFields", { given: named("HeldFields"), wanted: account }, account, chain(all, ref("wanted"), (w, previous) => cond(eq(previous, field(ref("given"), w)), previous, field(ref("given"), w)))),
      fn("copyFields", { given: named("HeldFields") }, named("HeldFields"), { kind: "with", target: ref("given"), updates: all.slice(0, 1).map((w) => ({ name: ident(w), value: field(ref("given"), w) })) }),
    ],
  }),
  parameter: (all) => ({
    types: [accountType, partType, lineType, fieldsOf("HeldParams", all)],
    fns: [
      fn("gatherParams", byWord(all, account), named("HeldParams"), record("HeldParams", all, ref)),
      ...all.map((w) => fn(`splits${pascal(w)}`, { [w]: named("HeldLine") }, Ty.list(named("HeldPart")), { kind: "split", value: ref(w), separator: " ", into: typeName("HeldPart") })),
    ],
  }),
  unusedParameter: (all) => ({ fns: [fn("ignoreParams", byWord(all, Ty.int), Ty.int, lit(0))] }),
  letBinding: (all) => ({
    types: [accountType],
    fns: [
      fn("bindLets", { given: account }, account, all.reduceRight<Expr>(
        (body, w, i) => ({ kind: "let", name: ident(w), value: i === 0 ? ref("given") : ref(all[i - 1] ?? ""), body }),
        ref(all.at(-1) ?? "given"),
      )),
    ],
  }),
  matchBinder: (all) => ({
    types: [accountType],
    fns: [
      fn("bindMatches", { given: Ty.option(account), other: account }, account, chain(all, ref("other"), (w, previous) => ({
        kind: "match",
        scrutinee: ref("given"),
        scrutineeTy: Ty.option(account),
        branches: [{ variant: variantName("Some"), binder: ident(w), body: ref(w) }, { variant: variantName("None"), body: previous }],
      }))),
    ],
  }),
  closureParameter: (all) => ({
    types: [accountType],
    fns: [
      fn("bindClosures", { given: Ty.set(account), wanted: account }, Ty.bool, chain(all, { kind: "bool", value: true }, (w, previous) =>
        and(previous, { kind: "quantify", op: "exists", set: ref("given"), param: ident(w), body: eq(ref(w), ref("wanted")) }))),
    ],
  }),
  foldAccumulator: (all) => ({
    types: [accountType],
    fns: [fn("foldInto", { given: Ty.set(account), wanted: account }, account, chain(all, ref("wanted"), (w, previous) => fold(ref("given"), previous, w, "heldElement")))],
  }),
  foldElement: (all) => ({
    types: [accountType],
    fns: [fn("foldOver", { given: Ty.set(account), wanted: account }, account, chain(all, ref("wanted"), (w, previous) => fold(ref("given"), previous, "heldSoFar", w)))],
  }),
  unusedBinding: (all) => ({
    types: [accountType],
    fns: [
      fn("ignoreBindings", { given: Ty.set(account) }, Ty.bool, chain(all, { kind: "bool", value: true }, (w, previous) =>
        and(previous, { kind: "quantify", op: "exists", set: ref("given"), param: ident(w), body: { kind: "bool", value: true } }))),
      fn("ignoreElements", { given: Ty.set(account), wanted: account }, account, chain(all, ref("wanted"), (w, previous) =>
        ({ kind: "fold", set: ref("given"), init: previous, acc: ident(w), param: ident("heldElement"), body: ref("heldElement") }))),
    ],
  }),
  configuredConstant: (all) => ({ ...constants(all, "sumSettings"), configurable: all }),
  embeddedConstant: (all) => constants(all, "sumConstants"),
} satisfies Readonly<Record<string, (all: readonly string[]) => Parts>>;

const choice = (type: string, name: string, payload?: Expr): Expr => {
  const bare: Expr = { kind: "variant", type: typeName(type), name: variantName(name) };
  return payload === undefined ? bare : { ...bare, payload };
};

export const typePositions = {
  type: (all) => ({
    types: all.map((w): TypeDecl => ({ kind: "id", name: typeName(w) })),
    fns: all.flatMap((w) => [
      fn(`makes${w}`, {}, named(w), { kind: "idLit", type: typeName(w), value: "a" as never }),
      fn(`compares${w}`, { given: named(w) }, Ty.bool, eq(ref("given"), { kind: "idLit", type: typeName(w), value: "a" as never })),
    ]),
  }),
  member: (all) => ({
    types: [{ kind: "enum", name: typeName("HeldChoice"), members: all.map(variantName) }],
    fns: [
      fn("matchChoices", { given: named("HeldChoice") }, Ty.int, {
        kind: "match",
        scrutinee: ref("given"),
        scrutineeTy: named("HeldChoice"),
        branches: all.map((w, i) => ({ variant: variantName(w), body: lit(i) })),
      }),
      fn("findChoices", { given: named("HeldChoice") }, Ty.bool, chain(all, { kind: "bool", value: true }, (w, previous) => and(previous, eq(ref("given"), choice("HeldChoice", w))))),
    ],
  }),
  variant: (all) => ({
    types: [{ kind: "sum", name: typeName("HeldPayload"), variants: all.map((w) => ({ name: variantName(w), payload: Ty.int })) }],
    fns: [
      fn("openPayloads", { given: named("HeldPayload") }, Ty.int, {
        kind: "match",
        scrutinee: ref("given"),
        scrutineeTy: named("HeldPayload"),
        branches: all.map((w) => ({ variant: variantName(w), binder: ident("heldNumber"), body: ref("heldNumber") })),
      }),
      fn("findPayloads", { given: named("HeldPayload") }, Ty.bool, chain(all, { kind: "bool", value: true }, (w, previous) => and(previous, eq(ref("given"), choice("HeldPayload", w, lit(1)))))),
    ],
  }),
} satisfies Readonly<Record<string, (all: readonly string[]) => Parts>>;

export const positions = {
  ...Object.fromEntries(Object.entries(identPositions).map(([position, build]) => [position, { build, words: nameTable.ident }])),
  ...Object.fromEntries(Object.entries(typePositions).map(([position, build]) => [position, { build, words: nameTable.type }])),
};

export const grouped: Readonly<Record<string, readonly string[]>> = {
  values: Object.keys(identPositions).filter((p) => p !== "extern" && p !== "embeddedConstant"),
  types: [...Object.keys(typePositions), "extern"],
  constants: ["embeddedConstant"],
};

export const moduleOf = (name: string, parts: readonly Parts[]): { readonly module: Module; readonly configurable: readonly string[] } => {
  const merged = <T extends { readonly name: string }>(all: readonly T[]): readonly T[] => [...new Map(all.map((x) => [x.name, x])).values()];
  const fns = parts.flatMap((p) => p.fns ?? []);
  return {
    module: {
      ...sessionModule,
      name: ident(name),
      types: merged(parts.flatMap((p) => p.types ?? [])),
      externs: parts.flatMap((p) => p.externs ?? []),
      consts: parts.flatMap((p) => p.consts ?? []),
      fns,
      publicFns: fns.map((f) => f.name),
      ruleSets: [],
      configRules: [],
      vars: [],
      init: { ...sessionModule.init, assigns: [] },
      actions: [],
      invariants: [],
      reaches: [],
      typeAbstractions: [],
      fnAbstractions: [],
      operations: [],
    },
    configurable: parts.flatMap((p) => p.configurable ?? []),
  };
};

export const buildModules = (dir: string, cache: string, outputs: ReadonlyMap<string, ReadonlyMap<string, string>>): string => {
  const [first] = outputs.values();
  const manifest = first?.get("package.blood") ?? "";
  const names = [...outputs.keys()];
  const write = (file: string, content: string): void => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  };
  write("modules/package.blood", manifest);
  write("modules/runtime.blood", first?.get("runtime.blood") ?? "");
  for (const [name, files] of outputs) write(`modules/${name}.blood`, files.get(`${name}.blood`) ?? "");
  write("workspace.blood", `Workspace {\n    members: ["modules", "caller"]\n    toolchain: "${bloodVersion}"\n}\n`);
  write("caller/package.blood", `Package {\n    name: "caller"\n    version: "0.0.0"\n    entry: "zzCaller.main"\n    deps: [Dep { name: "${/name: "([^"]+)"/u.exec(manifest)?.[1]}" }]\n}\n`);
  write("caller/caller.blood", [
    "namespace zzCaller",
    "pub struct Table {\n    unused: u64\n}",
    ...names.map((n) => `impl ${n}.Externs for Table {}`),
    ...names.map((n, i) => `fn use${i}() {\n    match ${n}.Rules.new(Table { unused: 0 }, ${n}.Config.model_checking()) {\n        .Ok(built) => {\n            let _ = built.held_one(saniwa.Int.new(1))\n        }\n        .Err(_) => {}\n    }\n}`),
    `pub fn main() {\n${names.map((_, i) => `    use${i}()`).join("\n")}\n}`,
    "",
  ].join("\n\n"));
  return runBlood(["build", "zzCaller.main", "--dev", "-o", path.join(dir, "caller-binary")], dir, cache);
};
