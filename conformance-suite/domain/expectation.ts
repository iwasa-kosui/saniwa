import { none, some } from "../../generated/typescript/runtime.ts";
import type { Option } from "../../generated/typescript/runtime.ts";
import type { ModuleOutcome } from "./module-result.ts";
import { Reason } from "./values.ts";
import type { ModuleName } from "./values.ts";

export type ExpectedOutcome = "Warning" | "Review" | "Skipped";
export type Expectation = { readonly module: ModuleName; readonly outcome: ExpectedOutcome; readonly reason: Reason };

export type Accepted = { readonly kind: "Accepted"; readonly reason: Reason };
export type Rejected = { readonly kind: "Rejected"; readonly reason: Reason };
export type Inconclusive = { readonly kind: "Inconclusive"; readonly reason: Reason };
export type Verdict = Accepted | Rejected | Inconclusive;

const reasons = {
  passed: Reason.from("合格"),
  failed: Reason.from("失敗"),
  interrupted: Reason.from("中断"),
  timedOut: Reason.from("時間切れ"),
  environmentStopped: Reason.from("試験の環境が停止した"),
  toolFailed: Reason.from("試験サーバーの API の呼び出しに失敗"),
  unexpected: Reason.from("期待する結果の一覧に無い"),
  different: Reason.from("期待と異なる結果"),
  outdated: Reason.from("期待する結果の一覧が古い"),
};

const accepted = (reason: Reason): Accepted => ({ kind: "Accepted", reason });
const rejected = (reason: Reason): Rejected => ({ kind: "Rejected", reason });
const inconclusive = (reason: Reason): Inconclusive => ({ kind: "Inconclusive", reason });

const judge = (outcome: ModuleOutcome, expectation: Option<Expectation>): Verdict => {
  switch (outcome.kind) {
    case "EnvironmentStopped":
      return inconclusive(reasons.environmentStopped);
    case "TimedOut":
      return inconclusive(reasons.timedOut);
    case "ToolFailed":
      return inconclusive(reasons.toolFailed);
    case "Failed":
      return rejected(reasons.failed);
    case "Interrupted":
      return rejected(reasons.interrupted);
    case "Passed":
      return expectation.kind === "None" ? accepted(reasons.passed) : rejected(reasons.outdated);
    case "Warning":
    case "Review":
    case "Skipped":
      if (expectation.kind === "None") return rejected(reasons.unexpected);
      return expectation.value.outcome === outcome.kind ? accepted(expectation.value.reason) : rejected(reasons.different);
  }
};

export const Expectation = {
  of: (module: ModuleName, outcome: ExpectedOutcome, reason: Reason): Expectation => ({ module, outcome, reason }),
  find: (expectations: readonly Expectation[], module: ModuleName): Option<Expectation> => {
    const found = expectations.find((expectation) => expectation.module === module);
    return found === undefined ? none() : some(found);
  },
  judge,
};
