import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import { Ty } from "../src/ir/ir.ts";
import type { Expr, FnDef, Module } from "../src/ir/ir.ts";
import { Ident, IdValue, RuntimeKey, TypeName } from "../src/ir/name.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`名前が不正です: ${JSON.stringify(r.error)}`);
  return r.value;
};
const ident = (s: string) => must(Ident.parse(s));
const typeName = (s: string) => must(TypeName.parse(s));

const withFn = (name: string, f: (fn: FnDef) => FnDef): Module => ({
  ...sessionModule,
  fns: sessionModule.fns.map((x) => (x.name === name ? f(x) : x)),
});

const kindsOf = (m: Module): readonly CheckErrorKind[] => {
  const r = check(m);
  return r.ok ? [] : r.error.map((e) => e.kind);
};

const withBody = (name: string, body: Expr): Module => withFn(name, (f) => ({ ...f, body }));

describe("静的検査", () => {
  it("未定義の参照を検出する", () => {
    expect(kindsOf(withBody("uriExactMatch", { kind: "ref", name: ident("missing") }))).toContain("undefinedReference");
    expect(kindsOf(withBody("uriExactMatch", { kind: "call", fn: ident("missingFn"), args: [] }))).toContain("undefinedReference");
  });

  it("型の不一致を検出する", () => {
    expect(kindsOf(withBody("uriExactMatch", { kind: "int", value: 1 }))).toContain("typeMismatch");
  });

  it("引数の個数の誤りを検出する", () => {
    const body: Expr = { kind: "call", fn: ident("hasPromptConflict"), args: [] };
    expect(kindsOf(withBody("uriExactMatch", body))).toContain("arity");
  });

  it("match の網羅漏れを検出する", () => {
    const fn = sessionModule.fns.find((x) => x.name === "hintMismatch");
    if (fn?.body.kind !== "match") throw new Error("hintMismatch は match であるはずです");
    const partial: Expr = { ...fn.body, branches: fn.body.branches.filter((b) => b.variant !== "None") };
    expect(kindsOf(withBody("hintMismatch", partial))).toContain("nonExhaustiveMatch");
  });

  it("条文の参照が無い規則を検出する", () => {
    expect(kindsOf(withFn("uriExactMatch", (f) => ({ ...f, sources: [] })))).toContain("missingSource");
    const noSourceInvariant: Module = {
      ...sessionModule,
      invariants: sessionModule.invariants.map((i, n) => (n === 0 ? { ...i, sources: [] } : i)),
    };
    expect(kindsOf(noSourceInvariant)).toContain("missingSource");
  });

  it("補助の関数は出典が無くてよい", () => {
    expect(kindsOf(withFn("soleCandidate", (f) => ({ ...f, sources: [] })))).toEqual([]);
  });

  it("設計判断の出典は saniwa の文書にだけ記録できる", () => {
    const bad = withFn("uriExactMatch", (f) => ({
      ...f,
      sources: f.sources.map((s) => ({ ...s, document: "RFC 6749" as const, level: "設計判断" as const })),
    }));
    expect(kindsOf(bad)).toContain("invalidSource");
  });

  it("純粋関数が状態変数を参照することを検出する", () => {
    expect(kindsOf(withBody("authTimeOf", { kind: "ref", name: ident("clock") }))).toContain("impureReference");
  });

  it("定義より後の関数の呼び出しを検出する", () => {
    const body: Expr = { kind: "call", fn: ident("exchangeCode"), args: [] };
    expect(kindsOf(withBody("uriExactMatch", body))).toContain("callOrder");
  });

  it("文字列型の制約に反するリテラルを検出する", () => {
    const body: Expr = {
      kind: "binary",
      op: "eq",
      left: { kind: "strLit", type: typeName("CodeVerifier"), value: "short" },
      right: { kind: "strLit", type: typeName("CodeVerifier"), value: "short" },
    };
    expect(kindsOf(withBody("uriExactMatch", body))).toContain("invalidLiteral");
  });

  it("制約に反する代表値を検出する", () => {
    const bad: Module = {
      ...sessionModule,
      typeAbstractions: sessionModule.typeAbstractions.map((a) =>
        a.kind === "representatives" && a.concrete === "RedirectUri"
          ? { ...a, representatives: [...a.representatives, { label: must(IdValue.parse("uri_http")), value: "http://client.example/callback" }] }
          : a),
    };
    expect(kindsOf(bad)).toContain("invalidAbstraction");
  });

  it("関数の抽象の型が具体定義と異なれば検出する", () => {
    const bad: Module = {
      ...sessionModule,
      fnAbstractions: sessionModule.fnAbstractions.map((a) => (a.fn === "s256Challenge" ? { ...a, returns: Ty.bool } : a)),
    };
    expect(kindsOf(bad)).toContain("invalidAbstraction");
  });

  it("名前の重複を検出する", () => {
    const dup: Module = { ...sessionModule, fns: [...sessionModule.fns, ...sessionModule.fns.slice(0, 1)] };
    expect(kindsOf(dup)).toContain("duplicateName");
  });

  it("失敗の型を持つ外部関数の呼び出しは Result の型になる", () => {
    const ext: Module = {
      ...sessionModule,
      externs: [
        ...sessionModule.externs,
        {
          name: ident("signJws"),
          summary: "署名する",
          params: [{ name: ident("input"), ty: Ty.named(typeName("AsciiBytes")) }],
          returns: Ty.named(typeName("Digest")),
          failure: Ty.named(typeName("PromptError")),
          runtime: must(RuntimeKey.parse("std.sign")),
          sources: sessionModule.externs[0]?.sources ?? [],
        },
      ],
    };
    const call: Expr = { kind: "call", fn: ident("signJws"), args: [{ kind: "ref", name: ident("input") }] };
    const wrapped: Module = {
      ...ext,
      fns: ext.fns.map((f) =>
        f.name === "uriExactMatch"
          ? {
              ...f,
              returns: Ty.result(Ty.named(typeName("Digest")), Ty.named(typeName("PromptError"))),
              params: [{ name: ident("input"), ty: Ty.named(typeName("AsciiBytes")) }],
              body: call,
            }
          : f),
    };
    expect(kindsOf({ ...wrapped, fns: wrapped.fns.filter((f) => !["checkDestination", "redirectMatches"].includes(f.name)) }).filter((k) => k === "typeMismatch")).toEqual([]);
  });
});
