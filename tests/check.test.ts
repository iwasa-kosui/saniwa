import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import { Ty } from "../src/ir/ir.ts";
import type { ActionDef, ActionStep, Expr, FnDef, Module, TypeDecl } from "../src/ir/ir.ts";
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
          constraint: sessionModule.externs[0]?.constraint ?? must({ ok: false, error: "外部関数がありません" }),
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
    expect(kindsOf({ ...wrapped, fns: wrapped.fns.filter((f) => !["redirectUriMatches", "redirectMatches"].includes(f.name)) }).filter((k) => k === "typeMismatch")).toEqual([]);
  });
});

const withAction = (name: string, f: (a: ActionDef) => ActionDef): Module => ({
  ...sessionModule,
  actions: sessionModule.actions.map((x) => (x.name === name ? f(x) : x)),
});

const renameBinders = (steps: readonly ActionStep[], to: string): readonly ActionStep[] =>
  steps.map((s): ActionStep =>
    s.kind === "match"
      ? {
          ...s,
          branches: s.branches.map((b) =>
            b.binder === undefined ? { ...b, steps: renameBinders(b.steps, to) } : { ...b, binder: ident(to), steps: renameBinders(b.steps, to) }),
        }
      : s);

const int1: Expr = { kind: "int", value: 1 };

describe("束縛の名前の重なり", () => {
  it("アクションの束縛が状態変数と重なれば検出する", () => {
    const m = withAction("tick", (a) => ({ ...a, binds: [{ kind: "let", name: ident("clock"), value: int1 }] }));
    expect(kindsOf(m)).toContain("duplicateName");
  });

  it("アクションの束縛が定数と重なれば検出する", () => {
    const m = withAction("tick", (a) => ({ ...a, binds: [{ kind: "pick", name: ident("accountIds"), from: { kind: "setLit", elem: Ty.int, items: [int1] } }] }));
    expect(kindsOf(m)).toContain("duplicateName");
  });

  it("アクションの束縛が外側の束縛と重なれば検出する", () => {
    const m = withAction("tick", (a) => ({
      ...a,
      binds: [
        { kind: "let", name: ident("first"), value: int1 },
        { kind: "let", name: ident("first"), value: int1 },
      ],
    }));
    expect(kindsOf(m)).toContain("duplicateName");
  });

  it("アクション内の match の変数が状態変数、定数、外側の束縛と重なれば検出する", () => {
    for (const to of ["clock", "maxTime", "rid"]) {
      const m = withAction("completeAction", (a) => ({ ...a, steps: renameBinders(a.steps, to) }));
      expect(kindsOf(m), to).toContain("duplicateName");
    }
  });

  it("式の match の変数が状態変数または定数と重なれば検出する", () => {
    for (const to of ["clock", "maxTime"]) {
      const fn = sessionModule.fns.find((x) => x.name === "hintMismatch");
      if (fn?.body.kind !== "match") throw new Error("hintMismatch は match であるはずです");
      const renamed: Expr = { ...fn.body, branches: fn.body.branches.map((b) => (b.binder === undefined ? b : { ...b, binder: ident(to) })) };
      expect(kindsOf(withBody("hintMismatch", renamed)), to).toContain("duplicateName");
    }
  });

  it("式の let と量化の変数が状態変数と重なれば検出する", () => {
    const letBody: Expr = { kind: "let", name: ident("clock"), value: int1, body: int1 };
    expect(kindsOf(withBody("authTimeOf", letBody))).toContain("duplicateName");
    const quantified: Module = {
      ...sessionModule,
      invariants: sessionModule.invariants.map((i, n) =>
        n === 0
          ? { ...i, formula: { kind: "quantify", op: "forall", set: { kind: "ref", name: ident("events") }, param: ident("requests"), body: { kind: "bool", value: true } } }
          : i),
    };
    expect(kindsOf(quantified)).toContain("duplicateName");
  });

  it("初期状態の束縛が状態変数と重なれば検出する", () => {
    const m: Module = { ...sessionModule, init: { ...sessionModule.init, binds: [...sessionModule.init.binds, { kind: "let", name: ident("clock"), value: int1 }] } };
    expect(kindsOf(m)).toContain("duplicateName");
  });
});

