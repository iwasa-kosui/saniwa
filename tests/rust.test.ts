import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as session from "../generated/typescript/session.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { checkOutDir, repoRoot } from "../src/cli/paths.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { reachableOf } from "../src/emit/implementation/reachable.ts";
import { emitRust } from "../src/emit/rust/emit.ts";
import { emitStorage } from "../src/emit/rust/storage.ts";
import { evaluateExpr, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { Ty } from "../src/ir/ir.ts";
import type { BinaryOp, Expr, FnDef, Module, Ty as TyType, TypeDecl } from "../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../src/ir/name.ts";
import { testMeta } from "./fixtures/provenance.ts";
import { buildHarness, conversionsOf, externTable, httpServer, testStandard } from "./support/rust.ts";
import type { Harness } from "./support/rust.ts";
import { httpKeys, httpScenarios, observeHttp, referenceServer } from "./support/http-cases.ts";
import type { HttpStep } from "./support/http-cases.ts";
import { exchangeShared, writeShared } from "./support/rust-shared.ts";
import { scenarioOf } from "./support/scenario.ts";
import { casesOf, expectedKeys, failed, requestLines, responseKeys } from "./support/wire.ts";
import type { Case } from "./support/wire.ts";

const rustDir = path.join(repoRoot, "generated", "rust");
const workDir = path.join(checkOutDir, `rust-${process.pid}`);
const buildTimeout = 300_000;
// ほかの処理と CPU を分け合っても、子プロセスの実行が時間切れにならないようにする
vi.setConfig({ testTimeout: 60_000 });

const emitted = (m: Module, configurable: readonly string[] = implementationOptions.configurable) => emitRust(m, { ...implementationOptions, configurable });
const outputOf = (m: Module) => {
  const r = emitted(m);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value;
};
const implementationOf = (m: Module): Module => {
  const r = lowerActions(m, implementationOptions);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value.module;
};
const { files, functions, omittedFunctions, operations } = outputOf(sessionModule);
const model = implementationOf(sessionModule);
const typesOf = (m: Module): readonly string[] => [...reachableOf(m).types];
const harnessFor = (name: string, crate: string, m: Module, fns: readonly string[]): Harness =>
  buildHarness(path.join(workDir, name), crate, conversionsOf(m, { functions: fns, types: typesOf(m), configurable: implementationOptions.configurable }), externTable(m, []));

const samples = 1000;
const cases: readonly Case[] = [...casesOf(model, functions, samples), ...scenarioOf(model)];
const expected = expectedKeys(model, cases);
const onlyOf = (name: string, keys: readonly string[], all: readonly Case[] = cases): readonly string[] => keys.filter((_, i) => all[i]?.fn === name);

let harness: Harness;
let actual: readonly string[] = [];
const ask = (requests: readonly object[]): readonly string[] =>
  harness.run(requests.map((r) => `${JSON.stringify(r)}\n`).join("")).split("\n").filter((l) => l !== "");

beforeAll(() => {
  harness = harnessFor("harness", rustDir, model, functions);
  actual = responseKeys(harness.run(externTable(model, cases) + requestLines(cases)));
}, buildTimeout);
afterAll(() => fs.rmSync(workDir, { recursive: true, force: true }));

const filesIn = (dir: string): readonly string[] =>
  fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)))
    .filter((name) => !name.startsWith("target/"));

describe("Rust の生成物", () => {
  it("コミット済みの generated/rust と一致する", () => {
    expect(filesIn(rustDir).toSorted()).toEqual([...files.keys()].toSorted());
    for (const [name, content] of files) expect(fs.readFileSync(path.join(rustDir, name), "utf8"), name).toBe(content);
  });

  it("検査用の履歴だけに使う関数を除き、すべての関数を含む", () => {
    expect(omittedFunctions).toEqual(["doneOf", "authenticatedOf", "eventsOf", "issuanceOf", "grantOf"]);
    expect(operations).toEqual(sessionModule.actions.filter((x) => x.attacker !== true).map((x) => x.name as string).filter((name) => name !== "tick"));
    expect([...functions, ...omittedFunctions].toSorted()).toEqual(model.fns.map((f) => f.name as string).toSorted());
  });

  it("コンパイラの警告が無い", () => {
    expect(harness.log).toContain("Compiling saniwa-session");
    expect(harness.log).not.toContain("warning");
  });

  it("rustfmt の形式に合う", () => {
    const r = spawnSync("cargo", ["fmt", "--all", "--check"], { cwd: rustDir, encoding: "utf8" });
    expect(r.error, "rustfmt を実行できません").toBeUndefined();
    expect(`${r.stdout}${r.stderr}`).toBe("");
    expect(r.status).toBe(0);
  });

  it("ビルドしても、生成物のディレクトリを変えない", () => {
    expect(filesIn(rustDir).toSorted()).toEqual([...files.keys()].toSorted());
    expect(fs.readFileSync(path.join(rustDir, "Cargo.lock"), "utf8")).toBe(files.get("Cargo.lock"));
  });
});

