import type { Int } from "../../../generated/typescript/runtime.ts";

export type Repeat = (run: () => void, interval: Int) => () => void;

export const systemRepeat: Repeat = (run, interval) => {
  const timer = setInterval(run, interval * 1000);
  timer.unref();
  return () => clearInterval(timer);
};