describe("初期値の式", () => {
  const withInitValue = (variable: string, value: Expr): Module => ({
    ...sessionModule,
    init: { ...sessionModule.init, assigns: sessionModule.init.assigns.map((i) => (i.variable === variable ? { ...i, value } : i)) },
  });

  it("他の状態変数を参照すれば検出する", () => {
    expect(kindsOf(withInitValue("accounts", { kind: "ref", name: ident("accounts") }))).toContain("invalidInit");
    const viaBinding: Module = {
      ...sessionModule,
      init: {
        ...sessionModule.init,
        binds: [...sessionModule.init.binds, { kind: "let", name: ident("snapshot"), value: { kind: "ref", name: ident("consents") } }],
      },
    };
    expect(kindsOf(viaBinding)).toContain("invalidInit");
  });

  it("代表値の集合は参照できる", () => {
    const reps: Expr = { kind: "representatives", type: typeName("AccountId") };
    expect(kindsOf(withInitValue("accounts", reps))).toEqual([]);
  });

  it("定数は参照できる", () => {
    expect(kindsOf(withInitValue("clock", { kind: "ref", name: ident("maxTime") }))).toEqual([]);
  });
});

describe("整数と期間のリテラル", () => {
  const literalKinds = (e: Expr): readonly CheckErrorKind[] => {
    const r = check(withBody("authTimeOf", e), { coverage: false });
    return r.ok ? [] : r.error.map((x) => x.kind);
  };

  it("小数の整数リテラルを検出する", () => {
    expect(literalKinds({ kind: "int", value: 1.5 })).toContain("invalidLiteral");
  });

  it("安全な整数の範囲外の整数リテラルを検出する", () => {
    expect(literalKinds({ kind: "int", value: Number.MAX_SAFE_INTEGER + 1 })).toContain("invalidLiteral");
    expect(literalKinds({ kind: "int", value: Number.NaN })).toContain("invalidLiteral");
    expect(literalKinds({ kind: "int", value: Number.POSITIVE_INFINITY })).toContain("invalidLiteral");
  });

  it("安全な整数の範囲内の整数リテラルは通す", () => {
    expect(literalKinds({ kind: "int", value: Number.MAX_SAFE_INTEGER })).toEqual([]);
    expect(literalKinds({ kind: "int", value: -3 })).toEqual([]);
  });

  it("小数と範囲外の期間リテラルを検出する", () => {
    const duration = (seconds: number): Expr => ({ kind: "durationSeconds", value: { kind: "durationLit", type: typeName("Duration"), seconds } });
    expect(literalKinds(duration(0.5))).toContain("invalidLiteral");
    expect(literalKinds(duration(Number.NaN))).toContain("invalidLiteral");
    expect(literalKinds(duration(10))).toEqual([]);
  });

  it("期間は、0秒以上で安全な整数の範囲の値だけを通す", () => {
    const duration = (seconds: number): Expr => ({ kind: "durationSeconds", value: { kind: "durationLit", type: typeName("Duration"), seconds } });
    for (const ok of [86401, Number.MAX_SAFE_INTEGER]) expect(literalKinds(duration(ok)), String(ok)).toEqual([]);
    for (const bad of [-1, Number.MAX_SAFE_INTEGER + 1]) expect(literalKinds(duration(bad)), String(bad)).toContain("invalidLiteral");
  });
});

describe("秘密の保存", () => {
  const withVarType = (name: string, ty: Ty): Module => ({ ...sessionModule, vars: sessionModule.vars.map((v) => (v.name === name ? { ...v, ty } : v)) });
  const accessToken = Ty.named(typeName("AccessToken"));

  it("保存する状態に、秘密の値が直接か入れ子で現れれば検出する", () => {
    expect(kindsOf(sessionModule)).toEqual([]);
    expect(kindsOf(withVarType("accounts", Ty.set(accessToken)))).toContain("storedSecret");
    const nested: Module = {
      ...sessionModule,
      types: sessionModule.types.map((t) => (t.kind === "record" && t.name === "Token" ? { ...t, fields: t.fields.map((f) => (f.name === "client" ? { ...f, ty: accessToken } : f)) } : t)),
    };
    expect(kindsOf(nested)).toContain("storedSecret");
  });

  it("設定に、秘密の値が現れれば検出する", () => {
    const plain: Module = {
      ...sessionModule,
      types: sessionModule.types.map((t) =>
        t.kind === "sum" && t.name === "ClientAuthentication"
          ? { ...t, variants: t.variants.map((v) => (v.name === "SecretPost" ? { ...v, payload: Ty.named(typeName("ClientSecret")) } : v)) }
          : t),
    };
    expect(kindsOf(plain)).toContain("storedSecret");
  });

  it("攻撃者の知識は、規則が読まない限り、保存する状態とみなさない", () => {
    const honest = withAction("leakTokenAction", (a) => ({ name: a.name, summary: a.summary, binds: a.binds, steps: a.steps }));
    expect(kindsOf(honest)).toContain("storedSecret");
  });
});

