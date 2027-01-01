import { describe, expect, it } from "vitest";
import * as session from "../generated/typescript/session.ts";
import { sessionModule } from "../models/session/index.ts";
import { check, describeConstraintViolation } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import { blankRanges, multilineTextRanges, textRanges } from "../src/ir/charsets.ts";
import { Ty } from "../src/ir/ir.ts";
import type { ActionDef, ActionStep, Expr, FnDef, Module, TypeDecl } from "../src/ir/ir.ts";
import { Ident, IdValue, RuntimeKey, TypeName } from "../src/ir/name.ts";
import { textProbesOf, textTypes, textVectors } from "./support/text-types.ts";
import { formatProbes, formatTypes } from "./support/format-types.ts";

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

describe("ASCII を前提とする標準の部品", () => {
  const errorsWith = (runtime: string, param: string) => {
    const extern = sessionModule.externs[0];
    if (extern === undefined) throw new Error("外部関数がありません");
    const added = { ...extern, name: ident("probe"), params: [{ name: ident("text"), ty: Ty.named(typeName(param)) }], runtime: must(RuntimeKey.parse(runtime)) };
    const r = check({ ...sessionModule, externs: [...sessionModule.externs, added] }, { coverage: false });
    return r.ok ? [] : r.error.filter((e) => e.location === "外部関数 probe.text").map((e) => [e.kind, e.message]);
  };

  it("文字集合が ascii の範囲の文字列型と URI 型は渡せる", () => {
    for (const runtime of ["std.ascii", "std.digest"]) {
      for (const param of ["PromptParam", "CodeChallenge", "CodeVerifier", "RedirectUri"]) expect(errorsWith(runtime, param), `${runtime} ${param}`).toEqual([]);
    }
  });

  it("文字集合の制約が無い型を渡せば検出する", () => {
    for (const runtime of ["std.ascii", "std.digest"]) {
      expect(errorsWith(runtime, "ClientId")).toEqual([["typeMismatch", `標準の部品 ${runtime} に渡す型 ClientId の文字集合が ascii の範囲ではありません`]]);
    }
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
    string("Encoded", { charset: "base64url" }),
    string("Safe", { charset: "unreserved" }),
    string("Free", { charset: "text" }),
    string("FreeLines", { charset: "multilineText" }),
    string("Visible", { notBlank: true }),
    string("Born", { format: "birthdate" }),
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
    expect(joinErrors(words, "Narrow", "-")).toEqual([["typeMismatch", "join の要素型 Word の文字集合 ascii が、結果の型 Narrow の文字集合 base64url に含まれません"]]);
    expect(joinErrors(words, "Bounded")).toEqual([["typeMismatch", "join の結果の型 Bounded に長さの上限があります"]]);
    expect(joinErrors(words, "Required")).toEqual([["typeMismatch", "join の結果の型 Required の長さの下限が 0 ではありません"]]);
  });

  it("join の区切りが、空か結果の型の制約に反すれば検出する", () => {
    expect(joinErrors(words, "Joined", "")).toEqual([["invalidLiteral", "join の区切りが空です"]]);
    expect(joinErrors(words, "Joined", "\n")).toEqual([["invalidLiteral", "join の区切りが型 Joined の制約に反します: 文字集合 ascii に含まれない文字があります"]]);
  });

  const listOf = (name: string): Ty => Ty.list(named(name));
  const splitErrors = (from: string, into: string, separator = " ") =>
    errorsOf(named(from), listOf(into), { kind: "split", value: ref("given"), separator, into: typeName(into) });

  it("join の要素の文字集合が結果の型の文字集合に含まれれば、連結できる", () => {
    expect(joinErrors(listOf("Encoded"), "Encoded", "-")).toEqual([]);
    expect(joinErrors(listOf("Encoded"), "Safe", ".")).toEqual([]);
    expect(joinErrors(listOf("Safe"), "Safe", "~")).toEqual([]);
    expect(joinErrors(listOf("Safe"), "Joined")).toEqual([]);
  });

  it("join の要素の文字集合が結果の型の文字集合に含まれなければ検出する", () => {
    expect(joinErrors(listOf("Safe"), "Encoded", "-")).toEqual([["typeMismatch", "join の要素型 Safe の文字集合 unreserved が、結果の型 Encoded の文字集合 base64url に含まれません"]]);
    expect(joinErrors(words, "Safe", "-")).toEqual([["typeMismatch", "join の要素型 Word の文字集合 ascii が、結果の型 Safe の文字集合 unreserved に含まれません"]]);
    expect(joinErrors(listOf("Encoded"), "Encoded", " ")).toEqual([["invalidLiteral", "join の区切りが型 Encoded の制約に反します: 文字集合 base64url に含まれない文字があります"]]);
  });

  it("ascii の範囲の型は text に、text の型は multilineText に、連結と分割ができる", () => {
    for (const elem of ["Word", "Encoded", "Safe", "Free"]) expect(joinErrors(listOf(elem), "Free"), elem).toEqual([]);
    for (const elem of ["Word", "Free", "FreeLines"]) expect(joinErrors(listOf(elem), "FreeLines", "\n"), elem).toEqual([]);
    for (const from of ["Word", "Encoded", "Safe", "WordUri", "Free"]) {
      expect(splitErrors(from, "Free"), from).toEqual([]);
      expect(splitErrors(from, "FreeLines"), from).toEqual([]);
    }
    expect(splitErrors("FreeLines", "FreeLines", "\n")).toEqual([]);
  });

  it("text と multilineText の型を、より狭い文字集合の型に連結も分割もできない", () => {
    expect(joinErrors(listOf("Free"), "Joined")).toEqual([["typeMismatch", "join の要素型 Free の文字集合 text が、結果の型 Joined の文字集合 ascii に含まれません"]]);
    expect(joinErrors(listOf("FreeLines"), "Free")).toEqual([["typeMismatch", "join の要素型 FreeLines の文字集合 multilineText が、結果の型 Free の文字集合 text に含まれません"]]);
    expect(splitErrors("Free", "Word")).toEqual([["typeMismatch", "split の対象の型 Free の文字集合 text が、要素型 Word の文字集合 ascii に含まれません"]]);
    expect(splitErrors("FreeLines", "Free")).toEqual([["typeMismatch", "split の対象の型 FreeLines の文字集合 multilineText が、要素型 Free の文字集合 text に含まれません"]]);
    expect(joinErrors(words, "Free", "\n")).toEqual([["invalidLiteral", "join の区切りが型 Free の制約に反します: 文字集合 text に含まれない文字があります"]]);
  });

  it("join の結果の型が空白だけの値を拒否すれば検出する", () => {
    expect(joinErrors(words, "Visible", "-")).toEqual([["typeMismatch", "join の結果の型 Visible は空白だけの値を拒否します"]]);
  });

  it("split の対象の文字集合が要素型の文字集合に含まれれば、分割できる", () => {
    expect(splitErrors("Encoded", "Safe")).toEqual([]);
    expect(splitErrors("Safe", "Word")).toEqual([]);
    expect(splitErrors("Word", "Bounded")).toEqual([]);
  });

  it("split の対象の文字集合が要素型の文字集合に含まれなければ検出する", () => {
    expect(splitErrors("Safe", "Encoded")).toEqual([["typeMismatch", "split の対象の型 Safe の文字集合 unreserved が、要素型 Encoded の文字集合 base64url に含まれません"]]);
    expect(splitErrors("Word", "Safe")).toEqual([["typeMismatch", "split の対象の型 Word の文字集合 ascii が、要素型 Safe の文字集合 unreserved に含まれません"]]);
  });

  it("秘密の型を対象にする split を検出する", () => {
    expect(splitErrors("SecretWord", "Word")).toEqual([["typeMismatch", "split の対象の型 SecretWord が秘密です"]]);
  });

  it("split の要素型が空白だけの値を拒否すれば検出する", () => {
    expect(splitErrors("Word", "Visible")).toEqual([["typeMismatch", "split の要素型 Visible は空白だけの値を拒否します"]]);
  });

  it("名前つきの書式を持つ型を、join の結果の型にも split の要素型にもできない", () => {
    expect(joinErrors(words, "Born", "-")).toEqual([
      ["typeMismatch", "join の結果の型 Born に書式 birthdate があります"],
      ["invalidLiteral", "join の区切りが型 Born の制約に反します: 書式 birthdate に合いません"],
    ]);
    expect(splitErrors("Word", "Born")).toEqual([["typeMismatch", "split の要素型 Born に書式 birthdate があります"]]);
    expect(splitErrors("Born", "Word")).toEqual([]);
  });

  it("秘密の型を要素型にする split を検出する", () => {
    expect(splitErrors("Word", "SecretWord")).toEqual([["typeMismatch", "split の要素型 SecretWord が秘密です"]]);
  });

  it("ID 型を対象にする split を検出する", () => {
    expect(splitErrors("ClientId", "Word")).toEqual([["typeMismatch", "split の対象の型 ClientId に文字集合の制約がありません"]]);
  });

  it("URI 型は、ascii の要素型に分割できる", () => {
    expect(splitErrors("WordUri", "Word", "/")).toEqual([]);
  });

  it("URI 型を base64url の要素型に分割すれば検出する", () => {
    expect(splitErrors("WordUri", "Encoded", "/")).toEqual([["typeMismatch", "split の対象の型 WordUri の文字集合 ascii が、要素型 Encoded の文字集合 base64url に含まれません"]]);
  });

  it("split と join の区切りの、対になっていないサロゲートを検出する", () => {
    expect(splitErrors("Word", "Word", "\uD800")).toEqual([["invalidLiteral", "split の区切りに対になっていないサロゲートがあります"]]);
    expect(joinErrors(words, "Joined", "\uDC00")).toEqual([["invalidLiteral", "join の区切りが型 Joined の制約に反します: 対になっていないサロゲートがあります"]]);
  });

  const literalErrors = (value: string) => errorsOf(words, named("WordUri"), { kind: "strLit", type: typeName("WordUri"), value });
  const representativeErrors = (value: string) => {
    const r = check({
      ...sessionModule,
      typeAbstractions: sessionModule.typeAbstractions.map((a) =>
        a.kind === "representatives" && a.concrete === "RedirectUri"
          ? { ...a, representatives: [...a.representatives, { label: must(IdValue.parse("uri_added")), value }] }
          : a),
    }, { coverage: false });
    return r.ok ? [] : r.error.map((e) => [e.kind, e.message]);
  };
  const outsideAscii = "文字集合 ascii に含まれない文字があります";

  it("リテラルの、対になっていないサロゲートを検出する", () => {
    expect(literalErrors("https://client.example/\uD800")).toEqual([["invalidLiteral", expect.stringContaining("対になっていないサロゲートがあります")]]);
    expect(literalErrors("https://client.example/\uD83D\uDE00")).toEqual([["invalidLiteral", expect.stringContaining(outsideAscii)]]);
  });

  it("代表値の、対になっていないサロゲートを検出する", () => {
    expect(representativeErrors("https://client.example/\uDFFF")).toEqual([["invalidAbstraction", "代表値 uri_added の具体値が型の制約に反します: 対になっていないサロゲートがあります"]]);
    expect(representativeErrors("https://client.example/\uD83D\uDE00")).toEqual([["invalidAbstraction", `代表値 uri_added の具体値が型の制約に反します: ${outsideAscii}`]]);
  });

  it("URI の値の、ASCII の範囲外の文字を検出する", () => {
    expect(literalErrors("https://client.example/あ")).toEqual([["invalidLiteral", expect.stringContaining(outsideAscii)]]);
    expect(representativeErrors("https://client.example/あ")).toEqual([["invalidAbstraction", `代表値 uri_added の具体値が型の制約に反します: ${outsideAscii}`]]);
    expect(literalErrors("https://client.example/%E3%81%82")).toEqual([]);
    expect(representativeErrors("https://client.example/%E3%81%82")).toEqual([]);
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

describe("文字列型の長さの境界", () => {
  type StringDecl = Extract<TypeDecl, { readonly kind: "string" }>;
  const strings = sessionModule.types.flatMap((d) => (d.kind === "string" ? [d] : []));
  const parsers: Readonly<Record<string, unknown>> = session;
  const lengthsOf = (d: StringDecl): readonly number[] => [...new Set([
    ...(d.minLength === undefined || d.minLength === 0 ? [] : [d.minLength - 1]),
    d.minLength ?? 0,
    ...(d.maxLength === undefined ? [] : [d.maxLength, d.maxLength + 1]),
  ])];
  const withinLimits = (d: StringDecl, length: number): boolean =>
    (d.minLength === undefined || length >= d.minLength) && (d.maxLength === undefined || length <= d.maxLength);
  const parserOf = (name: string): ((value: string) => boolean) => {
    const parser = parsers[name];
    if (typeof parser !== "object" || parser === null || !("parse" in parser) || typeof parser.parse !== "function") throw new Error(`${name} に parse がありません`);
    const { parse } = parser;
    return (value) => parse(value).kind === "Ok";
  };

  it("コードポイント数で数えても、UTF-16 の長さやバイト数と同じ値を受け入れる", () => {
    expect(strings.length).toBeGreaterThan(0);
    for (const d of strings) {
      const parse = parserOf(d.name);
      const judged = (accepts: (value: string) => boolean) => lengthsOf(d).map((length) => ({ type: d.name, length, accepted: accepts("a".repeat(length)) }));
      const utf16 = judged((value) => withinLimits(d, value.length));
      expect(judged((value) => withinLimits(d, Buffer.byteLength(value, "utf8")))).toEqual(utf16);
      expect(judged((value) => describeConstraintViolation(d, value) === undefined)).toEqual(utf16);
      expect(judged(parse)).toEqual(utf16);
    }
  });
});

describe("文字集合 text と multilineText、空白だけの値の指定", () => {
  const declOf = (name: string): TypeDecl => {
    const d = textTypes.find((t) => t.name === name);
    if (d === undefined) throw new Error(`型 ${name} がありません`);
    return d;
  };

  it("静的検査の受け付けが、表のとおりである", () => {
    const probes = [...textProbesOf("typescript"), ...textProbesOf("java"), ...textProbesOf("go"), ...textProbesOf("rust")];
    expect(probes.map((p) => [p.name, p.type, describeConstraintViolation(declOf(p.type), p.text) === undefined])).toEqual(probes.map((p) => [p.name, p.type, p.accepted]));
  });

  it("表が、生成器の定義するすべての範囲の両端と、その隣のコードポイントを含む", () => {
    const listed = new Set(textVectors().map((v) => v.text));
    const required = [textRanges, multilineTextRanges, blankRanges]
      .flatMap((ranges) => ranges.flatMap(([first, last]) => [first - 1, first, last, last + 1]))
      .filter((code) => code >= 0 && code <= 0x10ffff);
    expect(required.filter((code) => !listed.has(String.fromCodePoint(code))).map((code) => code.toString(16))).toEqual([]);
  });

  it("失敗の理由を、文字集合、長さ、空白の順に調べる", () => {
    const short = declOf("ShortText");
    expect(describeConstraintViolation(short, "\t\t\t\t\t")).toBe("文字集合 text に含まれない文字があります");
    expect(describeConstraintViolation(short, "     ")).toBe("長さが上限 4 を超えています");
    expect(describeConstraintViolation(short, "")).toBe("長さが下限 1 未満です");
    expect(describeConstraintViolation(short, " ")).toBe("空か、空白や表示されない文字だけの文字列です");
  });

  const errorsAt = (location: string, added: TypeDecl) => {
    const r = check({ ...sessionModule, types: [...sessionModule.types, added] }, { coverage: false });
    return r.ok ? [] : r.error.filter((e) => e.location === location && e.kind === "invalidConstraint").map((e) => [e.kind, e.message]);
  };

  it("秘密の型に text と multilineText を指定すれば検出する", () => {
    for (const charset of ["text", "multilineText"] as const) {
      expect(errorsAt("型 Probe", { kind: "string", name: typeName("Probe"), charset, secret: true })).toEqual([["invalidConstraint", `秘密の型には文字集合 ${charset} を指定できません`]]);
    }
    for (const charset of ["ascii", "base64url", "unreserved"] as const) {
      expect(errorsAt("型 Probe", { kind: "string", name: typeName("Probe"), charset, secret: true }), charset).toEqual([]);
    }
  });

  it("空白だけの値を拒否する型の長さの上限が 0 であれば検出する", () => {
    expect(errorsAt("型 Probe", { kind: "string", name: typeName("Probe"), charset: "text", maxLength: 0, notBlank: true }))
      .toEqual([["invalidConstraint", "空白だけの値を拒否する型の長さの上限が 0 です"]]);
    expect(errorsAt("型 Probe", { kind: "string", name: typeName("Probe"), charset: "text", maxLength: 0 })).toEqual([]);
  });

  const literalErrors = (type: string, value: string) => {
    const fn: FnDef = { name: ident("literalSample"), summary: "確認用", params: [], returns: Ty.named(typeName(type)), body: { kind: "strLit", type: typeName(type), value } };
    const r = check({ ...sessionModule, types: [...sessionModule.types, ...textTypes], fns: [...sessionModule.fns, fn] }, { coverage: false });
    return r.ok ? [] : r.error.filter((e) => e.location === "関数 literalSample").map((e) => [e.kind, e.message]);
  };

  it("リテラルを、文字集合と空白の指定で検査する", () => {
    expect(literalErrors("ShortText", "山田")).toEqual([]);
    expect(literalErrors("FreeMultilineText", "a\nb")).toEqual([]);
    expect(literalErrors("ShortText", "\u3000")).toEqual([["invalidLiteral", expect.stringContaining("空か、空白や表示されない文字だけの文字列です")]]);
    expect(literalErrors("FreeText", "a\nb")).toEqual([["invalidLiteral", expect.stringContaining("文字集合 text に含まれない文字があります")]]);
  });
});

describe("名前つきの書式", () => {
  const declOf = (name: string): TypeDecl => {
    const d = formatTypes.find((t) => t.name === name);
    if (d === undefined) throw new Error(`型 ${name} がありません`);
    return d;
  };

  it("静的検査の受け付けが、表のとおりである", () => {
    const probes = formatProbes();
    expect(probes.map((p) => [p.name, p.type, describeConstraintViolation(declOf(p.type), p.text) === undefined])).toEqual(probes.map((p) => [p.name, p.type, p.accepted]));
  });

  it("失敗の理由を、文字集合、長さ、空白、書式の順に調べる", () => {
    const full = declOf("FullBirthDate");
    expect(describeConstraintViolation(full, "\n")).toBe("文字集合 ascii に含まれない文字があります");
    expect(describeConstraintViolation(full, "    ")).toBe("長さが下限 10 未満です");
    expect(describeConstraintViolation(full, "          ")).toBe("空か、空白や表示されない文字だけの文字列です");
    expect(describeConstraintViolation(full, "2023-02-29")).toBe("書式 birthdate に合いません");
    expect(describeConstraintViolation(declOf("PhoneNumber"), "12025550123")).toBe("書式 e164 に合いません");
  });

  type StringDecl = Extract<TypeDecl, { readonly kind: "string" }>;
  const errorsOf = (options: Omit<StringDecl, "kind" | "name">) => {
    const r = check({ ...sessionModule, types: [...sessionModule.types, { kind: "string", name: typeName("Probe"), ...options }] }, { coverage: false });
    return r.ok ? [] : r.error.filter((e) => e.location === "型 Probe" && e.kind === "invalidConstraint").map((e) => e.message);
  };

  it("ascii でない文字集合の型に書式を指定すれば検出する", () => {
    for (const charset of ["base64url", "unreserved", "text", "multilineText"] as const) {
      expect(errorsOf({ charset, format: "e164" }), charset).toEqual(["書式 e164 は、文字集合 ascii の型にだけ指定できます"]);
    }
    expect(errorsOf({ charset: "ascii", format: "e164" })).toEqual([]);
  });

  it("秘密の型に書式を指定すれば検出する", () => {
    expect(errorsOf({ charset: "ascii", secret: true, format: "birthdate" })).toEqual(["秘密の型には書式を指定できません"]);
  });

  it("長さの指定で、書式に合う値が1つも無くなれば検出する", () => {
    for (const limits of [{ minLength: 5, maxLength: 9 }, { maxLength: 3 }, { minLength: 11 }]) {
      expect(errorsOf({ charset: "ascii", format: "birthdate", ...limits }), JSON.stringify(limits)).toEqual(["書式 birthdate に合う長さの値がありません"]);
    }
    for (const limits of [{ maxLength: 2 }, { minLength: 17 }]) {
      expect(errorsOf({ charset: "ascii", format: "e164", ...limits }), JSON.stringify(limits)).toEqual(["書式 e164 に合う長さの値がありません"]);
    }
    for (const limits of [{ maxLength: 4 }, { minLength: 10 }, { minLength: 4, maxLength: 9 }]) {
      expect(errorsOf({ charset: "ascii", format: "birthdate", ...limits }), JSON.stringify(limits)).toEqual([]);
    }
    for (const limits of [{ maxLength: 3 }, { minLength: 16 }]) {
      expect(errorsOf({ charset: "ascii", format: "e164", ...limits }), JSON.stringify(limits)).toEqual([]);
    }
  });
});
