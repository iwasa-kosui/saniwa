import { err, none, ok, some } from "../generated/typescript/runtime.ts";
import type { Result } from "../generated/typescript/runtime.ts";
import { Expectation } from "./domain/expectation.ts";
import { Admission, Containers, Continuation } from "./domain/memory.ts";
import type { StartRefusal } from "./domain/memory.ts";
import { Attempt, ModuleOutcome, ServicesState } from "./domain/module-result.ts";
import { Readiness } from "./domain/readiness.ts";
import { ModuleLoad, Run } from "./domain/run.ts";
import type { Completed, Halted, Running } from "./domain/run.ts";
import { EpochMilliseconds, LoadAverage } from "./domain/values.ts";
import type { ContainerPrefix, PlanId, PlanModule, TestId } from "./domain/values.ts";
import type { Docker } from "./docker.ts";
import type { RunRecord } from "./record.ts";
import type { ApiFailure, SuiteApi } from "./suite-api.ts";

const readyLimit = 300_000;
const measurementRetries = 2;

export type StartupDependencies = {
  readonly api: Pick<SuiteApi, "checkAvailable">;
  readonly docker: Pick<Docker, "serverStartup">;
  readonly now: () => number;
  readonly wait: () => Promise<void>;
};
export type StartupFailure = "ServerFailedToStart" | ApiFailure;

export const waitUntilReady = async ({ api, docker, now, wait }: StartupDependencies): Promise<Result<undefined, StartupFailure>> => {
  const deadline = EpochMilliseconds.from(now() + readyLimit);
  for (;;) {
    const answer = await api.checkAvailable();
    const startup = await docker.serverStartup();
    const readiness = Readiness.judge(
      answer.kind === "Ok" ? "Available" : "Unavailable",
      startup.kind === "Ok" ? some(startup.value) : none(),
      EpochMilliseconds.from(now()),
      deadline,
    );
    if (readiness.kind === "Ready") return ok(undefined);
    if (readiness.kind === "StartFailed") return err("ServerFailedToStart");
    if (readiness.kind === "DeadlineExceeded") return err(answer.kind === "Err" ? answer.value : "UnexpectedStatus");
    await wait();
  }
};

export type UpDependencies = {
  readonly api: StartupDependencies["api"];
  readonly docker: Pick<Docker, "containerNames" | "pull" | "availableBeforeStart" | "up" | "serverStartup">;
  readonly now: () => number;
  readonly wait: () => Promise<void>;
  readonly notify: (message: string) => void;
};

const refusalText = (refusal: StartRefusal): string =>
  refusal.kind === "RefusedContainerRunning"
    ? `コンテナ ${refusal.containers.join(", ")} が実行中のため、起動しません。`
    : `空きメモリが ${refusal.available} MiB で、必要な ${refusal.required} MiB に満たないため、起動しません。`;

const startupFailureText = (failure: StartupFailure): string =>
  failure === "ServerFailedToStart"
    ? "試験サーバーの起動に失敗しました。docker compose のログを確認し、down でコンテナを削除してください。"
    : `試験サーバーの準備が終わりませんでした (${failure})。down でコンテナを削除してください。`;

export const startSuite = async (
  dependencies: UpDependencies,
  refuseWhile: readonly ContainerPrefix[],
): Promise<Result<undefined, string>> => {
  const { docker, notify } = dependencies;
  if (refuseWhile.length === 0) {
    notify("ほかのコンテナの確認を省きました。");
  } else {
    const names = await docker.containerNames();
    if (names.kind === "Err") return err(names.value.message);
    const byContainers = Admission.byContainers(names.value, refuseWhile);
    if (byContainers.kind === "Err") return err(refusalText(byContainers.value));
  }
  notify("コンテナのイメージを取得しています。");
  const pulled = await docker.pull();
  if (pulled.kind === "Err") return err(pulled.value.message);
  const available = await docker.availableBeforeStart();
  if (available.kind === "Err") return err(available.value.message);
  const byMemory = Admission.byMemory(available.value);
  if (byMemory.kind === "Err") return err(refusalText(byMemory.value));
  const started = await docker.up();
  if (started.kind === "Err") return err(`${started.value.message}\ndown でコンテナを削除してください。`);
  const ready = await waitUntilReady(dependencies);
  return ready.kind === "Err" ? err(startupFailureText(ready.value)) : ok(undefined);
};

