import { ValueSet } from "../../../generated/typescript/runtime.ts";
import { LogoutActionInput } from "../../../generated/typescript/session.ts";
import type { AccountId, BrowserId, LogoutActionOutcome } from "../../../generated/typescript/session.ts";
import type { Rules } from "../config.ts";
import { lookup, mapOption, orElse } from "../option.ts";
import type { Store } from "../store/memory.ts";
import { ProviderState } from "./state.ts";

export const createAccountOperations = (rules: Rules, store: Store<ProviderState>) => ({
  loggedIn: (browser: BrowserId): ValueSet<AccountId> =>
    store.read(({ session }) => orElse(mapOption(lookup(session.sessions, browser), (accounts) => accounts.keys()), () => ValueSet.of())),
  logout: (browser: BrowserId, account: AccountId): LogoutActionOutcome["kind"] =>
    store.transact((state) => {
      const outcome = rules.logoutAction(state.session, LogoutActionInput.of({ browser, account }));
      return { state: outcome.kind === "Applied" ? ProviderState.operate(state, outcome.value, browser) : state, value: outcome.kind };
    }),
});

export type AccountOperations = ReturnType<typeof createAccountOperations>;
