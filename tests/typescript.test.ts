import fs from "node:fs";
import path from "node:path";
import { inspect } from "node:util";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import * as session from "../generated/typescript/session.ts";
import * as runtime from "../generated/typescript/runtime.ts";
import { standardExterns } from "../generated/typescript/standard.ts";
import * as std from "../generated/typescript/std.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { genImplementation, implementations } from "../src/cli/implementations.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { checkOutDir, typescriptDir, typescriptRuntime, typescriptStd } from "../src/cli/paths.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { emitTypeScript } from "../src/emit/typescript/emit.ts";
import { evaluateExpr, evaluateFn, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Expr, FnDef, Module } from "../src/ir/ir.ts";
import { Ident } from "../src/ir/name.ts";
import { clientDocumentScenario, clientIdentifierVectors } from "./support/client-document-scenario.ts";
import { listCases, listFns, listTypes } from "./support/lists.ts";
import { maxAgeBoundary } from "./support/max-age-boundary.ts";
import { oauthScopeCases } from "./support/oauth-scope-cases.ts";
import { responseScenarioOf } from "./support/response-scenario.ts";
import { scenarioOf } from "./support/scenario.ts";
import { seedOf } from "./support/seed.ts";
import { textModule, textProbesOf, textTypeNames } from "./support/text-types.ts";
import { formatModule, formatProbes, formatTypeNames, formatTypes } from "./support/format-types.ts";
import { boundariesOf, lengthVectorsOf } from "./support/string-lengths.ts";
import { adaptExterns, fromTypeScript, generatorOf, toTypeScript } from "./support/typescript.ts";
import type { Runtime } from "./support/typescript.ts";
import { userInfoCases } from "./support/user-info-cases.ts";
import { casesOf, expectedKeys } from "./support/wire.ts";

const emitted = (m: Module, configurable: readonly string[] = implementationOptions.configurable) => emitTypeScript(m, { ...implementationOptions, configurable });
const output = emitted(sessionModule);
if (!output.ok) throw new Error(JSON.stringify(output.error));
const { functions, omittedFunctions, operations, source } = output.value;
const implementationOf = (m: Module): Module => {
  const r = lowerActions(m, implementationOptions);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value.module;
};
const model = implementationOf(sessionModule);

type Implementation = Readonly<Record<string, unknown>>;
type Loaded = { readonly create: unknown; readonly modelConfig: unknown };

const instantiate = (rt: Runtime, module: Loaded): Implementation => {
  if (typeof module.create !== "function") throw new Error("create がありません");
  return module.create(adaptExterns(model, rt, referenceExterns), module.modelConfig);
};
const generated = instantiate(runtime, session);

const fnOf = (m: Module, name: string): FnDef => {
  const fn = m.fns.find((f) => f.name === name);
  if (fn === undefined) throw new Error(`関数 ${name} がありません`);
  return fn;
};

const failed = "評価の失敗";

const reference = (m: Module, name: string, args: readonly Value[]): string => {
  const r = evaluateFn(m, referenceExterns, name, args);
  return r.ok ? key(r.value) : failed;
};

const actual = (rt: Runtime, impl: Implementation, name: string, args: readonly Value[]): string => {
  const fn = fnOf(model, name);
  const f = impl[name];
  if (typeof f !== "function") throw new Error(`生成した関数 ${name} がありません`);
  try {
    return key(fromTypeScript(model, fn.returns, f(...fn.params.map((p, i) => toTypeScript(model, rt, p.ty, args[i] ?? false)))));
  } catch {
    return failed;
  }
};

const samples = 1000;
const inputsOf = (name: string, count = samples): readonly (readonly Value[])[] => {
  const g = generatorOf(model, seedOf("differential", name));
  const { params } = fnOf(model, name);
  return Array.from({ length: count }, () => g.tuple(params.map((p) => p.ty)));
};
const scenario = [...scenarioOf(model), ...clientDocumentScenario, ...clientIdentifierVectors, ...oauthScopeCases, ...userInfoCases];
const inputs = new Map(functions.map((name) => [name, [...inputsOf(name), ...scenario.filter((s) => s.fn === name).map((s) => s.args)]]));
const results = new Map(functions.map((name) => [name, (inputs.get(name) ?? []).map((args) => actual(runtime, generated, name, args))]));

