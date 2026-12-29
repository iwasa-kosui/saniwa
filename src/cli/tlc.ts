import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Brand } from "../ir/name.ts";
import { Result } from "../result.ts";
import { checkOutDir, quintBin } from "./paths.ts";

export type TlcWorkers = Brand<number, "TlcWorkers">;
export type MaxHeap = Brand<string, "MaxHeap">;
export type TimeLimitMs = Brand<number, "TimeLimitMs">;

const isWorkers = (n: number): n is TlcWorkers => Number.isInteger(n) && n >= 1 && n <= 64;
const isMaxHeap = (s: string): s is MaxHeap => /^-Xmx[1-9]\d*[MG]$/u.test(s);
const isTimeLimit = (n: number): n is TimeLimitMs => Number.isInteger(n) && n >= 1000;

export const TlcWorkers = {
  parse: (n: number): Result<TlcWorkers, string> =>
    isWorkers(n) ? Result.ok(n) : Result.err(`workers は 1 から 64 の整数にしてください: ${n}`),
};
export const MaxHeap = {
  parse: (s: string): Result<MaxHeap, string> =>
    isMaxHeap(s) ? Result.ok(s) : Result.err(`maxHeap は -Xmx4G のような形式にしてください: ${s}`),
};
export const TimeLimitMs = {
  parse: (n: number): Result<TimeLimitMs, string> =>
    isTimeLimit(n) ? Result.ok(n) : Result.err(`時間の上限は 1 秒以上の整数ミリ秒にしてください: ${n}`),
};

export type TlcSettings = {
  readonly workers: TlcWorkers;
  readonly maxHeap: MaxHeap;
  readonly timeLimit: TimeLimitMs;
};

export type TlcConfigFile = { readonly workers?: TlcWorkers; readonly maxHeap?: MaxHeap };

export const defaultTlcSettings = (): Result<TlcSettings, string> => {
  const workers = TlcWorkers.parse(4);
  if (!workers.ok) return workers;
  const maxHeap = MaxHeap.parse("-Xmx4G");
  if (!maxHeap.ok) return maxHeap;
  const timeLimit = TimeLimitMs.parse(60_000);
  if (!timeLimit.ok) return timeLimit;
  return Result.ok({ workers: workers.value, maxHeap: maxHeap.value, timeLimit: timeLimit.value });
};

const isRecord = (x: unknown): x is Readonly<Record<string, unknown>> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

export const parseTlcConfig = (text: string): Result<TlcConfigFile, string> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return Result.err("TLC の設定が JSON として読めません");
  }
  if (!isRecord(parsed)) return Result.err("TLC の設定は JSON のオブジェクトにしてください");
  const unknownKeys = Object.keys(parsed).filter((k) => k !== "workers" && k !== "maxHeap");
  if (unknownKeys.length > 0) return Result.err(`TLC の設定に未対応のキーがあります: ${unknownKeys.join("、")}`);
  const { workers, maxHeap } = parsed;
  let result: TlcConfigFile = {};
  if (workers !== undefined) {
    if (typeof workers !== "number") return Result.err("workers は整数にしてください");
    const w = TlcWorkers.parse(workers);
    if (!w.ok) return w;
    result = { ...result, workers: w.value };
  }
  if (maxHeap !== undefined) {
    if (typeof maxHeap !== "string") return Result.err("maxHeap は文字列にしてください");
    const h = MaxHeap.parse(maxHeap);
    if (!h.ok) return h;
    result = { ...result, maxHeap: h.value };
  }
  return Result.ok(result);
};

export const mergeTlcSettings = (base: TlcSettings, file: TlcConfigFile): TlcSettings => ({
  ...base,
  ...(file.workers === undefined ? {} : { workers: file.workers }),
  ...(file.maxHeap === undefined ? {} : { maxHeap: file.maxHeap }),
});

export const writeQuintTlcConfig = (settings: TlcSettings): string => {
  fs.mkdirSync(checkOutDir, { recursive: true });
  const file = path.join(checkOutDir, "tlc-config.json");
  fs.writeFileSync(file, JSON.stringify({ workers: settings.workers, maxHeap: settings.maxHeap }));
  return file;
};

export type TlcProperty =
  | { readonly kind: "invariant"; readonly name: string }
  | { readonly kind: "observation"; readonly name: string };

export type TlcOutcome =
  | { readonly kind: "exhausted"; readonly generated: number; readonly distinct: number; readonly depth: number }
  | { readonly kind: "partial"; readonly generated: number; readonly distinct: number; readonly depth: number }
  | { readonly kind: "violated"; readonly invariant: string | undefined }
  | { readonly kind: "observed" }
  | { readonly kind: "unobserved"; readonly generated: number; readonly distinct: number; readonly depth: number }
  | { readonly kind: "error"; readonly message: string };

export type TlcRun = { readonly outcome: TlcOutcome; readonly milliseconds: number };

const toCount = (s: string | undefined): number => Number.parseInt((s ?? "0").replaceAll(",", ""), 10);

const lastMatch = (text: string, pattern: RegExp): RegExpExecArray | undefined => [...text.matchAll(pattern)].at(-1);

