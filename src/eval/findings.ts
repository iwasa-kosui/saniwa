import type { Module, RuleDecl } from "../ir/ir.ts";
import type { ConstraintId, Ident } from "../ir/name.ts";
import { Result } from "../result.ts";
import { evaluateFn } from "./eval.ts";
import type { EvalError, ExternImplementations, Value } from "./eval.ts";

export type Findings = {
  readonly violations: readonly ConstraintId[];
  readonly warnings: readonly ConstraintId[];
  readonly unevaluated: readonly ConstraintId[];
};

export type RuleDefinition = { readonly fn: Ident; readonly rule: RuleDecl };

export const Findings = {
  conforms: (f: Findings): boolean => f.violations.length === 0,
};

export const RuleDefinitions = {
  of: (m: Module, id: ConstraintId): RuleDefinition | undefined => {
    for (const rs of m.ruleSets) {
      const rule = rs.rules.find((r) => r.constraint.id === id);
      if (rule !== undefined) return { fn: rs.fn, rule };
    }
    return undefined;
  },
};

const fail = (message: string): Result<never, EvalError> => Result.err({ message });

const fieldOf = (v: Value, name: string): Value | undefined =>
  typeof v === "object" && "kind" in v && v.kind === "record" ? v.fields[name] : undefined;

const idsIn = (rules: readonly RuleDecl[], set: Value | undefined): Result<readonly ConstraintId[], EvalError> => {
  if (set === undefined || typeof set !== "object" || !("kind" in set) || set.kind !== "set") return fail("集合ではありません");
  const found: ConstraintId[] = [];
  for (const item of set.items) {
    if (typeof item !== "object" || !("kind" in item) || item.kind !== "variant") return fail("規則の識別子ではありません");
    const rule = rules.find((r) => r.member === item.tag);
    if (rule === undefined) return fail(`規則 ${item.tag} の定義がありません`);
    found.push(rule.constraint.id);
  }
  return Result.ok([...found].sort());
};

export const evaluateRuleSet = (
  m: Module,
  externs: ExternImplementations,
  fn: string,
  args: readonly Value[],
): Result<Findings, EvalError> => {
  const ruleSet = m.ruleSets.find((rs) => rs.fn === fn);
  if (ruleSet === undefined) return fail(`関数 ${fn} は規則の集まりではありません`);
  const rules = m.ruleSets.filter((rs) => rs.ids === ruleSet.ids).flatMap((rs) => rs.rules);
  const value = evaluateFn(m, externs, fn, args);
  if (!value.ok) return value;
  const violations = idsIn(rules, fieldOf(value.value, "violations"));
  if (!violations.ok) return violations;
  const warnings = idsIn(rules, fieldOf(value.value, "warnings"));
  if (!warnings.ok) return warnings;
  const unevaluated = idsIn(rules, fieldOf(value.value, "unevaluated"));
  if (!unevaluated.ok) return unevaluated;
  return Result.ok({ violations: violations.value, warnings: warnings.value, unevaluated: unevaluated.value });
};
