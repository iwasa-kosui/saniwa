// 標準プラグインと実行層。暗号と乱数のクレートに依存するので、規則とは別のクレートにする
import fs from "node:fs";
import path from "node:path";
import { Typer } from "../../cone/typer.ts";
import { Ty } from "../../ir/ir.ts";
import type { ExternDecl, Ty as TyType } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import { Result } from "../../result.ts";
import type { Lowered } from "../implementation/lower.ts";
import type { RustError } from "./emit.ts";
import { Layout } from "./layout.ts";
import type { Node } from "./layout.ts";
import { accessorOf, alias, braced, doc, importsOf, indented, rustName, signature, typeText } from "./source.ts";
import { emitStorage } from "./storage.ts";

export type RustStandard = {
  // generated/rust からの相対パスと内容
  readonly files: ReadonlyMap<string, string>;
  // 規則のクレートと共有する Cargo.lock
  readonly lock: string;
};

// 部品が受け渡しする値の形
type Shape =
  | { readonly kind: "text" | "bytes" | "bool" }
  | { readonly kind: "option"; readonly inner: Shape }
  | { readonly kind: "record"; readonly fields: Readonly<Record<string, Shape>> }
  | { readonly kind: "failure"; readonly type: string; readonly members: readonly string[] };
type Part = { readonly fn: string; readonly param: "text" | "bytes"; readonly returns: Shape; readonly failure?: Shape };

const text: Shape = { kind: "text" };
const bytes: Shape = { kind: "bytes" };
const optionalText: Shape = { kind: "option", inner: text };

// 標準の部品がある外部関数。キーは DSL の extern の runtime
const parts: Readonly<Record<string, Part>> = {
  "std.ascii": { fn: "ascii_bytes", param: "text", returns: bytes },
  "std.sha256": { fn: "sha256", param: "bytes", returns: bytes },
  "std.base64url": { fn: "base64url", param: "bytes", returns: text },
  "std.digest": { fn: "digest", param: "text", returns: text },
  "std.uri.parse": {
    fn: "parse_uri",
    param: "text",
    returns: {
      kind: "record",
      fields: {
        scheme: text, hasAuthority: { kind: "bool" }, userinfo: optionalText, host: text,
        port: optionalText, path: text, query: optionalText, fragment: optionalText,
      },
    },
    failure: { kind: "failure", type: "UriFailure", members: ["Unparseable", "PercentEncodedHost", "NotLowercase", "TrailingDotHost", "MissingHost"] },
  },
};

// 規則のクレートの名前だけを置き換えて使うファイル
const fixedSources = ["entries.rs", "parts.rs", "sqlite.rs"].map((file) => new URL(`./${file}`, import.meta.url));
// HTTP と署名のプラグイン。このモデルの規則を呼び出すので、機能を選んだときだけコンパイルする
const plugins = ["http.rs", "jose.rs", "rs256.rs", "server.rs"].map((file) => new URL(`../../plugins/rust/${file}`, import.meta.url));
const dependenciesLock = new URL("./dependencies.lock", import.meta.url);

const capitalized = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const call = (callee: string, ...args: readonly Node[]): Node => ({ kind: "call", callee, args });

