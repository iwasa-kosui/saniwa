import { collectConstraints, constraintEntries, isConfirming, isCounted, isInvariant } from "../ir/constraints.ts";
import type { ConstraintUse } from "../ir/constraints.ts";
import type { Module } from "../ir/ir.ts";
import { Basis, Requirement } from "../ir/provenance.ts";
import type { ConstraintKind, ConstraintMeta, Lack, RequirementDef } from "../ir/provenance.ts";
import type { CheckErrorKind } from "./check.ts";

type Fail = (kind: CheckErrorKind, location: string, message: string) => void;

const blank = (s: string): boolean => s.trim() === "";

export const lackOf = (hasConstraint: boolean, hasInvariant: boolean): Lack | undefined => {
  if (!hasConstraint && !hasInvariant) return "制約と不変条件";
  if (!hasConstraint) return "制約";
  if (!hasInvariant) return "不変条件";
  return undefined;
};

export const requirementCoverage = (
  uses: readonly ConstraintUse[],
  id: string,
): {
  readonly constraints: readonly ConstraintUse[];
  readonly invariants: readonly ConstraintUse[];
  readonly knownViolated: readonly ConstraintUse[];
  readonly notCounted: readonly ConstraintUse[];
} => {
  const refers = (u: ConstraintUse): boolean => Basis.requirementIds(u.meta.basis).some((r) => r === id);
  const related = uses.filter(refers);
  const entries = constraintEntries(related.filter((u) => !isInvariant(u)));
  return {
    constraints: entries.filter((e) => e.applied).map((e) => e.use),
    invariants: related.filter(isConfirming),
    knownViolated: related.filter((u) => isInvariant(u) && !isConfirming(u)),
    notCounted: entries.filter((e) => !e.applied).map((e) => e.use),
  };
};

const repeatableKinds: ReadonlySet<ConstraintKind> = new Set<ConstraintKind>(["condition", "branch", "match"]);

const repeatable = (a: ConstraintUse, b: ConstraintUse): boolean =>
  a.kind === b.kind && repeatableKinds.has(a.kind) && JSON.stringify(a.meta) === JSON.stringify(b.meta);