describe("参照の評価器との差分テスト", () => {
  it("すべての依頼に1つずつ答える", () => {
    expect(actual).toHaveLength(cases.length);
  });

  it.each(functions)("%s は、参照の評価器と同じ結果を返す", (name) => {
    const results = onlyOf(name, expected);
    expect(onlyOf(name, actual)).toEqual(results);
    expect(results.filter((x) => x !== failed).length, "評価に成功した入力").toBeGreaterThan(samples / 4);
    if (model.fns.some((f) => f.name === name && f.params.length > 0)) expect(new Set(results).size, "結果の種類").toBeGreaterThan(1);
  });

  it("埋め込んだ定数と設定の値が、モデルの定数と一致する", () => {
    const fixed = model.consts.filter((c) => c.role === "fixed");
    expect(fixed.length).toBeGreaterThan(0);
    const found = responseKeys(ask(fixed.map((c) => ({ const: c.name }))).join("\n"));
    fixed.forEach((c, i) => {
      const r = evaluateExpr(model, referenceExterns, c.value, new Map());
      if (!r.ok) throw new Error(r.error.message);
      expect(found[i], c.name).toBe(key(r.value));
    });
  });

  it("規則の識別子ごとに、制約と重さを持つ", () => {
    for (const set of model.ruleSets) {
      const found = ask(set.rules.map((r) => ({ definition: set.ids, input: { tag: r.member } }))).map((l): unknown => JSON.parse(l));
      expect(found).toEqual(set.rules.map((r) => [r.constraint.id, r.constraint.title, r.field, r.severity === "violation" ? "Violation" : "Warning"]));
    }
  });

  it("URI のテストベクターで、登録時の規則と解釈の結果が一致する", () => {
    const parsed: { readonly vectors: readonly { readonly input: string }[] } = JSON.parse(
      fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"),
    );
    const inputs = [...new Set(parsed.vectors.map((v) => v.input))];
    expect(inputs.length).toBeGreaterThan(100);
    // 型の構文に合わない文字列は、生成した型の値にならないので、規則に渡せない
    const accepted = inputs.filter((input) => session.RedirectUri.parse(input).kind === "Ok");
    expect(accepted.length).toBeGreaterThan(80);
    const vectors = accepted.flatMap((input): readonly Case[] => [
      { fn: "parseRedirectUri", args: [input] },
      ...["Web", "Native"].map((tag) => ({ fn: "redirectUriFindings", args: [{ kind: "variant", tag } satisfies Value, input] })),
    ]);
    expect(responseKeys(harness.run(externTable(model, vectors) + requestLines(vectors)))).toEqual(expectedKeys(model, vectors));
  });

  it("要素の型の上限より長い prompt の値も、失敗ではなく未知の値として扱う", () => {
    const long: readonly Case[] = [{ fn: "parsePrompt", args: ["a".repeat(40)] }, { fn: "parsePrompt", args: [""] }, { fn: "parsePrompt", args: ["login  none"] }];
    const found = responseKeys(harness.run(requestLines(long)));
    expect(found).toEqual(expectedKeys(model, long));
    expect(found[0]).toBe("Err(UnknownValue)");
  });
});

const ident = (s: string): Ident => {
  const r = Ident.parse(s);
  if (!r.ok) throw new Error(s);
  return r.value;
};
const typeName = (s: string): TypeName => {
  const r = TypeName.parse(s);
  if (!r.ok) throw new Error(s);
  return r.value;
};
const variantName = (s: string): VariantName => {
  const r = VariantName.parse(s);
  if (!r.ok) throw new Error(s);
  return r.value;
};

