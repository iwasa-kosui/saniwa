import { spawnSync } from "node:child_process";
import { quintBin } from "./paths.ts";

export type QuintRun = {
  readonly status: number | null;
  readonly output: string;
  readonly milliseconds: number;
  readonly timedOut: boolean;
};

const apalachePids = (): readonly number[] => {
  const r = spawnSync("pgrep", ["-f", "apalache.jar"], { encoding: "utf8" });
  return r.stdout
    .split("\n")
    .map((x) => Number.parseInt(x, 10))
    .filter((x) => Number.isInteger(x));
};

export const runQuint = (args: readonly string[], options: { readonly timeoutMs: number }): QuintRun => {
  const before = new Set(apalachePids());
  const started = Date.now();
  const r = spawnSync(quintBin, [...args], {
    encoding: "utf8",
    timeout: options.timeoutMs,
    killSignal: "SIGKILL",
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, JAVA_TOOL_OPTIONS: "-Xmx4g" },
  });
  for (const pid of apalachePids()) {
    if (!before.has(pid)) process.kill(pid, "SIGKILL");
  }
  return {
    status: r.status,
    output: `${r.stdout}${r.stderr}`,
    milliseconds: Date.now() - started,
    timedOut: r.error !== undefined && "code" in r.error && r.error.code === "ETIMEDOUT",
  };
};

export type Verdict = "holds" | "violated" | "unreached" | "error" | "timeout";

export const verdictOf = (run: QuintRun): Verdict => {
  if (run.timedOut) return "timeout";
  if (run.output.includes("[violation]")) return "violated";
  if (run.output.includes("[ok]")) return "holds";
  if (run.output.includes("no trace reached") || run.output.includes("none is reached") || run.output.includes("not reached")) return "unreached";
  return "error";
};
