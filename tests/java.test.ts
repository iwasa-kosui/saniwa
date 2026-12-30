import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, describe, expect, it, vi } from "vitest";
import * as typescriptRuntime from "../generated/typescript/runtime.ts";
import * as session from "../generated/typescript/session.ts";
import { sqliteDb } from "../generated/typescript/sqlite.ts";
import { createProvider, standardExterns, standardPlugins } from "../generated/typescript/standard.ts";
import { entryStore, seed, tables as typescriptTables } from "../generated/typescript/storage.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { checkOutDir, repoRoot } from "../src/cli/paths.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { emitJava } from "../src/emit/java/emit.ts";
import { constantName } from "../src/emit/java/names.ts";
import { evaluateExpr, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import { splitUri } from "../src/eval/uri.ts";
import { Ty } from "../src/ir/ir.ts";
import type { Expr, FnDef, Module } from "../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../src/ir/name.ts";
import { describeHttp } from "./support/java/http.ts";
import { scenarioOf } from "./support/scenario.ts";
import { synthetic, syntheticCases } from "./support/synthetic.ts";
import { generatorOf, toTypeScript } from "./support/typescript.ts";
import { casesOf, expectedKeys, failed, requestLines, responseKeys, toWire } from "./support/wire.ts";
import type { Case, Wire } from "./support/wire.ts";
import { plainParameters } from "./support/parameters.ts";

// javac と java を起動するので、既定の5秒より長く待つ
vi.setConfig({ testTimeout: 60_000 });

const javaDir = path.join(repoRoot, "generated", "java");
const harnessSources = ["Harness.java", "HttpScenarios.java", "InMemoryEntryDb.java", "OpServer.java", "SqliteBridge.java", "StandardScenarios.java", "StorageScenarios.java", "StubDatabase.java"].map((name) => path.join(import.meta.dirname, "support", "java", name));
const dir = path.join(checkOutDir, `java-${process.pid}`);
const classes = path.join(dir, "classes");
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const emitted = (m: Module, configurable: readonly string[] = implementationOptions.configurable) => emitJava(m, { ...implementationOptions, configurable });
const output = emitted(sessionModule);
if (!output.ok) throw new Error(JSON.stringify(output.error));
const { files, functions, omittedFunctions, operations } = output.value;
const other = emitJava(synthetic, { configurable: [], environment: [] });
if (!other.ok) throw new Error(JSON.stringify(other.error));

const otherFunctions = other.value.functions;

const implementationOf = (m: Module): Module => {
  const r = lowerActions(m, implementationOptions);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value.module;
};
const model = implementationOf(sessionModule);

const fnOf = (m: Module, name: string): FnDef => {
  const fn = m.fns.find((f) => f.name === name);
  if (fn === undefined) throw new Error(`関数 ${name} がありません`);
  return fn;
};

// JDK の起動時のメッセージだけを除く。失敗と警告は残す
const run = (command: string, args: readonly string[], input = ""): { readonly stdout: string; readonly messages: string } => {
  const r = spawnSync(command, args, { input, encoding: "utf8", maxBuffer: 1024 * 1024 * 1024 });
  // 起動した後の失敗では、入力を読まずに終わったことも error になる。原因は messages に出る
  if (r.status === null) throw new Error(`${command} を起動できません。JDK 21 以降が必要です`, { cause: r.error });
  const messages = r.stderr.split("\n").filter((l) => l !== "" && !l.startsWith("Picked up ")).join("\n");
  if (r.status !== 0 || r.error !== undefined) throw new Error(`${command} が失敗しました\n${messages}`, { cause: r.error });
  return { stdout: r.stdout, messages };
};
const javac = (target: string, sources: readonly string[], classpath?: string): string =>
  run("javac", [
    "-J-Xmx1g", "-J-XX:ActiveProcessorCount=2", "-J-XX:+UseSerialGC", "-J-XX:TieredStopAtLevel=1", "--release", "21", "-encoding", "UTF-8", "-Xlint:all", "-Werror",
    ...(classpath === undefined ? [] : ["-classpath", classpath]), "-d", target, ...sources,
  ]).messages;

const written = (root: string, sources: ReadonlyMap<string, string>): readonly string[] =>
  [...sources].map(([name, source]) => {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, source);
    return file;
  });

const samples = 1000;
const sessionCases: readonly Case[] = [...casesOf(model, functions, samples), ...scenarioOf(model)];
const vectors: {
  readonly vectors: readonly { readonly input: string; readonly ok?: Readonly<Record<string, string | boolean | null>>; readonly error?: string }[];
} = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"),
);
const accepted = vectors.vectors.map((v) => v.input).filter((x) => session.RedirectUri.parse(x).kind === "Ok");
const rejected = vectors.vectors.map((v) => v.input).filter((x) => session.RedirectUri.parse(x).kind === "Err");
const vectorCases = accepted.flatMap((input): readonly Case[] => [
  { fn: "parseRedirectUri", args: [input] },
  ...["Web", "Native"].map((tag): Case => ({ fn: "redirectUriFindings", args: [{ kind: "variant", tag }, input] })),
]);
// 分割した要素が、要素の型の上限の16文字を超える
const promptCases: readonly Case[] = ["aaaaaaaaaaaaaaaaaaaa", "login aaaaaaaaaaaaaaaaaaaa", " ", "login  consent"].map((raw) => ({ fn: "parsePrompt", args: [raw] }));
const cases = [...sessionCases, ...vectorCases, ...promptCases];
const others = [...casesOf(synthetic, otherFunctions, 300), ...syntheticCases];

