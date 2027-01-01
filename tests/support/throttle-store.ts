import type { AttemptHistory, ThrottleEntry, ThrottleKey } from "../../examples/typescript-op/domain/login-throttle.ts";
import { createMemoryThrottleStore } from "../../examples/typescript-op/store/throttle.ts";
import type { ThrottleStore } from "../../examples/typescript-op/store/throttle.ts";

export type Transacted = { readonly read: number; readonly written: number };

export const observeThrottleStore = (inner: ThrottleStore = createMemoryThrottleStore()) => {
  const saved = new Map<string, ThrottleEntry>();
  const transacted: Transacted[] = [];
  let examined = 0;
  const idOf = ({ unit, subject }: ThrottleKey) => `${unit} ${subject}`;
  const mirror = (entry: ThrottleEntry): void => {
    if (entry.history.length > 0) saved.set(idOf(entry.key), entry);
    else saved.delete(idOf(entry.key));
  };
  const store: ThrottleStore = {
    transact: (keys, run) => inner.transact(keys, (entries) => {
      const step = run(entries);
      transacted.push({ read: entries.length, written: step.state.length });
      step.state.forEach(mirror);
      return step;
    }),
    discard: (limit, retain) => inner.discard(limit, (entry) => {
      examined += 1;
      const retained = retain(entry);
      mirror(retained);
      return retained;
    }),
  };
  return {
    store,
    entries: (): readonly ThrottleEntry[] => [...saved.values()],
    history: (key: ThrottleKey): AttemptHistory => saved.get(idOf(key))?.history ?? [],
    transacted: (): readonly Transacted[] => [...transacted],
    examined: () => examined,
  };
};
