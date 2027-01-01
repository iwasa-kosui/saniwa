import { describe, expect, it } from "vitest";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import { analyzeJudgement } from "../src/check/judgement.ts";
import {
  abstractFn1,
  action,
  assign,
  because,
  bool,
  boolT,
  constant,
  constraint,
  defineDocument,
  defineEnum,
  defineModule,
  defineRequirement,
  defineSum,
  err,
  fn1,
  fn2,
  guard,
  ifElse,
  initial,
  int,
  intT,
  invariant,
  matchEnum,
  matchOption,
  matchResult,
  matchSum,
  notApplied,
  numberedAnchors,
  none,
  ok,
  optionOf,
  reach,
  resultOf,
  setLit,
  setOf,
  some,
  stateVar,
  steps,
  unaddressed,
  unitT,
  arm,
} from "../src/dsl/core.ts";
import type { ConstraintSpec, FnSpec, RequirementHandle } from "../src/dsl/core.ts";
import type { Module } from "../src/ir/ir.ts";
import { RequirementId } from "../src/ir/name.ts";
import type { Keyword, Subject } from "../src/ir/provenance.ts";
import { buildTrace, renderTraceMarkdown } from "../src/trace/trace.ts";
import { testConstraint, testProvenance, testRequirement } from "./fixtures/provenance.ts";

const kindsOf = (m: Module): readonly CheckErrorKind[] => {
  const r = check(m);
  return r.ok ? [] : r.error.map((e) => e.kind);
};

const x = stateVar("x", intT);
const Fail = defineEnum("Fail", ["Bad"]);
const Why = defineEnum("Why", ["Bad"], { failureReason: true });
const Mode = defineEnum("Mode", ["A", "B"]);
const Verdict = defineSum("Verdict", { Accepted: unitT, Rejected: unitT }, { failures: ["Rejected"] });
const fnSpec = (name: string): FnSpec => ({ name, summary: name });

type ModuleSpec = Parameters<typeof defineModule>[0];

const probe = (fns: ModuleSpec["fns"], extra: Partial<ModuleSpec> = {}): Module =>
  defineModule({
    name: "probe",
    ...testProvenance,
    types: [Fail, Why, Mode, Verdict],
    externs: [],
    consts: [],
    fns,
    vars: [x],
    init: steps(initial(x, int(0))),
    actions: [],
    invariants: [invariant("inv", testConstraint("inv"), x.ge(int(0)))],
    reaches: [],
    typeAbstractions: [],
    fnAbstractions: [],
    scopes: [],
    ...extra,
  });

const docSpec = {
  id: "test-doc",
  title: "試験用の文書",
  version: "試験",
  url: "https://example.test/doc",
  sections: numberedAnchors,
  keywordNotice: { section: "1", url: "https://example.test/doc#notation", quote: "試験用の宣言", quoteVerified: true },
} as const;
const doc = defineDocument(docSpec);
const idOf = (text: string): RequirementId => {
  const parsed = RequirementId.parse(text);
  if (!parsed.ok) throw new Error(`識別子が不正です: ${text}`);
  return parsed.value;
};
type RequirementOverrides = {
  readonly level?: Keyword;
  readonly subject?: Subject;
  readonly quote?: string;
  readonly leadIn?: RequirementHandle;
};
const requirementOf = (id: string, { level = "MUST", subject = "RP", quote = "試験用の引用", leadIn }: RequirementOverrides = {}) =>
  defineRequirement({
    id: `test-doc/${id}`,
    title: "試験用の要求",
    source: doc.section("2"),
    statement: {
      level,
      quote,
      verified: true,
      ...(leadIn === undefined ? {} : { leadIn }),
    },
    applicability: { subject, condition: "なし" },
  });