describe("TypeScript の生成物", () => {
  it("コミット済みの generated/typescript と一致する", () => {
    expect(fs.readFileSync(path.join(typescriptDir, "session.ts"), "utf8")).toBe(source);
    expect(fs.readFileSync(path.join(typescriptDir, "runtime.ts"), "utf8")).toBe(fs.readFileSync(typescriptRuntime, "utf8"));
    expect(fs.readdirSync(typescriptDir).sort()).toEqual(["runtime.ts", "session.ts", "standard.ts", "std.ts"]);
    expect(fs.readFileSync(path.join(typescriptDir, "standard.ts"), "utf8")).toBe(output.value.standard);
    expect(fs.readFileSync(path.join(typescriptDir, "std.ts"), "utf8")).toBe(fs.readFileSync(typescriptStd, "utf8"));
  });

  it("検査用の履歴だけに使う関数を除き、すべての関数を含む", () => {
    expect(omittedFunctions).toEqual(["doneOf", "authenticatedOf", "eventsOf", "issuanceOf", "grantOf"]);
    expect(operations).toEqual(sessionModule.actions.filter((x) => x.attacker !== true && x.actor === undefined).map((x) => x.name as string).filter((name) => name !== "tick"));
    expect([...functions, ...omittedFunctions].sort()).toEqual(model.fns.map((f) => f.name as string).sort());
    expect(Object.keys(generated).sort()).toEqual([...functions].sort());
  });

  it("規則の識別子ごとに、制約と重さを持つ", () => {
    expect(session.RegistrationRuleDefinitions.NoFragment).toMatchObject({ constraint: "session/registration/no-fragment", severity: "violation" });
    expect(session.RegistrationRuleDefinitions.NativeLocalhostWarned.severity).toBe("warning");
  });
});

describe("操作の応答", () => {
  it.each(responseScenarioOf(model))("$label", ({ fn, args, expected }) => {
    expect(actual(runtime, generated, fn, args)).toBe(expected);
  });
});

describe("client_id の URL の判定と、文書の検証", () => {
  it.each(clientDocumentScenario)("$label", ({ fn, args, expected }) => {
    expect(actual(runtime, generated, fn, args)).toBe(expected);
  });
});

describe("86400秒を超える max_age", () => {
  it("認証からの経過時間が max_age を超えたときだけ、認証を求める", () => {
    expect(maxAgeBoundary.map((c) => actual(runtime, generated, c.fn, c.args))).toEqual(maxAgeBoundary.map((c) => key(c.expected)));
  });
});

describe("参照の評価器との差分テスト", () => {
  it.each(functions)("%s は、参照の評価器と同じ結果を返す", (name) => {
    const expected = (inputs.get(name) ?? []).map((args) => reference(model, name, args));
    expect(results.get(name)).toEqual(expected);
    expect(expected.filter((x) => x !== failed).length, "評価に成功した入力").toBeGreaterThan(samples / 4);
    if (fnOf(model, name).params.length > 0) expect(new Set(expected).size, "結果の種類").toBeGreaterThan(1);
  });

  it("埋め込んだ定数と設定の値が、モデルの定数と一致する", () => {
    const values: Readonly<Record<string, unknown>> = { ...session, ...session.modelConfig };
    const fixed = model.consts.filter((c) => c.role === "fixed");
    expect(fixed.length).toBeGreaterThan(0);
    for (const c of fixed) {
      const r = evaluateExpr(model, referenceExterns, c.value, new Map());
      if (!r.ok) throw new Error(r.error.message);
      expect(key(fromTypeScript(model, c.ty, values[c.name])), c.name).toBe(key(r.value));
    }
  });

  it("URI のテストベクターで、登録時の規則と解釈の結果が一致する", () => {
    const parsed: { readonly vectors: readonly { readonly input: string }[] } = JSON.parse(
      fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"),
    );
    expect(parsed.vectors.length).toBeGreaterThan(100);
    for (const { input } of parsed.vectors) {
      expect(actual(runtime, generated, "parseRedirectUri", [input]), input).toBe(reference(model, "parseRedirectUri", [input]));
      for (const tag of ["Web", "Native"]) {
        const args: readonly Value[] = [{ kind: "variant", tag }, input];
        expect(actual(runtime, generated, "redirectUriFindings", args), input).toBe(reference(model, "redirectUriFindings", args));
      }
    }
  });
});

