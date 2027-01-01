import { ThrottleEntry } from "../domain/login-throttle.ts";
import type { ThrottleEntries, ThrottleKey } from "../domain/login-throttle.ts";
import type { Step } from "./memory.ts";

export type ThrottleStore = {
  readonly transact: <T>(keys: readonly ThrottleKey[], run: (entries: ThrottleEntries) => Step<ThrottleEntries, T>) => T;
  readonly discard: (limit: number, retain: (entry: ThrottleEntry) => ThrottleEntry) => void;
};

export type OpenThrottleStore = () => ThrottleStore;

const rowOf = ({ unit, subject }: ThrottleKey): string => `${unit} ${subject}`;

export const createMemoryThrottleStore: OpenThrottleStore = () => {
  const rows = new Map<string, ThrottleEntry>();
  let queue: ReturnType<typeof rows.entries> | undefined;
  const write = (entry: ThrottleEntry): void => {
    if (entry.history.length > 0) rows.set(rowOf(entry.key), entry);
    else rows.delete(rowOf(entry.key));
  };
  const front = (): ThrottleEntry | undefined => {
    const step = queue?.next();
    if (step !== undefined && step.done !== true) return step.value[1];
    queue = rows.entries();
    return queue.next().value?.[1];
  };
  return {
    transact: (keys, run) => {
      const { state, value } = run(keys.map((key) => rows.get(rowOf(key)) ?? ThrottleEntry.empty(key)));
      state.forEach(write);
      return value;
    },
    discard: (limit, retain) => {
      if (rows.size === 0) queue = undefined;
      for (let left = Math.min(limit, rows.size); left > 0; left -= 1) {
        const examined = front();
        if (examined === undefined) return;
        const retained = retain(examined);
        rows.delete(rowOf(examined.key));
        write(retained);
      }
    },
  };
};
