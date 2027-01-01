import { mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { availableMemory, createDocker } from "../conformance-suite/docker.ts";
import { Expectation } from "../conformance-suite/domain/expectation.ts";
import type { ExpectedOutcome } from "../conformance-suite/domain/expectation.ts";
import { Admission, Continuation } from "../conformance-suite/domain/memory.ts";
import { Attempt, ModuleOutcome, ServicesState } from "../conformance-suite/domain/module-result.ts";
import { ModuleLoad, Run } from "../conformance-suite/domain/run.ts";
import type { Running } from "../conformance-suite/domain/run.ts";
import {
  ContainerName, ContainerPrefix, LoadAverage, Mebibytes, ModuleName, PlanId, PlanModule, PlanName, Reason, RunName, ServiceName, TestId,
  Variant,
} from "../conformance-suite/domain/values.ts";
import { executeModules, startSuite, waitUntilReady } from "../conformance-suite/execution.ts";
import type { Dependencies } from "../conformance-suite/execution.ts";
import { expectations } from "../conformance-suite/expectations.ts";
import { parseOpAccount, parseOpAccountJson } from "../conformance-suite/op-account.ts";
import type { OpAccount } from "../conformance-suite/op-account.ts";
import { cleanRuns, countRunsWithLogs, createRunRecord, markdownTable, summarize } from "../conformance-suite/record.ts";
import { parsePlan } from "../conformance-suite/suite-api.ts";
import { suiteSettings } from "../conformance-suite/suite-settings.ts";
import { none, ok, some } from "../generated/typescript/runtime.ts";

const issuer = "https://op.invalid:9443";
const accountInput = {
  issuer,
  clients: {
    basic: { client_id: "fake-client-1", client_secret: "fake-secret-1" },
    basic2: { client_id: "fake-client-2", client_secret: "fake-secret-2" },
    post: { client_id: "fake-client-3", client_secret: "fake-secret-3" },
  },
  user: { username: "fake-user", password: "fake-password" },
};
const privateValues = [
  "fake-client-1", "fake-client-2", "fake-client-3", "fake-secret-1", "fake-secret-2", "fake-secret-3", "fake-user", "fake-password",
];

const account = (): OpAccount => {
  const parsed = parseOpAccount(accountInput);
  if (parsed.kind === "Err") throw new Error(parsed.value.message);
  return parsed.value;
};

const moduleOf = (name: string): PlanModule => PlanModule.of(ModuleName.from(name), Variant.from({}));
const modules = ["module-a", "module-b", "module-c"].map(moduleOf);
const names = (listed: readonly PlanModule[]): readonly string[] => listed.map((module) => module.name);
const load = ModuleLoad.of(LoadAverage.from(1.5), LoadAverage.from(2.5));

const outcomeOf = (result: string): ModuleOutcome => ModuleOutcome.of(Attempt.reported("FINISHED", result));
const passed = outcomeOf("PASSED");
const timedOut = ModuleOutcome.of(Attempt.deadlineExceeded());
const stopped = ModuleOutcome.of(Attempt.apiFailed(ServicesState.of(none())));

const expectationOf = (outcome: ExpectedOutcome) => Expectation.of(ModuleName.from("module-a"), outcome, Reason.from("架空の理由"));

const running = (): Running => {
  const run = Run.start(modules);
  if (run.kind !== "Running") throw new Error(run.kind);
  return run;
};

describe("モジュールの結果", () => {
  it("API の status と result から結果を作る", () => {
    for (const [result, kind] of [["PASSED", "Passed"], ["FAILED", "Failed"], ["WARNING", "Warning"], ["REVIEW", "Review"], ["SKIPPED", "Skipped"]]) {
      expect(ModuleOutcome.fromReport("FINISHED", result)).toEqual(ok({ kind }));
    }
    expect(ModuleOutcome.fromReport("INTERRUPTED", "FAILED")).toEqual(ok({ kind: "Interrupted" }));
    expect(ModuleOutcome.fromReport("FINISHED", "UNKNOWN").kind).toBe("Err");
    expect(ModuleOutcome.fromReport("FINISHED", "fake-result").kind).toBe("Err");
    expect(ModuleOutcome.fromReport("RUNNING", "PASSED").kind).toBe("Err");
  });

  it("時間切れと環境の停止を OP の失敗と区別する", () => {
    const services = ["mongodb", "server", "nginx"].map((name) => ServiceName.from(name));
    expect(timedOut.kind).toBe("TimedOut");
    expect(stopped.kind).toBe("EnvironmentStopped");
    expect(ModuleOutcome.of(Attempt.apiFailed(ServicesState.of(some(services.slice(1))))).kind).toBe("EnvironmentStopped");
    expect(ModuleOutcome.of(Attempt.apiFailed(ServicesState.of(some(services)))).kind).toBe("ToolFailed");
  });

  it("API の失敗と読めない応答は、OP の失敗にせず判定不能にする", () => {
    const services = ["mongodb", "server", "nginx"].map((name) => ServiceName.from(name));
    const attempts = [
      Attempt.apiFailed(ServicesState.of(some(services))),
      Attempt.reported("FINISHED", "UNKNOWN"),
      Attempt.reported("fake-status", "PASSED"),
    ];
    for (const attempt of attempts) {
      const outcome = ModuleOutcome.of(attempt);
      expect(outcome.kind).toBe("ToolFailed");
      expect(Expectation.judge(outcome, none())).toEqual({ kind: "Inconclusive", reason: "試験サーバーの API の呼び出しに失敗" });
    }
    expect(Expectation.judge(ModuleOutcome.of(Attempt.reported("INTERRUPTED", "UNKNOWN")), none()).kind).toBe("Rejected");
  });

  it("期待する結果の一覧と照合して判定する", () => {
    const judge = (outcome: ModuleOutcome, expected?: ExpectedOutcome) =>
      Expectation.judge(outcome, expected === undefined ? none() : some(expectationOf(expected)));
    expect(judge(passed).kind).toBe("Accepted");
    for (const result of ["WARNING", "REVIEW", "SKIPPED"]) expect(judge(outcomeOf(result)).kind).toBe("Rejected");
    expect(judge(outcomeOf("WARNING"), "Warning")).toEqual({ kind: "Accepted", reason: "架空の理由" });
    expect(judge(outcomeOf("REVIEW"), "Review").kind).toBe("Accepted");
    expect(judge(outcomeOf("SKIPPED"), "Skipped").kind).toBe("Accepted");
    expect(judge(outcomeOf("REVIEW"), "Warning").kind).toBe("Rejected");
    expect(judge(passed, "Warning").kind).toBe("Rejected");
    expect(judge(outcomeOf("FAILED"), "Warning").kind).toBe("Rejected");
    expect(judge(ModuleOutcome.of(Attempt.reported("INTERRUPTED", "UNKNOWN"))).kind).toBe("Rejected");
    expect(judge(timedOut)).toEqual({ kind: "Inconclusive", reason: "時間切れ" });
    expect(judge(stopped).kind).toBe("Inconclusive");
  });

  it("期待する結果の一覧に、同じモジュールを重複して載せない", () => {
    const listed = expectations.map((expectation) => expectation.module);
    expect(new Set(listed).size).toBe(listed.length);
  });
});

describe("試験の実行の状態", () => {
  it("1件ずつ進み、全件を受け入れたときだけ成功にする", () => {
    const first = Run.record(running(), passed, none(), load);
    if (first.kind !== "Running") throw new Error(first.kind);
    expect(names(first.remaining)).toEqual(["module-b", "module-c"]);
    const second = Run.record(first, passed, none(), load);
    if (second.kind !== "Running") throw new Error(second.kind);
    const completed = Run.record(second, passed, none(), load);
    if (completed.kind !== "Completed") throw new Error(completed.kind);
    expect(Run.overall(completed).kind).toBe("Succeeded");
    const rejected = Run.record(second, outcomeOf("FAILED"), none(), load);
    if (rejected.kind !== "Completed") throw new Error(rejected.kind);
    expect(Run.overall(rejected).kind).toBe("NotSucceeded");
  });

  it("時間切れでは中断せず、全体を成功にしない", () => {
    const next = Run.record(running(), timedOut, none(), load);
    if (next.kind !== "Running") throw new Error(next.kind);
    const second = Run.record(next, passed, none(), load);
    if (second.kind !== "Running") throw new Error(second.kind);
    const completed = Run.record(second, passed, none(), load);
    if (completed.kind !== "Completed") throw new Error(completed.kind);
    expect(Run.overall(completed).kind).toBe("NotSucceeded");
  });

  it("中断すると未実行のモジュールを残す", () => {
    const halted = Run.halt(running(), "LowMemory");
    expect(halted.reason).toBe("LowMemory");
    expect(names(halted.remaining)).toEqual(["module-a", "module-b", "module-c"]);
    expect(Run.overall(halted).kind).toBe("NotSucceeded");
    const environment = Run.record(running(), stopped, none(), load);
    if (environment.kind !== "Halted") throw new Error(environment.kind);
    expect(environment.reason).toBe("EnvironmentStopped");
    expect(names(environment.remaining)).toEqual(["module-b", "module-c"]);
  });

  it("指定したモジュールを計画の順に選び、計画に無い名前はエラーにする", () => {
    const selected = Run.select(modules, [ModuleName.from("module-c"), ModuleName.from("module-a")]);
    expect(selected.kind === "Ok" && names(selected.value)).toEqual(["module-a", "module-c"]);
    expect(Run.select(modules, [ModuleName.from("module-x")])).toEqual({ kind: "Err", value: { names: ["module-x"] } });
  });
});

describe("空きメモリの判定", () => {
  it("起動してよいかを判定する", () => {
    const containers = ["other", "fake-job-1", "sample-task-1"].map((name) => ContainerName.from(name));
    const prefixes = ["fake-job-", "sample-task-"].map((prefix) => ContainerPrefix.from(prefix));
    expect(Admission.byContainers(containers, [])).toEqual(ok({ kind: "Admitted" }));
    expect(Admission.byContainers(containers, [ContainerPrefix.from("absent-")]).kind).toBe("Ok");
    expect(Admission.byContainers(containers, prefixes)).toEqual({
      kind: "Err",
      value: { kind: "RefusedContainerRunning", containers: ["fake-job-1", "sample-task-1"] },
    });
    expect(ContainerPrefix.parse("").kind).toBe("Err");
    expect(Admission.byMemory(Mebibytes.from(3072)).kind).toBe("Ok");
    expect(Admission.byMemory(Mebibytes.from(3071)).kind).toBe("Err");
  });

  it("続行してよいかを判定する", () => {
    expect(Continuation.byMemory(some(Mebibytes.from(1024)))).toEqual({ kind: "Continue" });
    expect(Continuation.byMemory(some(Mebibytes.from(1023)))).toEqual({ kind: "Halt", reason: "LowMemory" });
    expect(Continuation.byMemory(none())).toEqual({ kind: "Halt", reason: "EnvironmentStopped" });
  });

  it("/proc/meminfo の MemAvailable を MiB で読む", () => {
    expect(availableMemory("MemTotal: 8000000 kB\nMemAvailable:    2097152 kB\n")).toEqual(ok(2048));
    expect(availableMemory("MemTotal: 8000000 kB\n").kind).toBe("Err");
  });

  it("compose の操作はファイルとプロジェクト名を指定する", async () => {
    const calls: (readonly string[])[] = [];
    const docker = createDocker(async (args) => {
      calls.push(args);
      return ok("MemAvailable: 2097152 kB\n");
    });
    await docker.pull();
    await docker.up();
    await docker.down();
    await docker.runningServices();
    await docker.availableWhileRunning();
    await docker.serverStartup();
    for (const args of calls) {
      expect(args.slice(0, 2)).toEqual(["compose", "-f"]);
      expect(args[2]).toMatch(/conformance-suite\/compose\.yml$/u);
      expect(args.slice(3, 5)).toEqual(["-p", "saniwa-conformance"]);
    }
    expect(calls).toHaveLength(6);
  });

  it("イメージの取得には、起動と同じ長い上限を使う", async () => {
    const calls: (readonly [readonly string[], number])[] = [];
    const docker = createDocker(async (args, timeout) => {
      calls.push([args.slice(5), timeout]);
      return ok("");
    });
    await docker.pull();
    await docker.up();
    expect(calls).toEqual([[["pull", "--policy", "missing"], 1_800_000], [["up", "-d"], 1_800_000]]);
  });
});

describe("準備待ち", () => {
  it("server のログに起動の失敗があるかを返す", async () => {
    const calls: (readonly string[])[] = [];
    const logged = (output: string) =>
      createDocker(async (args) => {
        calls.push(args);
        return ok(output);
      }).serverStartup();
    expect(await logged("server-1 | ERROR SpringApplication : Application run failed\n")).toEqual(ok("FailureLogged"));
    expect(await logged("server-1 | Started Application\n")).toEqual(ok("NoFailureLogged"));
    expect(calls[0]?.slice(5)).toEqual(["logs", "--no-color", "server"]);
  });

  const startup = async (availableAt: number, failedAt: number, logReadable = true) => {
    let checks = 0;
    let time = 0;
    let waits = 0;
    const result = await waitUntilReady({
      api: {
        checkAvailable: async () => ((checks += 1) >= availableAt ? ok(undefined) : { kind: "Err", value: "Unreachable" }),
      },
      docker: {
        serverStartup: async () =>
          logReadable ? ok(checks >= failedAt ? "FailureLogged" : "NoFailureLogged") : { kind: "Err", value: { message: "架空の失敗" } },
      },
      now: () => time,
      wait: async () => {
        waits += 1;
        time += 100_000;
      },
    });
    return { result, waits };
  };

  it("API が応答するまで確認を繰り返す", async () => {
    expect(await startup(3, Infinity)).toEqual({ result: ok(undefined), waits: 2 });
  });

  it("起動の失敗がログに出たら、待たずに終える", async () => {
    expect(await startup(Infinity, 2)).toEqual({ result: { kind: "Err", value: "ServerFailedToStart" }, waits: 1 });
  });

  it("上限の時間を過ぎたら終える", async () => {
    expect(await startup(Infinity, Infinity)).toEqual({ result: { kind: "Err", value: "Unreachable" }, waits: 3 });
  });

  it("ログを読めない場合は、応答を待ち続ける", async () => {
    expect(await startup(2, 1, false)).toEqual({ result: ok(undefined), waits: 1 });
  });
});

describe("OP の JSON", () => {
  it("秘密の値を出力に含めない形で読む", () => {
    const serialized = JSON.stringify(account());
    for (const value of ["fake-secret-1", "fake-password"]) expect(serialized).not.toContain(value);
  });

  it("不正な入力のエラーの文に値を含めない", () => {
    const broken = [
      { ...accountInput, issuer: "fake-password" },
      { ...accountInput, clients: { ...accountInput.clients, basic2: { client_id: "fake-client-2", client_secret: ["fake-secret-2"] } } },
      { ...accountInput, user: { username: "fake-user", password: 12345 } },
      "fake-secret-1",
    ];
    const results = [...broken.map(parseOpAccount), parseOpAccountJson('{"password": fake-password}')];
    for (const result of results) {
      if (result.kind !== "Err") throw new Error("Err ではありません");
      for (const value of [...privateValues, "12345"]) expect(result.value.message).not.toContain(value);
    }
  });
});

describe("試験の設定", () => {
  const authorize = `${issuer}/authorize*`;
  const interaction = `${issuer}/interaction/*`;
  const click = ["click", "css", "button.primary", "optional"];
  const browser = (...beforeInput: readonly unknown[]) => [
    {
      match: authorize,
      tasks: [
        {
          task: "Login",
          match: authorize,
          optional: true,
          commands: [
            ...beforeInput,
            ["text", "css", "input[name=username]:not([readonly])", "fake-user", "optional"],
            ["text", "css", "input[name=password]", "fake-password", "optional"],
            click,
          ],
        },
        { task: "Consent", match: interaction, optional: true, commands: [click] },
        { task: "Continue", match: interaction, optional: true, commands: [click] },
        { task: "Verify", match: "*/test/a/saniwa-basic-op/callback*", commands: [["wait", "id", "submission_complete", 10]] },
      ],
    },
  ];

  it("OP の値から設定を作る", () => {
    const loginPage = { browser: browser(["wait", "xpath", "//h1", 10, "ログイン", "update-image-placeholder-optional"]) };
    const errorPage = {
      browser: [
        {
          match: authorize,
          tasks: [{ task: "Error page", match: authorize, commands: [["wait", "xpath", "//h1", 10, "エラー", "update-image-placeholder"]] }],
        },
      ],
    };
    expect(suiteSettings(account())).toStrictEqual({
      alias: "saniwa-basic-op",
      description: "saniwa Basic OP",
      server: { discoveryUrl: `${issuer}/.well-known/openid-configuration`, login_hint: "fake-user" },
      client: accountInput.clients.basic,
      client2: accountInput.clients.basic2,
      client_secret_post: accountInput.clients.post,
      browser: browser(),
      override: {
        "oidcc-prompt-login": loginPage,
        "oidcc-max-age-1": loginPage,
        "oidcc-ensure-registered-redirect-uri": errorPage,
        "oidcc-ensure-request-object-with-redirect-uri": errorPage,
      },
    });
  });
});

const directories: string[] = [];
afterEach(async () => {
  for (const directory of directories.splice(0)) await rm(directory, { recursive: true, force: true });
});
const temporary = async (): Promise<string> => {
  const directory = await mkdtemp(join(tmpdir(), "saniwa-conformance-"));
  directories.push(directory);
  return directory;
};

describe("試験サーバーの起動", () => {
  const up = async ({ refused = [] as readonly string[], pullFails = false, upFails = false } = {}) => {
    const calls: string[] = [];
    const failure = { kind: "Err", value: { message: "架空の失敗" } } as const;
    const result = await startSuite(
      {
        api: { checkAvailable: async () => ok(undefined) },
        docker: {
          containerNames: async () => {
            calls.push("names");
            return ok([ContainerName.from("fake-job-1")]);
          },
          pull: async () => {
            calls.push("pull");
            return pullFails ? failure : ok("");
          },
          availableBeforeStart: async () => {
            calls.push("memory");
            return ok(Mebibytes.from(4096));
          },
          up: async () => {
            calls.push("up");
            return upFails ? failure : ok("");
          },
          serverStartup: async () => ok("NoFailureLogged"),
        },
        now: () => 0,
        wait: async () => {},
        notify: (message) => {
          calls.push(message);
        },
      },
      refused.map((prefix) => ContainerPrefix.from(prefix)),
    );
    return { result, calls };
  };

  it("コンテナの確認の後、空きの測定の前にイメージを取得する", async () => {
    expect(await up({ refused: ["absent-"] })).toEqual({
      result: ok(undefined),
      calls: ["names", "コンテナのイメージを取得しています。", "pull", "memory", "up"],
    });
    expect((await up()).calls).toEqual(["ほかのコンテナの確認を省きました。", "コンテナのイメージを取得しています。", "pull", "memory", "up"]);
    expect((await up({ refused: ["fake-job-"] })).calls).toEqual(["names"]);
  });

  it("イメージを取得できない場合は、空きを測定せずに終える", async () => {
    const { result, calls } = await up({ pullFails: true });
    expect(result).toEqual({ kind: "Err", value: "架空の失敗" });
    expect(calls).not.toContain("memory");
  });

  it("起動の途中で失敗した場合は、down を案内する", async () => {
    expect((await up({ upFails: true })).result).toEqual({ kind: "Err", value: "架空の失敗\ndown でコンテナを削除してください。" });
  });
});

type Scenario = {
  readonly memory?: (measurement: number) => number | undefined;
  readonly startFailAt?: string;
  readonly failAt?: string;
  readonly reportFailAt?: string;
  readonly timeOutAt?: string;
  readonly services?: readonly string[];
};

const fake = ({ memory = () => 4096, startFailAt, failAt, reportFailAt, timeOutAt, services = [] }: Scenario) => {
  const calls: string[] = [];
  const logs: (readonly unknown[])[] = [];
  let measurements = 0;
  let current = "";
  const unreachable = { kind: "Err", value: "Unreachable" } as const;
  const dependencies: Dependencies = {
    api: {
      startModule: async (_planId, module) => {
        current = module.name;
        calls.push(`start ${current}`);
        return current === startFailAt ? unreachable : ok(TestId.from(`test-${current}`));
      },
      waitForEnd: async () => (current === failAt ? unreachable : ok(current === timeOutAt ? "DeadlineExceeded" : "Ended")),
      report: async () => {
        calls.push(`report ${current}`);
        return current === reportFailAt ? unreachable : ok({ status: "FINISHED", result: "PASSED" });
      },
      log: async () => ok([{ config: accountInput, msg: privateValues.join(" ") }]),
      stop: async () => {
        calls.push(`stop ${current}`);
        return ok(undefined);
      },
    },
    docker: {
      availableWhileRunning: async () => {
        const available = memory((measurements += 1));
        return available === undefined ? { kind: "Err", value: { message: "架空の失敗" } } : ok(Mebibytes.from(available));
      },
      runningServices: async () => ok(services.map((name) => ServiceName.from(name))),
      down: async () => {
        calls.push("down");
        return ok("");
      },
    },
    saveLog: async (_module, entries) => {
      logs.push(entries);
    },
    loadAverage: () => 1.25,
    wait: async () => {
      calls.push("wait");
    },
    warn: (message) => {
      calls.push(message);
    },
  };
  return { dependencies, calls, logs };
};

const summaryOf = async (scenario: Scenario) => {
  const prepared = fake(scenario);
  const run = await executeModules(prepared.dependencies, PlanId.from("fake-plan"), modules, []);
  const summary = summarize(run, {
    planName: PlanName.from("fake-plan-name"), opCommit: "0000000", startedAt: new Date(0), finishedAt: new Date(1000),
  });
  return { ...prepared, run, summary };
};

describe("試験の実行", () => {
  it("計画の全モジュールを1件ずつ順に実行する", async () => {
    const { run, calls, logs, summary } = await summaryOf({});
    expect(run.kind).toBe("Completed");
    expect(calls).toEqual(modules.flatMap(({ name }) => [`start ${name}`, `report ${name}`]));
    expect(logs).toHaveLength(3);
    expect(summary.succeeded).toBe(true);
    expect(summary.modules.map((row) => [row.module, row.loadAtStart, row.loadAtEnd])).toEqual(
      modules.map(({ name }) => [name, 1.25, 1.25]),
    );
    expect(markdownTable(summary)).toContain("| module-a | Passed | Accepted | 合格 | 1.25 | 1.25 |");
  });

  it("時間切れの試験を止め、次のモジュールへ進む", async () => {
    const { run, calls, summary } = await summaryOf({ timeOutAt: "module-a" });
    expect(run.kind).toBe("Completed");
    expect(calls.slice(0, 3)).toEqual(["start module-a", "stop module-a", "start module-b"]);
    expect(summary.succeeded).toBe(false);
    expect(summary.modules[0]).toMatchObject({ outcome: "TimedOut", verdict: "Inconclusive", reason: "時間切れ" });
  });

  it("途中で環境が止まると中断し、OP の失敗にしない", async () => {
    const { run, calls, summary } = await summaryOf({ failAt: "module-b" });
    expect(run.kind).toBe("Halted");
    expect(calls).toEqual(["start module-a", "report module-a", "start module-b", "stop module-b"]);
    expect(summary).toMatchObject({ state: "Halted", haltReason: "EnvironmentStopped", succeeded: false, notRun: ["module-c"] });
    expect(summary.modules[1]).toMatchObject({ outcome: "EnvironmentStopped", verdict: "Inconclusive" });
    expect(summary.modules.map((row) => row.verdict)).not.toContain("Rejected");
  });

  it("空きメモリが足りないと、コンテナを削除して中断する", async () => {
    const { run, calls, summary } = await summaryOf({ memory: (measurement) => (measurement === 1 ? 4096 : 512) });
    expect(run.kind).toBe("Halted");
    expect(calls).toEqual(["start module-a", "report module-a", "down"]);
    expect(summary).toMatchObject({ haltReason: "LowMemory", notRun: ["module-b", "module-c"] });
  });

  const allServices = ["mongodb", "server", "nginx"];

  it("コンテナが動いているのに API が失敗した場合は、試験を停止してログを保存し、次へ進む", async () => {
    for (const scenario of [{ failAt: "module-a" }, { reportFailAt: "module-a" }]) {
      const { run, calls, logs, summary } = await summaryOf({ ...scenario, services: allServices });
      expect(run.kind).toBe("Completed");
      expect(calls).toContain("stop module-a");
      expect(calls).toContain("start module-b");
      expect(logs).toHaveLength(3);
      expect(summary.succeeded).toBe(false);
      expect(summary.modules[0]).toMatchObject({ outcome: "ToolFailed", verdict: "Inconclusive" });
    }
  });

  it("試験を開始できない場合は、停止せずに次へ進む", async () => {
    const { run, calls, summary } = await summaryOf({ startFailAt: "module-a", services: allServices });
    expect(run.kind).toBe("Completed");
    expect(calls.slice(0, 2)).toEqual(["start module-a", "start module-b"]);
    expect(summary.modules[0]).toMatchObject({ outcome: "ToolFailed", verdict: "Inconclusive" });
  });

  it("空きの測定の失敗は2回まで再試行する", async () => {
    const { run, calls } = await summaryOf({ memory: (measurement) => (measurement <= 2 ? undefined : 4096) });
    expect(run.kind).toBe("Completed");
    expect(calls.slice(0, 3)).toEqual(["wait", "wait", "start module-a"]);
    expect(calls).not.toContain("down");
  });

  it("空きを測定できない場合は、コンテナを残して中断し、down を案内する", async () => {
    const { run, calls, summary } = await summaryOf({ memory: () => undefined });
    expect(run.kind).toBe("Halted");
    expect(calls.slice(0, 2)).toEqual(["wait", "wait"]);
    expect(calls).toHaveLength(3);
    expect(calls[2]).toContain("down でコンテナを削除してください。");
    expect(summary).toMatchObject({ haltReason: "EnvironmentStopped", notRun: ["module-a", "module-b", "module-c"] });
  });

  it("要約に secret とパスワードを含めない", async () => {
    const { summary } = await summaryOf({});
    for (const value of privateValues) {
      expect(JSON.stringify(summary)).not.toContain(value);
      expect(markdownTable(summary)).not.toContain(value);
    }
  });
});

describe("記録", () => {
  it("ログと画面を本人だけが読める形で保存し、前回の生のログを残す", async () => {
    const root = await temporary();
    const previous = join(root, "runs", "2000-01-01T00-00-00-000Z");
    await mkdir(join(previous, "logs"), { recursive: true });
    await writeFile(join(previous, "summary.json"), "{}");
    const record = await createRunRecord(root, new Date(0));
    await record.saveLog(ModuleName.from("module-a"), [{ nested: [{ page_source: "<p>架空の画面</p>" }] }]);
    await record.saveSummary((await summaryOf({})).summary);

    expect((await readdir(previous)).sort()).toEqual(["logs", "summary.json"]);
    expect(await readFile(join(record.directory, "pages", "module-a-1.html"), "utf8")).toBe("<p>架空の画面</p>");
    const saved = JSON.parse(await readFile(join(record.directory, "summary.json"), "utf8")) as Record<string, unknown>;
    expect(saved["suiteVersion"]).toBe("release-v5.3.7");
    expect((await stat(record.directory)).mode & 0o777).toBe(0o700);
    expect((await stat(join(record.directory, "logs", "module-a.json"))).mode & 0o777).toBe(0o600);
  });
});

describe("生のログの削除", () => {
  const first = RunName.from("2000-01-01T00-00-00-000Z");
  const second = RunName.from("2000-01-02T00-00-00-000Z");
  const linked = RunName.from("2000-01-03T00-00-00-000Z");
  const entriesOf = async (root: string, run: RunName) => (await readdir(join(root, "runs", run))).sort();
  const withRuns = async (): Promise<string> => {
    const root = await temporary();
    for (const run of [first, second]) {
      for (const child of ["logs", "pages"]) {
        await mkdir(join(root, "runs", run, child), { recursive: true });
        await writeFile(join(root, "runs", run, child, "module-a"), "架空の内容");
      }
      await writeFile(join(root, "runs", run, "summary.json"), "{}");
    }
    return root;
  };

  it("各実行の logs と pages を削除し、summary.json を残す", async () => {
    const root = await withRuns();
    expect(await countRunsWithLogs(root)).toBe(2);
    expect(await cleanRuns(root, none())).toEqual(ok([first, second]));
    expect(await entriesOf(root, first)).toEqual(["summary.json"]);
    expect(await entriesOf(root, second)).toEqual(["summary.json"]);
    expect(await countRunsWithLogs(root)).toBe(0);
    expect(await cleanRuns(root, none())).toEqual(ok([]));
  });

  it("指定した実行だけを削除する", async () => {
    const root = await withRuns();
    expect(await cleanRuns(root, some(second))).toEqual(ok([second]));
    expect(await entriesOf(root, first)).toEqual(["logs", "pages", "summary.json"]);
    expect(await entriesOf(root, second)).toEqual(["summary.json"]);
    expect(await countRunsWithLogs(root)).toBe(1);
  });

  it("存在しない実行はエラーにし、何も削除しない", async () => {
    const root = await withRuns();
    expect(await cleanRuns(root, some(linked))).toEqual({ kind: "Err", value: "UnknownRun" });
    expect(await countRunsWithLogs(root)).toBe(2);
    const empty = await temporary();
    expect(await cleanRuns(empty, none())).toEqual(ok([]));
  });

  it("実行のディレクトリ名の形式でない値を拒否する", () => {
    for (const value of ["", ".", "..", "../runs", `../${first}`, `${first}/logs`, `${first}\\logs`, `${first}\n`, "previous"]) {
      expect(RunName.parse(value).kind).toBe("Err");
    }
    expect(RunName.parse(first).kind).toBe("Ok");
  });

  it("シンボリックリンクをたどらない", async () => {
    const root = await withRuns();
    const outside = await temporary();
    await mkdir(join(outside, "logs"));
    await writeFile(join(outside, "logs", "keep"), "架空の内容");
    await symlink(outside, join(root, "runs", linked));
    await rm(join(root, "runs", first, "logs"), { recursive: true });
    await symlink(join(outside, "logs"), join(root, "runs", first, "logs"));

    expect(await cleanRuns(root, some(linked))).toEqual({ kind: "Err", value: "UnknownRun" });
    expect(await cleanRuns(root, none())).toEqual(ok([first, second]));
    expect(await entriesOf(root, first)).toEqual(["summary.json"]);
    expect(await readdir(join(outside, "logs"))).toEqual(["keep"]);
  });
});

describe("計画の応答", () => {
  it("モジュールの一覧を読み、形が違えばエラーにする", () => {
    const parsed = parsePlan({ id: "fake-plan", modules: [{ testModule: "module-a" }, { testModule: "module-b", variant: { a: "b" } }] });
    expect(parsed.kind === "Ok" && parsed.value.modules).toEqual([moduleOf("module-a"), { name: "module-b", variant: { a: "b" } }]);
    expect(parsePlan({ id: "fake-plan", modules: [{ testModule: 1 }] }).kind).toBe("Err");
    expect(parsePlan({ id: "fake-plan", modules: [] }).kind).toBe("Err");
  });
});
