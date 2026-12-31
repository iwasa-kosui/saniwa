import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Brand } from "../ir/name.ts";
import { Result } from "../result.ts";
import { checkOutDir, quintBin, tlcTmpRoot } from "./paths.ts";
import { guardSignals, ownedProcesses, readProcessTable, signalGroup, signalProcess } from "./process.ts";
import type { OwnedScope, ProcessReader, ProcessRow } from "./process.ts";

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

export type TlcRun = {
  readonly outcome: TlcOutcome;
  readonly milliseconds: number;
  readonly group: number | undefined;
  readonly cleanup: Result<void, string>;
};

const toCount = (s: string | undefined): number => Number.parseInt((s ?? "0").replaceAll(",", ""), 10);

const lastMatch = (text: string, pattern: RegExp): RegExpExecArray | undefined => [...text.matchAll(pattern)].at(-1);

const violationLine = /Invariant (\S+) is violated/u;

export const outcomeOf = (output: string, timedOut: boolean): TlcOutcome => {
  const final = lastMatch(output, /(\d[\d,]*) states generated, (\d[\d,]*) distinct states found, (\d[\d,]*) states left on queue/gu);
  const complete = /The depth of the complete state graph search is (\d+)/u.exec(output);
  const exhausted = (): TlcOutcome =>
    final === undefined || complete === null
      ? { kind: "error", message: "TLC の探索結果の状態数を読み取れません" }
      : { kind: "exhausted", generated: toCount(final[1]), distinct: toCount(final[2]), depth: toCount(complete[1]) };
  const violatedName = violationLine.exec(output)?.[1];
  const observationHit = violatedName !== undefined && /noObservation\d+/u.test(violatedName);
  if (output.includes("[violation]") || (violatedName !== undefined && !observationHit)) {
    return { kind: "violated", invariant: violatedName };
  }
  if (output.includes("[observed]") || observationHit) return { kind: "observed" };
  if (output.includes("No reachable state satisfies")) {
    const o = exhausted();
    return o.kind === "exhausted" ? { ...o, kind: "unobserved" } : o;
  }
  if (output.includes("[ok]")) return exhausted();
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
  return { kind: "error", message: output.split("\n").filter((l) => l.trim() !== "").slice(-8).join("\n") };
};

const progressGraceMs = 15_000;

const checkerPattern = /(^|\/)java\s.*(tlc2\.TLC|apalache\.jar|tla2tools)/u;

export const checkerProcesses = (read: ProcessReader = readProcessTable): Result<readonly number[], string> => {
  const table = read();
  return table.ok ? Result.ok(table.value.filter((p) => checkerPattern.test(p.command)).map((p) => p.pid)) : table;
};

export const stopTargets = (table: readonly ProcessRow[], scope: OwnedScope): readonly ProcessRow[] =>
  ownedProcesses(table, scope).filter((p) => checkerPattern.test(p.command));

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const waitUntilIdle = async (
  waitMs: number,
  say: (line: string) => void,
  read: ProcessReader = readProcessTable,
): Promise<Result<void, string>> => {
  const started = Date.now();
  let announced = false;
  for (;;) {
    const others = checkerProcesses(read);
    if (!others.ok) return Result.err(`他の検査が動いているか確認できないため、検査を開始しません: ${others.error}`);
    if (others.value.length === 0) return Result.ok(undefined);
    if (!announced) say(`他の検査 (プロセス ${others.value.join("、")}) が動いています。終わるまで待ちます`);
    announced = true;
    if (Date.now() - started > waitMs) return Result.err("他の検査が終わらないため、検査を開始しません");
    await sleep(5000);
  }
};

const ownedCheckers = (groups: readonly number[], read: ProcessReader): Result<readonly number[], string> => {
  const table = read();
  return table.ok ? Result.ok(stopTargets(table.value, { root: process.pid, groups }).map((p) => p.pid)) : table;
};

const mayRemain = (reason: string): Result<void, string> =>
  Result.err(`検査のプロセスが残っている可能性があります。後片付けのためのプロセスの一覧を読めません: ${reason}`);

