import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { exported, goModule } from "../../src/emit/go/names.ts";
import type { Module, Param, Ty, TypeDecl } from "../../src/ir/ir.ts";

// 4コアの計算機を他の検査と分け合うので、同時に動かすコンパイラを減らす。依存は無いので、ネットワークには出ない
const env = { ...process.env, GOFLAGS: "-p=2", GOTOOLCHAIN: "local", GOPROXY: "off", GOWORK: "off", GOMAXPROCS: "2" };

export const runTool = (command: string, args: readonly string[], cwd: string, input = "", variables: Readonly<Record<string, string>> = {}): string => {
  const r = spawnSync(command, [...args], { cwd, env: { ...env, ...variables }, input, encoding: "utf8", maxBuffer: 1024 * 1024 * 1024 });
  if (r.error !== undefined) throw new Error(`${command} を実行できません。Go の検査には Go のツールチェーンが要ります: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${command} ${args.join(" ")} が失敗しました (終了状態 ${r.status}):\n${r.stdout.slice(0, 4000)}\n${r.stderr.slice(0, 4000)}`);
  return `${r.stdout}${r.stderr}`;
};

const codec = (direction: "decode" | "encode", t: Ty): string => {
  switch (t.kind) {
    case "bool":
    case "int":
      return `${direction}${exported(t.kind)}`;
    case "named":
      return `${direction}${t.name}`;
    case "set":
    case "list":
      return `${direction}${exported(t.kind)}(${codec(direction, t.elem)})`;
    case "map":
      return `${direction}Map(${codec(direction, t.key)}, ${codec(direction, t.value)})`;
    case "option":
      return `${direction}Option(${codec(direction, t.inner)})`;
    case "result":
      return `${direction}Result(${codec(direction, t.ok)}, ${codec(direction, t.err)})`;
  }
};

const typeCodec = (d: TypeDecl): string => {
  const T = `session.${d.name}`;
  const scalar = (input: string, output: string): string => `
func decode${d.name}(v any) ${T} { return value.Must(session.Parse${d.name}(${input})) }
func encode${d.name}(x ${T}) any { return ${output} }
`;
  const cases = (names: readonly string[], line: (name: string) => string): string => names.map(line).join("\n");
  switch (d.kind) {
    case "string":
      return scalar("v.(string)", d.secret === true ? "x.Reveal()" : "x.String()");
    case "id":
    case "uri":
      return scalar("v.(string)", "x.String()");
    case "bytes":
      return scalar("decodeHex(v)", "encodeHex(x.Bytes())");
    case "duration":
      return scalar("decodeInt(v).Int64()", "encodeInt(x.Seconds())");
    case "enum":
      return `
func decode${d.name}(v any) ${T} {
	switch tag := tagOf(v); tag {
${cases(d.members, (x) => `	case "${x}":\n		return ${T}${x}`)}
	default:
		panic("${d.name} に無い構成子です: " + tag)
	}
}
func encode${d.name}(x ${T}) any {
	switch x {
${cases(d.members, (x) => `	case ${T}${x}:\n		return tagged("${x}")`)}
	default:
		panic("${d.name} に無い構成子です")
	}
}
`;
    case "sum":
      return `
func decode${d.name}(v any) ${T} {
	switch tag := tagOf(v); tag {
${cases(d.variants.map((x) => x.name), (name) => {
  const { payload } = d.variants.find((x) => x.name === name) ?? {};
  return `	case "${name}":\n		return ${T}${name}{${payload === undefined ? "" : `Value: ${codec("decode", payload)}(payloadOf(v))`}}`;
})}
	default:
		panic("${d.name} に無い構成子です: " + tag)
	}
}
func encode${d.name}(x ${T}) any {
	switch ${d.variants.some((x) => x.payload !== undefined) ? "x := " : ""}x.(type) {
${cases(d.variants.map((x) => x.name), (name) => {
  const { payload } = d.variants.find((x) => x.name === name) ?? {};
  return `	case ${T}${name}:\n		return tagged("${name}"${payload === undefined ? "" : `, ${codec("encode", payload)}(x.Value)`})`;
})}
	default:
		panic("${d.name} に無い構成子です")
	}
}
`;
    case "record":
      return `
func decode${d.name}(v any) ${T} {
	fields := fieldsOf(v, ${d.fields.length})
	return ${T}{
${d.fields.map((f) => `		${exported(f.name)}: ${codec("decode", f.ty)}(fieldOf(fields, "${f.name}")),`).join("\n")}
	}
}
func encode${d.name}(x ${T}) any {
	return map[string]any{"record": map[string]any{
${d.fields.map((f) => `		"${f.name}": ${codec("encode", f.ty)}(x.${exported(f.name)}),`).join("\n")}
	}}
}
`;
  }
};

