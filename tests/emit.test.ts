import { describe, expect, it } from "vitest";
import { emitQuint } from "../src/emit/quint/emit.ts";
import { Ty } from "../src/ir/ir.ts";
import type { ActionDef, Expr, FnAbstraction, FnDef, InvariantDef, Module, ReachDef } from "../src/ir/ir.ts";
import { Ident, IdValue, TypeName, VariantName } from "../src/ir/name.ts";
import { testMeta } from "./fixtures/provenance.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`名前が不正です: ${JSON.stringify(r.error)}`);
  return r.value;
};
const ident = (s: string) => must(Ident.parse(s));
const typeName = (s: string) => must(TypeName.parse(s));
const variant = (s: string) => must(VariantName.parse(s));

const lit = (value: number): Expr => ({ kind: "int", value });
const tru: Expr = { kind: "bool", value: true };
const ref = (name: string): Expr => ({ kind: "ref", name: ident(name) });
const cond = (whenTrue: Expr, whenFalse: Expr): Expr => ({ kind: "if", cond: tru, whenTrue, whenFalse });
const binary = (op: "eq" | "add" | "and" | "lt", left: Expr, right: Expr): Expr => ({ kind: "binary", op, left, right });
const intSet = (...items: readonly number[]): Expr => ({ kind: "setLit", elem: Ty.int, items: items.map(lit) });

const empty: Module = {
  name: ident("tiny"),
  documents: [],
  requirements: [],
  decisions: [],
  unaddressed: [],
  notApplied: [],
  types: [],
  externs: [],
  consts: [],
  fns: [],
  publicFns: [],
  ruleSets: [],
  configRules: [],
  vars: [{ name: ident("x"), ty: Ty.int }],
  init: { binds: [], assigns: [{ variable: ident("x"), value: lit(0) }] },
  actions: [],
  invariants: [],
  reaches: [],
  typeAbstractions: [],
  fnAbstractions: [],
  scopes: [],
};

const invariantOf = (formula: Expr): InvariantDef => ({ name: ident("inv"), constraint: testMeta("inv"), formula });
const reachOf = (formula: Expr): ReachDef => ({ name: ident("reachInv"), summary: "到達", formula });
const withInvariant = (formula: Expr): Module => ({ ...empty, invariants: [invariantOf(formula)] });

const emitted = (m: Module): string => {
  const r = emitQuint(m);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value.source;
};

const lineOf = (source: string, prefix: string): string => {
  const found = source.split("\n").find((l) => l.trimStart().startsWith(prefix));
  if (found === undefined) throw new Error(`${prefix} で始まる行がありません\n${source}`);
  return found.trim();
};

const splitExpr: Expr = { kind: "split", value: ref("x"), separator: " ", into: typeName("Token") };
const listFoldExpr: Expr = { kind: "listFold", list: splitExpr, init: lit(0), acc: ident("acc"), param: ident("token"), body: ref("acc") };
const joinExpr: Expr = { kind: "join", list: ref("x"), separator: " ", into: typeName("Token") };
const listFilterExpr: Expr = { kind: "listFilter", list: ref("x"), param: ident("token"), body: tru };
const errorsOf = (m: Module): readonly { readonly target: string; readonly reason: string }[] => {
  const r = emitQuint(m);
  return r.ok ? [] : r.error;
};

describe("二項演算の被演算子の括弧", () => {
  it("左辺の if を括弧で囲む", () => {
    expect(lineOf(emitted(withInvariant(binary("eq", cond(lit(1), lit(2)), lit(1)))), "val inv")).toBe(
      "val inv = ((if (true) 1 else 2) == 1)",
    );
  });

  it("右辺の if と match と let を括弧で囲む", () => {
    expect(lineOf(emitted(withInvariant(binary("add", lit(1), cond(lit(1), lit(2))))), "val inv")).toBe(
      "val inv = (1 + (if (true) 1 else 2))",
    );
    const matched: Expr = {
      kind: "match",
      scrutinee: { kind: "none", inner: Ty.int },
      scrutineeTy: Ty.option(Ty.int),
      branches: [
        { variant: variant("None"), body: lit(1) },
      ],
    };
    expect(emitted(withInvariant(binary("eq", matched, lit(1))))).toContain("(match ");
    const letIn: Expr = { kind: "let", name: ident("y"), value: lit(1), body: ref("y") };
    expect(emitted(withInvariant(binary("eq", letIn, lit(1))))).toContain("({");
  });

  it("入れ子の二項演算は演算ごとに括弧を持つ", () => {
    expect(lineOf(emitted(withInvariant(binary("eq", binary("add", lit(1), lit(2)), lit(3)))), "val inv")).toBe(
      "val inv = ((1 + 2) == 3)",
    );
  });

  it("負の整数リテラルは括弧で囲む", () => {
    expect(lineOf(emitted(withInvariant(binary("eq", lit(-1), lit(-1)))), "val inv")).toBe("val inv = ((-1) == (-1))");
  });
});

