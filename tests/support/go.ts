import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { exported, goModule } from "../../src/emit/go/emit.ts";
import { referenceExterns } from "../../src/eval/eval.ts";
import type { Module, Ty, TypeDecl } from "../../src/ir/ir.ts";
import { toWire } from "./wire.ts";
import type { Case, Wire } from "./wire.ts";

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
    case "id":
    case "string":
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

export type HarnessPlan = { readonly model: Module; readonly functions: readonly string[]; readonly configurable: readonly string[] };

// 宣言した型の制約を確かめる要求の名前と、定数の値を取り出す要求の名前
export const parseRequest = (type: string): string => `parse ${type}`;
export const constRequest = (name: string): string => `const ${name}`;

const isScalar = (d: TypeDecl): boolean => ["id", "string", "uri", "bytes", "duration"].includes(d.kind);

const externMethods = `func (externs) AsciiBytes(text session.CodeVerifier) session.AsciiBytes {
	return value.Must(session.ParseAsciiBytes([]byte(text.String())))
}
func (externs) Sha256(input session.AsciiBytes) session.Digest {
	digest := sha256.Sum256(input.Bytes())
	return value.Must(session.ParseDigest(digest[:]))
}
func (externs) Base64url(digest session.Digest) session.CodeChallenge {
	return value.Must(session.ParseCodeChallenge(base64.RawURLEncoding.EncodeToString(digest.Bytes())))
}
func (externs) InterpretUri(uri session.RedirectUri) value.Result[session.UriParts, session.UriError] {
	found, ok := uris[uri.String()]
	if !ok {
		fmt.Fprintln(os.Stderr, "URI の解釈の表にありません: "+uri.String())
		os.Exit(1)
	}
	return decodeResult(decodeUriParts, decodeUriError)(found)
}
`;

// 標準入力の1行目で URI の解釈の表を受け取り、2行目からの要求に1行ずつ答えるプログラム。
// 外部関数のうち、ASCII、SHA-256、base64url は Go の標準ライブラリで実装し、URI の解釈は参照の評価器の結果の表を引く
export const harnessSource = ({ model, functions, configurable }: HarnessPlan, declared: string): string => {
  const types = model.types.filter((d) => declared.includes(`\ntype ${d.name} `));
  const fixed = model.consts.filter((c) => c.role === "fixed" && (configurable.includes(c.name) || declared.includes(`\nvar ${c.name} `)));
  const calls = functions.map((name) => {
    const fn = model.fns.find((f) => f.name === name);
    if (fn === undefined) throw new Error(`関数 ${name} がありません`);
    return `	"${name}": func(args []any) func() any {
${fn.params.map((p, i) => `		a${i} := ${codec("decode", p.ty)}(args[${i}])`).join("\n")}
		return func() any { return ${codec("encode", fn.returns)}(provider.${exported(name)}(${fn.params.map((_, i) => `a${i}`).join(", ")})) }
	},`;
  });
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
  return `package main

import (
	"bufio"
${model.externs.length === 0 ? "" : '	"crypto/sha256"\n	"encoding/base64"'}
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"

	"${goModule}/session"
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
var uris map[string]any

type externs struct{}

${model.externs.length === 0 ? "" : externMethods}
var provider = session.New(externs{}, session.ModelConfig())

// 引数の復号の失敗は、規則の失敗と区別して、プログラムごと止める
var requests = map[string]func(args []any) func() any{
${[...calls, ...parses, ...constants].join("\n")}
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
	if err := decoder.Decode(&uris); err != nil {
		panic(err)
	}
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

const stringsIn = (w: Wire, found: Set<string>): void => {
  if (typeof w === "string") found.add(w);
  if (typeof w !== "object") return;
  if ("set" in w) for (const x of w.set) stringsIn(x, found);
  else if ("list" in w) for (const x of w.list) stringsIn(x, found);
  else if ("map" in w) for (const [k, x] of w.map) [k, x].forEach((y) => stringsIn(y, found));
  else if ("record" in w) for (const x of Object.values(w.record)) stringsIn(x, found);
  else if ("tag" in w && w.value !== undefined) stringsIn(w.value, found);
};

// 入力とモデルの定数に現れるすべての文字列を、参照の評価器の外部関数で解釈した表
export const uriTableLine = (model: Module, cases: readonly Case[]): string => {
  const interpret = referenceExterns["std.uri.parse"];
  if (interpret === undefined) throw new Error("URI の解釈の実装がありません");
  const texts = new Set<string>();
  for (const c of cases) for (const a of c.args) stringsIn(toWire(a), texts);
  JSON.stringify(model.consts, (_key, v: unknown) => {
    if (typeof v === "string") texts.add(v);
    return v;
  });
  const table = [...texts].map((text): [string, Wire] => {
    const r = interpret([text]);
    if (r.ok) return [text, { tag: "Ok", value: toWire(r.value) }];
    if (r.error.failure === undefined) throw new Error(r.error.message);
    return [text, { tag: "Err", value: toWire(r.error.failure) }];
  });
  return `${JSON.stringify(Object.fromEntries(table))}\n`;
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