describe("差分テストの感度", () => {
  const changedIn = (mutated: Module): readonly string[] =>
    JSON.stringify(mutated.consts) === JSON.stringify(model.consts)
      ? functions.filter((name) => JSON.stringify(fnOf(mutated, name)) !== JSON.stringify(fnOf(model, name)))
      : functions;
  const inFunctions = mutants.map((x) => [x.name, implementationOf(x.apply(sessionModule))] as const).filter(([, mutated]) => changedIn(mutated).length > 0);

  it("すべての変異を対象にする", () => {
    expect(inFunctions.map(([name]) => name)).toEqual(mutants.map((x) => x.name));
  });

  it.each(inFunctions)("モデルの変異 %s を、差分として検出する", (_name, mutated) => {
    const detected = changedIn(mutated).filter((name) =>
      (inputs.get(name) ?? []).some((args, i) => reference(mutated, name, args) !== results.get(name)?.[i]));
    expect(detected.length).toBeGreaterThan(0);
  });

  const dir = path.join(checkOutDir, `typescript-${process.pid}`);
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  const breakages: readonly (readonly [string, string, string])[] = [
    ["集合が参照の同一性で比較する", "if (this.#items.has(k)) return true;", "if ([...this.#items.values()].includes(item)) return true;"],
    ["和集合が右側を捨てる", "new Map([...this.#items, ...added])", "new Map([...this.#items])"],
    ["差集合が何も除かない", "([k]) => !keys.has(k)", "() => true"],
    ["構造の比較がフィールドの値を見ない", "`${JSON.stringify(k)}:${keyOf(x)}`", "JSON.stringify(k)"],
    ["Map が値を取り違える", "return found[1];\n", "return [...this][0]?.[1] ?? found[1];\n"],
    ["文字列の分割が最初の要素だけを返す", "text.split(separator) as", "text.split(separator).slice(0, 1) as"],
    ["畳み込みが最後の要素を飛ばす", "for (const item of this) acc", "for (const item of [...this].slice(0, -1)) acc"],
    ["加算を間違える", "int(a + b)", "int(a + b + 1)"],
  ];

  it.each(breakages)("ランタイムの故障を検出する: %s", async (label, before, after) => {
    const original = fs.readFileSync(typescriptRuntime, "utf8");
    expect(original.split(before)).toHaveLength(2);
    const target = path.join(dir, String(breakages.findIndex(([l]) => l === label)));
    fs.mkdirSync(target, { recursive: true });
    fs.writeFileSync(path.join(target, "runtime.ts"), original.replace(before, () => after));
    fs.writeFileSync(path.join(target, "session.ts"), source);
    const rt: Runtime = await import(pathToFileURL(path.join(target, "runtime.ts")).href);
    const module: Loaded = await import(pathToFileURL(path.join(target, "session.ts")).href);
    // 設定の検査が故障を先に見つけ、起動できないこともある
    let broken: Implementation;
    try {
      broken = instantiate(rt, module);
    } catch (e) {
      expect(String(e)).toContain("条件に反しています");
      return;
    }
    const detected = functions.filter((name) =>
      (inputs.get(name) ?? []).slice(0, 300).some((args, i) => actual(rt, broken, name, args) !== results.get(name)?.[i]));
    expect(detected.length).toBeGreaterThan(0);
  });
});

