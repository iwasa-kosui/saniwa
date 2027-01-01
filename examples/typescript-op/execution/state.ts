import { int, none, ok, ValueMap, ValueSet } from "../../../generated/typescript/runtime.ts";
import type { Int, Option, Result } from "../../../generated/typescript/runtime.ts";
import { AuthorizationResponseInput, Context, SessionState } from "../../../generated/typescript/session.ts";
import type { BrowserId, CodeId, OpSettings, RequestBindingId, RequestId, TokenId } from "../../../generated/typescript/session.ts";
import { AccountDirectory } from "../host/accounts.ts";
import type { Account, AccountRegistrationFailure } from "../host/accounts.ts";
import { lookup, orElse } from "../option.ts";

export type BrowserAction = {
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: Option<RequestBindingId>;
};

const provider: unique symbol = Symbol("ProviderState");
export type ProviderState = {
  readonly [provider]: true;
  readonly session: SessionState;
  readonly directory: AccountDirectory;
  readonly emptiedLogins: ValueMap<BrowserId, Int>;
};
export type Discarded = {
  readonly requests: readonly RequestId[];
  readonly codes: readonly CodeId[];
  readonly tokens: readonly TokenId[];
  readonly emptiedLogins: readonly BrowserId[];
};

const without = <K extends string, V>(records: ValueMap<K, V>, keys: readonly K[]): ValueMap<K, V> => {
  if (keys.length === 0) return records;
  const removed: ReadonlySet<K> = new Set(keys);
  return ValueMap.from([...records].filter(([key]) => !removed.has(key)));
};

const emptiedAfter = ({ emptiedLogins }: ProviderState, session: SessionState, browser: BrowserId): ValueMap<BrowserId, Int> => {
  const login = lookup(session.sessions, browser);
  return login.kind === "Some" && login.value.size === 0 && !emptiedLogins.has(browser) ? emptiedLogins.put(browser, session.clock) : emptiedLogins;
};

export const ProviderState = {
  initial: (settings: OpSettings, directory: AccountDirectory, now: Int): ProviderState => ({
    [provider]: true,
    directory,
    emptiedLogins: ValueMap.of(),
    session: SessionState.of({
      accounts: AccountDirectory.ids(directory),
      sessions: ValueMap.of(),
      consents: ValueSet.of(),
      requests: ValueMap.of(),
      codes: ValueMap.of(),
      tokens: ValueMap.of(),
      clock: now,
      settings,
    }),
  }),
  at: (state: ProviderState, now: Int): ProviderState => ({
    ...state,
    session: SessionState.of({ ...state.session, clock: int(Math.max(state.session.clock, now)) }),
  }),
  advance: (state: ProviderState, session: SessionState): ProviderState => ({ ...state, session }),
  operate: (state: ProviderState, session: SessionState, browser: BrowserId): ProviderState => ({
    ...state,
    session,
    emptiedLogins: emptiedAfter(state, session, browser),
  }),
  register: (state: ProviderState, session: SessionState, browser: BrowserId, account: Account): Result<ProviderState, AccountRegistrationFailure> => {
    const registered = AccountDirectory.register(state.directory, account);
    return registered.kind === "Ok" ? ok({ ...ProviderState.operate(state, session, browser), directory: registered.value }) : registered;
  },
  discard: (state: ProviderState, { requests, codes, tokens, emptiedLogins }: Discarded): ProviderState => ({
    ...state,
    emptiedLogins: without(state.emptiedLogins, emptiedLogins),
    session: SessionState.of({
      ...state.session,
      requests: without(state.session.requests, requests),
      codes: without(state.session.codes, codes),
      tokens: without(state.session.tokens, tokens),
      sessions: without(state.session.sessions, emptiedLogins),
    }),
  }),
  inquiry: ({ session }: ProviderState, { rid, actor, presented }: BrowserAction): AuthorizationResponseInput =>
    AuthorizationResponseInput.of({
      request: lookup(session.requests, rid),
      presented,
      context: Context.of({
        accounts: session.accounts,
        session: orElse(lookup(session.sessions, actor), () => ValueMap.of()),
        consents: session.consents,
      }),
      now: session.clock,
      issued: none(),
      refusal: none(),
    }),
};
