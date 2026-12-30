import type { Typer } from "../../cone/typer.ts";
import type { FieldDecl, Ty, TypeDecl } from "../../ir/ir.ts";
import type { TypeName } from "../../ir/name.ts";
import { Doc } from "../doc.ts";
import type { Lowered } from "../implementation/lower.ts";
import { unsavedVars } from "../implementation/unsaved.ts";
import { constantName, isPrimitive, members, quote } from "./names.ts";
import type { File } from "./names.ts";
import type { Additions } from "./standard.ts";

type Input = {
  readonly lowered: Lowered;
  readonly typer: Typer;
  readonly service: string;
  readonly fail: (target: string, reason: string) => string;
};

const codecs = "StateCodecs";
const tables = "StateTables";

// 状態を要素ごとに保存するための、値の変換、表の定義、保存先
export const emitStorage = ({ lowered: l, typer, service, fail }: Input): Additions => {
  const state = l.stateType;
  const stateDecl = typer.decls.get(state);
  const fields = stateDecl?.kind === "record" ? stateDecl.fields : [];
  const stored = fields.filter((f) => f.ty.kind === "set" || f.ty.kind === "map");
  for (const { target, reason } of unsavedVars(l)) fail(target, reason);
  if (stored.length === 0) return [];
  const given = fields.filter((f) => !stored.includes(f) && !l.environmentVars.includes(f.name));
  const call = (fn: Doc, args: readonly Doc[]): Doc => [fn, Doc.list("(", args, ")")];

  // 使う型を先に定義する順に並べる。静的フィールドは、書いた順に初期化される
  const order: TypeDecl[] = [];
  const visited = new Set<TypeName>();
  const visit = (t: Ty): void => {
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
        if (visited.has(t.name)) return;
        visited.add(t.name);
        const d = typer.decls.get(t.name);
        if (d === undefined) return void fail(`型 ${t.name}`, "宣言がありません");
        if (d.kind === "record") for (const f of d.fields) visit(f.ty);
        if (d.kind === "sum") for (const v of d.variants) if (v.payload !== undefined) visit(v.payload);
        order.push(d);
        return;
      }
      default:
        fail(`型 ${t.kind}`, "状態に保存する値に変換できません");
    }
  };
  for (const { ty } of stored) {
    if (ty.kind === "set") visit(ty.elem);
    if (ty.kind === "map") for (const t of [ty.key, ty.value]) visit(t);
  }
  const names = order.map((d) => constantName(d.name));
  for (const n of new Set(names.filter((x, i) => names.indexOf(x) !== i))) fail(`型の変換 ${n}`, "名前が重なっています");

  const codec = (t: Ty, file: File, owner = ""): string => {
    const lib = file.library("Codec");
    switch (t.kind) {
      case "int":
        return `${lib}.integer()`;
      case "bool":
        return `${lib}.bool()`;
      case "option":
        return `${lib}.option(${codec(t.inner, file, owner)})`;
      case "set":
        return `${lib}.set(${codec(t.elem, file, owner)})`;
      case "map":
        return `${lib}.map(${codec(t.key, file, owner)}, ${codec(t.value, file, owner)})`;
      case "named":
        return `${owner}${constantName(t.name)}`;
      default:
        return fail(`型 ${t.kind}`, "状態に保存する値に変換できません");
    }
  };

  const codecOf = (d: TypeDecl, file: File): Doc => {
    const [lib, json] = [file.library("Codec"), file.library("Json")];
    const unknown = (reason: string): Doc => `default -> throw new ${file.library("StoredValueException")}(${quote(reason)});`;
    const both = (encode: Doc, decode: Doc): Doc => call(`${lib}.of`, [["value -> ", encode], ["stored -> ", decode]]);
    switch (d.kind) {
      case "string":
        if (d.secret === true) return fail(`型 ${d.name}`, "秘密の値は、平文で保存できないため、状態に置けません");
        return `${lib}.text(${d.name}::of, ${d.name}::value)`;
      case "id":
      case "uri":
        return `${lib}.text(${d.name}::of, ${d.name}::value)`;
      case "duration":
        return `${lib}.seconds(${d.name}::of, ${d.name}::seconds)`;
      case "enum":
        return both(
          ["switch (value) ", Doc.block(d.members.map((x) => `case ${constantName(x)} -> ${json}.text(${quote(x)});`))],
          ["switch (stored.asText()) ", Doc.block([...d.members.map((x) => `case ${quote(x)} -> ${d.name}.${constantName(x)};`), unknown("列挙にない値です")])],
        );
      case "record":
        return both(
          call(`${json}.fields`, d.fields.map((f) => `${json}.field(${quote(f.name)}, ${codec(f.ty, file)}.encode(value.${f.name}()))`)),
          call(`new ${d.name}`, d.fields.map((f) => `${codec(f.ty, file)}.decode(stored.field(${quote(f.name)}))`)),
        );
      case "sum":
        return both(
          [
            "switch (value) ",
            Doc.block(
              d.variants.map((v) =>
                v.payload === undefined
                  ? `case ${d.name}.${v.name}() -> ${json}.items(${json}.text(${quote(v.name)}));`
                  : `case ${d.name}.${v.name}(var payload) -> ${json}.items(${json}.text(${quote(v.name)}), ${codec(v.payload, file)}.encode(payload));`),
            ),
          ],
          [
            "switch (stored.item(0).asText()) ",
            Doc.block([
              ...d.variants.map((v) => `case ${quote(v.name)} -> new ${d.name}.${v.name}(${v.payload === undefined ? "" : `${codec(v.payload, file)}.decode(stored.item(1))`});`),
              unknown("宣言していない構成子です"),
            ]),
          ],
        );
      default:
        return fail(`型 ${d.name}`, "状態に保存する値に変換できません");
    }
  };

  const constant = (modifiers: string, type: string, name: string, value: Doc): readonly Doc[] => [[`${modifiers} ${type} ${name} =`, Doc.indent([Doc.hard, value, ";"])]];

  const codecsFile = (file: File): Doc => [
    "/** 状態に現れる型の値と、保存する JSON の変換 */",
    Doc.hard,
    `final class ${codecs} `,
    members([...order.map((d) => constant("static final", `${file.library("Codec")}<${d.name}>`, constantName(d.name), codecOf(d, file))), [`private ${codecs}() {}`]]),
  ];

  const table = (f: FieldDecl, file: File): readonly Doc[] => {
    const at = `${codecs}.`;
    if (f.ty.kind === "set") {
      const type = file.library("SetTable");
      return constant("public static final", `${type}<${file.boxed(f.ty.elem)}>`, constantName(f.name), `new ${type}<>(${quote(f.name)}, ${codec(f.ty.elem, file, at)})`);
    }
    if (f.ty.kind !== "map") return [];
    const type = file.library("MapTable");
    return constant(
      "public static final",
      `${type}<${file.boxed(f.ty.key)}, ${file.boxed(f.ty.value)}>`,
      constantName(f.name),
      `new ${type}<>(${quote(f.name)}, ${codec(f.ty.key, file, at)}, ${codec(f.ty.value, file, at)})`,
    );
  };
  const tablesFile = (file: File): Doc => [
    "/** 状態変数ごとの表。集合は要素をキーとし、Map はキーごとに値を持つ */",
    Doc.hard,
    `public final class ${tables} `,
    members([...stored.map((f) => table(f, file)), [`private ${tables}() {}`]]),
  ];

  const storeFile = (file: File): Doc => {
    const objects = file.library("Objects");
    const rows = (f: FieldDecl): string => `${f.name}Rows`;
    const params = given.map((f) => `${file.type(f.ty)} ${f.name}`);
    const changed = (f: FieldDecl): string => (isPrimitive(f.ty) ? `next.${f.name}() != ${f.name}` : `!next.${f.name}().equals(${f.name})`);
    const empty = `${service}.emptyState(${given.map((f) => f.name).join(", ")})`;
    return [
      Doc.joined(
        [
          "/**",
          " * 必要な要素だけを読み、変わった要素だけを書く保存先。",
          " *",
          " * <p>操作の結果に含まれる状態は、読んだ要素だけを持つ。update が終わった後に、読んでいない要素を参照すれば例外を投げる。",
          ...given.map((f) => ` * ${f.name} は保存しない。起動するたびに同じ値を渡す。`),
          " */",
        ],
        Doc.hard,
      ),
      Doc.hard,
      "public final class EntryStore implements Store ",
      members([
        [`private final ${file.library("EntryDb")} db;`, ...params.map((p) => `private final ${p};`)],
        [
          [
            "public EntryStore",
            Doc.list("(", [`${file.library("EntryDb")} db`, ...params], ")"),
            " ",
            Doc.block([
              `this.db = ${objects}.requireNonNull(db, "db");`,
              ...given.map((f) => `this.${f.name} = ${isPrimitive(f.ty) ? f.name : `${objects}.requireNonNull(${f.name}, ${quote(f.name)})`};`),
            ]),
          ],
        ],
        [
          "@Override",
          [
            `public <T> T update(${file.library("Function")}<${state}, Update<T>> run) `,
            Doc.block([
              [
                "return db.transaction(tx -> ",
                Doc.block([
                  [
                    "try (",
                    Doc.indent([Doc.hard, Doc.joined(stored.map((f) => `var ${rows(f)} = ${tables}.${constantName(f.name)}.open(tx)`), [";", Doc.hard])]),
                    Doc.hard,
                    ") ",
                    Doc.block([
                      [`${state} current = ${empty}`, Doc.indent([Doc.hard, Doc.joined(stored.map((f) => `.with${f.name.charAt(0).toUpperCase()}${f.name.slice(1)}(${rows(f)}.current())`), Doc.hard)]), ";"],
                      "Update<T> update = run.apply(current);",
                      [`if (update.next() instanceof ${file.library("Option")}.Some(var next)) `, Doc.block([[call("save", ["next", ...stored.map(rows)]), ";"]])],
                      "return update.value();",
                    ]),
                  ],
                ]),
                ");",
              ],
            ]),
          ],
        ],
        [
          [
            "private void save",
            Doc.list("(", [`${state} next`, ...stored.map((f) => `${file.type(f.ty).replace(/^Value(Set|Map)/u, "$1Table.Opened")} ${rows(f)}`)], ")"),
            " ",
            Doc.block([
              ...given.map((f): Doc => [`if (${changed(f)}) `, `throw new IllegalStateException(${quote(`状態変数 ${f.name} は、この保存先に保存できません`)});`]),
              ...stored.map((f) => {
                file.library(f.ty.kind === "set" ? "SetTable" : "MapTable");
                return `${rows(f)}.save(next.${f.name}());`;
              }),
            ]),
          ],
        ],
      ]),
    ];
  };

  return [
    [codecs, codecsFile],
    [tables, tablesFile],
    ["EntryStore", storeFile],
  ];
};
