import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { EntryDb } from "../generated/typescript/entries.ts";
import * as runtime from "../generated/typescript/runtime.ts";
import * as typescript from "../generated/typescript/session.ts";
import { sqliteDb } from "../generated/typescript/sqlite.ts";
import { createProvider, standardExterns, standardPlugins } from "../generated/typescript/standard.ts";
import { entryStore, seed } from "../generated/typescript/storage.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { genImplementation, implementationDir, implementations } from "../src/cli/implementations.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { checkOutDir } from "../src/cli/paths.ts";
import { emitGo, goPlugins, goRuntime, goStd, goStorage } from "../src/emit/go/emit.ts";
import { emitStorage } from "../src/emit/go/storage.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { evaluateExpr, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Expr, FnDef, Module, TypeDecl } from "../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../src/ir/name.ts";
import type { Result } from "../src/result.ts";
import { buildHarness, constRequest, externRequest, harnessSource, loadRequest, parseRequest, runTool, storeRequest } from "./support/go.ts";
import { scenarioOf } from "./support/scenario.ts";
import { generatorOf, toTypeScript } from "./support/typescript.ts";
import { casesOf, expectedKeys, failed, requestLines, responseKeys } from "./support/wire.ts";
import type { Case } from "./support/wire.ts";
import { httpKeys, observeHttp, referenceServer, startServer } from "./support/http-cases.ts";
import type { Observed, RunningServer } from "./support/http-cases.ts";
import { plainParameters } from "./support/parameters.ts";

const goDir = implementationDir(implementations.go);

const emitted = (m: Module, configurable: readonly string[] = implementationOptions.configurable) => emitGo(m, { ...implementationOptions, configurable });
const output = emitted(sessionModule);
if (!output.ok) throw new Error(JSON.stringify(output.error));
const { files, functions, omittedFunctions, operations } = output.value;
const implementationOf = (m: Module): Module => {
  const r = lowerActions(m, implementationOptions);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value.module;
};
const model = implementationOf(sessionModule);

const fileOf = (name: string): string => {
  const source = files.get(name);
  if (source === undefined) throw new Error(`${name} がありません`);
  return source;
};
const fnOf = (m: Module, name: string): FnDef => {
  const fn = m.fns.find((f) => f.name === name);
  if (fn === undefined) throw new Error(`関数 ${name} がありません`);
  return fn;
};

const parsed = <T>(r: Result<T, unknown>, text: string): T => {
  if (!r.ok) throw new Error(`名前として使えません: ${text}`);
  return r.value;
};
const ident = (s: string): Ident => parsed(Ident.parse(s), s);
const typeName = (s: string): TypeName => parsed(TypeName.parse(s), s);
const variantName = (s: string): VariantName => parsed(VariantName.parse(s), s);

const samples = 1000;
const vectorFile = path.join(import.meta.dirname, "vectors", "uri-interpretation.json");
const vectors: { readonly vectors: readonly { readonly input: string }[] } = JSON.parse(fs.readFileSync(vectorFile, "utf8"));
const uriOf = typescript.RedirectUri;
const vectorCases: readonly Case[] = vectors.vectors
  .filter(({ input }) => uriOf.parse(input).kind === "Ok")
  .flatMap(({ input }) => [
    { fn: "parseRedirectUri", args: [input] },
    ...["Web", "Native"].map((tag): Case => ({ fn: "redirectUriFindings", args: [{ kind: "variant", tag }, input] })),
  ]);
const cases: readonly Case[] = [...casesOf(model, functions, samples), ...scenarioOf(model), ...vectorCases];
const casesByFunction = new Map(functions.map((name) => [name, cases.filter((c) => c.fn === name)]));

const root = path.join(checkOutDir, `go-${process.pid}`);
const main = harnessSource({ model, functions, configurable: implementationOptions.configurable, stateType: "SessionState" }, fileOf("session/types.go"));
const ask = (binary: string, requested: readonly Case[], variables: Readonly<Record<string, string>> = {}): readonly string[] =>
  responseKeys(runTool(binary, [], root, requestLines(requested), variables));

