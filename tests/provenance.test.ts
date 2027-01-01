import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { mutants } from "../models/session/mutants.ts";
import { sessionModule } from "../models/session/index.ts";
import { check } from "../src/check/check.ts";
import type { CheckErrorKind } from "../src/check/check.ts";
import { analyzeJudgement } from "../src/check/judgement.ts";
import { traceDir } from "../src/cli/paths.ts";
import {
  applies,
  bool,
  boolT,
  byDecision,
  constant,
  constraint,
  defineDecision,
  defineDocument,
  defineEnum,
  defineModule,
  demonstrates,
  defineRequirement,
  defineString,
  err,
  fn1,
  ifElse,
  initial,
  int,
  intT,
  invariant,
  listFilter,
  listLit,
  listOf,
  ModelDefinitionError,
  ok,
  partial,
  reach,
  resultOf,
  setLit,
  setOf,
  stateVar,
  steps,
  stricter,
  notApplied,
  numberedAnchors,
  unaddressed,
} from "../src/dsl/core.ts";
import type { FnSpec } from "../src/dsl/core.ts";
import type { Module } from "../src/ir/ir.ts";
import { keywords, Keyword, Requirement } from "../src/ir/provenance.ts";
import { generateQuint } from "../src/pipeline.ts";
import { buildTrace, renderTraceJson, renderTraceMarkdown } from "../src/trace/trace.ts";
import { testConstraint, testProvenance, testRequirement } from "./fixtures/provenance.ts";

const kindsOf = (m: Module): readonly CheckErrorKind[] => {
  const r = check(m);
  return r.ok ? [] : r.error.map((e) => e.kind);
};

const x = stateVar("x", intT);
const Fail = defineEnum("Fail", ["Bad"]);
const fnSpec = (name: string, exception?: string): FnSpec => (exception === undefined ? { name, summary: name } : { name, summary: name, exception });