export const outcomeOf = (output: string, timedOut: boolean): TlcOutcome => {
  const final = lastMatch(output, /(\d[\d,]*) states generated, (\d[\d,]*) distinct states found, (\d[\d,]*) states left on queue/gu);
  const complete = /The depth of the complete state graph search is (\d+)/u.exec(output);
  const exhausted = (): TlcOutcome =>
    final === undefined || complete === null
      ? { kind: "error", message: "TLC の探索結果の状態数を読み取れません" }
      : { kind: "exhausted", generated: toCount(final[1]), distinct: toCount(final[2]), depth: toCount(complete[1]) };
  if (timedOut) {
    const progress = lastMatch(output, /Progress\((\d+)\) at \S+ \S+: ([\d,]+) states generated.*?, ([\d,]+) distinct states found/gu);
    if (progress === undefined) return { kind: "error", message: "時間切れまでに TLC の進捗が出力されませんでした" };
    return {
      kind: "partial",
      generated: toCount(progress[2]),
      distinct: toCount(progress[3]),
      depth: Math.max(1, toCount(progress[1]) - 1),
    };
  }
  if (output.includes("[observed]")) return { kind: "observed" };
  if (output.includes("[violation]")) {
    const named = /Invariant (\S+) is violated/u.exec(output);
    return { kind: "violated", invariant: named?.[1] };
  }
  if (output.includes("No reachable state satisfies")) {
    const o = exhausted();
    return o.kind === "exhausted" ? { ...o, kind: "unobserved" } : o;
  }
  if (output.includes("[ok]")) return exhausted();
  return { kind: "error", message: output.split("\n").filter((l) => l.trim() !== "").slice(-8).join("\n") };
};

const progressGraceMs = 15_000;

const checkerPattern = /(^|\/)java\s.*(tlc2\.TLC|apalache\.jar|tla2tools)/u;

export const checkerProcesses = (): readonly number[] => {
  const r = spawnSync("ps", ["-axo", "pid=,command="], { encoding: "utf8" });
  return r.stdout.split("\n").flatMap((line) => {
    const m = /^\s*(\d+)\s+(.*)$/u.exec(line);
    const pid = m?.[1];
    const command = m?.[2];
    if (pid === undefined || command === undefined || !checkerPattern.test(command)) return [];
    return [Number.parseInt(pid, 10)];
  });
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const waitUntilIdle = async (waitMs: number, say: (line: string) => void): Promise<Result<void, string>> => {
  const started = Date.now();
  let announced = false;
  for (;;) {
    const others = checkerProcesses();
    if (others.length === 0) return Result.ok(undefined);
    if (!announced) say(`他の検査 (プロセス ${others.join("、")}) が動いています。終わるまで待ちます`);
    announced = true;
    if (Date.now() - started > waitMs) return Result.err("他の検査が終わらないため、検査を開始しません");
    await sleep(5000);
  }
};

const signalGroup = (pid: number, signal: NodeJS.Signals): void => {
  try {
    process.kill(-pid, signal);
  } catch {
    return;
  }
};

const signalProcess = (pid: number, signal: NodeJS.Signals): void => {
  try {
    process.kill(pid, signal);
  } catch {
    return;
  }
};

export const stopLeftovers = async (known: ReadonlySet<number>): Promise<void> => {
  const leftovers = checkerProcesses().filter((p) => !known.has(p));
  for (const pid of leftovers) signalProcess(pid, "SIGTERM");
  if (leftovers.length === 0) return;
  await sleep(1500);
  for (const pid of checkerProcesses().filter((p) => leftovers.includes(p))) signalProcess(pid, "SIGKILL");
};

export const runQuintTlc = (file: string, property: TlcProperty, settings: TlcSettings, configFile: string): Promise<TlcRun> =>
  new Promise((resolve) => {
    const started = Date.now();
    const propertyArgs =
      property.kind === "invariant" ? ["--invariant", property.name] : ["--no-invariant", "--observation", property.name];
    const child = spawn(quintBin, ["verify", file, "--backend=tlc", "--tlc-config", configFile, ...propertyArgs, "--verbosity=3"], {
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let timedOut = false;
    let tlcTimer: NodeJS.Timeout | undefined;
    const stop = (): void => {
      timedOut = true;
      if (child.pid !== undefined) signalGroup(child.pid, "SIGTERM");
      const pid = child.pid;
      setTimeout(() => {
        if (pid !== undefined) signalGroup(pid, "SIGKILL");
      }, 3000).unref();
    };
    const hardTimer = setTimeout(stop, settings.timeLimit + 120_000);
    const finish = (outcome: TlcOutcome): void => {
      clearTimeout(hardTimer);
      if (tlcTimer !== undefined) clearTimeout(tlcTimer);
      resolve({ outcome, milliseconds: Date.now() - started });
    };
    const stopWhenProgressSeen = (waitedMs: number): void => {
      if (output.includes("Progress(") || waitedMs >= progressGraceMs) stop();
      else tlcTimer = setTimeout(() => stopWhenProgressSeen(waitedMs + 1000), 1000);
    };
    const onData = (data: Buffer): void => {
      output += data.toString();
      if (tlcTimer === undefined && output.includes("Running TLC model checker")) {
        tlcTimer = setTimeout(() => stopWhenProgressSeen(0), settings.timeLimit);
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("error", (e) => finish({ kind: "error", message: e.message }));
    child.on("close", () => finish(outcomeOf(output, timedOut)));
  });
