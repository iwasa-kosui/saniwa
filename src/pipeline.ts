import { check } from "./check/check.ts";
import type { CheckError, CheckOptions } from "./check/check.ts";
import { describeConeError } from "./cone/describe.ts";
import { groupFileSuffix, planScope } from "./cone/plan.ts";
import type { ScopeGroup } from "./cone/plan.ts";
import type { ReduceError } from "./cone/reduce.ts";
import { renderConeReport } from "./cone/report.ts";
import type { ScopePlan } from "./cone/report.ts";
import { emitQuint } from "./emit/quint/emit.ts";
import type { GenerationError, QuintOutput } from "./emit/quint/emit.ts";
import type { Module, ScopeDef } from "./ir/ir.ts";
import { Result } from "./result.ts";
import { applyScope } from "./scope/apply.ts";
import { knownViolatedIn } from "./scope/known.ts";

export type ImplementationError = { readonly target: string; readonly reason: string };
export type Emit = (m: Module) => Result<ReadonlyMap<string, string>, readonly ImplementationError[]>;

export type PipelineError =
  | { readonly stage: "check"; readonly errors: readonly CheckError[] }
  | { readonly stage: "cone"; readonly error: ReduceError }
  | { readonly stage: "emit"; readonly errors: readonly GenerationError[] }
  | { readonly stage: "emitImplementation"; readonly language: string; readonly errors: readonly ImplementationError[] };

export type ScopeQuint = {
  readonly suffix: string;
  readonly group: ScopeGroup;
  readonly output: QuintOutput;
};

const planScopes = (checked: Module): Result<readonly ScopePlan[], ReduceError> => {
  const plans: ScopePlan[] = [];
  for (const scope of checked.scopes) {
    const groups = planScope(applyScope(checked, scope), scope);
    if (!groups.ok) return groups;
    plans.push({ scope, groups: groups.value });
  }
  return Result.ok(plans);
};

export const generateQuint = (m: Module, options?: CheckOptions): Result<QuintOutput, PipelineError> => {
  const checked = check(m, options);
  if (!checked.ok) return Result.err({ stage: "check", errors: checked.error });
  const emitted = emitQuint(checked.value);
  if (!emitted.ok) return Result.err({ stage: "emit", errors: emitted.error });
  return Result.ok(emitted.value);
};

export const generateImplementation = (m: Module, language: string, emit: Emit): Result<ReadonlyMap<string, string>, PipelineError> => {
  const checked = check(m);
  if (!checked.ok) return Result.err({ stage: "check", errors: checked.error });
  const emitted = emit(checked.value);
  return emitted.ok ? emitted : Result.err({ stage: "emitImplementation", language, errors: emitted.error });
};

export const generateReport = (m: Module): Result<string, PipelineError> => {
  const generated = generateQuint(m);
  if (!generated.ok) return generated;
  const checked = check(m);
  if (!checked.ok) return Result.err({ stage: "check", errors: checked.error });
  const plans = planScopes(checked.value);
  if (!plans.ok) return Result.err({ stage: "cone", error: plans.error });
  return Result.ok(`${generated.value.uncheckedReport}\n${renderConeReport(checked.value.name, plans.value)}`);
};

const headerOf = (scope: ScopeDef, group: ScopeGroup): readonly string[] => [
  `検査範囲 ${scope.name}: ${scope.summary}`,
  `対象: 不変条件 ${group.invariants.length === 0 ? "なし" : group.invariants.join("、")}。到達確認 ${group.reaches.length === 0 ? "なし" : group.reaches.join("、")}`,
  `影響錐の縮約で除いた状態変数: ${group.reduction.removed.vars.length === 0 ? "なし" : group.reduction.removed.vars.join("、")}`,
];

export const generateScopeQuints = (m: Module, scope: ScopeDef): Result<readonly ScopeQuint[], PipelineError> => {
  const checked = check(m);
  if (!checked.ok) return Result.err({ stage: "check", errors: checked.error });
  const groups = planScope(applyScope(checked.value, scope), scope);
  if (!groups.ok) return Result.err({ stage: "cone", error: groups.error });
  const outputs: ScopeQuint[] = [];
  for (const [index, group] of groups.value.entries()) {
    const emitted = emitQuint(group.reduction.module, headerOf(scope, group), knownViolatedIn([scope]));
    if (!emitted.ok) return Result.err({ stage: "emit", errors: emitted.error });
    outputs.push({ suffix: groupFileSuffix(index, groups.value.length), group, output: emitted.value });
  }
  return Result.ok(outputs);
};

export const describePipelineError = (e: PipelineError): string => {
  switch (e.stage) {
    case "check":
      return ["静的検査に失敗しました。", ...e.errors.map((x) => `- [${x.kind}] ${x.location}: ${x.message}`)].join("\n");
    case "cone":
      return `影響錐の縮約に失敗しました。${describeConeError(e.error)}`;
    case "emit":
      return ["Quint の生成に失敗しました。", ...e.errors.map((x) => `- ${x.target}: ${x.reason}`)].join("\n");
    case "emitImplementation":
      return [`${e.language} の生成に失敗しました。`, ...e.errors.map((x) => `- ${x.target}: ${x.reason}`)].join("\n");
  }
};
