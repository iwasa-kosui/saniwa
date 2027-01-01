import { add, seconds } from "../../../generated/typescript/runtime.ts";
import type { ValueMap } from "../../../generated/typescript/runtime.ts";
import type { ProviderConfig } from "../config.ts";
import { LoginThrottle } from "../domain/login-throttle.ts";
import type { Clock } from "../host/clock.ts";
import type { Store } from "../store/memory.ts";
import type { ThrottleStore } from "../store/throttle.ts";
import { ProviderState } from "./state.ts";

export const examinedAtOnce = 1000;

const oldestDiscardable = <K, V>(records: ValueMap<K, V>, limit: number, isDiscardable: (record: V) => boolean): readonly K[] => {
  const found: K[] = [];
  let examined = 0;
  for (const [key, record] of records) {
    if (examined === limit) break;
    examined += 1;
    if (isDiscardable(record)) found.push(key);
  }
  return found;
};

export const createSweep = (
  { rules, requestLifetime, loginThrottle }: ProviderConfig,
  store: Store<ProviderState>,
  throttleStore: ThrottleStore,
  clock: Clock,
  limit: number = examinedAtOnce,
) => (): void => {
  store.transact((state) => {
    const { session, emptiedLogins } = state;
    const now = session.clock;
    const discarded = {
      requests: oldestDiscardable(session.requests, limit, (request) => rules.requestDiscardable(request, now)),
      codes: oldestDiscardable(session.codes, limit, (code) => rules.codeDiscardable(code, session.tokens, now)),
      tokens: oldestDiscardable(session.tokens, limit, (token) => rules.tokenDiscardable(token, now)),
      emptiedLogins: oldestDiscardable(emptiedLogins, limit, (emptiedAt) => now >= add(emptiedAt, seconds(requestLifetime))),
    };
    return { state: ProviderState.discard(state, discarded), value: undefined };
  });
  const sweptAt = clock();
  throttleStore.discard(limit, (entry) => LoginThrottle.discardLapsed(entry, loginThrottle, sweptAt));
};