const probe = (
  fns: readonly ReturnType<typeof fn1>[],
  extra: Partial<Parameters<typeof defineModule>[0]> = {},
): Module =>
  defineModule({
    name: "probe",
    ...testProvenance,
    types: [Fail],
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

describe("強さの語と強制の度合い", () => {
  it("強さの語から強制の度合いを導出する", () => {
    expect(keywords.map((k) => [k, Keyword.obligationOf(k)])).toEqual([
      ["MUST", "必須"],
      ["MUST NOT", "必須"],
      ["REQUIRED", "必須"],
      ["SHALL", "必須"],
      ["SHALL NOT", "必須"],
      ["SHOULD", "推奨"],
      ["SHOULD NOT", "推奨"],
      ["RECOMMENDED", "推奨"],
      ["NOT RECOMMENDED", "推奨"],
      ["MAY", "任意"],
      ["OPTIONAL", "任意"],
      ["語なし", "記述"],
    ]);
  });

  it("OP が主体か主体が明示されていない必須の要求だけが、未対応の検査の対象になる", () => {
    const op = (keyword: (typeof keywords)[number], subject: "OP" | "RP" | "明示なし" | "利用者") => ({
      ...testRequirement.def,
      statement: { ...testRequirement.def.statement, level: keyword },
      applicability: { ...testRequirement.def.applicability, subject },
    });
    const needs = (r: ReturnType<typeof op>) => Requirement.needsAddressing([r], r);
    expect(needs(op("MUST NOT", "OP"))).toBe(true);
    expect(needs(op("SHALL", "OP"))).toBe(true);
    expect(needs(op("SHOULD", "OP"))).toBe(false);
    expect(needs(op("MUST", "RP"))).toBe(false);
    expect(needs(op("MUST", "利用者"))).toBe(false);
    expect(needs(op("MUST", "明示なし"))).toBe(true);
    expect(needs(op("REQUIRED", "明示なし"))).toBe(true);
    expect(needs(op("語なし", "明示なし"))).toBe(false);
    expect(needs(op("MAY", "明示なし"))).toBe(false);
  });
});

describe("識別子", () => {
  it("要求の識別子は小文字の英数字、ハイフン、スラッシュで、文書の識別子から始まる", () => {
    const bad = (id: string) =>
      expect(() => defineRequirement({ ...reqSpec, id })).toThrow(ModelDefinitionError);
    bad("Upper/case");
    bad("no-slash");
    bad("test-doc/3.1.2.1/section-number");
    bad("test-doc//double");
  });

  it("文書の識別子から始まらない要求を静的検査で拒否する", () => {
    const wrong = defineRequirement({ ...reqSpec, id: "other-doc/sample/requirement" });
    expect(kindsOf(probe([], { requirements: [wrong] }))).toContain("invalidSource");
  });
});

const docSpec = {
  id: "test-doc",
  title: "試験用の文書",
  version: "試験",
  url: "https://example.test/doc",
  sections: numberedAnchors,
  keywordNotice: { section: "1", quote: "試験用の宣言", verified: true },
} as const;

const reqSpec = {
  id: "test-doc/sample/requirement",
  title: "試験用の要求",
  source: defineDocument(docSpec).section("2"),
  statement: {
    level: "MUST",
    quote: "試験用の引用 MUST",
    verified: true,
  },
  applicability: { subject: "RP", condition: "なし" },
} as const;

describe("静的検査: 出典の無い制約と理由の無い扱い", () => {
  const withInvariant = (basis: Parameters<typeof invariant>[1]): Module =>
    probe([], { invariants: [invariant("inv", basis, x.ge(int(0)))] });

  it("宣言されていない要求と設計判断を根拠にした制約を拒否する", () => {
    const stranger = defineRequirement({ ...reqSpec, id: "test-doc/stranger/requirement" });
    const missingDecision = defineDecision({ id: "saniwa/missing/decision", title: "未宣言", reason: "理由" });
    expect(kindsOf(withInvariant({ id: "test/inv", title: "inv", basis: [applies(stranger)] }))).toContain("undefinedReference");
    expect(kindsOf(withInvariant({ id: "test/inv", title: "inv", basis: [byDecision(missingDecision)] }))).toContain("undefinedReference");
  });

  it("根拠が空の制約を拒否する", () => {
    let first = true;
    const json: unknown = JSON.parse(
      JSON.stringify(sessionModule, (key, value: unknown) => {
        if (key === "basis" && first && Array.isArray(value)) {
          first = false;
          return [];
        }
        return value;
      }),
    );
    const isModule = (v: unknown): v is Module => typeof v === "object" && v !== null && "fns" in v;
    if (!isModule(json)) throw new Error("モジュールを復元できません");
    expect(kindsOf(json)).toContain("missingSource");
  });

  it("理由の無い厳格化と一部だけの適用を拒否する", () => {
    expect(kindsOf(withInvariant({ id: "test/inv", title: "inv", basis: [stricter(testRequirement, "  ")] }))).toContain("missingReason");
    expect(kindsOf(withInvariant({ id: "test/inv", title: "inv", basis: [partial(testRequirement, "")] }))).toContain("missingReason");
    expect(kindsOf(withInvariant({ id: "test/inv", title: "inv", basis: [stricter(testRequirement, "理由")] }))).toEqual([]);
  });

  it("理由の無い設計判断を拒否する", () => {
    const blank = defineDecision({ id: "saniwa/blank/reason", title: "理由なし", reason: "" });
    expect(kindsOf(probe([], { decisions: [blank] }))).toContain("missingReason");
  });

  it("制約を持たない型の制約と、根拠を持たない定数を拒否する", () => {
    const uri = sessionModule.types.map((t) => (t.kind === "uri" ? { kind: t.kind, name: t.name } : t));
    expect(kindsOf({ ...sessionModule, types: uri })).toContain("missingSource");
    const consts = sessionModule.consts.map((c) => (c.role === "fixed" ? { name: c.name, ty: c.ty, value: c.value, role: c.role } : c));
    expect(kindsOf({ ...sessionModule, consts })).toContain("missingSource");
  });

  it("制約の識別子の重複を拒否する", () => {
    const k = constant("k", intT, int(1), testConstraint("dup"));
    const m = probe([], { consts: [k], invariants: [invariant("inv", testConstraint("dup"), x.ge(int(0)))] });
    expect(kindsOf(m)).toContain("duplicateName");
  });
});

describe("静的検査: 補助関数に隠した判断", () => {
  const isBig = (body: "bare" | "constrained") =>
    fn1(fnSpec("isBig"), ["n", intT], boolT, (n) => (body === "bare" ? n.gt(int(3)) : constraint(testConstraint("big"), n.gt(int(3)))));

  it("真偽を返す関数が制約を含まなければ拒否し、制約で包めば通す", () => {
    expect(kindsOf(probe([isBig("bare")]))).toContain("hiddenJudgement");
    expect(kindsOf(probe([isBig("constrained")]))).toEqual([]);
  });

  it("制約の外の分岐の条件を拒否し、制約を呼ぶ条件は通す", () => {
    const bare = fn1(fnSpec("pick"), ["n", intT], intT, (n) => ifElse(n.gt(int(1)), int(1), int(2)));
    expect(kindsOf(probe([bare]))).toContain("hiddenJudgement");
    const viaCall = fn1(fnSpec("pickBig"), ["n", intT], intT, (n) => ifElse(isBig("constrained").call(n), int(1), int(2)));
    expect(kindsOf(probe([isBig("constrained"), viaCall]))).toEqual([]);
  });

  it("制約を持たない関数を呼ぶ条件を拒否する", () => {
    const viaBare = fn1(fnSpec("pickBare"), ["n", intT], intT, (n) => ifElse(isBig("bare").call(n), int(1), int(2)));
    const kinds = kindsOf(probe([isBig("bare"), viaBare]));
    expect(kinds).toContain("hiddenJudgement");
    const reported = analyzeJudgement(probe([isBig("bare"), viaBare])).problems.map((p) => p.fn);
    expect(reported).toContain("pickBare");
  });

  const Word = defineString("Word", { charset: "ascii", constraint: testConstraint("word-format") });
  const words = () => listLit(Word, Word.lit("openid"));
  const withWord = (f: ReturnType<typeof fn1>) => probe([f], { types: [Fail, Word] });
  const isOpenid = (body: "bare" | "constrained") => (word: ReturnType<typeof Word.lit>) =>
    body === "bare" ? word.eq(Word.lit("openid")) : constraint(testConstraint("openid"), word.eq(Word.lit("openid")));

  it("列の絞り込みは、述語の全体が制約なら通し、そうでなければ拒否する", () => {
    const narrowed = (body: "bare" | "constrained") =>
      fn1(fnSpec("narrow"), ["n", intT], listOf(Word), () => listFilter(words(), "word", isOpenid(body)));
    expect(kindsOf(withWord(narrowed("bare")))).toContain("hiddenJudgement");
    expect(kindsOf(withWord(narrowed("constrained")))).toEqual([]);
    const partly = fn1(fnSpec("narrowPartly"), ["n", intT], listOf(Word), () =>
      listFilter(words(), "word", (word) => isOpenid("constrained")(word).and(word.neq(Word.lit("profile")))));
    expect(kindsOf(withWord(partly))).toContain("hiddenJudgement");
  });

  it("集合の絞り込みは、述語の全体が制約なら通し、そうでなければ拒否する", () => {
    const narrowed = (body: "bare" | "constrained") =>
      fn1(fnSpec("narrowSet"), ["n", intT], setOf(Word), () => setLit(Word, Word.lit("openid")).filter("word", isOpenid(body)));
    expect(kindsOf(withWord(narrowed("bare")))).toContain("hiddenJudgement");
    expect(kindsOf(withWord(narrowed("constrained")))).toEqual([]);
  });

  it("失敗を作る関数を拒否し、制約を持つ分岐の中なら通す", () => {
    const bare = fn1(fnSpec("fail"), ["n", intT], resultOf(intT, Fail), () => err(intT, Fail.of("Bad")));
    expect(kindsOf(probe([bare]))).toContain("hiddenJudgement");
    const guarded = fn1(fnSpec("guard"), ["n", intT], resultOf(intT, Fail), (n) =>
      ifElse(constraint(testConstraint("guard"), n.gt(int(1))), err(intT, Fail.of("Bad")), ok(n, Fail)));
    expect(kindsOf(probe([guarded]))).toEqual([]);
  });

  it("値の変形だけの関数は判断を含まないものとして通す", () => {
    const shift = fn1(fnSpec("shift"), ["n", intT], intT, (n) => n.add(int(1)));
    expect(kindsOf(probe([shift]))).toEqual([]);
    expect(analyzeJudgement(probe([shift])).exceptions).toEqual([]);
  });

  it("判断を含む関数は、理由を宣言した例外としてだけ許し、一覧に出す", () => {
    const excepted = fn1(fnSpec("pickLoose", "値の対応表で、可否は決めない"), ["n", intT], intT, (n) =>
      ifElse(n.gt(int(1)), int(1), int(2)));
    const m = probe([excepted]);
    expect(kindsOf(m)).toEqual([]);
    expect(analyzeJudgement(m).exceptions.map((e) => [e.fn, e.reason])).toEqual([["pickLoose", "値の対応表で、可否は決めない"]]);
  });

  it("判断が無い関数への例外と、理由の無い例外を拒否する", () => {
    const stale = fn1(fnSpec("shiftLoose", "不要な例外"), ["n", intT], intT, (n) => n.add(int(1)));
    expect(kindsOf(probe([stale]))).toContain("hiddenJudgement");
    const blank = fn1(fnSpec("pickBlank", " "), ["n", intT], intT, (n) => ifElse(n.gt(int(1)), int(1), int(2)));
    expect(kindsOf(probe([blank]))).toContain("missingReason");
  });

  it("セッションのモデルの例外は、検査用の履歴と状態の分岐に限る", () => {
    expect(analyzeJudgement(sessionModule).exceptions.map((e) => e.fn).sort()).toEqual(["eventsOf", "issuanceOf"]);
  });
});

describe("静的検査: 未対応の必須の要求", () => {
  const opMust = defineRequirement({
    ...reqSpec,
    id: "test-doc/op/must",
    statement: { ...reqSpec.statement, level: "MUST NOT", quote: "試験用の引用 MUST NOT" },
    applicability: { ...reqSpec.applicability, subject: "OP" },
  });
  const opConstraint = { id: "test/op-constraint", title: "OP の制約", basis: [applies(opMust)] } as const;
  const opInvariant = invariant("opInv", { id: "test/op-invariant", title: "OP の不変条件", basis: [applies(opMust)] }, x.ge(int(0)));
  const withOp = (extra: Partial<Parameters<typeof defineModule>[0]>): Module =>
    probe([], { requirements: [testRequirement, opMust], ...extra });
  const covered = {
    consts: [constant("k", intT, int(1), opConstraint)],
    invariants: [opInvariant],
    notApplied: [notApplied(testRequirement, "RP が主体のため")],
  };

  it("適用する制約も確認する不変条件も無い要求を拒否する", () => {
    expect(kindsOf(withOp({}))).toContain("unaddressedRequirement");
  });

  it("制約だけ、不変条件だけが無い要求も拒否する", () => {
    expect(kindsOf(withOp({ consts: covered.consts }))).toContain("unaddressedRequirement");
    expect(kindsOf(withOp({ invariants: [opInvariant] }))).toContain("unaddressedRequirement");
  });

  it("理由つきで未対応の一覧に載せれば通す", () => {
    const listed = unaddressed(opMust, "制約と不変条件", "モデルに無い");
    expect(kindsOf(withOp({ unaddressed: [listed] }))).toEqual([]);
  });

  it("未対応の一覧の理由が空なら拒否する", () => {
    expect(kindsOf(withOp({ unaddressed: [unaddressed(opMust, "制約と不変条件", " ")] }))).toContain("missingReason");
  });

  it("未対応の一覧の内容が実際の欠けと異なれば拒否する", () => {
    const wrong = unaddressed(opMust, "不変条件", "理由");
    expect(kindsOf(withOp({ unaddressed: [wrong] }))).toContain("unaddressedRequirement");
  });

  it("対応が揃っているのに載せたままの一覧を拒否し、揃っていれば通す", () => {
    expect(kindsOf(withOp({ ...covered }))).toEqual([]);
    expect(kindsOf(withOp({ ...covered, unaddressed: [unaddressed(opMust, "制約", "理由")] }))).toContain("unaddressedRequirement");
  });

  it("到達確認を確認の手段として宣言すれば、不変条件が無くても通す", () => {
    const shown = reach("reachShown", "成功する", bool(true), [demonstrates(opMust, "成功できることで確認できる")]);
    expect(kindsOf(withOp({ consts: covered.consts, notApplied: covered.notApplied, reaches: [shown] }))).not.toContain("unaddressedRequirement");
    expect(kindsOf(withOp({ notApplied: covered.notApplied, reaches: [shown] }))).toContain("unaddressedRequirement");
  });

  it("到達確認で確認できる理由が空か、要求が宣言されていなければ拒否する", () => {
    const shown = (reason: string) => reach("reachShown", "成功する", bool(true), [demonstrates(opMust, reason)]);
    expect(kindsOf(withOp({ reaches: [shown(" ")] }))).toContain("missingReason");
    expect(kindsOf(probe([], { reaches: [shown("理由")] }))).toContain("undefinedReference");
  });

  it("OP が主体で必須ではない要求は、一覧に載せられない", () => {
    expect(kindsOf(probe([], { unaddressed: [unaddressed(testRequirement, "制約", "理由")] }))).toContain("invalidSource");
  });

  it("セッションのモデルは、未対応の一覧から1件外すと検査に失敗する", () => {
    const [, ...rest] = sessionModule.unaddressed;
    expect(kindsOf({ ...sessionModule, unaddressed: rest })).toContain("unaddressedRequirement");
  });

  it("未対応の一覧に載せた要求は、すべて OP が主体で必須の要求である", () => {
    for (const u of sessionModule.unaddressed) {
      const r = sessionModule.requirements.find((y) => y.id === u.requirement);
      expect(r !== undefined && Requirement.needsAddressing(sessionModule.requirements, r), u.requirement).toBe(true);
    }
  });
});

describe("セッションのモデルの要求", () => {
  const find = (id: string) => sessionModule.requirements.find((r) => r.id === id);

  it("強さと主体は取得したデータの値になっている", () => {
    expect(find("oidc-core/prompt-none/no-ui")?.statement.level).toBe("MUST NOT");
    expect(find("rfc6749/redirect-error/no-automatic-redirect")?.statement.level).toBe("MUST NOT");
    expect(find("rfc6749/redirect-endpoint/no-fragment")?.statement.level).toBe("MUST NOT");
    expect(find("rfc6749/error-response/error-code")?.statement.level).toBe("REQUIRED");
    expect(find("oidc-core/error-code/account-selection-required")?.statement.level).toBe("REQUIRED");
    expect(find("oidc-core/error-code/account-selection-required")?.applicability.subject).toBe("利用者");
    expect(find("oidc-core/prompt/unknown-value")?.statement.level).toBe("MAY");
    expect(find("oidc-prompt-create/prompt-create/no-combination")?.statement.level).toBe("RECOMMENDED");
    expect(find("rfc6749/redirect-error/inform-owner")?.statement.level).toBe("SHOULD");
  });

  it("1つの文に混ざっていた強さの異なる要求が分かれている", () => {
    expect(find("oidc-core/prompt-login/ask")?.statement.level).toBe("SHOULD");
    expect(find("oidc-core/prompt-login/error-if-cannot")?.statement.level).toBe("MUST");
    expect(find("oidc-core/auth-request/sub-positive-only")?.statement.level).toBe("MUST");
    expect(find("oidc-core/auth-request/sub-other-user")?.statement.level).toBe("MUST NOT");
    expect(find("rfc7636/code-challenge/bind-to-code")?.statement.level).toBe("MUST");
    expect(find("rfc7636/code-challenge/no-expose")?.statement.level).toBe("MUST NOT");
  });

  it("引用は原文を取得して照合したものだけで、RFC 8252 と Dynamic Client Registration の要求を含む", () => {
    expect(sessionModule.requirements.every((r) => r.statement.verified)).toBe(true);
    expect(sessionModule.requirements.filter((r) => r.source.document === "rfc8252")).toHaveLength(17);
    expect(sessionModule.requirements.filter((r) => r.source.document === "oidc-dcr")).toHaveLength(9);
    expect(sessionModule.requirements.filter((r) => r.id === "rfc9700/redirect-uri/no-http")).toHaveLength(1);
    expect(sessionModule.documents.map((d) => d.id).sort()).toEqual([
      "oauth-cimd",
      "oidc-core",
      "oidc-dcr",
      "oidc-discovery",
      "oidc-prompt-create",
      "owasp-asvs",
      "rfc10017",
      "rfc3986",
      "rfc6265",
      "rfc6749",
      "rfc6750",
      "rfc7591",
      "rfc7636",
      "rfc8252",
      "rfc8414",
      "rfc9110",
      "rfc9207",
      "rfc9470",
      "rfc9700",
    ]);
  });

  it("強さの語の解釈の宣言を持つ文書は、すべて照合済みで、宣言の無い文書は宣言なしと記録する", () => {
    const declared = sessionModule.documents.flatMap((d) => (d.keywordNotice.kind === "declared" ? [d] : []));
    expect(declared.filter((d) => d.keywordNotice.kind === "declared" && !d.keywordNotice.verified)).toEqual([]);
    expect(sessionModule.documents.filter((d) => d.keywordNotice.kind === "none").map((d) => d.id)).toEqual(["rfc3986", "owasp-asvs"]);
  });

  it("すべての変異の対象の不変条件は、要求か設計判断を根拠に持つ", () => {
    const invariants = new Map(sessionModule.invariants.map((i) => [i.name as string, i]));
    for (const mutant of mutants) {
      const target = invariants.get(mutant.target);
      expect(target?.constraint.basis.length, mutant.name).toBeGreaterThan(0);
    }
  });
});

describe("trace", () => {
  const trace = buildTrace(sessionModule, mutants);

  it("決定的に出力し、コミット済みの generated/trace と一致する", () => {
    expect(renderTraceJson(buildTrace(sessionModule, mutants))).toBe(renderTraceJson(trace));
    expect(fs.readFileSync(path.join(traceDir, "session.json"), "utf8")).toBe(renderTraceJson(trace));
    expect(fs.readFileSync(path.join(traceDir, "session.md"), "utf8")).toBe(renderTraceMarkdown(trace));
  });

  it("形式の版と、内容から計算したハッシュを持ち、日時を持たない", () => {
    expect(trace.format).toBe("saniwa-trace/3");
    const { hash, ...rest } = trace;
    const { format, module, ...body } = rest;
    const expected = createHash("sha256").update(JSON.stringify({ format, module, ...body })).digest("hex");
    expect(hash).toBe(`sha256:${expected}`);
    expect(JSON.stringify(trace).match(/"(?:date|time|timestamp|\w+At)":/gu) ?? []).toEqual([]);
  });

  it("要求の識別子、名称、強さ、引用、URL と、制約の扱いを持つ", () => {
    const r = trace.requirements.find((y) => y.id === "oidc-core/prompt-none/no-ui");
    expect(r).toMatchObject({ keyword: "MUST NOT", obligation: "必須", subject: "OP", quoteVerified: true });
    expect(r?.quote).toContain("MUST NOT display any authentication or consent user interface pages");
    expect(r?.url).toContain("https://openid.net/specs/openid-connect-core-1_0.html");
    expect(r?.constraints).toContain("session/prompt-none/no-waiting");
    expect(r?.invariants).toContain("session/invariant/none-never-pending");
    expect(r?.mutants).toContain("pendingForNone");
    const stricterBasis = trace.constraints.find((c) => c.id === "session/registration/web-no-http")?.basis;
    expect(stricterBasis?.find((b) => b.id === "oidc-core/redirect-uri/http-confidential")).toMatchObject({ treatment: "stricter" });
    expect(stricterBasis?.find((b) => b.id === "rfc9700/redirect-uri/no-http")).toMatchObject({ treatment: "asRequired" });
  });

  it("未対応の一覧と判断の例外の一覧を含む", () => {
    expect(trace.unaddressed.map((u) => u.requirement)).toContain("rfc7636/code-challenge/no-expose");
    expect(trace.judgementExceptions.map((e) => e.function)).toContain("eventsOf");
  });

  it("Markdown は文が入るセルのある表を使わず、要求ごとの小見出しと箇条書きで書く", () => {
    const md = renderTraceMarkdown(trace);
    expect(md).not.toMatch(/^\s*\|/mu);
    expect(md).toContain("#### oidc-core/prompt-none/no-ui:");
    expect(md).toContain("- 適用する制約:");
    expect(md).toContain("- 確認する不変条件:");
    expect(md).toContain("- 検出する変異:");
    expect(md).toContain("原文を取得して照合した");
  });
});

describe("生成する Quint の出典コメント", () => {
  const generated = generateQuint(sessionModule);
  const source = generated.ok ? generated.value.source : "";

  it("識別子、文書、節、強さを書き、引用は含めない", () => {
    expect(source).toContain("//   出典: oidc-core/prompt-none/no-ui OpenID Connect Core 1.0 3.1.2.1 (MUST NOT)");
    expect(source).toContain("//   出典: saniwa/operation/order 設計判断");
    expect(source).not.toContain("MUST NOT display any authentication");
  });
});