describe("制約を見つけた場所", () => {
  const opMust = requirementOf("op/must", { level: "MUST NOT", subject: "OP" });
  const opSpec = (id: string): ConstraintSpec => ({ id: `test/${id}`, title: id, basis: [{ kind: "requirement", id: opMust.def.id, treatment: { kind: "asRequired" } }] });
  const withOp = (extra: Partial<ModuleSpec>): Module =>
    probe([], { requirements: [testRequirement, opMust], notApplied: [notApplied(testRequirement, "RP が主体のため")], ...extra });
  const lacksConstraint = unaddressed(opMust, "制約", "理由");
  const invariantOf = (name: string, formula = x.ge(int(0))) => invariant(name, opSpec(`${name.toLowerCase()}-invariant`), formula);

  it("規則にある制約は、適用する制約に数える", () => {
    const rule = fn1({ name: "rule", summary: "rule" }, ["n", intT], boolT, (n) => constraint(opSpec("rule"), n.gt(int(1))));
    expect(kindsOf(withOp({ fns: [rule], publicFns: [rule], invariants: [invariantOf("opInv")] }))).toEqual([]);
    expect(kindsOf(withOp({ fns: [rule], publicFns: [rule], invariants: [invariantOf("opInv")], unaddressed: [lacksConstraint] }))).toContain("unaddressedRequirement");
  });

  it("どこからも呼ばれない関数の中の制約は、適用する制約に数えない", () => {
    const rule = fn1({ name: "rule", summary: "rule" }, ["n", intT], boolT, (n) => constraint(opSpec("rule"), n.gt(int(1))));
    expect(kindsOf(withOp({ fns: [rule], invariants: [invariantOf("opInv")], unaddressed: [lacksConstraint] }))).toEqual([]);
    expect(kindsOf(withOp({ fns: [rule], invariants: [invariantOf("opInv")] }))).toContain("unaddressedRequirement");
  });

  it("アクション、定数、不変条件から呼ばれる関数と、その先の関数の中の制約は、適用する制約に数える", () => {
    const inner = fn1({ name: "inner", summary: "inner" }, ["n", intT], boolT, (n) => constraint(opSpec("inner"), n.gt(int(1))));
    const outer = fn1({ name: "outer", summary: "outer" }, ["n", intT], boolT, (n) => inner.call(n));
    const viaAction = action("act", "act", steps(guard(outer.call(int(1))), assign(x, int(1))));
    expect(kindsOf(withOp({ fns: [inner, outer], actions: [viaAction], invariants: [invariantOf("opInv")] }))).toEqual([]);
    const viaInvariant = invariantOf("callsOuter", outer.call(x));
    expect(kindsOf(withOp({ fns: [inner, outer], invariants: [viaInvariant] }))).toEqual([]);
  });

  it("不変条件の式の中にある制約は、適用する制約に数えない", () => {
    const m = withOp({ invariants: [invariantOf("opInv", constraint(opSpec("in-invariant"), x.ge(int(0))))], unaddressed: [lacksConstraint] });
    expect(kindsOf(m)).toEqual([]);
  });

  it("到達確認の式の中にある制約は、適用する制約に数えない", () => {
    const m = withOp({
      invariants: [invariantOf("opInv")],
      reaches: [reach("reachX", "到達", constraint(opSpec("in-reach"), x.ge(int(0))))],
      unaddressed: [lacksConstraint],
    });
    expect(kindsOf(m)).toEqual([]);
  });

  it("初期状態の中にある制約は、適用する制約に数えない", () => {
    const m = withOp({
      invariants: [invariantOf("opInv")],
      init: steps(initial(x, ifElse(constraint(opSpec("in-init"), bool(true)), int(0), int(1)))),
      unaddressed: [lacksConstraint],
    });
    expect(kindsOf(m)).toEqual([]);
  });

  it("Quint 用の抽象の本体にある制約は、適用する制約に数えない", () => {
    const plain = fn1(fnSpec("plain"), ["n", intT], intT, (n) => n);
    const abstraction = abstractFn1(plain, ["範囲外"], testConstraint("abstraction"), (n) =>
      ifElse(constraint(opSpec("in-abstraction"), n.gt(int(0))), n, int(0)));
    const m = withOp({ fns: [plain], fnAbstractions: [abstraction], invariants: [invariantOf("opInv")], unaddressed: [lacksConstraint] });
    expect(kindsOf(m)).toEqual([]);
  });

  it("trace は、適用とみなさない制約を、適用する制約と別に出力する", () => {
    const m = withOp({
      invariants: [invariantOf("opInv", constraint(opSpec("in-invariant"), x.ge(int(0))))],
      unaddressed: [lacksConstraint],
    });
    const r = buildTrace(m, []).requirements.find((y) => y.id === "test-doc/op/must");
    expect(r?.constraints).toEqual([]);
    expect(r?.notCountedConstraints).toEqual(["test/in-invariant"]);
    expect(renderTraceMarkdown(buildTrace(m, []))).toContain("適用とみなさない制約");
  });

  it("定数にある制約は、適用する制約に数える", () => {
    const k = constant("k", intT, int(1), opSpec("const"));
    expect(kindsOf(withOp({ consts: [k], invariants: [invariantOf("opInv")] }))).toEqual([]);
  });
});

