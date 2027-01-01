import { err, ok } from "../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../generated/typescript/runtime.ts";
import type { HaltReason } from "./run.ts";
import { Mebibytes } from "./values.ts";
import type { ContainerName, ContainerPrefix } from "./values.ts";

const requiredToStart = Mebibytes.from(3072);
const requiredToContinue = Mebibytes.from(1024);

export type Admitted = { readonly kind: "Admitted" };
export type StartRefusal =
  | { readonly kind: "RefusedContainerRunning"; readonly containers: readonly ContainerName[] }
  | { readonly kind: "NotEnoughMemory"; readonly available: Mebibytes; readonly required: Mebibytes };

export const Admission = {
  byContainers: (names: readonly ContainerName[], refused: readonly ContainerPrefix[]): Result<Admitted, StartRefusal> => {
    const containers = names.filter((name) => refused.some((prefix) => name.startsWith(prefix)));
    return containers.length > 0 ? err({ kind: "RefusedContainerRunning", containers }) : ok({ kind: "Admitted" });
  },
  byMemory: (available: Mebibytes): Result<Admitted, StartRefusal> =>
    available < requiredToStart
      ? err({ kind: "NotEnoughMemory", available, required: requiredToStart })
      : ok({ kind: "Admitted" }),
};

export type Containers = "Remove" | "Keep";
export const Containers = {
  afterHalt: (reason: HaltReason): Containers => (reason === "LowMemory" ? "Remove" : "Keep"),
};

export type Continuation = { readonly kind: "Continue" } | { readonly kind: "Halt"; readonly reason: HaltReason };

export const Continuation = {
  byMemory: (available: Option<Mebibytes>): Continuation => {
    if (available.kind === "None") return { kind: "Halt", reason: "EnvironmentStopped" };
    return available.value < requiredToContinue ? { kind: "Halt", reason: "LowMemory" } : { kind: "Continue" };
  },
};