describe("その他の位置の括弧", () => {
  it("not の引数は括弧に入る", () => {
    expect(lineOf(emitted(withInvariant({ kind: "not", operand: cond(tru, tru) })), "val inv")).toBe("val inv = not(if (true) true else true)");
  });

  it("メソッドの対象の if を括弧で囲む", () => {
    const target = cond(intSet(1), intSet(2));
    expect(lineOf(emitted(withInvariant({ kind: "size", set: target })), "val inv")).toBe("val inv = (if (true) Set(1) else Set(2)).size()");
    expect(lineOf(emitted(withInvariant({ kind: "contains", set: target, item: lit(1) })), "val inv")).toBe(
      "val inv = (if (true) Set(1) else Set(2)).contains(1)",
    );
    expect(lineOf(emitted(withInvariant({ kind: "union", left: target, right: intSet(3) })), "val inv")).toBe(
      "val inv = (if (true) Set(1) else Set(2)).union(Set(3))",
    );
  });

  it("match の対象の if を括弧で囲む", () => {
    const scrutinee: Expr = cond({ kind: "none", inner: Ty.int }, { kind: "some", value: lit(1), inner: Ty.int });
    const matched: Expr = {
      kind: "match",
      scrutinee,
      scrutineeTy: Ty.option(Ty.int),
      branches: [
        { variant: variant("Some"), binder: ident("v"), body: tru },
        { variant: variant("None"), body: tru },
      ],
    };
    expect(emitted(withInvariant(matched))).toContain("match (if (true) Option_Int_None else Option_Int_Some(1)) {");
  });
});

describe("引数の無い関数", () => {
  it("値として定義し、括弧を付けずに参照する", () => {
    const answer: FnDef = { name: ident("answer"), summary: "答え", params: [], returns: Ty.int, body: lit(42) };
    const source = emitted({ ...withInvariant(binary("eq", ref("x"), { kind: "call", fn: ident("answer"), args: [] })), fns: [answer] });
    expect(lineOf(source, "pure val answer")).toBe("pure val answer: int = 42");
    expect(lineOf(source, "val inv")).toBe("val inv = (x == answer)");
  });
});