const rowsDB = `// 1つずつ実行する、メモリ上の保存先。キーは表の名前とキー
type rowsDB map[[2]string]string

func (d rowsDB) Transaction(_ context.Context, run func(entries.EntryTx) error) error { return run(d) }
func (d rowsDB) Read(_ context.Context, table, key string) (string, bool, error) {
	text, found := d[[2]string{table, key}]
	return text, found, nil
}
func (d rowsDB) ReadAll(_ context.Context, table string) (rows []entries.Row, err error) {
	for at, text := range d {
		if at[0] == table {
			rows = append(rows, entries.Row{Key: at[1], Value: text})
		}
	}
	return rows, nil
}
func (d rowsDB) Write(_ context.Context, table, key, text string) error {
	d[[2]string{table, key}] = text
	return nil
}
func (d rowsDB) Remove(_ context.Context, table, key string) error {
	delete(d, [2]string{table, key})
	return nil
}
`;

export type HarnessPlan = { readonly model: Module; readonly functions: readonly string[]; readonly configurable: readonly string[]; readonly stateType?: string };

// 宣言した型の制約を確かめる要求の名前と、定数の値を取り出す要求の名前
export const parseRequest = (type: string): string => `parse ${type}`;
export const constRequest = (name: string): string => `const ${name}`;
// 状態を保存して、表の名前、キー、値を順に並べた列を返す要求と、その逆の要求
export const storeRequest = "store";
export const loadRequest = "load";
export const externRequest = (name: string): string => `extern ${name}`;

const isScalar = (d: TypeDecl): boolean => ["id", "string", "uri", "bytes", "duration"].includes(d.kind);