export const emitStandard = (
  l: Lowered,
  o: { readonly crate: string; readonly externs: readonly ExternDecl[]; readonly isCopy: (t: TyType) => boolean },
): Result<RustStandard, readonly RustError[]> => {
  const errors: RustError[] = [];
  const typer = Typer.of(l.module);
  const fail = (target: string, reason: string): Node => {
    if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
    return Layout.text("()");
  };

  const imported = new Set(["ConfigError", "Int", "ParseError"]);
  const typeOf = (t: TyType): string => typeText(t, { runtime: (name) => (imported.add(name), name), named: (name) => `model::${name}` });
  const paramType = (t: TyType): string => (o.isCopy(t) ? "" : "&") + typeOf(t);

  // 部品が返す値を、制約を確かめながらモデルの型にする
  const convert = (t: TyType, shape: Shape, value: string, target: string): Node => {
    const mismatch = (): Node => fail(target, `標準の部品の結果を、宣言した型 ${Ty.show(t)} に変換できません`);
    if (t.kind === "bool") return shape.kind === "bool" ? Layout.text(value) : mismatch();
    if (t.kind === "option") {
      if (shape.kind !== "option") return mismatch();
      const body = { statements: [], value: convert(t.inner, shape.inner, "part", target) };
      return Layout.link(Layout.text(value), { name: "map", args: [{ kind: "closure", params: ["part"], body }] });
    }
    const d = t.kind === "named" ? typer.decls.get(t.name) : undefined;
    switch (d?.kind) {
      case "id":
      case "string":
      case "uri":
      case "bytes":
        if (shape.kind !== (d.kind === "bytes" ? "bytes" : "text")) return mismatch();
        return call("converted", call(`model::${d.name}::parse`, Layout.text(value)));
      case "enum": {
        if (shape.kind !== "failure" || shape.members.some((x) => !d.members.some((y) => (y as string) === x))) return mismatch();
        const arm = (x: string) => ({ pattern: `parts::${shape.type}::${x}`, body: { statements: [], value: Layout.text(`model::${d.name}::${x}`) } });
        return { kind: "match", scrutinee: Layout.text(value), arms: shape.members.map(arm) };
      }
      case "record": {
        if (shape.kind !== "record") return mismatch();
        const fields = d.fields.map((f) => {
          const part = shape.fields[f.name];
          return { name: rustName(f.name), value: part === undefined ? mismatch() : convert(f.ty, part, `${value}.${rustName(f.name)}`, target) };
        });
        return { kind: "struct", name: `model::${d.name}`, fields };
      }
      default:
        return mismatch();
    }
  };

  const externOf = (x: ExternDecl): string => {
    const target = `外部関数 ${x.name}`;
    const part = parts[x.runtime];
    const [param] = x.params;
    const d = param?.ty.kind === "named" ? typer.decls.get(param.ty.name) : undefined;
    if (part === undefined) fail(target, `標準の部品 ${x.runtime} がありません`);
    if (part === undefined || param === undefined) return "";
    const readable = d?.kind === "id" || d?.kind === "string" || d?.kind === "uri" || d?.kind === "bytes" ? d : undefined;
    if (readable === undefined || x.params.length !== 1 || (readable.kind === "bytes") !== (part.param === "bytes")) {
      fail(target, `標準の部品 ${x.runtime} に、宣言した引数を渡せません`);
      return "";
    }
    const name = rustName(param.name);
    const applied = call(`parts::${part.fn}`, Layout.link(Layout.text(name), { name: accessorOf(readable), args: [] }));
    const head = (returns: string): string => signature(rustName(x.name), ["&self", `${name}: ${paramType(param.ty)}`], returns, " {", 0);
    if ((x.failure === undefined) !== (part.failure === undefined)) fail(target, "失敗の有無が、標準の部品と異なります");
    if (x.failure === undefined || part.failure === undefined) {
      const value = convert(x.returns, part.returns, Layout.write(applied, 0, 0, 0), target);
      return `${head(typeOf(x.returns))}\n    ${Layout.write(value, 8, 8, 0).replace(/\n {4}/gu, "\n")}\n}`;
    }
    const arms = [
      { pattern: "Ok(found)", body: { statements: [], value: call("Ok", convert(x.returns, part.returns, "found", target)) } },
      { pattern: "Err(failure)", body: { statements: [], value: call("Err", convert(x.failure, part.failure, "failure", target)) } },
    ];
    const body: Node = { kind: "match", scrutinee: applied, arms };
    return `${head(typeOf(Ty.result(x.returns, x.failure)))}\n    ${Layout.write(body, 8, 8, 0).replace(/\n {4}/gu, "\n")}\n}`;
  };

  const fieldsOf = (name: string) => {
    const d = l.module.types.find((t) => t.name === name);
    return d?.kind === "record" ? d.fields : [];
  };
  const state = `model::${l.stateType}`;
  const fields = fieldsOf(l.stateType);
  const clocks = l.environmentVars;
  for (const v of clocks) {
    if (fields.find((f) => f.name === v)?.ty.kind !== "int") fail(`状態変数 ${v}`, "標準の時計から与えられるのは、整数の状態変数だけです");
  }
  if (clocks.length > 1) fail("環境のアクション", "標準の時計から与えられる状態変数は1つだけです");

  const isGiven = (f: { readonly name: Ident; readonly ty: TyType }): boolean => f.ty.kind !== "set" && f.ty.kind !== "map" && !clocks.includes(f.name);
  const initial = fields.map((f) => {
    const value = isGiven(f) ? Layout.text(rustName(f.name)) : f.ty.kind === "set" ? call("Set::new") : f.ty.kind === "map" ? call("Map::new") : call("Int::new", Layout.text("0"));
    if (f.ty.kind === "set") imported.add("Set");
    if (f.ty.kind === "map") imported.add("Map");
    return { name: rustName(f.name), value };
  });
  const emptyState = [
    "/// 何も登録していない状態",
    `pub ${signature("empty_state", fields.filter(isGiven).map((f) => `${rustName(f.name)}: ${typeOf(f.ty)}`), state, " {", 0)}`,
    `    ${Layout.write({ kind: "struct", name: state, fields: initial }, 4, 4, 0)}`,
    "}",
  ].join("\n");

  const madeBy = (name: Ident): readonly string[] => (l.generatedInputs.get(name) ?? []).map((p) => p.name);
  const paramsTypeOf = (name: Ident): string => `${capitalized(name)}Params`;
  const paramsDecl = (name: Ident): readonly string[] => {
    const made = madeBy(name);
    if (made.length === 0) return [];
    const own = fieldsOf(`${capitalized(name)}Input`).filter((f) => !made.includes(f.name));
    return [
      `/// [\`model::${capitalized(name)}Input\`] から、実行層が作る識別子 (${made.map(rustName).join("、")}) を除いたもの\n#[derive(Clone, Debug, PartialEq, Eq)]\n${braced(
        `pub struct ${paramsTypeOf(name)}`,
        own.map((f) => `pub ${rustName(f.name)}: ${typeOf(f.ty)},`),
      )}`,
    ];
  };

  const outcomeImpl = (name: Ident): string => {
    const d = l.module.types.find((t) => t.name === `${capitalized(name)}Outcome`);
    const variants = d?.kind === "sum" ? d.variants : [];
    const arm = (v: (typeof variants)[number]): string => {
      switch (v.name as string) {
        case "Applied":
          return "Self::Applied(next) => Some(next),";
        case "AppliedWithError":
          return "Self::AppliedWithError(failure) => Some(&failure.state),";
        default:
          return `Self::${v.name}${v.payload === undefined ? "" : "(_)"} => None,`;
      }
    };
    return braced(`impl Outcome for model::${capitalized(name)}Outcome`, [
      braced(`fn next(&self) -> Option<&${state}>`, [braced("match self", variants.map(arm))]),
    ]);
  };

  const operation = (name: Ident): string => {
    const fn = l.module.fns.find((f) => f.name === name);
    const made = madeBy(name);
    const input = `model::${capitalized(name)}Input`;
    const returns = `Result<Executed<${input}, model::${capitalized(name)}Outcome>, S::Error>`;
    const run = `self.execute(params, |state, params| self.rules.${rustName(name)}(state, params))`;
    const [param, body] =
      made.length === 0
        ? [`params: ${input}`, [run]]
        : [
            `params: ${paramsTypeOf(name)}`,
            [
              `let params =${Layout.writeAssigned(
                {
                  kind: "struct",
                  name: input,
                  fields: fieldsOf(`${capitalized(name)}Input`).map((f) => ({
                    name: rustName(f.name),
                    value: made.includes(f.name)
                      ? call("converted", call(`${typeOf(f.ty)}::parse`, Layout.text("(self.new_id)()")))
                      : Layout.link(Layout.text("params"), { name: rustName(f.name) }),
                  })),
                },
                8,
                20,
                1,
              ).replace(/\n {8}/gu, "\n")};`,
              run,
            ],
          ];
    return [doc(fn?.summary ?? ""), ...alias(name), `pub ${signature(rustName(name), ["&self", param], returns, " {", 4)}`, indented(body), "}"].join("\n");
  };

  const externs = o.externs.map(externOf);
  const update = (end: string): string => signature("update<T>", ["&self", `run: impl Fn(&${state}) -> (Option<${state}>, T)`], "Result<T, Self::Error>", end, 4);
  const current = clocks.length === 0 ? "state" : `&${state} { ${clocks.map((v) => `${rustName(v)}: now`).join("")}, ..state.clone() }`;
  const items: readonly string[] = [
    `/// 外部関数の標準の実装\n#[derive(Clone, Copy, Debug, Default)]\npub struct StandardExterns;`,
    braced("impl model::Externs for StandardExterns", externs, "\n\n"),
    `/// 状態の保存先\npub trait Store {
    type Error;

    /// 状態を読み出して \`run\` に渡し、次の状態が返れば保存する。読み出しから保存までを、ほかの \`update\` と重ならないように行う。
    /// 保存が競合したときは、読み出しからやり直し、\`run\` を呼び直してよい
${indented([update(";")])}
}`,
    `impl<S: Store> Store for Arc<S> {
    type Error = S::Error;

${indented([update(" {")])}
        S::update(self, run)
    }
}`,
    emptyState,
    `/// メモリ上の保存先。プロセスが終われば消える。期限の切れた値も消さない\n#[derive(Debug)]\npub struct MemoryStore {\n    state: Mutex<${state}>,\n}`,
    `impl MemoryStore {
    pub const fn new(initial: ${state}) -> Self {
        Self { state: Mutex::new(initial) }
    }

    pub fn current(&self) -> ${state} {
        self.lock().clone()
    }

    // 状態は、次の状態が決まった後に、まとめて置き換える。途中で panic しても、前の状態がそのまま残る
    fn lock(&self) -> MutexGuard<'_, ${state}> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
}`,
    `impl Store for MemoryStore {
    type Error = Infallible;

${indented([update(" {")])}
        let mut state = self.lock();
        let (next, value) = run(&state);
        if let Some(next) = next {
            *state = next;
        }
        Ok(value)
    }
}`,
    `/// 実行層が使う部品。\`new_id\` は、推測できない、重複しない識別子を作る
pub struct Plugins<E, C, I, S> {
    pub externs: E,
    pub clock: C,
    pub new_id: I,
    pub store: S,
}`,
    "/// `store` のほかが標準の部品である部品の組\npub type StandardPlugins<S> = Plugins<StandardExterns, fn() -> Int, fn() -> String, S>;",
    `/// \`store\` のほかを、標準の部品にする
pub fn standard_plugins<S: Store>(store: S) -> StandardPlugins<S> {
    Plugins { externs: StandardExterns, clock: system_clock, new_id: parts::random_id, store }
}`,
    `fn system_clock() -> Int {
    converted(Int::parse(parts::system_clock()))
}`,
    `/// 部品が返した値を、モデルの型にする。制約に反すれば、部品の誤りなので panic する
fn converted<T>(parsed: Result<T, ParseError>) -> T {
    match parsed {
        Ok(value) => value,
        Err(error) => panic!("部品の結果が、型の制約に反しています: {error}"),
    }
}`,
    `/// 実行した操作。\`params\` は、作った識別子を含む入力
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Executed<P, O> {
    pub params: P,
    pub outcome: O,
}`,
    ...l.operations.flatMap(paramsDecl),
    `/// 操作の結果のうち、保存する状態\ntrait Outcome {\n    fn next(&self) -> Option<&${state}>;\n}`,
    ...l.operations.map(outcomeImpl),
    `/// 状態の読み出し、時刻、識別子の作成、保存を、規則につなぐ
pub struct Provider<E, C, I, S> {
    rules: model::Rules<E>,
    clock: C,
    new_id: I,
    store: S,
}`,
    braced(
      "impl<E: model::Externs, C: Fn() -> Int, I: Fn() -> String, S: Store> Provider<E, C, I, S>",
      [
        `/// 設定値が条件に反すれば失敗する
pub fn new(plugins: Plugins<E, C, I, S>, config: model::Config) -> Result<Self, ConfigError> {
    let Plugins { externs, clock, new_id, store } = plugins;
    Ok(Self { rules: model::Rules::new(externs, config)?, clock, new_id, store })
}`,
        `fn execute<P, O: Outcome>(
    &self,
    params: P,
    run: impl Fn(&${state}, &P) -> O,
) -> Result<Executed<P, O>, S::Error> {
    let outcome = self.store.update(|state| {${clocks.length === 0 ? "" : "\n        let now = (self.clock)();"}
        let outcome = run(${current}, &params);
        (outcome.next().cloned(), outcome)
    })?;
    Ok(Executed { params, outcome })
}`,
        ...l.operations.map(operation),
      ],
      "\n\n",
    ),
  ];

  const crateName = o.crate.replaceAll("-", "_");
  const storage = emitStorage(l, { crateName });
  if (!storage.ok) return Result.err([...errors, ...storage.error]);
  if (errors.length > 0) return Result.err(errors);

  const name = `${o.crate}-standard`;
  const nameOf = (entry: string): string => /name = "([^"]*)"/u.exec(entry)?.[1] ?? "";
  const locked = fs.readFileSync(dependenciesLock, "utf8").trim().split("\n\n");
  // Cargo.lock は、複数の版があるクレートだけに版を付ける。標準プラグインは、そのうち最も新しい版を使う
  const lockedName = (crate: string): string => {
    const versions = locked.filter((entry) => nameOf(entry) === crate).map((entry) => /version = "([^"]*)"/u.exec(entry)?.[1] ?? "");
    return versions.length > 1 ? `${crate} ${versions.at(-1)}` : crate;
  };
  const own = (crate: string, dependencies: readonly string[]): string =>
    `[[package]]\nname = "${crate}"\nversion = "0.1.0"${dependencies.length === 0 ? "" : `\ndependencies = [\n${dependencies.toSorted().map((d) => ` "${lockedName(d)}",\n`).join("")}]`}`;
  const packages = [
    ...locked,
    own(o.crate, []),
    own(name, ["base64", "getrandom", "http-body-util", "hyper", "hyper-util", "ring", "rusqlite", "rustls-pki-types", o.crate, "serde_json", "sha2", "tokio"]),
  ];
  const feature = (feature: string, module: string): readonly string[] => [`#[cfg(feature = "${feature}")]`, `pub mod ${module};`];
  const source = [
    `//! ${l.module.name}: DSL から生成した標準プラグインと実行層。手で編集しない。DSL を変更し、pnpm gen で再生成する。\n\n#![forbid(unsafe_code)]`,
    [
      "pub mod entries;", ...feature("http", "http"), ...feature("http", "jose"), "pub mod parts;",
      ...feature("rs256", "rs256"), ...feature("server", "server"), ...feature("sqlite", "sqlite"), "pub mod storage;",
    ].join("\n"),
    [
      importsOf(`${crateName}::runtime`, imported),
      `use ${crateName}::${rustName(l.module.name)} as model;`,
      "use std::convert::Infallible;",
      "use std::sync::{Arc, Mutex, MutexGuard, PoisonError};",
    ].join("\n"),
    ...items,
  ].join("\n\n");
  return Result.ok({
    files: new Map([
      [
        "standard/Cargo.toml",
        `[package]
name = "${name}"
version = "0.1.0"
edition = "2024"
rust-version = "1.89"
publish = false

[features]
# OpenID Provider のエンドポイント
http = []
# 手元の RSA の鍵による署名。C のコンパイラーが要る
rs256 = ["http", "dep:ring", "dep:rustls-pki-types"]
# エンドポイントを、hyper の HTTP/1.1 のサーバーにつなぐ
server = ["http", "dep:http-body-util", "dep:hyper", "dep:hyper-util", "dep:tokio"]
# SQLite を同梱してビルドするので、C のコンパイラーが要る
sqlite = ["dep:rusqlite"]

[dependencies]
base64 = { version = "0.23", default-features = false, features = ["alloc"] }
getrandom = "0.4"
http-body-util = { version = "0.1", optional = true }
hyper = { version = "1", default-features = false, features = ["http1", "server"], optional = true }
hyper-util = { version = "0.1", default-features = false, features = ["tokio"], optional = true }
ring = { version = "0.17", default-features = false, features = ["alloc"], optional = true }
rusqlite = { version = "0.44", default-features = false, features = ["bundled", "cache"], optional = true }
rustls-pki-types = { version = "1", default-features = false, features = ["alloc"], optional = true }
${o.crate} = { path = ".." }
serde_json = "1"
sha2 = { version = "0.11", default-features = false }
tokio = { version = "1", default-features = false, features = ["net", "rt", "time"], optional = true }
`,
      ],
      ["standard/src/lib.rs", `${source}\n`],
      ["standard/src/storage.rs", storage.value],
      ...[...fixedSources, ...plugins].map((url) => [`standard/src/${path.basename(url.pathname)}`, fs.readFileSync(url, "utf8").replaceAll("saniwa_core::", `${crateName}::`)] as const),
    ]),
    lock: `# This file is automatically @generated by Cargo.\n# It is not intended for manual editing.\nversion = 4\n\n${packages.toSorted((a, b) => (nameOf(a) < nameOf(b) ? -1 : 1)).join("\n\n")}\n`,
  });
};