describe("列の連結と絞り込み", () => {
  const string = (name: string, options: Partial<Extract<TypeDecl, { readonly kind: "string" }>> = {}): TypeDecl =>
    ({ kind: "string", charset: "ascii", ...options, name: typeName(name) });
  const types: readonly TypeDecl[] = [
    string("Word"),
    string("SecretWord", { secret: true }),
    string("Joined"),
    string("ZeroMinimum", { minLength: 0 }),
    string("SecretJoined", { secret: true }),
    string("Narrow", { charset: "base64url" }),
    string("Bounded", { maxLength: 10 }),
    string("Required", { minLength: 1 }),
    { kind: "uri", name: typeName("WordUri") },
  ];
  const named = (name: string): Ty => Ty.named(typeName(name));
  const words = Ty.list(named("Word"));
  const ref = (name: string): Expr => ({ kind: "ref", name: ident(name) });
  const errorsOf = (given: Ty, returns: Ty, body: Expr) => {
    const fn: FnDef = { name: ident("listSample"), summary: "確認用", params: [{ name: ident("given"), ty: given }], returns, body };
    const r = check({ ...sessionModule, types: [...sessionModule.types, ...types], fns: [...sessionModule.fns, fn] }, { coverage: false });
    return r.ok ? [] : r.error.filter((e) => e.location === "関数 listSample").map((e) => [e.kind, e.message]);
  };
  const joinErrors = (given: Ty, into = "Joined", separator = " ") =>
    errorsOf(given, named(into), { kind: "join", list: ref("given"), separator, into: typeName(into) });

  it("文字列の列を、制約を必ず満たす型に連結できる", () => {
    expect(joinErrors(words)).toEqual([]);
    expect(joinErrors(words, "ZeroMinimum")).toEqual([]);
  });

  it("join の対象が列でなければ検出する", () => {
    expect(joinErrors(Ty.set(named("Word")))).toEqual([["typeMismatch", "join の対象が List ではありません"]]);
  });

  it("join の要素が、文字列型でないか秘密であれば検出する", () => {
    for (const elem of [Ty.int, named("WordUri"), Ty.list(named("Word"))]) {
      expect(joinErrors(Ty.list(elem))).toEqual([["typeMismatch", "join の要素型が文字列型ではありません"]]);
    }
    expect(joinErrors(Ty.list(named("SecretWord")))).toEqual([["typeMismatch", "join の要素型 SecretWord が秘密です"]]);
  });

  it("join の結果の型が、文字列型でないか秘密であれば検出する", () => {
    expect(joinErrors(words, "WordUri")).toEqual([["typeMismatch", "join の結果の型 WordUri が文字列型ではありません"]]);
    expect(joinErrors(words, "SecretJoined")).toEqual([["typeMismatch", "join の結果の型 SecretJoined が秘密です"]]);
  });

  it("join の結果の型の制約を、連結した値が満たすとは限らなければ検出する", () => {
    expect(joinErrors(words, "Narrow", "-")).toEqual([["typeMismatch", "join の結果の型 Narrow の文字集合が ascii ではありません"]]);
    expect(joinErrors(words, "Bounded")).toEqual([["typeMismatch", "join の結果の型 Bounded に長さの上限があります"]]);
    expect(joinErrors(words, "Required")).toEqual([["typeMismatch", "join の結果の型 Required の長さの下限が 0 ではありません"]]);
  });

  it("join の区切りが、空か結果の型の制約に反すれば検出する", () => {
    expect(joinErrors(words, "Joined", "")).toEqual([["invalidLiteral", "join の区切りが空です"]]);
    expect(joinErrors(words, "Joined", "\n")).toEqual([["invalidLiteral", "join の区切りが型 Joined の制約に反します: 文字集合 ascii に含まれない文字があります"]]);
  });

  const filtered = (body: Expr, param = "word"): Expr => ({ kind: "listFilter", list: ref("given"), param: ident(param), body });
  const truth: Expr = { kind: "bool", value: true };

  it("listFilter の結果は、対象と同じ型の列になる", () => {
    expect(errorsOf(words, words, filtered(truth))).toEqual([]);
  });

  it("listFilter の条件が真偽でなければ検出する", () => {
    expect(errorsOf(words, words, filtered(ref("word")))).toEqual([["typeMismatch", expect.stringContaining("述語の型が一致しません")]]);
  });

  it("listFilter の対象が列でなければ検出する", () => {
    expect(errorsOf(Ty.set(named("Word")), words, filtered(truth))).toEqual([["typeMismatch", "listFilter の対象が List ではありません"]]);
  });

  it("listFilter の変数が外側の束縛と重なれば検出する", () => {
    expect(errorsOf(words, words, filtered(truth, "given")).map(([kind]) => kind)).toEqual(["duplicateName"]);
  });
});