// 認可の規則に現れない式を使う、試験用の関数
const extraFns = (): readonly FnDef[] => {
  const named = (s: string): TyType => Ty.named(typeName(s));
  const ref = (s: string): Expr => ({ kind: "ref", name: ident(s) });
  const int = (value: number): Expr => ({ kind: "int", value });
  const bin = (op: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: "binary", op, left, right });
  const field = (target: Expr, name: string): Expr => ({ kind: "field", target, name: ident(name) });
  const set = (elem: TyType, ...items: readonly Expr[]): Expr => ({ kind: "setLit", elem, items });
  const letIn = (name: string, value: Expr, body: Expr): Expr => ({ kind: "let", name: ident(name), value, body });
  const quantify = (op: "filter" | "forall" | "exists" | "mapSet", over: Expr, param: string, body: Expr): Expr => ({ kind: "quantify", op, set: over, param: ident(param), body });
  const id = (type: string, value: string): Expr => ({ kind: "strLit", type: typeName(type), value });
  const not = (operand: Expr): Expr => ({ kind: "not", operand });
  const constraint = (name: string, body: Expr): Expr => ({ kind: "constraint", constraint: testMeta(name), body });
  const cond = (c: Expr, whenTrue: Expr, whenFalse: Expr): Expr => ({ kind: "if", cond: c, whenTrue, whenFalse });
  const account = named("AccountId");
  const matchOption = (scrutinee: Expr, inner: TyType, binder: string, some: Expr, none: Expr): Expr => ({
    kind: "match",
    scrutinee,
    scrutineeTy: Ty.option(inner),
    branches: [{ variant: variantName("Some"), binder: ident(binder), body: some }, { variant: variantName("None"), body: none }],
  });
  const fn = (name: string, params: Readonly<Record<string, TyType>>, returns: TyType, body: Expr): FnDef => ({
    name: ident(name),
    summary: `試験用の関数 ${name}`,
    params: Object.entries(params).map(([p, ty]) => ({ name: ident(p), ty })),
    returns,
    body,
  });
  const hosts = Ty.list(named("HostLabel"));
  const localhost = id("HostLabel", "localhost");
  const listOf = (joined: string): Expr => ({ kind: "split", value: id("UriHost", joined), separator: ".", into: typeName("HostLabel") });
  const accountsOf = (o: Expr): Expr => matchOption(o, account, "chosen", set(account, ref("chosen")), set(account));
  const table = Ty.map(Ty.int, Ty.int);

  return [
    fn("extraFilter", { numbers: Ty.set(Ty.int), limit: Ty.int }, Ty.set(Ty.int), quantify("filter", ref("numbers"), "n", bin("gt", ref("n"), ref("limit")))),
    fn("extraForall", { consents: Ty.set(named("Consent")), client: named("ClientId") }, Ty.bool, quantify("forall", ref("consents"), "c", bin("neq", field(ref("c"), "client"), ref("client")))),
    fn("extraMapSet", { consents: Ty.set(named("Consent")) }, Ty.set(account), quantify("mapSet", ref("consents"), "c", field(ref("c"), "account"))),
    fn("extraMapNumbers", { numbers: Ty.set(Ty.int) }, Ty.set(Ty.int), quantify("mapSet", ref("numbers"), "n", bin("sub", ref("n"), int(2)))),
    fn("extraListFold", { words: hosts }, hosts, {
      kind: "listFold",
      list: ref("words"),
      init: listOf("a.b"),
      acc: ident("found"),
      param: ident("word"),
      body: cond(bin("eq", ref("found"), ref("words")), ref("found"), cond(bin("eq", id("HostLabel", "a"), ref("word")), listOf("localhost.a"), ref("found"))),
    }),
    fn("extraListLiteral", { word: named("HostLabel") }, hosts, { kind: "listLit", elem: named("HostLabel"), items: [ref("word"), localhost, ref("word")] }),
    fn("extraFoldTwice", { numbers: Ty.set(Ty.int) }, Ty.set(Ty.int), {
      kind: "fold",
      set: ref("numbers"),
      init: set(Ty.int),
      acc: ident("found"),
      param: ident("n"),
      body: { kind: "union", left: ref("found"), right: set(Ty.int, bin("add", { kind: "size", set: ref("found") }, int(1)), int(-3), int(1_234_567)) },
    }),
    fn("extraMap", { k: Ty.int, v: Ty.int }, table, {
      kind: "mapPut",
      map: { kind: "mapLit", key: Ty.int, value: Ty.int, entries: [{ key: int(1), value: int(10) }, { key: int(2), value: ref("v") }] },
      key: ref("k"),
      value: { kind: "mapGet", map: { kind: "mapPut", map: { kind: "mapLit", key: Ty.int, value: Ty.int, entries: [] }, key: ref("k"), value: ref("v") }, key: ref("k") },
    }),
    fn("extraMissingKey", { entries: table, k: Ty.int }, Ty.int, { kind: "mapGet", map: ref("entries"), key: ref("k") }),
    fn("extraNames", { struct: account, self: account, split: account, fn: Ty.int }, Ty.set(account), letIn("literal", ref("struct"), letIn("struct", ref("self"), set(account, ref("literal"), ref("struct"), ref("split"))))),
    fn("extraShadow", { hint: Ty.option(account), account }, Ty.option(account), matchOption(ref("hint"), account, "account", letIn("hint", { kind: "none", inner: account }, cond(bin("eq", ref("account"), { kind: "idLit", type: typeName("AccountId"), value: "a1" as never }), ref("hint"), { kind: "some", value: ref("account"), inner: account })), { kind: "some", value: ref("account"), inner: account })),
    fn("extraArithmetic", { a: Ty.int, b: Ty.int }, Ty.bool, bin("implies", bin("eq", bin("add", bin("sub", ref("a"), ref("b")), ref("b")), ref("a")), not(bin("lt", ref("a"), bin("sub", ref("b"), int(1)))))),
    fn("extraMoved", { req: named("AuthRequest") }, named("AuthRequest"), letIn(
      "changed",
      { kind: "with", target: ref("req"), updates: [{ name: ident("maxAge"), value: { kind: "none", inner: named("Duration") } }] },
      { kind: "with", target: ref("req"), updates: [{ name: ident("browser"), value: field(ref("changed"), "browser") }, { name: ident("state"), value: field(ref("changed"), "state") }, { name: ident("maxAge"), value: field(ref("changed"), "maxAge") }] },
    )),
    fn("extraBranchingReceiver", { one: Ty.option(account), other: Ty.option(account), wanted: account }, Ty.bool, {
      kind: "contains",
      set: cond(constraint("branching", bin("eq", ref("one"), ref("other"))), accountsOf(ref("one")), { kind: "union", left: accountsOf(ref("one")), right: accountsOf(ref("other")) }),
      item: ref("wanted"),
    }),
    fn("extraConstants", { host: named("UriHost"), hostSet: Ty.set(named("UriHost")) }, Ty.set(named("UriHost")), letIn(
      "known",
      ref("loopbackHosts"),
      cond(constraint("constants", bin("eq", ref("loopbackHosts"), ref("hostSet"))), ref("known"), { kind: "exclude", left: { kind: "union", left: ref("known"), right: ref("hostSet") }, right: set(named("UriHost"), ref("host")) }),
    )),
    fn("extraNestedConstraints", { a: Ty.bool, b: Ty.bool, c: Ty.bool }, Ty.bool, not(bin("or", constraint("nestedFirst", bin("and", ref("a"), constraint("nestedSecond", ref("b")))), bin("implies", ref("c"), constraint("nestedThird", not(not(ref("a")))))))),
    fn("extraResult", { given: Ty.result(account, named("Refusal")) }, Ty.result(account, named("Refusal")), letIn(
      "fallback",
      { kind: "err", value: { kind: "enumLit", type: typeName("Refusal"), member: variantName("NotPending") }, okTy: account, errTy: named("Refusal") },
      cond(bin("eq", ref("given"), ref("fallback")), { kind: "ok", value: { kind: "idLit", type: typeName("AccountId"), value: "a2" as never }, okTy: account, errTy: named("Refusal") }, ref("given")),
    )),
  ];
};

