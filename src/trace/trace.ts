import { createHash } from "node:crypto";
import { requirementCoverage } from "../check/provenance.ts";
import { analyzeJudgement } from "../check/judgement.ts";
import { collectConstraints, constraintEntries, isInvariant } from "../ir/constraints.ts";
import type { Module } from "../ir/ir.ts";
import { Basis, Requirement } from "../ir/provenance.ts";
import type { ConstraintKind, KeywordNotice } from "../ir/provenance.ts";

export const traceFormat = "saniwa-trace/3";

export type MutantRef = { readonly name: string; readonly target: string; readonly summary: string };

export type TraceBasis =
  | { readonly kind: "requirement"; readonly id: string; readonly treatment: "asRequired" | "stricter" | "partial"; readonly reason?: string }
  | { readonly kind: "decision"; readonly id: string };

export type TraceRule = {
  readonly function: string;
  readonly member: string;
  readonly severity: "violation" | "warning";
  readonly field: string;
  readonly gated: boolean;
};

export type TraceKeywordNotice =
  | { readonly kind: "declared"; readonly section: string; readonly url: string; readonly quote: string; readonly quoteVerified: boolean }
  | { readonly kind: "none"; readonly url: string; readonly note: string };

export type Trace = {
  readonly format: string;
  readonly module: string;
  readonly hash: string;
  readonly documents: readonly {
    readonly id: string;
    readonly title: string;
    readonly version: string;
    readonly url: string;
    readonly keywordNotice: TraceKeywordNotice;
  }[];
  readonly requirements: readonly {
    readonly id: string;
    readonly title: string;
    readonly document: string;
    readonly section: string;
    readonly url: string;
    readonly keyword: string;
    readonly obligation: string;
    readonly quote: string;
    readonly quoteVerified: boolean;
    readonly subject: string;
    readonly condition: string;
    readonly leadIn: { readonly id: string; readonly keyword: string; readonly quote: string } | null;
    readonly items: readonly string[];
    readonly checkedByItems: boolean;
    readonly notApplied: string | null;
    readonly constraints: readonly string[];
    readonly notCountedConstraints: readonly string[];
    readonly invariants: readonly string[];
    readonly knownViolatedInvariants?: readonly string[];
    readonly reaches: readonly { readonly name: string; readonly summary: string; readonly reason: string }[];
    readonly mutants: readonly string[];
  }[];
  readonly decisions: readonly {
    readonly id: string;
    readonly title: string;
    readonly reason: string;
    readonly relates: readonly string[];
    readonly constraints: readonly string[];
    readonly invariants: readonly string[];
  }[];
  readonly constraints: readonly {
    readonly id: string;
    readonly title: string;
    readonly kind: ConstraintKind;
    readonly host: string;
    readonly applied: boolean;
    readonly rule: TraceRule | null;
    readonly basis: readonly TraceBasis[];
  }[];
  readonly publicFunctions: readonly string[];
  readonly uncountedConstraints: readonly {
    readonly id: string;
    readonly title: string;
    readonly host: string;
  }[];
  readonly ruleSets: readonly {
    readonly function: string;
    readonly ids: string;
    readonly findings: string;
    readonly gate: string | null;
    readonly rules: readonly {
      readonly member: string;
      readonly constraint: string;
      readonly title: string;
      readonly field: string;
      readonly severity: "violation" | "warning";
      readonly gated: boolean;
    }[];
  }[];
  readonly invariants: readonly {
    readonly id: string;
    readonly name: string;
    readonly title: string;
    readonly basis: readonly TraceBasis[];
    readonly mutants: readonly string[];
    readonly knownViolations?: readonly { readonly scope: string; readonly reason: string }[];
  }[];
  readonly mutants: readonly {
    readonly name: string;
    readonly invariant: string;
    readonly invariantId: string;
    readonly summary: string;
  }[];
  readonly unaddressed: readonly { readonly requirement: string; readonly lacks: string; readonly reason: string }[];
  readonly notApplied: readonly { readonly requirement: string; readonly reason: string }[];
  readonly judgementExceptions: readonly { readonly function: string; readonly reason: string }[];
};

