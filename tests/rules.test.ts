import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import {
  applies,
  boolT,
  constraint,
  defineEnum,
  defineModule,
  defineRequirement,
  defineRuleKit,
  err,
  fn1,
  ifElse,
  initial,
  int,
  intT,
  invariant,
  ok,
  resultOf,
  ruleFn2,
  ruleGate,
  stateVar,
  steps,
} from "../src/dsl/core.ts";
import type { ConstraintSpec, FnSpec } from "../src/dsl/core.ts";
import { evaluateRuleSet, Findings } from "../src/eval/findings.ts";
import { referenceExterns } from "../src/eval/eval.ts";
import type { Module, RuleDecl, RuleSetDef } from "../src/ir/ir.ts";
import { ConstraintId, Ident } from "../src/ir/name.ts";
import { Requirement } from "../src/ir/provenance.ts";
import { generateQuint } from "../src/pipeline.ts";
import { buildTrace, renderTraceMarkdown } from "../src/trace/trace.ts";
import { testConstraint, testDocument, testProvenance, testRequirement } from "./fixtures/provenance.ts";

const kindsOf = (m: Module): readonly CheckErrorKind[] => {
  const r = check(m);
  return r.ok ? [] : r.error.map((e) => e.kind);
};

const ident = (s: string): Ident => {
  const r = Ident.parse(s);
  if (!r.ok) throw new Error(`名前が不正です: ${s}`);
  return r.value;
};

const shouldRequirement = defineRequirement({
  id: "test-doc/sample/should",
  title: "試験用の推奨",
  document: testDocument,
  section: "3",
  url: "https://example.test/doc#should",
  keyword: "SHOULD",
  quote: "試験用の推奨の引用",
  quoteVerified: true,
  subject: "RP",
  condition: "なし",
});

const Bad = defineEnum("Bad", ["Negative"]);
const kit = defineRuleKit("SampleRule", ["Readable", "Small", "Positive", "Precise", "Strictly"] as const, "SampleFindings");

const spec = (name: string, kind: "must" | "should"): ConstraintSpec => ({
  id: `test/${name}`,
  title: name,
  basis: [applies(kind === "must" ? testRequirement : shouldRequirement)],
});

const fnSpec = (name: string): FnSpec => ({ name, summary: name });

const interpret = fn1(fnSpec("interpret"), ["n", intT], resultOf(intT, Bad), (n) =>
  ifElse(constraint(spec("non-negative", "must"), n.ge(int(0))), ok(n, Bad), err(intT, Bad.of("Negative"))));

const sample = ruleFn2(
  fnSpec("sampleFindings"),
  kit,
  ["n", intT],
  ["strict", boolT],
  (n, strict) => ({
    rules: [
      {
        member: "Precise",
        constraint: spec("precise", "should"),
        field: "n",
        severity: "warning",
        holds: n.ge(int(-100)),
      },
    ],
    gate: ruleGate({
      member: "Readable",
      constraint: spec("readable", "must"),
      field: "n",
      value: interpret.call(n),
      rules: (value) => [
        { member: "Small", constraint: spec("small", "must"), field: "n", severity: "violation", appliesWhen: strict, holds: value.lt(int(10)) },
        { member: "Positive", constraint: spec("positive", "must"), field: "n", severity: "violation", holds: value.gt(int(0)) },
        { member: "Strictly", constraint: spec("strictly", "should"), field: "n", severity: "warning", appliesWhen: strict, holds: value.lt(int(100)) },
      ],
    }),
  }),
);

const x = stateVar("x", intT);

