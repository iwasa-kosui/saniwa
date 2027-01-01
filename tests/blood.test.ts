import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as session from "../generated/typescript/session.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { genImplementation, implementationDir, implementations } from "../src/cli/implementations.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { checkOutDir } from "../src/cli/paths.ts";
import { emitBlood } from "../src/emit/blood/emit.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { reachableOf } from "../src/emit/implementation/reachable.ts";
import { evaluateExpr, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { Ty } from "../src/ir/ir.ts";
import type { BinaryOp, Expr, FnDef, Module, Ty as TyType, TypeDecl } from "../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../src/ir/name.ts";
import { testMeta } from "./fixtures/provenance.ts";
import { authenticationContextCases, withoutAuthenticationContext } from "./support/authentication-context.ts";
import { buildModules, grouped, identPositions, moduleOf, nameTable, positions } from "./support/blood-names.ts";
import { buildHarness, conversionsOf, runBlood } from "./support/blood.ts";
import { listCases, listFns, listTypes } from "./support/lists.ts";
import type { Harness, Mode, Settings } from "./support/blood.ts";
import { clientDocumentScenario, clientIdentifierVectors } from "./support/client-document-scenario.ts";
import { formatModule, formatProbes } from "./support/format-types.ts";
import { maxAgeBoundary } from "./support/max-age-boundary.ts";
import { oauthScopeCases } from "./support/oauth-scope-cases.ts";
import { responseScenarioOf } from "./support/response-scenario.ts";
import { scenarioOf } from "./support/scenario.ts";
import { boundariesOf, lengthVectorsOf } from "./support/string-lengths.ts";
import { textModule, textProbesOf, textTypeNames, textVectors } from "./support/text-types.ts";
import { casesOf, expectedKeys, failed, responseKeys } from "./support/wire.ts";
import type { Case } from "./support/wire.ts";
import { userInfoCases } from "./support/user-info-cases.ts";

const bloodDir = implementationDir(implementations.blood);
const workDir = path.join(checkOutDir, `blood-${process.pid}`);
const cache = fs.mkdtempSync(path.join(os.tmpdir(), "saniwa-blood-"));
const buildTimeout = 600_000;
vi.setConfig({ testTimeout: 300_000 });

const emitted = (m: Module, configurable: readonly string[] = implementationOptions.configurable) => emitBlood(m, { ...implementationOptions, configurable });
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
const harnessFor = (name: string, sources: ReadonlyMap<string, string>, m: Module, fns: readonly string[], mode: Mode = "dev"): Harness =>
  buildHarness(
    path.join(workDir, name),
    cache,
    sources,
    m,
    conversionsOf(m, { functions: fns, types: typesOf(m), configurable: implementationOptions.configurable }),
    mode,
  );

const samples = 1000;
const cases: readonly Case[] = [...casesOf(model, functions, samples), ...scenarioOf(model), ...clientDocumentScenario, ...clientIdentifierVectors, ...oauthScopeCases, ...userInfoCases];
const expected = expectedKeys(model, cases);
const onlyOf = (name: string, keys: readonly string[], all: readonly Case[] = cases): readonly string[] => keys.filter((_, i) => all[i]?.fn === name);

const modes = ["dev", "release"] as const;
const harnesses = new Map<Mode, Harness>();
const answers = new Map<Mode, readonly string[]>();
const restarted = new Map<Mode, number>();
const harnessOf = (mode: Mode): Harness => {
  const found = harnesses.get(mode);
  if (found === undefined) throw new Error(`${mode} のビルドがありません`);
  return found;
};
const answersOf = (mode: Mode): readonly string[] => answers.get(mode) ?? [];
const answered = (asked: readonly Case[], settings: Settings = {}, mode: Mode = "dev"): readonly string[] => responseKeys(harnessOf(mode).run(asked, settings));
const ask = (requests: readonly object[]): readonly string[] => harnessOf("dev").ask(requests).split("\n").filter((l) => l !== "");

beforeAll(() => {
  for (const mode of modes) {
    const harness = harnessFor(`harness-${mode}`, files, model, functions, mode);
    harnesses.set(mode, harness);
    answers.set(mode, responseKeys(harness.run(cases)));
    restarted.set(mode, harness.restarts());
  }
}, buildTimeout);
afterAll(() => [workDir, cache].forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

const filesIn = (dir: string): readonly string[] =>
  fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)));

const expectCommitted = (): void => {
  expect(filesIn(bloodDir).toSorted()).toEqual([...files.keys()].toSorted());
  for (const [name, content] of files) expect(fs.readFileSync(path.join(bloodDir, name), "utf8"), name).toBe(content);
};

describe("Blood の生成物", () => {
  it("コミット済みの generated/blood と一致する", expectCommitted);

  it("検査用の履歴だけに使う関数を除き、すべての関数を含む", () => {
    expect(omittedFunctions).toEqual(["doneOf", "authenticatedOf", "eventsOf", "issuanceOf", "grantOf"]);
    expect(operations).toEqual(sessionModule.actions.filter((x) => x.attacker !== true && x.actor === undefined).map((x) => x.name as string).filter((name) => name !== "tick"));
    expect([...functions, ...omittedFunctions].toSorted()).toEqual(model.fns.map((f) => f.name as string).toSorted());
  });

  it("コンパイラと lint の警告が無く、検査しても生成物のディレクトリを変えない", () => {
    expect(runBlood(["check"], bloodDir, cache)).not.toContain("warning");
    expect(runBlood(["lint"], bloodDir, cache)).not.toContain("warning");
    for (const mode of modes) expect(harnessOf(mode).log, mode).not.toContain("warning");
    expectCommitted();
  });

  it("生成し直すと、前の生成だけが作ったファイルを消す", () => {
    const dir = path.join(workDir, "regenerated");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "stale.blood"), "");
    const written = genImplementation(sessionModule, implementations.blood, dir);
    expect(written.ok).toBe(true);
    expect(filesIn(dir).toSorted()).toEqual([...files.keys()].toSorted());
  });
});

describe("操作の応答", () => {
  const scenario = responseScenarioOf(model);
  it("認可の手順の各操作が、定めた応答を返す", () => {
    const found = answered(scenario);
    expect(scenario.map((s, i) => [s.label, found[i]])).toEqual(scenario.map((s) => [s.label, s.expected]));
  });
});

