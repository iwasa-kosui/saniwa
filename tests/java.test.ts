import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import * as session from "../generated/typescript/session.ts";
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
import { clientDocumentScenario, clientIdentifierVectors } from "./support/client-document-scenario.ts";
import { maxAgeBoundary } from "./support/max-age-boundary.ts";
import { oauthScopeCases } from "./support/oauth-scope-cases.ts";
import { responseScenarioOf } from "./support/response-scenario.ts";
import { scenarioOf } from "./support/scenario.ts";
import { boundariesOf, lengthVectorsOf } from "./support/string-lengths.ts";
import { synthetic, syntheticCases } from "./support/synthetic.ts";
import { textModule, textProbesOf } from "./support/text-types.ts";
import { formatModule, formatProbes } from "./support/format-types.ts";
import { casesOf, expectedKeys, failed, requestLines, responseKeys } from "./support/wire.ts";
import type { Case, Wire } from "./support/wire.ts";
import { userInfoCases } from "./support/user-info-cases.ts";

// javac と java を起動するので、既定の5秒より長く待つ
vi.setConfig({ testTimeout: 60_000 });

const javaDir = path.join(repoRoot, "generated", "java");
const harnessSources = ["Harness.java"].map((name) => path.join(import.meta.dirname, "support", "java", name));
const dir = path.join(checkOutDir, `java-${process.pid}`);
const classes = path.join(dir, "classes");
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const emitted = (m: Module, configurable: readonly string[] = implementationOptions.configurable) => emitJava(m, { ...implementationOptions, configurable });
const output = emitted(sessionModule);
if (!output.ok) throw new Error(JSON.stringify(output.error));
const { files, functions, omittedFunctions, operations } = output.value;
const other = emitJava(synthetic, { configurable: [], environment: [] });
if (!other.ok) throw new Error(JSON.stringify(other.error));
const texts = emitJava(textModule, { configurable: [], environment: [] });
if (!texts.ok) throw new Error(JSON.stringify(texts.error));
const formats = emitJava(formatModule, { configurable: [], environment: [] });
if (!formats.ok) throw new Error(JSON.stringify(formats.error));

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
const sessionCases: readonly Case[] = [...casesOf(model, functions, samples), ...scenarioOf(model), ...clientDocumentScenario, ...clientIdentifierVectors, ...oauthScopeCases, ...userInfoCases];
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
  ...written(path.join(dir, "source"), new Map([...files, ...other.value.files, ...texts.value.files, ...formats.value.files])),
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
    expect(operations).toEqual(sessionModule.actions.filter((x) => x.attacker !== true && x.actor === undefined).map((x) => x.name as string).filter((name) => name !== "tick"));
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

describe("操作の応答", () => {
  const scenario = responseScenarioOf(model);
  it("認可の手順の各操作が、定めた応答を返す", () => {
    const answered = responseKeys(respond(requestLines(scenario)));
    expect(scenario.map((s, i) => [s.label, answered[i]])).toEqual(scenario.map((s) => [s.label, s.expected]));
  });
});

describe("client_id の URL の判定と、文書の検証", () => {
  it("境界の入力で、定めた結果を返す", () => {
    const answered = responseKeys(respond(requestLines(clientDocumentScenario)));
    expect(clientDocumentScenario.map((s, i) => [s.label, answered[i]])).toEqual(clientDocumentScenario.map((s) => [s.label, s.expected]));
  });
});

