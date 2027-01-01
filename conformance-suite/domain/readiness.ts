import type { Option } from "../../generated/typescript/runtime.ts";
import type { EpochMilliseconds } from "./values.ts";

export type Availability = "Available" | "Unavailable";
export type ServerStartup = "FailureLogged" | "NoFailureLogged";

export type Ready = { readonly kind: "Ready" };
export type Waiting = { readonly kind: "Waiting" };
export type StartFailed = { readonly kind: "StartFailed" };
export type DeadlineExceeded = { readonly kind: "DeadlineExceeded" };
export type Readiness = Ready | Waiting | StartFailed | DeadlineExceeded;

export const Readiness = {
  judge: (
    availability: Availability,
    startup: Option<ServerStartup>,
    now: EpochMilliseconds,
    deadline: EpochMilliseconds,
  ): Readiness => {
    if (availability === "Available") return { kind: "Ready" };
    if (startup.kind === "Some" && startup.value === "FailureLogged") return { kind: "StartFailed" };
    return now < deadline ? { kind: "Waiting" } : { kind: "DeadlineExceeded" };
  },
};
