import { err, idType, ok } from "../../generated/typescript/runtime.ts";
import type { Brand, Result } from "../../generated/typescript/runtime.ts";

export type PlanName = Brand<string, "PlanName">;
export const PlanName = idType<PlanName>("PlanName");

export type ModuleName = Brand<string, "ModuleName">;
export const ModuleName = idType<ModuleName>("ModuleName");

export type TestId = Brand<string, "TestId">;
export const TestId = idType<TestId>("TestId");

export type PlanId = Brand<string, "PlanId">;
export const PlanId = idType<PlanId>("PlanId");

export type Reason = Brand<string, "Reason">;
export const Reason = idType<Reason>("Reason");

export type ContainerName = Brand<string, "ContainerName">;
export const ContainerName = idType<ContainerName>("ContainerName");

export type ContainerPrefix = Brand<string, "ContainerPrefix">;
export const ContainerPrefix = idType<ContainerPrefix>("ContainerPrefix");

export type ServiceName = Brand<string, "ServiceName">;
export const ServiceName = idType<ServiceName>("ServiceName");

export type RunName = Brand<string, "RunName">;
const isRunName = (input: unknown): input is RunName =>
  typeof input === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{3}Z$/u.test(input);
export const RunName = {
  parse: (input: unknown): Result<RunName, "InvalidRunName"> => (isRunName(input) ? ok(input) : err("InvalidRunName")),
  from: (input: unknown): RunName => {
    if (!isRunName(input)) throw new TypeError("RunName: 実行のディレクトリ名の形式ではありません");
    return input;
  },
};

export type Mebibytes = Brand<number, "Mebibytes">;
const isMebibytes = (input: unknown): input is Mebibytes => typeof input === "number" && Number.isSafeInteger(input) && input >= 0;
export const Mebibytes = {
  parse: (input: unknown): Result<Mebibytes, "InvalidMebibytes"> => (isMebibytes(input) ? ok(input) : err("InvalidMebibytes")),
  from: (input: unknown): Mebibytes => {
    if (!isMebibytes(input)) throw new TypeError("Mebibytes: 0 以上の整数ではありません");
    return input;
  },
};

export type LoadAverage = Brand<number, "LoadAverage">;
const isLoadAverage = (input: unknown): input is LoadAverage => typeof input === "number" && Number.isFinite(input) && input >= 0;
export const LoadAverage = {
  parse: (input: unknown): Result<LoadAverage, "InvalidLoadAverage"> => (isLoadAverage(input) ? ok(input) : err("InvalidLoadAverage")),
  from: (input: unknown): LoadAverage => {
    if (!isLoadAverage(input)) throw new TypeError("LoadAverage: 0 以上の有限の数ではありません");
    return input;
  },
};

export type EpochMilliseconds = Brand<number, "EpochMilliseconds">;
const isEpochMilliseconds = (input: unknown): input is EpochMilliseconds =>
  typeof input === "number" && Number.isSafeInteger(input) && input >= 0;
export const EpochMilliseconds = {
  from: (input: unknown): EpochMilliseconds => {
    if (!isEpochMilliseconds(input)) throw new TypeError("EpochMilliseconds: 0 以上の整数ではありません");
    return input;
  },
};

export type Variant = Brand<Readonly<Record<string, string>>, "Variant">;
const isVariant = (input: unknown): input is Variant =>
  typeof input === "object" && input !== null && !Array.isArray(input) && Object.values(input).every((value) => typeof value === "string");
export const Variant = {
  parse: (input: unknown): Result<Variant, "InvalidVariant"> => (isVariant(input) ? ok(input) : err("InvalidVariant")),
  from: (input: unknown): Variant => {
    if (!isVariant(input)) throw new TypeError("Variant: 文字列の値だけを持つオブジェクトではありません");
    return input;
  },
};

export type PlanModule = { readonly name: ModuleName; readonly variant: Variant };
export const PlanModule = {
  of: (name: ModuleName, variant: Variant): PlanModule => ({ name, variant }),
};
