import type { Module } from "../ir/ir.ts";
import { isKnownViolated } from "./known.ts";

export type MutantRef = { readonly name: string; readonly target: string };

export const auditScopes = (m: Module, mutants: readonly MutantRef[]): readonly string[] => {
  const problems: string[] = [];
  const known = new Map(mutants.map((x): [string, MutantRef] => [x.name, x]));
  for (const sc of m.scopes) {
    for (const name of sc.mutants) {
      const mutant = known.get(name);
      if (mutant === undefined) problems.push(`検査範囲 ${sc.name}: 変異 ${name} が定義されていません`);
      else if (isKnownViolated([sc], mutant.target)) {
        problems.push(`検査範囲 ${sc.name}: 変異 ${name} の対象の不変条件 ${mutant.target} はこの検査範囲の既知の違反のため、変異を検出したか判定できません`);
      } else if (!sc.invariants.some((n) => n === mutant.target)) {
        problems.push(`検査範囲 ${sc.name}: 変異 ${name} の対象の不変条件 ${mutant.target} が含まれていません`);
      }
    }
  }
  for (const x of mutants) {
    if (!m.scopes.some((sc) => sc.mutants.some((n) => n === x.name))) problems.push(`変異 ${x.name} を担当する検査範囲がありません`);
  }
  for (const x of mutants) {
    if (!isKnownViolated(m.scopes, x.target)) continue;
    const judged = m.scopes.some(
      (sc) => sc.mutants.some((n) => n === x.name) && sc.invariants.some((n) => n === x.target) && !isKnownViolated([sc], x.target),
    );
    if (!judged) {
      problems.push(`変異 ${x.name} の対象の不変条件 ${x.target} には既知の違反があります。不変条件が成立する検査範囲の mutants に載せてください`);
    }
  }
  for (const i of m.invariants) {
    if (!m.scopes.some((sc) => sc.invariants.includes(i.name))) problems.push(`不変条件 ${i.name} を対象にする検査範囲がありません`);
  }
  return problems;
};