describe("主体が明示されていない必須の要求", () => {
  const unstated = requirementOf("unstated/must", { level: "MUST", subject: "明示なし" });
  const description = requirementOf("unstated/description", { level: "語なし", subject: "明示なし" });

  it("対応が無ければ拒否し、理由つきで未対応の一覧に載せれば通す", () => {
    expect(kindsOf(probe([], { requirements: [testRequirement, unstated] }))).toContain("unaddressedRequirement");
    expect(kindsOf(probe([], { requirements: [testRequirement, unstated], unaddressed: [unaddressed(unstated, "制約と不変条件", "理由")] }))).toEqual([]);
  });

  it("原文の主体は書き換えず、語なしの要求は未対応の検査の対象にしない", () => {
    expect(unstated.def.applicability.subject).toBe("明示なし");
    expect(kindsOf(probe([], { requirements: [testRequirement, description], notApplied: [notApplied(description, "叙述である")] }))).toEqual([]);
  });
});

describe("箇条書きの項目に掛かる強さ", () => {
  const lead = requirementOf("list/lead", { level: "MUST", subject: "OP", quote: "The server MUST:" });
  const item = requirementOf("list/item", { level: "語なし", subject: "OP", quote: "check the thing", leadIn: lead });
  const withList = (extra: Partial<ModuleSpec> = {}): Module =>
    probe([], { requirements: [testRequirement, lead, item], ...extra });

  it("項目は必須の要求として扱い、元の文自体の検査は項目に任せる", () => {
    const kinds = kindsOf(withList());
    expect(kinds).toContain("unaddressedRequirement");
    const messages = (() => {
      const r = check(withList());
      return r.ok ? [] : r.error.map((e) => e.location);
    })();
    expect(messages.some((l) => l.includes("test-doc/list/item"))).toBe(true);
    expect(messages.some((l) => l.includes("test-doc/list/lead"))).toBe(false);
    expect(kindsOf(withList({ unaddressed: [unaddressed(item, "制約と不変条件", "理由")] }))).toEqual([]);
  });

  it("存在しない参照を拒否する", () => {
    const dangling = requirementOf("list/dangling", { level: "語なし", leadIn: lead });
    const broken = { def: { ...dangling.def, statement: { ...dangling.def.statement, leadIn: idOf("test-doc/list/missing") } } };
    expect(kindsOf(probe([], { requirements: [testRequirement, broken], notApplied: [notApplied(broken, "理由")] }))).toContain("undefinedReference");
  });

  it("参照の循環を拒否する", () => {
    const a = { def: { ...item.def, id: idOf("test-doc/cycle/a"), statement: { ...item.def.statement, leadIn: idOf("test-doc/cycle/b") } } };
    const b = { def: { ...item.def, id: idOf("test-doc/cycle/b"), statement: { ...item.def.statement, leadIn: idOf("test-doc/cycle/a") } } };
    const m = probe([], { requirements: [testRequirement, a, b], notApplied: [notApplied(a, "理由"), notApplied(b, "理由")] });
    const r = check(m);
    expect(r.ok ? [] : r.error.map((e) => e.message)).toContain("強さが掛かる元の要求の参照が循環しています");
  });

  it("項目自体が強さの語を持つなら拒否する", () => {
    const own = requirementOf("list/own", { level: "SHOULD", subject: "OP", leadIn: lead });
    expect(kindsOf(probe([], { requirements: [testRequirement, lead, own], unaddressed: [] }))).toContain("invalidSource");
  });

  it("trace は項目自体の語と、掛かる元の文の両方を出力する", () => {
    const trace = buildTrace(withList({ unaddressed: [unaddressed(item, "制約と不変条件", "理由")] }), []);
    const r = trace.requirements.find((y) => y.id === "test-doc/list/item");
    expect(r).toMatchObject({ keyword: "語なし", obligation: "必須", leadIn: { id: "test-doc/list/lead", keyword: "MUST", quote: "The server MUST:" } });
    expect(trace.requirements.find((y) => y.id === "test-doc/list/lead")?.items).toEqual(["test-doc/list/item"]);
    const md = renderTraceMarkdown(trace);
    expect(md).toContain("強さが掛かる元の文");
    expect(md).toContain("この項目自体の語: 語なし");
  });
});