describe("差分テストの感度", () => {
  const extras = extraFns();
  const extended: Module = { ...sessionModule, fns: [...sessionModule.fns, ...extras], publicFns: [...sessionModule.publicFns, ...extras.map((f) => f.name)] };
  const lowered = implementationOf(extended);
  const extraNames = extras.map((f) => f.name as string);
  const extraCases = casesOf(lowered, extraNames, 300);
  const fewCases = [...casesOf(model, functions, 200), ...scenarioOf(model)];
  const all = [...fewCases, ...extraCases];
  const allExpected = expectedKeys(lowered, all);
  const input = externTable(lowered, all) + requestLines(all);

  // 故障を実行時に選べるようにして、1回のビルドですべて試す
  const breakages: readonly (readonly [string, "collections" | "runtime" | "session", string, (n: number) => string])[] = [
    ["和集合が右側を捨てる", "collections", "self.0.changed(other.iter().map(|item| (item.clone(), Some(()))))", (n) => `self.0.changed(if crate::runtime::fault(${n}) { self } else { other }.iter().map(|item| (item.clone(), Some(()))))`],
    ["差集合が何も除かない", "collections", "self.0.changed(other.iter().map(|item| (item.clone(), None)))", (n) => `self.0.changed(other.iter().take(if crate::runtime::fault(${n}) { 0 } else { usize::MAX }).map(|item| (item.clone(), None)))`],
    ["列の畳み込みが最初の要素を飛ばす", "session", 'split(raw.as_str(), " ", PromptToken).iter()', (n) => `split(raw.as_str(), " ", PromptToken).iter().skip(usize::from(crate::runtime::fault(${n})))`],
    ["集合の畳み込みが最初の要素を飛ばす", "session", "registration.redirect_uris.iter()", (n) => `registration.redirect_uris.iter().skip(usize::from(crate::runtime::fault(${n})))`],
    ["文字列の分割が最初の要素だけを返す", "runtime", "text.split(separator)", (n) => `text.split(separator).take(if fault(${n}) { 1 } else { usize::MAX })`],
    ["加算を間違える", "runtime", "Self::new(self.0 + other.0)", (n) => `Self::new(self.0 + other.0 + i64::from(fault(${n})))`],
    ["Map への追加が既存の値を残す", "collections", "Self(self.0.changed([(key, Some(value))]))", (n) => `if crate::runtime::fault(${n}) && self.contains_key(&key) { self.clone() } else { Self(self.0.changed([(key, Some(value))])) }`],
    ["Map が値を取り違える", "collections", "match self.get(key) {", (n) => `match if crate::runtime::fault(${n}) { self.iter().next().map(|(_, value)| value) } else { self.get(key) } {`],
    ["Map が無いキーに気づかない", "collections", 'None => panic!("Map にキーがありません"),', (n) => `None if crate::runtime::fault(${n}) && !self.is_empty() => self.iter().next().unwrap().1,\n            None => panic!("Map にキーがありません"),`],
    ["集合が要素の有無を取り違える", "collections", "self.0.find(item).is_some()", (n) => `self.0.find(item).is_some() || (crate::runtime::fault(${n}) && !self.is_empty())`],
  ];
  const faultSource = '\npub fn fault(number: usize) -> bool {\n    static CHOSEN: std::sync::LazyLock<Option<String>> = std::sync::LazyLock::new(|| std::env::var("SANIWA_FAULT").ok());\n    CHOSEN.as_deref() == Some(number.to_string().as_str())\n}\n';

  let breakable: Harness;
  beforeAll(() => {
    const crate = path.join(workDir, "breakable-crate");
    const sources = new Map(outputOf(extended).files);
    breakages.forEach(([label, file, before, after], i) => {
      const name = `src/${file}.rs`;
      const source = sources.get(name) ?? "";
      if (source.split(before).length !== 2) throw new Error(`${label}: 置き換える箇所が1つに決まりません`);
      sources.set(name, source.replace(before, () => after(i + 1)));
    });
    sources.set("src/runtime.rs", `${sources.get("src/runtime.rs") ?? ""}${faultSource}`);
    for (const [name, content] of sources) {
      fs.mkdirSync(path.dirname(path.join(crate, name)), { recursive: true });
      fs.writeFileSync(path.join(crate, name), content);
    }
    breakable = harnessFor("breakable", crate, lowered, [...functions, ...extraNames]);
  }, buildTimeout);

  it("故障を選ばなければ、認可の規則に現れない式を含めて、参照の評価器と一致する", () => {
    const found = responseKeys(breakable.run(input));
    for (const name of [...functions, ...extraNames]) expect(onlyOf(name, found, all), name).toEqual(onlyOf(name, allExpected, all));
    for (const name of extraNames) expect(new Set(onlyOf(name, allExpected, all)).size, name).toBeGreaterThan(1);
    expect(breakable.log).not.toContain("warning");
    expect(responseKeys(breakable.run(input, 0, true)), "参照した要素だけを読み込む集合と Map").toEqual(allExpected);
  });

  it.each(breakages.map(([label], i) => [label, i + 1] as const))("ランタイムの故障を検出する: %s", (label, fault) => {
    const found = responseKeys(breakable.run(input, fault));
    // 認可の規則は、引く前にキーの有無を確かめる。無いキーを引く故障だけは、追加した関数で検出する
    const detected = (label === "Map が無いキーに気づかない" ? extraNames : functions).filter((name) => all.some((c, i) => c.fn === name && found[i] !== allExpected[i]));
    expect(detected.length).toBeGreaterThan(0);
  });

  const fnText = (m: Module, name: string): string => JSON.stringify(m.fns.find((f) => f.name === name));
  const changedIn = (mutated: Module): readonly string[] =>
    JSON.stringify(mutated.consts) === JSON.stringify(model.consts) ? functions.filter((name) => fnText(mutated, name) !== fnText(model, name)) : functions;

  it.each(mutants.map((x) => [x.name, x] as const))("モデルの変異 %s を、差分として検出する", (_name, mutant) => {
    const mutated = implementationOf(mutant.apply(sessionModule));
    const changed = new Set(changedIn(mutated));
    const indexes = cases.flatMap((c, i) => (changed.has(c.fn) ? [i] : []));
    const found = indexes.some((i) => expectedKeys(mutated, cases.slice(i, i + 1))[0] !== actual[i]);
    expect(found).toBe(true);
  });
});

