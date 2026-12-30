import { Typer } from "../../cone/typer.ts";
import { Ty } from "../../ir/ir.ts";
import type { ExternDecl, Param } from "../../ir/ir.ts";
import type { Ident } from "../../ir/name.ts";
import { Result } from "../../result.ts";
import { Doc } from "../doc.ts";
import type { Lowered } from "../implementation/lower.ts";
import { Layout } from "./layout.ts";
import { comment, exported, goModule, goType, reserved } from "./names.ts";

type StandardError = { readonly target: string; readonly reason: string };

// std.go の部品が受け取る値と返す値の形。宣言した型と合わなければ、コンパイルできない Go を出す前に失敗させる
type Shape =
  | "text"
  | "bytes"
  | "bool"
  | { readonly optional: Shape }
  | { readonly fields: Readonly<Record<string, Shape>> }
  | { readonly names: readonly string[] };
type Part = { readonly func: string; readonly input: "text" | "bytes"; readonly output: Shape; readonly failure?: Shape };

const optionalText: Shape = { optional: "text" };
// 標準の部品がある外部関数。キーは DSL の extern の runtime
const parts: Readonly<Record<string, Part>> = {
  "std.ascii": { func: "ASCIIBytes", input: "text", output: "bytes" },
  "std.sha256": { func: "SHA256", input: "bytes", output: "bytes" },
  "std.base64url": { func: "Base64URL", input: "bytes", output: "text" },
  "std.uri.parse": {
    func: "ParseURI",
    input: "text",
    output: {
      fields: {
        scheme: "text", hasAuthority: "bool", userinfo: optionalText, host: "text", port: optionalText,
        path: "text", query: optionalText, fragment: optionalText,
      },
    },
    failure: { names: ["Unparseable", "PercentEncodedHost", "NotLowercase", "TrailingDotHost", "MissingHost"] },
  },
};

const defined = (...lines: readonly Doc[]): Doc => Doc.joined(lines, Doc.hard);

