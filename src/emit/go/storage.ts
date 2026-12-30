import { Typer } from "../../cone/typer.ts";
import type { Ty, TypeDecl } from "../../ir/ir.ts";
import type { TypeName } from "../../ir/name.ts";
import { Result } from "../../result.ts";
import { Doc } from "../doc.ts";
import type { Lowered } from "../implementation/lower.ts";
import { unsavedVars } from "../implementation/unsaved.ts";
import { Layout } from "./layout.ts";
import { exported, goModule, goType, localIn, quote, unexported } from "./names.ts";

type StorageError = { readonly target: string; readonly reason: string };

/** 状態を要素ごとに保存するための、値の変換と表の定義のパッケージ */
export const emitStorage = (l: Lowered): Result<string, readonly StorageError[]> => {
  const packageName = l.module.name;
  const qualifier = `${packageName}.`;
  const errors: StorageError[] = [...unsavedVars(l)];
  const typer = Typer.of(l.module);
  const emitted = new Set<TypeName>();
  const codecs: Doc[] = [];
  const fail = (target: string, reason: string): string => {
    errors.push({ target, reason });
    return "nil";
  };
  const codecOf = (t: TypeName): string => `${unexported(t)}Codec`;

  // gofmt は、1行に書いた長い関数を複数の行に分ける。結果が型の名前の長さに依存しないように、いつも分けて書く
  const pointer = (owner: string, name: string, t: Ty): Doc =>
    Layout.block(`func(r *${owner}) *${goType(t, qualifier)} {`, [`return &r.${exported(name)}`]);

  const codec = (t: Ty): string => {
    switch (t.kind) {
      case "int":
        return "entries.Int";
      case "bool":
        return "entries.Bool";
      case "option":
        return `entries.Option(${codec(t.inner)})`;
      case "set":
        return `entries.Set(${codec(t.elem)})`;
      case "map":
        return `entries.Map(${codec(t.key)}, ${codec(t.value)})`;
      case "named":
        return named(t.name);
      default:
        return fail(`型 ${t.kind}`, "状態に保存する値に変換できません");
    }
  };

  const bodyOf = (d: TypeDecl): Doc => {
    const type = `${qualifier}${d.name}`;
    const parse = `${qualifier}Parse${d.name}`;
    switch (d.kind) {
      case "string":
        if (d.secret === true) return fail(`型 ${d.name}`, "秘密の値は、平文で保存できないため、状態に置けません");
        return `entries.Text(${parse}, ${type}.String)`;
      case "id":
      case "uri":
        return `entries.Text(${parse}, ${type}.String)`;
      case "duration":
        return `entries.Duration(${parse}, ${type}.Seconds)`;
      case "enum":
        return `entries.Text(${parse}, func(v ${type}) string { return string(v) })`;
      case "record":
        if (d.fields.length === 0) return `entries.Record[${type}]()`;
        return Layout.block(
          "entries.Record(",
          d.fields.map((f) => [`entries.Field(${quote(f.name)}, ${codec(f.ty)}, `, pointer(type, f.name, f.ty), "),"]),
          ")",
        );
      case "sum":
        return Layout.block(
          "entries.Sum(",
          d.variants.map((v): Doc => {
            const variant = `${type}${v.name}`;
            if (v.payload === undefined) return `entries.Bare[${type}](${quote(v.name)}, ${variant}{}),`;
            const payload = goType(v.payload, qualifier);
            return [
              Layout.block(`entries.Variant(${quote(v.name)}, ${codec(v.payload)}, func(v ${variant}) ${payload} {`, ["return v.Value"]),
              Layout.block(`, func(item ${payload}) ${type} {`, [`return ${variant}{Value: item}`]),
              "),",
            ];
          }),
          ")",
        );
      default:
        return fail(`型 ${d.name}`, "状態に保存する値に変換できません");
    }
  };

  const named = (t: TypeName): string => {
    if (emitted.has(t)) return codecOf(t);
    emitted.add(t);
    const d = typer.decls.get(t);
    if (d === undefined) return fail(`型 ${t}`, "宣言がありません");
    const body = bodyOf(d);
    codecs.push([`var ${codecOf(t)} = `, body]);
    return codecOf(t);
  };

  const state = `${qualifier}${l.stateType}`;
  const decl = typer.decls.get(l.stateType);
  if (decl?.kind !== "record") return Result.err([{ target: `型 ${l.stateType}`, reason: "状態の型がレコードではありません" }]);
  const { fields } = decl;
  const local = localIn([packageName, "db"]);
  const given = fields.filter((f) => f.ty.kind !== "set" && f.ty.kind !== "map" && !l.environmentVars.includes(f.name));
  const tables = fields.flatMap((f): readonly Doc[] => {
    const at = pointer(state, f.name, f.ty);
    if (f.ty.kind === "set") return [[`entries.SetTable(${quote(f.name)}, ${codec(f.ty.elem)}, `, at, "),"]];
    if (f.ty.kind === "map") return [[`entries.MapTable(${quote(f.name)}, ${codec(f.ty.key)}, ${codec(f.ty.value)}, `, at, "),"]];
    return [];
  });
  const lines = (...docs: readonly Doc[]): Doc => Doc.joined(docs, Doc.hard);

  const source = Layout.file(
    "storage",
    [`// Package storage は、DSL から生成した、${packageName} の状態を要素ごとに保存するための定義である。DSL を変更し、pnpm gen で再生成する。`],
    [
      ...codecs,
      lines(
        "// 状態変数ごとの表。集合は要素をキーとし、Map はキーごとに値を持つ",
        Layout.block(`var tables = []entries.Table[${state}]{`, tables),
      ),
      `var _ standard.Store = (*entries.Store[${state}])(nil)`,
      lines(
        "// NewStore は、必要な要素だけを読み込み、変わった要素だけを書く保存先を作る。",
        "// 操作の結果が持つ状態は、一部だけを読み込んだものである。読み込んでいない要素を参照すると panic する。",
        Layout.block(
          `func NewStore(${["db entries.EntryDB", ...given.map((f) => `${local(f.name)} ${goType(f.ty, qualifier)}`)].join(", ")}) *entries.Store[${state}] {`,
          [`return entries.NewStore(db, standard.EmptyState(${given.map((f) => local(f.name)).join(", ")}), tables...)`],
        ),
      ),
      lines(
        "// Seed は、運用者が用意する値 (利用者のアカウントなど) を加える。既にある要素は書き換える。change は純粋でなければならない。",
        Layout.block(`func Seed(ctx context.Context, store standard.Store, change func(state ${state}) ${state}) error {`, [
          Layout.block(`return store.Update(ctx, func(state ${state}) (${state}, bool) {`, ["return change(state), true"], "})"),
        ]),
      ),
    ],
    ["entries", packageName, "standard", "value"].map((name) => `${goModule}/${name}`),
  );
  return errors.length > 0 ? Result.err(errors) : Result.ok(source);
};