describe("86400秒を超える max_age", () => {
  it("認証からの経過時間が max_age を超えたときだけ、認証を求める", () => {
    const answered = responseKeys(respond(requestLines(maxAgeBoundary)));
    expect(answered).toEqual(maxAgeBoundary.map((c) => key(c.expected)));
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

describe("外部関数の標準の実装", () => {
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
      ...probes("saniwa.session.Duration", true, [0, 1, 86400, 86401, Number.MAX_SAFE_INTEGER]),
      ...probes("saniwa.session.Duration", false, [-1, Number.MAX_SAFE_INTEGER + 1]),
      ...probes("saniwa.session.Digest", true, [{ bytes: "00".repeat(32) }]),
      ...probes("saniwa.session.Digest", false, [{ bytes: "00".repeat(31) }, { bytes: "00".repeat(33) }, { bytes: "" }, null]),
      ...probes("saniwa.session.AsciiBytes", true, [{ bytes: "" }, { bytes: "ff" }]),
      ...probes("saniwa.session.AcrValue", true, ["https://op.example/acr/password", "https://op.example/acr#password"]),
      ...probes("saniwa.session.AcrValue", false, ["password", "0", "", null]),
      ...probes("saniwa.session.ClientId", true, ["c1", "あ"]),
      ...probes("saniwa.session.ClientId", false, ["", null]),
      ...probes("saniwa.synthetic.Link", true, ["https://a/", "APP:/x"]),
      ...probes("saniwa.synthetic.Link", false, ["http://a/", "x"]),
      ...probes("saniwa.synthetic.Label", false, ["abcd", null]),
    ];
    expect(ask(all.map((p) => ({ fn: "$accepts", args: [p.type, p.input] })))).toEqual(all.map((p) => key(p.ok)));
  });
});

describe("文字列の長さ", () => {
  it("コードポイント数で数える (対になっていないサロゲートは1と数える)", () => {
    const probes = lengthVectorsOf("java").flatMap((v) => boundariesOf(v.length).map((b) => ({ ...b, name: v.name, text: v.text })));
    const answered = ask(probes.map((p) => ({ fn: `$${p.limit}`, args: [p.value, p.text] })));
    expect(probes.map((p, i) => [p.name, p.limit, p.value, answered[i]])).toEqual(probes.map((p) => [p.name, p.limit, p.value, key(p.accepted)]));
  });
});

describe("文字集合 text と multilineText", () => {
  it("型の parse が、表のとおりに受け付ける", () => {
    const probes = textProbesOf("java");
    const answered = ask(probes.map((p) => ({ fn: "$accepts", args: [`saniwa.texts.${p.type}`, p.text] })));
    expect(probes.map((p, i) => [p.name, p.type, answered[i]])).toEqual(probes.map((p) => [p.name, p.type, key(p.accepted)]));
  });
});

describe("名前つきの書式", () => {
  it("型の parse が、表のとおりに受け付ける", () => {
    const probes = formatProbes();
    const answered = ask(probes.map((p) => ({ fn: "$accepts", args: [`saniwa.formats.${p.type}`, p.text] })));
    expect(probes.map((p, i) => [p.name, p.type, answered[i]])).toEqual(probes.map((p) => [p.name, p.type, key(p.accepted)]));
  });
});

describe("対になっていないサロゲート", () => {
  it("対になっていないサロゲートを含む識別子を作れない", () => {
    const inputs = ["絵文字😀", "a\uD800", "\ud83d", "a\ude00", "\ude00\ud83d"];
    expect(ask(inputs.map((input) => ({ fn: "$accepts", args: ["saniwa.session.AccountId", input] })))).toEqual(inputs.map((_, i) => key(i === 0)));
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

  it("環境のアクションを宣言しなければ失敗する", () => {
    const r = emitJava(sessionModule, { ...implementationOptions, environment: [] });
    expect(r.ok ? "" : JSON.stringify(r.error)).toContain("アクション tick");
  });

  it("生成物が使う名前と、Java で使えない名前で失敗する", () => {
    expect(reasons(renamedType("Consent", "Externs"))).toContain("型 Externs: 生成物が使う名前と重なっています");
    expect(reasons(renamedType("Consent", "SessionProvider"))).toContain("型 SessionProvider: 生成物が使う名前と重なっています");
    expect(reasons(renamedType("Consent", "ValueSet"))).toContain("型 ValueSet: 生成物が使う名前と重なっています");
    for (const name of ["StandardExterns", "Supplier"]) expect(reasons(renamedType("Consent", name))).toContain(`型 ${name}: 生成物が使う名前と重なっています`);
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
