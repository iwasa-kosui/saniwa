import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { quote, rustConstName, rustName } from "../../src/emit/rust/source.ts";
import { referenceExterns } from "../../src/eval/eval.ts";
import type { Value } from "../../src/eval/eval.ts";
import type { Module, Ty, TypeDecl } from "../../src/ir/ir.ts";
import { walkExpr } from "../../src/ir/transform.ts";
import type { HttpKeys } from "./http-cases.ts";
import { toWire } from "./wire.ts";
import type { Case, Wire } from "./wire.ts";

const declOf = (m: Module, name: string): TypeDecl => {
  const d = m.types.find((t) => t.name === name);
  if (d === undefined) throw new Error(`型 ${name} がありません`);
  return d;
};

const typeText = (t: Ty): string => {
  switch (t.kind) {
    case "bool":
      return "bool";
    case "int":
      return "Int";
    case "named":
      return t.name;
    case "set":
      return `Set<${typeText(t.elem)}>`;
    case "list":
      return `Vec<${typeText(t.elem)}>`;
    case "map":
      return `Map<${typeText(t.key)}, ${typeText(t.value)}>`;
    case "option":
      return `Option<${typeText(t.inner)}>`;
    case "result":
      return `Result<${typeText(t.ok)}, ${typeText(t.err)}>`;
  }
};

// 生成物が値で受け取る型。食い違えば、試験用のプログラムがコンパイルできない
const byValue = (m: Module, t: Ty): boolean => {
  if (t.kind === "bool" || t.kind === "int") return true;
  if (t.kind === "option") return byValue(m, t.inner);
  if (t.kind === "result") return byValue(m, t.ok) && byValue(m, t.err);
  if (t.kind !== "named") return false;
  const d = declOf(m, t.name);
  return d.kind === "enum" || d.kind === "duration" || (d.kind === "sum" && d.variants.every((v) => v.payload === undefined));
};

const inputOf: Readonly<Partial<Record<TypeDecl["kind"], string>>> = { id: "json.text()", string: "json.text()", uri: "json.text()", bytes: "json.bytes()", duration: "json.number()" };
const isSecret = (d: TypeDecl): boolean => d.kind === "string" && d.secret === true;
const outputOf: Readonly<Partial<Record<TypeDecl["kind"], string>>> = { id: "quoted(self.as_str())", string: "quoted(self.as_str())", uri: "quoted(self.as_str())", bytes: "hex(self.as_bytes())", duration: "self.seconds().to_string()" };

const conversion = (d: TypeDecl): string => {
  const impl = (read: string, write: string): string =>
    `impl Wire for ${d.name} {\n    fn read(json: &Json) -> Self {\n        ${read}\n    }\n\n    fn write(&self) -> String {\n        ${write}\n    }\n}\n`;
  const match = (on: string, arms: readonly string[]): string => `match ${on} {\n${arms.map((a) => `            ${a}\n`).join("")}        }`;
  switch (d.kind) {
    case "record": {
      const fields = d.fields.map((f) => `${rustName(f.name)}: Wire::read(record.get("${f.name}"))`).join(", ");
      const written = d.fields.map((f) => `format!("\\"${f.name}\\":{}", self.${rustName(f.name)}.write())`).join(", ");
      return impl(`let record = json.get("record");\n        Self { ${fields} }`, `format!("{{\\"record\\":{{{}}}}}", [${written}].join(","))`);
    }
    case "enum":
    case "sum": {
      const variants = d.kind === "enum" ? d.members.map((name) => ({ name, payload: undefined })) : d.variants;
      return impl(
        match('json.get("tag").text()', [
          ...variants.map((v) => `"${v.name}" => Self::${v.name}${v.payload === undefined ? "" : '(Wire::read(json.get("value")))'},`),
          'other => panic!("構成子 {other} がありません"),',
        ]),
        match("self", variants.map((v) => (v.payload === undefined ? `Self::${v.name} => tagged("${v.name}", None),` : `Self::${v.name}(value) => tagged("${v.name}", Some(value.write())),`))),
      );
    }
    default:
      return impl(`Self::parse(${inputOf[d.kind]}).expect("型の制約に反します")`, isSecret(d) ? "quoted(self.reveal())" : (outputOf[d.kind] ?? ""));
  }
};