export type Dependencies = {
  readonly api: Pick<SuiteApi, "startModule" | "waitForEnd" | "report" | "log" | "stop">;
  readonly docker: Pick<Docker, "availableWhileRunning" | "runningServices" | "down">;
  readonly saveLog: RunRecord["saveLog"];
  readonly loadAverage: () => number;
  readonly wait: () => Promise<void>;
  readonly warn: (message: string) => void;
};

const apiFailed = async ({ docker }: Dependencies): Promise<Attempt> => {
  const services = await docker.runningServices();
  return Attempt.apiFailed(ServicesState.of(services.kind === "Ok" ? some(services.value) : none()));
};

const stopTest = async ({ api, warn }: Dependencies, module: PlanModule, testId: TestId): Promise<void> => {
  const stopped = await api.stop(testId);
  if (stopped.kind === "Err") warn(`${module.name} の試験を停止できませんでした (${stopped.value})。`);
};

const keepLog = async ({ api, saveLog, warn }: Dependencies, module: PlanModule, testId: TestId): Promise<void> => {
  const log = await api.log(testId);
  if (log.kind === "Ok") await saveLog(module.name, log.value);
  else warn(`${module.name} のログを取得できませんでした (${log.value})。`);
};

const attemptModule = async (dependencies: Dependencies, planId: PlanId, module: PlanModule): Promise<Attempt> => {
  const { api } = dependencies;
  const started = await api.startModule(planId, module);
  if (started.kind === "Err") return apiFailed(dependencies);
  const testId = started.value;
  const ended = await api.waitForEnd(testId);
  if (ended.kind === "Err") {
    await stopTest(dependencies, module, testId);
    await keepLog(dependencies, module, testId);
    return apiFailed(dependencies);
  }
  if (ended.value === "DeadlineExceeded") await stopTest(dependencies, module, testId);
  await keepLog(dependencies, module, testId);
  if (ended.value === "DeadlineExceeded") return Attempt.deadlineExceeded();
  const report = await api.report(testId);
  if (report.kind === "Ok") return Attempt.reported(report.value.status, report.value.result);
  await stopTest(dependencies, module, testId);
  return apiFailed(dependencies);
};

const measureMemory = async ({ docker, wait }: Dependencies) => {
  let available = await docker.availableWhileRunning();
  for (let retry = 0; retry < measurementRetries && available.kind === "Err"; retry += 1) {
    await wait();
    available = await docker.availableWhileRunning();
  }
  return available;
};

const step = async (
  dependencies: Dependencies,
  planId: PlanId,
  run: Running,
  expectations: readonly Expectation[],
): Promise<Running | Completed | Halted> => {
  const { docker, loadAverage, warn } = dependencies;
  const available = await measureMemory(dependencies);
  const continuation = Continuation.byMemory(available.kind === "Ok" ? some(available.value) : none());
  if (continuation.kind === "Halt") {
    if (Containers.afterHalt(continuation.reason) === "Keep") {
      warn("空きメモリを測定できないため中断します。原因を調査できるようにコンテナを残します。調査の後、down でコンテナを削除してください。");
    } else if ((await docker.down()).kind === "Err") {
      warn("試験サーバーのコンテナを削除できませんでした。down を実行してください。");
    }
    return Run.halt(run, continuation.reason);
  }
  const [module] = run.remaining;
  const start = LoadAverage.from(loadAverage());
  const attempt = await attemptModule(dependencies, planId, module);
  const load = ModuleLoad.of(start, LoadAverage.from(loadAverage()));
  return Run.record(run, ModuleOutcome.of(attempt), Expectation.find(expectations, module.name), load);
};

export const executeModules = async (
  dependencies: Dependencies,
  planId: PlanId,
  modules: readonly PlanModule[],
  expectations: readonly Expectation[],
): Promise<Completed | Halted> => {
  let run: Running | Completed | Halted = Run.start(modules);
  while (run.kind === "Running") run = await step(dependencies, planId, run, expectations);
  return run;
};
