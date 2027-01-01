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
import { evaluateExpr, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { Ty } from "../src/ir/ir.ts";
import type { BinaryOp, Expr, FnDef, Module, Ty as TyType } from "../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../src/ir/name.ts";
import { testMeta } from "./fixtures/provenance.ts";
import { listCases, listFns, listTypes } from "./support/lists.ts";
import { buildHarness, conversionsOf, externTable, runLibraryTests } from "./support/rust.ts";
import type { Harness } from "./support/rust.ts";
import { authenticationContextCases, withoutAuthenticationContext } from "./support/authentication-context.ts";
import { clientDocumentScenario, clientIdentifierVectors } from "./support/client-document-scenario.ts";
import { maxAgeBoundary } from "./support/max-age-boundary.ts";
import { oauthScopeCases } from "./support/oauth-scope-cases.ts";
import { responseScenarioOf } from "./support/response-scenario.ts";
import { scenarioOf } from "./support/scenario.ts";
import { boundariesOf, lengthVectorsOf } from "./support/string-lengths.ts";
import { textModule, textProbesOf } from "./support/text-types.ts";
import { formatModule, formatProbes } from "./support/format-types.ts";
import { casesOf, expectedKeys, failed, requestLines, responseKeys } from "./support/wire.ts";
import type { Case } from "./support/wire.ts";
import { userInfoCases } from "./support/user-info-cases.ts";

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
const cases: readonly Case[] = [...casesOf(model, functions, samples), ...scenarioOf(model), ...clientDocumentScenario, ...clientIdentifierVectors, ...oauthScopeCases, ...userInfoCases];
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
    expect(operations).toEqual(sessionModule.actions.filter((x) => x.attacker !== true && x.actor === undefined).map((x) => x.name as string).filter((name) => name !== "tick"));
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

describe("操作の応答", () => {
  const scenario = responseScenarioOf(model);
  it("認可の手順の各操作が、定めた応答を返す", () => {
    const answered = responseKeys(harness.run(externTable(model, scenario) + requestLines(scenario)));
    expect(scenario.map((s, i) => [s.label, answered[i]])).toEqual(scenario.map((s) => [s.label, s.expected]));
  });
});

describe("読み込めないトークンの記録", () => {
  const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
  const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
  const openid: Value = { kind: "set", items: [tag("Openid")] };
  const none = tag("None");
  const code = (state: Value): Value =>
    record({ account: "a1", client: "c1", source: tag("Preregistered"), redirectUri: "https://client.example/callback", codeChallenge: none, nonce: none, scopes: openid, authTime: 0, expiresAt: 100, state });
  const idToken = record({ issuer: "https://op.example", subject: "a1", audience: "c1", expiresAt: 200, issuedAt: 0, authTime: 0, nonce: none, acr: none });
  const token = (expiresAt: number): Value => record({ code: "k1", account: "a1", client: "c1", scopes: openid, expiresAt, idToken, state: tag("Active") });
  const tokens: Value = { kind: "map", entries: [["t1", token(160)]] };
  const judged = (state: Value, lazy: boolean, variables: Readonly<Record<string, string>> = {}): unknown =>
    JSON.parse(harness.run(requestLines([{ fn: "codeDiscardable", args: [code(state), tokens, 120] }]), 0, lazy, variables));

  it("読み込みに成功すれば、有効なトークンが残るコードを残す", () => {
    expect([judged(tag("Used", "t1"), false), judged(tag("Used", "t1"), true)]).toEqual([{ ok: false }, { ok: false }]);
  });

  it("読み込みに失敗すると、規則は消してよいと答えるため、失敗を覚えた呼び出し側が判定を捨てる", () => {
    expect(judged(tag("Used", "t1"), true, { SANIWA_UNREADABLE: "true" })).toEqual({ error: "読み込みに失敗しました", discarded: true });
    expect(judged(tag("Issued"), true, { SANIWA_UNREADABLE: "true" })).toEqual({ ok: true });
  });
});

describe("client_id の URL の判定と、文書の検証", () => {
  it("境界の入力で、定めた結果を返す", () => {
    const answered = responseKeys(harness.run(externTable(model, clientDocumentScenario) + requestLines(clientDocumentScenario)));
    expect(clientDocumentScenario.map((s, i) => [s.label, answered[i]])).toEqual(clientDocumentScenario.map((s) => [s.label, s.expected]));
  });
});

describe("86400秒を超える max_age", () => {
  it("認証からの経過時間が max_age を超えたときだけ、認証を求める", () => {
    const answered = responseKeys(harness.run(requestLines(maxAgeBoundary)));
    expect(answered).toEqual(maxAgeBoundary.map((c) => key(c.expected)));
  });
});

describe("ID Token の有効期間の設定", () => {
  const started = (seconds: number): string =>
    harness.run(requestLines([{ fn: "idTokenLifetimeAllowed", args: [1] }]), 0, false, { SANIWA_ID_TOKEN_LIFETIME: String(seconds) });

  it("1秒以上86400秒以下だけを受け付けて起動する", () => {
    for (const ok of [1, 86400]) expect(responseKeys(started(ok)), String(ok)).toEqual([key(true)]);
    for (const bad of [0, 86401]) expect(started(bad), String(bad)).toContain("設定 idTokenLifetime が条件に反しています");
  });
});

describe("認証の水準の設定", () => {
  const answered = (variables: Readonly<Record<string, string>>): readonly string[] =>
    responseKeys(harness.run(requestLines(authenticationContextCases), 0, false, variables));

  it("値がある場合と無い場合に、参照の評価器と同じ ID Token とメタデータを返す", () => {
    expect(answered({})).toEqual(expectedKeys(model, authenticationContextCases));
    expect(answered({ SANIWA_NO_AUTHENTICATION_CONTEXT: "1" })).toEqual(expectedKeys(withoutAuthenticationContext(model), authenticationContextCases));
  });
});

describe("認可リクエストの有効期間の設定", () => {
  const started = (seconds: number): string =>
    harness.run(requestLines([{ fn: "requestLifetimeAllowed", args: [1] }]), 0, false, { SANIWA_REQUEST_LIFETIME: String(seconds) });

  it("1秒以上86400秒以下だけを受け付けて起動する", () => {
    for (const ok of [1, 86400]) expect(responseKeys(started(ok)), String(ok)).toEqual([key(true)]);
    for (const bad of [0, 86401]) expect(started(bad), String(bad)).toContain("設定 requestLifetime が条件に反しています");
  });
});

describe("リクエストの Cookie の本数の上限の設定", () => {
  const started = (limit: number): string =>
    harness.run(requestLines([{ fn: "requestCookieLimitAllowed", args: [2] }]), 0, false, { SANIWA_REQUEST_COOKIE_LIMIT: String(limit) });

  it("2以上49以下だけを受け付けて起動する", () => {
    for (const ok of [2, 49]) expect(responseKeys(started(ok)), String(ok)).toEqual([key(true)]);
    for (const bad of [-1, 0, 1, 50]) expect(started(bad), String(bad)).toContain("設定 requestCookieLimit が条件に反しています");
  });
});

describe("クライアントのメタデータ文書による登録の設定", () => {
  it("Disabled では、文書の URL として正しい client_id にも、文書を使わない", () => {
    const requested = [{ fn: "usesMetadataDocument", args: ["https://client.example/client.json"] }];
    const answered = (variables: Readonly<Record<string, string>>): readonly string[] =>
      responseKeys(harness.run(externTable(model, requested) + requestLines(requested), 0, false, variables));
    expect([answered({}), answered({ SANIWA_CLIENT_ID_METADATA_DOCUMENTS: "Disabled" })]).toEqual([[key(true)], [key(false)]]);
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
    ...listFns,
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
    same("AcrValue", session.AcrValue, ["https://op.example/acr/password", "https://op.example/acr#password", "password", "0", ""]);
    same("ClientId", session.ClientId, ["", "c1", "あ"]);
    expect(accepts("Duration", [-1, 86401, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1])).toEqual([false, true, true, false]);
  });

  it("加算と減算の結果が安全な整数の範囲を超えれば失敗する", () => {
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

const literal = (text: string): string => `"${[...text].map((c) => `\\u{${(c.codePointAt(0) ?? 0).toString(16)}}`).join("")}"`;

describe("文字列の長さ", () => {
  it("コードポイント数で数える (Rust の文字列は UTF-8 なので、対になっていないサロゲートは対象外)", () => {
    const crate = path.join(workDir, "lengths");
    fs.mkdirSync(path.join(crate, "src"), { recursive: true });
    for (const name of ["Cargo.lock", "src/collections.rs"]) fs.copyFileSync(path.join(rustDir, name), path.join(crate, name));
    fs.writeFileSync(path.join(crate, "Cargo.toml"), `${fs.readFileSync(path.join(rustDir, "Cargo.toml"), "utf8")}\n[workspace]\n`);
    fs.writeFileSync(path.join(crate, "src", "lib.rs"), "pub mod collections;\npub mod runtime;\n");
    const asserts = lengthVectorsOf("rust").flatMap((v) =>
      boundariesOf(v.length).map((b) => {
        const limits = b.limit === "minLength" ? `Some(${b.value}), None` : `None, Some(${b.value})`;
        return `        assert_eq!(super::check_length("Probe", ${literal(v.text)}, ${limits}).is_ok(), ${b.accepted}, ${literal(`${v.name} ${b.limit} ${b.value}`)});\n`;
      }));
    const probe = `\n#[cfg(test)]\nmod length_tests {\n    #[test]\n    fn counts_code_points() {\n${asserts.join("")}    }\n}\n`;
    fs.writeFileSync(path.join(crate, "src", "runtime.rs"), `${fs.readFileSync(path.join(rustDir, "src", "runtime.rs"), "utf8")}${probe}`);
    expect(runLibraryTests(crate)).toContain("test result: ok. 1 passed");
  }, buildTimeout);
});

describe("文字集合 text と multilineText", () => {
  it("型の parse が、表のとおりに受け付ける", () => {
    const crate = path.join(workDir, "texts");
    const r = emitRust(textModule, { configurable: [], environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    for (const [name, content] of r.value.files) {
      const file = path.join(crate, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
    fs.appendFileSync(path.join(crate, "Cargo.toml"), "\n[workspace]\n");
    const format = spawnSync("cargo", ["fmt", "--all", "--check"], { cwd: crate, encoding: "utf8" });
    expect(`${format.stdout}${format.stderr}`).toBe("");
    const asserts = textProbesOf("rust").map((p) =>
      `        assert_eq!(super::${p.type}::parse(${literal(p.text)}).is_ok(), ${p.accepted}, ${literal(`${p.name} ${p.type}`)});\n`);
    const probe = `\n#[cfg(test)]\nmod text_tests {\n    #[test]\n    fn accepts_listed_texts() {\n${asserts.join("")}    }\n}\n`;
    fs.appendFileSync(path.join(crate, "src", "texts.rs"), probe);
    expect(runLibraryTests(crate)).toContain("test result: ok. 1 passed");
  }, buildTimeout);
});

describe("名前つきの書式", () => {
  it("型の parse が、表のとおりに受け付ける", () => {
    const r = emitRust(formatModule, { configurable: [], environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    const crate = path.join(workDir, "formats");
    for (const [name, content] of r.value.files) {
      const file = path.join(crate, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
    fs.appendFileSync(path.join(crate, "Cargo.toml"), "\n[workspace]\n");
    const format = spawnSync("cargo", ["fmt", "--all", "--check"], { cwd: crate, encoding: "utf8" });
    expect(`${format.stdout}${format.stderr}`).toBe("");
    const asserts = formatProbes().map((p) =>
      `        assert_eq!(super::${p.type}::parse(${literal(p.text)}).is_ok(), ${p.accepted}, ${literal(`${p.name} ${p.type}`)});\n`);
    const probe = `\n#[cfg(test)]\nmod format_tests {\n    #[test]\n    fn accepts_listed_formats() {\n${asserts.join("")}    }\n}\n`;
    fs.appendFileSync(path.join(crate, "src", "formats.rs"), probe);
    expect(runLibraryTests(crate)).toContain("test result: ok. 1 passed");
  }, buildTimeout);
});

describe("生成物の依存", () => {
  it("規則のクレートは、ほかのクレートに依存しない", () => {
    expect(files.get("Cargo.toml")).not.toContain("dependencies");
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

  it("型と関数の名前が、生成物の使う名前と重なれば失敗する", () => {
    for (const name of ["Vec", "Rules", "ParseError", "Option"]) {
      expect(reasons({ ...sessionModule, types: [...sessionModule.types, { kind: "id", name: typeName(name) }] }), name).toContain(`型 ${name}: 生成物が使う名前と重なっています`);
    }
    const [first] = sessionModule.fns;
    if (first === undefined) throw new Error("関数がありません");
    for (const name of ["new", "config"]) expect(reasons({ ...sessionModule, fns: [...sessionModule.fns, { ...first, name: ident(name) }] })).toContain(`名前 ${name}: 生成物が使う名前と重なっています`);
  });
});
