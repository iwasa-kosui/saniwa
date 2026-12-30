import { Typer } from "../../cone/typer.ts";
import type { ExternDecl, Param, Ty } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import { Doc } from "../doc.ts";
import type { Lowered } from "../implementation/lower.ts";
import { capitalized, constantName, docComment, keywords, members } from "./names.ts";
import type { File } from "./names.ts";

// 標準の部品がある外部関数。キーは DSL の extern の runtime
const parts: Readonly<Record<string, string>> = {
  "std.ascii": "asciiBytes",
  "std.sha256": "sha256",
  "std.base64url": "base64url",
  "std.digest": "digest",
  "std.uri.parse": "parseUri",
};

type Input = {
  readonly lowered: Lowered;
  readonly typer: Typer;
  readonly externs: readonly ExternDecl[];
  readonly externReturns: (x: ExternDecl) => Ty;
  readonly provider: string;
  readonly fail: (target: string, reason: string) => string;
};

/** 生成する型の名前と、そのファイルの中身 */
export type Additions = readonly (readonly [name: string, build: (file: File) => Doc])[];

// 標準プラグインと実行層。操作の無いモデルには、外部関数の実装だけを作る
export const emitStandard = ({ lowered: l, typer, externs, externReturns, provider, fail }: Input): Additions => {
  const declOf = (t: Ty) => (t.kind === "named" ? typer.decls.get(t.name) : undefined);
  const declNamed = (name: string) => l.module.types.find((t) => t.name === name);
  const call = (fn: Doc, args: readonly Doc[]): Doc => [fn, Doc.list("(", args, ")")];

  // 引数の名前が、予約語か、生成するメソッドの中で使う名前と重ならないようにする
  const local = (name: string): string => (keywords.has(name) || ["failure", "found", "plugins", "provider"].includes(name) ? `${name}_2` : name);

  // モデルの値から、部品に渡す素の値を取り出す
  const raw = (p: Param, target: string): string => {
    const d = declOf(p.ty);
    const name = local(p.name);
    if (p.ty.kind === "bool" || p.ty.kind === "int") return name;
    switch (d?.kind) {
      case "string":
        return d.secret === true ? `${name}.reveal()` : `${name}.value()`;
      case "id":
      case "uri":
      case "bytes":
        return `${name}.value()`;
      case "duration":
        return `${name}.seconds()`;
      default:
        return fail(target, `引数 ${p.name} を、標準の部品に渡せる値に変換できません`);
    }
  };

  // 部品が返す素の値を、制約を確かめながらモデルの型にする
  const converted = (t: Ty, value: string, target: string, file: File): Doc => {
    if (t.kind === "bool" || t.kind === "int") return value;
    if (t.kind === "option" && ["id", "string", "uri", "bytes", "duration"].includes(declOf(t.inner)?.kind ?? "")) return `${value}.map(${file.type(t.inner)}::of)`;
    const d = declOf(t);
    switch (d?.kind) {
      case "id":
      case "string":
      case "uri":
      case "bytes":
      case "duration":
        return `${file.own(d.name)}.of(${value})`;
      case "enum":
        return [`switch (${value}) `, Doc.block(d.members.map((name) => `case ${constantName(name)} -> ${file.own(d.name)}.${constantName(name)};`))];
      case "record":
        return call(`new ${file.own(d.name)}`, d.fields.map((f) => converted(f.ty, `${value}.${f.name}()`, target, file)));
      default:
        return fail(target, "標準の部品の結果を、宣言した型に変換できません");
    }
  };

  const externMethod = (x: ExternDecl, file: File): readonly Doc[] => {
    const target = `外部関数 ${x.name}`;
    const part = parts[x.runtime];
    if (part === undefined) return [fail(target, `標準の部品 ${x.runtime} がありません`)];
    const invoked = `${file.library("StandardFunctions")}.${part}(${x.params.map((p) => raw(p, target)).join(", ")})`;
    const result = file.library("Result");
    const body: Doc =
      x.failure === undefined
        ? ["return ", converted(x.returns, invoked, target, file), ";"]
        : [
            `return switch (${invoked}) `,
            Doc.block([
              [`case ${result}.Ok(var found) -> `, call(`${result}.ok`, [converted(x.returns, "found", target, file)]), ";"],
              [`case ${result}.Err(var failure) -> `, call(`${result}.err`, [converted(x.failure, "failure", target, file)]), ";"],
            ]),
            ";",
          ];
    return [
      "@Override",
      [`public ${file.type(externReturns(x))} ${x.name}`, Doc.list("(", x.params.map((p) => `${file.type(p.ty)} ${local(p.name)}`), ")"), " ", Doc.block([body])],
    ];
  };
  const externsFile = (file: File): Doc => [
    "/** 外部関数の標準の実装。JDK だけを使う */",
    Doc.hard,
    "public final class StandardExterns implements Externs ",
    members(externs.map((x) => externMethod(x, file))),
  ];

  if (l.operations.length === 0) return [["StandardExterns", externsFile]];

  const service = `${provider.replace(/Provider$/u, "")}Service`;
  const state = l.stateType;
  const stateDecl = typer.decls.get(state);
  const fields = stateDecl?.kind === "record" ? stateDecl.fields : [];
  for (const v of l.environmentVars) {
    if (fields.find((f) => f.name === v)?.ty.kind !== "int") fail(`状態変数 ${v}`, "標準の時計から与えられるのは、整数の状態変数だけです");
  }
  if (l.environmentVars.length > 1) fail("環境のアクション", "標準の時計から与えられる状態変数は1つだけです");

  const storeFile = (file: File): Doc => [
    "/** 状態の保存先 */",
    Doc.hard,
    "public interface Store ",
    members([
      [
        Doc.joined(
          [
            "/**",
            " * 状態を読み出して run に渡し、run が返した次の状態を保存する。",
            " *",
            " * <p>読み出しから保存までを、ほかの update と重ならないように行う。次の状態が無いか、run が例外を投げれば、保存しない。競合したときは、",
            " * run を新しい状態でやり直してよい。",
            " */",
          ],
          Doc.hard,
        ),
        `<T> T update(${file.library("Function")}<${state}, Update<T>> run);`,
      ],
      [
        "/** 運用者が用意する値 (利用者のアカウントなど) を加える */",
        [
          `default void seed(${file.library("UnaryOperator")}<${state}> change) `,
          Doc.block([`update(state -> new Update<>(${file.library("Option")}.some(change.apply(state)), true));`]),
        ],
      ],
      [
        "/** 保存する状態と、update の呼び出し元に返す値 */",
        [
          `record Update<T>(${file.library("Option")}<${state}> next, T value) `,
          Doc.block([["public Update ", Doc.block([`${file.library("Objects")}.requireNonNull(next, "next");`, `${file.library("Objects")}.requireNonNull(value, "value");`])]]),
        ],
      ],
    ]),
  ];

  const memoryStoreFile = (file: File): Doc => {
    const lock = file.library("ReentrantLock");
    const option = file.library("Option");
    const locked = (...body: readonly Doc[]): readonly Doc[] => ["lock.lock();", ["try ", Doc.block(body), " finally ", Doc.block(["lock.unlock();"])]];
    return [
      "/** メモリ上の保存先。プロセスが終われば消える。期限の切れた値も消さない */",
      Doc.hard,
      "public final class MemoryStore implements Store ",
      members([
        [`private final ${lock} lock = new ${lock}();`, `private ${state} state;`],
        [[`public MemoryStore(${state} initial) `, Doc.block([`this.state = ${file.library("Objects")}.requireNonNull(initial, "initial");`])]],
        [[`public ${state} current() `, Doc.block(locked("return state;"))]],
        [
          "@Override",
          [
            `public <T> T update(${file.library("Function")}<${state}, Update<T>> run) `,
            Doc.block([
              ["if (lock.isHeldByCurrentThread()) ", 'throw new IllegalStateException("update の中で update を呼び出しています");'],
              ...locked(
                "Update<T> update = run.apply(state);",
                ["if (update.next() instanceof ", `${option}.Some(var next)) state = next;`],
                "return update.value();",
              ),
            ]),
          ],
        ],
      ]),
    ];
  };

  const pluginsFile = (file: File): Doc => [
    Doc.joined(
      [
        "/**",
        " * 実行層が使うプラグイン。",
        " *",
        " * @param externs 外部関数",
        " * @param clock 時計。Unix 時刻の秒を状態に与える",
        " * @param newId 推測できない、重複しない識別子を作る",
        " * @param store 状態の保存先",
        " */",
      ],
      Doc.hard,
    ),
    Doc.hard,
    `public record Plugins(Externs externs, ${file.library("InstantSource")} clock, ${file.library("Supplier")}<String> newId, Store store) `,
    members([
      [["public Plugins ", Doc.block(["externs", "clock", "newId", "store"].map((name) => `${file.library("Objects")}.requireNonNull(${name}, "${name}");`))]],
      [
        "/** JDK だけを使う標準のプラグイン。保存先だけを渡す */",
        [
          "public static Plugins standard(Store store) ",
          Doc.block([`return new Plugins(new StandardExterns(), ${file.library("InstantSource")}.system(), ${file.library("StandardFunctions")}::randomId, store);`]),
        ],
      ],
    ]),
  ];

  const executedFile = (file: File): Doc => [
    "/** 実行した操作の入力と結果。入力は、作った識別子を含む */",
    Doc.hard,
    "public record Executed<P, O>(P input, O outcome) ",
    Doc.block([["public Executed ", Doc.block(["input", "outcome"].map((name) => `${file.library("Objects")}.requireNonNull(${name}, "${name}");`))]]),
  ];

  const serviceFile = (file: File): Doc => {
    const option = file.library("Option");
    const operation = (name: Ident): readonly Doc[] => {
      const prefix = capitalized(name);
      const input = declNamed(`${prefix}Input`);
      const params = input?.kind === "record" ? input.fields : [];
      const made = new Set<string>((l.generatedInputs.get(name) ?? []).map((p) => p.name));
      const summary = l.module.fns.find((f) => f.name === name)?.summary ?? "";
      const args = params.map((p) => (made.has(p.name) ? `${file.type(p.ty)}.of(plugins.newId().get())` : local(p.name)));
      return [
        docComment(summary),
        [
          `public Executed<${prefix}Input, ${prefix}Outcome> ${name}`,
          Doc.list("(", params.filter((p) => !made.has(p.name)).map((p) => `${file.type(p.ty)} ${local(p.name)}`), ")"),
          " ",
          Doc.block([["return ", call("execute", [call(`new ${prefix}Input`, args), `provider::${name}`, `${service}::saved`]), ";"]]),
        ],
      ];
    };

    const saved = (name: Ident): readonly Doc[] => {
      const outcome = `${capitalized(name)}Outcome`;
      const decl = declNamed(outcome);
      const branch = (variant: string): string => {
        if (variant === "Applied") return `case ${outcome}.${variant}(var next) -> ${option}.some(next);`;
        if (variant === "AppliedWithError") return `case ${outcome}.${variant}(var failed) -> ${option}.some(failed.state());`;
        return `case ${outcome}.${variant} ignored -> ${option}.none();`;
      };
      return [
        [
          `private static ${option}<${state}> saved(${outcome} outcome) `,
          Doc.block([["return switch (outcome) ", Doc.block(decl?.kind === "sum" ? decl.variants.map((v) => branch(v.name)) : []), ";"]]),
        ],
      ];
    };

    const given = fields.filter((f) => !["set", "map"].includes(f.ty.kind) && !l.environmentVars.includes(f.name));
    const initial = (name: Ident, t: Ty): string => {
      if (t.kind === "set") return `${file.library("ValueSet")}.of()`;
      if (t.kind === "map") return `${file.library("ValueMap")}.ofEntries()`;
      return l.environmentVars.includes(name) ? "0L" : name;
    };
    const current = l.environmentVars.length === 0 ? "stored" : `stored${l.environmentVars.map((v) => `.with${capitalized(v)}(plugins.clock().instant().getEpochSecond())`).join("")}`;
    const execute: Doc = [
      "private <P, O> Executed<P, O> execute",
      Doc.list("(", ["P input", `${file.library("BiFunction")}<${state}, P, O> transition`, `${file.library("Function")}<O, ${option}<${state}>> next`], ")"),
      " ",
      Doc.block([
        [
          "return plugins.store().update(stored -> ",
          Doc.block([`O outcome = transition.apply(${current}, input);`, "return new Store.Update<>(next.apply(outcome), new Executed<>(input, outcome));"]),
          ");",
        ],
      ]),
    ];
    return [
      "/** 状態の読み出し、時刻、識別子の作成、保存を、規則につなぐ。成功と、状態を変える失敗だけを保存する */",
      Doc.hard,
      `public final class ${service} `,
      members([
        ["private final Plugins plugins;", `private final ${provider} provider;`],
        [
          [
            `public ${service}(Plugins plugins, Config config) `,
            Doc.block([`this.plugins = ${file.library("Objects")}.requireNonNull(plugins, "plugins");`, `this.provider = new ${provider}(plugins.externs(), config);`]),
          ],
        ],
        [
          "/** 何も登録していない状態 */",
          [
            `public static ${state} emptyState`,
            Doc.list("(", given.map((f) => `${file.type(f.ty)} ${f.name}`), ")"),
            " ",
            Doc.block([["return ", call(`new ${state}`, fields.map((f) => initial(f.name, f.ty))), ";"]]),
          ],
        ],
        ...l.operations.map(operation),
        [execute],
        ...l.operations.map(saved),
      ]),
    ];
  };

  return [
    ["StandardExterns", externsFile],
    ["Store", storeFile],
    ["MemoryStore", memoryStoreFile],
    ["Plugins", pluginsFile],
    ["Executed", executedFile],
    [service, serviceFile],
  ];
};
