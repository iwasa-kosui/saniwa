import { evaluateFn, key, referenceExterns } from "../../src/eval/eval.ts";
import type { Value } from "../../src/eval/eval.ts";
import type { Module } from "../../src/ir/ir.ts";
import { seedOf } from "./seed.ts";
import { generatorOf } from "./typescript.ts";

// 他の言語の実装と値をやり取りする JSON の形式。
// 真偽と整数と文字列はそのまま、ほかは bytes (16進数)、set、list、map (キーと値の組の列)、record、tag と value のどれかを持つオブジェクトにする。
export type Wire =
  | boolean
  | number
  | string
  | { readonly bytes: string }
  | { readonly set: readonly Wire[] }
  | { readonly list: readonly Wire[] }
  | { readonly map: readonly (readonly [Wire, Wire])[] }
  | { readonly record: Readonly<Record<string, Wire>> }
  | { readonly tag: string; readonly value?: Wire };

export const toWire = (v: Value): Wire => {
  if (typeof v !== "object") return v;
  if (v instanceof Uint8Array) return { bytes: Buffer.from(v).toString("hex") };
  switch (v.kind) {
    case "set":
      return { set: v.items.map(toWire) };
    case "list":
      return { list: v.items.map(toWire) };
    case "map":
      return { map: v.entries.map(([k, x]) => [toWire(k), toWire(x)] as const) };
    case "record":
      return { record: Object.fromEntries(Object.entries(v.fields).map(([k, x]) => [k, toWire(x)])) };
    case "variant":
      return v.payload === undefined ? { tag: v.tag } : { tag: v.tag, value: toWire(v.payload) };
  }
};

export const fromWire = (w: Wire): Value => {
  if (typeof w !== "object") return w;
  if ("bytes" in w) return new Uint8Array(Buffer.from(w.bytes, "hex"));
  if ("set" in w) return { kind: "set", items: w.set.map(fromWire) };
  if ("list" in w) return { kind: "list", items: w.list.map(fromWire) };
  if ("map" in w) return { kind: "map", entries: w.map.map(([k, x]) => [fromWire(k), fromWire(x)] as const) };
  if ("record" in w) return { kind: "record", fields: Object.fromEntries(Object.entries(w.record).map(([k, x]) => [k, fromWire(x)])) };
  return w.value === undefined ? { kind: "variant", tag: w.tag } : { kind: "variant", tag: w.tag, payload: fromWire(w.value) };
};

export const failed = "評価の失敗";

export type Case = { readonly fn: string; readonly args: readonly Value[] };

export const casesOf = (m: Module, functions: readonly string[], samples: number): readonly Case[] =>
  functions.flatMap((name) => {
    const fn = m.fns.find((f) => f.name === name);
    if (fn === undefined) throw new Error(`関数 ${name} がありません`);
    const g = generatorOf(m, seedOf("differential", name));
    return Array.from({ length: samples }, () => ({ fn: name, args: g.tuple(fn.params.map((p) => p.ty)) }));
  });

// 入力は1行に1件。{"fn": 関数名, "args": [値, ...]}
export const requestLines = (cases: readonly Case[]): string =>
  cases.map((c) => `${JSON.stringify({ fn: c.fn, args: c.args.map(toWire) })}\n`).join("");

// 出力は入力と同じ順に1行に1件。{"ok": 値} か {"error": 理由}
export const responseKeys = (output: string): readonly string[] =>
  output
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => {
      const r: { readonly ok?: Wire; readonly error?: string } = JSON.parse(l);
      return r.ok === undefined ? failed : key(fromWire(r.ok));
    });

export const expectedKeys = (m: Module, cases: readonly Case[]): readonly string[] =>
  cases.map((c) => {
    const r = evaluateFn(m, referenceExterns, c.fn, c.args);
    return r.ok ? key(r.value) : failed;
  });
