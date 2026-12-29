import { describe, expect, it } from "vitest";
import {
  abstractFn1,
  action,
  arm,
  assign,
  bind,
  bool,
  boolT,
  choice,
  constant,
  constraint,
  defineModule,
  fn1,
  guard,
  initial,
  int,
  intT,
  invariant,
  none,
  optionOf,
  pick,
  reach,
  setLit,
  setOf,
  some,
  stateVar,
  stepMatchOption,
  steps,
} from "../src/dsl/core.ts";
import type { ActionDef } from "../src/ir/ir.ts";
import { testConstraint, testProvenance } from "./fixtures/provenance.ts";
import { check } from "../src/check/check.ts";
import { Cone } from "../src/cone/cone.ts";
import { bindingExpr, Definitions, stepExprs } from "../src/cone/definitions.ts";
import type { ConeTarget, Reduction } from "../src/cone/cone.ts";
import { emitQuint } from "../src/emit/quint/emit.ts";
import type { Module } from "../src/ir/ir.ts";
import { Ident } from "../src/ir/name.ts";
import { sessionModule } from "../models/session/index.ts";
import { applyScope } from "../src/scope/apply.ts";

const must = <T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: unknown }): T => {
  if (!r.ok) throw new Error(`失敗しました: ${JSON.stringify(r.error)}`);
  return r.value;
};
const ident = (s: string): Ident => must(Ident.parse(s));
const names = (xs: readonly { readonly name: Ident }[]): readonly string[] => xs.map((x) => x.name);

const a = stateVar("a", intT);
const b = stateVar("b", intT);
const c = stateVar("c", intT);
const d = stateVar("d", intT);
const g = stateVar("g", intT);
const floor = stateVar("floor", intT);
const pool = stateVar("pool", setOf(intT));
const opt = stateVar("opt", optionOf(intT));
const opt2 = stateVar("opt2", optionOf(intT));
const flag = stateVar("flag", boolT);

const limit = constant("limit", intT, int(3), testConstraint("limit"));
const unusedConst = constant("unusedConst", intT, int(9), testConstraint("unusedConst"));
const choices = choice("choices", setOf(intT), setLit(intT, int(1), int(2)));
const noChoices = choice("noChoices", setOf(intT), setLit(intT));
const altLimit = constant("altLimit", intT, int(5), testConstraint("altLimit"));

const bump = fn1({ name: "bump", summary: "上限を足す" }, ["x", intT], intT, (x) => x.add(limit));
const outer = fn1({ name: "outer", summary: "bump を呼ぶ" }, ["x", intT], intT, (x) => bump.call(x));
const unusedFn = fn1({ name: "unusedFn", summary: "どこからも呼ばれない" }, ["x", intT], intT, (x) => x.add(unusedConst));
const alt = fn1({ name: "alt", summary: "抽象本体から呼ばれる" }, ["x", intT], intT, (x) => x.add(altLimit));
const abstracted = fn1({ name: "abstracted", summary: "抽象で置換される" }, ["x", intT], intT, (x) => x);

const allVars = [a, b, c, d, g, floor, pool, opt, opt2, flag];

const initialization = steps(
  initial(a, int(0)),
  initial(b, int(0)),
  initial(c, int(0)),
  initial(d, int(0)),
  initial(g, int(0)),
  initial(floor, int(0)),
  initial(pool, setLit(intT, int(1))),
  initial(opt, none(intT)),
  initial(opt2, none(intT)),
  initial(flag, bool(false)),
);

const moduleOf = (actions: readonly ActionDef[]): Module =>
  defineModule({
    name: "tiny",
    ...testProvenance,
    types: [],
    externs: [],
    consts: [limit, unusedConst, choices, noChoices, altLimit],
    fns: [bump, outer, unusedFn, alt, abstracted],
    vars: allVars,
    init: initialization,
    actions,
    invariants: [
      invariant("onlyA", testConstraint("onlyA"), a.le(int(100))),
      invariant("viaFn", testConstraint("viaFn"), outer.call(a).le(int(100))),
      invariant("flagged", testConstraint("flagged"), flag),
    ],
    reaches: [reach("reachC", "c を読む", c.gt(int(1)))],
    typeAbstractions: [],
    fnAbstractions: [abstractFn1(abstracted, ["検査用"], testConstraint("abstracted"), (x) => alt.call(x))],
    scopes: [],
  });

const targetOf = (invariants: readonly string[], reaches: readonly string[] = []): ConeTarget => ({
  invariants: invariants.map(ident),
  reaches: reaches.map(ident),
});