describe("Quint で表せない式の検査", () => {
  const unrepresentable: readonly (readonly [string, Expr])[] = [
    ["文字列の分割", splitExpr],
    ["列の畳み込み", listFoldExpr],
    ["列のリテラル", { kind: "listLit", elem: Ty.int, items: [lit(1)] }],
    ["文字列の連結", joinExpr],
    ["列の絞り込み", listFilterExpr],
  ];
  const wrap = (e: Expr): Expr => binary("eq", e, lit(0));

  const ownedBy = (m: Module, owner: string): void => {
    const errors = errorsOf(m);
    expect(errors.length, owner).toBeGreaterThan(0);
    expect(errors.map((e) => e.target).join("、"), owner).toContain(owner);
  };

  it("不変条件の式を検査する", () => {
    for (const [, e] of unrepresentable) ownedBy({ ...empty, invariants: [invariantOf(wrap(e))] }, "不変条件 inv");
  });

  it("到達確認の式を検査する", () => {
    for (const [, e] of unrepresentable) ownedBy({ ...empty, reaches: [reachOf(wrap(e))] }, "到達確認 reachInv");
  });

  it("アクションの束縛と条件と代入と match の対象を検査する", () => {
    const action = (steps: ActionDef["steps"], binds: ActionDef["binds"] = []): ActionDef => ({ name: ident("act"), summary: "動作", binds, steps });
    for (const [, e] of unrepresentable) {
      ownedBy({ ...empty, actions: [action([{ kind: "require", cond: wrap(e) }])] }, "アクション act");
      ownedBy({ ...empty, actions: [action([{ kind: "assign", variable: ident("x"), value: e }])] }, "アクション act");
      ownedBy({ ...empty, actions: [action([], [{ kind: "let", name: ident("y"), value: e }])] }, "アクション act");
      ownedBy({ ...empty, actions: [action([], [{ kind: "pick", name: ident("y"), from: { kind: "setLit", elem: Ty.int, items: [e] } }])] }, "アクション act");
      ownedBy(
        {
          ...empty,
          actions: [
            action([
              { kind: "match", scrutinee: e, scrutineeTy: Ty.option(Ty.int), branches: [{ variant: variant("None"), steps: [] }] },
            ]),
          ],
        },
        "アクション act",
      );
    }
  });

  it("初期値の式と束縛を検査する", () => {
    for (const [, e] of unrepresentable) {
      ownedBy({ ...empty, init: { binds: [], assigns: [{ variable: ident("x"), value: e }] } }, "初期状態");
      ownedBy({ ...empty, init: { binds: [{ kind: "let", name: ident("y"), value: e }], assigns: empty.init.assigns } }, "初期状態");
    }
  });

  it("定数の式を検査する", () => {
    for (const [, e] of unrepresentable) {
      ownedBy({ ...empty, consts: [{ name: ident("c"), ty: Ty.int, value: e, role: "fixed" }] }, "定数 c");
    }
  });

  const fnOf = (name: string, body: Expr): FnDef => ({ name: ident(name), summary: "関数", params: [], returns: Ty.int, body });
  const callOf = (name: string): Expr => ({ kind: "call", fn: ident(name), args: [] });
  const abstractionOf = (fn: string, body: Expr): FnAbstraction => ({ fn: ident(fn), params: [], returns: Ty.int, body, excluded: [], constraint: testMeta("abstraction") });

  it("関数の抽象の本体を検査する", () => {
    for (const [, e] of unrepresentable) {
      const m: Module = {
        ...empty,
        fns: [fnOf("f", lit(0))],
        fnAbstractions: [abstractionOf("f", e)],
        invariants: [invariantOf(wrap(callOf("f")))],
      };
      ownedBy(m, "関数 f");
    }
  });

  it("具体定義を抽象で置き換えれば、具体定義の分割は問題にならない", () => {
    const m: Module = {
      ...empty,
      fns: [fnOf("f", listFoldExpr)],
      fnAbstractions: [abstractionOf("f", lit(0))],
      invariants: [invariantOf(wrap(callOf("f")))],
    };
    expect(errorsOf(m)).toEqual([]);
  });

  it("抽象の無い関数の具体定義の分割を検査する", () => {
    const m: Module = { ...empty, fns: [fnOf("f", listFoldExpr)], invariants: [invariantOf(wrap(callOf("f")))] };
    expect(errorsOf(m).map((e) => e.target)).toContain("関数 f");
  });

  it("抽象の無い関数の列の連結と絞り込みを検査する", () => {
    for (const [e, reason] of [[joinExpr, "文字列の連結は Quint に直接写せません"], [listFilterExpr, "列の式は Quint に直接写せません"]] as const) {
      const m: Module = { ...empty, fns: [fnOf("f", e)], invariants: [invariantOf(wrap(callOf("f")))] };
      expect(errorsOf(m)).toEqual([{ target: "関数 f", reason: expect.stringContaining(reason) }]);
    }
  });

  it("失敗した生成は、到達しないことを示すコメントを含む出力を返さない", () => {
    const r = emitQuint({ ...empty, invariants: [invariantOf(wrap(splitExpr))] });
    expect(r.ok).toBe(false);
  });
});

describe("ID 型の代表値", () => {
  const idModule = (formula: Expr): Module => ({ ...empty, types: [{ kind: "id", name: typeName("AccountId") }], invariants: [invariantOf(formula)] });
  const reps: Expr = { kind: "representatives", type: typeName("AccountId") };

  it("代表値の集合の定義が無いため生成を失敗にする", () => {
    const errors = errorsOf(idModule({ kind: "quantify", op: "forall", set: reps, param: ident("a"), body: tru }));
    expect(errors.map((e) => e.target)).toContain("型 AccountId");
  });

  it("代表値への抽象がある文字列型は生成できる", () => {
    const m: Module = {
      ...empty,
      types: [{ kind: "string", name: typeName("PromptParam"), charset: "ascii" }],
      typeAbstractions: [
        { kind: "representatives", concrete: typeName("PromptParam"), representatives: [{ label: must(IdValue.parse("prompt_empty")), value: "" }], excluded: [], constraint: testMeta("representatives") },
      ],
      invariants: [invariantOf({ kind: "quantify", op: "forall", set: { kind: "representatives", type: typeName("PromptParam") }, param: ident("p"), body: tru })],
    };
    expect(emitted(m)).toContain("pure val reps_PromptParam: Set[PromptParam] = Set(\"prompt_empty\")");
  });
});