export type HarnessOptions = { readonly functions: readonly string[]; readonly types: readonly string[]; readonly configurable: readonly string[] };

// 型ごとの変換と、関数の名前ごとの呼び出し
export const conversionsOf = (m: Module, o: HarnessOptions): string => {
  const types = m.types.filter((d) => o.types.includes(d.name));
  const calls = m.fns.filter((f) => o.functions.includes(f.name)).map((f) => {
    const args = f.params.map((p, i) => `let a${i} = <${typeText(p.ty)}>::read(&args[${i}]);`).join(" ");
    return `"${f.name}" => { ${args} run(|| rules.${rustName(f.name)}(${f.params.map((p, i) => `${byValue(m, p.ty) ? "" : "&"}a${i}`).join(", ")})) }`;
  });
  const parses = types.filter((d) => inputOf[d.kind] !== undefined).map((d) => `"${d.name}" => run(|| ${d.name}::parse(${inputOf[d.kind]}).is_ok()),`);
  const consts = m.consts
    .filter((c) => c.role === "fixed")
    .map((c) => `"${c.name}" => run(|| ${o.configurable.includes(c.name) ? `rules.config().${rustName(c.name)}.clone()` : `${rustConstName(c.name)}.clone()`}),`);
  const definitions = [...new Set(m.ruleSets.map((r) => r.ids))].map(
    (ids) => `"${ids}" => { let d = ${ids}::read(json).definition(); format!("[{},{},{},{}]", quoted(d.constraint), quoted(d.title), quoted(d.field), quoted(&format!("{:?}", d.severity))) }`,
  );
  const externs = m.externs.map((x) => {
    const [p] = x.params;
    if (p === undefined || x.params.length !== 1) throw new Error(`外部関数 ${x.name} の引数が1つではありません`);
    const returns = x.failure === undefined ? typeText(x.returns) : `Result<${typeText(x.returns)}, ${typeText(x.failure)}>`;
    return `    fn ${rustName(x.name)}(&self, argument: ${byValue(m, p.ty) ? "" : "&"}${typeText(p.ty)}) -> ${returns} {\n        self.call("${x.name}", argument)\n    }\n`;
  });
  const lookup = (key: string, arms: readonly string[]): string =>
    `    if let Some(name) = request.find("${key}") {\n        let json = request.find("input").unwrap_or(&Json::Null);\n        let _ = json;\n        return match name.text() {\n${arms.map((a) => `            ${a}\n`).join("")}            other => panic!("{other} がありません"),\n        };\n    }\n`;
  return [
    "use crate::{Json, Table, Wire, hex, quoted, run, tagged};\nuse saniwa_session::runtime::{ConfigError, Int, Map, Set};\nuse saniwa_session::session::*;\n",
    ...types.map(conversion),
    `impl Externs for Table {\n${externs.join("\n")}}\n`,
    "pub fn rules(table: Table) -> Result<Rules<Table>, ConfigError> {\n    Rules::new(table, Config::model_checking())\n}\n",
    `pub fn dispatch(rules: &Rules<Table>, request: &Json) -> String {\n${lookup("parse", parses)}${lookup("const", consts)}${lookup("definition", definitions)}    let args = request.get("args").items();\n    match request.get("fn").text() {\n${calls.map((c) => `        ${c}\n`).join("")}        other => panic!("関数 {other} がありません"),\n    }\n}\n`,
  ].join("\n");
};

const textsIn = (v: Value, found: Set<string>): void => {
  if (typeof v === "string") found.add(v);
  if (typeof v !== "object" || v instanceof Uint8Array) return;
  if (v.kind === "set" || v.kind === "list") for (const x of v.items) textsIn(x, found);
  if (v.kind === "map") for (const [k, x] of v.entries) [k, x].forEach((y) => textsIn(y, found));
  if (v.kind === "record") for (const x of Object.values(v.fields)) textsIn(x, found);
  if (v.kind === "variant" && v.payload !== undefined) textsIn(v.payload, found);
};

