import { Result } from "../result.ts";

declare const brand: unique symbol;
export type Brand<T, B extends string> = T & { readonly [brand]: B };

export type NameError = { readonly kind: "invalidName"; readonly category: string; readonly text: string };

const reservedWords: ReadonlySet<string> = new Set([
  "module", "import", "export", "from", "as", "const", "var", "val", "def", "pure", "action", "run", "temporal",
  "type", "assume", "nondet", "if", "else", "match", "all", "any", "and", "or", "not", "implies", "iff", "true",
  "false", "init", "step", "next", "with", "then", "Set", "Map", "List", "Nat", "Int", "Bool", "str", "int", "bool",
  "size", "keys", "get", "put", "set", "filter", "map", "fold", "contains", "union", "exclude", "exists", "forall",
  "length", "head", "tail", "append", "range", "nth", "slice", "select", "indices", "flatten", "last", "powerset",
  "oneOf", "mapBy", "setBy", "assert", "to", "foldl", "chooseSome", "isFinite", "allLists", "concat", "replaceAt",
  "intersect", "reduce", "fst", "snd", "item", "in", "subseteq",
]);

const pascalPattern = /^[A-Z][A-Za-z0-9]*$/u;
const identPattern = /^[a-z][A-Za-z0-9]*$/u;
const valuePattern = /^[a-z][a-z0-9_]*$/u;
const sectionPattern = /^\S+$/u;
const runtimeKeyPattern = /^[a-z][a-z0-9.]*$/u;
const documentIdPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const contractClausePattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const vectorFilePattern = /^[a-z0-9][a-z0-9_-]*(?:\/[a-z0-9][a-z0-9_.-]*)+\.json$/u;
const provenanceIdPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+$/u;

const invalid = (category: string, text: string): Result<never, NameError> =>
  Result.err({ kind: "invalidName", category, text });

export type TypeName = Brand<string, "TypeName">;
const isTypeName = (s: string): s is TypeName => pascalPattern.test(s) && !reservedWords.has(s);
export const TypeName = {
  parse: (s: string): Result<TypeName, NameError> => (isTypeName(s) ? Result.ok(s) : invalid("型名", s)),
};

export type VariantName = Brand<string, "VariantName">;
const isVariantName = (s: string): s is VariantName => pascalPattern.test(s) && !reservedWords.has(s);
export const VariantName = {
  parse: (s: string): Result<VariantName, NameError> => (isVariantName(s) ? Result.ok(s) : invalid("構成子名", s)),
};

export type Ident = Brand<string, "Ident">;
const isIdent = (s: string): s is Ident => identPattern.test(s) && !reservedWords.has(s);
export const Ident = {
  parse: (s: string): Result<Ident, NameError> => (isIdent(s) ? Result.ok(s) : invalid("識別子", s)),
};

export type IdValue = Brand<string, "IdValue">;
const isIdValue = (s: string): s is IdValue => valuePattern.test(s);
export const IdValue = {
  parse: (s: string): Result<IdValue, NameError> => (isIdValue(s) ? Result.ok(s) : invalid("ID の値", s)),
};

export type SectionRef = Brand<string, "SectionRef">;
const isSectionRef = (s: string): s is SectionRef => sectionPattern.test(s);
export const SectionRef = {
  parse: (s: string): Result<SectionRef, NameError> => (isSectionRef(s) ? Result.ok(s) : invalid("節番号", s)),
};

export type RuntimeKey = Brand<string, "RuntimeKey">;
const isRuntimeKey = (s: string): s is RuntimeKey => runtimeKeyPattern.test(s);
export const RuntimeKey = {
  parse: (s: string): Result<RuntimeKey, NameError> =>
    isRuntimeKey(s) ? Result.ok(s) : invalid("実行時ライブラリの鍵", s),
};

export type DocumentId = Brand<string, "DocumentId">;
const isDocumentId = (s: string): s is DocumentId => documentIdPattern.test(s);
export const DocumentId = {
  parse: (s: string): Result<DocumentId, NameError> => (isDocumentId(s) ? Result.ok(s) : invalid("文書の識別子", s)),
};

export type RequirementId = Brand<string, "RequirementId">;
const isRequirementId = (s: string): s is RequirementId => provenanceIdPattern.test(s);
export const RequirementId = {
  parse: (s: string): Result<RequirementId, NameError> => (isRequirementId(s) ? Result.ok(s) : invalid("要求の識別子", s)),
  documentOf: (id: RequirementId): string => id.slice(0, id.indexOf("/")),
};

export type DecisionId = Brand<string, "DecisionId">;
const isDecisionId = (s: string): s is DecisionId => provenanceIdPattern.test(s);
export const DecisionId = {
  parse: (s: string): Result<DecisionId, NameError> => (isDecisionId(s) ? Result.ok(s) : invalid("設計判断の識別子", s)),
};

export type ConstraintId = Brand<string, "ConstraintId">;
const isConstraintId = (s: string): s is ConstraintId => provenanceIdPattern.test(s);
export const ConstraintId = {
  parse: (s: string): Result<ConstraintId, NameError> => (isConstraintId(s) ? Result.ok(s) : invalid("制約の識別子", s)),
};

export type ContractClauseId = Brand<string, "ContractClauseId">;
const isContractClauseId = (s: string): s is ContractClauseId => contractClausePattern.test(s);
export const ContractClauseId = {
  parse: (s: string): Result<ContractClauseId, NameError> => (isContractClauseId(s) ? Result.ok(s) : invalid("契約の条項の識別子", s)),
};

export type VectorFile = Brand<string, "VectorFile">;
const isVectorFile = (s: string): s is VectorFile => vectorFilePattern.test(s);
export const VectorFile = {
  parse: (s: string): Result<VectorFile, NameError> => (isVectorFile(s) ? Result.ok(s) : invalid("テストベクターのファイル", s)),
};