const reduced = (m: Module, target: ConeTarget): Reduction => must(Cone.reduce(m, target));
const keptVars = (r: Reduction): readonly string[] => [...r.vars].sort();
const actionNamed = (r: Reduction, name: string): ActionDef => {
  const found = r.module.actions.find((x) => x.name === name);
  if (found === undefined) throw new Error(`アクション ${name} が残っていません`);
  return found;
};

const incA = action("incA", "a を増やす", steps(assign(a, a.add(int(1)))));

describe("影響錐: 状態変数", () => {
  it("間接的な依存をたどる", () => {
    const m = moduleOf([
      action("copyB", "a に b を写す", steps(assign(a, b))),
      action("copyC", "b に c を写す", steps(assign(b, c))),
      action("stepC", "c を増やす", steps(assign(c, c.add(int(1))))),
      action("stepD", "d を増やす", steps(assign(d, d.add(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "b", "c"]);
    expect(r.removed.vars).toEqual(["d", "g", "floor", "pool", "opt", "opt2", "flag"].map(ident));
    expect(names(r.module.actions)).toEqual(["copyB", "copyC", "stepC"]);
    expect(r.removed.actions).toEqual(["stepD"]);
  });

  it("ガードだけを通した依存を落とさない", () => {
    const m = moduleOf([
      action("gated", "g が小さいときだけ a を増やす", steps(guard(g.lt(int(3))), assign(a, a.add(int(1))))),
      action("raiseG", "g を増やす", steps(assign(g, g.add(int(1))))),
      action("stepD", "d を増やす", steps(assign(d, d.add(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "g"]);
    expect(names(r.module.actions)).toEqual(["gated", "raiseG"]);
    expect(actionNamed(r, "gated").steps.some((s) => s.kind === "require")).toBe(true);
  });

  it("錐の外の変数だけを読むガードを持つアクションも、錐の中の変数を変えるなら、ガードを残して変数を加える", () => {
    const m = moduleOf([action("gated", "d が 0 のときだけ a を増やす", steps(guard(d.eq(int(0))), assign(a, a.add(int(1)))))]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "d"]);
    expect(actionNamed(r, "gated").steps).toHaveLength(2);
  });

  it("選択の条件を通した依存を落とさない", () => {
    const m = moduleOf([
      action(
        "choose",
        "pool のうち floor より大きい値を a に入れる",
        pick("x", pool.filter("e", (e) => e.gt(floor)), (x) => steps(assign(a, x))),
      ),
      action("addPool", "pool に値を加える", steps(assign(pool, pool.union(setLit(intT, int(5)))))),
      action("raiseFloor", "floor を増やす", steps(assign(floor, floor.add(int(1))))),
      action("stepD", "d を増やす", steps(assign(d, d.add(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "floor", "pool"]);
    expect(names(r.module.actions)).toEqual(["choose", "addPool", "raiseFloor"]);
  });

  it("束縛の式を通した依存を落とさない", () => {
    const m = moduleOf([
      action("viaLet", "b から求めた値を a に入れる", bind("v", b.add(int(1)), (v) => steps(assign(a, v)))),
      action("stepB", "b を増やす", steps(assign(b, b.add(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "b"]);
    expect(actionNamed(r, "viaLet").binds).toHaveLength(1);
  });

  it("match の分岐を通した依存を落とさない", () => {
    const m = moduleOf([
      action(
        "branch",
        "opt が Some のときだけ a に値を入れる",
        steps(stepMatchOption(opt, { Some: arm("v", (v) => [assign(a, v)]), None: () => [] })),
      ),
      action("fillOpt", "opt を埋める", steps(assign(opt, some(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "opt"]);
    expect(names(r.module.actions)).toEqual(["branch", "fillOpt"]);
  });

  it("錐の中の変数を変えない分岐の match を、ガードが無ければ除く", () => {
    const m = moduleOf([
      action(
        "both",
        "a を増やし、opt2 の分岐で b を変える",
        steps(
          assign(a, a.add(int(1))),
          stepMatchOption(opt2, { Some: arm("v", (v) => [assign(b, v)]), None: () => [] }),
        ),
      ),
      action("fillOpt2", "opt2 を埋める", steps(assign(opt2, some(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a"]);
    expect(actionNamed(r, "both").steps.map((s) => s.kind)).toEqual(["assign"]);
    expect(names(r.module.actions)).toEqual(["both"]);
  });

  it("錐の中の変数を変えない分岐でも、ガードがあれば match を残し、その変数を加える", () => {
    const m = moduleOf([
      action(
        "both",
        "a を増やし、opt2 が Some でなければ拒否する",
        steps(
          assign(a, a.add(int(1))),
          stepMatchOption(opt2, { Some: () => [], None: () => [guard(a.lt(int(0)))] }),
        ),
      ),
      action("fillOpt2", "opt2 を埋める", steps(assign(opt2, some(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "opt2"]);
    expect(actionNamed(r, "both").steps.map((s) => s.kind)).toEqual(["assign", "match"]);
  });

  it("到達確認の式から錐を計算する", () => {
    const m = moduleOf([
      action("stepC", "c を増やす", steps(assign(c, c.add(int(1))))),
      incA,
    ]);
    const r = reduced(m, targetOf([], ["reachC"]));
    expect(keptVars(r)).toEqual(["c"]);
    expect(names(r.module.actions)).toEqual(["stepC"]);
    expect(names(r.module.reaches)).toEqual(["reachC"]);
    expect(r.module.invariants).toEqual([]);
  });

  it("複数の対象の錐は、それぞれの錐の和になる", () => {
    const m = moduleOf([action("stepC", "c を増やす", steps(assign(c, c.add(int(1))))), incA]);
    const r = reduced(m, targetOf(["onlyA"], ["reachC"]));
    expect(keptVars(r)).toEqual(["a", "c"]);
  });
});

describe("影響錐: 関数と定数", () => {
  it("関数の中で使う定数と、関数が呼ぶ関数を残す", () => {
    const m = moduleOf([incA]);
    const r = reduced(m, targetOf(["viaFn"]));
    expect(names(r.module.fns)).toEqual(["bump", "outer"]);
    expect(names(r.module.consts)).toEqual(["limit"]);
    expect(r.removed.fns).toEqual(["unusedFn", "alt", "abstracted"].map(ident));
  });

  it("アクションの式から呼ぶ関数に渡す変数を、錐に加える", () => {
    const m = moduleOf([
      action("viaFn", "関数の結果を a に入れる", steps(assign(a, outer.call(b)))),
      action("stepB", "b を増やす", steps(assign(b, b.add(int(1))))),
    ]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(keptVars(r)).toEqual(["a", "b"]);
    expect(names(r.module.fns)).toEqual(["bump", "outer"]);
  });

  it("関数の抽象の本体が呼ぶ関数と定数を残す", () => {
    const m = moduleOf([action("viaAbstract", "抽象のある関数の結果を a に入れる", steps(assign(a, abstracted.call(b))))]);
    const r = reduced(m, targetOf(["onlyA"]));
    expect(names(r.module.fns)).toEqual(["alt", "abstracted"]);
    expect(names(r.module.consts)).toEqual(["altLimit"]);
    expect(r.module.fnAbstractions.map((x) => x.fn)).toEqual(["abstracted"]);
  });
});

describe("影響錐: 錐の外だけを除く", () => {
  const m = moduleOf([
    action(
      "mixed",
      "a を増やし、使われない選択と束縛を持つ",
      pick("x", choices, () =>
      pick("empty", noChoices, () =>
      pick("fromPool", pool, () =>
      bind("unusedLet", d.add(unusedConst), () =>
        steps(assign(a, a.add(limit))))))),
    ),
    action("onlyD", "d だけを変える", steps(assign(d, unusedFn.call(d)))),
  ]);
  const r = reduced(m, targetOf(["onlyA"]));

  it("錐の外の変数を変えるアクションと、その定数と関数を除く", () => {
    expect(names(r.module.actions)).toEqual(["mixed"]);
    expect(names(r.module.consts)).toEqual(["limit", "noChoices"]);
    expect(names(r.module.fns)).toEqual([]);
  });

  it("使われず、空でないことが定数から分かる選択と、使われない束縛を除く", () => {
    const binds = actionNamed(r, "mixed").binds.map((x) => x.name);
    expect(binds).not.toContain("x");
    expect(binds).not.toContain("unusedLet");
  });

  it("使われなくても、空かもしれない選択を残し、その式の変数を錐に加える", () => {
    const binds = actionNamed(r, "mixed").binds.map((x) => x.name);
    expect(binds).toEqual(["empty", "fromPool"]);
    expect(keptVars(r)).toEqual(["a", "pool"]);
  });

  it("元のモジュールを変えない", () => {
    const before = JSON.stringify(m);
    reduced(m, targetOf(["onlyA"]));
    expect(JSON.stringify(m)).toBe(before);
  });

  it("縮約した結果は静的検査を通り、Quint を生成できる", () => {
    const checked = check(r.module);
    expect(checked.ok ? [] : checked.error).toEqual([]);
    expect(emitQuint(r.module).ok).toBe(true);
  });

  it("縮約をもう一度行っても変わらない", () => {
    const again = reduced(r.module, targetOf(["onlyA"]));
    expect(JSON.stringify(again.module)).toBe(JSON.stringify(r.module));
  });
});

describe("影響錐: 錐の中の変数を変えるアクションが無い場合", () => {
  const onlyD = action("onlyD", "d だけを変える", steps(assign(d, d.add(int(1)))));
  const stutterOf = (r: Reduction): readonly ActionDef[] => r.module.actions.filter((x) => x.steps.length === 0);

  it("錐の中の変数を変えないアクションを 1 つ補い、アクションが空にならない", () => {
    const r = reduced(moduleOf([onlyD]), targetOf(["onlyA"]));
    expect(r.module.actions).toHaveLength(1);
    expect(stutterOf(r)).toHaveLength(1);
    expect(r.removed.actions).toEqual(["onlyD"]);
  });

  it("補ったアクションを含めて、静的検査を通り、Quint の step が空にならない", () => {
    const r = reduced(moduleOf([onlyD]), targetOf(["onlyA"]));
    const checked = check(r.module);
    expect(checked.ok ? [] : checked.error).toEqual([]);
    const emitted = emitQuint(r.module);
    expect(emitted.ok ? emitted.value.source : "").not.toMatch(/action step = any \{\s*\}/u);
  });

  it("補ったアクションの名前は、元のアクションの名前と衝突しない", () => {
    const named = (n: string): ActionDef => action(n, "d だけを変える", steps(assign(d, d.add(int(1)))));
    const m = moduleOf([named("stutter"), named("stutter1")]);
    const r = reduced(m, targetOf(["onlyA"]));
    const added = stutterOf(r).map((x) => x.name);
    expect(added).toHaveLength(1);
    expect(m.actions.map((x) => x.name)).not.toContain(added[0]);
  });

  it("補ったアクションの名前は、状態変数、定数、不変条件、到達確認の名前とも衝突する名前を避ける", () => {
    const stutterVar = stateVar("stutter", intT);
    const stutterConst = constant("stutter1", intT, int(1), testConstraint("stutter1"));
    const m = defineModule({
      name: "names",
    ...testProvenance,
      types: [],
      externs: [],
      consts: [stutterConst],
      fns: [],
      vars: [stutterVar, d],
      init: steps(initial(stutterVar, int(0)), initial(d, int(0))),
      actions: [onlyD],
      invariants: [
        invariant("stutter2", testConstraint("stutter2"), stutterVar.le(stutterConst)),
        invariant("stutter3", testConstraint("stutter3"), stutterVar.le(int(5))),
      ],
      reaches: [reach("stutter4", "stutter を読む", stutterVar.gt(int(1)))],
      typeAbstractions: [],
      fnAbstractions: [],
      scopes: [],
    });
    const r = reduced(m, targetOf(["stutter2", "stutter3"], ["stutter4"]));
    const added = stutterOf(r).map((x) => x.name);
    expect(added).toEqual(["stutter5"]);
    const checked = check(r.module);
    expect(checked.ok ? [] : checked.error).toEqual([]);
  });

  it("補ったアクションがあっても、縮約をもう一度行っても変わらない", () => {
    const r = reduced(moduleOf([onlyD]), targetOf(["onlyA"]));
    expect(JSON.stringify(reduced(r.module, targetOf(["onlyA"])).module)).toBe(JSON.stringify(r.module));
  });

  it("錐の中の変数を変えるアクションがあれば、アクションを補わない", () => {
    const r = reduced(moduleOf([onlyD, incA]), targetOf(["onlyA"]));
    expect(names(r.module.actions)).toEqual(["incA"]);
  });
});

describe("影響錐: 対象の指定", () => {
  it("存在しない不変条件と到達確認を拒否する", () => {
    const m = moduleOf([incA]);
    expect(Cone.reduce(m, targetOf(["missing"]))).toEqual({ ok: false, error: { kind: "unknownInvariant", name: "missing" } });
    expect(Cone.reduce(m, targetOf([], ["missing"]))).toEqual({ ok: false, error: { kind: "unknownReach", name: "missing" } });
  });

  it("状態変数を読まない式を拒否する", () => {
    const m = defineModule({
      name: "constantOnly",
    ...testProvenance,
      types: [],
      externs: [],
      consts: [],
      fns: [],
      vars: [a],
      init: { binds: [], steps: [initial(a, int(0))] },
      actions: [incA],
      invariants: [invariant("trivial", testConstraint("trivial"), int(1).le(int(2)))],
      reaches: [],
      typeAbstractions: [],
      fnAbstractions: [],
      scopes: [],
    });
    expect(Cone.reduce(m, targetOf(["trivial"]))).toEqual({ ok: false, error: { kind: "emptyCone" } });
  });
});

describe("影響錐: セッションのモデル", () => {
  const checked = must(check(sessionModule));

  it("すべての検査範囲と対象で、縮約した結果が閉じていて、静的検査を通り、再縮約しても変わらない", () => {
    for (const scope of sessionModule.scopes) {
      const scoped = applyScope(checked, scope);
      const targets = [
        ...scope.invariants.map((i) => targetOf([i])),
        ...scope.reaches.map((r) => targetOf([], [r])),
      ];
      for (const target of targets) {
        const r = reduced(scoped, target);
        const label = `${scope.name} ${[...target.invariants, ...target.reaches].join("、")}`;
        const cone = new Set(r.vars);
        const defs = Definitions.of(r.module);
        for (const act of r.module.actions) {
          const reads = Definitions.uses(defs, [...stepExprs(act.steps), ...act.binds.map(bindingExpr)]).vars;
          expect([...reads].filter((v) => !cone.has(v)), `${label} ${act.name}`).toEqual([]);
        }
        const formulas = [...r.module.invariants.map((i) => i.formula), ...r.module.reaches.map((x) => x.formula)];
        expect([...Definitions.uses(defs, formulas).vars].filter((v) => !cone.has(v)), label).toEqual([]);
        const rechecked = check(r.module, { coverage: false });
        expect(rechecked.ok ? [] : rechecked.error, label).toEqual([]);
        expect(emitQuint(r.module).ok, label).toBe(true);
        expect(JSON.stringify(reduced(r.module, target).module), label).toBe(JSON.stringify(r.module));
      }
    }
  });
});

describe("影響錐: 制約の式", () => {
  const gate = fn1({ name: "gate", summary: "上限以下か判定する" }, ["n", intT], boolT, (n) => constraint(testConstraint("gate"), n.le(limit)));
  const constrained = defineModule({
    name: "constrained",
    ...testProvenance,
    types: [],
    externs: [],
    consts: [limit, unusedConst],
    fns: [gate],
    vars: [a, b, d],
    init: steps(initial(a, int(0)), initial(b, int(0)), initial(d, int(0))),
    actions: [
      action("incA", "a を増やす", steps(assign(a, a.add(int(1))))),
      action("incB", "b を増やす", steps(assign(b, b.add(int(1))))),
      action("incD", "d を増やす", steps(assign(d, d.add(int(1))))),
    ],
    invariants: [
      invariant("readsB", testConstraint("readsB"), constraint(testConstraint("readsBInside"), b.ge(int(0)))),
      invariant("readsAViaFn", testConstraint("readsAViaFn"), gate.call(a)),
    ],
    reaches: [],
    typeAbstractions: [],
    fnAbstractions: [],
    scopes: [],
  });

  it("制約の中の式が読む状態変数だけを錐に含める", () => {
    const r = reduced(constrained, targetOf(["readsB"]));
    expect(keptVars(r)).toEqual(["b"]);
    expect(names(r.module.actions)).toEqual(["incB"]);
  });

  it("制約を持つ関数が読む定数と関数を残し、制約の式は縮約の前後で変わらない", () => {
    const r = reduced(constrained, targetOf(["readsAViaFn"]));
    expect(keptVars(r)).toEqual(["a"]);
    expect(names(r.module.consts)).toEqual(["limit"]);
    expect(names(r.module.fns)).toEqual(["gate"]);
    expect(JSON.stringify(r.module.fns)).toBe(JSON.stringify(constrained.fns));
    const checked = check(r.module, { coverage: false });
    expect(checked.ok ? [] : checked.error).toEqual([]);
  });

  it("縮約した結果の Quint は、制約の式を中の式として出力する", () => {
    const r = reduced(constrained, targetOf(["readsAViaFn"]));
    const emitted = emitQuint(r.module);
    expect(emitted.ok && emitted.value.source).toContain("pure def gate(n: int): bool = (n <= limit)");
  });
});
