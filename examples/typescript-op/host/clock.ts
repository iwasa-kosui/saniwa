import { int } from "../../../generated/typescript/runtime.ts";
import type { Int } from "../../../generated/typescript/runtime.ts";

export type Clock = () => Int;

export const systemClock: Clock = () => int(Math.floor(Date.now() / 1000));
