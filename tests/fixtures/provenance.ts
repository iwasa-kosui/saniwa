import { applies, defineDocument, defineRequirement } from "../../src/dsl/core.ts";
import type { ConstraintSpec } from "../../src/dsl/core.ts";
import { ConstraintId } from "../../src/ir/name.ts";
import type { ConstraintMeta } from "../../src/ir/provenance.ts";

export const testDocument = defineDocument({
  id: "test-doc",
  title: "試験用の文書",
  version: "試験",
  url: "https://example.test/doc",
  keywordNotice: { section: "1", url: "https://example.test/doc#notation", quote: "試験用の宣言", quoteVerified: true },
});

export const testRequirement = defineRequirement({
  id: "test-doc/sample/requirement",
  title: "試験用の要求",
  document: testDocument,
  section: "2",
  url: "https://example.test/doc#requirement",
  keyword: "MUST",
  quote: "試験用の引用",
  quoteVerified: true,
  subject: "RP",
  condition: "なし",
});

export const testProvenance = {
  documents: [testDocument],
  requirements: [testRequirement],
  decisions: [],
  unaddressed: [],
  notApplied: [],
} as const;

const kebab = (name: string): string => name.replace(/[A-Z0-9]/gu, (c) => `-${c.toLowerCase()}`);

export const testConstraint = (name: string): ConstraintSpec => ({
  id: `test/${kebab(name)}`,
  title: name,
  basis: [applies(testRequirement)],
});

export const testMeta = (name: string): ConstraintMeta => {
  const id = ConstraintId.parse(`test/${kebab(name)}`);
  if (!id.ok) throw new Error(`識別子が不正です: ${name}`);
  return { id: id.value, title: name, basis: [{ kind: "requirement", id: testRequirement.def.id, treatment: { kind: "asRequired" } }] };
};
