import { Result } from "../result.ts";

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
