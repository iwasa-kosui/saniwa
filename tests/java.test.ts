import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { RedirectUri as TypeScriptRedirectUri } from "../generated/typescript/session.ts";
import { sessionModule } from "../models/session/index.ts";
import { mutants } from "../models/session/mutants.ts";
import { describeConstraintViolation } from "../src/check/check.ts";
import { implementationOptions } from "../src/cli/options.ts";
import { checkOutDir, repoRoot } from "../src/cli/paths.ts";
import { lowerActions } from "../src/emit/implementation/lower.ts";
import { emitJava } from "../src/emit/java/emit.ts";
import { evaluateExpr, key, referenceExterns } from "../src/eval/eval.ts";
import type { Value } from "../src/eval/eval.ts";
import type { Expr, FnDef, Module } from "../src/ir/ir.ts";
import { Ident, TypeName, VariantName } from "../src/ir/name.ts";
import { scenarioOf } from "./support/scenario.ts";
import { synthetic, syntheticCases } from "./support/synthetic.ts";
import { casesOf, expectedKeys, failed, requestLines, responseKeys, toWire } from "./support/wire.ts";
import type { Case, Wire } from "./support/wire.ts";

// javac と java を起動するので、既定の5秒より長く待つ
vi.setConfig({ testTimeout: 60_000 });

const javaDir = path.join(repoRoot, "generated", "java");
const harnessSource = path.join(import.meta.dirname, "support", "java", "Harness.java");
const dir = path.join(checkOutDir, `java-${process.pid}`);
const classes = path.join(dir, "classes");
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const emitted = (m: Module, configurable: readonly string[] = implementationOptions.configurable) => emitJava(m, { ...implementationOptions, configurable });
const output = emitted(sessionModule);
if (!output.ok) throw new Error(JSON.stringify(output.error));
const { files, functions, omittedFunctions, operations } = output.value;
const other = emitJava(synthetic, { configurable: [], environment: [] });
if (!other.ok) throw new Error(JSON.stringify(other.error));

// 参照の評価器は、列のリテラルを評価できない
const unsupported = "listed";
const otherFunctions = other.value.functions.filter((name) => name !== unsupported);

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
  if (r.error !== undefined) throw new Error(`${command} を起動できません。JDK 21 以降が必要です`, { cause: r.error });
  const messages = r.stderr.split("\n").filter((l) => l !== "" && !l.startsWith("Picked up ")).join("\n");
  if (r.status !== 0) throw new Error(`${command} が失敗しました\n${messages}`);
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
const vectors: { readonly vectors: readonly { readonly input: string }[] } = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, "vectors", "uri-interpretation.json"), "utf8"),
);
const accepted = vectors.vectors.map((v) => v.input).filter((x) => TypeScriptRedirectUri.parse(x).kind === "Ok");
const rejected = vectors.vectors.map((v) => v.input).filter((x) => TypeScriptRedirectUri.parse(x).kind === "Err");
const vectorCases = accepted.flatMap((input): readonly Case[] => [
  { fn: "parseRedirectUri", args: [input] },
  ...["Web", "Native"].map((tag): Case => ({ fn: "redirectUriFindings", args: [{ kind: "variant", tag }, input] })),
]);
// 分割した要素が、要素の型の上限の16文字を超える
const promptCases: readonly Case[] = ["aaaaaaaaaaaaaaaaaaaa", "login aaaaaaaaaaaaaaaaaaaa", " ", "login  consent"].map((raw) => ({ fn: "parsePrompt", args: [raw] }));
const cases = [...sessionCases, ...vectorCases, ...promptCases];
const others = [...casesOf(synthetic, otherFunctions, 300), ...syntheticCases];