describe("制約つきの型", () => {
  const accepts = (type: string, inputs: readonly unknown[]): readonly boolean[] =>
    ask(inputs.map((input) => ({ parse: type, input }))).map((l) => {
      const r: { readonly ok?: boolean } = JSON.parse(l);
      if (r.ok === undefined) throw new Error(l);
      return r.ok;
    });

  it("文字列とバイト列の型は、静的検査と同じ値だけを受け入れる", () => {
    const texts = ["", "a", "a".repeat(16), "a".repeat(17), "A-_".repeat(15), "a".repeat(43), "a".repeat(44), "a".repeat(64), "a".repeat(65), "~".repeat(43), "a".repeat(128), "a".repeat(129), "a".repeat(256), "a".repeat(257), "あ", "a\n", "\x7f", "a b", "\x1f", "\u{1f600}"];
    const hexes = [0, 1, 31, 32, 33].map((n) => "0a".repeat(n));
    const checked = model.types.filter((d) => (d.kind === "string" || d.kind === "bytes") && typesOf(model).includes(d.name));
    expect(checked.length).toBeGreaterThan(7);
    for (const d of checked) {
      const inputs = d.kind === "bytes" ? hexes : texts;
      const wire = d.kind === "bytes" ? inputs.map((bytes) => ({ bytes })) : inputs;
      expect(accepts(d.name, wire), d.name).toEqual(inputs.map((x) => describeConstraintViolation(d, x) === undefined));
    }
  });

  it("URI、期間、ID の型は、TypeScript の実装と同じ値だけを受け入れる", () => {
    const same = (type: string, parser: { readonly parse: (input: unknown) => { readonly kind: string } }, inputs: readonly unknown[]): void => {
      const wanted = inputs.map((x) => parser.parse(x).kind === "Ok");
      expect(new Set(wanted).size, type).toBe(2);
      expect(accepts(type, inputs), type).toEqual(wanted);
    };
    const vectors: { readonly vectors: readonly { readonly input: string }[] } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"));
    const uris = ["https://client.example/callback", "com.example.app:/callback", "http://[::1]:80/a?b=%20#c", "", "/callback", "1a:/x", ":", "a:", "https://a/ b", "https://a/%zz", "https://a/%2", "https://a/%", "https://あ/", "a\n:/"];
    same("RedirectUri", session.RedirectUri, [...uris, ...vectors.vectors.map((v) => v.input)]);
    same("Duration", session.Duration, [-1, 0, 1, 86400, 86401, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1]);
    same("ClientId", session.ClientId, ["", "c1", "あ"]);
  });

  it("加算と減算の結果が安全な整数の範囲を超えれば失敗する", () => {
    const max = Number.MAX_SAFE_INTEGER;
    const state: Value = { kind: "variant", tag: "Issued", payload: "k1" };
    const none: Value = { kind: "variant", tag: "None" };
    const empty: Value = { kind: "set", items: [] };
    const req: Value = { kind: "record", fields: { browser: "b1", client: "c1", redirectUri: "a:", scopes: { kind: "set", items: ["openid"] }, prompts: empty, maxAge: none, idTokenHint: none, codeChallenge: none, nonce: none, clientState: none, state } };
    const pending: Value = { kind: "record", fields: { selected: { kind: "variant", tag: "Some", payload: "a1" }, done: empty, authenticated: none } };
    const ctx: Value = {
      kind: "record",
      fields: { accounts: empty, session: { kind: "map", entries: [["a1", 0]] }, consents: { kind: "set", items: [{ kind: "record", fields: { account: "a1", client: "c1", scope: "openid" } }] } },
    };
    // code の有効期限は now に2秒を足した時刻になる
    const at = (now: number): string => harness.run(requestLines([{ fn: "authorize", args: [req, pending, ctx, now] }]));
    expect(at(max - 2)).toContain(`"expiresAt":${max}`);
    expect(at(max - 1)).toContain("安全な整数ではありません");
  });

  it("Map に無いキーを引けば、理由を示して失敗する", () => {
    const none: Value = { kind: "variant", tag: "None" };
    const found = harness.run(requestLines([{ fn: "logoutAccount", args: [{ kind: "map", entries: [] }, "a1"] }]));
    expect(responseKeys(found)).toEqual(["[]"]);
    const authentication: Value = { kind: "variant", tag: "Some", payload: { kind: "record", fields: { account: "a1", at: 0 } } };
    expect(responseKeys(harness.run(requestLines([{ fn: "authenticatedInRequest", args: [authentication, "a1", { kind: "map", entries: [] }] }, { fn: "hintMismatch", args: [none, "a1"] }])))).toEqual(["false", "false"]);
  });
});