describe("client_id の URL の判定と、文書の検証", () => {
  it("境界の入力で、定めた結果を返す", () => {
    const found = answered(clientDocumentScenario);
    expect(clientDocumentScenario.map((s, i) => [s.label, found[i]])).toEqual(clientDocumentScenario.map((s) => [s.label, s.expected]));
  });
});

describe("86400秒を超える max_age", () => {
  it("認証からの経過時間が max_age を超えたときだけ、認証を求める", () => {
    expect(answered(maxAgeBoundary)).toEqual(maxAgeBoundary.map((c) => key(c.expected)));
  });
});

describe.each(modes)("認証の水準の設定 (--%s)", (mode) => {
  it("値がある場合と無い場合に、参照の評価器と同じ ID Token とメタデータを返す", () => {
    expect(answered(authenticationContextCases, {}, mode)).toEqual(expectedKeys(model, authenticationContextCases));
    expect(answered(authenticationContextCases, { authenticationContext: 0 }, mode))
      .toEqual(expectedKeys(withoutAuthenticationContext(model), authenticationContextCases));
  });

  it("スキームの無い値と 0 を受け付けない", () => {
    const inputs = ["https://op.example/acr/password", "https://op.example/acr#password", "password", "0", ""];
    const found = harnessOf(mode).ask(inputs.map((input) => ({ parse: "AcrValue", input }))).split("\n").filter((l) => l !== "");
    expect(found.map((l) => (JSON.parse(l) as { readonly ok?: boolean }).ok)).toEqual([true, true, false, false, false]);
  });
});

const settingCases: readonly (readonly [string, string, string, readonly number[], readonly number[]])[] = [
  ["ID Token の有効期間", "idTokenLifetime", "idTokenLifetimeAllowed", [1, 86400], [0, 86401]],
  ["認可リクエストの有効期間", "requestLifetime", "requestLifetimeAllowed", [1, 86400], [0, 86401]],
  ["リクエストの Cookie の本数の上限", "requestCookieLimit", "requestCookieLimitAllowed", [2, 49], [-1, 0, 1, 50]],
];

describe.each(settingCases)("%sの設定", (_label, setting, fn, accepted, refused) => {
  const started = (value: number): string => harnessOf("dev").run([{ fn, args: [2] }], { [setting]: value });

  it("範囲の中の値だけを受け付けて起動する", () => {
    for (const ok of accepted) expect(responseKeys(started(ok)), String(ok)).toEqual([key(true)]);
    for (const bad of refused) expect(started(bad), String(bad)).toContain(`設定 ${setting} が条件に反しています`);
  });
});

describe.each(modes)("参照の評価器との差分テスト (--%s)", (mode) => {
  it("すべての依頼に1つずつ答え、trap した入力だけを別のプロセスで続ける", () => {
    expect(answersOf(mode)).toHaveLength(cases.length);
    expect(restarted.get(mode)).toBe(expected.filter((x) => x === failed).length);
    expect(restarted.get(mode)).toBeGreaterThan(0);
  });

  it.each(functions)("%s は、参照の評価器と同じ結果を返す", (name) => {
    const results = onlyOf(name, expected);
    expect(onlyOf(name, answersOf(mode))).toEqual(results);
    expect(results.filter((x) => x !== failed).length, "評価に成功した入力").toBeGreaterThan(samples / 4);
    if (model.fns.some((f) => f.name === name && f.params.length > 0)) expect(new Set(results).size, "結果の種類").toBeGreaterThan(1);
  });
});

