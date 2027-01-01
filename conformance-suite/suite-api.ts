import { request } from "node:https";
import { err, ok } from "../generated/typescript/runtime.ts";
import type { Result } from "../generated/typescript/runtime.ts";
import { ModuleName, PlanId, PlanModule, TestId, Variant } from "./domain/values.ts";
import type { PlanName } from "./domain/values.ts";
import type { SuiteSettings } from "./suite-settings.ts";

const destination = { host: "127.0.0.1", port: 8443 } as const;
const requestTimeout = 60_000;
const responseLimit = 64 * 1024 * 1024;
const moduleLimit = 300_000;

export type ApiFailure = "Unreachable" | "UnexpectedStatus" | "UnexpectedBody";
export type End = "Ended" | "DeadlineExceeded";
export type Report = { readonly status: unknown; readonly result: unknown };
export type CreatedPlan = { readonly planId: PlanId; readonly modules: readonly PlanModule[] };

export type SuiteApi = {
  readonly checkAvailable: () => Promise<Result<undefined, ApiFailure>>;
  readonly createPlan: (name: PlanName, variant: Variant, settings: SuiteSettings) => Promise<Result<CreatedPlan, ApiFailure>>;
  readonly startModule: (planId: PlanId, module: PlanModule) => Promise<Result<TestId, ApiFailure>>;
  readonly waitForEnd: (testId: TestId) => Promise<Result<End, ApiFailure>>;
  readonly report: (testId: TestId) => Promise<Result<Report, ApiFailure>>;
  readonly log: (testId: TestId) => Promise<Result<readonly unknown[], ApiFailure>>;
  readonly stop: (testId: TestId) => Promise<Result<undefined, ApiFailure>>;
};

type Method = "GET" | "POST" | "DELETE";
type Answer = { readonly status: number; readonly body: string };

const send = (method: Method, path: string, body = ""): Promise<Result<Answer, ApiFailure>> =>
  new Promise((resolve) => {
    const options = {
      ...destination,
      method,
      path,
      headers: method === "POST" ? { "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) } : {},
      agent: false,
      // 接続先をループバックに固定しているため、自己署名証明書を受け入れる
      rejectUnauthorized: false,
      signal: AbortSignal.timeout(requestTimeout),
    };
    const outgoing = request(options, (incoming) => {
      const chunks: Buffer[] = [];
      let size = 0;
      incoming.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > responseLimit) incoming.destroy(new Error("応答の本文が上限を超えています"));
        else chunks.push(chunk);
      });
      incoming.on("end", () => resolve(ok({ status: incoming.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8") })));
      incoming.on("error", () => resolve(err("Unreachable")));
    });
    outgoing.on("error", () => resolve(err("Unreachable")));
    outgoing.end(body);
  });

const json = async (method: Method, path: string, status: number, body?: string): Promise<Result<unknown, ApiFailure>> => {
  const answer = await send(method, path, body);
  if (answer.kind === "Err") return answer;
  if (answer.value.status !== status) return err("UnexpectedStatus");
  try {
    return ok(JSON.parse(answer.value.body) as unknown);
  } catch {
    return err("UnexpectedBody");
  }
};

const fieldOf = (input: unknown, name: string): unknown =>
  typeof input === "object" && input !== null ? (input as Readonly<Record<string, unknown>>)[name] : undefined;

const query = (parameters: Readonly<Record<string, string>>, variant: Variant): string =>
  new URLSearchParams({ ...parameters, ...(Object.keys(variant).length > 0 ? { variant: JSON.stringify(variant) } : {}) }).toString();

const parsePlanModule = (input: unknown): Result<PlanModule, ApiFailure> => {
  const name = ModuleName.parse(fieldOf(input, "testModule"));
  const variant = Variant.parse(fieldOf(input, "variant") ?? {});
  return name.kind === "Ok" && variant.kind === "Ok" ? ok(PlanModule.of(name.value, variant.value)) : err("UnexpectedBody");
};

export const parsePlan = (input: unknown): Result<CreatedPlan, ApiFailure> => {
  const planId = PlanId.parse(fieldOf(input, "id"));
  const listed = fieldOf(input, "modules");
  if (planId.kind === "Err" || !Array.isArray(listed) || listed.length === 0) return err("UnexpectedBody");
  const parsed = listed.map(parsePlanModule);
  const modules = parsed.flatMap((module) => (module.kind === "Ok" ? [module.value] : []));
  return modules.length === parsed.length ? ok({ planId: planId.value, modules }) : err("UnexpectedBody");
};

const runnerPath = (testId: TestId): string => `/api/runner/${encodeURIComponent(testId)}`;

export const suiteApi: SuiteApi = {
  checkAvailable: async () => {
    const answer = await send("GET", "/api/runner/available");
    if (answer.kind === "Err") return answer;
    return answer.value.status === 200 ? ok(undefined) : err("UnexpectedStatus");
  },
  createPlan: async (name, variant, settings) => {
    const created = await json("POST", `/api/plan?${query({ planName: name }, variant)}`, 201, JSON.stringify(settings));
    return created.kind === "Err" ? created : parsePlan(created.value);
  },
  startModule: async (planId, module) => {
    const started = await json("POST", `/api/runner?${query({ test: module.name, plan: planId }, module.variant)}`, 201);
    if (started.kind === "Err") return started;
    const testId = TestId.parse(fieldOf(started.value, "id"));
    return testId.kind === "Ok" ? ok(testId.value) : err("UnexpectedBody");
  },
  waitForEnd: async (testId) => {
    const deadline = Date.now() + moduleLimit;
    while (Date.now() < deadline) {
      const answer = await json("GET", `${runnerPath(testId)}/wait-state?states=FINISHED,INTERRUPTED&timeoutMs=30000`, 200);
      if (answer.kind === "Err") return answer;
      if (typeof fieldOf(answer.value, "state") === "string") return ok("Ended");
      if (fieldOf(answer.value, "timeout") !== true) return err("UnexpectedBody");
    }
    return ok("DeadlineExceeded");
  },
  report: async (testId) => {
    const info = await json("GET", `/api/info/${encodeURIComponent(testId)}`, 200);
    return info.kind === "Err" ? info : ok({ status: fieldOf(info.value, "status"), result: fieldOf(info.value, "result") });
  },
  log: async (testId) => {
    const entries = await json("GET", `/api/log/${encodeURIComponent(testId)}`, 200);
    if (entries.kind === "Err") return entries;
    return Array.isArray(entries.value) ? ok(entries.value) : err("UnexpectedBody");
  },
  stop: async (testId) => {
    const answer = await send("DELETE", runnerPath(testId));
    if (answer.kind === "Err") return answer;
    return answer.value.status >= 200 && answer.value.status < 300 ? ok(undefined) : err("UnexpectedStatus");
  },
};
