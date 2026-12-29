import { check } from "./check/check.ts";
import type { CheckError } from "./check/check.ts";
import { emitQuint } from "./emit/quint/emit.ts";
import type { GenerationError, QuintOutput } from "./emit/quint/emit.ts";
import type { Module, ScopeDef } from "./ir/ir.ts";
import { Result } from "./result.ts";
import { applyScope } from "./scope/apply.ts";

export type PipelineError =
  | { readonly stage: "check"; readonly errors: readonly CheckError[] }
  | { readonly stage: "emit"; readonly errors: readonly GenerationError[] };

export const generateQuint = (m: Module): Result<QuintOutput, PipelineError> => {
  const checked = check(m);
  if (!checked.ok) return Result.err({ stage: "check", errors: checked.error });
  const emitted = emitQuint(checked.value);
  if (!emitted.ok) return Result.err({ stage: "emit", errors: emitted.error });
  return Result.ok(emitted.value);
};

export const generateScopeQuint = (m: Module, scope: ScopeDef): Result<QuintOutput, PipelineError> => {
  const checked = check(m);
  if (!checked.ok) return Result.err({ stage: "check", errors: checked.error });
  const emitted = emitQuint(applyScope(checked.value, scope), [`検査範囲 ${scope.name}: ${scope.summary}`]);
  if (!emitted.ok) return Result.err({ stage: "emit", errors: emitted.error });
  return Result.ok(emitted.value);
};

export const describePipelineError = (e: PipelineError): string =>
  e.stage === "check"
    ? ["静的検査に失敗しました。", ...e.errors.map((x) => `- [${x.kind}] ${x.location}: ${x.message}`)].join("\n")
    : ["Quint の生成に失敗しました。", ...e.errors.map((x) => `- ${x.target}: ${x.reason}`)].join("\n");
