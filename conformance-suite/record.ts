import { lstat, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { err, ok } from "../generated/typescript/runtime.ts";
import type { Option, Result } from "../generated/typescript/runtime.ts";
import { Run } from "./domain/run.ts";
import type { Completed, Halted, HaltReason } from "./domain/run.ts";
import { RunName } from "./domain/values.ts";
import type { ModuleName, PlanName, Variant } from "./domain/values.ts";

const suiteVersion = "release-v5.3.7";

export type ModuleSummary = {
  readonly module: string;
  readonly variant: Variant;
  readonly outcome: string;
  readonly verdict: string;
  readonly reason: string;
  readonly loadAtStart: number;
  readonly loadAtEnd: number;
};

export type Summary = {
  readonly planName: string;
  readonly opCommit: string;
  readonly suiteVersion: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly state: "Completed" | "Halted";
  readonly haltReason: HaltReason | null;
  readonly succeeded: boolean;
  readonly modules: readonly ModuleSummary[];
  readonly notRun: readonly string[];
};

export type Execution = { readonly planName: PlanName; readonly opCommit: string; readonly startedAt: Date; readonly finishedAt: Date };

export const summarize = (run: Completed | Halted, execution: Execution): Summary => ({
  planName: execution.planName,
  opCommit: execution.opCommit,
  suiteVersion,
  startedAt: execution.startedAt.toISOString(),
  finishedAt: execution.finishedAt.toISOString(),
  state: run.kind,
  haltReason: run.kind === "Halted" ? run.reason : null,
  succeeded: Run.overall(run).kind === "Succeeded",
  modules: run.recorded.map(({ module, outcome, verdict, load }) => ({
    module: module.name,
    variant: module.variant,
    outcome: outcome.kind,
    verdict: verdict.kind,
    reason: verdict.reason,
    loadAtStart: load.start,
    loadAtEnd: load.end,
  })),
  notRun: run.kind === "Halted" ? run.remaining.map((module) => module.name) : [],
});

const cell = (value: string): string => value.replaceAll("|", "\\|").replaceAll(/\r?\n/gu, " ");

export const markdownTable = (summary: Summary): string => {
  const halted = summary.haltReason === null ? "" : ` (${summary.haltReason})`;
  return [
    `計画: ${summary.planName} / OP: ${summary.opCommit} / 試験サーバー: ${summary.suiteVersion}`,
    `状態: ${summary.state}${halted} / 全体: ${summary.succeeded ? "成功" : "失敗"}`,
    "",
    "| モジュール | 結果 | 判定 | 理由 | 開始時の負荷 | 終了時の負荷 |",
    "| --- | --- | --- | --- | --- | --- |",
    ...summary.modules.map(
      (row) =>
        `| ${cell(row.module)} | ${row.outcome} | ${row.verdict} | ${cell(row.reason)} | ${row.loadAtStart.toFixed(2)} | ${row.loadAtEnd.toFixed(2)} |`,
    ),
    ...summary.notRun.map((module) => `| ${cell(module)} | 未実行 | - | - | - | - |`),
  ].join("\n");
};

export const pageSourcesIn = (value: unknown): readonly string[] => {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]: readonly [string, unknown]) =>
    key === "page_source" && typeof child === "string" ? [child] : pageSourcesIn(child),
  );
};

const writeNew = async (directory: string, stem: string, extension: string, content: string, attempt = 1): Promise<void> => {
  const name = attempt === 1 ? stem : `${stem}-${attempt}`;
  try {
    await writeFile(join(directory, `${name}.${extension}`), content, { mode: 0o600, flag: "wx" });
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    await writeNew(directory, stem, extension, content, attempt + 1);
  }
};

// シンボリックリンクの先を調べないように lstat を使う
const entryAt = async (path: string) => {
  try {
    return await lstat(path);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  }
};

const isDirectory = async (path: string): Promise<boolean> => (await entryAt(path))?.isDirectory() === true;

const runNames = async (root: string): Promise<readonly RunName[]> => {
  const runs = join(root, "runs");
  if (!(await isDirectory(root)) || !(await isDirectory(runs))) return [];
  const entries = await readdir(runs, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const name = RunName.parse(entry.name);
      return name.kind === "Ok" ? [name.value] : [];
    })
    .sort();
};

export const cleanRuns = async (root: string, target: Option<RunName>): Promise<Result<readonly RunName[], "UnknownRun">> => {
  const names = await runNames(root);
  if (target.kind === "Some" && !names.includes(target.value)) return err("UnknownRun");
  const cleaned: RunName[] = [];
  for (const name of target.kind === "Some" ? [target.value] : names) {
    let removed = false;
    for (const child of ["logs", "pages"]) {
      const path = join(root, "runs", name, child);
      if ((await entryAt(path)) === undefined) continue;
      await rm(path, { recursive: true, force: true });
      removed = true;
    }
    if (removed) cleaned.push(name);
  }
  return ok(cleaned);
};

export const countRunsWithLogs = async (root: string): Promise<number> => {
  let count = 0;
  for (const name of await runNames(root)) {
    const logs = join(root, "runs", name, "logs");
    if ((await isDirectory(logs)) && (await readdir(logs)).length > 0) count += 1;
  }
  return count;
};

export type RunRecord = {
  readonly directory: string;
  readonly saveLog: (module: ModuleName, entries: readonly unknown[]) => Promise<void>;
  readonly saveSummary: (summary: Summary) => Promise<void>;
};

export const createRunRecord = async (root: string, startedAt: Date): Promise<RunRecord> => {
  const runs = join(root, "runs");
  await mkdir(runs, { recursive: true, mode: 0o700 });
  const directory = join(runs, RunName.from(startedAt.toISOString().replaceAll(/[:.]/gu, "-")));
  const [logs, pages] = [join(directory, "logs"), join(directory, "pages")];
  for (const created of [directory, logs, pages]) await mkdir(created, { mode: 0o700 });
  return {
    directory,
    saveLog: async (module, entries) => {
      const stem = module.replaceAll(/[^A-Za-z0-9_-]/gu, "_");
      await writeNew(logs, stem, "json", JSON.stringify(entries, null, 2));
      for (const [index, source] of pageSourcesIn(entries).entries()) await writeNew(pages, `${stem}-${index + 1}`, "html", source);
    },
    saveSummary: (summary) => writeNew(directory, "summary", "json", `${JSON.stringify(summary, null, 2)}\n`),
  };
};