const sampleModule = (extra: Partial<Parameters<typeof defineModule>[0]> = {}): Module =>
  defineModule({
    name: "sample",
    ...testProvenance,
    requirements: [testRequirement, shouldRequirement],
    types: [Bad, ...kit.types],
    externs: [],
    consts: [],
    fns: [interpret, sample],
    publicFns: [sample],
    ruleSets: [sample],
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

const run = (m: Module, n: number, strict: boolean) => {
  const r = evaluateRuleSet(m, referenceExterns, "sampleFindings", [n, strict]);
  if (!r.ok) throw new Error(r.error.message);
  return {
    violations: r.value.violations.map((v) => v.replace("test/", "")),
    warnings: r.value.warnings.map((v) => v.replace("test/", "")),
    unevaluated: r.value.unevaluated.map((v) => v.replace("test/", "")),
  };
};

describe("違反をすべて集める書き方", () => {
  const m = sampleModule();

  it("静的検査を通り、Quint を生成できる", () => {
    expect(kindsOf(m)).toEqual([]);
    const g = generateQuint(m);
    expect(g.ok).toBe(true);
    if (g.ok) {
      expect(g.value.source).toContain("type SampleRule = | SampleRule_Readable | SampleRule_Small | SampleRule_Positive | SampleRule_Precise | SampleRule_Strictly");
      expect(g.value.source).toContain("type SampleFindings = { violations: Set[SampleRule], warnings: Set[SampleRule], unevaluated: Set[SampleRule] }");
      expect(g.value.source).toContain("pure def sampleFindings(n: int, strict: bool): SampleFindings");
    }
  });

  it("成り立たない制約をすべて集める。空なら適合とする", () => {
    expect(run(m, 5, true)).toEqual({ violations: [], warnings: [], unevaluated: [] });
    const f = evaluateRuleSet(m, referenceExterns, "sampleFindings", [5, true]);
    expect(f.ok && Findings.conforms(f.value)).toBe(true);
    expect(run(m, 50, true).violations).toEqual(["small"]);
    expect(run(m, 0, true).violations).toEqual(["positive"]);
    expect(run(m, 0, false).violations).toEqual(["positive"]);
  });

  it("複数の違反が同時にあれば、すべて集める", () => {
    const f = evaluateRuleSet(m, referenceExterns, "sampleFindings", [-1, true]);
    expect(f.ok && Findings.conforms(f.value)).toBe(false);
    expect(run(m, 0, true)).toEqual({ violations: ["positive"], warnings: [], unevaluated: [] });
    const both = run(m, 5000, true);
    expect(both.violations).toEqual(["small"]);
    expect(both.warnings).toEqual(["strictly"]);
  });

  it("適用されない制約は、違反にしない", () => {
    expect(run(m, 50, false)).toEqual({ violations: [], warnings: [], unevaluated: [] });
    expect(run(m, 5000, false)).toEqual({ violations: [], warnings: [], unevaluated: [] });
    expect(run(m, 500, true)).toEqual({ violations: ["small"], warnings: ["strictly"], unevaluated: [] });
  });

  it("推奨に反する制約は、違反と区別した警告として集める", () => {
    const f = evaluateRuleSet(m, referenceExterns, "sampleFindings", [500, true]);
    expect(f.ok && f.value.warnings).toEqual(["test/strictly"]);
    expect(f.ok && Findings.conforms(f.value)).toBe(false);
    const warningOnly = evaluateRuleSet(m, referenceExterns, "sampleFindings", [5, false]);
    expect(warningOnly.ok && Findings.conforms(warningOnly.value)).toBe(true);
    expect(run(m, -5000, false).warnings).toEqual(["precise"]);
  });

  it("前提の規則が成り立たなければ、後続の規則を評価できないものとして集め、成立にも違反にもしない", () => {
    expect(run(m, -1, true)).toEqual({ violations: ["readable"], warnings: [], unevaluated: ["positive", "small", "strictly"] });
  });

  it("前提の規則が成り立たなくても、適用されない後続の規則は、評価できないものにしない", () => {
    expect(run(m, -1, false)).toEqual({ violations: ["readable"], warnings: [], unevaluated: ["positive"] });
  });

  it("前提に依存しない規則は、前提が成り立たなくても評価する", () => {
    expect(run(m, -5000, true)).toEqual({
      violations: ["readable"],
      warnings: ["precise"],
      unevaluated: ["positive", "small", "strictly"],
    });
  });
});

describe("違反と警告の宣言の静的検査", () => {
  const withRules = (f: (rs: RuleSetDef) => RuleSetDef): Module => {
    const base = sampleModule();
    return { ...base, ruleSets: base.ruleSets.map(f) };
  };
  const withRule = (member: string, f: (r: RuleDecl) => RuleDecl): Module =>
    withRules((rs) => ({ ...rs, rules: rs.rules.map((r) => (r.member === member ? f(r) : r)) }));

  it("必須の要求を根拠にする規則を、警告にすると失敗する", () => {
    expect(kindsOf(withRule("Small", (r) => ({ ...r, severity: "warning" })))).toContain("invalidRule");
    expect(kindsOf(withRule("Precise", (r) => ({ ...r, severity: "violation" })))).toEqual([]);
  });

  it("推奨の要求だけを根拠にする規則は、警告にできる", () => {
    expect(kindsOf(sampleModule())).toEqual([]);
    expect(sampleModule().ruleSets[0]?.rules.filter((r) => r.severity === "warning").map((r) => r.member)).toEqual(["Precise", "Strictly"]);
  });

  it("規則の強さから、違反か警告かを自動では決めない", () => {
    const should = sampleModule().ruleSets[0]?.rules.find((r) => r.member === "Strictly");
    expect(should?.severity).toBe("warning");
    const flipped = withRule("Strictly", (r) => ({ ...r, severity: "violation" }));
    expect(kindsOf(flipped)).toEqual([]);
  });

  it("前提の規則を警告にすると失敗する", () => {
    expect(kindsOf(withRule("Readable", (r) => ({ ...r, severity: "warning" })))).toContain("invalidRule");
  });

  it("関数の本体が使っていない制約を持つ規則を拒否する", () => {
    const other = ConstraintId.parse("test/other");
    if (!other.ok) throw new Error("識別子が不正です");
    const m = withRule("Small", (r) => ({ ...r, constraint: { ...r.constraint, id: other.value } }));
    expect(kindsOf(m)).toContain("invalidRule");
  });

  it("列挙の値に対応する規則が無ければ拒否する", () => {
    const m = withRules((rs) => ({ ...rs, rules: rs.rules.filter((r) => r.member !== "Positive") }));
    expect(kindsOf(m)).toContain("invalidRule");
  });

  it("列挙に無い値の規則と、重複した規則を拒否する", () => {
    const dup = withRules((rs) => ({ ...rs, rules: [...rs.rules, ...rs.rules.slice(0, 1)] }));
    expect(kindsOf(dup)).toContain("duplicateName");
    const absent = withRules((rs) => ({ ...rs, fn: ident("missingFn") }));
    expect(kindsOf(absent)).toContain("undefinedReference");
  });

  it("公開する関数が無ければ拒否する", () => {
    const base = sampleModule();
    expect(kindsOf({ ...base, publicFns: [...base.publicFns, ident("nothing")] })).toContain("undefinedReference");
  });

  it("セッションのモデルの規則は、すべて静的検査を通り、警告は推奨の要求だけを根拠にする", () => {
    expect(kindsOf(sessionModule)).toEqual([]);
    const warnings = sessionModule.ruleSets.flatMap((rs) => rs.rules).filter((r) => r.severity === "warning");
    expect(warnings.map((r) => r.member)).toEqual(["NativeLocalhostWarned", "ClientSecretPostWarned", "SymmetricSecretWarned"]);
    for (const w of warnings) {
      const obligations = w.constraint.basis.flatMap((b) => {
        const r = b.kind === "requirement" ? sessionModule.requirements.find((x) => x.id === b.id) : undefined;
        return r === undefined ? [] : [Requirement.effectiveObligation(sessionModule.requirements, r)];
      });
      expect(obligations, w.member).toContain("推奨");
    }
  });
});

describe("根拠の静的検査と trace が、規則の中の制約も扱う", () => {
  const m = sampleModule();

  it("規則の中の制約を、適用する制約に数え、違反か警告かと対象の項目を trace に出す", () => {
    const trace = buildTrace(m, []);
    const small = trace.constraints.find((c) => c.id === "test/small");
    expect(small).toMatchObject({ applied: true, rule: { function: "sampleFindings", member: "Small", severity: "violation", field: "n", gated: true } });
    expect(trace.constraints.find((c) => c.id === "test/precise")).toMatchObject({ applied: true, rule: { severity: "warning", gated: false } });
    expect(trace.constraints.find((c) => c.id === "test/readable")).toMatchObject({ kind: "match", rule: { member: "Readable", gated: false } });
    expect(trace.ruleSets).toHaveLength(1);
    expect(trace.ruleSets[0]).toMatchObject({ function: "sampleFindings", gate: "Readable", ids: "SampleRule", findings: "SampleFindings" });
    expect(trace.ruleSets[0]?.rules.map((r) => r.member)).toEqual(["Precise", "Readable", "Small", "Positive", "Strictly"]);
    expect(trace.requirements.find((r) => r.id === "test-doc/sample/should")?.constraints).toEqual(["test/precise", "test/strictly"]);
  });

  it("規則の中の制約の根拠を、要求ごとの対応にも出す", () => {
    const md = renderTraceMarkdown(buildTrace(m, []));
    expect(md).toContain("## 違反と警告を集める規則");
    expect(md).toContain("### sampleFindings");
    expect(md).toContain("test/precise precise [Precise、対象の項目 n、警告]");
    expect(md).toContain("[Small、対象の項目 n、違反、前提に依存]");
  });

  it("公開する関数を宣言しなければ、規則の中の制約は適用する制約に数えず、数えなくなった制約として出す", () => {
    const hidden = sampleModule({ publicFns: [] });
    const trace = buildTrace(hidden, []);
    expect(trace.publicFunctions).toEqual([]);
    expect(trace.constraints.find((c) => c.id === "test/small")?.applied).toBe(false);
    expect(trace.uncountedConstraints.map((c) => c.id)).toEqual(
      ["test/non-negative", "test/positive", "test/precise", "test/readable", "test/small", "test/strictly"],
    );
    expect(trace.uncountedConstraints.find((c) => c.id === "test/small")?.host).toBe("関数 sampleFindings");
    expect(renderTraceMarkdown(trace)).toContain("- 数えなくなった制約:");
  });

  it("公開する関数を宣言すれば、その関数と、その先の関数の中の制約を数える", () => {
    const trace = buildTrace(m, []);
    expect(trace.publicFunctions).toEqual(["sampleFindings"]);
    expect(trace.uncountedConstraints).toEqual([]);
    expect(trace.constraints.find((c) => c.id === "test/non-negative")?.applied).toBe(true);
  });
});
