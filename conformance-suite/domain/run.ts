import { err, ok } from "../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../generated/typescript/runtime.ts";
import { Expectation } from "./expectation.ts";
import type { Verdict } from "./expectation.ts";
import type { ModuleOutcome } from "./module-result.ts";
import type { LoadAverage, ModuleName, PlanModule } from "./values.ts";

export type HaltReason = "LowMemory" | "EnvironmentStopped";

export type ModuleLoad = { readonly start: LoadAverage; readonly end: LoadAverage };
export const ModuleLoad = {
  of: (start: LoadAverage, end: LoadAverage): ModuleLoad => ({ start, end }),
};

export type Recorded = {
  readonly module: PlanModule;
  readonly outcome: ModuleOutcome;
  readonly verdict: Verdict;
  readonly load: ModuleLoad;
};

export type Running = {
  readonly kind: "Running";
  readonly remaining: readonly [PlanModule, ...PlanModule[]];
  readonly recorded: readonly Recorded[];
};
export type Completed = { readonly kind: "Completed"; readonly recorded: readonly Recorded[] };
export type Halted = {
  readonly kind: "Halted";
  readonly reason: HaltReason;
  readonly remaining: readonly PlanModule[];
  readonly recorded: readonly Recorded[];
};
export type Run = Running | Completed | Halted;

export type Overall = { readonly kind: "Succeeded" } | { readonly kind: "NotSucceeded" };

export type UnknownModules = { readonly names: readonly ModuleName[] };

const proceed = (remaining: readonly PlanModule[], recorded: readonly Recorded[]): Running | Completed => {
  const [next, ...rest] = remaining;
  return next === undefined ? { kind: "Completed", recorded } : { kind: "Running", remaining: [next, ...rest], recorded };
};

export const Run = {
  select: (modules: readonly PlanModule[], requested: readonly ModuleName[]): Result<readonly PlanModule[], UnknownModules> => {
    if (requested.length === 0) return ok(modules);
    const names = requested.filter((name) => !modules.some((module) => module.name === name));
    return names.length > 0 ? err({ names }) : ok(modules.filter((module) => requested.includes(module.name)));
  },
  start: (modules: readonly PlanModule[]): Running | Completed => proceed(modules, []),
  record: (run: Running, outcome: ModuleOutcome, expectation: Option<Expectation>, load: ModuleLoad): Running | Completed | Halted => {
    const [module, ...rest] = run.remaining;
    const recorded = [...run.recorded, { module, outcome, verdict: Expectation.judge(outcome, expectation), load }];
    return outcome.kind === "EnvironmentStopped"
      ? { kind: "Halted", reason: "EnvironmentStopped", remaining: rest, recorded }
      : proceed(rest, recorded);
  },
  halt: (run: Running, reason: HaltReason): Halted => ({ kind: "Halted", reason, remaining: run.remaining, recorded: run.recorded }),
  overall: (run: Completed | Halted): Overall =>
    run.kind === "Completed" && run.recorded.every(({ verdict }) => verdict.kind === "Accepted")
      ? { kind: "Succeeded" }
      : { kind: "NotSucceeded" },
};