const stringsIn = (v: Value): readonly string[] => {
  if (typeof v === "string") return [v];
  if (typeof v !== "object" || v instanceof Uint8Array) return [];
  switch (v.kind) {
    case "set":
    case "list":
      return v.items.flatMap(stringsIn);
    case "map":
      return v.entries.flat().flatMap(stringsIn);
    case "record":
      return Object.values(v.fields).flatMap(stringsIn);
    case "variant":
      return v.payload === undefined ? [] : stringsIn(v.payload);
  }
};
const valueOf = (m: Module, e: Expr): Value => {
  const r = evaluateExpr(m, referenceExterns, e, new Map());
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

// URI の解釈は、参照の評価器の結果を表にして渡す
const uriTable = (): Readonly<Record<string, Wire>> => {
  const interpret = referenceExterns["std.uri.parse"];
  if (interpret === undefined) throw new Error("URI の解釈がありません");
  const fixed = model.consts.filter((c) => c.role === "fixed").flatMap((c) => stringsIn(valueOf(model, c.value)));
  const texts = new Set([...fixed, ...cases.flatMap((c) => c.args.flatMap(stringsIn))].filter((x) => x.includes(":")));
  return Object.fromEntries(
    [...texts].map((x) => {
      const r = interpret([x]);
      if (r.ok) return [x, { tag: "Ok", value: toWire(r.value) }];
      if (r.error.failure === undefined) throw new Error(r.error.message);
      return [x, { tag: "Err", value: toWire(r.error.failure) }];
    }),
  );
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
  harnessSource,
]));
const setup = path.join(dir, "setup.json");
fs.writeFileSync(
  setup,
  JSON.stringify({
    providers: ["saniwa.session.SessionProvider", "saniwa.synthetic.SyntheticProvider"],
    externs: Object.fromEntries(model.externs.map((x) => [x.name, x.runtime])),
    enums: Object.fromEntries([...enumsOf(model), ...enumsOf(synthetic)]),
    uris: uriTable(),
  }),
);
const respond = (requests: string, broken?: string): string =>
  run(
    "java",
    ["-Xmx1g", "-XX:ActiveProcessorCount=2", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-classpath", [...(broken === undefined ? [] : [broken]), classes].join(path.delimiter), "Harness", setup],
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
    expect(operations).toEqual(sessionModule.actions.map((x) => x.name as string).filter((name) => name !== "tick"));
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
    expect(new Set(values).size, "結果の種類").toBeGreaterThan(1);
  });

  const otherExpected = groupedBy(others, expectedKeys(synthetic, others));
  const otherActual = groupedBy(others, otherResults);
  it.each(otherFunctions)("合成したモデルの %s は、参照の評価器と同じ結果を返す", (name) => {
    expect(otherActual.get(name)).toEqual(otherExpected.get(name));
    expect(new Set(otherExpected.get(name)).size, "結果の種類").toBeGreaterThan(name === "isPair" || name === "isSample" ? 0 : 1);
  });

  it("列のリテラルを、要素の順に作る", () => {
    expect(ask([{ fn: unsupported, args: [3] }])).toEqual([key({ kind: "list", items: [3, 1, 3] })]);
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
    ["集合が参照の同一性で比較する", "ValueSet", "return items.contains(Objects.requireNonNull(item, \"item\"));", "return items.stream().anyMatch(x -> x == item);"],
    ["和集合が右側を捨てる", "ValueSet", "joined.addAll(other.items);", ""],
    ["差集合が何も除かない", "ValueSet", "kept.removeAll(other.items);", ""],
    ["集合の畳み込みが最後の要素を飛ばす", "ValueSet", "for (T item : items) result", "for (T item : items.stream().limit(Math.max(0, items.size() - 1)).toList()) result"],
    ["列の畳み込みが最後の要素を飛ばす", "ValueList", "for (T item : items) result", "for (T item : items.stream().limit(Math.max(0, items.size() - 1)).toList()) result"],
    ["文字列の分割が最後の要素を捨てる", "ValueList", "parts.add(wrap.apply(text.substring(start)));", ""],
    ["加算を間違える", "Ints", "Math.addExact(left, right)", "Math.addExact(left, right) + 1"],
    ["Map が書き込みを捨てる", "ValueMap", "copy.put(Objects.requireNonNull(key, \"key\"), Objects.requireNonNull(value, \"value\"));\n    return", "return"],
    ["Map に無いキーで、ほかの値を返す", "ValueMap", "V found = entries.get(Objects.requireNonNull(key, \"key\"));", "V found = entries.getOrDefault(key, entries.values().stream().findFirst().orElse(null));"],
    ["バイト列を参照の同一性で比較する", "Bytes", "other instanceof Bytes bytes && Arrays.equals(content, bytes.content)", "this == other"],
  ];

  it.each(breakages)("ランタイムの故障を検出する: %s", (label, file, before, after) => {
    const original = files.get(`saniwa/runtime/${file}.java`) ?? "";
    expect(original.split(before)).toHaveLength(2);
    const target = path.join(dir, `broken-${breakages.findIndex(([l]) => l === label)}`);
    const [source = ""] = written(path.join(target, "source"), new Map([[`saniwa/runtime/${file}.java`, original.replace(before, () => after)]]));
    javac(path.join(target, "classes"), [source], classes);
    const broken = responseKeys(respond(requests, path.join(target, "classes")));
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

  it("環境のアクションを宣言しなければ失敗する", () => {
    const r = emitJava(sessionModule, { ...implementationOptions, environment: [] });
    expect(r.ok ? "" : JSON.stringify(r.error)).toContain("アクション tick");
  });

  it("生成物が使う名前と、Java で使えない名前で失敗する", () => {
    expect(reasons(renamedType("Consent", "Externs"))).toContain("型 Externs: 生成物が使う名前と重なっています");
    expect(reasons(renamedType("Consent", "SessionProvider"))).toContain("型 SessionProvider: 生成物が使う名前と重なっています");
    expect(reasons(renamedType("Consent", "ValueSet"))).toContain("型 ValueSet: 生成物が使う名前と重なっています");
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