// 入力とモデルに現れる文字列すべてについて、参照の外部関数の結果を計算した表
export const externTable = (m: Module, cases: readonly Case[]): string => {
  const texts = new Set<string>();
  for (const c of cases) for (const a of c.args) textsIn(a, texts);
  for (const c of [...m.consts.map((x) => x.value), ...m.fns.map((f) => f.body)]) {
    walkExpr(c, (e) => {
      if (e.kind === "strLit") texts.add(e.value);
    });
  }
  const lines = new Set<string>();
  const produced = new Map<string, Value[]>();
  const visit = (type: string, isBytes: boolean): void => {
    for (const x of m.externs) {
      const [p] = x.params;
      if (p?.ty.kind !== "named" || (isBytes ? p.ty.name !== type : declOf(m, p.ty.name).kind === "bytes")) continue;
      for (const argument of isBytes ? (produced.get(type) ?? []) : texts) {
        const r = referenceExterns[x.runtime]?.([argument]);
        if (r === undefined || (!r.ok && r.error.failure === undefined)) continue;
        const value: Wire = r.ok ? toWire(r.value) : toWire(r.error.failure ?? false);
        const result: Wire = x.failure === undefined ? value : { tag: r.ok ? "Ok" : "Err", value };
        lines.add(`${JSON.stringify({ extern: x.name, argument: toWire(argument), result })}\n`);
        if (r.ok && x.returns.kind === "named") produced.set(x.returns.name, [...(produced.get(x.returns.name) ?? []), r.value]);
      }
      if (x.returns.kind === "named" && declOf(m, x.returns.name).kind === "bytes") visit(x.returns.name, true);
    }
  };
  visit("", false);
  return [...lines].join("");
};

const cargoRun = (args: readonly string[], cwd: string, target: string, offline: boolean, variables: Readonly<Record<string, string>> = {}) => {
  const r = spawnSync("cargo", args, {
    cwd,
    encoding: "utf8",
    // 使い捨てのビルドなので、デバッグ情報と差分ビルドの記録を作らない
    env: { ...process.env, CARGO_PROFILE_DEV_DEBUG: "0", CARGO_INCREMENTAL: "0", CARGO_TARGET_DIR: target, CARGO_BUILD_JOBS: process.env["CARGO_BUILD_JOBS"] ?? "2", CARGO_NET_OFFLINE: String(offline), CARGO_TERM_COLOR: "never", ...variables },
  });
  if (r.error !== undefined) throw new Error(`cargo を実行できません。Rust のツールチェーンを入れてください: ${r.error.message}`);
  return r;
};

const cargo = (args: readonly string[], cwd: string, target: string): string => {
  const r = cargoRun(args, cwd, target, true);
  if (r.status !== 0) throw new Error(`cargo ${args.join(" ")} が失敗しました:\n${r.stderr}${r.stdout}`);
  return r.stderr;
};

type UriVector = { readonly input: string; readonly ok?: Readonly<Record<string, string | boolean | null>>; readonly error?: string };

// 契約のテストベクターを、Rust の定数にする
const vectorsSource = (vectors: readonly UriVector[]): string => {
  const field = (key: string, v: string | boolean | null, optional: boolean): string =>
    `${rustName(key)}: ${v === null ? "None" : typeof v === "boolean" ? String(v) : optional ? `Some(${quote(v)})` : quote(v)}`;
  const optional = ["userinfo", "port", "query", "fragment"];
  const expected = (v: UriVector): string =>
    v.ok === undefined
      ? `Err(UriFailure::${v.error ?? ""})`
      : `Ok(UriParts { ${Object.entries(v.ok).map(([key, x]) => field(key, x, optional.includes(key))).join(", ")} })`;
  const lines = vectors.map((v) => `    (${quote(v.input)}, ${expected(v)}),\n`).join("");
  return `use saniwa_session_standard::parts::{UriFailure, UriParts};\n\npub const VECTORS: &[(&str, Result<UriParts<'static>, UriFailure>)] = &[\n${lines}];\n`;
};

