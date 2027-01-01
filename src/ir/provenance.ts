import type { ConstraintId, DecisionId, DocumentId, RequirementId, SectionRef } from "./name.ts";

export const keywords = [
  "MUST",
  "MUST NOT",
  "REQUIRED",
  "SHALL",
  "SHALL NOT",
  "SHOULD",
  "SHOULD NOT",
  "RECOMMENDED",
  "NOT RECOMMENDED",
  "MAY",
  "OPTIONAL",
  "語なし",
] as const;

export type Keyword = (typeof keywords)[number];
export type Obligation = "必須" | "推奨" | "任意" | "記述";

const obligations: Readonly<Record<Keyword, Obligation>> = {
  MUST: "必須",
  "MUST NOT": "必須",
  REQUIRED: "必須",
  SHALL: "必須",
  "SHALL NOT": "必須",
  SHOULD: "推奨",
  "SHOULD NOT": "推奨",
  RECOMMENDED: "推奨",
  "NOT RECOMMENDED": "推奨",
  MAY: "任意",
  OPTIONAL: "任意",
  語なし: "記述",
};

const statedKeywords = new RegExp(
  `(?<![A-Za-z])(?:${keywords.filter((k) => k !== "語なし").sort((a, b) => b.length - a.length).join("|")})(?![A-Za-z])`,
  "gu",
);

export const Keyword = {
  obligationOf: (keyword: Keyword): Obligation => obligations[keyword],
  appearsIn: (keyword: Keyword, quote: string): boolean =>
    keyword === "語なし" || Array.from(quote.replace(/\s+/gu, " ").matchAll(statedKeywords), ([found]) => found).includes(keyword),
};

export type Subject = "OP" | "RP" | "利用者" | "明示なし" | "その他";

export type KeywordNotice =
  | {
      readonly kind: "declared";
      readonly section: SectionRef;
      readonly url: string;
      readonly quote: string;
      readonly verified: boolean;
    }
  | { readonly kind: "none"; readonly url: string; readonly note: string };

export type DocumentDef = {
  readonly id: DocumentId;
  readonly title: string;
  readonly version: string;
  readonly url: string;
  readonly keywordNotice: KeywordNotice;
};

export type SourceDef = {
  readonly document: DocumentId;
  readonly section: SectionRef;
  readonly url: string;
};

export type StatementDef = {
  readonly level: Keyword;
  readonly quote: string;
  readonly verified: boolean;
  readonly leadIn?: RequirementId;
};

export type ApplicabilityDef = {
  readonly subject: Subject;
  readonly condition: string;
};

export type RequirementDef = {
  readonly id: RequirementId;
  readonly title: string;
  readonly source: SourceDef;
  readonly statement: StatementDef;
  readonly applicability: ApplicabilityDef;
};

const effectiveKeyword = (all: readonly RequirementDef[], r: RequirementDef): Keyword => {
  const visited = new Set<string>([r.id]);
  let current = r;
  while (current.statement.leadIn !== undefined) {
    const next = all.find((x) => x.id === current.statement.leadIn);
    if (next === undefined || visited.has(next.id)) return current.statement.level;
    visited.add(next.id);
    current = next;
  }
  return current.statement.level;
};

const isOwnTarget = (all: readonly RequirementDef[], r: RequirementDef): boolean =>
  (r.applicability.subject === "OP" || r.applicability.subject === "明示なし") && Keyword.obligationOf(effectiveKeyword(all, r)) === "必須";

const needsAddressingAmong = (all: readonly RequirementDef[], r: RequirementDef, ancestors: ReadonlySet<string>): boolean =>
  !ancestors.has(r.id) && isOwnTarget(all, r) && !itemsChecked(all, r, new Set([...ancestors, r.id]));

const itemsChecked = (all: readonly RequirementDef[], r: RequirementDef, ancestors: ReadonlySet<string>): boolean =>
  all.some(
    (x) =>
      x.statement.leadIn === r.id &&
      !ancestors.has(x.id) &&
      (needsAddressingAmong(all, x, ancestors) || itemsChecked(all, x, new Set([...ancestors, x.id]))),
  );

export const Requirement = {
  obligationOf: (r: RequirementDef): Obligation => Keyword.obligationOf(r.statement.level),
  effectiveKeyword,
  effectiveObligation: (all: readonly RequirementDef[], r: RequirementDef): Obligation =>
    Keyword.obligationOf(effectiveKeyword(all, r)),
  checkedByItems: (all: readonly RequirementDef[], r: RequirementDef): boolean => itemsChecked(all, r, new Set([r.id])),
  needsAddressing: (all: readonly RequirementDef[], r: RequirementDef): boolean => needsAddressingAmong(all, r, new Set()),
};

export type DecisionDef = {
  readonly id: DecisionId;
  readonly title: string;
  readonly reason: string;
  readonly relates: readonly RequirementId[];
};

export type Treatment =
  | { readonly kind: "asRequired" }
  | { readonly kind: "stricter"; readonly reason: string }
  | { readonly kind: "partial"; readonly reason: string };

export type BasisItem =
  | { readonly kind: "requirement"; readonly id: RequirementId; readonly treatment: Treatment }
  | { readonly kind: "decision"; readonly id: DecisionId };

export type Basis = readonly [BasisItem, ...BasisItem[]];

export const Basis = {
  requirementIds: (basis: Basis): readonly RequirementId[] =>
    basis.flatMap((b): readonly RequirementId[] => (b.kind === "requirement" ? [b.id] : [])),
  decisionIds: (basis: Basis): readonly DecisionId[] =>
    basis.flatMap((b): readonly DecisionId[] => (b.kind === "decision" ? [b.id] : [])),
};

export type ConstraintKind =
  | "condition"
  | "branch"
  | "match"
  | "type"
  | "constant"
  | "computation"
  | "typeAbstraction"
  | "fnAbstraction"
  | "invariant"
  | "exposure";

export type ConstraintMeta = {
  readonly id: ConstraintId;
  readonly title: string;
  readonly basis: Basis;
};

export type Lack = "制約" | "不変条件" | "制約と不変条件";

export type UnaddressedDef = {
  readonly requirement: RequirementId;
  readonly lacks: Lack;
  readonly reason: string;
};

export type NotAppliedDef = {
  readonly requirement: RequirementId;
  readonly reason: string;
};

export type JudgementException = { readonly reason: string };