describe("参照の評価器と比べる、そのほかの値", () => {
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
      expect(found).toEqual(set.rules.map((r) => ({ ok: [r.constraint.id, r.constraint.title, r.field, r.severity === "violation" ? "Violation" : "Warning"] })));
    }
  });

  it("URI のテストベクターで、登録時の規則と解釈の結果が一致する", () => {
    const parsed: { readonly vectors: readonly { readonly input: string }[] } = JSON.parse(
      fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"),
    );
    const inputs = [...new Set(parsed.vectors.map((v) => v.input))];
    expect(inputs.length).toBeGreaterThan(100);
    const accepted = inputs.filter((input) => session.RedirectUri.parse(input).kind === "Ok");
    expect(accepted.length).toBeGreaterThan(80);
    const vectors = accepted.flatMap((input): readonly Case[] => [
      { fn: "parseRedirectUri", args: [input] },
      ...["Web", "Native"].map((tag) => ({ fn: "redirectUriFindings", args: [{ kind: "variant", tag } satisfies Value, input] })),
    ]);
    expect(answered(vectors)).toEqual(expectedKeys(model, vectors));
  });

  it("要素の型の上限より長い prompt の値も、失敗ではなく未知の値として扱う", () => {
    const long: readonly Case[] = [{ fn: "parsePrompt", args: ["a".repeat(40)] }, { fn: "parsePrompt", args: [""] }, { fn: "parsePrompt", args: ["login  none"] }];
    const found = answered(long);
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

const named = (s: string): TyType => Ty.named(typeName(s));
const ref = (s: string): Expr => ({ kind: "ref", name: ident(s) });
const int = (value: number): Expr => ({ kind: "int", value });
const bool = (value: boolean): Expr => ({ kind: "bool", value });
const bin = (op: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: "binary", op, left, right });
const letIn = (name: string, value: Expr, body: Expr): Expr => ({ kind: "let", name: ident(name), value, body });
const cond = (c: Expr, whenTrue: Expr, whenFalse: Expr): Expr => ({ kind: "if", cond: c, whenTrue, whenFalse });
const fn = (name: string, params: Readonly<Record<string, TyType>>, returns: TyType, body: Expr): FnDef => ({
  name: ident(name),
  summary: `試験用の関数 ${name}`,
  params: Object.entries(params).map(([p, ty]) => ({ name: ident(p), ty })),
  returns,
  body,
});

const literalText = "a$b \"c\" \\ ${d}\n\té\u{1f600}";

const extraFns = (): readonly FnDef[] => {
  const field = (target: Expr, name: string): Expr => ({ kind: "field", target, name: ident(name) });
  const set = (elem: TyType, ...items: readonly Expr[]): Expr => ({ kind: "setLit", elem, items });
  const quantify = (op: "filter" | "forall" | "exists" | "mapSet", over: Expr, param: string, body: Expr): Expr => ({ kind: "quantify", op, set: over, param: ident(param), body });
  const id = (type: string, value: string): Expr => ({ kind: "strLit", type: typeName(type), value });
  const not = (operand: Expr): Expr => ({ kind: "not", operand });
  const constraint = (name: string, body: Expr): Expr => ({ kind: "constraint", constraint: testMeta(name), body });
  const account = named("AccountId");
  const matchOption = (scrutinee: Expr, inner: TyType, binder: string, some: Expr, none: Expr): Expr => ({
    kind: "match",
    scrutinee,
    scrutineeTy: Ty.option(inner),
    branches: [{ variant: variantName("Some"), binder: ident(binder), body: some }, { variant: variantName("None"), body: none }],
  });
  const hosts = Ty.list(named("HostLabel"));
  const localhost = id("HostLabel", "localhost");
  const listOf = (joined: string): Expr => ({ kind: "split", value: id("UriHost", joined), separator: ".", into: typeName("HostLabel") });
  const accountsOf = (o: Expr): Expr => matchOption(o, account, "chosen", set(account, ref("chosen")), set(account));
  const table = Ty.map(Ty.int, Ty.int);
  const refusal = named("Refusal");
  const result = Ty.result(account, refusal);
  const some = (value: Expr): Expr => ({ kind: "some", value, inner: account });
  const ok = (value: Expr): Expr => ({ kind: "ok", value, okTy: account, errTy: refusal });
  const err = (value: Expr): Expr => ({ kind: "err", value, okTy: account, errTy: refusal });
  const literalEquality = (op: "eq" | "neq", suffix: string): readonly FnDef[] => [
    fn(`extraSomeSome${suffix}`, { left: account, right: account }, Ty.bool, bin(op, some(ref("left")), some(ref("right")))),
    fn(`extraSomeVariable${suffix}`, { wanted: account, given: Ty.option(account) }, Ty.bool, bin(op, some(ref("wanted")), ref("given"))),
    fn(`extraOkVariable${suffix}`, { wanted: account, given: result }, Ty.bool, bin(op, ok(ref("wanted")), ref("given"))),
    fn(`extraErrVariable${suffix}`, { wanted: refusal, given: result }, Ty.bool, bin(op, err(ref("wanted")), ref("given"))),
  ];

  return [
    ...listFns,
    ...literalEquality("eq", "Eq"),
    ...literalEquality("neq", "Neq"),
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
    fn("extraAliasedNames", { priv: account, rules: account, saniwa: account, std: account }, Ty.set(account), letIn("r", ref("priv"), set(account, ref("r"), ref("rules"), ref("saniwa"), ref("std")))),
    fn("extraShadow", { hint: Ty.option(account), account }, Ty.option(account), matchOption(ref("hint"), account, "account", letIn("hint", { kind: "none", inner: account }, cond(bin("eq", ref("account"), { kind: "idLit", type: typeName("AccountId"), value: "a1" as never }), ref("hint"), { kind: "some", value: ref("account"), inner: account })), { kind: "some", value: ref("account"), inner: account })),
    fn("extraArithmetic", { a: Ty.int, b: Ty.int }, Ty.bool, bin("implies", bin("eq", bin("add", bin("sub", ref("a"), ref("b")), ref("b")), ref("a")), not(bin("lt", ref("a"), bin("sub", ref("b"), int(1)))))),
    fn("extraMoved", { req: named("AuthRequest") }, named("AuthRequest"), letIn(
      "changed",
      { kind: "with", target: ref("req"), updates: [{ name: ident("maxAge"), value: { kind: "none", inner: named("Duration") } }] },
      { kind: "with", target: ref("req"), updates: [{ name: ident("binding"), value: field(ref("changed"), "binding") }, { name: ident("state"), value: field(ref("changed"), "state") }, { name: ident("maxAge"), value: field(ref("changed"), "maxAge") }] },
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
    fn("extraSecretEquality", { left: named("ClientSecret"), right: named("ClientSecret") }, Ty.bool, bin("eq", ref("left"), ref("right"))),
    fn("extraSecretDiffers", { left: named("ClientSecret"), right: named("ClientSecret") }, Ty.bool, bin("neq", ref("left"), ref("right"))),
    fn("extraBareSecretVariant", { presented: named("ClientCredentials") }, Ty.bool, bin("neq", ref("presented"), { kind: "variant", type: typeName("ClientCredentials"), name: variantName("NoCredentials") })),
    fn("extraLiteralText", { client: named("ClientId") }, Ty.bool, bin("eq", ref("client"), id("ClientId", literalText))),
  ];
};

describe("差分テストの感度", () => {
  const extras = extraFns();
  const extended: Module = {
    ...sessionModule, types: [...sessionModule.types, ...listTypes], fns: [...sessionModule.fns, ...extras], publicFns: [...sessionModule.publicFns, ...extras.map((f) => f.name)],
  };
  const lowered = implementationOf(extended);
  const extraNames = extras.map((f) => f.name as string);
  const extraCases = [...casesOf(lowered, extraNames, 300), ...listCases];
  const all: readonly Case[] = [...casesOf(model, functions, 200), ...scenarioOf(model), ...extraCases, { fn: "extraLiteralText", args: [literalText] }];
  const allExpected = expectedKeys(lowered, all);
  const sources = outputOf(extended).files;
  const checked = [...functions, ...extraNames];

  const breakages: readonly (readonly [string, string, string])[] = [
    ["和集合が右側を捨てる", "std.Set.union(a.clone(), b.clone())", "std.Set.union(a.clone(), a.clone())"],
    ["差集合が何も除かない", "out.retain({ x => !b.contains(x) })", "out.retain({ x => b.contains(x) || !b.contains(x) })"],
    ["列の畳み込みが最初の要素を飛ばす", "    for x in items {\n        acc = f(move acc, x)", "    let skipped = false\n    for x in items {\n        if !skipped {\n            skipped = true\n            continue\n        }\n        acc = f(move acc, x)"],
    ["集合の畳み込みが最初の要素を飛ばす", "fold(s.items_view(), move init, f)", "let items = s.items_view()\n    fold(items[(if items.len() == 0 { 0 } else { 1 })..items.len()], move init, f)"],
    ["文字列の分割が最初の要素だけを返す", "out.push(wrap(part))\n", "out.push(wrap(part))\n            break\n"],
    ["加算を間違える", "Int.new(a.value + b.value)", "Int.new(a.value + b.value + 1)"],
    ["Map への追加が既存の値を残す", "let out = m.clone()\n    out.insert(move k, move v)", "let out = m.clone()\n    if !out.contains(k) {\n        out.insert(move k, move v)\n    }"],
    ["Map が値を取り違える", "    match m.get_cloned(k) {", "    if m.contains(k) {\n        for entry in move m.clone().into_entries() {\n            let (_, first) = entry\n            return first\n        }\n    }\n    match m.get_cloned(k) {"],
    ["Map が無いキーに気づかない", "            assert false\n            map_at(m, k)", "            for entry in move m.clone().into_entries() {\n                let (_, first) = entry\n                return first\n            }\n            assert false\n            map_at(m, k)"],
    ["集合の組み立てが最初の要素を落とす", "    for x in move items {\n        let _ = out.insert(move x)", "    let skipped = false\n    for x in move items {\n        if !skipped {\n            skipped = true\n            continue\n        }\n        let _ = out.insert(move x)"],
  ];

  const differs = (harness: Harness, names: readonly string[]): boolean => {
    const chosen = all.flatMap((c, i) => (names.includes(c.fn) ? [i] : []));
    for (let from = 0; from < chosen.length; from += 500) {
      const indexes = chosen.slice(from, from + 500);
      const found = responseKeys(harness.run(indexes.flatMap((i) => all[i] ?? [])));
      if (indexes.some((i, j) => found[j] !== allExpected[i])) return true;
    }
    return false;
  };

  it("故障を入れなければ、認可の規則に現れない式を含めて、参照の評価器と一致する", () => {
    for (const mode of modes) {
      const harness = harnessFor(`extended-${mode}`, sources, lowered, checked, mode);
      const found = responseKeys(harness.run(all));
      for (const name of checked) expect(onlyOf(name, found, all), `${mode} ${name}`).toEqual(onlyOf(name, allExpected, all));
      expect(harness.log, mode).not.toContain("warning");
    }
    for (const name of extraNames) expect(new Set(onlyOf(name, allExpected, all)).size, name).toBeGreaterThan(1);
  }, buildTimeout);

  it("Map に無いキーを引けば、trap の理由を示して失敗する", () => {
    const harness = harnessFor("missing-key", sources, lowered, checked);
    const found = harness.run([{ fn: "extraMissingKey", args: [{ kind: "map", entries: [] }, 1] }]);
    expect(found).toContain("assertion_failed");
    expect(found).toContain("saniwa.map_at");
    expect(harness.restarts()).toBe(1);
  }, buildTimeout);

  it.each(breakages.map(([label], i) => [label, i] as const))("ランタイムの故障を検出する: %s", (label, i) => {
    const [, before, after] = breakages[i] ?? ["", "", ""];
    const source = sources.get("runtime.blood") ?? "";
    expect(source.split(before), "置き換える箇所が1つに決まること").toHaveLength(2);
    const broken = new Map(sources).set("runtime.blood", source.replace(before, () => after));
    const harness = harnessFor(`broken-${i}`, broken, lowered, checked);
    expect(differs(harness, label === "Map が無いキーに気づかない" ? extraNames : functions)).toBe(true);
    fs.rmSync(path.join(workDir, `broken-${i}`), { recursive: true, force: true });
  }, buildTimeout);

  const fnText = (m: Module, name: string): string => JSON.stringify(m.fns.find((f) => f.name === name));
  const changedIn = (mutated: Module): readonly string[] =>
    JSON.stringify(mutated.consts) === JSON.stringify(model.consts) ? functions.filter((name) => fnText(mutated, name) !== fnText(model, name)) : functions;

  it.each(mutants.map((x) => [x.name, x] as const))("モデルの変異 %s を、差分として検出する", (_name, mutant) => {
    const mutated = implementationOf(mutant.apply(sessionModule));
    const changed = new Set(changedIn(mutated));
    const actual = answersOf("dev");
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
    const constrained = model.types.filter((d) => (d.kind === "string" || d.kind === "bytes") && typesOf(model).includes(d.name));
    expect(constrained.length).toBeGreaterThan(7);
    for (const d of constrained) {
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
    expect(accepts("Duration", [-1, 86401, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1])).toEqual([false, true, true, false]);
  });

  it.each(modes)("加算の結果が安全な整数の範囲を超えれば trap する (--%s)", (mode) => {
    const max = Number.MAX_SAFE_INTEGER;
    const state: Value = { kind: "variant", tag: "Issued", payload: "k1" };
    const none: Value = { kind: "variant", tag: "None" };
    const empty: Value = { kind: "set", items: [] };
    const req: Value = { kind: "record", fields: { binding: "h1", client: "c1", source: { kind: "variant", tag: "Preregistered" }, redirectUri: "a:", scopes: { kind: "set", items: [{ kind: "variant", tag: "Openid" }] }, prompts: empty, maxAge: none, idTokenHint: none, codeChallenge: none, nonce: none, clientState: none, expiresAt: 4, state } };
    const pending: Value = { kind: "record", fields: { selected: { kind: "variant", tag: "Some", payload: "a1" }, done: empty, authenticated: none } };
    const ctx: Value = {
      kind: "record",
      fields: { accounts: empty, session: { kind: "map", entries: [["a1", 0]] }, consents: { kind: "set", items: [{ kind: "record", fields: { account: "a1", client: "c1", source: { kind: "variant", tag: "Preregistered" }, scope: { kind: "variant", tag: "Openid" } } }] } },
    };
    const at = (now: number): string => harnessOf(mode).run([{ fn: "authorize", args: [req, pending, ctx, now] }]);
    expect(at(max - 2)).toContain(`"expiresAt":${max}`);
    expect(at(max - 1)).toContain("requires_violation");
    expect(at(max - 1)).toContain("saniwa.Int.new");
  });
});

describe("文字列の長さ", () => {
  const literal = (text: string): string => `"${[...text].map((c) => `\\u{${(c.codePointAt(0) ?? 0).toString(16)}}`).join("")}"`;

  it("コードポイント数で数える (Blood の JSON の読み込みは対になっていないサロゲートを U+FFFD に置き換えるので、対象外)", () => {
    const dir = path.join(workDir, "lengths");
    const asserts = lengthVectorsOf("blood").flatMap((v) =>
      boundariesOf(v.length).map((b) => {
        const limits = b.limit === "minLength" ? `.Some(${b.value}), .None` : `.None, .Some(${b.value})`;
        return `    std.test.assert_eq(${literal(`${v.name} ${b.limit} ${b.value}`)}, check_length("Probe", ${literal(v.text)}, ${limits}).is_ok(), ${b.accepted})\n`;
      }));
    const probe = `\ntest "counts code points" {\n${asserts.join("")}}\n`;
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, content] of files) fs.writeFileSync(path.join(dir, name), name === "runtime.blood" ? `${content}${probe}` : content);
    expect(runBlood(["test"], dir, cache)).toContain("passed=1 failed=0");
  }, buildTimeout);
});

describe("生成物の依存と版の固定", () => {
  it("規則のパッケージはほかのパッケージに依存せず、コンパイラの版を固定する", () => {
    expect(files.get("package.blood")).not.toContain("deps");
    expect(files.get("workspace.blood")).toContain('toolchain: "0.0.30"');
  });
});

const emittedAlone = (x: { readonly module: Module; readonly configurable: readonly string[] }) =>
  emitBlood(x.module, { environment: [], configurable: x.configurable });
const reasonsAlone = (x: { readonly module: Module; readonly configurable: readonly string[] }): string => {
  const r = emittedAlone(x);
  return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
};
const builtAlone = (name: string, x: { readonly module: Module; readonly configurable: readonly string[] }): string => {
  const r = emittedAlone(x);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  const lowered = lowerActions(x.module, { environment: [] });
  if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
  const m = lowered.value.module;
  const conversions = conversionsOf(m, { functions: r.value.functions, types: m.types.map((t) => t.name), configurable: x.configurable });
  return buildHarness(path.join(workDir, name), cache, r.value.files, m, conversions).log;
};

describe("出力する名前", () => {
  const refusedModules = [
    "break", "bundle", "catch", "continue", "copy", "default", "defer", "ensures", "enum", "errdefer", "extern", "fail", "fails", "fn", "for", "fork",
    "impl", "is", "layer", "let", "linear", "loop", "move", "mut", "namespace", "needs", "priv", "provide", "pub", "quote", "race", "recur", "region",
    "requires", "return", "scope", "self", "service", "shareable", "struct", "test", "trait", "try", "view", "where", "while", "blood", "tests",
    "workspace", "package", "runtime", "saniwa", "std",
  ];
  const refused: Readonly<Record<string, readonly string[]>> = {
    function: ["copy", "clone", "config", "new"],
    extern: ["copy", "clone", "toOwned"],
    type: [
      "Copy", "Self", "Clone", "Eq", "Err", "Hash", "None", "Ok", "Option", "Result", "Show", "Some", "Vec", "Config", "E", "Externs", "Rules",
      "Secret", "Charset", "ConfigError", "Discard", "Ord", "ParseError", "RuleDefinition", "RuleSeverity", "Storable", "String",
    ],
    member: ["Self"],
    variant: ["Self"],
  };
  const accepted = new Map(Object.entries(positions).map(([position, { build, words }]) =>
    [position, words.filter((w) => emittedAlone(moduleOf("session", [build([w])])).ok)]));
  const modules = new Map(nameTable.ident.flatMap((name) => {
    const r = emittedAlone(moduleOf(name, [identPositions.function(["heldOne"])]));
    return r.ok ? [[name, r.value.files] as const] : [];
  }));

  it("予約語と、生成物が使う名前は、位置ごとに決まった名前だけが生成を失敗にする", () => {
    for (const [position, { words }] of Object.entries(positions)) {
      const found = words.filter((w) => !accepted.get(position)?.includes(w));
      expect(found.toSorted(), position).toEqual([...(refused[position] ?? [])].toSorted());
    }
    expect(nameTable.ident.filter((w) => !modules.has(w)).toSorted()).toEqual(refusedModules.toSorted());
  });

  it("位置の分け方は、すべての位置を1回ずつ含む", () => {
    expect(Object.values(grouped).flat().toSorted()).toEqual(Object.keys(positions).toSorted());
  });

  it.each(Object.entries(grouped))("生成できる名前は、まとめてコンパイルできる: %s", (group, members) => {
    const parts = members.flatMap((position) => positions[position]?.build(accepted.get(position) ?? []) ?? []);
    expect(builtAlone(`names-${group}`, moduleOf("session", parts))).not.toContain("warning");
  }, buildTimeout);

  it("生成できるモジュール名は、まとめてコンパイルできる", () => {
    expect(buildModules(path.join(workDir, "names-modules"), cache, modules)).not.toContain("warning");
  }, buildTimeout);

  it("生成するファイルの名前が、大文字と小文字の違いを除いて重なれば失敗する", () => {
    for (const name of ["workspace", "workSpace", "package", "runtime", "runTime"]) {
      expect(reasonsAlone(moduleOf(name, [identPositions.function(["heldOne"])])), name).toContain("生成するファイルの名前が重なっています");
    }
  });

  it("秘密の型の設定を持つ Config は、比較を導出せずにコンパイルできる", () => {
    const secret = named("HeldSecret");
    const parts = {
      types: [{ kind: "string" as const, name: typeName("HeldSecret"), charset: "ascii" as const, secret: true as const }],
      consts: [{ name: ident("heldKey"), ty: secret, value: { kind: "strLit" as const, type: typeName("HeldSecret"), value: "k" }, role: "fixed" as const }],
      fns: [fn("matchesKey", { given: secret }, Ty.bool, bin("eq", ref("heldKey"), ref("given")))],
      configurable: ["heldKey"],
    };
    const r = emittedAlone(moduleOf("session", [parts]));
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    expect(r.value.files.get("session.blood")).not.toContain("@derive(std.Eq)\npub struct Config");
    const dir = path.join(workDir, "secret-config");
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, content] of r.value.files) fs.writeFileSync(path.join(dir, name), content);
    expect(runBlood(["check"], dir, cache)).not.toContain("warning");
  }, buildTimeout);
});