// 標準プラグインの試験を、生成物の複製の中で実行する。クレートの版は、生成した Cargo.lock に従う。
// shared は、TypeScript の実装とファイルをやり取りするディレクトリ
export const testStandard = (dir: string, files: ReadonlyMap<string, string>, vectors: readonly UriVector[], shared: string): { readonly status: number | null; readonly log: string } => {
  const tests = path.join("standard", "tests", "standard");
  const sources = new Map([
    ...files,
    [path.join(tests, "main.rs"), fs.readFileSync(path.join(import.meta.dirname, "rust-standard.rs"), "utf8")],
    [path.join(tests, "vectors.rs"), vectorsSource(vectors)],
    [path.join("standard", "tests", "storage.rs"), fs.readFileSync(path.join(import.meta.dirname, "rust-storage.rs"), "utf8")],
    [path.join("standard", "tests", "http.rs"), fs.readFileSync(path.join(import.meta.dirname, "rust-http.rs"), "utf8")],
    [path.join("standard", "examples", "http-server.rs"), fs.readFileSync(path.join(import.meta.dirname, "rust-http-server.rs"), "utf8")],
  ]);
  for (const [name, content] of sources) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  const target = path.join(dir, "target");
  // SQLite を使わない既定の構成も、コンパイルできることを確かめる
  const plain = cargoRun(["check", "--package", "saniwa-session-standard", "--lib", "--locked"], dir, target, false);
  const r = cargoRun(["test", "--workspace", "--all-features", "--locked", "--no-fail-fast"], dir, target, false, { SANIWA_SHARED: shared });
  return { status: plain.status === 0 ? r.status : plain.status, log: `${plain.stderr}${r.stderr}${r.stdout}` };
};

/** testStandard がビルドした、HTTP の適合検査を受けるサーバー */
export const httpServer = async (dir: string, keys: HttpKeys): Promise<{ readonly port: number; readonly close: () => Promise<void> }> => {
  const [current, retired] = [path.join(dir, "current.pem"), path.join(dir, "retired.pem")];
  fs.writeFileSync(current, keys.current);
  fs.writeFileSync(retired, keys.retired);
  const child = spawn(path.join(dir, "target", "debug", "examples", "http-server"), [], {
    stdio: ["pipe", "pipe", "inherit"], env: { ...process.env, SANIWA_HTTP_KEY: current, SANIWA_HTTP_RETIRED: retired },
  });
  const exited = once(child, "exit");
  const line = await Promise.race([once(child.stdout, "data").then(String), exited.then(() => "")]);
  if (!/^[0-9]+\n$/u.test(line)) throw new Error(`サーバーを起動できません: ${line}`);
  return {
    port: Number(line),
    close: async () => {
      child.stdin.end();
      await exited;
    },
  };
};

export type Harness = {
  // コンパイラの出力
  readonly log: string;
  // lazy なら、引数の集合と Map を、参照した要素だけを読み込むものにする
  readonly run: (input: string, fault?: number, lazy?: boolean) => string;
};

const manifest = (crate: string): string =>
  `[package]\nname = "harness"\nversion = "0.0.0"\nedition = "2024"\npublish = false\n\n[dependencies]\nsaniwa-session = { path = ${JSON.stringify(crate)} }\n\n[profile.dev]\nopt-level = 1\ndebug = false\nincremental = false\n\n[workspace]\n`;

// crate を呼び出すプログラムを dir に置き、ビルドする
// prelude は、設定の検査に使う外部関数の表
export const buildHarness = (dir: string, crate: string, conversions: string, prelude: string): Harness => {
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(path.join(dir, "Cargo.toml"), manifest(crate));
  fs.copyFileSync(path.join(import.meta.dirname, "rust-harness.rs"), path.join(dir, "src", "main.rs"));
  fs.writeFileSync(path.join(dir, "src", "conversions.rs"), conversions);
  const target = path.join(dir, "target");
  const log = cargo(["build", "--offline"], dir, target);
  return {
    log,
    run: (input, fault = 0, lazy = false) => {
      const r = spawnSync(path.join(target, "debug", "harness"), [], { input: prelude + input, encoding: "utf8", maxBuffer: 2 ** 30, env: { ...process.env, SANIWA_FAULT: String(fault), SANIWA_LAZY: String(lazy) } });
      if (r.error !== undefined) throw r.error;
      if (r.status !== 0) throw new Error(`試験用のプログラムが失敗しました (${r.status}): ${r.stderr.slice(0, 2000)}`);
      return r.stdout;
    },
  };
};
