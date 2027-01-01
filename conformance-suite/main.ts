import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";
import { loadavg } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { parseArgs } from "node:util";
import { describeError } from "../examples/typescript-op/server/report.ts";
import { err, none, ok, some } from "../generated/typescript/runtime.ts";
import type { Option, Result } from "../generated/typescript/runtime.ts";
import { createDocker } from "./docker.ts";
import { Run } from "./domain/run.ts";
import { ContainerPrefix, ModuleName, PlanName, RunName, Variant } from "./domain/values.ts";
import { executeModules, startSuite } from "./execution.ts";
import { expectations } from "./expectations.ts";
import { readOpAccount } from "./op-account.ts";
import { cleanRuns, countRunsWithLogs, createRunRecord, markdownTable, summarize } from "./record.ts";
import { suiteApi } from "./suite-api.ts";
import { suiteSettings } from "./suite-settings.ts";

const plans = {
  basic: {
    name: PlanName.from("oidcc-basic-certification-test-plan"),
    variant: Variant.from({ server_metadata: "discovery", client_registration: "static_client" }),
  },
  config: { name: PlanName.from("oidcc-config-certification-test-plan"), variant: Variant.from({}) },
} as const;

type RunCommand = {
  readonly kind: "Run";
  readonly account: string;
  readonly opCommit: string;
  readonly plan: keyof typeof plans;
  readonly modules: readonly ModuleName[];
};
type UpCommand = { readonly kind: "Up"; readonly refuseWhile: readonly ContainerPrefix[] };
type CleanCommand = { readonly kind: "Clean"; readonly target: Option<RunName> };
type Command = UpCommand | { readonly kind: "Down" } | CleanCommand | RunCommand;
type CommandFailure = "InvalidArguments" | "InvalidPrefix" | "InvalidRunName" | "InvalidOpCommit" | "UnknownPlan";

const commandFailureTexts: Readonly<Record<CommandFailure, string>> = {
  InvalidArguments:
    "引数を解釈できません。up [--refuse-while <接頭辞>]...、down、clean [--run <実行のディレクトリ名>]、または run --account <JSON のパス> --op-commit <コミット> [--plan basic|config] [--module <名前>]... を指定してください。",
  InvalidPrefix: "--refuse-while には、起動を拒否するコンテナ名の接頭辞を空でない文字列で指定してください。",
  InvalidRunName: "--run には .local/runs/ にある実行のディレクトリ名を指定してください。パスは指定できません。",
  InvalidOpCommit: "--op-commit には 7 桁から 40 桁の 16 進数のコミットを指定してください。",
  UnknownPlan: "--plan には basic か config を指定してください。",
};

const readArguments = (args: readonly string[]) => {
  try {
    const options = {
      account: { type: "string" },
      "op-commit": { type: "string" },
      plan: { type: "string" },
      module: { type: "string", multiple: true },
      "refuse-while": { type: "string", multiple: true },
      run: { type: "string" },
    } as const;
    return parseArgs({ args: [...args], options, allowPositionals: true });
  } catch {
    return undefined;
  }
};

const readUp = (prefixes: readonly string[]): Result<Command, CommandFailure> => {
  const parsed = prefixes.map((prefix) => ContainerPrefix.parse(prefix));
  const refuseWhile = parsed.flatMap((prefix) => (prefix.kind === "Ok" ? [prefix.value] : []));
  return refuseWhile.length === parsed.length ? ok({ kind: "Up", refuseWhile }) : err("InvalidPrefix");
};

const readClean = (target: string | undefined): Result<Command, CommandFailure> => {
  if (target === undefined) return ok({ kind: "Clean", target: none() });
  const run = RunName.parse(target);
  return run.kind === "Ok" ? ok({ kind: "Clean", target: some(run.value) }) : err("InvalidRunName");
};

const readCommand = (args: readonly string[]): Result<Command, CommandFailure> => {
  const given = readArguments(args);
  if (given === undefined || given.positionals.length !== 1) return err("InvalidArguments");
  const [name] = given.positionals;
  const { "refuse-while": refuseWhile, run: target, ...others } = given.values;
  const withoutOthers = Object.keys(others).length === 0;
  if (name === "up" && withoutOthers && target === undefined) return readUp(refuseWhile ?? []);
  if (refuseWhile !== undefined) return err("InvalidArguments");
  if (name === "clean" && withoutOthers) return readClean(target);
  if (target !== undefined) return err("InvalidArguments");
  if (name === "down" && withoutOthers) return ok({ kind: "Down" });
  const { account, "op-commit": opCommit, plan = "basic", module = [] } = others;
  if (name !== "run" || account === undefined || opCommit === undefined || module.includes("")) return err("InvalidArguments");
  if (!/^[0-9a-f]{7,40}$/u.test(opCommit)) return err("InvalidOpCommit");
  if (plan !== "basic" && plan !== "config") return err("UnknownPlan");
  return ok({ kind: "Run", account, opCommit, plan, modules: module.map((value) => ModuleName.from(value)) });
};