// 標準入力の要求に1行ずつ答えるプログラム。外部関数には、生成した標準の実装を使う
export const harnessSource = ({ model, functions, configurable, stateType }: HarnessPlan, declared: string): string => {
  const types = model.types.filter((d) => declared.includes(`\ntype ${d.name} `));
  const fixed = model.consts.filter((c) => c.role === "fixed" && (configurable.includes(c.name) || declared.includes(`\nvar ${c.name} `)));
  const call = (request: string, target: string, params: readonly Param[], returns: Ty): string => `	"${request}": func(args []any) func() any {
${params.map((p, i) => `		a${i} := ${codec("decode", p.ty)}(args[${i}])`).join("\n")}
		return func() any { return ${codec("encode", returns)}(${target}(${params.map((_, i) => `a${i}`).join(", ")})) }
	},`;
  const calls = functions.map((name) => {
    const fn = model.fns.find((f) => f.name === name);
    if (fn === undefined) throw new Error(`関数 ${name} がありません`);
    return call(name, `provider.${exported(name)}`, fn.params, fn.returns);
  });
  const externCalls = model.externs.map((x) =>
    call(externRequest(x.name), `externs.${exported(x.name)}`, x.params, x.failure === undefined ? x.returns : { kind: "result", ok: x.returns, err: x.failure }));
  const standard = model.externs.length > 0;
  const parses = types.filter(isScalar).map((d) => {
    const input = d.kind === "bytes" ? "decodeHex(args[0])" : d.kind === "duration" ? "decodeInt64(args[0])" : "args[0].(string)";
    return `	"${parseRequest(d.name)}": func(args []any) func() any {
		_, err := session.Parse${d.name}(${input})
		return func() any { return err == nil }
	},`;
  });
  const constants = fixed.map((c) =>
    `	"${constRequest(c.name)}": func([]any) func() any {
		return func() any { return ${codec("encode", c.ty)}(${configurable.includes(c.name) ? `session.ModelConfig().${exported(c.name)}` : `session.${exported(c.name)}()`}) }
	},`);
  const stored = stateType === undefined ? [] : [`	"${storeRequest}": func(args []any) func() any {
		state := decode${stateType}(args[0])
		return func() any {
			db := rowsDB{}
			value.Must(true, storage.Seed(context.Background(), storage.NewStore(db, state.Settings), func(session.${stateType}) session.${stateType} { return state }))
			items := []any{}
			for at, text := range db {
				items = append(items, at[0], at[1], text)
			}
			return map[string]any{"list": items}
		}
	},
	"${loadRequest}": func(args []any) func() any {
		db := rowsDB{}
		items := itemsOf(args[0], "list")
		for i := 0; i < len(items); i += 3 {
			db[[2]string{items[i].(string), items[i+1].(string)}] = items[i+2].(string)
		}
		settings := decodeOpSettings(args[1])
		return func() (loaded any) {
			value.Must(true, storage.NewStore(db, settings).Update(context.Background(), func(state session.${stateType}) (session.${stateType}, bool) {
				loaded = encode${stateType}(state)
				return state, false
			}))
			return loaded
		}
	},`];
  return `package main

import (
	"bufio"${stateType === undefined ? "" : '\n	"context"'}
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"

${stateType === undefined ? "" : `	"${goModule}/entries"\n	"${goModule}/storage"\n`}	"${goModule}/session"${standard ? `\n	"${goModule}/standard"` : ""}
	"${goModule}/value"
)

func decodeBool(v any) bool { return v.(bool) }
func encodeBool(x bool) any { return x }
func decodeInt64(v any) int64 { return value.Must(v.(json.Number).Int64()) }
func decodeInt(v any) value.Int { return value.IntOf(decodeInt64(v)) }
func encodeInt(x value.Int) any { return x.Int64() }
func decodeHex(v any) []byte { return value.Must(hex.DecodeString(v.(map[string]any)["bytes"].(string))) }
func encodeHex(x []byte) any { return map[string]any{"bytes": hex.EncodeToString(x)} }

func itemsOf(v any, kind string) []any {
	items, ok := v.(map[string]any)[kind].([]any)
	if !ok {
		panic(kind + " ではありません")
	}
	return items
}
func tagOf(v any) string { return v.(map[string]any)["tag"].(string) }
func payloadOf(v any) any {
	payload, ok := v.(map[string]any)["value"]
	if !ok {
		panic("構成子の値がありません")
	}
	return payload
}
func tagged(tag string, payload ...any) any {
	if len(payload) == 0 {
		return map[string]any{"tag": tag}
	}
	return map[string]any{"tag": tag, "value": payload[0]}
}
func fieldsOf(v any, count int) map[string]any {
	fields := v.(map[string]any)["record"].(map[string]any)
	if len(fields) != count {
		panic("フィールドの数が宣言と違います")
	}
	return fields
}
func fieldOf(fields map[string]any, name string) any {
	field, ok := fields[name]
	if !ok {
		panic("フィールドがありません: " + name)
	}
	return field
}

func decodeSet[T any](decode func(any) T) func(any) value.Set[T] {
	return func(v any) value.Set[T] {
		items := []T{}
		for _, item := range itemsOf(v, "set") {
			items = append(items, decode(item))
		}
		return value.SetOf(items...)
	}
}
func encodeSet[T any](encode func(T) any) func(value.Set[T]) any {
	return func(x value.Set[T]) any {
		items := []any{}
		for item := range x.All() {
			items = append(items, encode(item))
		}
		return map[string]any{"set": items}
	}
}
func decodeList[T any](decode func(any) T) func(any) value.List[T] {
	return func(v any) value.List[T] {
		items := []T{}
		for _, item := range itemsOf(v, "list") {
			items = append(items, decode(item))
		}
		return value.ListOf(items...)
	}
}
func encodeList[T any](encode func(T) any) func(value.List[T]) any {
	return func(x value.List[T]) any {
		items := []any{}
		for item := range x.All() {
			items = append(items, encode(item))
		}
		return map[string]any{"list": items}
	}
}
func decodeMap[K, V any](key func(any) K, item func(any) V) func(any) value.Map[K, V] {
	return func(v any) value.Map[K, V] {
		entries := []value.Entry[K, V]{}
		for _, entry := range itemsOf(v, "map") {
			pair := entry.([]any)
			entries = append(entries, value.EntryOf(key(pair[0]), item(pair[1])))
		}
		return value.MapOf(entries...)
	}
}
func encodeMap[K, V any](key func(K) any, item func(V) any) func(value.Map[K, V]) any {
	return func(x value.Map[K, V]) any {
		entries := []any{}
		for k, v := range x.All() {
			entries = append(entries, []any{key(k), item(v)})
		}
		return map[string]any{"map": entries}
	}
}
func decodeOption[T any](decode func(any) T) func(any) value.Option[T] {
	return func(v any) value.Option[T] {
		if tagOf(v) == "None" {
			return value.None[T]()
		}
		return value.Some(decode(payloadOf(v)))
	}
}
func encodeOption[T any](encode func(T) any) func(value.Option[T]) any {
	return func(x value.Option[T]) any {
		if item, ok := x.Get(); ok {
			return tagged("Some", encode(item))
		}
		return tagged("None")
	}
}
func decodeResult[T, E any](item func(any) T, failure func(any) E) func(any) value.Result[T, E] {
	return func(v any) value.Result[T, E] {
		if tagOf(v) == "Ok" {
			return value.Ok[E](item(payloadOf(v)))
		}
		return value.Err[T](failure(payloadOf(v)))
	}
}
func encodeResult[T, E any](item func(T) any, failure func(E) any) func(value.Result[T, E]) any {
	return func(x value.Result[T, E]) any {
		ok, err, isOk := x.Get()
		if isOk {
			return tagged("Ok", item(ok))
		}
		return tagged("Err", failure(err))
	}
}

${types.map(typeCodec).join("")}
${stateType === undefined ? "" : rowsDB}
var externs = ${standard ? "standard.Externs{}" : "struct{}{}"}

var provider = value.Must(session.New(externs, session.ModelConfig()))

// 引数の復号の失敗は、規則の失敗と区別して、プログラムごと止める
var requests = map[string]func(args []any) func() any{
${[...calls, ...externCalls, ...parses, ...constants, ...stored].join("\n")}
}

func answer(run func() any) (response map[string]any) {
	defer func() {
		if reason := recover(); reason != nil {
			response = map[string]any{"error": fmt.Sprint(reason)}
		}
	}()
	return map[string]any{"ok": run()}
}

func main() {
	decoder := json.NewDecoder(bufio.NewReaderSize(os.Stdin, 1<<20))
	decoder.UseNumber()
	out := bufio.NewWriterSize(os.Stdout, 1<<20)
	defer out.Flush()
	encoder := json.NewEncoder(out)
	encoder.SetEscapeHTML(false)
	for decoder.More() {
		var request struct {
			Fn   string
			Args []any
		}
		if err := decoder.Decode(&request); err != nil {
			panic(err)
		}
		prepare, ok := requests[request.Fn]
		if !ok {
			panic("関数がありません: " + request.Fn)
		}
		if err := encoder.Encode(answer(prepare(request.Args))); err != nil {
			panic(err)
		}
	}
}
`;
};

// 生成物の写しに main を加えて、1つの実行ファイルにする
export const buildHarness = (dir: string, files: ReadonlyMap<string, string>, main: string): string => {
  for (const [name, source] of [...files, ["harness/main.go", main] as const]) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), source);
  }
  const binary = path.join(dir, "harness.bin");
  runTool("go", ["build", "-ldflags=-s -w", "-o", binary, "./harness"], dir);
  return binary;
};