describe("標準プラグインと実行層", () => {
  let result: ReturnType<typeof testStandard>;
  const shared = path.join(workDir, "shared");
  beforeAll(async () => {
    await writeShared(shared, model, typeName("SessionState"));
    const parsed: { readonly vectors: Parameters<typeof testStandard>[2] } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"));
    result = testStandard(path.join(workDir, "standard"), files, parsed.vectors, shared);
  }, buildTimeout);

  const titles: Readonly<Record<string, string>> = {
    computes_the_rfc_7636_challenge: "S256 を、RFC 7636 の例と同じ値に計算する",
    interprets_every_uri_vector: "URI の解釈が、契約のテストベクターとすべて一致する",
    makes_unique_ids_and_tells_the_time: "識別子は重複せず、時計は現在の秒を返す",
    a_new_browser_gets_an_active_token: "初めて来たブラウザが、ログインと同意を経てコードを交換できる",
    concurrent_exchanges_apply_only_once: "10のスレッドが同じコードを同時に交換しても、成功は1回だけで、再提示がトークンを失効させる",
    failed_operations_keep_the_state: "失敗した操作は、状態を変えない",
    expired_codes_are_refused: "時計が進み、有効期間を過ぎたコードは交換できない",
    a_panic_does_not_break_the_store: "操作の途中で panic しても、保存先は前の状態のまま使える",
    invalid_configurations_are_rejected: "条件に反する設定値では起動しない",
    secrets_are_never_printed: "秘密の値を、デバッグの出力とエラーに出さない",
    secrets_are_equal_only_when_every_character_matches: "秘密は、すべての文字が同じときだけ一致する",
    types_with_secrets_have_no_order: "秘密を含む型は順序を持たず、集合の要素にできない",
    partial_collections_behave_like_whole_ones: "参照した要素だけを読み込む集合と Map は、全体を持つものと同じ結果になる",
    long_chains_of_entries_are_freed_without_recursion: "多くの要素を1つずつ読み込んでも、解放でスタックを使い切らない",
    random_operations_match_the_memory_store: "操作の列をランダムに実行しても、状態を丸ごと持つ保存先と、結果も状態も一致する",
    only_the_referenced_entries_are_read_and_written: "どの操作も、表をまるごと読まず、変わった要素だけを書く",
    failures_roll_back_every_write: "読み書きのどこで失敗しても、失敗を返して書き込みをすべて取り消し、次の操作を続けられる",
    a_panic_rolls_back_and_releases_the_connection: "規則の途中で panic しても、書き込みを取り消し、接続を返す",
    replacing_a_whole_table_removes_the_other_entries: "表をまるごと置き換えれば、残さない要素を除く",
    a_state_kept_after_the_operation_refuses_new_reads: "操作の後に残した状態で、読み込んでいない要素を参照すれば、無いと答えずに失敗する",
    a_state_kept_from_a_failed_operation_does_not_hold_the_connection: "失敗した操作の状態が残っていても、接続を占有しない",
    concurrent_exchanges_in_a_file_apply_only_once: "10のスレッドが、1つか2つの接続から同じコードを同時に交換しても、成功は1回だけになる",
    malformed_stored_values_are_rejected: "壊れた値を読まずに失敗する",
    encodes_exactly_like_typescript: "保存する文字列が、TypeScript の実装と完全に一致する",
    shares_a_file_with_typescript: "TypeScript が書いた SQLite のファイルを読む",
    a_code_flow_runs_from_discovery_to_the_id_token: "ソケット越しに、メタデータの取得から、ID Token の署名の検証まで通る",
    a_known_browser_gets_a_code_without_a_screen: "2回目の認可リクエストは、画面を出さずにコードを返す。Cookie を読めないか、ログアウトしていれば返さない",
    a_large_body_is_refused: "本文が上限を超えれば 413 を返す",
    an_unknown_destination_is_never_redirected_to: "client_id か redirect_uri が無いか、重複するか、登録と違えば、リダイレクトしない",
    wrong_parameters_return_the_matching_error: "認可リクエストのパラメーターの誤りを、対応するエラーで返す",
    repeated_and_unreadable_parameters_are_refused: "重複したパラメーターと、読めないパラメーターを拒否する",
    unknown_and_empty_parameters_are_ignored: "知らないパラメーターと値の無いパラメーターを無視し、上限を超える max_age も受け付ける",
    the_query_of_the_redirect_uri_is_kept: "redirect_uri にあるクエリを残す",
    a_posted_request_becomes_a_get: "POST の認可リクエストは、同じパラメーターの GET に変える",
    an_id_token_hint_names_the_expected_account: "id_token_hint のアカウントと異なるログインを拒否し、ほかの鍵で署名した値を拒否する",
    only_the_browser_that_started_can_act: "画面の操作は、認可リクエストを始めたブラウザだけが行える",
    accounts_can_be_registered_and_selected: "画面から、アカウントの登録と選択を行える",
    every_client_authentication_failure_is_invalid_client: "クライアントの認証の失敗は、どの方法でも 401 と invalid_client にする",
    malformed_token_requests_are_refused: "トークンリクエストの形式の誤りと、対応しない grant_type を拒否する",
    basic_credentials_are_form_decoded: "Basic の識別子と秘密を、form の符号化で復号する",
    authorization_is_read_like_the_reference: "2つ目の Authorization と、Base64 の余った文字を、TypeScript の実装と同じく無視する",
    the_host_provides_only_the_consented_claims: "UserInfo は、同意した範囲のクレームだけを host に求めて返す。アカウントが無ければ 401 を、読めなければ 500 を返す",
    stored_values_have_no_plain_secrets: "認可コード、アクセストークン、Cookie の値、client_secret を、平文で残さない",
    a_new_client_secret_is_registered_by_its_digest: "新しい client_secret は毎回異なり、登録に使うダイジェストが付く",
    failures_reveal_neither_secrets_nor_reasons: "失敗の応答と記録に、秘密も理由も出さない",
    unknown_paths_and_methods_are_refused_without_details: "知らないパスには 404 を、対応しないメソッドには 405 を返す",
    a_raw_target_keeps_the_number_sign: "リクエストターゲットに # があれば、残したまま読む",
    a_broken_handler_becomes_an_internal_server_error: "応答を作る処理が panic するか、送れない応答を返せば、500 を返して記録する",
    published_keys_have_no_private_values: "公開する鍵の組に、秘密の値を含めない",
    a_retired_key_still_verifies: "鍵を替えても、前の鍵で署名した ID Token を検証できる",
    tampered_tokens_are_refused: "改ざんした JWT と、alg や crit を変えた JWT を拒否する",
    unusable_keys_are_refused: "短い鍵、RSA でない鍵、公開鍵では起動しない。壊れた公開鍵を読まない",
    the_metadata_path_follows_the_issuer: "発行者とエンドポイントにパスがあれば、メタデータのパスもそれに従う",
    an_inconsistent_setup_does_not_start: "パスが重なるエンドポイントと、公開しないアルゴリズムでは起動しない",
  };

  it.each(Object.entries(titles).map(([name, title]) => [title, name] as const))("%s", (_title, name) => {
    expect(result.log).toContain(`test ${name} ... ok`);
  });

  it("Rust が書いた SQLite のファイルを、TypeScript が読み、互いの再提示を検出する", async () => {
    expect(await exchangeShared(shared, "rust")).toEqual(["Applied", "AppliedWithError"]);
    expect(await exchangeShared(shared, "typescript")).toEqual(["AppliedWithError", "AppliedWithError"]);
  });

  it("生のリクエストの表に、TypeScript のサーバーと同じ状態コード、ヘッダー、本文を返す", async () => {
    const keys = httpKeys();
    const [reference, rust] = [await referenceServer(keys), await httpServer(path.join(workDir, "standard"), keys)];
    try {
      // hyper は、構文に反する # とその後を、リクエストターゲットから捨てる。プラグインに渡ったときの扱いは、Rust の試験で確かめる
      const isDropped = (step: HttpStep): boolean => step.target.includes("#");
      const scenarios = httpScenarios.map((x) => ({ ...x, steps: x.steps.filter((given) => !isDropped(given)) }));
      expect(httpScenarios.flatMap((x) => x.steps.filter(isDropped)).map((x) => x.name)).toEqual(["# を残す", "無いパス /jwks#x"]);
      expect(await observeHttp(rust.port, keys, scenarios)).toEqual(await observeHttp(reference.port, keys, scenarios));
    } finally {
      await Promise.all([reference.close(), rust.close()]);
    }
  });

  it("警告が無く、ここに挙げた試験だけがすべて成功する", () => {
    expect(result.log).not.toContain("warning");
    expect([...result.log.matchAll(/^test (\w+) \.\.\. /gmu)].map(([, name]) => name).toSorted()).toEqual(Object.keys(titles).toSorted());
    expect(result.status, result.log).toBe(0);
  });

  it("規則のクレートは、ほかのクレートに依存しない", () => {
    expect(files.get("Cargo.toml")).not.toContain("dependencies");
    expect(files.get("standard/Cargo.toml")).toContain('saniwa-session = { path = ".." }');
  });
});