describe("参照されない要求", () => {
  const lonely = requirementOf("lonely/must", { level: "MUST", subject: "RP" });

  it("制約からも未対応の一覧からも参照されない要求を拒否する", () => {
    expect(kindsOf(probe([], { requirements: [testRequirement, lonely] }))).toContain("unreferencedRequirement");
  });

  it("適用しない理由を書けば残せる", () => {
    expect(kindsOf(probe([], { requirements: [testRequirement, lonely], notApplied: [notApplied(lonely, "RP が主体のため")] }))).toEqual([]);
  });

  it("適用しない理由が空なら拒否する", () => {
    expect(kindsOf(probe([], { requirements: [testRequirement, lonely], notApplied: [notApplied(lonely, " ")] }))).toContain("missingReason");
  });

  it("制約が参照している要求を、適用しない要求の一覧に残したままなら拒否する", () => {
    expect(kindsOf(probe([], { notApplied: [notApplied(testRequirement, "理由")] }))).toContain("unreferencedRequirement");
  });

  it("OP が主体で必須の要求は、適用しない要求の一覧に載せられない", () => {
    const opMust = requirementOf("lonely/op", { level: "MUST", subject: "OP" });
    expect(kindsOf(probe([], { requirements: [testRequirement, opMust], notApplied: [notApplied(opMust, "理由")] }))).toContain("invalidSource");
  });

  it("trace に適用しない要求とその理由を出力する", () => {
    const trace = buildTrace(probe([], { requirements: [testRequirement, lonely], notApplied: [notApplied(lonely, "RP が主体のため")] }), []);
    expect(trace.notApplied).toEqual([{ requirement: "test-doc/lonely/must", reason: "RP が主体のため" }]);
    expect(renderTraceMarkdown(trace)).toContain("適用しない。理由: RP が主体のため");
  });
});

describe("失敗を作る式への根拠", () => {
  it("直和型の失敗の構成子を、型の宣言に従って失敗を作る式として扱う", () => {
    const bare = fn1(fnSpec("bare"), ["n", intT], Verdict, () => Verdict.of("Rejected"));
    expect(kindsOf(probe([bare]))).toContain("hiddenJudgement");
    const accepted = fn1(fnSpec("accepted"), ["n", intT], Verdict, () => Verdict.of("Accepted"));
    expect(analyzeJudgement(probe([accepted])).problems.map((p) => p.message)).not.toContain(
      "失敗の作成が、その失敗を直接決める条件か分岐に根拠を持っていません",
    );
    const guarded = fn1(fnSpec("guarded"), ["n", intT], Verdict, (n) =>
      ifElse(constraint(testConstraint("guarded"), n.gt(int(1))), Verdict.of("Rejected"), Verdict.of("Accepted")));
    expect(kindsOf(probe([guarded]))).toEqual([]);
  });

  it("失敗の構成子の名前からは推測しない", () => {
    const Named = defineSum("Named", { Failed: unitT, Fine: unitT });
    const named = fn1(fnSpec("named"), ["n", intT], Named, () => Named.of("Failed"));
    expect(analyzeJudgement(probe([named], { types: [Fail, Why, Mode, Verdict, Named] })).problems).toEqual([]);
  });

  it("理由を返す Option の Some を、失敗を作る式として扱う", () => {
    const bare = fn1(fnSpec("reason"), ["n", intT], optionOf(Why), () => some(Why.of("Bad")));
    expect(kindsOf(probe([bare]))).toContain("hiddenJudgement");
    const guarded = fn1(fnSpec("reasonGuarded"), ["n", intT], optionOf(Why), (n) =>
      ifElse(constraint(testConstraint("reason"), n.gt(int(1))), some(Why.of("Bad")), none(Why)));
    expect(kindsOf(probe([guarded]))).toEqual([]);
  });

  it("外側の条件が制約を含んでも、内側の match の腕の失敗は許さない", () => {
    const nested = (arms: "none" | "whole" | "oneArm" | "bothArms") =>
      fn2(
        fnSpec("nested"),
        ["n", intT],
        ["mode", Mode],
        resultOf(intT, Fail),
        (n, mode) =>
          ifElse(
            constraint(testConstraint("outer"), n.gt(int(1))),
            matchEnum(
              mode,
              arms === "oneArm" || arms === "bothArms"
                ? {
                    A: because(testConstraint("armA"), () => err(intT, Fail.of("Bad"))),
                    B: arms === "bothArms" ? because(testConstraint("armB"), () => ok(n, Fail)) : () => ok(n, Fail),
                  }
                : { A: () => err(intT, Fail.of("Bad")), B: () => ok(n, Fail) },
              arms === "whole" ? testConstraint("whole") : undefined,
            ),
            ok(n, Fail),
          ),
      );
    expect(kindsOf(probe([nested("none")]))).toContain("hiddenJudgement");
    expect(kindsOf(probe([nested("whole")]))).toEqual([]);
    expect(kindsOf(probe([nested("bothArms")]))).toEqual([]);
    expect(kindsOf(probe([nested("oneArm")]))).toContain("hiddenJudgement");
  });

  it("外側の match の腕に根拠があっても、その中の別の match の腕の失敗は許さない", () => {
    const f = fn2(fnSpec("deep"), ["n", intT], ["mode", Mode], resultOf(intT, Fail), (n, mode) =>
      matchEnum(
        mode,
        {
          A: because(testConstraint("outerArm"), () =>
            matchEnum(mode, { A: () => err(intT, Fail.of("Bad")), B: () => ok(n, Fail) })),
          B: because(testConstraint("outerArmB"), () => ok(n, Fail)),
        },
      ));
    expect(kindsOf(probe([f]))).toContain("hiddenJudgement");
  });
});

