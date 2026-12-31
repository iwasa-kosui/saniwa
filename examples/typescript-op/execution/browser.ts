import { none, some } from "../../../generated/typescript/runtime.ts";
import type { Fields, Option } from "../../../generated/typescript/runtime.ts";
import {
  CancelActionInput, CompleteActionInput, ConsentActionInput, LoginActionInput, RegisterActionInput, SelectAccountActionInput, StartRequestActionInput,
} from "../../../generated/typescript/session.ts";
import type {
  AccountId, AuthorizationCode, AuthorizationResponse, BrowserId, BrowserSecret, RequestId, RequestSecret, SessionState, SignInResponse,
} from "../../../generated/typescript/session.ts";
import type { Rules } from "../config.ts";
import { Account, AccountDirectory } from "../host/accounts.ts";
import type { PasswordHash, Username } from "../host/accounts.ts";
import type { Issuance } from "../host/random.ts";
import { mapOption, orElse } from "../option.ts";
import type { Step, Store } from "../store/memory.ts";
import { ProviderState } from "./state.ts";
import type { BrowserAction } from "./state.ts";

export type AuthorizationQuery = Omit<Fields<StartRequestActionInput>, "rid" | "browser" | "authorizationCode" | "requestSecret">;
export type BrowserPage = Exclude<AuthorizationResponse, { readonly kind: "Complete" }>;
export type Started = { readonly rid: RequestId; readonly page: BrowserPage; readonly requestCookie: Option<RequestSecret> };
export type Operated = { readonly page: BrowserPage; readonly loginCookie: Option<BrowserSecret> };

type Outcome<R> =
  | { readonly kind: "Applied"; readonly value: { readonly state: SessionState; readonly response: R } }
  | { readonly kind: "Refused"; readonly value: { readonly response: R } }
  | { readonly kind: "NotApplicable"; readonly value: R };

const responded = <R>(state: ProviderState, outcome: Outcome<R>): Step<ProviderState, R> => {
  switch (outcome.kind) {
    case "Applied":
      return { state: ProviderState.advance(state, outcome.value.state), value: outcome.value.response };
    case "Refused":
      return { state, value: outcome.value.response };
    case "NotApplicable":
      return { state, value: outcome.value };
  }
};

export const createBrowserOperations = (rules: Rules, store: Store<ProviderState>, issue: Issuance) => {
  const completed = (
    { state, value: page }: Step<ProviderState, AuthorizationResponse>,
    action: BrowserAction,
    authorizationCode: AuthorizationCode,
  ): Step<ProviderState, BrowserPage> => {
    if (page.kind !== "Complete") return { state, value: page };
    const done = responded(state, rules.completeAction(state.session, CompleteActionInput.of({ ...action, authorizationCode })));
    if (done.value.kind === "Complete") throw new Error("発行の完了を求める応答が続きました");
    return { state: done.state, value: done.value };
  };

  const operate = (action: BrowserAction, run: (state: ProviderState) => Step<ProviderState, AuthorizationResponse>): Operated => {
    const authorizationCode = issue.authorizationCode();
    return { page: store.transact((state) => completed(run(state), action, authorizationCode)), loginCookie: none() };
  };

  const signIn = (
    action: BrowserAction,
    run: (state: ProviderState, browserSecret: BrowserSecret) => Step<ProviderState, SignInResponse>,
  ): Operated => {
    const authorizationCode = issue.authorizationCode();
    const browserSecret = issue.browserSecret();
    return store.transact((state) => {
      const signedIn = run(state, browserSecret);
      const { page, loginCookie } = signedIn.value;
      const actor = orElse(mapOption(loginCookie, rules.browserIdOf), () => action.actor);
      const next = completed({ state: signedIn.state, value: page }, { ...action, actor }, authorizationCode);
      return { state: next.state, value: { page: next.value, loginCookie } };
    });
  };

  return {
    start: (browser: BrowserId, query: AuthorizationQuery): Started => {
      const rid = issue.requestId();
      const requestSecret = issue.requestSecret();
      const authorizationCode = issue.authorizationCode();
      const action = { rid, actor: browser, presented: some(rules.requestBindingOf(requestSecret)) };
      return store.transact((state) => {
        const input = StartRequestActionInput.of({ ...query, rid, browser, authorizationCode, requestSecret });
        const started = responded(state, rules.startRequestAction(state.session, input));
        const { page, requestCookie } = started.value;
        const next = completed({ state: started.state, value: page }, action, authorizationCode);
        return { state: next.state, value: { rid, page: next.value, requestCookie } };
      });
    },
    current: (action: BrowserAction): Operated =>
      operate(action, (state) => ({ state, value: rules.authorizationResponse(ProviderState.inquiry(state, action)) })),
    selectAccount: (action: BrowserAction, account: AccountId): Operated =>
      operate(action, (state) => responded(state, rules.selectAccountAction(state.session, SelectAccountActionInput.of({ ...action, account })))),
    consent: (action: BrowserAction, account: AccountId): Operated =>
      operate(action, (state) => responded(state, rules.consentAction(state.session, ConsentActionInput.of({ ...action, account })))),
    cancel: (action: BrowserAction): Operated =>
      operate(action, (state) => responded(state, rules.cancelAction(state.session, CancelActionInput.of(action)))),
    login: (action: BrowserAction, account: AccountId): Operated =>
      signIn(action, (state, browserSecret) =>
        responded(state, rules.loginAction(state.session, LoginActionInput.of({ ...action, account, browserSecret })))),
    register: (action: BrowserAction, username: Username, password: PasswordHash): Operated => {
      const newAccount = issue.accountId();
      return signIn(action, (state, browserSecret) => {
        const account = orElse(mapOption(AccountDirectory.find(state.directory, username), ({ id }) => id), () => newAccount);
        const outcome = rules.registerAction(state.session, RegisterActionInput.of({ ...action, account, browserSecret }));
        if (outcome.kind !== "Applied") return responded(state, outcome);
        const registered = ProviderState.register(state, outcome.value.state, Account.of(account, username, password));
        if (registered.kind === "Err") throw new Error(`アカウントを記録できません: ${registered.value}`);
        return { state: registered.value, value: outcome.value.response };
      });
    },
  };
};

export type BrowserOperations = ReturnType<typeof createBrowserOperations>;