describe("入れ子の深さ", () => {
  const optional = Ty.option(Ty.int);
  const call = (name: string, ...args: readonly Expr[]): Expr => ({ kind: "call", fn: ident(name), args });
  const some = (value: Expr): Expr => ({ kind: "some", value, inner: Ty.int });
  const match = (scrutinee: Expr, binder: string, present: Expr, absent: Expr): Expr => ({
    kind: "match",
    scrutinee,
    scrutineeTy: optional,
    branches: [{ variant: variantName("Some"), binder: ident(binder), body: present }, { variant: variantName("None"), body: absent }],
  });
  const nest = (count: number, base: Expr, step: (inner: Expr, i: number) => Expr): Expr => Array.from({ length: count }, (_, i) => i).reduce(step, base);
  const calls = (count: number): Expr => nest(count, ref("a"), (x) => call("deepId", x));
  const elseIfs = (count: number): Expr => Array.from({ length: count }, (_, i) => i).reduceRight<Expr>((rest, i) => cond(ref("f"), int(i), rest), int(-1));
  const sequence = (count: number, first: Expr, last: (bound: Expr) => Expr): Expr =>
    Array.from({ length: count }, (_, i) => i).reduceRight<Expr>((body, i) => letIn(`y${i}`, i === 0 ? first : ref(`y${i - 1}`), body), last(ref(`y${count - 1}`)));
  const conjunction = (count: number): Expr => Array.from({ length: count }, () => ref("f")).reduce((left, right) => bin("and", left, right));

  const shapes: Readonly<Record<string, { readonly returns: TyType; readonly body: (n: number) => Expr }>> = {
    call: { returns: Ty.int, body: calls },
    addReceiver: { returns: Ty.int, body: (n) => nest(n, ref("a"), (x) => bin("add", x, ref("a"))) },
    matchArm: { returns: Ty.int, body: (n) => nest(n, ref("a"), (x, i) => match(ref("o"), `v${i}`, x, int(0))) },
    matchScrutinee: { returns: optional, body: (n) => nest(n, ref("o"), (x, i) => match(x, `v${i}`, some(ref(`v${i}`)), ref("o"))) },
    ifTrue: { returns: Ty.int, body: (n) => nest(n, ref("a"), (x) => cond(ref("f"), x, int(0))) },
    ifCondition: { returns: Ty.bool, body: (n) => nest(n, ref("f"), (x) => cond(x, ref("g"), ref("f"))) },
    andOr: { returns: Ty.bool, body: (n) => nest(n, ref("f"), (x, i) => bin(i % 2 === 0 ? "and" : "or", ref("g"), x)) },
    closure: { returns: Ty.bool, body: (n) => nest(n, ref("f"), (x, i) => ({ kind: "quantify", op: "exists", set: ref("s"), param: ident(`p${i}`), body: x })) },
    letValue: { returns: Ty.int, body: (n) => nest(n, ref("a"), (x, i) => letIn(`w${i}`, x, ref(`w${i}`))) },
    payload: { returns: Ty.int, body: (n) => nest(n, ref("a"), (x) => call("deepUnwrap", some(x))) },
    letsAndCalls: { returns: Ty.int, body: (n) => sequence(n, ref("a"), (y) => bin("add", y, calls(40))) },
    letsAndElseIfs: { returns: Ty.int, body: (n) => sequence(n, ref("a"), (y) => bin("add", y, call("deepId", elseIfs(300)))) },
  };
  const helpers = [
    fn("deepId", { a: Ty.int }, Ty.int, ref("a")),
    fn("deepUnwrap", { o: optional }, Ty.int, match(ref("o"), "v", ref("v"), int(0))),
  ];
  const params = { a: Ty.int, f: Ty.bool, g: Ty.bool, o: optional, s: Ty.set(Ty.int) };
  const shaped = (name: string, n: number): FnDef => {
    const shape = shapes[name];
    if (shape === undefined) throw new Error(name);
    return fn(`deep${name.charAt(0).toUpperCase()}${name.slice(1)}`, params, shape.returns, shape.body(n));
  };
  const alone = (fns: readonly FnDef[]) => moduleOf("session", [{ fns: [...helpers, ...fns] }]);
  const largest = (name: string): number => {
    let [good, bad] = [1, 600];
    while (bad - good > 1) {
      const n = Math.floor((good + bad) / 2);
      if (reasonsAlone(alone([shaped(name, n)])) === "") good = n;
      else bad = n;
    }
    return good;
  };
  const found = Object.fromEntries(Object.keys(shapes).map((name) => [name, largest(name)]));

  it("種類ごとに、上限を超えれば生成を失敗にする", () => {
    expect(found).toEqual({ call: 48, addReceiver: 48, matchArm: 47, matchScrutinee: 47, ifTrue: 47, ifCondition: 48, andOr: 24, closure: 24, letValue: 49, payload: 24, letsAndCalls: 464, letsAndElseIfs: 201 });
  });

  it("受け付ける最大の形は、コンパイルできる", () => {
    expect(builtAlone("deepest", alone(Object.entries(found).map(([name, n]) => shaped(name, n))))).not.toContain("warning");
  }, buildTimeout);

  it("let と && を合わせた深さと、定数の値の深さも、上限を超えれば失敗する", () => {
    const mixed = fn("deepMixed", params, Ty.bool, sequence(300, ref("f"), (y) => bin("and", y, conjunction(300))));
    expect(reasonsAlone(alone([mixed]))).toContain("let、&&、||、else if、式の入れ子を合わせた深さ");
    const value = nest(49, int(0), (x) => bin("add", x, int(1)));
    const parts = { consts: [{ name: ident("deepConstant"), ty: Ty.int, value, role: "fixed" as const }], fns: [fn("usesConstant", {}, Ty.int, ref("deepConstant"))] };
    expect(reasonsAlone(moduleOf("session", [parts]))).toContain("定数 deepConstant: 式の入れ子の深さが");
  });
});

