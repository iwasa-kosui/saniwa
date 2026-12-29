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

export const Keyword = {
  obligationOf: (keyword: Keyword): Obligation => obligations[keyword],
};

export type Subject = "OP" | "RP" | "利用者" | "明示なし";

export type KeywordNotice = {
  readonly section: SectionRef;
  readonly url: string;
  readonly quote: string;
  readonly quoteVerified: boolean;
};

export type DocumentDef = {
  readonly id: DocumentId;
  readonly title: string;
  readonly version: string;
  readonly url: string;
  readonly keywordNotice: KeywordNotice;
};

export type RequirementDef = {
  readonly id: RequirementId;
  readonly title: string;
  readonly document: DocumentId;
  readonly section: SectionRef;
  readonly url: string;
  readonly keyword: Keyword;
  readonly quote: string;
  readonly quoteVerified: boolean;
  readonly subject: Subject;
  readonly condition: string;
};

export const Requirement = {
  obligationOf: (r: RequirementDef): Obligation => Keyword.obligationOf(r.keyword),
  isMandatoryForOp: (r: RequirementDef): boolean => r.subject === "OP" && Keyword.obligationOf(r.keyword) === "必須",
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

export type ConstraintKind = "condition" | "type" | "constant" | "computation" | "typeAbstraction" | "fnAbstraction" | "invariant";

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

export type JudgementException = { readonly reason: string };