describe("match による判断", () => {
  const Box = defineSum("Box", { Full: intT, Empty: unitT });
  const types = [Fail, Why, Mode, Verdict, Box];

  it("値を取り出すだけの match は、判断とみなさない", () => {
    const lift = fn1(fnSpec("lift"), ["opt", optionOf(intT)], optionOf(intT), (opt) =>
      matchOption(opt, { Some: arm("v", (v) => some(v)), None: () => none(intT) }));
    expect(analyzeJudgement(probe([lift], { types })).problems).toEqual([]);
    const empty = fn1(fnSpec("empty"), ["box", Box], setOf(intT), (box) =>
      matchSum(box, { Full: arm("v", () => setLit(intT)), Empty: () => setLit(intT) }));
    expect(analyzeJudgement(probe([empty], { types })).problems).toEqual([]);
  });

  it("異なる結果を選ぶ match は、根拠が無ければ拒否する", () => {
    const pick = fn1(fnSpec("pickBox"), ["opt", optionOf(intT)], setOf(intT), (opt) =>
      matchOption(opt, { Some: arm("v", (v) => setLit(intT, v)), None: () => setLit(intT) }));
    expect(kindsOf(probe([pick], { types }))).toContain("hiddenJudgement");
  });

  it("match 全体に根拠を付ければ通し、trace の制約にも出る", () => {
    const pick = fn1(fnSpec("pickBox"), ["opt", optionOf(intT)], setOf(intT), (opt) =>
      matchOption(opt, { Some: arm("v", (v) => setLit(intT, v)), None: () => setLit(intT) }, testConstraint("whole-match")));
    const m = probe([pick], { types, publicFns: [pick] });
    expect(kindsOf(m)).toEqual([]);
    expect(buildTrace(m, []).constraints.find((c) => c.id === "test/whole-match")).toMatchObject({ kind: "match", applied: true });
  });

  it("制約で決まらない腕が1つでも残れば拒否し、すべてに根拠を付ければ通す", () => {
    const inner = (both: boolean) =>
      fn1(fnSpec("pickArms"), ["opt", optionOf(intT)], setOf(intT), (opt) =>
        matchOption(opt, {
          Some: because(testConstraint("some-arm"), arm("v", (v) => setLit(intT, v))),
          None: both ? because(testConstraint("none-arm"), () => setLit(intT, int(0))) : () => setLit(intT, int(0)),
        }));
    expect(kindsOf(probe([inner(false)], { types }))).toContain("hiddenJudgement");
    expect(kindsOf(probe([inner(true)], { types }))).toEqual([]);
  });

  it("失敗をそのまま返す腕と、判断を持つ腕の1つだけからなる match は、続きの処理として通す", () => {
    const check1 = fn1(fnSpec("small"), ["n", intT], boolT, (n) => constraint(testConstraint("small"), n.lt(int(5))));
    const guard = fn1(fnSpec("guardResult"), ["r", resultOf(intT, Fail)], resultOf(intT, Fail), (r) =>
      matchResult(r, {
        Ok: arm("v", (v) => ifElse(check1.call(v), ok(v, Fail), err(intT, Fail.of("Bad")))),
        Err: arm("e", (e) => err(intT, e)),
      }));
    expect(kindsOf(probe([check1, guard], { types }))).toEqual([]);
  });

  it("制約の本体の中の match は、制約が根拠になる", () => {
    const covered = fn1(fnSpec("coveredMatch"), ["box", Box], boolT, (box) =>
      constraint(testConstraint("covered-match"), matchSum(box, { Full: arm("v", (v) => v.gt(int(1))), Empty: () => bool(false) })));
    expect(kindsOf(probe([covered], { types }))).toEqual([]);
  });
});