export const stopLeftovers = async (
  groups: readonly number[],
  read: ProcessReader = readProcessTable,
): Promise<Result<void, string>> => {
  const leftovers = ownedCheckers(groups, read);
  if (!leftovers.ok) return mayRemain(leftovers.error);
  for (const pid of leftovers.value) signalProcess(pid, "SIGTERM");
  if (leftovers.value.length === 0) return Result.ok(undefined);
  await sleep(1500);
  const remaining = ownedCheckers(groups, read);
  if (!remaining.ok) return mayRemain(remaining.error);
  for (const pid of remaining.value.filter((p) => leftovers.value.includes(p))) signalProcess(pid, "SIGKILL");
  return Result.ok(undefined);
};

export type RunTmp = Brand<string, "RunTmp">;

const runTmpPrefix = "run-";
const isRunTmp = (s: string): s is RunTmp => path.basename(s).startsWith(runTmpPrefix);

export const makeRunTmp = (root: string): Result<RunTmp, string> => {
  try {
    fs.mkdirSync(root, { recursive: true });
    const dir = fs.mkdtempSync(path.join(root, runTmpPrefix));
    return isRunTmp(dir) ? Result.ok(dir) : Result.err(`一時フォルダの名前が想定と異なります: ${dir}`);
  } catch (e) {
    return Result.err(`一時フォルダを作れません: ${e instanceof Error ? e.message : String(e)}`);
  }
};

export const removeRunTmp = (root: string, dir: string): Result<void, string> => {
  const resolved = path.resolve(dir);
  if (path.dirname(resolved) !== path.resolve(root) || !isRunTmp(resolved)) {
    return Result.err(`この実行で作った一時フォルダではないため消しません: ${dir}`);
  }
  try {
    fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    return Result.ok(undefined);
  } catch (e) {
    return Result.err(`一時フォルダを消せません: ${resolved} (${e instanceof Error ? e.message : String(e)})`);
  }
};

export type TmpLeftover = { readonly path: string; readonly bytes: number };

const bytesUnder = (target: string): number => {
  try {
    const stat = fs.lstatSync(target);
    if (stat.isDirectory()) return fs.readdirSync(target).reduce((sum, name) => sum + bytesUnder(path.join(target, name)), 0);
    return stat.isFile() ? stat.size : 0;
  } catch {
    return 0;
  }
};

export const findTlcTmpLeftovers = (dir: string): readonly TmpLeftover[] => {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith("quint-tlc-"))
      .map((d) => ({ path: path.join(dir, d.name), bytes: bytesUnder(path.join(dir, d.name)) }));
  } catch {
    return [];
  }
};

export const runQuintTlc = (file: string, property: TlcProperty, settings: TlcSettings, configFile: string): Promise<TlcRun> =>
  new Promise((resolve) => {
    const started = Date.now();
    const tmp = makeRunTmp(tlcTmpRoot);
    if (!tmp.ok) {
      resolve({ outcome: { kind: "error", message: tmp.error }, milliseconds: 0, group: undefined, cleanup: Result.ok(undefined) });
      return;
    }
    const propertyArgs =
      property.kind === "invariant" ? ["--invariant", property.name] : ["--no-invariant", "--observation", property.name];
    // 子を起動する前に登録する。起動の直後に届いたシグナルでも、子を残さない
    let group: number | undefined;
    const killGroup = (signal: NodeJS.Signals): void => {
      if (group !== undefined) signalGroup(group, signal);
    };
    const release = guardSignals(
      process,
      () => killGroup("SIGKILL"),
      (code) => {
        removeRunTmp(tlcTmpRoot, tmp.value);
        process.exit(code);
      },
    );
    const child = spawn(quintBin, ["verify", file, "--backend=tlc", "--tlc-config", configFile, ...propertyArgs, "--verbosity=3"], {
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, TMPDIR: tmp.value },
    });
    group = child.pid;
    let output = "";
    let timedOut = false;
    let tlcTimer: NodeJS.Timeout | undefined;
    const stop = (): void => {
      timedOut = true;
      killGroup("SIGTERM");
      setTimeout(() => killGroup("SIGKILL"), 3000).unref();
    };
    const hardTimer = setTimeout(stop, settings.timeLimit + 120_000);
    const finish = (outcome: TlcOutcome): void => {
      clearTimeout(hardTimer);
      if (tlcTimer !== undefined) clearTimeout(tlcTimer);
      killGroup("SIGKILL");
      release();
      resolve({ outcome, milliseconds: Date.now() - started, group, cleanup: removeRunTmp(tlcTmpRoot, tmp.value) });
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
    child.on("exit", () => killGroup("SIGKILL"));
    child.on("close", () => finish(outcomeOf(output, timedOut)));
  });
