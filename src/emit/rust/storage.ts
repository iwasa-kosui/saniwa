// 状態を要素ごとに保存するための、JSON との変換と、表ごとの読み書き。ほかの言語の実装と同じ文字列にする
import { Typer } from "../../cone/typer.ts";
import { Ty } from "../../ir/ir.ts";
import type { Param, Ty as TyType, TypeDecl } from "../../ir/ir.ts";
import type { TypeName } from "../../ir/name.ts";
import { walkExpr } from "../../ir/transform.ts";
import { Result } from "../../result.ts";
import type { Lowered } from "../implementation/lower.ts";
import type { RustError } from "./emit.ts";
import { Layout } from "./layout.ts";
import type { Block, Node } from "./layout.ts";
import { accessorOf, braced, importsOf, quote, rustName, signature, typeText } from "./source.ts";

const { text } = Layout;
const call = (callee: string, ...args: readonly Node[]): Node => ({ kind: "call", callee, args });
const blockOf = (value: Node): Block => ({ statements: [], value });

export const emitStorage = (l: Lowered, o: { readonly crateName: string }): Result<string, readonly RustError[]> => {
  const errors: RustError[] = [];
  const typer = Typer.of(l.module);
  const fail = (target: string, reason: string): void => {
    if (!errors.some((e) => e.target === target && e.reason === reason)) errors.push({ target, reason });
  };

  const helpers = new Set(["Codec", "EntryDb", "EntryError", "Malformed", "Session"]);
  const helper = (name: string): string => {
    helpers.add(name);
    return name;
  };

  // 状態から参照する型を、使う側より先に並べる
  const declared = new Map<TypeName, TypeDecl>();
  const visit = (t: TyType): void => {
    switch (t.kind) {
      case "int":
      case "bool":
        return;
      case "option":
        return visit(t.inner);
      case "set":
        return visit(t.elem);
      case "map":
        visit(t.key);
        return visit(t.value);
      case "named": {
        const d = typer.decls.get(t.name);
        if (d === undefined || declared.has(t.name)) return;
        declared.delete(t.name);
        if (d.kind === "string" && d.secret === true) fail(`型 ${d.name}`, "秘密の値は、平文で保存できないため、状態に置けません");
        if (d.kind === "bytes") fail(`型 ${d.name}`, "状態に保存する値に変換できません");
        if (d.kind === "record") for (const f of d.fields) visit(f.ty);
        if (d.kind === "sum") for (const v of d.variants) if (v.payload !== undefined) visit(v.payload);
        declared.set(t.name, d);
        return;
      }
      default:
        fail(`型 ${Ty.show(t)}`, "状態に保存する値に変換できません");
    }
  };

  const match = (scrutinee: string, arms: readonly (readonly [string, Node])[]): Node => ({
    kind: "match",
    scrutinee: text(scrutinee),
    arms: arms.map(([pattern, value]) => ({ pattern, body: blockOf(value) })),
  });
  const refused = (reason: string): Node => call("Err", call("Malformed::new", text(quote(reason))));

  const bodiesOf = (d: TypeDecl): { readonly write: Node; readonly end: string; readonly read: Node } | undefined => {
    switch (d.kind) {
      case "id":
      case "string":
      case "uri":
        return { write: call(helper("write_text"), text(`self.${accessorOf(d)}()`), text("out")), end: ";", read: call("Ok", text(`Self::parse(${helper("text_of")}(stored)?)?`)) };
      case "duration":
        return { write: text("self.seconds().write(out)"), end: ";", read: call("Ok", text(`Self::parse(${helper("integer_of")}(stored)?)?`)) };
      case "enum":
        return {
          write: call(helper("write_text"), match("self", d.members.map((x) => [`Self::${x}`, text(quote(x))])), text("out")),
          end: ";",
          read: match(`${helper("text_of")}(stored)?`, [...d.members.map((x) => [quote(x), call("Ok", text(`Self::${x}`))] as const), ["_", refused("列挙にない値です")]]),
        };
      case "record": {
        const written = d.fields.map((f) => ({ name: "field", args: [text(quote(f.name)), text(`&self.${rustName(f.name)}`)] }));
        return {
          write: { kind: "chain", root: call(`${helper("Record")}::new`, text("out")), links: [...written, { name: "end", args: [] }] },
          end: ";",
          read: call("Ok", { kind: "struct", name: "Self", fields: d.fields.map((f) => ({ name: rustName(f.name), value: text(`fields.get(${quote(f.name)})?`) })) }),
        };
      }
      case "sum":
        return {
          write: match("self", d.variants.map((v) => [
            `Self::${v.name}${v.payload === undefined ? "" : "(value)"}`,
            call(helper("write_variant"), text(quote(v.name)), text(v.payload === undefined ? "None" : "Some(value)"), text("out")),
          ])),
          end: "",
          read: match(`${helper("variant_of")}(stored)?`, [
            ...d.variants.map((v) => [
              `(${quote(v.name)}, ${v.payload === undefined ? "None" : "Some(value)"})`,
              call("Ok", v.payload === undefined ? text(`Self::${v.name}`) : call(`Self::${v.name}`, text("Codec::read(value)?"))),
            ] as const),
            ["_", refused("宣言していない構成子です")],
          ]),
        };
      default:
        return undefined;
    }
  };

  const body = (n: Node, level: number): string => Layout.write(n, level, level, 0).replaceAll(`\n${" ".repeat(level - 4)}`, "\n");
  const codec = (d: TypeDecl): string => {
    const bodies = bodiesOf(d);
    if (bodies === undefined) return "";
    const fields = d.kind === "record" ? `    let fields = ${helper("Fields")}::of(stored, ${d.fields.length})?;\n` : "";
    return braced(
      `impl Codec for model::${d.name}`,
      [
        `fn write(&self, out: &mut String) {\n    ${body(bodies.write, 8)}${bodies.end}\n}`,
        `fn read(stored: &Value) -> Result<Self, Malformed> {\n${fields}    ${body(bodies.read, 8)}\n}`,
      ],
      "\n\n",
    );
  };

  const decl = typer.decls.get(l.stateType);
  const fields = decl?.kind === "record" ? decl.fields : [];
  const isTable = (f: Param): boolean => f.ty.kind === "set" || f.ty.kind === "map";
  const tables = fields.filter(isTable);
  const given = fields.filter((f) => !isTable(f) && !l.environmentVars.includes(f.name));
  for (const f of tables) visit(f.ty);

  // 表に置かない状態変数は、保存先を作るときに渡す値のままなので、操作が変えると失われる
  for (const name of l.operations) {
    const fn = l.module.fns.find((f) => f.name === name);
    if (fn === undefined) continue;
    walkExpr(fn.body, (e) => {
      if (e.kind !== "with" || e.target.kind !== "ref" || e.target.name !== fn.params[0]?.name) return;
      for (const u of e.updates) if (given.some((f) => f.name === u.name)) fail(`状態変数 ${u.name}`, `操作 ${name} が変えるので、集合か Map にしなければ保存できません`);
    });
  }
  if (errors.length > 0) return Result.err(errors);

  const state = `model::${l.stateType}`;
  const imported = new Set(["Map", "Set"].filter((name) => tables.some((f) => f.ty.kind === name.toLowerCase())));
  const typeOf = (t: TyType): string => typeText(t, { runtime: (name) => (imported.add(name), name), named: (name) => `model::${name}` });
  const givenFields = given.map((f) => `    ${rustName(f.name)}: ${typeOf(f.ty)},\n`).join("");
  const assembled: Node = {
    kind: "struct",
    name: state,
    fields: tables.map((f) => ({ name: rustName(f.name), value: text(`${f.ty.kind === "set" ? "Set" : "Map"}::partial(session.table(${quote(f.name)}))`) })),
    base: call("empty_state", ...given.map((f) => text(`self.${rustName(f.name)}.clone()`))),
  };
  const saved = tables.map((f) => {
    const name = rustName(f.name);
    return `            session.save(${quote(f.name)}, next.${name}.changes_from(&before.${name}))?;`;
  });
  const update = signature("update<T>", ["&self", `run: impl Fn(&${state}) -> (Option<${state}>, T)`], "Result<T, Self::Error>", " {", 0);

  const codecs = [...declared.values()].map(codec);

  return Result.ok(`${[
    `//! ${l.module.name}: DSL から生成した、状態を要素ごとに保存するための定義。手で編集しない。DSL を変更し、pnpm gen で再生成する。`,
    [
      importsOf("crate::entries", helpers),
      "use crate::{Store, empty_state};",
      importsOf(`${o.crateName}::runtime`, imported),
      `use ${o.crateName}::${rustName(l.module.name)} as model;`,
      "use serde_json::Value;",
    ].join("\n"),
    `/// 参照した要素だけを読み、変わった要素だけを書く保存先。
///
/// 操作の結果に残る状態は、その操作で読み書きした要素だけを持つ。操作の後に、ほかの要素や全体を参照すると panic する
#[derive(Clone, Debug)]
pub struct EntryStore<D> {
    db: D,
${givenFields}}`,
    braced("impl<D: EntryDb> EntryStore<D>", [
      `pub const fn new(${["db: D", ...given.map((f) => `${rustName(f.name)}: ${typeOf(f.ty)}`)].join(", ")}) -> Self {\n    Self { ${["db", ...given.map((f) => rustName(f.name))].join(", ")} }\n}`,
    ]),
    `impl<D: EntryDb> Store for EntryStore<D> {
    type Error = EntryError<D::Error>;

${update.replace(/^(?=.)/gmu, "    ")}
        let session = Session::new(self.db.begin().map_err(EntryError::Db)?);
        let before = ${Layout.write(assembled, 8, 21, 1)};
        let (next, value) = run(&before);
        if let Some(next) = next {
${saved.join("\n")}
        }
        session.commit()?;
        Ok(value)
    }
}`,
    `/// 運用者が用意する値 (利用者のアカウントなど) を加える。既にある要素は書き換える
pub fn seed<S: Store>(store: &S, change: impl Fn(&${state}) -> ${state}) -> Result<(), S::Error> {
    store.update(|state| (Some(change(state)), ()))
}`,
    ...codecs,
  ].join("\n\n")}\n`);
};