describe("生成できないもの", () => {
  const withBody = (name: string, body: Expr): Module => ({ ...sessionModule, fns: sessionModule.fns.map((f) => (f.name === name ? { ...f, body } : f)) });
  const reasons = (m: Module, configurable?: readonly string[]): string => {
    const r = emitted(m, configurable);
    return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
  };

  it("検査だけで使う代表値と、検査のために選ぶ定数と、状態変数を参照すれば失敗する", () => {
    const exists: Expr = { kind: "quantify", op: "exists", set: { kind: "representatives", type: typeName("RedirectUri") }, param: ident("candidate"), body: { kind: "bool", value: true } };
    expect(reasons(withBody("uriExactMatch", exists))).toContain("関数 uriExactMatch: 型 RedirectUri の代表値の集合");
    const ref = (name: string): Expr => ({ kind: "binary", op: "eq", left: { kind: "ref", name: ident(name) }, right: { kind: "int", value: 1 } });
    expect(reasons(withBody("uriExactMatch", ref("maxTime")))).toContain("定数 maxTime");
    expect(reasons(withBody("uriExactMatch", ref("clock")))).toContain("名前 clock を参照できません");
  });

  it("モデルに無い設定の名前と、規則の定義の欠落で失敗する", () => {
    expect(reasons(sessionModule, ["missing"])).toContain("設定 missing");
    expect(reasons({ ...sessionModule, ruleSets: sessionModule.ruleSets.slice(1) })).toMatch(/規則 RegistrationRule\.\w+: 定義が 0 件/u);
  });

  it("定数の値が関数や設定を参照すれば失敗する", () => {
    const withConst = (value: Expr): Module => ({ ...sessionModule, consts: sessionModule.consts.map((c) => (c.name === "loopbackHosts" ? { ...c, value } : c)) });
    expect(reasons(withConst({ kind: "call", fn: ident("isUsed"), args: [] }))).toContain("定数 loopbackHosts: 定数の値が関数 isUsed を呼び出しています");
    expect(reasons(withConst({ kind: "ref", name: ident("codeLifetime") }))).toContain("定数 loopbackHosts: 定数の値が、配備ごとに変わる設定 codeLifetime を参照しています");
  });

  it("秘密を含む値をまとめて比較するか、集合の要素にするか、分割すれば失敗する", () => {
    const target = sessionModule.fns.find((f) => f.name === "credentialsMatch");
    const [, registered] = target?.params ?? [];
    if (registered === undefined) throw new Error("引数がありません");
    const value: Expr = { kind: "ref", name: registered.name };
    expect(reasons(withBody("credentialsMatch", { kind: "binary", op: "eq", left: value, right: value }))).toContain("秘密を含む値を、まとめて比較しています");
    expect(reasons(withBody("credentialsMatch", { kind: "contains", set: { kind: "setLit", elem: registered.ty, items: [value] }, item: value }))).toContain("集合の要素か Map のキー");
    const secret: Expr = { kind: "strLit", type: typeName("ClientSecret"), value: "a b" };
    const split: Expr = { kind: "split", value: secret, separator: " ", into: typeName("HostLabel") };
    expect(reasons(withBody("credentialsMatch", { kind: "binary", op: "eq", left: split, right: split }))).toContain("関数 credentialsMatch: 秘密の文字列を分割しています");
    const secrets = Ty.set(Ty.named(typeName("ClientSecret")));
    const consts = sessionModule.consts.map((c) => (c.name === "codeLifetime" ? { ...c, ty: secrets, value: { kind: "setLit", elem: secrets.kind === "set" ? secrets.elem : secrets, items: [] } satisfies Expr } : c));
    expect(reasons({ ...sessionModule, consts })).toContain("型 ClientSecret: 秘密を含む値を、集合の要素か Map のキーにしています");
  });

  it("保存できない値を状態に置くか、表に置かない状態変数を操作が変えれば失敗する", () => {
    // 状態にある型を秘密にすると、保存より前の検査でも失敗するので、保存の定義だけを作る
    const lowered = lowerActions(sessionModule, implementationOptions);
    if (!lowered.ok) throw new Error("変換に失敗しました");
    const types = lowered.value.module.types.map((t): TypeDecl => (t.name === "CodeChallenge" && t.kind === "string" ? { ...t, secret: true } : t));
    const secret = emitStorage({ ...lowered.value, module: { ...lowered.value.module, types } }, { crateName: "saniwa_session" });
    expect(secret.ok ? [] : secret.error.map((e) => e.reason)).toEqual(["秘密の値は、平文で保存できないため、状態に置けません"]);
    const listed: Module = { ...sessionModule, types: sessionModule.types.map((t) => (t.name === "Consent" && t.kind === "record" ? { ...t, fields: [...t.fields, { name: ident("words"), ty: Ty.list(Ty.int) }] } : t)) };
    expect(reasons(listed)).toContain("型 List[Int]: 状態に保存する値に変換できません");
    const changed: Module = {
      ...sessionModule,
      actions: sessionModule.actions.map((a) => (a.name === "logoutAction" ? { ...a, steps: [...a.steps, { kind: "assign", variable: ident("settings"), value: { kind: "ref", name: ident("settings") } }] } : a)),
    };
    expect(reasons(changed)).toContain("状態変数 settings: 操作 logoutAction が変えるので、集合か Map にしなければ保存できません");
  });

  it("標準の部品が無いか、宣言した型に合わない外部関数があれば失敗する", () => {
    const withExtern = (name: string, change: Partial<Module["externs"][number]>): Module => ({ ...sessionModule, externs: sessionModule.externs.map((x) => (x.name === name ? { ...x, ...change } : x)) });
    const runtime = (s: string) => s as Module["externs"][number]["runtime"];
    expect(reasons(withExtern("sha256", { runtime: runtime("std.unknown") }))).toContain("外部関数 sha256: 標準の部品 std.unknown がありません");
    expect(reasons(withExtern("sha256", { runtime: runtime("std.ascii") }))).toContain("外部関数 sha256: 標準の部品 std.ascii に、宣言した引数を渡せません");
    expect(reasons(withExtern("sha256", { runtime: runtime("std.base64url") }))).toContain("外部関数 sha256: 標準の部品の結果を、宣言した型 Digest に変換できません");
    expect(reasons(withExtern("asciiBytes", { runtime: runtime("std.uri.parse") }))).toContain("外部関数 asciiBytes: 失敗の有無が、標準の部品と異なります");
  });

  it("型と関数の名前が、生成物の使う名前と重なれば失敗する", () => {
    for (const name of ["Vec", "Rules", "ParseError", "Option"]) {
      expect(reasons({ ...sessionModule, types: [...sessionModule.types, { kind: "id", name: typeName(name) }] }), name).toContain(`型 ${name}: 生成物が使う名前と重なっています`);
    }
    const [first] = sessionModule.fns;
    if (first === undefined) throw new Error("関数がありません");
    for (const name of ["new", "config"]) expect(reasons({ ...sessionModule, fns: [...sessionModule.fns, { ...first, name: ident(name) }] })).toContain(`名前 ${name}: 生成物が使う名前と重なっています`);
  });
});
