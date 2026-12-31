import { spawn, spawnSync } from "node:child_process";
import { Result } from "../result.ts";

export type ProcessRow = {
  readonly pid: number;
  readonly ppid: number;
  readonly pgid: number;
  readonly command: string;
};

export type OwnedScope = {
  readonly root: number;
  readonly groups: readonly number[];
};

export type SignalOutcome = "sent" | "gone";

export type RunOutput = {
  readonly status: number | null;
  readonly output: string;
  readonly milliseconds: number;
  readonly timedOut: boolean;
};

export type StopSignal = "SIGINT" | "SIGTERM" | "SIGHUP";

export type SignalTarget = {
  on(event: StopSignal, listener: () => void): unknown;
  off(event: StopSignal, listener: () => void): unknown;
};

export type ProcessSource = {
  readonly command: string;
  readonly args: readonly string[];
};

export type ProcessReader = () => Result<readonly ProcessRow[], string>;

const rowPattern = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/u;

export const parseProcessTable = (text: string): readonly ProcessRow[] =>
  text.split("\n").flatMap((line): readonly ProcessRow[] => {
    const m = rowPattern.exec(line);
    const pid = Number.parseInt(m?.[1] ?? "", 10);
    const ppid = Number.parseInt(m?.[2] ?? "", 10);
    const pgid = Number.parseInt(m?.[3] ?? "", 10);
    const command = m?.[4];
    if (command === undefined || !Number.isInteger(pid) || !Number.isInteger(ppid) || !Number.isInteger(pgid)) return [];
    return [{ pid, ppid, pgid, command }];
  });

const psSource: ProcessSource = { command: "ps", args: ["-axo", "pid=,ppid=,pgid=,command="] };

const processTableMaxBuffer = 256 * 1024 * 1024;

export const readProcessTable = (source: ProcessSource = psSource): Result<readonly ProcessRow[], string> => {
  const r = spawnSync(source.command, [...source.args], { encoding: "utf8", maxBuffer: processTableMaxBuffer });
  if (r.status === 0) return Result.ok(parseProcessTable(r.stdout));
  const reason = r.error?.message ?? (r.stderr.trim() === "" ? `終了状態 ${r.status}` : r.stderr.trim());
  return Result.err(`${source.command} でプロセスの一覧を読めません: ${reason}`);
};

const descendantPids = (table: readonly ProcessRow[], root: number): ReadonlySet<number> => {
  const visit = (found: ReadonlySet<number>, frontier: readonly number[]): ReadonlySet<number> => {
    const next = table.filter((p) => frontier.includes(p.ppid) && !found.has(p.pid)).map((p) => p.pid);
    return next.length === 0 ? found : visit(new Set([...found, ...next]), next);
  };
  return visit(new Set<number>(), [root]);
};

export const ownedProcesses = (table: readonly ProcessRow[], scope: OwnedScope): readonly ProcessRow[] => {
  const descendants = descendantPids(table, scope.root);
  return table.filter((p) => p.pid !== scope.root && (descendants.has(p.pid) || scope.groups.includes(p.pgid)));
};

const signalTo = (target: number, signal: NodeJS.Signals): Result<SignalOutcome, string> => {
  try {
    process.kill(target, signal);
    return Result.ok("sent");
  } catch (e) {
    if (e instanceof Error && "code" in e && e.code === "ESRCH") return Result.ok("gone");
    return Result.err(e instanceof Error ? e.message : String(e));
  }
};

export const signalProcess = (pid: number, signal: NodeJS.Signals): Result<SignalOutcome, string> => signalTo(pid, signal);

export const signalGroup = (pgid: number, signal: NodeJS.Signals): Result<SignalOutcome, string> => signalTo(-pgid, signal);

export const guardSignals = (
  target: SignalTarget,
  stop: () => void,
  exit: (code: number) => void,
): (() => void) => {
  const onInterrupt = (): void => {
    stop();
    exit(130);
  };
  const onTerminate = (): void => {
    stop();
    exit(143);
  };
  const onHangup = (): void => {
    stop();
    exit(129);
  };
  target.on("SIGINT", onInterrupt);
  target.on("SIGTERM", onTerminate);
  target.on("SIGHUP", onHangup);
  return () => {
    target.off("SIGINT", onInterrupt);
    target.off("SIGTERM", onTerminate);
    target.off("SIGHUP", onHangup);
  };
};

export const exitAfterStop = (code: number): void => process.exit(code);

export type GroupedOptions = {
  readonly timeoutMs: number;
  readonly env?: NodeJS.ProcessEnv;
  readonly onExit?: () => void;
};

export const runGrouped = (command: string, args: readonly string[], options: GroupedOptions): Promise<RunOutput> =>
  new Promise((resolve) => {
    const started = Date.now();
    // 子を起動する前に登録する。起動の直後に届いたシグナルでも、子を残さない
    let group: number | undefined;
    const stopGroup = (): void => {
      if (group !== undefined) signalGroup(group, "SIGKILL");
    };
    const release = guardSignals(
      process,
      stopGroup,
      (code) => {
        options.onExit?.();
        exitAfterStop(code);
      },
    );
    const child = spawn(command, [...args], {
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      ...(options.env === undefined ? {} : { env: options.env }),
    });
    group = child.pid;
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      stopGroup();
    }, options.timeoutMs);
    const finish = (status: number | null, extra: string): void => {
      clearTimeout(timer);
      stopGroup();
      release();
      resolve({ status, output: `${stdout}${stderr}${extra}`, milliseconds: Date.now() - started, timedOut });
    };
    child.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
    });
    child.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });
    child.on("error", (e) => finish(null, e.message));
    child.on("exit", stopGroup);
    child.on("close", (status) => finish(status, ""));
  });