describe("型の入れ子の深さ", () => {
  type Wrap = (inner: TyType, name: string, types: TypeDecl[]) => TyType;
  const record: Wrap = (inner, name, types) => {
    types.push({ kind: "record", name: typeName(name), fields: [{ name: ident("inner"), ty: inner }] });
    return named(name);
  };
  const sum: Wrap = (inner, name, types) => {
    types.push({ kind: "sum", name: typeName(name), variants: [{ name: variantName("Has"), payload: inner }, { name: variantName("Empty") }] });
    return named(name);
  };
  const list: Wrap = (inner) => Ty.list(inner);
  const codes = Ty.set(named("HeldCode"));
  const leafTypes: readonly TypeDecl[] = [
    { kind: "id", name: typeName("HeldCode") },
    { kind: "string", name: typeName("HeldSecret"), charset: "ascii", secret: true },
  ];
  const shapes: Readonly<Record<string, readonly [Wrap, TyType]>> = {
    list: [list, Ty.bool],
    option: [(x) => Ty.option(x), Ty.bool],
    resultOk: [(x) => Ty.result(x, Ty.bool), Ty.bool],
    resultErr: [(x) => Ty.result(Ty.bool, x), Ty.bool],
    map: [(x) => Ty.map(Ty.int, x), Ty.bool],
    record: [record, Ty.bool],
    sum: [sum, Ty.bool],
    listOfSet: [list, codes],
    listOfSecret: [list, named("HeldSecret")],
    recordOfSet: [record, codes],
  };
  const title = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
  const chained = (name: string, depth: number) => {
    const [wrap, leaf] = shapes[name] ?? [list, Ty.bool];
    const types: TypeDecl[] = [];
    const top = Array.from({ length: depth }, (_, i) => i).reduce<TyType>((inner, i) => wrap(inner, `${title(name)}${i}`, types), leaf);
    const same = fn(`same${title(name)}`, { given: top }, top, ref("given"));
    const ignores = fn(`ignores${title(name)}`, { given: top }, Ty.int, int(0));
    const equals = fn(`equals${title(name)}`, { left: top, right: top }, Ty.bool, bin("eq", ref("left"), ref("right")));
    return { types: [...leafTypes, ...types], fns: name === "listOfSecret" ? [same, ignores] : [same, ignores, equals] };
  };
  const largest = (name: string): number => {
    let [good, bad] = [1, 80];
    while (bad - good > 1) {
      const n = Math.floor((good + bad) / 2);
      if (reasonsAlone(moduleOf("session", [chained(name, n)])) === "") good = n;
      else bad = n;
    }
    return good;
  };
  const found = Object.fromEntries(Object.keys(shapes).map((name) => [name, largest(name)]));

  it("型の作り方ごとに、上限を超えれば生成を失敗にする", () => {
    expect(found).toEqual({ list: 24, option: 24, resultOk: 24, resultErr: 24, map: 24, record: 24, sum: 24, listOfSet: 22, listOfSecret: 23, recordOfSet: 22 });
    expect(reasonsAlone(moduleOf("session", [chained("record", 25)]))).toContain("型の入れ子が 25 段です。上限は 24 段です");
  });

  it("受け付ける最大の型は、値を返し、比較し、使わない関数をコンパイルできる", () => {
    const parts = Object.entries(found).map(([name, depth]) => chained(name, depth));
    expect(builtAlone("deepest-types", moduleOf("session", parts))).not.toContain("warning");
  }, buildTimeout);

  it("式の途中にだけ現れる型も、上限を超えれば失敗する", () => {
    const wrapped = Array.from({ length: 25 }, (_, i) => i).reduce<readonly [Expr, TyType]>(([value, inner]) => [{ kind: "some", value, inner }, Ty.option(inner)], [ref("given"), Ty.bool]);
    const [value] = wrapped;
    const parts = { fns: [fn("comparesWrapped", { given: Ty.bool }, Ty.bool, bin("eq", value, value))] };
    expect(reasonsAlone(moduleOf("session", [parts]))).toContain("型の入れ子が 25 段です");
  });
});