const docker = createDocker();
const localRoot = join(import.meta.dirname, ".local");

const fail = (message: string): void => {
  console.error(message);
  process.exitCode = 1;
};

const pause = (): Promise<void> => setTimeout(3_000);

const up = async ({ refuseWhile }: UpCommand): Promise<void> => {
  const dependencies = { api: suiteApi, docker, now: () => Date.now(), wait: pause, notify: (message: string) => console.log(message) };
  const started = await startSuite(dependencies, refuseWhile);
  if (started.kind === "Err") return fail(started.value);
  console.log("試験サーバーを起動しました。");
};

const down = async (): Promise<void> => {
  const removed = await docker.down();
  if (removed.kind === "Err") return fail(removed.value.message);
  console.log("試験サーバーのコンテナを削除しました。");
};

const clean = async ({ target }: CleanCommand): Promise<void> => {
  const cleaned = await cleanRuns(localRoot, target);
  if (cleaned.kind === "Err") return fail("指定した実行がありません。");
  if (cleaned.value.length === 0) return console.log("削除するログはありません。");
  console.log(`次の実行の生のログと画面を削除しました。\n${cleaned.value.join("\n")}`);
};

// issuer のホスト名はホストで解決できないことがあるため、ループバックに接続して Host ヘッダーで指定する
const respondsOnLoopback = (issuer: string): Promise<boolean> =>
  new Promise((resolve) => {
    const url = new URL(`${issuer}/.well-known/openid-configuration`);
    const secure = url.protocol === "https:";
    const options = {
      host: "127.0.0.1",
      port: url.port === "" ? (secure ? 443 : 80) : Number(url.port),
      path: url.pathname,
      headers: { host: url.host },
      agent: false,
      signal: AbortSignal.timeout(10_000),
    };
    const receive = (incoming: IncomingMessage): void => {
      incoming.resume();
      resolve(incoming.statusCode === 200);
    };
    const outgoing = secure
      ? httpsRequest({ ...options, rejectUnauthorized: false, ...(isIP(url.hostname) === 0 ? { servername: url.hostname } : {}) }, receive)
      : httpRequest(options, receive);
    outgoing.on("error", () => resolve(false));
    outgoing.end();
  });

const runPlan = async ({ account: path, opCommit, plan, modules }: RunCommand): Promise<void> => {
  const account = await readOpAccount(path);
  if (account.kind === "Err") return fail(account.value.message);
  if (!(await respondsOnLoopback(account.value.issuer))) {
    return fail("OP の /.well-known/openid-configuration が応答しません。OP を起動してください。");
  }
  const startedAt = new Date();
  const { name, variant } = plans[plan];
  const created = await suiteApi.createPlan(name, variant, suiteSettings(account.value));
  if (created.kind === "Err") return fail(`試験の計画を作成できません (${created.value})。up を実行したか確認してください。`);
  const selected = Run.select(created.value.modules, modules);
  if (selected.kind === "Err") return fail(`計画に無いモジュールです: ${selected.value.names.join(", ")}`);
  const record = await createRunRecord(localRoot, startedAt);
  const dependencies = {
    api: suiteApi,
    docker,
    saveLog: record.saveLog,
    loadAverage: () => loadavg()[0] ?? 0,
    wait: pause,
    warn: (message: string) => console.error(message),
  };
  const finished = await executeModules(dependencies, created.value.planId, selected.value, expectations);
  const summary = summarize(finished, { planName: name, opCommit, startedAt, finishedAt: new Date() });
  await record.saveSummary(summary);
  console.log(markdownTable(summary));
  console.log(`\n記録: ${record.directory}`);
  console.log(`生のログが残っている実行: ${await countRunsWithLogs(localRoot)} 件`);
  console.log("生のログには認証情報が含まれます。確認が終わったら clean で削除してください。");
  process.exitCode = summary.succeeded ? 0 : 1;
};

const start = async (): Promise<void> => {
  const command = readCommand(process.argv.slice(2));
  if (command.kind === "Err") return fail(commandFailureTexts[command.value]);
  switch (command.value.kind) {
    case "Up":
      return up(command.value);
    case "Down":
      return down();
    case "Clean":
      return clean(command.value);
    case "Run":
      return runPlan(command.value);
  }
};

start().catch((error: unknown) => {
  console.error(describeError(error));
  process.exit(1);
});