const byId = <T extends { readonly id: string }>(items: readonly T[]): readonly T[] =>
  [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const sorted = (items: readonly string[]): readonly string[] => [...new Set(items)].sort();

const basisOf = (basis: Basis): readonly TraceBasis[] =>
  basis.map((b): TraceBasis => {
    if (b.kind === "decision") return { kind: "decision", id: b.id };
    return b.treatment.kind === "asRequired"
      ? { kind: "requirement", id: b.id, treatment: "asRequired" }
      : { kind: "requirement", id: b.id, treatment: b.treatment.kind, reason: b.treatment.reason };
  });

const traceNoticeOf = (notice: KeywordNotice): TraceKeywordNotice => {
  if (notice.kind === "none") return { ...notice };
  const { verified, ...declared } = notice;
  return { ...declared, quoteVerified: verified };
};

export const buildTrace = (m: Module, mutants: readonly MutantRef[]): Trace => {
  const uses = collectConstraints(m);
  const entries = constraintEntries(uses);
  const invariantUses = entries.filter((e) => isInvariant(e.use));
  const constraintUses = entries.filter((e) => !isInvariant(e.use));
  const invariantByName = new Map(m.invariants.map((i) => [i.name as string, i]));
  const ruleOf = new Map(
    m.ruleSets.flatMap((rs) =>
      rs.rules.map((r): [string, TraceRule] => [
        r.constraint.id,
        { function: rs.fn, member: r.member, severity: r.severity, field: r.field, gated: r.gated },
      ])),
  );

  const mutantsOf = (invariantName: string): readonly string[] =>
    mutants.filter((x) => x.target === invariantName).map((x) => x.name);

  const knownViolationsOf = (invariantName: string): { readonly knownViolations?: readonly { readonly scope: string; readonly reason: string }[] } => {
    const found = m.scopes.flatMap((s) =>
      (s.knownViolations ?? []).filter((k) => k.invariant === invariantName).map((k) => ({ scope: s.name, reason: k.reason })));
    return found.length === 0 ? {} : { knownViolations: found };
  };

  const invariantMutants = (ids: readonly string[]): readonly string[] =>
    sorted(m.invariants.filter((i) => ids.includes(i.constraint.id)).flatMap((i) => mutantsOf(i.name)));

  const body = {
    documents: byId(m.documents.map((d) => ({
      id: d.id,
      title: d.title,
      version: d.version,
      url: d.url,
      keywordNotice: traceNoticeOf(d.keywordNotice),
    }))),
    requirements: byId(m.requirements.map((r) => {
      const covered = requirementCoverage(uses, r.id);
      const invariantIds = covered.invariants.map((u) => u.meta.id);
      const lead = m.requirements.find((x) => x.id === r.statement.leadIn);
      return {
        id: r.id,
        title: r.title,
        document: r.source.document,
        section: r.source.section,
        url: r.source.url,
        keyword: r.statement.level,
        obligation: Requirement.effectiveObligation(m.requirements, r),
        quote: r.statement.quote,
        quoteVerified: r.statement.verified,
        subject: r.applicability.subject,
        condition: r.applicability.condition,
        leadIn: lead === undefined ? null : { id: lead.id as string, keyword: lead.statement.level, quote: lead.statement.quote },
        items: sorted(m.requirements.filter((x) => x.statement.leadIn === r.id).map((x) => x.id)),
        checkedByItems: Requirement.checkedByItems(m.requirements, r),
        notApplied: m.notApplied.find((n) => n.requirement === r.id)?.reason ?? null,
        constraints: sorted(covered.constraints.map((u) => u.meta.id)),
        notCountedConstraints: sorted(covered.notCounted.map((u) => u.meta.id)),
        invariants: sorted(invariantIds),
        ...(covered.knownViolated.length === 0 ? {} : { knownViolatedInvariants: sorted(covered.knownViolated.map((u) => u.meta.id)) }),
        reaches: m.reaches
          .flatMap((x) => (x.evidence ?? []).filter((e) => e.requirement === r.id).map((e) => ({ name: x.name as string, summary: x.summary, reason: e.reason })))
          .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
        mutants: invariantMutants(invariantIds),
      };
    })),
    decisions: byId(m.decisions.map((d) => ({
      id: d.id,
      title: d.title,
      reason: d.reason,
      relates: sorted(d.relates),
      constraints: sorted(constraintUses.filter((e) => e.use.meta.basis.some((b) => b.kind === "decision" && b.id === d.id)).map((e) => e.use.meta.id)),
      invariants: sorted(invariantUses.filter((e) => e.use.meta.basis.some((b) => b.kind === "decision" && b.id === d.id)).map((e) => e.use.meta.id)),
    }))),
    constraints: byId(constraintUses.map((e) => ({
      id: e.use.meta.id,
      title: e.use.meta.title,
      kind: e.use.kind,
      host: e.use.host,
      applied: e.applied,
      rule: ruleOf.get(e.use.meta.id) ?? null,
      basis: basisOf(e.use.meta.basis),
    }))),
    publicFunctions: sorted(m.publicFns),
    uncountedConstraints: byId(
      constraintUses
        .filter((e) => !e.applied && uses.some((u) => u.meta.id === e.use.meta.id && u.site === "unreached"))
        .map((e) => ({
          id: e.use.meta.id,
          title: e.use.meta.title,
          host: uses.find((u) => u.meta.id === e.use.meta.id && u.site === "unreached")?.host ?? e.use.host,
        })),
    ),
    ruleSets: [...m.ruleSets]
      .map((rs) => ({
        function: rs.fn as string,
        ids: rs.ids as string,
        findings: rs.findings as string,
        gate: rs.gate ?? null,
        rules: rs.rules.map((r) => ({
          member: r.member as string,
          constraint: r.constraint.id as string,
          title: r.constraint.title,
          field: r.field as string,
          severity: r.severity,
          gated: r.gated,
        })),
      }))
      .sort((a, b) => (a.function < b.function ? -1 : a.function > b.function ? 1 : 0)),
    invariants: byId(m.invariants.map((i) => ({
      id: i.constraint.id,
      name: i.name,
      title: i.constraint.title,
      basis: basisOf(i.constraint.basis),
      mutants: sorted(mutantsOf(i.name)),
      ...knownViolationsOf(i.name),
    }))),
    mutants: [...mutants]
      .map((x) => ({
        name: x.name,
        invariant: x.target,
        invariantId: invariantByName.get(x.target)?.constraint.id ?? "",
        summary: x.summary,
      }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
    unaddressed: [...m.unaddressed]
      .map((u) => ({ requirement: u.requirement as string, lacks: u.lacks as string, reason: u.reason }))
      .sort((a, b) => (a.requirement < b.requirement ? -1 : a.requirement > b.requirement ? 1 : 0)),
    notApplied: [...m.notApplied]
      .map((n) => ({ requirement: n.requirement as string, reason: n.reason }))
      .sort((a, b) => (a.requirement < b.requirement ? -1 : a.requirement > b.requirement ? 1 : 0)),
    judgementExceptions: analyzeJudgement(m).exceptions
      .map((e) => ({ function: e.fn as string, reason: e.reason }))
      .sort((a, b) => (a.function < b.function ? -1 : a.function > b.function ? 1 : 0)),
  };
  const hash = `sha256:${createHash("sha256").update(JSON.stringify({ format: traceFormat, module: m.name, ...body })).digest("hex")}`;
  return { format: traceFormat, module: m.name, hash, ...body };
};

export const renderTraceJson = (t: Trace): string => `${JSON.stringify(t, null, 2)}\n`;

const treatmentText = (b: TraceBasis): string => {
  if (b.kind === "decision") return "設計判断";
  switch (b.treatment) {
    case "asRequired":
      return "要求どおりに適用する";
    case "stricter":
      return `要求より厳しくする。理由: ${b.reason ?? ""}`;
    case "partial":
      return `要求の一部だけを適用する。理由: ${b.reason ?? ""}`;
  }
};

const kindText: Readonly<Record<ConstraintKind, string>> = {
  condition: "条件",
  branch: "分岐の腕",
  match: "match 全体",
  type: "型の制約",
  constant: "定数",
  computation: "外部の計算",
  typeAbstraction: "型の抽象 (Quint 向け)",
  fnAbstraction: "関数の抽象 (Quint 向け)",
  invariant: "不変条件",
  exposure: "脅威 (登場人物の間の値の露出)",
};

const treatmentFor = (basis: readonly TraceBasis[], id: string): string => {
  const found = basis.find((b) => b.id === id);
  return found === undefined ? "" : treatmentText(found);
};

export const renderTraceMarkdown = (t: Trace): string => {
  const lines: string[] = [];
  const constraints = new Map(t.constraints.map((c) => [c.id, c]));
  const invariants = new Map(t.invariants.map((i) => [i.id, i]));
  const unaddressed = new Map(t.unaddressed.map((u) => [u.requirement, u]));

  lines.push(`# ${t.module}: 規格の要求と制約の対応`, "");
  lines.push(`- 形式: ${t.format}`, `- ハッシュ: ${t.hash}`);
  lines.push(`- 要求 ${t.requirements.length} 件、設計判断 ${t.decisions.length} 件、制約 ${t.constraints.length} 件、不変条件 ${t.invariants.length} 件、変異 ${t.mutants.length} 件`);
  lines.push("- 引用は、原文を取得して照合した結果を quoteVerified に記録している", "");

  lines.push("## 要求", "");
  for (const doc of t.documents) {
    lines.push(`### ${doc.title}`, "");
    lines.push(`- 識別子: ${doc.id}`, `- 版: ${doc.version}`, `- URL: ${doc.url}`);
    if (doc.keywordNotice.kind === "declared") {
      lines.push(`- 強さの語の解釈の宣言: 節 ${doc.keywordNotice.section} ${doc.keywordNotice.url}`);
      lines.push(`  - 引用: ${doc.keywordNotice.quote} (${doc.keywordNotice.quoteVerified ? "原文を取得して照合した" : "未照合"})`, "");
    } else {
      lines.push(`- 強さの語の解釈の宣言: 宣言なし ${doc.keywordNotice.url}`);
      lines.push(`  - 確認結果: ${doc.keywordNotice.note}`, "");
    }
    for (const r of t.requirements.filter((x) => x.document === doc.id)) {
      lines.push(`#### ${r.id}: ${r.title}`, "");
      lines.push(`- 強さ: ${r.keyword} (${r.obligation})`, `- 主体: ${r.subject}`, `- 条件: ${r.condition}`);
      if (r.leadIn !== null) {
        lines.push(`- 強さが掛かる元の文 (saniwa の読み): ${r.leadIn.id}。元の文の語: ${r.leadIn.keyword}。この項目自体の語: ${r.keyword}`);
        lines.push(`  - 元の文の引用: ${r.leadIn.quote}`);
      }
      if (r.items.length > 0) {
        lines.push(`- 強さが掛かる項目: ${r.items.join("、")}。${r.checkedByItems ? "この要求自体の検査は、各項目で行う" : "検査の対象になる項目が無いため、この要求自体を検査する"}`);
      }
      lines.push(`- 節: ${r.section} ${r.url}`);
      lines.push(`- 引用: ${r.quote} (${r.quoteVerified ? "原文を取得して照合した" : "未照合"})`);
      const gap = unaddressed.get(r.id);
      if (gap !== undefined) lines.push(`- 未対応: ${gap.lacks}が無い。理由: ${gap.reason}`);
      if (r.notApplied !== null) lines.push(`- 適用しない。理由: ${r.notApplied}`);
      lines.push("- 適用する制約:");
      if (r.constraints.length === 0) lines.push("  - なし");
      for (const id of r.constraints) {
        const c = constraints.get(id);
        if (c !== undefined) lines.push(`  - ${c.id} ${c.title} [${kindText[c.kind]}、${c.host}]。${treatmentFor(c.basis, r.id)}`);
      }
      if (r.notCountedConstraints.length > 0) {
        lines.push("- 適用とみなさない制約 (Quint 用の抽象、不変条件・到達確認・初期状態の式の中の条件、どこからも呼ばれない関数の中の制約):");
        for (const id of r.notCountedConstraints) {
          const c = constraints.get(id);
          if (c !== undefined) lines.push(`  - ${c.id} ${c.title} [${kindText[c.kind]}、${c.host}]。${treatmentFor(c.basis, r.id)}`);
        }
      }
      lines.push("- 確認する不変条件:");
      if (r.invariants.length === 0) lines.push("  - なし");
      for (const id of r.invariants) {
        const i = invariants.get(id);
        if (i !== undefined) lines.push(`  - ${i.id} ${i.title} [${i.name}]。${treatmentFor(i.basis, r.id)}`);
      }
      if (r.knownViolatedInvariants !== undefined) lines.push("- 既知の違反がある不変条件 (確認に数えない):");
      for (const id of r.knownViolatedInvariants ?? []) {
        const i = invariants.get(id);
        if (i === undefined) continue;
        const known = (i.knownViolations ?? []).map((k) => `既知の違反: 検査範囲 ${k.scope}: ${k.reason}`).join("。");
        lines.push(`  - ${i.id} ${i.title} [${i.name}]。${treatmentFor(i.basis, r.id)}。${known}`);
      }
      if (r.reaches.length > 0) lines.push("- 確認する到達確認:");
      for (const x of r.reaches) lines.push(`  - ${x.name} ${x.summary}。${x.reason}`);
      lines.push("- 検出する変異:");
      if (r.mutants.length === 0) lines.push("  - なし");
      for (const name of r.mutants) {
        const x = t.mutants.find((y) => y.name === name);
        if (x !== undefined) lines.push(`  - ${x.name}: ${x.summary} (不変条件 ${x.invariant})`);
      }
      lines.push("");
    }
  }

  lines.push("## 設計判断", "");
  for (const d of t.decisions) {
    lines.push(`### ${d.id}: ${d.title}`, "", `- 理由: ${d.reason}`);
    if (d.relates.length > 0) lines.push(`- 関係する要求: ${d.relates.join("、")}`);
    lines.push("- 根拠にする制約:");
    if (d.constraints.length === 0) lines.push("  - なし");
    for (const id of d.constraints) lines.push(`  - ${id} ${constraints.get(id)?.title ?? ""}`);
    lines.push("- 根拠にする不変条件:");
    if (d.invariants.length === 0) lines.push("  - なし");
    for (const id of d.invariants) lines.push(`  - ${id} ${invariants.get(id)?.title ?? ""}`);
    lines.push("");
  }

  lines.push("## 違反と警告を集める規則", "");
  lines.push("規則ごとに、制約の識別子、対象の項目、違反か警告かを示す。違反の値は制約の識別子で表し、名称と根拠は制約の定義から引く。前提の規則が成り立たないとき、その前提に依存する規則は「評価できない」として集め、成立にも違反にもしない。", "");
  if (t.ruleSets.length === 0) lines.push("なし", "");
  for (const rs of t.ruleSets) {
    lines.push(`### ${rs.function}`, "", `- 規則の識別子の型: ${rs.ids}`, `- 集まりの型: ${rs.findings}`, `- 前提の規則: ${rs.gate ?? "なし"}`);
    for (const r of rs.rules) {
      const severity = r.severity === "violation" ? "違反" : "警告";
      lines.push(`  - ${r.constraint} ${r.title} [${r.member}、対象の項目 ${r.field}、${severity}${r.gated ? "、前提に依存" : ""}]`);
    }
    lines.push("");
  }

  lines.push("## モデルの外から呼ぶ関数と数えない制約", "");
  lines.push("どのアクション、定数、不変条件からも呼ばれない関数の中の制約は、適用済みと数えない。モデルの外から呼ぶ関数は、公開する関数として宣言し、宣言したものは数える。", "");
  lines.push("- 公開する関数:");
  if (t.publicFunctions.length === 0) lines.push("  - なし");
  for (const f of t.publicFunctions) lines.push(`  - ${f}`);
  lines.push("- 数えなくなった制約:");
  if (t.uncountedConstraints.length === 0) lines.push("  - なし");
  for (const c of t.uncountedConstraints) lines.push(`  - ${c.id} ${c.title} [${c.host}]`);
  lines.push("");

  lines.push("## 未対応の一覧", "");
  lines.push("OP が主体か主体が明示されていない必須の要求のうち、適用する制約が無いか、確認する不変条件も到達確認も無いものを、理由つきで載せる。", "");
  if (t.unaddressed.length === 0) lines.push("なし", "");
  for (const u of t.unaddressed) lines.push(`- ${u.requirement}: ${u.lacks}が無い。${u.reason}`);
  lines.push("");

  lines.push("## 適用しない要求の一覧", "");
  lines.push("OP が主体でない要求と、任意の要求のうち、どの制約も不変条件も参照しないものを、理由つきで載せる。", "");
  if (t.notApplied.length === 0) lines.push("なし", "");
  for (const n of t.notApplied) lines.push(`- ${n.requirement}: ${n.reason}`);
  lines.push("");

  lines.push("## 判断の例外の一覧", "");
  lines.push("制約の外に判断を持つ関数を、理由つきで許した一覧。", "");
  if (t.judgementExceptions.length === 0) lines.push("なし", "");
  for (const e of t.judgementExceptions) lines.push(`- ${e.function}: ${e.reason}`);
  lines.push("");
  return `${lines.join("\n").trimEnd()}\n`;
};