describe.each(modes)("文字集合 text と multilineText (--%s)", (mode) => {
  const texts: Module = { ...textModule, name: ident("session") };
  let harness: Harness;
  beforeAll(() => {
    const r = emittedAlone({ module: texts, configurable: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    harness = harnessFor(`texts-${mode}`, r.value.files, texts, r.value.functions, mode);
  }, buildTimeout);
  const accepted = (inputs: readonly { readonly type: string; readonly text: string }[]): readonly boolean[] =>
    harness.ask(inputs.map((x) => ({ parse: x.type, input: x.text }))).split("\n").map((l) => {
      const r: { readonly ok?: boolean } = JSON.parse(l);
      if (r.ok === undefined) throw new Error(l);
      return r.ok;
    });

  it("型の parse が、表のとおりに受け付ける", () => {
    const probes = textProbesOf("blood");
    const found = accepted(probes);
    expect(probes.map((p, i) => [p.name, p.type, found[i]])).toEqual(probes.map((p) => [p.name, p.type, p.accepted]));
    expect(harness.log).not.toContain("warning");
  });

  it("対になっていないサロゲートは、Blood の JSON の読み込みが U+FFFD に置き換えるので、JSON を経由した入力では型の検査で拒否できない", () => {
    const probes = textVectors()
      .filter((v) => /\p{Surrogate}/u.test(v.text))
      .flatMap((v) => textTypeNames.map((type) => ({ name: v.name, type, text: v.text })));
    expect(probes.length).toBeGreaterThan(0);
    const found = accepted(probes);
    expect(probes.map((p, i) => [p.name, p.type, found[i]])).toEqual(probes.map((p) => [p.name, p.type, true]));
  });
});

describe.each(modes)("名前つきの書式 (--%s)", (mode) => {
  const formats: Module = { ...formatModule, name: ident("session") };
  let harness: Harness;
  beforeAll(() => {
    const r = emittedAlone({ module: formats, configurable: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    harness = harnessFor(`formats-${mode}`, r.value.files, formats, r.value.functions, mode);
  }, buildTimeout);

  it("型の parse が、表のとおりに受け付ける", () => {
    const probes = formatProbes();
    const found = harness.ask(probes.map((p) => ({ parse: p.type, input: p.text }))).split("\n").map((l) => {
      const r: { readonly ok?: boolean } = JSON.parse(l);
      if (r.ok === undefined) throw new Error(l);
      return r.ok;
    });
    expect(probes.map((p, i) => [p.name, p.type, found[i]])).toEqual(probes.map((p) => [p.name, p.type, p.accepted]));
    expect(harness.log).not.toContain("warning");
  });
});

describe("生成できないもの", () => {
  const withBody = (name: string, body: Expr): Module => ({ ...sessionModule, fns: sessionModule.fns.map((f) => (f.name === name ? { ...f, body } : f)) });
  const reasons = (m: Module, configurable?: readonly string[]): string => {
    const r = emitted(m, configurable);
    return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
  };
  const withFns = (...fns: readonly FnDef[]): Module => ({ ...sessionModule, fns: [...sessionModule.fns, ...fns], publicFns: [...sessionModule.publicFns, ...fns.map((f) => f.name)] });

  it("検査だけで使う代表値と、検査のために選ぶ定数と、状態変数を参照すれば失敗する", () => {
    const exists: Expr = { kind: "quantify", op: "exists", set: { kind: "representatives", type: typeName("RedirectUri") }, param: ident("candidate"), body: bool(true) };
    expect(reasons(withBody("uriExactMatch", exists))).toContain("関数 uriExactMatch: 型 RedirectUri の代表値の集合");
    const equalsOne = (name: string): Expr => bin("eq", ref(name), int(1));
    expect(reasons(withBody("uriExactMatch", equalsOne("maxTime")))).toContain("定数 maxTime");
    expect(reasons(withBody("uriExactMatch", equalsOne("clock")))).toContain("名前 clock を参照できません");
  });

  it("型検査を通らずに加わった、表に無い指定があれば失敗する", () => {
    const extra = { kind: "id" as const, name: typeName("HeldId"), unheard: true };
    const parts = { types: [extra], fns: [fn("sameHeld", { given: named("HeldId") }, Ty.bool, bin("eq", ref("given"), ref("given")))] };
    expect(reasonsAlone(moduleOf("session", [parts]))).toContain("型 HeldId: Blood の生成器が扱わない指定 unheard があります");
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
    expect(reasons(withBody("credentialsMatch", bin("eq", value, value)))).toContain("秘密を含む値を、まとめて比較しています");
    expect(reasons(withBody("credentialsMatch", { kind: "contains", set: { kind: "setLit", elem: registered.ty, items: [value] }, item: value }))).toContain("集合の要素か Map のキー");
    const secret: Expr = { kind: "strLit", type: typeName("ClientSecret"), value: "a b" };
    const split: Expr = { kind: "split", value: secret, separator: " ", into: typeName("HostLabel") };
    expect(reasons(withBody("credentialsMatch", bin("eq", split, split)))).toContain("関数 credentialsMatch: 秘密の文字列を分割しています");
    const joins: readonly (readonly [string, string])[] = [["ClientSecret", "HostLabel"], ["HostLabel", "ClientSecret"]];
    for (const [elem, into] of joins) {
      const joined: Expr = { kind: "join", list: { kind: "listLit", elem: named(elem), items: [] }, separator: " ", into: typeName(into) };
      expect(reasons(withBody("credentialsMatch", bin("eq", joined, joined))), `${elem} から ${into}`).toContain("関数 credentialsMatch: 秘密の文字列を連結しています");
    }
  });

  it("集合を含む値を、集合の要素にすれば失敗する", () => {
    const nested = fn("extraNested", { sets: Ty.set(Ty.set(Ty.int)) }, Ty.bool, bool(true));
    expect(reasons(withFns(nested))).toContain("集合か Map を含む値を、集合の要素か Map のキーにしています");
  });

  it("集合や Map を作る式が、集合を含む値を要素かキーにすれば失敗する", () => {
    const request = named("AuthRequest");
    const size = (set: Expr): Expr => ({ kind: "size", set });
    const mapped: Expr = { kind: "quantify", op: "mapSet", set: ref("numbers"), param: ident("n"), body: ref("req") };
    const built: readonly (readonly [string, Expr])[] = [
      ["mapSet", size(mapped)],
      ["setLit のレコード", size({ kind: "setLit", elem: request, items: [ref("req")] })],
      ["setLit の集合", size({ kind: "setLit", elem: Ty.set(Ty.int), items: [ref("numbers")] })],
      ["mapLit", { kind: "mapGet", map: { kind: "mapLit", key: request, value: Ty.int, entries: [] }, key: ref("req") }],
    ];
    for (const [label, body] of built) {
      const made = fn("extraNested", { numbers: Ty.set(Ty.int), req: request }, Ty.int, body);
      expect(reasons(withFns(made)), label).toContain("集合か Map を含む値を、集合の要素か Map のキーにしています");
    }
  });

  it("型と関数の名前が、生成物の使う名前と重なれば失敗する", () => {
    for (const name of ["Vec", "Rules", "ParseError", "Option"]) {
      expect(reasons({ ...sessionModule, types: [...sessionModule.types, { kind: "id", name: typeName(name) }] }), name).toContain(`型 ${name}: 生成物が使う名前と重なっています`);
    }
    const [first] = sessionModule.fns;
    if (first === undefined) throw new Error("関数がありません");
    for (const name of ["new", "config", "clone"]) expect(reasons(withFns({ ...first, name: ident(name) }))).toContain(`名前 ${name}: 生成物が使う名前と重なっています`);
    const clashing = fn("extraClash", { priv: Ty.int }, Ty.int, ref("priv"));
    const renamed: FnDef = { ...clashing, params: [...clashing.params, { name: "priv_" as Ident, ty: Ty.int }] };
    expect(reasons(withFns(renamed))).toContain("生成物で priv と同じ名前 priv_ になります");
  });

  it("1つの関数に並ぶ let、&&、else if が、確認した上限を超えれば失敗する", () => {
    const lets = (count: number): Expr =>
      Array.from({ length: count }, (_, i) => i).reduceRight<Expr>((body, i) => letIn(`x${i}`, i === 0 ? int(0) : bin("add", ref(`x${i - 1}`), int(1)), body), ref(`x${count - 1}`));
    const conjunction = (count: number): Expr => Array.from({ length: count }, () => ref("a")).reduce((left, right) => bin("and", left, right));
    const chain = (count: number): Expr =>
      Array.from({ length: count }, (_, i) => i).reduceRight<Expr>((rest, i) => cond(bin("eq", ref("n"), int(i)), int(i), rest), int(-1));
    const of = (body: Expr, params: Readonly<Record<string, TyType>>, returns: TyType): string => reasons(withFns(fn("extraLarge", params, returns, body)));

    expect(of(lets(500), {}, Ty.int)).toBe("");
    expect(of(lets(501), {}, Ty.int)).toContain("1つの関数に並ぶ let が 501 個あります");
    expect(of(conjunction(501), { a: Ty.bool }, Ty.bool)).toBe("");
    expect(of(conjunction(502), { a: Ty.bool }, Ty.bool)).toContain("1つの関数に並ぶ && と || が 501 個あります");
    expect(of(chain(500), { n: Ty.int }, Ty.int)).toBe("");
    expect(of(chain(502), { n: Ty.int }, Ty.int)).toContain("1つの関数に並ぶ else if が");
  });
});
