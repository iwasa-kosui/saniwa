import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Brand, Int, Result } from "../../../generated/typescript/runtime.ts";

export type InvalidCapacity = "InvalidRequestCapacity";
export type CapacityReached = "RequestCapacityReached";

export type RequestCapacity = Brand<number, "RequestCapacity">;
const isRequestCapacity = (input: unknown): input is RequestCapacity =>
  typeof input === "number" && Number.isSafeInteger(input) && input >= 1 && input <= 100_000;
export const RequestCapacity = {
  parse: (input: unknown): Result<RequestCapacity, InvalidCapacity> => (isRequestCapacity(input) ? ok(input) : err("InvalidRequestCapacity")),
  admit: (capacity: RequestCapacity, saved: Int): Result<void, CapacityReached> => (saved < capacity ? ok(undefined) : err("RequestCapacityReached")),
};

export type ParameterBytesLimit = Brand<number, "ParameterBytesLimit">;
export const ParameterBytesLimit = {
  authorization: (8 * 1024) as ParameterBytesLimit,
  admits: (limit: ParameterBytesLimit, size: Int) => size <= limit,
};