// 標準プラグインと実行層のパッケージ。外部関数も操作も無ければ undefined
export const emitStandard = (l: Lowered, externs: readonly ExternDecl[], packageName: string): Result<string | undefined, readonly StandardError[]> => {
  if (externs.length === 0 && l.operations.length === 0) return Result.ok(undefined);
  const errors: StandardError[] = [];
  const typer = Typer.of(l.module);
  const fail = (target: string, reason: string): string => {
    errors.push({ target, reason });
    return "nil";
  };
  const qualifier = `${packageName}.`;
  const qualified = (t: Ty): string => goType(t, qualifier);
  const local = (name: string): string => (reserved.has(name) || name === packageName || ["parts", "failure"].includes(name) ? `${name}2` : name);
  const declOf = (t: Ty) => (t.kind === "named" ? typer.decls.get(t.name) : undefined);

  // 部品に渡すために、制約を確かめた値から素の値を取り出す
  const raw = (t: Ty, input: Part["input"], value: string, target: string): string => {
    const d = declOf(t);
    if (d?.kind === "bytes" && input === "bytes") return `${value}.Bytes()`;
    if (input === "text" && (d?.kind === "id" || d?.kind === "uri" || d?.kind === "string")) {
      return d.kind === "string" && d.secret === true ? `${value}.Reveal()` : `${value}.String()`;
    }
    return fail(target, "宣言した型の引数を、標準の部品に渡せません");
  };

  // 部品が返す素の値を、制約を確かめながらモデルの型にする
  const convert = (t: Ty, shape: Shape, value: string, target: string): Doc => {
    const d = declOf(t);
    if (shape === "bool" && t.kind === "bool") return value;
    if (shape === "bytes" && d?.kind === "bytes") return `value.Must(${qualifier}Parse${d.name}(${value}))`;
    if (shape === "text" && (d?.kind === "id" || d?.kind === "string" || d?.kind === "uri")) return `value.Must(${qualifier}Parse${d.name}(${value}))`;
    if (typeof shape === "object") {
      if ("optional" in shape && t.kind === "option") {
        const lines: Doc = ["return ", convert(t.inner, shape.optional, "item", target)];
        return ["value.MapOption(", value, ", ", Layout.block(`func(item string) ${qualified(t.inner)} {`, [lines]), ")"];
      }
      if ("names" in shape && d?.kind === "enum" && shape.names.every((n) => d.members.some((x) => x === n))) {
        return `value.Must(${qualifier}Parse${d.name}(string(${value})))`;
      }
      if ("fields" in shape && d?.kind === "record" && d.fields.every((f) => f.name in shape.fields)) {
        return Layout.block(
          `${qualifier}${d.name}{`,
          d.fields.map((f) => [`${exported(f.name)}:${Layout.align}`, convert(f.ty, shape.fields[f.name] ?? "bool", `${value}.${exported(f.name)}`, target), ","]),
        );
      }
    }
    return fail(target, "標準の部品の結果を、宣言した型に変換できません");
  };

  const externMethod = (x: ExternDecl): Doc => {
    const target = `外部関数 ${x.name}`;
    const part = parts[x.runtime];
    if (part === undefined) return fail(target, `標準の部品 ${x.runtime} がありません`);
    const [param, ...others] = x.params;
    if (param === undefined || others.length > 0) return fail(target, "標準の部品は、引数を1つだけ受け取ります");
    if ((x.failure === undefined) !== (part.failure === undefined)) return fail(target, "失敗を返すかどうかが、標準の部品と違います");
    const called = `std.${part.func}(${raw(param.ty, part.input, local(param.name), target)})`;
    const head = (returns: string): string => `func (Externs) ${exported(x.name)}(${local(param.name)} ${qualified(param.ty)}) ${returns} {`;
    const doc = `// ${exported(x.name)}: ${comment(x.summary)}`;
    if (x.failure === undefined || part.failure === undefined) return defined(doc, Layout.block(head(qualified(x.returns)), [["return ", convert(x.returns, part.output, called, target)]]));
    const returns = [`parts, failure, ok := ${called}.Get()`, Layout.block("if !ok {", [[`return value.Err[${qualified(x.returns)}](`, convert(x.failure, part.failure, "failure", target), ")"]])];
    return defined(doc, Layout.block(head(qualified(Ty.result(x.returns, x.failure))), [...returns, [`return value.Ok[${qualified(x.failure)}](`, convert(x.returns, part.output, "parts", target), ")"]]));
  };

  const externSection = [
    defined("// Externs は、外部関数の標準の実装である。", "type Externs struct{}", "", `var _ ${qualifier}Externs = Externs{}`),
    ...externs.map(externMethod),
  ];

  const render = (sections: readonly Doc[]): Result<string, readonly StandardError[]> => {
    const source = Layout.file(
      "standard",
      [`// Package standard は、DSL から生成した ${l.module.name} の標準プラグインと実行層である。DSL を変更し、pnpm gen で再生成する。`],
      sections,
      [`${goModule}/${packageName}`, `${goModule}/std`, `${goModule}/value`],
    );
    return errors.length > 0 ? Result.err(errors) : Result.ok(source);
  };
  if (l.operations.length === 0) return render(externSection);

  const state = `${qualifier}${l.stateType}`;
  const stateDecl = typer.decls.get(l.stateType);
  const fields = stateDecl?.kind === "record" ? stateDecl.fields : [];
  for (const v of l.environmentVars) {
    if (fields.find((f) => f.name === v)?.ty.kind !== "int") fail(`状態変数 ${v}`, "標準の時計から与えられるのは、整数の状態変数だけです");
  }
  if (l.environmentVars.length > 1) fail("環境のアクション", "標準の時計から与えられる状態変数は1つだけです");
  const isEnvironment = (name: Ident): boolean => l.environmentVars.includes(name);
  const given = fields.filter((f) => !["set", "map"].includes(f.ty.kind) && !isEnvironment(f.name));
  const initial = (name: Ident, t: Ty): string => {
    if (t.kind === "set") return `value.SetOf[${qualified(t.elem)}]()`;
    if (t.kind === "map") return `value.MapOf[${qualified(t.key)}, ${qualified(t.value)}]()`;
    return isEnvironment(name) ? "value.IntOf(0)" : local(name);
  };

  const fieldLine = (p: Param): string => `${exported(p.name)}${Layout.align}${qualified(p.ty)}`;
  const saved: string[] = [];
  const savedWithError: string[] = [];
  const unsaved: string[] = [];

  const operation = (name: Ident): readonly Doc[] => {
    const fn = l.module.fns.find((f) => f.name === name);
    const method = exported(name);
    const made = l.generatedInputs.get(name) ?? [];
    const outcome = typer.decls.get(fn?.returns.kind === "named" ? fn.returns.name : l.stateType);
    if (fn === undefined || outcome?.kind !== "sum") throw new Error(`操作 ${name} の結果の型がありません`);
    for (const v of outcome.variants) (v.name === "Applied" ? saved : v.name === "AppliedWithError" ? savedWithError : unsaved).push(`${qualifier}${outcome.name}${v.name}`);

    const [, input] = fn.params;
    const inputDecl = input === undefined ? undefined : declOf(input.ty);
    const inputFields = inputDecl?.kind === "record" ? inputDecl.fields : [];
    const params = input === undefined ? "struct{}" : qualified(input.ty);
    const own = inputFields.filter((f) => !made.some((g) => g.name === f.name));
    const accepted = made.length === 0 ? params : `${method}Input`;
    const executed = `Executed[${params}, ${qualifier}${outcome.name}]`;
    const run = Layout.block(`return execute(ctx, p, params, func(state ${state}) ${qualifier}${outcome.name} {`, [`return p.core.${method}(state${input === undefined ? "" : ", params"})`], "})");
    const built =
      input === undefined
        ? ["params := struct{}{}"]
        : made.length === 0
          ? []
          : [
              Layout.block(`params := ${params}{`, [
                ...own.map((f) => `${exported(f.name)}:${Layout.align}input.${exported(f.name)},`),
                ...made.map((f) => `${exported(f.name)}:${Layout.align}value.Must(${qualifier}Parse${goType(f.ty)}(p.plugins.NewID())),`),
              ]),
            ];
    const argument = input === undefined ? "" : `, ${made.length === 0 ? "params" : "input"} ${accepted}`;
    return [
      ...(made.length === 0
        ? []
        : [
            defined(
              `// ${accepted} は、${method} の入力のうち、呼び出し側が渡すものである。${made.map((f) => exported(f.name)).join(" と ")} は実行層が作る。`,
              own.length === 0 ? `type ${accepted} struct{}` : Layout.block(`type ${accepted} struct {`, own.map(fieldLine)),
            ),
          ]),
      defined(`// ${method}: ${comment(fn.summary)}`, Layout.block(`func (p *Provider) ${method}(ctx context.Context${argument}) (${executed}, error) {`, [...built, run])),
    ];
  };
  const operations = l.operations.flatMap(operation);

  const outcomes = (names: readonly string[]): Doc => [Doc.group(["case ", Doc.indent(Doc.joined(names, [",", Doc.line])), ":"])];
  const nextOf = defined(
    "// nextOf は、保存する状態を返す。拒否した操作は、何も保存しない。",
    Layout.block(`func nextOf(outcome any) (next ${state}, save bool) {`, [
      [
        "switch outcome := outcome.(type) {",
        [...saved.map((x) => [x, "outcome.Value"]), ...savedWithError.map((x) => [x, "outcome.Value.State"])].map(([x = "", next = ""]) => [
          Doc.hard, `case ${x}:`, Doc.indent([Doc.hard, `return ${next}, true`]),
        ]),
        ...(unsaved.length === 0 ? [] : [Doc.hard, outcomes(unsaved), Doc.indent([Doc.hard, `return ${state}{}, false`])]),
        Doc.hard,
        "default:",
        Doc.indent([Doc.hard, "panic(value.Unexpected(outcome))"]),
        Doc.hard,
        "}",
      ],
    ]),
  );

  return render([
    ...externSection,
    defined(
      "// Store は、状態の保存先である。",
      Layout.block("type Store interface {", [
        "// Update は、読み出しから保存までを、ほかの Update と重ならないように行う。run が false を返せば、何も保存しない。",
        "// run は何度呼び出してもよい。最後の呼び出しの結果だけを保存する。保存できなければエラーを返す。",
        `Update(ctx context.Context, run func(state ${state}) (next ${state}, save bool)) error`,
      ]),
    ),
    defined(
      "// EmptyState は、何も登録していない状態を返す。",
      Layout.block(`func EmptyState(${given.map((f) => `${local(f.name)} ${qualified(f.ty)}`).join(", ")}) ${state} {`, [
        Layout.block(`return ${state}{`, fields.map((f) => `${exported(f.name)}:${Layout.align}${initial(f.name, f.ty)},`)),
      ]),
    ),
    defined(
      "// MemoryStore は、メモリ上の保存先である。プロセスが終われば消える。期限の切れた値も消さない。",
      Layout.block("type MemoryStore struct {", [`mutex${Layout.align}sync.Mutex`, `state${Layout.align}${state}`]),
    ),
    defined(
      "// NewMemoryStore は、最初の状態を持つ保存先を作る。状態に書き忘れがあれば panic する。",
      Layout.block(`func NewMemoryStore(initial ${state}) *MemoryStore {`, ["value.MustBeSet(initial)", "return &MemoryStore{state: initial}"]),
    ),
    defined("// Current は、保存している状態を返す。", Layout.block(`func (s *MemoryStore) Current() ${state} {`, ["s.mutex.Lock()", "defer s.mutex.Unlock()", "return s.state"])),
    defined(
      "// Update は、読み出しから保存までの間、ほかの呼び出しを待たせる。",
      Layout.block(`func (s *MemoryStore) Update(ctx context.Context, run func(${state}) (${state}, bool)) error {`, [
        "s.mutex.Lock()",
        "defer s.mutex.Unlock()",
        Layout.block("if err := ctx.Err(); err != nil {", ["return err"]),
        Layout.block("if next, save := run(s.state); save {", ["s.state = next"]),
        "return nil",
      ]),
    ),
    defined(
      "// Plugins は、実行層が使うプラグインである。",
      Layout.block("type Plugins struct {", [
        `Externs${Layout.align}${qualifier}Externs`,
        "// Clock は、Unix 時刻の秒を返す。",
        `Clock${Layout.align}func() value.Int`,
        "// NewID は、推測できない、重複しない識別子を作る。",
        `NewID${Layout.align}func() string`,
        `Store${Layout.align}Store`,
      ]),
    ),
    defined(
      "// NewPlugins は、保存先のほかを標準の部品でそろえる。",
      Layout.block("func NewPlugins(store Store) Plugins {", ["return Plugins{Externs: Externs{}, Clock: std.SystemClock, NewID: std.RandomID, Store: store}"]),
    ),
    defined(
      "// Executed は、実行した操作である。Params は、作った識別子を含む入力である。",
      Layout.block("type Executed[P, O any] struct {", [`Params${Layout.align}P`, `Outcome${Layout.align}O`]),
    ),
    defined(
      "// Provider は、状態の読み出し、時刻、識別子の作成、保存を、規則につなぐ。New で作る。",
      Layout.block("type Provider struct {", [`core${Layout.align}*${qualifier}Provider`, `plugins${Layout.align}Plugins`]),
    ),
    defined(
      "// New は、設定値が条件に反すればエラーを返す。プラグインか設定に書き忘れがあれば panic する。",
      Layout.block(`func New(plugins Plugins, config ${qualifier}Config) (*Provider, error) {`, [
        Layout.block("if plugins.Clock == nil || plugins.NewID == nil || plugins.Store == nil {", ['panic("プラグインが足りません")']),
        `core, err := ${qualifier}New(plugins.Externs, config)`,
        Layout.block("if err != nil {", ["return nil, err"]),
        "return &Provider{core: core, plugins: plugins}, nil",
      ]),
    ),
    nextOf,
    defined(
      Layout.block(`func execute[P, O any](ctx context.Context, p *Provider, params P, run func(${state}) O) (Executed[P, O], error) {`, [
        "var outcome O",
        "executed := false",
        Layout.block(`err := p.plugins.Store.Update(ctx, func(state ${state}) (${state}, bool) {`, [
          ...l.environmentVars.map((v) => `state.${exported(v)} = p.plugins.Clock()`),
          "outcome, executed = run(state), true",
          "return nextOf(outcome)",
        ], "})"),
        Layout.block("if err == nil && !executed {", ['err = errors.New("保存先が操作を実行しませんでした")']),
        Layout.block("if err != nil {", ["return Executed[P, O]{}, err"]),
        "return Executed[P, O]{Params: params, Outcome: outcome}, nil",
      ]),
    ),
    ...operations,
  ]);
};