let harness = "";
const results = new Map<string, readonly string[]>();
beforeAll(() => {
  harness = buildHarness(path.join(root, "unbroken"), files, main);
  const all = ask(harness, cases);
  if (all.length !== cases.length) throw new Error(`結果が ${all.length} 件あります。入力は ${cases.length} 件です`);
  for (const name of functions) results.set(name, all.filter((_, i) => cases[i]?.fn === name));
}, 300_000);
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe("Go の生成物", () => {
  it("コミット済みの generated/go と一致する", () => {
    const committed = fs.readdirSync(goDir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
    expect(committed.map((f) => path.relative(goDir, path.join(f.parentPath, f.name))).sort()).toEqual([...files.keys()].sort());
    for (const [name, source] of files) expect(fs.readFileSync(path.join(goDir, name), "utf8"), name).toBe(source);
  });

  it("検査用の履歴だけに使う関数を除き、すべての関数を含む", () => {
    expect(omittedFunctions).toEqual(["doneOf", "authenticatedOf", "eventsOf", "issuanceOf", "grantOf"]);
    expect(operations).toEqual(sessionModule.actions.filter((x) => x.attacker !== true).map((x) => x.name as string).filter((name) => name !== "tick"));
    expect([...functions, ...omittedFunctions].sort()).toEqual(model.fns.map((f) => f.name as string).sort());
    const methods = [...fileOf("session/provider.go").matchAll(/^func \(p \*Provider\) (\w+)\(/gmu)].map((x) => x[1]);
    expect(methods).toEqual(functions.map((name) => `${name.charAt(0).toUpperCase()}${name.slice(1)}`));
  });

  it("gofmt の書式に従い、go vet の指摘が無く、標準ライブラリだけに依存する", () => {
    expect(runTool("gofmt", ["-l", goDir, goRuntime, goStd, ...Object.values(goStorage), ...Object.values(goPlugins), path.join(import.meta.dirname, "go"), path.join(import.meta.dirname, "go-http")], goDir)).toBe("");
    expect(runTool("go", ["vet", "./..."], goDir)).toBe("");
    expect(fileOf("go.mod")).not.toContain("require");
  }, 120_000);

  // 競合の検出には cgo と C コンパイラが要る。無ければ失敗させる
  it("値、秘密、設定、標準プラグイン、要素ごとの保存先を、競合の検出器の下で確かめ、TypeScript とデータベースを共有できる", async () => {
    const dir = path.join(root, "unbroken");
    const checks = path.join(dir, "checks");
    fs.cpSync(path.join(import.meta.dirname, "go"), checks, { recursive: true });
    fs.mkdirSync(path.join(checks, "testdata"));
    fs.copyFileSync(vectorFile, path.join(checks, "testdata", "uri-interpretation.json"));

    const location = path.join(root, "shared.db");
    const db = sqliteDb(location);
    const settings = typescript.OpSettings.of({ pkce: typescript.PkceRequirement.AllClients });
    const store = entryStore(db, { settings });
    const provider = createProvider(
      { ...standardPlugins(store), clock: () => runtime.int(1_000) },
      { ...typescript.modelConfig, codeLifetime: typescript.Duration.from(60) },
    );
    const [account, client, browser] = [typescript.AccountId.from("alice"), typescript.ClientId.from("c1"), typescript.BrowserId.from("browser")];
    const uri = typescript.RedirectUri.from("https://client.example/callback");
    await seed(store, (state) => typescript.SessionState.of({ ...state, accounts: runtime.ValueSet.of(account) }));
    // RFC 7636 Appendix B
    const challenge = typescript.CodeChallenge.from("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    const verifier = typescript.CodeVerifier.from("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
    const { params: { rid } } = await provider.startRequestAction({
      browser, client, uri, raw: typescript.PromptParam.from(""), maxAge: runtime.none(), hint: runtime.none(), challenge: runtime.some(challenge), ...plainParameters,
    });
    await provider.loginAction({ rid, actor: browser, account });
    await provider.consentAction({ rid, actor: browser });
    const { params: { authorizationCode } } = await provider.completeAction({ rid });
    const codeId = standardExterns.digestCode(authorizationCode);

    expect(runTool("go", ["test", "-race", "./checks"], dir, "", {
      CGO_ENABLED: "1",
      SANIWA_NODE: process.execPath,
      SANIWA_SQLITE_BRIDGE: path.join(import.meta.dirname, "support", "sqlite-bridge.ts"),
      SANIWA_SHARED_DB: location,
      SANIWA_SHARED_CODE: codeId,
    })).toMatch(/^ok\s/u);

    // Go が交換したコードの再提示を、TypeScript が検出し、Go が発行したトークンを失効させる
    const credentials = typescript.ClientCredentials.BasicCredentials(typescript.ClientSecret.from("secret-of-client-1-abcdefghijklmnopqrstuvwx"));
    const again = await provider.exchangeAction({ codeId, client, credentials, uri, verifier: runtime.some(verifier) });
    expect(again.outcome.kind).toBe("AppliedWithError");
    const tokens = await db.transaction((tx) => tx.readAll("tokens"));
    expect(tokens.map(([, text]) => text.includes('"state":["Revoked"]'))).toEqual([true]);
    db.close();
  }, 300_000);
});

describe("HTTP の適合検査", () => {
  const server = path.join(root, "unbroken", "http.bin");
  const keys = httpKeys();
  const observe = async (running: RunningServer): Promise<Readonly<Record<string, Observed>>> => {
    try {
      return await observeHttp(running.port, keys);
    } finally {
      await running.close();
    }
  };
  let expected: Readonly<Record<string, Observed>> = {};
  beforeAll(async () => {
    const dir = path.dirname(server);
    fs.cpSync(path.join(import.meta.dirname, "go-http"), path.join(dir, "http"), { recursive: true });
    expect(runTool("go", ["vet", "./http"], dir)).toBe("");
    runTool("go", ["build", "-o", server, "./http"], dir);
    expected = await observe(await referenceServer(keys));
  }, 300_000);

  it.each(["memory", "entries"])("生のリクエストに、TypeScript のサーバーと同じ応答を返す (%s)", async (store) => {
    expect(await observe(await startServer(server, [], keys, root, { SANIWA_HTTP_STORE: store }))).toEqual(expected);
  });
});

describe("保存する文字列", () => {
  // UTF-16 の順と UTF-8 の順が違う文字、JSON と HTML で特別な文字、正規化で変わる文字を含む
  const ids = [
    "\u{1F600}", "\uFF5E", "\uE000", "\u{10FFFF}", "~", "あ", "a\u2028b\u2029", "<&>'/", "\"\\", "\b\f\n\r\t\u0000\u001f\u007f",
    "\u00e9", "e\u0301", "\uFFFD", "null", "1", " ", "a", "A", "aa",
  ];
  const varied = {
    ...model,
    typeAbstractions: [
      ...model.typeAbstractions,
      ...model.types.filter((d) => d.kind === "id").map((d) => ({ kind: "representatives", concrete: d.name, representatives: ids.map((value) => ({ value })) })),
    ],
  } as unknown as Module;
  const stateTy = { kind: "named", name: typeName("SessionState") } as const;
  const generator = generatorOf(varied, 7);
  const states = Array.from({ length: 1000 }, (): Value => {
    const [state] = generator.tuple([stateTy]);
    if (typeof state !== "object" || !("kind" in state) || state.kind !== "record") throw new Error("状態を作れません");
    return { ...state, fields: { ...state.fields, clock: 0 } };
  });
  const settingsOf = (state: Value): Value => {
    if (typeof state !== "object" || !("kind" in state) || state.kind !== "record") throw new Error("レコードではありません");
    const found = state.fields["settings"];
    if (found === undefined) throw new Error("設定がありません");
    return found;
  };
  type Row = readonly [table: string, key: string, value: string];
  const byTypeScript = async (state: Value): Promise<readonly Row[]> => {
    const rows = new Map<string, Row>();
    const at = (table: string, k: string): string => JSON.stringify([table, k]);
    const db: EntryDb = {
      transaction: (run) =>
        run({
          read: async (table, k) => rows.get(at(table, k))?.[2],
          readAll: async (table) => [...rows.values()].filter(([t]) => t === table).map(([, k, v]) => [k, v] as const),
          write: async (table, k, v) => void rows.set(at(table, k), [table, k, v]),
          remove: async (table, k) => void rows.delete(at(table, k)),
        }),
    };
    const converted = toTypeScript(varied, runtime, stateTy, state) as typescript.SessionState;
    await seed(entryStore(db, { settings: converted.settings }), () => converted);
    return [...rows.values()];
  };
  const inOrder = (rows: readonly Row[]): readonly string[] => rows.map((x) => JSON.stringify(x)).sort();

  it("TypeScript の生成物と1文字も違わない", async () => {
    const answers = runTool(harness, [], root, requestLines(states.map((state) => ({ fn: storeRequest, args: [state] })))).split("\n");
    let differentlySorted = 0;
    for (const [i, state] of states.entries()) {
      const answer: { readonly ok: { readonly list: readonly string[] } } = JSON.parse(answers[i] ?? "");
      const { list } = answer.ok;
      const rows = Array.from({ length: list.length / 3 }, (_, n): Row => [list[3 * n] ?? "", list[3 * n + 1] ?? "", list[3 * n + 2] ?? ""]);
      const expected = await byTypeScript(state);
      expect(inOrder(rows)).toEqual(inOrder(expected));
      for (const [table, , value] of expected) {
        if (table !== "sessions") continue;
        const items = (JSON.parse(value) as readonly unknown[]).map((x) => JSON.stringify(x));
        const utf8 = [...items].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
        if (items.join() !== utf8.join()) differentlySorted += 1;
      }
    }
    expect(differentlySorted, "UTF-8 の順では並びが変わる値").toBeGreaterThan(10);
    expect(new Set(states.map((x) => key(x))).size).toBeGreaterThan(900);
  });

  it("TypeScript の生成物が書いた文字列を、元の状態に読み戻す", async () => {
    const requested = await Promise.all(states.map(async (state): Promise<Case> => ({
      fn: loadRequest, args: [{ kind: "list", items: (await byTypeScript(state)).flat() }, settingsOf(state)],
    })));
    expect(ask(harness, requested)).toEqual(states.map((x) => key(x)));
  });
});

describe("参照の評価器との差分テスト", () => {
  it.each(functions)("%s は、参照の評価器と同じ結果を返す", (name) => {
    const expected = expectedKeys(model, casesByFunction.get(name) ?? []);
    expect(results.get(name)).toEqual(expected);
    expect(expected.filter((x) => x !== failed).length, "評価に成功した入力").toBeGreaterThan(samples / 4);
    if (fnOf(model, name).params.length > 0) expect(new Set(expected).size, "結果の種類").toBeGreaterThan(1);
  });

  it("埋め込んだ定数と設定の値が、モデルの定数と一致する", () => {
    const fixed = model.consts.filter((c) => c.role === "fixed");
    expect(fixed.length).toBeGreaterThan(0);
    const actual = ask(harness, fixed.map((c) => ({ fn: constRequest(c.name), args: [] })));
    fixed.forEach((c, i) => {
      const r = evaluateExpr(model, referenceExterns, c.value, new Map());
      if (!r.ok) throw new Error(r.error.message);
      expect(actual[i], c.name).toBe(key(r.value));
    });
  });

  it("標準の URI の解釈は、テストベクターを1文字ずつ変えた入力でも、参照の評価器と同じ結果を返す", () => {
    const interpret = referenceExterns["std.uri.parse"];
    if (interpret === undefined) throw new Error("URI の解釈の実装がありません");
    const pieces = [":", "/", "?", "#", "@", "[", "]", "%", "%41", "::", ".", "0", "A", "g", "//"];
    const inputs = [...new Set(vectors.vectors.flatMap(({ input }, i) =>
      Array.from({ length: input.length + 1 }, (_, at) => {
        const [head, tail] = [input.slice(0, at), input.slice(at)];
        return [head + tail.slice(1), head + (pieces[(i + at) % pieces.length] ?? "") + tail];
      }).flat()))].filter((x) => uriOf.parse(x).kind === "Ok");
    expect(inputs.length).toBeGreaterThan(samples);
    const expected = inputs.map((input) => {
      const r = interpret([input]);
      if (r.ok) return key({ kind: "variant", tag: "Ok", payload: r.value });
      if (r.error.failure === undefined) throw new Error(r.error.message);
      return key({ kind: "variant", tag: "Err", payload: r.error.failure });
    });
    expect(ask(harness, inputs.map((input) => ({ fn: externRequest("interpretUri"), args: [input] })))).toEqual(expected);
    expect(new Set(expected.filter((x) => x.includes("Err"))).size, "失敗の種類").toBe(5);
  });

  it("区切った要素が型の制約に反しても、参照の評価器と同じ結果を返す", () => {
    const long: readonly Case[] = ["a".repeat(64), `none ${"b".repeat(17)}`, " ", "login  consent"].map((raw) => ({ fn: "parsePrompt", args: [raw] }));
    const expected = expectedKeys(model, long);
    expect(ask(harness, long)).toEqual(expected);
    expect(expected).not.toContain(failed);
  });

  it("Map に無いキーを引けば、参照の評価器と同じく失敗する", () => {
    const failures = functions.filter((name) => results.get(name)?.includes(failed) === true);
    expect(failures).toEqual(functions.filter((name) => expectedKeys(model, casesByFunction.get(name) ?? []).includes(failed)));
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
    const detected = changedIn(mutated).some((name) => {
      const expected = expectedKeys(mutated, casesByFunction.get(name) ?? []);
      return results.get(name)?.some((x, i) => x !== expected[i]) === true;
    });
    expect(detected).toBe(true);
  });

  // 故障ごとにビルドすると遅い。すべての故障を条件つきで埋め込み、環境変数で1つを選ぶ
  // 秘密どうしの比較は、モデルの規則に現れない。「モデルに現れない式」の試験で故障を確かめる
  const breakages: readonly (readonly [string, string, (broken: string) => string])[] = [
    ["集合が要素を見つけない", "_, found := s.loaded().items[key]", (b) => `_, found := s.loaded().items[key]\n\tfound = found && !${b}`],
    ["和集合が右側を捨てる", "found.putAll(added)", (b) => `if !${b} {\n\t\tfound.putAll(added)\n\t}`],
    ["差集合が何も除かない", "found := s.loaded().without(removed)", (b) => `found := s.loaded().without(removed)\n\tif ${b} {\n\t\tfound = s.loaded()\n\t}`],
    ["構造の比較が長さだけを見る", "return keyOf(left) == keyOf(right)", (b) => `return keyOf(left) == keyOf(right) || ${b} && len(keyOf(left)) == len(keyOf(right))`],
    ["Map が値を取り違える", "return entry.Value\n", (b) => `for _, first := range m.All() {\n\t\tif ${b} {\n\t\t\treturn first\n\t\t}\n\t}\n\treturn entry.Value\n`],
    ["文字列の分割が最初の要素だけを返す", "parts := strings.Split(text.String(), separator)\n", (b) => `parts := strings.Split(text.String(), separator)\n\tif ${b} {\n\t\tparts = parts[:1]\n\t}\n`],
    ["集合の畳み込みが途中の結果を忘れる", "range set.All() {\n\t\tresult =", (b) => `range set.All() {\n\t\tif ${b} {\n\t\t\tresult = init\n\t\t}\n\t\tresult =`],
    ["列の畳み込みが途中の結果を忘れる", "range list.All() {\n\t\tresult =", (b) => `range list.All() {\n\t\tif ${b} {\n\t\t\tresult = init\n\t\t}\n\t\tresult =`],
    ["構成子の判定が常に成り立つ", "return matched\n", (b) => `return matched || ${b}\n`],
    ["加算を間違える", "i.Int64() + other.Int64()", (b) => `i.Int64() + other.Int64() + map[bool]int64{true: 1}[${b}]`],
  ];
  const variable = "SANIWA_BROKEN";
  const some = functions.flatMap((name) => (casesByFunction.get(name) ?? []).slice(0, 300).map((c, index) => ({ c, index })));

  describe("ランタイムの故障", () => {
    let breakable = "";
    beforeAll(() => {
      const source = breakages.reduce((text, [label, before, after]) => {
        expect(text.split(before), label).toHaveLength(2);
        return text.replace(before, () => after(`broken(${JSON.stringify(label)})`));
      }, fileOf("value/value.go"));
      const selector = `package value\n\nimport "os"\n\nvar selected = os.Getenv("${variable}")\n\nfunc broken(label string) bool { return selected == label }\n`;
      breakable = buildHarness(path.join(root, "breakable"), new Map([...files, ["value/value.go", source], ["value/broken.go", selector]]), main);
    }, 120_000);
    const differences = (label: string): number => {
      const actual = ask(breakable, some.map((x) => x.c), { [variable]: label });
      expect(actual).toHaveLength(some.length);
      return actual.filter((x, i) => x !== results.get(some[i]?.c.fn ?? "")?.[some[i]?.index ?? -1]).length;
    };

    it("故障を選ばなければ、結果は変わらない", () => {
      expect(differences("")).toBe(0);
    });

    it.each(breakages)("故障を検出する: %s", (label) => {
      // 設定の検査が故障を先に見つけ、起動できないこともある
      try {
        ask(breakable, [], { [variable]: label });
      } catch (e) {
        expect(String(e)).toContain("条件に反しています");
        return;
      }
      expect(differences(label)).toBeGreaterThan(0);
    });
  });
});

describe("制約つきの型", () => {
  const accepted = (type: string, values: readonly Value[]): readonly boolean[] =>
    ask(harness, values.map((v) => ({ fn: parseRequest(type), args: [v] }))).map((x) => x === "true");

  it("文字列の型は、静的検査と同じ値だけを受け入れる", () => {
    const candidates = ["", "a", "a".repeat(16), "a".repeat(17), "A-_".repeat(15), "a".repeat(43), "a".repeat(44), "a".repeat(64), "a".repeat(65), "~".repeat(43), "a".repeat(128), "a".repeat(129), "a".repeat(256), "a".repeat(257), "あ", "a\n", "\x7f", "\x1f", "a b", "~ !", "\u0000"];
    const checked = model.types.filter((d) => d.kind === "string" && fileOf("session/types.go").includes(`func Parse${d.name}(`));
    expect(checked.length).toBeGreaterThan(5);
    for (const d of checked) expect(accepted(d.name, candidates), d.name).toEqual(candidates.map((c) => describeConstraintViolation(d, c) === undefined));
  });

  it("URI の型は、テストベクターを含め、TypeScript の生成物と同じ値だけを受け入れる", () => {
    const bad = ["", "/callback", "1a:/x", "https://a/ b", "https://a/%zz", "https://あ/", "https://a/\n"];
    const good = ["https://client.example/callback", "com.example.app:/callback", "http://[::1]:80/a?b=%20#c"];
    const all = [...bad, ...good, ...vectors.vectors.map((v) => v.input)];
    const actual = accepted("RedirectUri", all);
    expect(actual).toEqual(all.map((x) => uriOf.parse(x).kind === "Ok"));
    expect(actual.slice(0, bad.length + good.length)).toEqual([...bad.map(() => false), ...good.map(() => true)]);
    const uri = model.types.find((d) => d.name === "RedirectUri");
    if (uri === undefined) throw new Error("RedirectUri がありません");
    for (const x of good) expect(describeConstraintViolation(uri, x), x).toBeUndefined();
  });

  it("期間とバイト列と ID は、範囲外の値を拒否する", () => {
    expect(accepted("Duration", [-1, 0, 86400, 86401])).toEqual([false, true, true, false]);
    expect(accepted("Digest", [31, 32, 33].map((n) => new Uint8Array(n)))).toEqual([false, true, false]);
    expect(accepted("ClientId", ["", "c1", "あ"])).toEqual([false, true, true]);
  });
});

describe("生成できないもの", () => {
  const withBody = (name: string, body: Expr): Module => ({ ...sessionModule, fns: sessionModule.fns.map((f) => (f.name === name ? { ...f, body } : f)) });
  const reasons = (m: Module, configurable?: readonly string[]): string => {
    const r = emitted(m, configurable);
    return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
  };
  const renamed = (from: string, to: string): Module => {
    const next = typeName(to);
    const text = JSON.stringify(sessionModule, (_key, v: unknown) => (v === from ? next : v));
    const m: Module = JSON.parse(text);
    return m;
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

  it("型と構成子をつないだ名前や、生成物の共通部分の名前が重なれば失敗する", () => {
    expect(reasons(renamed("Consent", "Provider"))).toContain("型 Provider: 名前 Provider が、生成物の共通部分 の生成物と重なっています");
    expect(reasons(renamed("Token", "CodeStateUsed"))).toContain("名前 CodeStateUsed が");
    expect(reasons({ ...sessionModule, name: ident("value") })).toContain("モジュール value: パッケージ名");
  });

  it("秘密を含む値をまとめて比較するか、集合の要素にすれば失敗する", () => {
    const [, registered] = fnOf(sessionModule, "credentialsMatch").params;
    if (registered === undefined) throw new Error("引数がありません");
    const value: Expr = { kind: "ref", name: registered.name };
    expect(reasons(withBody("credentialsMatch", { kind: "binary", op: "eq", left: value, right: value }))).toContain("秘密を含む値を、まとめて比較しています");
    const set: Expr = { kind: "setLit", elem: registered.ty, items: [value] };
    expect(reasons(withBody("credentialsMatch", { kind: "contains", set, item: value }))).toContain("集合の要素か Map のキー");
  });

  it("秘密を含む型を状態に置けば失敗する", () => {
    const lowered = lowerActions(sessionModule, implementationOptions);
    if (!lowered.ok) throw new Error(JSON.stringify(lowered.error));
    const types = lowered.value.module.types.map((t): TypeDecl => (t.name === "TokenId" ? { kind: "string", name: t.name, charset: "ascii", secret: true } : t));
    const r = emitStorage({ ...lowered.value, module: { ...lowered.value.module, types } });
    expect(r.ok ? [] : r.error).toEqual([{ target: "型 TokenId", reason: "秘密の値は、平文で保存できないため、状態に置けません" }]);
  });

  it("標準の部品が無い外部関数があるか、標準の部品と型かパッケージ名が合わなければ失敗する", () => {
    const withRuntime = (name: string, runtime: string): Module => ({
      ...sessionModule, externs: sessionModule.externs.map((x) => (x.name === name ? { ...x, runtime: runtime as typeof x.runtime } : x)),
    });
    expect(reasons(withRuntime("sha256", "std.unknown"))).toContain("外部関数 sha256: 標準の部品 std.unknown がありません");
    expect(reasons(withRuntime("sha256", "std.ascii"))).toContain("外部関数 sha256: 宣言した型の引数を、標準の部品に渡せません");
    expect(reasons(withRuntime("sha256", "std.base64url"))).toContain("外部関数 sha256: 標準の部品の結果を、宣言した型に変換できません");
    expect(reasons(withRuntime("asciiBytes", "std.uri.parse"))).toContain("外部関数 asciiBytes: 失敗を返すかどうかが、標準の部品と違います");
    expect(reasons({ ...sessionModule, name: ident("standard") })).toContain("モジュール standard: パッケージ名");
  });

  it("失敗したときは、既存の生成物を変えない", () => {
    const dir = path.join(root, "kept");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "go.mod"), "既存");
    expect(genImplementation({ ...sessionModule, fns: [] }, implementations.go, dir).ok).toBe(false);
    expect(fs.readFileSync(path.join(dir, "go.mod"), "utf8")).toBe("既存");
  });
});

describe("合成したモジュールの生成", () => {
  const int = (value: number): Expr => ({ kind: "int", value });
  const ref = (name: string): Expr => ({ kind: "ref", name: ident(name) });
  const bin = (op: Extract<Expr, { readonly kind: "binary" }>["op"], left: Expr, right: Expr): Expr => ({ kind: "binary", op, left, right });
  const types: readonly TypeDecl[] = sessionModule.types.filter((t) => ["CodeState", "TokenId", "ClientSecret"].includes(t.name));
  const stateType = typeName("CodeState");
  const issued = variantName("Issued");
  const usedState = variantName("Used");
  const state: Expr = { kind: "variant", type: stateType, name: issued };
  const intTy = { kind: "int" } as const;
  const boolTy = { kind: "bool" } as const;
  const secretTy = { kind: "named", name: typeName("ClientSecret") } as const;
  const stateTy = { kind: "named", name: stateType } as const;
  const fn = (name: string, params: FnDef["params"], returns: FnDef["returns"], body: Expr): FnDef => ({ name: ident(name), summary: "確認用", params, returns, body });

  // セッションのモデルに現れない式と、Go だけで問題になる名前と使わない変数を集める
  const fns: readonly FnDef[] = [
    fn("names", [{ name: ident("func"), ty: intTy }, { name: ident("value"), ty: intTy }, { name: ident("p"), ty: intTy }], intTy, {
      kind: "let", name: ident("func"), value: bin("add", ref("func"), ref("value")), body: bin("sub", ref("func"), ref("p")),
    }),
    fn("shadowed", [{ name: ident("x"), ty: intTy }], intTy, {
      kind: "let", name: ident("y"), value: ref("x"), body: { kind: "let", name: ident("y"), value: int(2), body: { kind: "let", name: ident("dead"), value: ref("y"), body: int(3) } },
    }),
    fn("logic", [{ name: ident("a"), ty: boolTy }, { name: ident("b"), ty: boolTy }, { name: ident("c"), ty: boolTy }], boolTy,
      bin("eq", bin("implies", bin("and", ref("a"), ref("b")), ref("c")), { kind: "not", operand: bin("or", bin("neq", ref("a"), ref("b")), bin("and", ref("b"), ref("c"))) })),
    fn("compared", [{ name: ident("a"), ty: intTy }, { name: ident("b"), ty: intTy }], boolTy,
      bin("or", bin("and", bin("le", ref("a"), ref("b")), bin("ge", ref("a"), ref("b"))), bin("implies", bin("gt", ref("a"), ref("b")), bin("lt", ref("a"), ref("b"))))),
    fn("literalState", [{ name: ident("a"), ty: intTy }], intTy, {
      kind: "let", name: ident("s"), value: state,
      body: {
        kind: "match", scrutinee: ref("s"), scrutineeTy: stateTy,
        branches: [
          { variant: issued, body: { kind: "match", scrutinee: state, scrutineeTy: stateTy, branches: [{ variant: issued, body: ref("a") }, { variant: usedState, binder: ident("t"), body: int(0) }] } },
          { variant: usedState, body: int(1) },
        ],
      },
    }),
    fn("states", [{ name: ident("n"), ty: intTy }], intTy, {
      kind: "size",
      set: { kind: "union", left: { kind: "setLit", elem: stateTy, items: [state, state] }, right: { kind: "setLit", elem: stateTy, items: [] } },
    }),
    fn("lists", [{ name: ident("n"), ty: intTy }], intTy, {
      kind: "listFold", list: { kind: "listLit", elem: intTy, items: [int(1), int(2), ref("n")] }, init: int(0), acc: ident("sum"), param: ident("element"), body: bin("add", bin("add", ref("sum"), ref("sum")), ref("element")),
    }),
    fn("maps", [{ name: ident("n"), ty: intTy }], intTy, {
      kind: "mapGet", map: { kind: "mapLit", key: boolTy, value: intTy, entries: [{ key: { kind: "bool", value: true }, value: ref("n") }] }, key: bin("eq", ref("n"), int(1)),
    }),
    fn("sameSecret", [{ name: ident("a"), ty: secretTy }, { name: ident("b"), ty: secretTy }], boolTy, bin("eq", ref("a"), ref("b"))),
    fn("results", [{ name: ident("r"), ty: { kind: "result", ok: stateTy, err: intTy } }], { kind: "result", ok: intTy, err: stateTy }, {
      kind: "match", scrutinee: ref("r"), scrutineeTy: { kind: "result", ok: stateTy, err: intTy },
      branches: [
        { variant: variantName("Err"), binder: ident("e"), body: { kind: "ok", value: ref("e"), okTy: intTy, errTy: stateTy } },
        { variant: variantName("Ok"), binder: ident("s"), body: { kind: "err", value: ref("s"), okTy: intTy, errTy: stateTy } },
      ],
    }),
  ];

  it("モデルに現れない式も、コンパイルでき、参照の評価器と同じ結果になる", () => {
    const small: Module = {
      ...sessionModule, name: ident("session"), types, externs: [], consts: [], fns, publicFns: fns.map((f) => f.name), ruleSets: [],
      vars: [], init: { binds: [], assigns: [] }, actions: [], invariants: [], reaches: [], typeAbstractions: [], fnAbstractions: [], scopes: [],
    };
    const r = emitGo(small, { configurable: [], environment: [] });
    if (!r.ok) throw new Error(JSON.stringify(r.error));
    const dir = path.join(root, "synthetic");
    // 生成器が作る秘密は1種類なので、異なる秘密の組を足す
    const secrets = ["a".repeat(43), `${"a".repeat(42)}b`, "a".repeat(44)];
    const requested = [...casesOf(small, r.value.functions, 200), ...secrets.flatMap((x) => secrets.map((y) => ({ fn: "sameSecret", args: [x, y] })))];
    const declared = r.value.files.get("session/types.go") ?? "";
    const binary = buildHarness(dir, r.value.files, harnessSource({ model: small, functions: r.value.functions, configurable: [] }, declared));
    expect(runTool("gofmt", ["-l", "value", "session"], dir)).toBe("");
    expect(runTool("go", ["vet", "./session"], dir)).toBe("");
    const expected = expectedKeys(small, requested);
    const actual = responseKeys(runTool(binary, [], dir, requestLines(requested)));
    expect(actual).toEqual(expected);
    expect(actual).toContain(failed);

    // 秘密の比較が常に一致する故障を、検出できる
    const runtime = r.value.files.get("value/value.go") ?? "";
    const comparison = "subtle.ConstantTimeCompare(left[:], right[:]) == 1";
    expect(runtime.split(comparison)).toHaveLength(2);
    const broken = new Map([...r.value.files, ["value/value.go", runtime.replace(comparison, `(${comparison} || true)`)]]);
    const brokenBinary = buildHarness(path.join(root, "synthetic-broken"), broken, harnessSource({ model: small, functions: r.value.functions, configurable: [] }, declared));
    const wrong = responseKeys(runTool(brokenBinary, [], dir, requestLines(requested)));
    expect([...new Set(requested.filter((_, i) => wrong[i] !== expected[i]).map((c) => c.fn))]).toEqual(["sameSecret"]);
  }, 120_000);
});