const valueOf = (m: Module, e: Expr): Value => {
  const r = evaluateExpr(m, referenceExterns, e, new Map());
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

const enumsOf = (m: Module) => m.types.flatMap((t) => (t.kind === "enum" ? [[`saniwa.${m.name}.${t.name}`, t.members] as const] : []));

// ここで失敗すると afterAll が動かないので、作ったファイルをここで消す
const orCleanUp = <T>(f: () => T): T => {
  try {
    return f();
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw e;
  }
};

const compiled = orCleanUp(() => javac(classes, [
  ...written(path.join(dir, "source"), new Map([...files, ...other.value.files])),
  ...harnessSources,
]));
const setup = path.join(dir, "setup.json");
fs.writeFileSync(
  setup,
  JSON.stringify({
    providers: ["saniwa.session.SessionProvider", "saniwa.synthetic.SyntheticProvider"],
    enums: Object.fromEntries([...enumsOf(model), ...enumsOf(synthetic)]),
  }),
);
const respond = (requests: string, broken?: string): string =>
  run(
    "java",
    ["-Dstderr.encoding=UTF-8", "-Xmx1g", "-XX:ActiveProcessorCount=2", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-classpath", [...(broken === undefined ? [] : [broken]), classes].join(path.delimiter), "Harness", setup],
    requests,
  ).stdout;

const groupedBy = <T>(all: readonly Case[], values: readonly T[]): ReadonlyMap<string, readonly T[]> => {
  const found = new Map<string, T[]>();
  if (all.length !== values.length) throw new Error(`結果の数が違います: ${all.length} と ${values.length}`);
  values.forEach((v, i) => {
    const name = all[i]?.fn ?? "";
    found.set(name, [...(found.get(name) ?? []), v]);
  });
  return found;
};

const responses = orCleanUp(() => respond(requestLines([...cases, ...others])));
const allResults = responseKeys(responses);
const results = allResults.slice(0, cases.length);
const otherResults = allResults.slice(cases.length);

// 1行の要求を、名前の付いた問い合わせとして送る
const ask = (requests: readonly { readonly fn: string; readonly args: readonly unknown[] }[]): readonly string[] =>
  responseKeys(respond(requests.map((r) => `${JSON.stringify(r)}\n`).join("")));

describe("Java の生成物", () => {
  it("コミット済みの generated/java と一致する", () => {
    const committed = fs.readdirSync(javaDir, { recursive: true, encoding: "utf8" }).filter((f) => fs.statSync(path.join(javaDir, f)).isFile());
    expect(committed.map((f) => f.split(path.sep).join("/")).sort()).toEqual([...files.keys()].sort());
    for (const [name, source] of files) expect(fs.readFileSync(path.join(javaDir, name), "utf8"), name).toBe(source);
  });

  it("警告なしでコンパイルできる", () => {
    expect(compiled).toBe("");
  });

  it("検査用の履歴だけに使う関数を除き、すべての関数を含む", () => {
    expect(omittedFunctions).toEqual(["doneOf", "authenticatedOf", "eventsOf", "issuanceOf", "grantOf"]);
    expect(operations).toEqual(sessionModule.actions.filter((x) => x.attacker !== true).map((x) => x.name as string).filter((name) => name !== "tick"));
    expect([...functions, ...omittedFunctions].sort()).toEqual(model.fns.map((f) => f.name as string).sort());
    const all: Value = { kind: "list", items: [...functions, ...(other.ok ? other.value.functions : [])].sort() };
    expect(ask([{ fn: "$functions", args: [] }])).toEqual([key(all)]);
  });

  it("規則ごとに、制約と重さを持つ", () => {
    const rules = model.ruleSets.flatMap((s) => s.rules.map((r) => ({ ids: s.ids, r })));
    expect(rules.length).toBeGreaterThan(5);
    const definitions = ask(rules.map(({ ids, r }) => ({ fn: "$definition", args: [`saniwa.session.${ids}`, { tag: r.member }] })));
    expect(definitions).toEqual(
      rules.map(({ r }) =>
        key({
          kind: "record",
          fields: { constraint: r.constraint.id, title: r.constraint.title, field: r.field, severity: { kind: "variant", tag: r.severity.toUpperCase() } },
        })),
    );
  });

  it("制約の識別子と関数の要約を、コメントとして残す", () => {
    const source = files.get("saniwa/session/SessionProvider.java") ?? "";
    expect(source).toContain("// session/exchange/client-id-match: 交換の client_id は、コードの発行先の値と一致する\n");
    expect(source).toContain("/** コードが有効期限内か判定する */\n  public boolean notExpired(Code code, long now) {");
    expect(files.get("saniwa/session/Digest.java")).toContain("/** session/digest/length: ダイジェストは SHA-256 の32バイトである */\npublic record Digest");
  });
});

describe("参照の評価器との差分テスト", () => {
  const actual = groupedBy(cases, results);
  const expected = groupedBy(cases, expectedKeys(model, cases));

  it.each(functions)("%s は、参照の評価器と同じ結果を返す", (name) => {
    const values = expected.get(name) ?? [];
    expect(actual.get(name)).toEqual(values);
    expect(values.filter((x) => x !== failed).length, "評価に成功した入力").toBeGreaterThan(samples / 4);
    if (fnOf(model, name).params.length > 0) expect(new Set(values).size, "結果の種類").toBeGreaterThan(1);
  });

  const otherExpected = groupedBy(others, expectedKeys(synthetic, others));
  const otherActual = groupedBy(others, otherResults);
  it.each(otherFunctions)("合成したモデルの %s は、参照の評価器と同じ結果を返す", (name) => {
    expect(otherActual.get(name)).toEqual(otherExpected.get(name));
    expect(new Set(otherExpected.get(name)).size, "結果の種類").toBeGreaterThan(name === "isPair" || name === "isSample" ? 0 : 1);
  });

  it("失敗は、Map に無いキーを引いたときだけ起きる", () => {
    const reasons = responses.split("\n").filter((l) => l.startsWith('{"error"'));
    expect(reasons.length).toBeGreaterThan(0);
    expect([...new Set(reasons)]).toEqual(['{"error":"java.util.NoSuchElementException: Map にキーがありません"}']);
  });

  it("埋め込んだ定数と設定の値が、モデルの定数と一致する", () => {
    const fixed = [model, synthetic].flatMap((m) => m.consts.filter((c) => c.role === "fixed").map((c) => ({ name: c.name, value: valueOf(m, c.value) })));
    expect(fixed.length).toBeGreaterThan(4);
    expect(ask(fixed.map((c) => ({ fn: "$constant", args: [c.name] })))).toEqual(fixed.map((c) => key(c.value)));
  });

  it("型の制約で拒否する URI は、参照の評価器でも解釈できない", () => {
    expect(accepted.length).toBeGreaterThan(100);
    expect(rejected.length).toBeGreaterThan(0);
    const unparseable = key({ kind: "variant", tag: "Err", payload: { kind: "variant", tag: "Unparseable" } });
    expect(new Set(expectedKeys(model, rejected.map((input) => ({ fn: "parseRedirectUri", args: [input] }))))).toEqual(new Set([unparseable]));
  });
});

describe("差分テストの感度", () => {
  const changedIn = (mutated: Module): readonly string[] =>
    JSON.stringify(mutated.consts) === JSON.stringify(model.consts)
      ? functions.filter((name) => JSON.stringify(fnOf(mutated, name)) !== JSON.stringify(fnOf(model, name)))
      : functions;

  it.each(mutants.map((x) => [x.name, x] as const))("モデルの変異 %s を、差分として検出する", (_name, mutant) => {
    const mutated = implementationOf(mutant.apply(sessionModule));
    const changed = new Set(changedIn(mutated));
    expect(cases.some((c, i) => changed.has(c.fn) && expectedKeys(mutated, [c])[0] !== results[i])).toBe(true);
  });

  const subset = [...casesOf(model, functions, 40), ...scenarioOf(model), ...others];
  const requests = requestLines(subset);
  const healthy = [...expectedKeys(model, subset.slice(0, subset.length - others.length)), ...otherResults];

  const breakages: readonly (readonly [string, string, string, string])[] = [
    ["集合が参照の同一性で比較する", "ValueSet", "return items.contains(Valid.value(item, \"item\"))", "return items.stream().anyMatch(x -> x == item)"],
    ["和集合が右側を捨てる", "ValueSet", "joined.addAll(added);", ""],
    ["差集合が何も除かない", "ValueSet", "kept.removeAll(excluded);", ""],
    ["集合の畳み込みが最後の要素を飛ばす", "ValueSet", "for (T item : all()) result", "for (T item : all().stream().limit(Math.max(0, all().size() - 1)).toList()) result"],
    ["列の畳み込みが最後の要素を飛ばす", "ValueList", "for (T item : items) result", "for (T item : items.stream().limit(Math.max(0, items.size() - 1)).toList()) result"],
    ["文字列の分割が最後の要素を捨てる", "ValueList", "parts.add(wrap.apply(text.substring(start)));", ""],
    ["秘密を長さだけで比較する", "Secrets", "return MessageDigest", "return left.length() == right.length() || MessageDigest"],
    ["加算を間違える", "Ints", "Math.addExact(left, right)", "Math.addExact(left, right) + 1"],
    ["Map が書き込みを捨てる", "ValueMap", "copy.put(Valid.value(key, \"key\"), Valid.value(value, \"value\"));\n    return", "return"],
    ["Map に無いキーで、ほかの値を返す", "ValueMap", "V found = entries.get(Valid.value(key, \"key\"));", "V found = entries.getOrDefault(key, entries.values().stream().findFirst().orElse(null));"],
    ["バイト列を参照の同一性で比較する", "Bytes", "other instanceof Bytes bytes && Arrays.equals(content, bytes.content)", "this == other"],
  ];

  it.each(breakages)("ランタイムの故障を検出する: %s", (label, file, before, after) => {
    const name = `saniwa/runtime/${file}.java`;
    const original = files.get(name) ?? "";
    expect(original.split(before)).toHaveLength(2);
    const target = path.join(dir, `broken-${breakages.findIndex(([l]) => l === label)}`);
    const [source = ""] = written(path.join(target, "source"), new Map([[name, original.replace(before, () => after)]]));
    javac(path.join(target, "classes"), [source], classes);
    // 設定の検査が故障を先に見つけ、起動できないこともある
    let answered: string;
    try {
      answered = respond(requests, path.join(target, "classes"));
    } catch (e) {
      expect(String(e)).toContain("条件に反しています");
      return;
    }
    const broken = responseKeys(answered);
    expect(broken).toHaveLength(healthy.length);
    expect(broken.some((x, i) => x !== healthy[i])).toBe(true);
  });

  it("故障が無ければ、同じ入力で差分が無い", () => {
    expect(responseKeys(respond(requests))).toEqual(healthy);
  });
});

describe("ランタイムと公開するメソッド", () => {
  it("null、変更、範囲を超える整数、重複したキーを拒否し、値で比較する", () => {
    expect(ask([{ fn: "$checks", args: [] }])).toEqual([key({ kind: "list", items: [] })]);
  });
});

describe("標準プラグインと実行層", () => {
  const scenarios: readonly (readonly [string, string])[] = [
    ["functions", "S256 を RFC 7636 の例と同じ値に計算し、重複しない識別子と現在の秒を返す"],
    ["exchange", "初めて来たブラウザが、ログインと同意を経てコードを交換できる"],
    ["concurrent", "10個のスレッドが同じコードを同時に交換しても、成功は1回だけで、再提示がトークンを失効させる"],
    ["refused", "失敗した操作は、状態を変えない"],
    ["expired", "時計が進み、有効期間を過ぎたコードは交換できない"],
    ["store", "メモリ上の保存先は、例外と入れ子の更新で状態を変えない"],
  ];
  const nothing = key({ kind: "list", items: [] });
  const outcomes = orCleanUp(() => ask(scenarios.map(([name]) => ({ fn: "$scenario", args: [name] }))));
  it.each(scenarios.map(([, title], i) => [title, i] as const))("%s", (_title, i) => {
    expect(outcomes[i]).toBe(nothing);
  });

  it("保存先のロックが無ければ、同時の交換の試験が検出する", () => {
    const name = "saniwa/session/MemoryStore.java";
    const original = files.get(name) ?? "";
    expect(original.split("lock.lock();")).toHaveLength(3);
    const target = path.join(dir, "broken-store");
    const [source = ""] = written(path.join(target, "source"), new Map([[name, original.replaceAll(/lock\.(?:un)?lock\(\);/gu, "")]]));
    javac(path.join(target, "classes"), [source], classes);
    const [found] = responseKeys(respond(`${JSON.stringify({ fn: "$scenario", args: ["concurrent"] })}\n`, path.join(target, "classes")));
    expect(found).toContain("成功は1回だけ");
  });

  const expectedUri = (text: string): string => {
    const r = splitUri(text);
    if (!r.ok) return key({ kind: "variant", tag: "Err", payload: { kind: "variant", tag: constantName(r.error) } });
    const optional = (x: string | undefined): Value => (x === undefined ? { kind: "variant", tag: "None" } : { kind: "variant", tag: "Some", payload: x });
    const { scheme, hasAuthority, userinfo, host, port, path: uriPath, query, fragment } = r.value;
    return key({
      kind: "variant",
      tag: "Ok",
      payload: {
        kind: "record",
        fields: { scheme, hasAuthority, userinfo: optional(userinfo), host, port: optional(port), path: uriPath, query: optional(query), fragment: optional(fragment) },
      },
    });
  };
  const interpret = (texts: readonly string[]): readonly string[] => ask(texts.map((text) => ({ fn: "$uri", args: [text] })));

  it("URI の解釈が、契約のテストベクターとすべて一致する", () => {
    const plain = (x: string | boolean | null): Value => (x === null ? { kind: "variant", tag: "None" } : x);
    const optionalFields = new Set(["userinfo", "port", "query", "fragment"]);
    const expected = vectors.vectors.map(({ ok, error }) =>
      ok === undefined
        ? key({ kind: "variant", tag: "Err", payload: { kind: "variant", tag: constantName(error ?? "") } })
        : key({
            kind: "variant",
            tag: "Ok",
            payload: {
              kind: "record",
              fields: Object.fromEntries(Object.entries(ok).map(([k, v]) => [k, optionalFields.has(k) && v !== null ? { kind: "variant", tag: "Some", payload: v } : plain(v)])),
            },
          }));
    expect(expected.length).toBeGreaterThan(100);
    expect(interpret(vectors.vectors.map((v) => v.input))).toEqual(expected);
  });

  it("URI の解釈が、テストベクターを1文字ずつ変えた入力でも、参照の実装と一致する", () => {
    const pieces = ["", ":", "/", "?", "#", "[", "]", "@", "%", "%41", ".", "A", "0", "::", "[::1]", "あ", " ", "\n", "65536"];
    let seed = 1;
    const below = (n: number): number => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    const changed = Array.from({ length: 20_000 }, () => {
      const text = vectors.vectors[below(vectors.vectors.length)]?.input ?? "";
      const at = below(text.length + 1);
      return `${text.slice(0, at)}${pieces[below(pieces.length)] ?? ""}${text.slice(at + below(2))}`;
    });
    const expected = changed.map(expectedUri);
    expect(new Set(expected).size).toBeGreaterThan(1000);
    expect(interpret(changed)).toEqual(expected);
  });
});

describe("要素ごとの保存先", () => {
  const scenarios: readonly (readonly [string, string])[] = [
    ["random", "操作の列をランダムに実行しても、状態を丸ごと持つ保存先と、結果も状態も一致する"],
    ["randomJdbc", "JDBC を通しても、状態を丸ごと持つ保存先と、結果も状態も一致する"],
    ["minimal", "どの操作も、表をまるごと読まず、変わった要素だけを書く"],
    ["reopened", "開き直しても、発行したコードを交換でき、再提示を検出する"],
    ["concurrent", "10個のスレッドが同じコードを同時に交換しても、成功は1回だけになる"],
    ["concurrentJdbc", "JDBC の接続が衝突しても、成功は1回だけになる"],
    ["rollback", "途中で失敗すれば、書き込みをすべて取り消し、次の操作を続けられる"],
    ["retry", "JDBC の衝突だけを、上限の回数までやり直す"],
    ["malformed", "壊れた値を読まずに失敗する"],
    ["partial", "一部だけを読み込んだ集合と Map は、読み込んでいない要素を無いと答えない"],
    ["replaced", "新しく作った集合と Map は、表の全体を置き換える"],
  ];
  const nothing = key({ kind: "list", items: [] });
  const found = orCleanUp(() => ask(scenarios.map(([name]) => ({ fn: "$storage", args: [name] }))));
  it.each(scenarios.map(([, title], i) => [title, i] as const))("%s", (_title, i) => {
    expect(found[i]).toBe(nothing);
  });

  type TableName = keyof typeof typescriptTables;
  type AnyCodec = { readonly encode: (value: unknown) => unknown };
  const names = Object.keys(typescriptTables) as readonly TableName[];
  const stateType = model.types.find((t) => t.name === "SessionState");
  type Stored = { readonly table: TableName; readonly part: "key" | "value"; readonly value: Value; readonly text: string };
  const storedOf = (table: TableName, part: "key" | "value", ty: Ty, value: Value): Stored => {
    const t = typescriptTables[table];
    const codec = (t.kind === "set" ? t.item : t[part]) as unknown as AnyCodec;
    return { table, part, value, text: JSON.stringify(codec.encode(toTypeScript(model, typescriptRuntime, ty, value))) };
  };
  const partsOf = (table: TableName): readonly (readonly ["key" | "value", Ty])[] => {
    const field = stateType?.kind === "record" ? stateType.fields.find((f) => f.name === table) : undefined;
    if (field?.ty.kind === "set") return [["key", field.ty.elem]];
    if (field?.ty.kind === "map") return [["key", field.ty.key], ["value", field.ty.value]];
    throw new Error(`状態変数 ${table} がありません`);
  };
  // 引用符、制御文字、サロゲート、並べ替えの順が符号位置と UTF-16 で異なる文字
  const odd = ["a", "a\"b", "a\\", "/", "\b\f\n\r\t\u0000\u001f\u007f", "é", "あ", "\u2028\u2029", "\uff5e", "😀", "\ud800", "\udc00x", "\udc00\ud800", "\ufeff", " ", "10", "9"];
  const stored: readonly Stored[] = [
    ...names.flatMap((table, i) =>
      partsOf(table).flatMap(([part, ty], j) => {
        const g = generatorOf(model, 7000 + i * 2 + j);
        return Array.from({ length: 300 }, () => {
          const [value] = g.tuple([ty]);
          if (value === undefined) throw new Error("値がありません");
          return storedOf(table, part, ty, value);
        });
      })),
    ...partsOf("sessions").flatMap(([part, ty]) =>
      part === "key"
        ? odd.map((x) => storedOf("sessions", part, ty, x))
        : [storedOf("sessions", part, ty, { kind: "map", entries: odd.map((x, i) => [x, i % 2 === 0 ? Number.MAX_SAFE_INTEGER : -i] as const) })]),
  ];

  it("TypeScript の変換と、同じ文字列を作る", () => {
    expect(names).toHaveLength(6);
    expect(new Set(stored.map((x) => x.text)).size).toBeGreaterThan(500);
    expect(ask(stored.map((x) => ({ fn: "$write", args: [x.table, x.part, toWire(x.value)] })))).toEqual(stored.map((x) => key(x.text)));
  });

  it("TypeScript の変換が作った文字列を、元の値に読む", () => {
    expect(ask(stored.map((x) => ({ fn: "$read", args: [x.table, x.part, x.text] })))).toEqual(stored.map((x) => key(x.value)));
  });

  it("宣言した型の値として正しくない文字列を拒否する", () => {
    const token = '{"code":"k","account":"a","client":"c1","scopes":["openid"],"expiresAt":2,"idToken":{"issuer":"https://op.example","subject":"a","audience":"c1","expiresAt":2,"issuedAt":1,"authTime":0,"nonce":[]},"state":["Active"]}';
    const code = '{"account":"a","client":"c1","redirectUri":"https://a/","codeChallenge":[],"nonce":[],"scopes":["openid"],"authTime":0,"expiresAt":1,"state":["Issued"]}';
    const pending = (done: string): string =>
      `{"browser":"b","client":"c1","redirectUri":"https://a/","scopes":["openid"],"prompts":[],"maxAge":[],"idTokenHint":[],"codeChallenge":[],"nonce":[],"clientState":[],"state":["Pending",{"selected":[],"done":${done},"authenticated":[]}]}`;
    const accepts: readonly (readonly [TableName, "key" | "value", string])[] = [
      ["tokens", "value", token], ["codes", "value", code], ["requests", "value", pending('["Consent","Login"]')], ["sessions", "value", '[["a",1],["b",2]]'], ["accounts", "key", '"a"'],
    ];
    const rejects: readonly (readonly [TableName, "key" | "value", string])[] = [
      ...["", "a", '"a', '"a"x', '""', "1", "null", "true", "[]", "{}", ' "a"', '"a" ', '"\\u0061"', '"\\x"', '"\\u00g0"', '"\\u００６１"', '"\n"', '"\\/"', "[".repeat(100_000)].map((x) => ["accounts", "key", x] as const),
      ...[
        token.slice(0, -1), token.replace('"code":"k",', ""), token.replace('"k"', '""'), token.replace('"k"', "1"), token.replace("{", '{"code":"k",'), token.replace("}", ',"extra":1}'),
        token.replace('"code":"k","account":"a"', '"account":"a","code":"k"'), token.replace("Active", "Unknown"), token.replace('["Active"]', "[]"), token.replace('["Active"]', '["Active",1]'),
        token.replace('["Active"]', '"Active"'), token.replace('["Active"]', "[1]"), token.replace(",", ", "), `[${token}]`,
      ].map((x) => ["tokens", "value", x] as const),
      ...['"0"', "0.5", "1.0", "1e3", "-0", "01", "+1", "-", "9007199254740992", "-9007199254740992", "99999999999999999999", "[0]"].map((x) => ["codes", "value", code.replace('"authTime":0', `"authTime":${x}`)] as const),
      ...['["a"]', '["a".repeat(43)]', `["${"a".repeat(43)}","${"a".repeat(43)}"]`, "null"].map((x) => ["codes", "value", code.replace('"codeChallenge":[]', `"codeChallenge":${x}`)] as const),
      ["codes", "value", code.replace("https://a/", "/a")],
      ...['["openid","email"]', '["openid","openid"]', '["あ"]', "[]x", '"openid"'].map((x) => ["codes", "value", code.replace('["openid"]', x)] as const),
      ...['["Login","Consent"]', '["Login","Login"]', '["login"]', '"Login"', "[1]"].map((x) => ["requests", "value", pending(x)] as const),
      ...['[["b",2],["a",1]]', '[["a",1],["a",1]]', '[["a",1],["a",2]]', '[["a"]]', '[["a",1,2]]', '["a",1]', '{"a":1}'].map((x) => ["sessions", "value", x] as const),
    ];
    const answers = ask([...accepts, ...rejects].map((args) => ({ fn: "$read", args })));
    expect([...accepts, ...rejects].filter((_, i) => (answers[i] !== failed) !== i < accepts.length)).toEqual([]);
  });

  const settings = session.OpSettings.of({ pkce: session.PkceRequirement.AllClients });
  const [client, browser, account] = [session.ClientId.from("c1"), session.BrowserId.from("browser"), session.AccountId.from("alice")];
  const uri = session.RedirectUri.from("https://client.example/callback");
  const location = (name: string): string => path.join(dir, name);
  const providerOf = (db: ReturnType<typeof sqliteDb>) => {
    const store = entryStore(db, { settings });
    const provider = createProvider({ ...standardPlugins(store), clock: () => typescriptRuntime.int(1_000) }, { ...session.modelConfig, codeLifetime: session.Duration.from(60) });
    return { store, provider };
  };

  const presented = {
    client, uri, credentials: session.ClientCredentials.BasicCredentials(session.ClientSecret.from("secret-of-client-1-abcdefghijklmnopqrstuvwx")),
    verifier: typescriptRuntime.some(session.CodeVerifier.from("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")),
  };
  const issued = async (db: ReturnType<typeof sqliteDb>) => {
    const { store, provider } = providerOf(db);
    await seed(store, (state) => session.SessionState.of({ ...state, accounts: state.accounts.union(typescriptRuntime.ValueSet.of(account)) }));
    const { params: { rid } } = await provider.startRequestAction({
      browser, client, uri, raw: session.PromptParam.from(""), maxAge: typescriptRuntime.none(), hint: typescriptRuntime.none(),
      challenge: typescriptRuntime.some(session.CodeChallenge.from("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")), ...plainParameters,
    });
    await provider.loginAction({ rid, actor: browser, account });
    await provider.consentAction({ rid, actor: browser });
    const { params: { authorizationCode } } = await provider.completeAction({ rid });
    const codeId = standardExterns.digestCode(authorizationCode);
    return { provider, codeId };
  };

  it("実物の SQLite でも同じ結果になり、TypeScript とデータベースを共有できる", async () => {
    const shared = location("shared-code.db");
    const db = sqliteDb(shared);
    const { provider, codeId } = await issued(db);
    const script = path.join(import.meta.dirname, "support", "sqlite-bridge.ts");
    expect(ask([{ fn: "$sqlite", args: [process.execPath, script, location("java.db"), shared, codeId] }])).toEqual([nothing]);
    // Java が交換したコードの再提示を、TypeScript が検出し、Java が発行したトークンを失効させる
    const again = await provider.exchangeAction({ codeId, ...presented });
    expect(again.outcome.kind).toBe("AppliedWithError");
    expect((await db.transaction((tx) => tx.readAll("tokens"))).map(([, text]) => text.includes('"state":["Revoked"]'))).toEqual([true]);
    db.close();
  });

  it("TypeScript が発行したコードを Java で、Java が発行したコードを TypeScript で交換できる", async () => {
    const db = sqliteDb(":memory:");
    const { codeId } = await issued(db);
    const rows = await db.transaction(async (tx) => {
      const all: (readonly [string, string, string])[] = [];
      for (const name of names) for (const [k, v] of await tx.readAll(name)) all.push([name, k, v]);
      return all;
    });
    db.close();
    expect(rows.map(([name]) => name)).toContain("codes");
    expect(ask([{ fn: "$exchangeRows", args: [rows, codeId] }])).toEqual([nothing]);

    const [line = ""] = respond(`${JSON.stringify({ fn: "$issuedRows", args: [] })}\n`).split("\n");
    const written: { readonly ok: { readonly list: readonly (string | { readonly list: readonly [string, string, string] })[] } } = JSON.parse(line);
    const other = sqliteDb(":memory:");
    await other.transaction(async (tx) => {
      for (const row of written.ok.list) if (typeof row !== "string") await tx.write(...row.list);
    });
    const code = session.CodeId.from(written.ok.list.at(-1));
    const exchange = () => providerOf(other).provider.exchangeAction({ codeId: code, ...presented });
    expect((await exchange()).outcome.kind).toBe("Applied");
    expect((await exchange()).outcome.kind).toBe("AppliedWithError");
    other.close();
  });

  it("SQLite の SQL が、TypeScript の作った表で動き、初めに書き込みの権利を取る", async () => {
    const [line = ""] = respond(`${JSON.stringify({ fn: "$sql", args: [] })}\n`).split("\n");
    const { ok }: { readonly ok: { readonly list: readonly string[] } } = JSON.parse(line);
    const [create = "", upsert = "", read = "", readAll = "", remove = "", begin = ""] = ok.list;
    expect(ok.list).toHaveLength(6);
    const typescript = sqliteDb(location("shared.db"));
    await typescript.transaction((tx) => tx.write("codes", '"a"', "1"));
    const java = new DatabaseSync(location("shared.db"));
    const other = new DatabaseSync(location("shared.db"));
    java.exec(create);
    java.exec("BEGIN");
    java.exec(begin);
    expect(() => other.exec("BEGIN IMMEDIATE")).toThrow(/locked/u);
    expect(java.prepare(read).get("codes", '"a"')).toEqual({ value: "1" });
    for (const value of ["2", "3"]) java.prepare(upsert).run("codes", '"b"', value);
    java.prepare(remove).run("codes", '"a"');
    expect(java.prepare(readAll).all("codes")).toEqual([{ key: '"b"', value: "3" }]);
    java.exec("COMMIT");
    expect(await typescript.transaction((tx) => tx.readAll("codes"))).toEqual([['"b"', "3"]]);

    // 自分で作る表も、TypeScript の表と同じ構成になる
    const fresh = new DatabaseSync(":memory:");
    fresh.exec(create);
    const layout = (db: DatabaseSync) => [db.prepare("PRAGMA table_info(entries)").all(), db.prepare("SELECT wr, strict FROM pragma_table_list WHERE name = 'entries'").all()];
    expect(layout(fresh)).toEqual(layout(other));
    for (const db of [java, other, fresh, typescript]) db.close();
  });
});

describeHttp({ ask, classes, dir });

describe("制約つきの型", () => {
  type Probe = { readonly type: string; readonly input: Wire | null; readonly ok: boolean };
  const probes = (type: string, ok: boolean, inputs: readonly (Wire | null)[]): readonly Probe[] => inputs.map((input) => ({ type, input, ok }));

  it("文字列の型は、静的検査と同じ値だけを受け入れる", () => {
    const candidates = ["", "a", "a".repeat(16), "a".repeat(17), "A-_".repeat(15), "a".repeat(43), "a".repeat(44), "a".repeat(64), "a".repeat(65), "~".repeat(43), "a".repeat(128), "a".repeat(129), "a".repeat(256), "a".repeat(257), "あ", "a\n", "\n", "\x7f", "\x1f", "a b", "😀"];
    const checked = model.types.filter((d) => d.kind === "string" && files.has(`saniwa/session/${d.name}.java`));
    expect(checked.length).toBeGreaterThan(5);
    const all = checked.flatMap((d) => candidates.map((input): Probe => ({ type: `saniwa.session.${d.name}`, input, ok: describeConstraintViolation(d, input) === undefined })));
    expect(new Set(all.map((p) => p.ok)).size).toBe(2);
    expect(ask(all.map((p) => ({ fn: "$accepts", args: [p.type, p.input] })))).toEqual(all.map((p) => key(p.ok)));
  });

  it("URI、期間、バイト列、ID の不正な値と null を拒否する", () => {
    const all = [
      ...probes("saniwa.session.RedirectUri", true, ["https://client.example/callback", "com.example.app:/callback", "http://[::1]:80/a?b=%20#c", ...accepted]),
      ...probes("saniwa.session.RedirectUri", false, ["", "/callback", "1a:/x", "https://a/ b", "https://a/%zz", "https://あ/", "https://a/\n", null, ...rejected]),
      ...probes("saniwa.session.Duration", true, [0, 1, 86400]),
      ...probes("saniwa.session.Duration", false, [-1, 86401, Number.MAX_SAFE_INTEGER]),
      ...probes("saniwa.session.Digest", true, [{ bytes: "00".repeat(32) }]),
      ...probes("saniwa.session.Digest", false, [{ bytes: "00".repeat(31) }, { bytes: "00".repeat(33) }, { bytes: "" }, null]),
      ...probes("saniwa.session.AsciiBytes", true, [{ bytes: "" }, { bytes: "ff" }]),
      ...probes("saniwa.session.ClientId", true, ["c1", "あ"]),
      ...probes("saniwa.session.ClientId", false, ["", null]),
      ...probes("saniwa.synthetic.Link", true, ["https://a/", "APP:/x"]),
      ...probes("saniwa.synthetic.Link", false, ["http://a/", "x"]),
      ...probes("saniwa.synthetic.Label", false, ["abcd", null]),
    ];
    expect(ask(all.map((p) => ({ fn: "$accepts", args: [p.type, p.input] })))).toEqual(all.map((p) => key(p.ok)));
  });
});

describe("生成できないもの", () => {
  const named = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false }): T => {
    if (!r.ok) throw new Error("名前が不正です");
    return r.value;
  };
  const ident = (s: string): Ident => named(Ident.parse(s));
  const withBody = (name: string, body: Expr): Module => ({ ...sessionModule, fns: sessionModule.fns.map((f) => (f.name === name ? { ...f, body } : f)) });
  const reasons = (m: Module, configurable?: readonly string[]): string => {
    const r = emitted(m, configurable);
    return r.ok ? "" : r.error.map((e) => `${e.target}: ${e.reason}`).join("\n");
  };
  const renamedType = (from: string, to: string): Module => {
    const name = named(TypeName.parse(to));
    return JSON.parse(JSON.stringify(sessionModule), (_, v: unknown) => (v === from ? name : v));
  };

  it("検査だけで使う代表値と、検査のために選ぶ定数と、状態変数を参照すれば失敗する", () => {
    const uri = named(TypeName.parse("RedirectUri"));
    const exists: Expr = { kind: "quantify", op: "exists", set: { kind: "representatives", type: uri }, param: ident("candidate"), body: { kind: "bool", value: true } };
    expect(reasons(withBody("uriExactMatch", exists))).toContain("関数 uriExactMatch: 型 RedirectUri の代表値の集合");
    const ref = (name: string): Expr => ({ kind: "binary", op: "eq", left: { kind: "ref", name: ident(name) }, right: { kind: "int", value: 1 } });
    expect(reasons(withBody("uriExactMatch", ref("maxTime")))).toContain("定数 maxTime");
    expect(reasons(withBody("uriExactMatch", ref("clock")))).toContain("名前 clock を参照できません");
  });

  it("モデルに無い設定の名前と、規則の定義の欠落で失敗する", () => {
    expect(reasons(sessionModule, ["missing"])).toContain("設定 missing");
    expect(reasons({ ...sessionModule, ruleSets: sessionModule.ruleSets.slice(1) })).toMatch(/規則 RegistrationRule\.\w+: 定義が 0 件/u);
  });

  it("標準の部品が無い外部関数と、変換できない外部関数があれば失敗する", () => {
    const withExtern = (change: (x: Module["externs"][number]) => Module["externs"][number]): Module => ({ ...sessionModule, externs: sessionModule.externs.map((x) => (x.name === "sha256" ? change(x) : x)) });
    expect(reasons(withExtern((x) => ({ ...x, runtime: "std.unknown" as typeof x.runtime })))).toContain("外部関数 sha256: 標準の部品 std.unknown がありません");
    expect(reasons(withExtern((x) => ({ ...x, returns: Ty.set(Ty.int) })))).toContain("外部関数 sha256: 標準の部品の結果を、宣言した型に変換できません");
    expect(reasons(withExtern((x) => ({ ...x, params: x.params.map((p) => ({ ...p, ty: Ty.set(Ty.int) })) })))).toContain("外部関数 sha256: 引数 input を、標準の部品に渡せる値に変換できません");
  });

  it("秘密の値か、変換できない値を状態に置けば失敗する", () => {
    const changed = (change: (t: Module["types"][number]) => Module["types"][number]): Module => ({ ...sessionModule, types: sessionModule.types.map((t) => (t.name === "TokenId" ? change(t) : t)) });
    const withSecret = sessionModule.types.map((t) =>
      t.name === "Token" && t.kind === "record" ? { ...t, fields: [...t.fields, { name: ident("password"), ty: Ty.named(named(TypeName.parse("ClientSecret"))) }] } : t);
    expect(reasons({ ...sessionModule, types: withSecret })).toContain("型 ClientSecret: 秘密の値は、平文で保存できないため、状態に置けません");
    expect(reasons(changed((t) => ({ kind: "bytes", name: t.name, length: 2 })))).toContain("型 TokenId: 状態に保存する値に変換できません");
  });

  it("標準の時計から与えられない環境の状態変数があれば失敗する", () => {
    const vars = sessionModule.vars.map((v) => (v.name === "clock" ? { ...v, ty: { kind: "bool" as const } } : v));
    expect(reasons({ ...sessionModule, vars })).toContain("状態変数 clock: 標準の時計から与えられるのは、整数の状態変数だけです");
  });

  it("環境のアクションを宣言しなければ失敗する", () => {
    const r = emitJava(sessionModule, { ...implementationOptions, environment: [] });
    expect(r.ok ? "" : JSON.stringify(r.error)).toContain("アクション tick");
  });

  it("生成物が使う名前と、Java で使えない名前で失敗する", () => {
    expect(reasons(renamedType("Consent", "Externs"))).toContain("型 Externs: 生成物が使う名前と重なっています");
    expect(reasons(renamedType("Consent", "SessionProvider"))).toContain("型 SessionProvider: 生成物が使う名前と重なっています");
    expect(reasons(renamedType("Consent", "ValueSet"))).toContain("型 ValueSet: 生成物が使う名前と重なっています");
    for (const name of ["EntryStore", "StateTables", "Codec", "Store", "SessionService", "StandardExterns", "Supplier"]) expect(reasons(renamedType("Consent", name))).toContain(`型 ${name}: 生成物が使う名前と重なっています`);
    expect(reasons(renamedType("uriExactMatch", "Switch"))).toBe("");
    const renamedFn = (to: string): Module => JSON.parse(JSON.stringify(sessionModule), (_, v: unknown) => (v === "uriExactMatch" ? ident(to) : v));
    expect(reasons(renamedFn("switch"))).toContain("名前 switch: Java の予約語");
    expect(reasons(renamedFn("hashCode"))).toContain("名前 hashCode: Java の予約語");
    const changedType = (name: string, change: (t: Module["types"][number]) => Module["types"][number]): Module => ({ ...sessionModule, types: sessionModule.types.map((t) => (t.name === name ? change(t) : t)) });
    const variant = (s: string) => named(VariantName.parse(s));
    expect(reasons(changedType("Prompt", (t) => (t.kind === "enum" ? { ...t, members: [...t.members, variant("LOGIN")] } : t)))).toContain("型 Prompt: 値の名前 LOGIN が重なっています");
    expect(reasons(changedType("Failure", (t) => (t.kind === "sum" ? { ...t, variants: [...t.variants, { name: variant("Failure") }] } : t)))).toContain("型 Failure の構成子 Failure: 生成物が使う名前");
    expect(reasons(changedType("Consent", (t) => (t.kind === "record" ? { ...t, fields: [...t.fields, { name: ident("notify"), ty: { kind: "bool" } }] } : t)))).toContain("型 Consent のフィールド notify: Java の予約語");
  });

  it("定数の値が、関数か設定を参照すれば失敗する", () => {
    const withConst = (value: Expr): Module => ({ ...sessionModule, consts: sessionModule.consts.map((c) => (c.name === "loopbackHosts" ? { ...c, value } : c)) });
    expect(reasons(withConst({ kind: "call", fn: ident("s256Challenge"), args: [] }))).toContain("定数 loopbackHosts: 定数の値が関数 s256Challenge を呼び出しています");
    expect(reasons(withConst({ kind: "ref", name: ident("codeLifetime") }))).toContain("定数 loopbackHosts: 定数の値が設定 codeLifetime を参照しています");
  });
});