export const checkProvenance = (m: Module, fail: Fail, coverage: boolean): void => {
  const documents = new Map(m.documents.map((d) => [d.id as string, d]));
  if (documents.size !== m.documents.length) fail("duplicateName", "文書", "文書の識別子が重複しています");
  for (const d of m.documents) {
    const loc = `文書 ${d.id}`;
    if (blank(d.title) || blank(d.version) || blank(d.url)) fail("invalidSource", loc, "名称、版、URL のいずれかが空です");
    if (d.keywordNotice.kind === "declared" && (blank(d.keywordNotice.quote) || blank(d.keywordNotice.url))) {
      fail("invalidSource", loc, "強さの語の解釈を宣言した節の引用か URL が空です");
    }
    if (d.keywordNotice.kind === "none" && (blank(d.keywordNotice.note) || blank(d.keywordNotice.url))) {
      fail("invalidSource", loc, "強さの語の解釈の宣言が無いことの確認結果か URL が空です");
    }
  }

  const known = new Set<string>();
  const requirements = new Map(m.requirements.map((r) => [r.id as string, r]));
  const hasLeadCycle = (r: RequirementDef): boolean => {
    const visited = new Set<string>([r.id]);
    let current = r;
    while (current.statement.leadIn !== undefined) {
      if (visited.has(current.statement.leadIn)) return true;
      visited.add(current.statement.leadIn);
      const next = requirements.get(current.statement.leadIn);
      if (next === undefined) return false;
      current = next;
    }
    return false;
  };
  for (const r of m.requirements) {
    const loc = `要求 ${r.id}`;
    if (known.has(r.id)) fail("duplicateName", loc, "要求の識別子が重複しています");
    known.add(r.id);
    const { document, url } = r.source;
    const { level, quote, leadIn } = r.statement;
    const source = documents.get(document);
    if (source === undefined) fail("undefinedReference", loc, `文書 ${document} が宣言されていません`);
    else if (source.keywordNotice.kind === "none" && level !== "語なし") {
      fail("invalidSource", loc, `文書 ${document} は強さの語の解釈を宣言していないため、強さの語を持つ要求を置けません`);
    }
    if (!r.id.startsWith(`${document}/`)) fail("invalidSource", loc, `識別子は文書の識別子 ${document} と / で始まらなければなりません`);
    if (blank(r.title) || blank(quote) || blank(url) || blank(r.applicability.condition)) {
      fail("invalidSource", loc, "名称、引用、URL、条件のいずれかが空です");
    }
    if (leadIn !== undefined) {
      const lead = m.requirements.find((x) => x.id === leadIn);
      if (lead === undefined) fail("undefinedReference", loc, `強さが掛かる元の要求 ${leadIn} が宣言されていません`);
      else if (lead.source.document !== document) fail("invalidSource", loc, `強さが掛かる元の要求 ${leadIn} は、同じ文書の要求でなければなりません`);
      if (level !== "語なし") fail("invalidSource", loc, "強さの語を持つ要求には、強さが掛かる元の要求を指定できません");
      if (hasLeadCycle(r)) fail("invalidSource", loc, "強さが掛かる元の要求の参照が循環しています");
    }
  }

  const decisions = new Map(m.decisions.map((d) => [d.id as string, d]));
  for (const d of m.decisions) {
    const loc = `設計判断 ${d.id}`;
    if (known.has(d.id)) fail("duplicateName", loc, "要求または設計判断と識別子が重複しています");
    known.add(d.id);
    if (blank(d.title)) fail("invalidSource", loc, "名称が空です");
    if (blank(d.reason)) fail("missingReason", loc, "設計判断に理由がありません");
    for (const r of d.relates) if (!requirements.has(r)) fail("undefinedReference", loc, `関係する要求 ${r} が宣言されていません`);
  }

  for (const r of m.reaches) {
    const loc = `到達確認 ${r.name}`;
    const listed = new Set<string>();
    for (const e of r.evidence ?? []) {
      if (!requirements.has(e.requirement)) fail("undefinedReference", loc, `要求 ${e.requirement} が宣言されていません`);
      if (listed.has(e.requirement)) fail("duplicateName", loc, `要求 ${e.requirement} が複数回載っています`);
      listed.add(e.requirement);
      if (blank(e.reason)) fail("missingReason", loc, `要求 ${e.requirement} を到達できることで確認できる理由がありません`);
    }
  }

  const uses = collectConstraints(m);
  const seen = new Map<string, ConstraintUse>();
  const checkMeta = (meta: ConstraintMeta, host: string): void => {
    const loc = `制約 ${meta.id} (${host})`;
    if (blank(meta.title)) fail("invalidSource", loc, "名称が空です");
    if (meta.basis.length === 0) fail("missingSource", loc, "根拠がありません。要求か設計判断を1つ以上指定してください");
    for (const b of meta.basis) {
      if (b.kind === "decision") {
        if (!decisions.has(b.id)) fail("undefinedReference", loc, `設計判断 ${b.id} が宣言されていません`);
        continue;
      }
      if (!requirements.has(b.id)) fail("undefinedReference", loc, `要求 ${b.id} が宣言されていません`);
      if (b.treatment.kind !== "asRequired" && blank(b.treatment.reason)) {
        fail("missingReason", loc, `要求 ${b.id} を${b.treatment.kind === "stricter" ? "より厳しく" : "一部だけ"}適用する理由がありません`);
      }
    }
  };
  for (const u of uses) {
    const previous = seen.get(u.meta.id);
    if (previous === undefined) {
      seen.set(u.meta.id, u);
      checkMeta(u.meta, u.host);
    } else if (!repeatable(previous, u)) {
      fail("duplicateName", `制約 ${u.meta.id}`, `制約の識別子が重複しています (${previous.host} と ${u.host})`);
    }
  }
  for (const id of seen.keys()) {
    if (known.has(id)) fail("duplicateName", `制約 ${id}`, "要求または設計判断と識別子が重複しています");
  }

  for (const t of m.types) {
    const needs =
      t.kind === "string" || t.kind === "uri" || (t.kind === "bytes" && t.length !== undefined) ||
      (t.kind === "duration" && (t.min !== undefined || t.max !== undefined));
    if (needs && t.constraint === undefined) fail("missingSource", `型 ${t.name}`, "型の制約に根拠がありません");
  }
  for (const c of m.consts) {
    if (c.role === "fixed" && c.constraint === undefined) fail("missingSource", `定数 ${c.name}`, "定数で決めた値に根拠がありません");
  }

  if (!coverage) return;

  const unaddressed = new Map<string, Lack>();
  for (const u of m.unaddressed) {
    const loc = `未対応の一覧 ${u.requirement}`;
    const r = requirements.get(u.requirement);
    if (r === undefined) {
      fail("undefinedReference", loc, "要求が宣言されていません");
      continue;
    }
    if (unaddressed.has(u.requirement)) fail("duplicateName", loc, "同じ要求が複数回載っています");
    unaddressed.set(u.requirement, u.lacks);
    if (blank(u.reason)) fail("missingReason", loc, "未対応の理由がありません");
    if (!Requirement.needsAddressing(m.requirements, r)) {
      fail("invalidSource", loc, "OP が主体か主体が明示されていない必須の要求ではないため、未対応の一覧に載せられません");
    }
  }

  const notApplied = new Map<string, string>();
  for (const n of m.notApplied) {
    const loc = `適用しない要求の一覧 ${n.requirement}`;
    const r = requirements.get(n.requirement);
    if (r === undefined) {
      fail("undefinedReference", loc, "要求が宣言されていません");
      continue;
    }
    if (notApplied.has(n.requirement)) fail("duplicateName", loc, "同じ要求が複数回載っています");
    notApplied.set(n.requirement, n.reason);
    if (blank(n.reason)) fail("missingReason", loc, "適用しない理由がありません");
    if (Requirement.needsAddressing(m.requirements, r)) {
      fail("invalidSource", loc, "OP が主体か主体が明示されていない必須の要求は、適用しない要求の一覧に載せられません。制約と不変条件を足すか、未対応の一覧に載せてください");
    }
    if (unaddressed.has(n.requirement)) fail("duplicateName", loc, "未対応の一覧にも載っています");
  }

  const demonstrated = new Set<string>(m.reaches.flatMap((r) => (r.evidence ?? []).map((e) => e.requirement)));
  const referenced = new Set<string>([...uses.filter(isCounted).flatMap((u) => Basis.requirementIds(u.meta.basis)), ...demonstrated]);
  for (const r of m.requirements) {
    const loc = `要求 ${r.id} (${r.statement.level})`;
    const reason = notApplied.get(r.id);
    if (reason !== undefined && referenced.has(r.id)) {
      fail("unreferencedRequirement", loc, "制約か不変条件が参照しているため、適用しない要求の一覧から外してください");
    }
    const exempt =
      unaddressed.has(r.id) || Requirement.checkedByItems(m.requirements, r) || Requirement.needsAddressing(m.requirements, r);
    if (reason === undefined && !referenced.has(r.id) && !exempt) {
      fail("unreferencedRequirement", loc, "どの制約も不変条件も未対応の一覧も参照していません。対応を足すか、理由つきで適用しない要求の一覧に載せてください");
    }
  }

  for (const r of m.requirements) {
    if (!Requirement.needsAddressing(m.requirements, r)) continue;
    const covered = requirementCoverage(uses, r.id);
    const lack = lackOf(covered.constraints.length > 0, covered.invariants.length > 0 || demonstrated.has(r.id));
    const listed = unaddressed.get(r.id);
    const loc = `要求 ${r.id} (${r.statement.level})`;
    if (lack === undefined) {
      if (listed !== undefined) fail("unaddressedRequirement", loc, `適用する制約と、確認する不変条件か到達確認が揃っているため、未対応の一覧から外してください`);
    } else if (listed === undefined) {
      const skipped = covered.knownViolated.length === 0 ? "" : "。既知の違反がある不変条件は数えません";
      fail("unaddressedRequirement", loc, `OP が主体か主体が明示されていない必須の要求に、${lack}がありません。対応を足すか、理由つきで未対応の一覧に載せてください${skipped}`);
    } else if (listed !== lack) {
      fail("unaddressedRequirement", loc, `未対応の一覧は「${listed}」がないとしていますが、実際にないのは「${lack}」です`);
    }
  }
};
