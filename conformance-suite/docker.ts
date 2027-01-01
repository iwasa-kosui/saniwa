import { execFile } from "node:child_process";
import { join } from "node:path";
import { err, ok } from "../generated/typescript/runtime.ts";
import type { Result } from "../generated/typescript/runtime.ts";
import type { ServerStartup } from "./domain/readiness.ts";
import { ContainerName, Mebibytes, ServiceName } from "./domain/values.ts";

const nginxImage =
  "registry.gitlab.com/openid/conformance-suite/nginx@sha256:5ed95e847cbf0dfc9da729ed220a5a468cdd0798aad3527c888870f8b005822e";
const compose = ["compose", "-f", join(import.meta.dirname, "compose.yml"), "-p", "saniwa-conformance"] as const;
const queryTimeout = 60_000;
const downTimeout = 120_000;
const upTimeout = 30 * 60_000;

export type DockerFailure = { readonly message: string };
export type Execute = (args: readonly string[], timeout: number) => Promise<Result<string, DockerFailure>>;

const executeDocker: Execute = (args, timeout) =>
  new Promise((resolve) => {
    execFile("docker", [...args], { timeout, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) =>
      resolve(error === null ? ok(stdout) : err({ message: stderr.trim() || "docker の実行に失敗しました。" })),
    );
  });

export const availableMemory = (meminfo: string): Result<Mebibytes, DockerFailure> => {
  const found = /^MemAvailable:\s+([0-9]+) kB$/mu.exec(meminfo)?.[1];
  const parsed = Mebibytes.parse(found === undefined ? undefined : Math.floor(Number(found) / 1024));
  return parsed.kind === "Ok" ? ok(parsed.value) : err({ message: "/proc/meminfo の MemAvailable を読めません。" });
};

const linesOf = (output: string): readonly string[] => output.split("\n").map((line) => line.trim()).filter((line) => line !== "");

export type Docker = {
  readonly pull: () => Promise<Result<string, DockerFailure>>;
  readonly up: () => Promise<Result<string, DockerFailure>>;
  readonly down: () => Promise<Result<string, DockerFailure>>;
  readonly runningServices: () => Promise<Result<readonly ServiceName[], DockerFailure>>;
  readonly containerNames: () => Promise<Result<readonly ContainerName[], DockerFailure>>;
  readonly availableBeforeStart: () => Promise<Result<Mebibytes, DockerFailure>>;
  readonly availableWhileRunning: () => Promise<Result<Mebibytes, DockerFailure>>;
  readonly serverStartup: () => Promise<Result<ServerStartup, DockerFailure>>;
};

export const createDocker = (execute: Execute = executeDocker): Docker => {
  const memory = async (args: readonly string[]): Promise<Result<Mebibytes, DockerFailure>> => {
    const output = await execute(args, queryTimeout);
    return output.kind === "Err" ? output : availableMemory(output.value);
  };
  return {
    pull: () => execute([...compose, "pull", "--policy", "missing"], upTimeout),
    up: () => execute([...compose, "up", "-d"], upTimeout),
    down: () => execute([...compose, "down", "--volumes"], downTimeout),
    runningServices: async () => {
      const output = await execute([...compose, "ps", "--services", "--status", "running"], queryTimeout);
      return output.kind === "Err" ? output : ok(linesOf(output.value).map((line) => ServiceName.from(line)));
    },
    containerNames: async () => {
      const output = await execute(["ps", "--format", "{{.Names}}"], queryTimeout);
      return output.kind === "Err" ? output : ok(linesOf(output.value).map((line) => ContainerName.from(line)));
    },
    availableBeforeStart: () =>
      memory(["run", "--rm", "--memory", "32m", "--cap-drop", "ALL", "--network", "none", "--entrypoint", "cat", nginxImage, "/proc/meminfo"]),
    availableWhileRunning: () => memory([...compose, "exec", "-T", "nginx", "cat", "/proc/meminfo"]),
    serverStartup: async () => {
      const output = await execute([...compose, "logs", "--no-color", "server"], queryTimeout);
      return output.kind === "Err" ? output : ok(output.value.includes("Application run failed") ? "FailureLogged" : "NoFailureLogged");
    },
  };
};
