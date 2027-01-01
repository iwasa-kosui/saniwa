import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import { analyzeJudgement } from "../src/check/judgement.ts";
import { requirementCoverage } from "../src/check/provenance.ts";
import {
  abstractFn1,
  abstractInteger,
  action,
  all,
  applies,
  arm,
  assign,
  because,
  bool,
  boolT,
  constant,
  constraint,
  defineDocument,
  defineDuration,
  defineEnum,
  defineModule,
  defineSum,
  defineRequirement,
  err,
  fn1,
  fn2,
  guard,
  ifElse,
  initial,
  int,
  intT,
  invariant,
  letIn,
  matchResult,
  notApplied,
  numberedAnchors,
  ok,
  optionOf,
  reach,
  resultOf,
  some,
  stateVar,
  stepMatchOption,
  stepMatchResult,
  steps,
  unaddressed,
  unitT,
} from "../src/dsl/core.ts";
import type { ConstraintSpec, FnSpec, IntD, RequirementHandle, X } from "../src/dsl/core.ts";
import { collectConstraints } from "../src/ir/constraints.ts";
import type { ActionStep, Module } from "../src/ir/ir.ts";
import { Requirement } from "../src/ir/provenance.ts";
import type { Keyword, Subject } from "../src/ir/provenance.ts";
import { buildTrace, renderTraceMarkdown } from "../src/trace/trace.ts";
import { testConstraint, testProvenance, testRequirement } from "./fixtures/provenance.ts";

type ModuleSpec = Parameters<typeof defineModule>[0];

const kindsOf = (m: Module): readonly CheckErrorKind[] => {
  const r = check(m);
  return r.ok ? [] : r.error.map((e) => e.kind);
};

const messagesOf = (m: Module): readonly string[] => {
  const r = check(m);
  return r.ok ? [] : r.error.map((e) => e.message);
};

const x = stateVar("x", intT);
const Fail = defineEnum("Fail", ["Bad"]);
const Why = defineEnum("Why", ["Bad"], { failureReason: true });
const fnSpec = (name: string): FnSpec => ({ name, summary: name });

