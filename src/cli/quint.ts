import { quintBin } from "./paths.ts";
import { runGrouped } from "./process.ts";
import type { RunOutput } from "./process.ts";

export type QuintRun = RunOutput;

export const runQuint = (args: readonly string[], options: { readonly timeoutMs: number }): Promise<QuintRun> =>
  runGrouped(quintBin, args, {
    timeoutMs: options.timeoutMs,
    env: { ...process.env, JAVA_TOOL_OPTIONS: "-Xmx4g" },
  });

export type Verdict = "holds" | "violated" | "unreached" | "error" | "timeout";

export const verdictOf = (run: QuintRun): Verdict => {
  if (run.timedOut) return "timeout";
  if (run.output.includes("[violation]")) return "violated";
  if (run.output.includes("[ok]")) return "holds";
  if (run.output.includes("no trace reached") || run.output.includes("none is reached") || run.output.includes("not reached")) return "unreached";
  return "error";
};
