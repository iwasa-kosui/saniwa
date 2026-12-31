import { int, none, ok, ValueMap, ValueSet } from "../../../generated/typescript/runtime.ts";
import type { Int, Option, Result } from "../../../generated/typescript/runtime.ts";
import { AuthorizationResponseInput, Context, SessionState } from "../../../generated/typescript/session.ts";
import type { BrowserId, OpSettings, RequestBindingId, RequestId } from "../../../generated/typescript/session.ts";
import { AccountDirectory } from "../host/accounts.ts";
import type { Account, AccountConflict } from "../host/accounts.ts";
import { lookup, orElse } from "../option.ts";

export type BrowserAction = {
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: Option<RequestBindingId>;
};

const provider: unique symbol = Symbol("ProviderState");
export type ProviderState = { readonly [provider]: true; readonly session: SessionState; readonly directory: AccountDirectory };

export const ProviderState = {
  initial: (settings: OpSettings, directory: AccountDirectory, now: Int): ProviderState => ({
    [provider]: true,
    directory,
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
  register: (state: ProviderState, session: SessionState, account: Account): Result<ProviderState, AccountConflict> => {
    const registered = AccountDirectory.register(state.directory, account);
    return registered.kind === "Ok" ? ok({ ...state, session, directory: registered.value }) : registered;
  },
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