const probe = (fns: ModuleSpec["fns"], extra: Partial<ModuleSpec> = {}): Module =>
  defineModule({
    name: "probe",
    ...testProvenance,
    types: [Fail, Why],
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

const doc = defineDocument({
  id: "test-doc",
  title: "試験用の文書",
  version: "試験",
  url: "https://example.test/doc",
  sections: numberedAnchors,
  keywordNotice: { section: "1", url: "https://example.test/doc#notation", quote: "試験用の宣言", quoteVerified: true },
});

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

const specFor = (name: string, requirement: ReturnType<typeof requirementOf>): ConstraintSpec => ({
  id: `test/${name}`,
  title: name,
  basis: [applies(requirement)],
});

describe("trace は、静的検査と同じ関数で制約の適用の有無を計算する", () => {
  const opMust = requirementOf("op/must", { level: "MUST NOT", subject: "OP" });
  const shared = specFor("shared", opMust);
  const withShared = (extra: Partial<ModuleSpec>): Module =>
    probe([], {
      requirements: [testRequirement, opMust],
      notApplied: [notApplied(testRequirement, "RP が主体のため")],
      invariants: [invariant("opInv", specFor("op-invariant", opMust), x.ge(int(0)))],
      ...extra,
    });
  const bothSites = withShared({
    init: steps(initial(x, ifElse(constraint(shared, bool(true)), int(0), int(0)))),
    actions: [action("advance", "advance", steps(guard(constraint(shared, x.ge(int(0)))), assign(x, x.add(int(1)))))],
  });
  const initOnly = withShared({ init: steps(initial(x, ifElse(constraint(shared, bool(true)), int(0), int(0)))) });

  it("同じ制約が初期状態とアクションの両方にあれば、静的検査も trace も適用していると数える", () => {
    expect(kindsOf(bothSites)).toEqual([]);
    const trace = buildTrace(bothSites, []);
    expect(trace.constraints.find((c) => c.id === "test/shared")?.applied).toBe(true);
    const r = trace.requirements.find((y) => y.id === "test-doc/op/must");
    expect(r?.constraints).toEqual(["test/shared"]);
    expect(r?.notCountedConstraints).toEqual([]);
  });

  it("初期状態だけにある制約は、静的検査も trace も適用していると数えない", () => {
    expect(kindsOf(initOnly)).toContain("unaddressedRequirement");
    const trace = buildTrace(initOnly, []);
    expect(trace.constraints.find((c) => c.id === "test/shared")?.applied).toBe(false);
    const r = trace.requirements.find((y) => y.id === "test-doc/op/must");
    expect(r?.constraints).toEqual([]);
    expect(r?.notCountedConstraints).toEqual(["test/shared"]);
  });

  it("trace の要求ごとの制約と不変条件は、静的検査が使う requirementCoverage と同じ結果になる", () => {
    for (const m of [bothSites, initOnly, sessionModule]) {
      const uses = collectConstraints(m);
      const trace = buildTrace(m, []);
      for (const r of trace.requirements) {
        const covered = requirementCoverage(uses, r.id);
        expect(r.constraints, r.id).toEqual([...new Set(covered.constraints.map((u) => u.meta.id))].sort());
        expect(r.invariants, r.id).toEqual([...new Set(covered.invariants.map((u) => u.meta.id))].sort());
      }
    }
  });
});

describe("参照済みとみなす制約は、適用する制約と不変条件だけにする", () => {
  const other = requirementOf("other/must", { level: "MUST", subject: "RP" });
  const otherSpec = specFor("other", other);
  const withOther = (extra: Partial<ModuleSpec>): Module =>
    probe([], { requirements: [testRequirement, other], ...extra });
  const Span = defineDuration("Span", {});
  const plain = fn1(fnSpec("plain"), ["n", intT], intT, (n) => n);

  it("到達確認の式の中だけから参照される要求を、参照されていないものとして拒否する", () => {
    const m = withOther({ reaches: [reach("reachX", "到達", constraint(otherSpec, x.ge(int(0))))] });
    expect(kindsOf(m)).toContain("unreferencedRequirement");
  });

  it("初期状態の式の中だけから参照される要求を、参照されていないものとして拒否する", () => {
    const m = withOther({ init: steps(initial(x, ifElse(constraint(otherSpec, bool(true)), int(0), int(1)))) });
    expect(kindsOf(m)).toContain("unreferencedRequirement");
  });

  it("関数の抽象だけから参照される要求を、参照されていないものとして拒否する", () => {
    const abstraction = abstractFn1(plain, ["範囲外"], otherSpec, (n) => n);
    expect(kindsOf(withOther({ fns: [plain], fnAbstractions: [abstraction] }))).toContain("unreferencedRequirement");
  });

  it("型の抽象だけから参照される要求を、参照されていないものとして拒否する", () => {
    const m = withOther({ types: [Fail, Why, Span], typeAbstractions: [abstractInteger(Span, ["範囲外"], otherSpec)] });
    expect(kindsOf(m)).toContain("unreferencedRequirement");
  });

  it("適用する制約か不変条件から参照される要求は、参照済みとみなす", () => {
    const rule = fn1(fnSpec("rule"), ["n", intT], boolT, (n) => constraint(otherSpec, n.gt(int(1))));
    expect(kindsOf(withOther({ fns: [rule], publicFns: [rule] }))).toEqual([]);
    const inv = withOther({ invariants: [invariant("inv", testConstraint("inv"), x.ge(int(0))), invariant("otherInv", otherSpec, x.ge(int(0)))] });
    expect(kindsOf(inv)).toEqual([]);
  });

  it("適用しない要求の一覧は、適用する制約と不変条件が参照するときだけ古いものとして拒否する", () => {
    const listed = [notApplied(other, "RP が主体のため")];
    const reached = withOther({ notApplied: listed, reaches: [reach("reachX", "到達", constraint(otherSpec, x.ge(int(0))))] });
    expect(kindsOf(reached)).toEqual([]);
    const initial0 = withOther({ notApplied: listed, init: steps(initial(x, ifElse(constraint(otherSpec, bool(true)), int(0), int(1)))) });
    expect(kindsOf(initial0)).toEqual([]);
    const rule = fn1(fnSpec("rule"), ["n", intT], boolT, (n) => constraint(otherSpec, n.gt(int(1))));
    expect(kindsOf(withOther({ notApplied: listed, fns: [rule], publicFns: [rule] }))).toContain("unreferencedRequirement");
  });
});

describe("箇条書きの前の文は、検査の対象になる項目が1つ以上あるときだけ、個別の検査を免れる", () => {
  const lead = requirementOf("list/lead", { level: "MUST", subject: "OP", quote: "The server MUST:" });
  const itemOp = requirementOf("list/item-op", { level: "語なし", subject: "OP", leadIn: lead });
  const itemRp = requirementOf("list/item-rp", { level: "語なし", subject: "RP", leadIn: lead });
  const itemUser = requirementOf("list/item-user", { level: "語なし", subject: "利用者", leadIn: lead });
  const withList = (items: readonly (typeof lead)[], extra: Partial<ModuleSpec> = {}): Module =>
    probe([], { requirements: [testRequirement, lead, ...items], ...extra });
  const needs = (m: Module, r: typeof lead): boolean => Requirement.needsAddressing(m.requirements, r.def);
  const lacks = (m: Module, r: typeof lead): boolean => {
    const result = check(m);
    return !result.ok && result.error.some((e) => e.kind === "unaddressedRequirement" && e.location.includes(r.def.id));
  };

  it("項目の主体がすべて OP でないとき、前の文を個別に検査する", () => {
    const m = withList([itemRp, itemUser], { notApplied: [notApplied(itemRp, "RP が主体のため"), notApplied(itemUser, "利用者が主体のため")] });
    expect(needs(m, lead)).toBe(true);
    expect(needs(m, itemRp)).toBe(false);
    expect(kindsOf(m)).toContain("unaddressedRequirement");
    expect(lacks(m, lead)).toBe(true);
  });

  it("項目の主体がすべて OP でないとき、前の文を理由つきで未対応の一覧に載せられる", () => {
    const m = withList([itemRp], {
      notApplied: [notApplied(itemRp, "RP が主体のため")],
      unaddressed: [unaddressed(lead, "制約と不変条件", "理由")],
    });
    expect(kindsOf(m)).toEqual([]);
  });

  it("検査の対象になる項目が1つでもあれば、前の文を個別には検査せず、その項目を検査する", () => {
    const m = withList([itemOp, itemRp], { notApplied: [notApplied(itemRp, "RP が主体のため")] });
    expect(needs(m, lead)).toBe(false);
    expect(needs(m, itemOp)).toBe(true);
    expect(lacks(m, lead)).toBe(false);
    expect(lacks(m, itemOp)).toBe(true);
  });

  it("項目が登録されていないとき、前の文を個別に検査する", () => {
    expect(needs(withList([]), lead)).toBe(true);
  });

  it("前の文の主体が OP でなくても、OP が主体の項目を検査する", () => {
    const rpLead = requirementOf("list/rp-lead", { level: "MUST", subject: "RP" });
    const opItem = requirementOf("list/rp-item", { level: "語なし", subject: "OP", leadIn: rpLead });
    const m = probe([], { requirements: [testRequirement, rpLead, opItem] });
    expect(needs(m, rpLead)).toBe(false);
    expect(needs(m, opItem)).toBe(true);
  });

  it("項目の連鎖でも、検査の対象になる項目が末端にあれば、途中の項目と前の文は個別に検査しない", () => {
    const mid = requirementOf("list/mid", { level: "語なし", subject: "RP", leadIn: lead });
    const leaf = requirementOf("list/leaf", { level: "語なし", subject: "OP", leadIn: mid });
    const m = withList([mid, leaf]);
    expect(needs(m, lead)).toBe(false);
    expect(needs(m, leaf)).toBe(true);
    const rpLeaf = requirementOf("list/leaf-rp", { level: "語なし", subject: "RP", leadIn: mid });
    expect(needs(withList([mid, rpLeaf]), lead)).toBe(true);
  });

  it("trace は、項目で検査する前の文にだけ、検査を項目に任せると書く", () => {
    const delegated = withList([itemOp], { unaddressed: [unaddressed(itemOp, "制約と不変条件", "理由")] });
    expect(renderTraceMarkdown(buildTrace(delegated, []))).toContain("この要求自体の検査は、各項目で行う");
    const own = withList([itemRp], {
      notApplied: [notApplied(itemRp, "RP が主体のため")],
      unaddressed: [unaddressed(lead, "制約と不変条件", "理由")],
    });
    expect(renderTraceMarkdown(buildTrace(own, []))).not.toContain("この要求自体の検査は、各項目で行う");
  });

  it("項目がすべて検査の対象外で、前の文も対象外なら、前の文を参照されていない要求として拒否する", () => {
    const rpLead = requirementOf("list/rp-lead-only", { level: "MUST", subject: "RP" });
    const rpItem = requirementOf("list/rp-lead-item", { level: "語なし", subject: "RP", leadIn: rpLead });
    const rp = probe([], { requirements: [testRequirement, rpLead, rpItem], notApplied: [notApplied(rpItem, "RP が主体のため")] });
    expect(kindsOf(rp)).toContain("unreferencedRequirement");
    expect(check(rp).ok).toBe(false);
    const shouldLead = requirementOf("list/should-lead", { level: "SHOULD", subject: "OP" });
    const shouldItem = requirementOf("list/should-item", { level: "語なし", subject: "OP", leadIn: shouldLead });
    const should = probe([], {
      requirements: [testRequirement, shouldLead, shouldItem],
      notApplied: [notApplied(shouldItem, "SHOULD のため")],
    });
    expect(kindsOf(should)).toContain("unreferencedRequirement");
    const listed = probe([], {
      requirements: [testRequirement, shouldLead, shouldItem],
      notApplied: [notApplied(shouldLead, "SHOULD のため"), notApplied(shouldItem, "SHOULD のため")],
    });
    expect(kindsOf(listed)).toEqual([]);
  });

  it("項目を検査する前の文は、参照されていなくても、参照されていない要求として拒否しない", () => {
    const m = withList([itemOp, itemRp], { notApplied: [notApplied(itemRp, "RP が主体のため")], unaddressed: [unaddressed(itemOp, "制約と不変条件", "理由")] });
    expect(kindsOf(m)).toEqual([]);
  });

  it("モデルの前の文は、規格の箇条書きのすべての項目を登録している", () => {
    const itemsOf = (id: string): number => sessionModule.requirements.filter((r) => r.statement.leadIn === id).length;
    expect(itemsOf("rfc6749/token-request/lead-in")).toBe(5);
    expect(itemsOf("oidc-core/token-request/validate")).toBe(6);
  });
});

describe("失敗の受け渡しは、引数か match の束縛まで辿れるときだけとする", () => {
  const guarded = <R>(body: () => X<R>): X<R> => letIn("g", constraint(testConstraint("g"), bool(true)), body);
  const newFailure = "失敗の作成が、その失敗を直接決める条件か分岐に根拠を持っていません";
  const problemsOf = (m: Module): readonly string[] => analyzeJudgement(m).problems.map((p) => p.message);

  it("失敗の値に let で名前を付けてから使っても、新しい失敗とみなす", () => {
    const named = fn1(fnSpec("named"), ["n", intT], resultOf(intT, Fail), () =>
      guarded(() => letIn("e", Fail.of("Bad"), (e) => err(intT, e))));
    expect(problemsOf(probe([named]))).toContain(newFailure);
    expect(kindsOf(probe([named]))).toContain("hiddenJudgement");
    const direct = fn1(fnSpec("direct"), ["n", intT], resultOf(intT, Fail), () => guarded(() => err(intT, Fail.of("Bad"))));
    expect(problemsOf(probe([direct]))).toContain(newFailure);
  });

  it("名前を付けた値が Some や変数の入れ子でも、新しい失敗とみなす", () => {
    const named = fn1(fnSpec("namedSome"), ["n", intT], optionOf(Why), (n) =>
      letIn("g", constraint(testConstraint("g"), n.gt(int(1))), () => letIn("w", Why.of("Bad"), (w) => some(w))));
    expect(problemsOf(probe([named]))).toContain(newFailure);
    const chained = fn1(fnSpec("chained"), ["n", intT], resultOf(intT, Fail), () =>
      guarded(() => letIn("a", Fail.of("Bad"), (a) => letIn("b", a, (b) => err(intT, b)))));
    expect(problemsOf(probe([chained]))).toContain(newFailure);
  });

  it("定数の失敗を返すことは、新しい失敗とみなす", () => {
    const bad = constant("badK", Fail, Fail.of("Bad"), testConstraint("bad-k"));
    const useConst = fn1(fnSpec("useConst"), ["n", intT], resultOf(intT, Fail), () => guarded(() => err(intT, bad)));
    expect(problemsOf(probe([useConst], { consts: [bad] }))).toContain(newFailure);
    const viaLet = fn1(fnSpec("viaLet"), ["n", intT], resultOf(intT, Fail), () =>
      guarded(() => letIn("c", bad, (c) => err(intT, c))));
    expect(problemsOf(probe([viaLet], { consts: [bad] }))).toContain(newFailure);
  });

  it("引数の失敗は、そのまま返しても let で名前を付けても、受け渡しとして通す", () => {
    const direct = fn2(fnSpec("relay"), ["n", intT], ["e", Fail], resultOf(intT, Fail), (_, e) => guarded(() => err(intT, e)));
    expect(kindsOf(probe([direct]))).toEqual([]);
    const named = fn2(fnSpec("relayNamed"), ["n", intT], ["e", Fail], resultOf(intT, Fail), (_, e) =>
      guarded(() => letIn("a", e, (a) => letIn("b", a, (b) => err(intT, b)))));
    expect(kindsOf(probe([named]))).toEqual([]);
  });

  it("失敗の理由の値を引数に渡して受け渡しの関数を通しても、渡した側で新しい失敗とみなす", () => {
    const relay = fn2(fnSpec("relayReason"), ["n", intT], ["e", Why], resultOf(intT, Why), (_, e) => guarded(() => err(intT, e)));
    const launder = (reason: "literal" | "param") =>
      fn2(fnSpec("launder"), ["n", intT], ["w", Why], resultOf(intT, Why), (n, w) =>
        guarded(() => relay.call(n, reason === "literal" ? Why.of("Bad") : w)));
    expect(kindsOf(probe([relay, launder("param")]))).toEqual([]);
    expect(problemsOf(probe([relay, launder("literal")]))).toContain(newFailure);
    const Reasoned = defineSum("Reasoned", { A: unitT }, { failureReason: true });
    const relaySum = fn2(fnSpec("relaySum"), ["n", intT], ["e", Reasoned], resultOf(intT, Reasoned), (_, e) => guarded(() => err(intT, e)));
    const launderSum = fn1(fnSpec("launderSum"), ["n", intT], resultOf(intT, Reasoned), (n) =>
      guarded(() => relaySum.call(n, Reasoned.of("A"))));
    expect(problemsOf(probe([relaySum, launderSum], { types: [Fail, Why, Reasoned] }))).toContain(newFailure);
  });

  it("失敗の理由の値との比較は、制約の中なら新しい失敗とみなさない", () => {
    const compare = fn2(fnSpec("compareReason"), ["n", intT], ["w", Why], boolT, (_, w) =>
      constraint(testConstraint("compare-reason"), w.eq(Why.of("Bad"))));
    expect(kindsOf(probe([compare]))).toEqual([]);
  });

  it("match の束縛の失敗は、そのまま返しても let で名前を付けても、受け渡しとして通す", () => {
    const relay = fn1(fnSpec("relayArm"), ["r", resultOf(intT, Fail)], resultOf(intT, Fail), (r) =>
      guarded(() =>
        matchResult(r, {
          Ok: arm("v", (v) => ok(v, Fail)),
          Err: arm("e", (e) => letIn("c", e, (c) => err(intT, c))),
        })));
    expect(problemsOf(probe([relay]))).not.toContain(newFailure);
  });

  it("match の腕が、受け取った失敗を捨てて別の値の err を返すなら、受け渡しとみなさない", () => {
    const swap = (relay: boolean) =>
      fn2(fnSpec("swap"), ["r", resultOf(intT, Fail)], ["other", Fail], resultOf(intT, Fail), (r, other) =>
        guarded(() =>
          matchResult(r, {
            Ok: arm("v", (v) => ok(v.add(int(1)), Fail)),
            Err: relay ? arm("e", (e) => err(intT, e)) : arm("e", () => err(intT, other)),
          })));
    expect(kindsOf(probe([swap(true)]))).toEqual([]);
    expect(problemsOf(probe([swap(false)]))).toContain(
      "値の種類で結果を選ぶ match が、match 全体にも、制約で決まらない腕にも根拠を持っていません",
    );
  });

  it("制約でない真偽の定数を条件にしても、失敗を決める根拠とはみなさない", () => {
    const literal = fn1(fnSpec("literal"), ["n", intT], resultOf(intT, Fail), (n) =>
      guarded(() => ifElse(bool(true), err(intT, Fail.of("Bad")), ok(n, Fail))));
    expect(problemsOf(probe([literal]))).toContain(newFailure);
    const conjunction = fn1(fnSpec("conjunction"), ["n", intT], resultOf(intT, Fail), (n) =>
      ifElse(
        all(constraint(testConstraint("first"), n.gt(int(1))), constraint(testConstraint("second"), n.gt(int(2)))),
        err(intT, Fail.of("Bad")),
        ok(n, Fail),
      ));
    expect(kindsOf(probe([conjunction]))).toEqual([]);
  });
});

describe("アクションの match の腕に付けた根拠", () => {
  const opt = stateVar("opt", optionOf(intT));
  const res = stateVar("res", resultOf(intT, Fail));
  const spec = testConstraint("arm");

  it("束縛の有る腕に根拠を付けた場合は、型で受け付けない", () => {
    type StepSome = Parameters<typeof stepMatchOption<IntD>>[1]["Some"];
    type JustifiedArm = ReturnType<typeof because<IntD, readonly ActionStep[]>>;
    const rejected: JustifiedArm extends StepSome ? false : true = true;
    expect(rejected).toBe(true);
  });

  it("型を通り抜けた根拠は、束縛の有る腕でも無い腕でも、構築時に拒否する", () => {
    const loose = (cases: Record<string, unknown>) => Object.assign(JSON.parse("{}"), cases);
    const justifiedArm = loose({ Some: because(spec, arm("v", () => [])), None: () => [] });
    expect(() => stepMatchOption(opt, justifiedArm)).toThrow("アクションの腕には根拠を付けられません");
    const justifiedThunk = loose({ Some: arm("v", () => []), None: because(spec, () => []) });
    expect(() => stepMatchOption(opt, justifiedThunk)).toThrow("アクションの腕には根拠を付けられません");
    const justifiedErr = loose({ Ok: () => [], Err: because(spec, arm("e", () => [])) });
    expect(() => stepMatchResult(res, justifiedErr)).toThrow("アクションの腕には根拠を付けられません");
  });

  it("根拠の無い腕は、これまでどおり構築できる", () => {
    const step = stepMatchOption(opt, { Some: arm("v", (v) => [assign(x, v)]), None: () => [] });
    expect(step.kind).toBe("match");
  });
});

describe("生成物の整合", () => {
  it("モデルの trace が、適用していると数える制約は、制約の一覧の applied と一致する", () => {
    const trace = buildTrace(sessionModule, []);
    const applied = new Set(trace.constraints.filter((c) => c.applied).map((c) => c.id));
    for (const r of trace.requirements) for (const id of r.constraints) expect(applied.has(id), `${r.id} ${id}`).toBe(true);
    for (const r of trace.requirements) for (const id of r.notCountedConstraints) expect(applied.has(id), `${r.id} ${id}`).toBe(false);
  });

  it("モデルは、検査に通る", () => {
    expect(messagesOf(sessionModule)).toEqual([]);
  });
});
