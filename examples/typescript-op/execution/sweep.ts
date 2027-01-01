import { add, none, seconds } from "../../../generated/typescript/runtime.ts";
import type { Option, ValueMap } from "../../../generated/typescript/runtime.ts";
import type { Code, SessionState, Token } from "../../../generated/typescript/session.ts";
import type { ProviderConfig } from "../config.ts";
import { lookup } from "../option.ts";
import type { Store } from "../store/memory.ts";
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

const issuedToken = ({ tokens }: SessionState, { state }: Code): Option<Token> => (state.kind === "Used" ? lookup(tokens, state.value) : none());

export const createSweep = ({ rules, requestLifetime }: ProviderConfig, store: Store<ProviderState>, limit: number = examinedAtOnce) => (): void =>
  store.transact((state) => {
    const { session, emptiedLogins } = state;
    const now = session.clock;
    const discarded = {
      requests: oldestDiscardable(session.requests, limit, (request) => rules.requestDiscardable(request, now)),
      codes: oldestDiscardable(session.codes, limit, (code) => rules.codeDiscardable(code, issuedToken(session, code), now)),
      tokens: oldestDiscardable(session.tokens, limit, (token) => rules.tokenDiscardable(token, now)),
      emptiedLogins: oldestDiscardable(emptiedLogins, limit, (emptiedAt) => now >= add(emptiedAt, seconds(requestLifetime))),
    };
    return { state: ProviderState.discard(state, discarded), value: undefined };
  });
