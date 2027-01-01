import { err, ok } from "../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../generated/typescript/runtime.ts";
import { ServiceName } from "./values.ts";

export type Passed = { readonly kind: "Passed" };
export type Failed = { readonly kind: "Failed" };
export type Warning = { readonly kind: "Warning" };
export type Review = { readonly kind: "Review" };
export type Skipped = { readonly kind: "Skipped" };
export type Interrupted = { readonly kind: "Interrupted" };
export type TimedOut = { readonly kind: "TimedOut" };
export type EnvironmentStopped = { readonly kind: "EnvironmentStopped" };
export type ToolFailed = { readonly kind: "ToolFailed" };
export type ModuleOutcome = Passed | Failed | Warning | Review | Skipped | Interrupted | TimedOut | EnvironmentStopped | ToolFailed;

export type ReportFailure = "UnknownStatus" | "UnknownResult";

export type ServicesState = { readonly kind: "ServicesRunning" } | { readonly kind: "ServicesStopped" };

const requiredServices: readonly ServiceName[] = ["mongodb", "server", "nginx"].map((name) => ServiceName.from(name));

export const ServicesState = {
  of: (running: Option<readonly ServiceName[]>): ServicesState =>
    running.kind === "Some" && requiredServices.every((name) => running.value.includes(name))
      ? { kind: "ServicesRunning" }
      : { kind: "ServicesStopped" },
};

export type Attempt =
  | { readonly kind: "Reported"; readonly status: unknown; readonly result: unknown }
  | { readonly kind: "DeadlineExceeded" }
  | { readonly kind: "ApiFailed"; readonly services: ServicesState };

export const Attempt = {
  reported: (status: unknown, result: unknown): Attempt => ({ kind: "Reported", status, result }),
  deadlineExceeded: (): Attempt => ({ kind: "DeadlineExceeded" }),
  apiFailed: (services: ServicesState): Attempt => ({ kind: "ApiFailed", services }),
};

const finishedOutcomes: ReadonlyMap<unknown, ModuleOutcome> = new Map<unknown, ModuleOutcome>([
  ["PASSED", { kind: "Passed" }],
  ["FAILED", { kind: "Failed" }],
  ["WARNING", { kind: "Warning" }],
  ["REVIEW", { kind: "Review" }],
  ["SKIPPED", { kind: "Skipped" }],
]);

const fromReport = (status: unknown, result: unknown): Result<ModuleOutcome, ReportFailure> => {
  if (status === "INTERRUPTED") return ok({ kind: "Interrupted" });
  if (status !== "FINISHED") return err("UnknownStatus");
  const outcome = finishedOutcomes.get(result);
  return outcome === undefined ? err("UnknownResult") : ok(outcome);
};

export const ModuleOutcome = {
  fromReport,
  of: (attempt: Attempt): ModuleOutcome => {
    switch (attempt.kind) {
      case "Reported": {
        const outcome = fromReport(attempt.status, attempt.result);
        return outcome.kind === "Ok" ? outcome.value : { kind: "ToolFailed" };
      }
      case "DeadlineExceeded":
        return { kind: "TimedOut" };
      case "ApiFailed":
        return attempt.services.kind === "ServicesStopped" ? { kind: "EnvironmentStopped" } : { kind: "ToolFailed" };
    }
  },
};
