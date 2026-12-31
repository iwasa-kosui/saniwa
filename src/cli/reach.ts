import { Result } from "../result.ts";
import type { TlcOutcome } from "./tlc.ts";

export type RandomReachOutput = {
  readonly output: string;
  readonly timedOut: boolean;
};

export type RandomReach = "reached" | "unreached" | "failed";

export type ScopeReaches = {
  readonly name: string;
  readonly reaches: readonly string[];
};

export type ReachJudgement =
  | { readonly kind: "reached" }
  | { readonly kind: "deferred"; readonly scopes: readonly string[] };

export type ReachFailure =
  | { readonly kind: "run-failed" }
  | { readonly kind: "unassigned" };

export const classifyRandomReach = (run: RandomReachOutput): RandomReach => {
  if (run.timedOut) return "failed";
  if (run.output.includes("[observed]")) return "reached";
  if (run.output.includes("[not observed]")) return "unreached";
  return "failed";
};

export const judgeRandomReach = (
  name: string,
  run: RandomReachOutput,
  scopes: readonly ScopeReaches[],
): Result<ReachJudgement, ReachFailure> => {
  switch (classifyRandomReach(run)) {
    case "reached":
      return Result.ok({ kind: "reached" });
    case "failed":
      return Result.err({ kind: "run-failed" });
    case "unreached": {
      const assigned = scopes.filter((s) => s.reaches.includes(name)).map((s) => s.name);
      return assigned.length === 0 ? Result.err({ kind: "unassigned" }) : Result.ok({ kind: "deferred", scopes: assigned });
    }
  }
};

export type ScopeReachVerdict = "reached" | "unreached" | "undetermined";

export const judgeScopeReach = (outcome: TlcOutcome): ScopeReachVerdict => {
  switch (outcome.kind) {
    case "observed":
      return "reached";
    case "unobserved":
      return "unreached";
    case "exhausted":
    case "partial":
    case "violated":
    case "error":
      return "undetermined";
  }
};

export type ScopeReachRun = {
  readonly outcome: TlcOutcome;
  readonly milliseconds: number;
  readonly problems: readonly string[];
};

export type ScopeReachReport =
  | { readonly kind: "judged"; readonly scope: string; readonly verdict: ScopeReachVerdict; readonly run: ScopeReachRun }
  | { readonly kind: "not-run"; readonly scope: string; readonly message: string };

export const resolveDeferredReach = (
  scopes: readonly string[],
  run: (scope: string) => Promise<Result<ScopeReachRun, string>>,
): Promise<readonly ScopeReachReport[]> =>
  scopes.reduce<Promise<readonly ScopeReachReport[]>>(async (previous, scope) => {
    const done = await previous;
    const r = await run(scope);
    const report: ScopeReachReport = r.ok
      ? { kind: "judged", scope, verdict: judgeScopeReach(r.value.outcome), run: r.value }
      : { kind: "not-run", scope, message: r.error };
    return [...done, report];
  }, Promise.resolve([]));

export type KnownViolationVerdict = "violated" | "resolved" | "undetermined";

export const judgeKnownViolation = (outcome: TlcOutcome): KnownViolationVerdict => {
  switch (outcome.kind) {
    case "violated":
      return "violated";
    case "exhausted":
      return "resolved";
    case "observed":
    case "unobserved":
    case "partial":
    case "error":
      return "undetermined";
  }
};