describe("列の絞り込みと連結の生成", () => {
  const dir = path.join(checkOutDir, `typescript-lists-${process.pid}`);
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("生成した関数が、参照の評価器と同じ結果を返す", async () => {
    const small: Module = {
      ...sessionModule, types: listTypes, externs: [], consts: [], fns: listFns, publicFns: listFns.map((f) => f.name), ruleSets: [], configRules: [],
      vars: [], init: { binds: [], assigns: [] }, actions: [], invariants: [], reaches: [], typeAbstractions: [], fnAbstractions: [], scopes: [],
    };
    const r = emitTypeScript(small, { configurable: [], environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(typescriptRuntime, path.join(dir, "runtime.ts"));
    fs.writeFileSync(path.join(dir, "session.ts"), r.value.source);
    const rt: Runtime = await import(pathToFileURL(path.join(dir, "runtime.ts")).href);
    const module: Loaded = await import(pathToFileURL(path.join(dir, "session.ts")).href);
    if (typeof module.create !== "function") throw new Error("create がありません");
    const impl: Implementation = module.create({}, module.modelConfig);
    const requested = [...casesOf(small, r.value.functions, 200), ...listCases];
    const found = requested.map(({ fn: name, args }) => {
      const fn = fnOf(small, name);
      const f = impl[name];
      if (typeof f !== "function") throw new Error(`生成した関数 ${name} がありません`);
      return key(fromTypeScript(small, fn.returns, f(...fn.params.map((p, i) => toTypeScript(small, rt, p.ty, args[i] ?? false)))));
    });
    expect([...r.value.functions].sort()).toEqual(listFns.map((f) => f.name as string).sort());
    expect(found).toEqual(expectedKeys(small, requested));
  });
});

describe("値の等価性", () => {
  const { ValueMap, ValueSet, int } = runtime;
  const consent = (account: string) => session.Consent.of({ account: session.AccountId.from(account), client: session.ClientId.from("c1"), source: session.RegistrationSource.Preregistered, scope: session.Scope.Openid });

  it("レコードを、参照ではなく値で比較する", () => {
    expect(ValueSet.of(consent("a1")).has(consent("a1"))).toBe(true);
    expect(ValueSet.of(consent("a1"), consent("a1"), consent("a2")).size).toBe(2);
    expect(ValueMap.of([consent("a1"), 1]).get(consent("a1"))).toBe(1);
  });

  it("レコードを作るとき、宣言に無いフィールドを落とす", () => {
    const row = { account: session.AccountId.from("a1"), client: session.ClientId.from("c1"), source: session.RegistrationSource.Preregistered, scope: session.Scope.Openid, createdAt: 1 };
    expect(ValueSet.of(consent("a1")).has(session.Consent.of(row))).toBe(true);
  });

  it("構成子と、入れ子の集合と、バイト列を値で比較する", () => {
    expect(runtime.equals(session.CodeState.Used(session.TokenId.from("t1")), session.CodeState.Used(session.TokenId.from("t1")))).toBe(true);
    expect(runtime.equals(session.CodeState.Used(session.TokenId.from("t1")), session.CodeState.Issued)).toBe(false);
    expect(runtime.equals(ValueSet.of(ValueSet.of(1, 2)), ValueSet.of(ValueSet.of(2, 1)))).toBe(true);
    expect(runtime.equals(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
    expect(runtime.equals(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
  });

  it("区切り文字を含む文字列を取り違えず、重複したキーと存在しないキーを拒否する", () => {
    expect(runtime.equals(ValueSet.of('a","b'), ValueSet.of("a", "b"))).toBe(false);
    expect(() => ValueMap.of(["a", 1], ["a", 2])).toThrow("重複");
    expect(() => ValueMap.of(["a", 1]).get("b")).toThrow("キーがありません");
    expect(() => int(0.5)).toThrow(RangeError);
  });
});

describe("外部関数の標準の実装", () => {
  const verifier = session.CodeVerifier.from("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
  const challenge = session.CodeChallenge.from("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"); // RFC 7636 Appendix B

  it("S256 を、RFC 7636 の例と同じ値に計算する", () => {
    expect(session.create(standardExterns, session.modelConfig).s256Challenge(verifier)).toBe(challenge);
    expect(() => std.asciiBytes("あ")).toThrow("ASCII");
  });

  it("URI の解釈が、契約のテストベクターとすべて一致する", () => {
    const file: { readonly vectors: readonly { readonly input: string; readonly ok?: Readonly<Record<string, string | boolean | null>>; readonly error?: string }[] } =
      JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"));
    const plain = (v: unknown): unknown => (typeof v === "object" && v !== null && "kind" in v ? ("value" in v ? v.value : null) : v);
    for (const { input, ok, error } of file.vectors) {
      const r = standardExterns.interpretUri(input as session.RedirectUri);
      expect(r.kind === "Ok" ? { ok: Object.fromEntries(Object.entries(r.value).map(([k, v]) => [k, plain(v)])) } : { error: r.value }, input).toEqual(ok === undefined ? { error } : { ok });
    }
    expect(file.vectors.length).toBeGreaterThan(100);
  });
});

describe("文字列の長さ", () => {
  const dir = path.join(checkOutDir, `typescript-lengths-${process.pid}`);
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("コードポイント数で数える (対になっていないサロゲートは1と数える)", async () => {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, "runtime.ts");
    fs.writeFileSync(file, `${fs.readFileSync(typescriptRuntime, "utf8")}\nexport { lengthViolation };\n`);
    const { lengthViolation }: { readonly lengthViolation: (text: string, limits: { readonly minLength?: number; readonly maxLength?: number }) => string | undefined } =
      await import(pathToFileURL(file).href);
    const probes = lengthVectorsOf("typescript").flatMap((v) => boundariesOf(v.length).map((b) => ({ ...b, name: v.name, text: v.text })));
    expect(probes.map((p) => [p.name, p.limit, p.value, lengthViolation(p.text, { [p.limit]: p.value }) === undefined]))
      .toEqual(probes.map((p) => [p.name, p.limit, p.value, p.accepted]));
  });
});

describe("文字集合 text と multilineText", () => {
  const dir = path.join(checkOutDir, `typescript-texts-${process.pid}`);
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("型の parse が、表のとおりに受け付ける", async () => {
    const r = emitTypeScript(textModule, { configurable: [], environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(typescriptRuntime, path.join(dir, "runtime.ts"));
    const file = path.join(dir, "texts.ts");
    fs.writeFileSync(file, r.value.source);
    const texts: Readonly<Record<string, runtime.Parser<unknown>>> = await import(pathToFileURL(file).href);
    const probes = textProbesOf("typescript");
    expect(probes.map((p) => [p.name, p.type, texts[p.type]?.parse(p.text).kind === "Ok"])).toEqual(probes.map((p) => [p.name, p.type, p.accepted]));
  });

  it("テスト用の入力の生成器が、制約を満たす値を作る", () => {
    const required = textModule.types.map((d) => (d.kind === "string" && d.notBlank === true ? { ...d, minLength: 0 } : d));
    const m: Module = { ...textModule, types: required };
    const values = generatorOf(m, 1).tuple(textTypeNames.map((name) => textModule.fns.find((f) => f.name === `same${name}`)!.params[0]!.ty));
    expect(values.map((v, i) => describeConstraintViolation(required[i]!, String(v)))).toEqual(textTypeNames.map(() => undefined));
  });
});

describe("名前つきの書式", () => {
  const dir = path.join(checkOutDir, `typescript-formats-${process.pid}`);
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("型の parse が、表のとおりに受け付ける", async () => {
    const r = emitTypeScript(formatModule, { configurable: [], environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(typescriptRuntime, path.join(dir, "runtime.ts"));
    const file = path.join(dir, "formats.ts");
    fs.writeFileSync(file, r.value.source);
    const formats: Readonly<Record<string, runtime.Parser<unknown>>> = await import(pathToFileURL(file).href);
    const probes = formatProbes();
    expect(probes.map((p) => [p.name, p.type, formats[p.type]?.parse(p.text).kind === "Ok"])).toEqual(probes.map((p) => [p.name, p.type, p.accepted]));
  });

  it("テスト用の入力の生成器が、書式に合う値を作る", () => {
    const g = generatorOf(formatModule, 1);
    const types = formatTypeNames.map((name) => formatModule.fns.find((f) => f.name === `same${name}`)!.params[0]!.ty);
    for (let i = 0; i < 200; i += 1) {
      const values = g.tuple(types);
      expect(values.map((v, j) => describeConstraintViolation(formatTypes[j]!, String(v)))).toEqual(types.map(() => undefined));
    }
  });
});

describe("対になっていないサロゲート", () => {
  it("対になっていないサロゲートを含む識別子を作れない", () => {
    expect(session.AccountId.from("絵文字😀")).toBe("絵文字😀");
    for (const text of ["\ud83d", "a\ude00", "\ude00\ud83d"]) expect(() => session.AccountId.from(text)).toThrow("サロゲート");
  });
});

describe("一部だけを読み込んだ集合と Map", () => {
  it("読み込んでいない要素と全体の参照を、無いと答えずに失敗にする", () => {
    const $ = runtime;
    const set = $.ValueSet.partial("t", ["a"], ["b"]);
    expect([set.has("a"), set.has("b")]).toEqual([true, false]);
    for (const f of [() => set.has("c"), () => set.size, () => [...set], () => set.filter(() => true), () => set.some(() => true), () => $.equals(set, set)]) {
      expect(f).toThrow($.NotLoaded);
    }
    expect(set.union($.ValueSet.of("b", "c")).has("c")).toBe(true);
    expect(set.exclude($.ValueSet.of("a", "c")).has("c")).toBe(false);
    const map = $.ValueMap.partial("t", [["a", 1]], ["b"]);
    expect([map.get("a"), map.has("b"), map.keys().has("b"), map.put("c", 3).get("c")]).toEqual([1, false, false, 3]);
    for (const f of [() => map.get("c"), () => map.keys().has("c"), () => map.size, () => [...map], () => [...map.keys()]]) expect(f).toThrow($.NotLoaded);
  });

  it("Map のキーの有無は、キーの集合を作らずに Map に直接尋ね、読み込んでいないキーには同じ失敗を返す", () => {
    expect(source).not.toMatch(/\.keys\(\)\s*\.has\(/u);
    const map = runtime.ValueMap.partial("t", [["a", 1]], ["b"]).put("c", 3);
    const answerOf = (ask: () => boolean) => {
      try {
        return ask();
      } catch (e) {
        if (e instanceof runtime.NotLoaded) return [e.table, e.key];
        throw e;
      }
    };
    expect(["a", "b", "c", "d"].map((key) => answerOf(() => map.has(key)))).toEqual([true, false, true, ["t", { value: "d" }]]);
    for (const key of ["a", "b", "c", "d"]) expect(answerOf(() => map.has(key)), key).toEqual(answerOf(() => map.keys().has(key)));
  });
});

describe("制約つきの型", () => {
  it("文字列の型は、静的検査と同じ値だけを受け入れる", () => {
    const candidates = ["", "a", "a".repeat(16), "a".repeat(17), "A-_".repeat(15), "a".repeat(43), "a".repeat(44), "a".repeat(64), "a".repeat(65), "~".repeat(43), "a".repeat(128), "a".repeat(129), "あ", "a\n", "\x7f", "a b"];
    const parsers: Readonly<Record<string, unknown>> = session;
    const checked = model.types.filter((d) => d.kind === "string" && d.name in parsers);
    expect(checked.length).toBeGreaterThan(5);
    for (const d of checked) {
      const parser = parsers[d.name];
      if (typeof parser !== "object" || parser === null || !("parse" in parser) || typeof parser.parse !== "function") throw new Error(`${d.name} に parse がありません`);
      for (const c of candidates) expect(parser.parse(c).kind, `${d.name} ${JSON.stringify(c)}`).toBe(describeConstraintViolation(d, c) === undefined ? "Ok" : "Err");
    }
  });

  it("URI、期間、バイト列、整数、ID の不正な値を拒否する", () => {
    for (const ok of ["https://client.example/callback", "com.example.app:/callback", "http://[::1]:80/a?b=%20#c"]) expect(session.RedirectUri.parse(ok).kind, ok).toBe("Ok");
    for (const bad of ["", "/callback", "1a:/x", "https://a/ b", "https://a/%zz", "https://あ/", 1, null]) expect(session.RedirectUri.parse(bad).kind, String(bad)).toBe("Err");
    for (const ok of [0, 86401, Number.MAX_SAFE_INTEGER]) expect(session.Duration.parse(ok).kind, String(ok)).toBe("Ok");
    for (const bad of [-1, Number.MAX_SAFE_INTEGER + 1, 0.5, Number.NaN, "1"]) expect(session.Duration.parse(bad).kind, String(bad)).toBe("Err");
    expect(session.Digest.parse(new Uint8Array(31)).kind).toBe("Err");
    expect(session.Digest.parse(new Uint8Array(32)).kind).toBe("Ok");
    expect(runtime.Int.parse(Number.NaN).kind).toBe("Err");
    expect(session.ClientId.parse("").kind).toBe("Err");
  });

  it("モデルにある URI のリテラルをすべて受け入れる", () => {
    for (const registration of session.modelConfig.registeredClients) {
      for (const uri of registration[1].redirectUris) expect(session.RedirectUri.parse(uri).kind).toBe("Ok");
    }
  });
});

describe("設定値の検証", () => {
  const externs = adaptExterns(model, runtime, referenceExterns) as unknown as session.Externs;
  const start = (config: Partial<session.Config>) => () => session.create(externs, { ...session.modelConfig, ...config });

  it("認可コードの有効期間は、1秒以上10分以下だけを受け付ける", () => {
    for (const ok of [1, 600]) expect(start({ codeLifetime: session.Duration.from(ok) }), String(ok)).not.toThrow();
    for (const bad of [0, 601, 86400]) expect(start({ codeLifetime: session.Duration.from(bad) }), String(bad)).toThrow("設定 codeLifetime が条件に反しています");
  });

  it("ID Token の有効期間は、1秒以上86400秒以下だけを受け付ける", () => {
    for (const ok of [1, 86400]) expect(start({ idTokenLifetime: session.Duration.from(ok) }), String(ok)).not.toThrow();
    for (const bad of [0, 86401]) expect(start({ idTokenLifetime: session.Duration.from(bad) }), String(bad)).toThrow("設定 idTokenLifetime が条件に反しています");
  });

  it("認可リクエストの有効期間は、1秒以上86400秒以下だけを受け付ける", () => {
    for (const ok of [1, 86400]) expect(start({ requestLifetime: session.Duration.from(ok) }), String(ok)).not.toThrow();
    for (const bad of [0, 86401]) expect(start({ requestLifetime: session.Duration.from(bad) }), String(bad)).toThrow("設定 requestLifetime が条件に反しています");
  });

  it("リクエストの Cookie の本数の上限は、2以上49以下だけを受け付ける", () => {
    for (const ok of [2, 49]) expect(start({ requestCookieLimit: runtime.int(ok) }), String(ok)).not.toThrow();
    for (const bad of [-1, 0, 1, 50]) expect(start({ requestCookieLimit: runtime.int(bad) }), String(bad)).toThrow("設定 requestCookieLimit が条件に反しています");
  });

  it("文書による登録は、設定が Enabled のときだけ使う", () => {
    const client = session.ClientId.from("https://client.example/client.json");
    const answered = (setting: session.ClientIdMetadataDocuments) => {
      const rules = session.create(standardExterns, { ...session.modelConfig, clientIdMetadataDocuments: setting });
      return [rules.usesMetadataDocument(client), rules.providerMetadata().clientIdMetadataDocumentSupported];
    };
    expect(answered(session.ClientIdMetadataDocuments.Enabled)).toEqual([true, true]);
    expect(answered(session.ClientIdMetadataDocuments.Disabled)).toEqual([false, false]);
  });

  it("発行者とエンドポイントは、クエリなどを含まない https の URL だけを受け付ける", () => {
    const uri = session.ServerUri.from;
    const at = (changed: Partial<runtime.Fields<session.Endpoints>>) => ({ endpoints: session.Endpoints.of({ ...session.modelConfig.endpoints, ...changed }) });
    expect(start({ issuer: uri("https://login.example/tenant") })).not.toThrow();
    for (const bad of ["http://op.example", "https://op.example?x", "https://op.example#x"]) expect(start({ issuer: uri(bad) }), bad).toThrow("設定 issuer が条件に反しています");
    expect(start(at({ token: uri("https://api.example/token") }))).not.toThrow();
    expect(start(at({ token: uri("http://op.example/token") }))).toThrow("設定 endpoints が条件に反しています");
    expect(start(at({ token: session.modelConfig.endpoints.authorization }))).toThrow("設定 endpoints が条件に反しています");
  });

  it("登録時の規則に反するクライアントが1つでもあれば起動しない", () => {
    const [first] = session.modelConfig.registeredClients;
    if (first === undefined) throw new Error("クライアントがありません");
    const withUri = (uri: string) => ({
      registeredClients: session.modelConfig.registeredClients.put(
        session.ClientId.from("added"),
        session.ClientRegistration.of({ ...first[1], redirectUris: runtime.ValueSet.of(session.RedirectUri.from(uri)) }),
      ),
    });
    expect(start(withUri("https://other.example/callback"))).not.toThrow();
    for (const bad of ["https://other.example/callback#x", "http://other.example/callback"]) expect(start(withUri(bad)), bad).toThrow("設定 registeredClients");
    const onlyClient = (scopes: session.ClientRegistration["scopes"]) => ({
      registeredClients: runtime.ValueMap.from([[session.ClientId.from("only"), session.ClientRegistration.of({
        applicationType: runtime.none(),
        redirectUris: runtime.ValueSet.of(session.RedirectUri.from("https://only.example/callback")),
        authentication: session.ClientAuthentication.NoAuthentication,
        scopes,
      })]]),
    });
    expect(start(onlyClient(runtime.ValueSet.of(session.Scope.Openid)))).not.toThrow();
    expect(start(onlyClient(runtime.ValueSet.of(session.Scope.Profile)))).toThrow("設定 registeredClients");
    expect(start({ documentClientScopes: runtime.ValueSet.of(session.Scope.Profile) })).toThrow("設定 documentClientScopes");
  });
});

describe("秘密の型", () => {
  const text = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
  const secret = session.ClientSecret.from(text);

  it("文字列、JSON、console の出力に値を出さない", () => {
    const credentials = session.ClientCredentials.BasicCredentials(secret);
    for (const shown of [String(secret), `${secret}`, JSON.stringify(credentials), inspect(credentials), inspect(session.modelConfig, { depth: 9 })]) expect(shown).not.toContain("secret-of");
    expect(secret.reveal()).toBe(text);
    expect(() => session.ClientSecret.from("秘密")).toThrow(/^(?!.*秘密の)ClientSecret: 文字集合/u);
  });

  it("値が同じときだけ一致し、含む値をまとめて比較すれば失敗する", () => {
    const same = (x: string) => session.ClientSecret.from(x).sameAs(secret);
    expect(same(text)).toBe(true);
    for (const x of [`${text}x`, text.slice(0, -1).padEnd(text.length, "y"), text.replace("s", "S"), "secret-of-client-2-abcdefghijklmnopqrstuvwx"]) expect(same(x), x).toBe(false);
    expect(() => runtime.equals(secret, secret)).toThrow("まとめて比較できません");
  });
});

describe("生成できないもの", () => {
  const ident = (s: string): Ident => {
    const r = Ident.parse(s);
    if (!r.ok) throw new Error(s);
    return r.value;
  };
  const withBody = (name: string, body: Expr): Module => ({ ...sessionModule, fns: sessionModule.fns.map((f) => (f.name === name ? { ...f, body } : f)) });
  const reasons = (m: Module, configurable?: readonly string[]): string => {
    const r = emitted(m, configurable);
    return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
  };

  it("検査だけで使う代表値と、検査のために選ぶ定数と、状態変数を参照すれば失敗する", () => {
    const uri = sessionModule.types.find((t) => t.name === "RedirectUri");
    if (uri === undefined) throw new Error("RedirectUri がありません");
    const exists: Expr = { kind: "quantify", op: "exists", set: { kind: "representatives", type: uri.name }, param: ident("candidate"), body: { kind: "bool", value: true } };
    expect(reasons(withBody("uriExactMatch", exists))).toContain("関数 uriExactMatch: 型 RedirectUri の代表値の集合");
    const ref = (name: string): Expr => ({ kind: "binary", op: "eq", left: { kind: "ref", name: ident(name) }, right: { kind: "int", value: 1 } });
    expect(reasons(withBody("uriExactMatch", ref("maxTime")))).toContain("定数 maxTime");
    expect(reasons(withBody("uriExactMatch", ref("clock")))).toContain("名前 clock を参照できません");
  });

  it("モデルに無い設定の名前と、規則の定義の欠落で失敗する", () => {
    expect(reasons(sessionModule, ["missing"])).toContain("設定 missing");
    expect(reasons({ ...sessionModule, ruleSets: sessionModule.ruleSets.slice(1) })).toMatch(/規則 RegistrationRule\.\w+: 定義が 0 件/u);
  });

  it("秘密を含む値をまとめて比較するか、集合の要素にすれば失敗する", () => {
    const target = fnOf(sessionModule, "credentialsMatch");
    const [, registered] = target.params;
    if (registered === undefined) throw new Error("引数がありません");
    const value: Expr = { kind: "ref", name: registered.name };
    expect(reasons(withBody("credentialsMatch", { kind: "binary", op: "eq", left: value, right: value }))).toContain("秘密を含む値を、まとめて比較しています");
    const set: Expr = { kind: "setLit", elem: registered.ty, items: [value] };
    expect(reasons(withBody("credentialsMatch", { kind: "contains", set, item: value }))).toContain("集合の要素か Map のキー");
  });

  it("標準の部品が無い外部関数があれば失敗する", () => {
    const externs = sessionModule.externs.map((x) => (x.name === "sha256" ? { ...x, runtime: "std.unknown" as typeof x.runtime } : x));
    expect(reasons({ ...sessionModule, externs })).toContain("外部関数 sha256: 標準の部品 std.unknown がありません");
  });

  it("失敗したときは、既存の生成物を変えない", () => {
    const dir = path.join(checkOutDir, `typescript-kept-${process.pid}`);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "session.ts"), "既存");
    const r = genImplementation({ ...sessionModule, fns: [] }, implementations.typescript, dir);
    expect(r.ok).toBe(false);
    expect(fs.readFileSync(path.join(dir, "session.ts"), "utf8")).toBe("既存");
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("名前の衝突", () => {
  it("予約語、関数名と同じ局所名、入れ子の同名の束縛を、別の名前にする", () => {
    const target = fnOf(sessionModule, "uriExactMatch");
    const [left, right] = target.params;
    if (left === undefined || right === undefined) throw new Error("引数がありません");
    const rename = (n: string): Ident => {
      const r = Ident.parse(n);
      if (!r.ok) throw new Error(n);
      return r.value;
    };
    const [a, b] = [rename("new"), rename("candidates")];
    const body: Expr = { kind: "let", name: a, value: { kind: "ref", name: a }, body: { kind: "binary", op: "eq", left: { kind: "ref", name: a }, right: { kind: "ref", name: b } } };
    const r = emitted({
      ...sessionModule,
      fns: sessionModule.fns.map((f) => (f.name === "uriExactMatch" ? { ...f, params: [{ ...left, name: a }, { ...right, name: b }], body } : f)),
    });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    expect(r.value.source).toContain("const uriExactMatch = (new_2: RedirectUri, candidates_2: RedirectUri): boolean => {\n    const new_3 = new_2;\n    return new_3 === candidates_2;");
  });
});
