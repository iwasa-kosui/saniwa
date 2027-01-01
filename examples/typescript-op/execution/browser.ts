import { equals, int, none, ok, some } from "../../../generated/typescript/runtime.ts";
import type { Fields, Option, Result, ValueMap, ValueSet } from "../../../generated/typescript/runtime.ts";
import {
  CancelActionInput, CompleteActionInput, ConsentActionInput, LoginActionInput, RegisterActionInput, SelectAccountActionInput, StartRequestActionInput,
} from "../../../generated/typescript/session.ts";
import type {
  AccountId, AuthorizationCode, AuthorizationResponse, BrowserId, BrowserSecret, ClientId, ClientPresentation, RequestBindingId, RequestCookie, RequestId, SessionState,
  SignInResponse,
} from "../../../generated/typescript/session.ts";
import type { Rules } from "../config.ts";
import { RequestCapacity } from "../domain/authorization-limits.ts";
import type { CapacityReached } from "../domain/authorization-limits.ts";
import { Account, AccountDirectory } from "../host/accounts.ts";
import type { PasswordHash, Username } from "../host/accounts.ts";
import type { Issuance } from "../host/random.ts";
import { mapOption, orElse } from "../option.ts";
import type { Step, Store } from "../store/memory.ts";
import { ProviderState } from "./state.ts";
import type { BrowserAction } from "./state.ts";

export type AuthorizationQuery = Omit<Fields<StartRequestActionInput>, "rid" | "browser" | "requestCookies" | "authorizationCode" | "requestSecret">;
export type SentRequestCookies = ValueMap<RequestId, Option<RequestBindingId>>;
export type Continuation = { readonly client: ClientId; readonly discovered: Option<ClientPresentation>; readonly account: Option<AccountId> };
export type BrowserPage =
  | Exclude<AuthorizationResponse, { readonly kind: "Complete" }>
  | { readonly kind: "ConfirmContinuation"; readonly value: Continuation };
export type Started = {
  readonly rid: RequestId;
  readonly page: BrowserPage;
  readonly requestCookie: Option<RequestCookie>;
  readonly removedCookies: ValueSet<RequestId>;
};
export type Operated = { readonly page: BrowserPage; readonly loginCookie: Option<BrowserSecret> };

type Outcome<R> =
  | { readonly kind: "Applied"; readonly value: { readonly state: SessionState; readonly response: R } }
  | { readonly kind: "Refused"; readonly value: { readonly response: R } }
  | { readonly kind: "NotApplicable"; readonly value: R };

type Attempt<R> = Step<ProviderState, R> & { readonly applied: boolean };

const attempted = <R>(state: ProviderState, browser: BrowserId, outcome: Outcome<R>): Attempt<R> => {
  switch (outcome.kind) {
    case "Applied":
      return { state: ProviderState.operate(state, outcome.value.state, browser), value: outcome.value.response, applied: true };
    case "Refused":
      return { state, value: outcome.value.response, applied: false };
    case "NotApplicable":
      return { state, value: outcome.value, applied: false };
  }
};

export const createBrowserOperations = (rules: Rules, store: Store<ProviderState>, issue: Issuance, capacity: RequestCapacity) => {
  const continuationOf = (state: ProviderState, action: BrowserAction): Option<Omit<Continuation, "discovered">> => {
    const { request, context } = ProviderState.inquiry(state, action);
    return mapOption(request, ({ client, state: progress }) => {
      const selected = progress.kind === "Pending" ? progress.value.selected : none<AccountId>();
      return { client, account: selected.kind === "Some" ? selected : rules.soleCandidate(context.session.keys()) };
    });
  };

  const shown = ({ state, value: page }: Step<ProviderState, AuthorizationResponse>, action: BrowserAction): Step<ProviderState, BrowserPage> => {
    if (page.kind !== "Complete") return { state, value: page };
    const continuation = continuationOf(state, action);
    if (continuation.kind === "None") throw new Error("続行する認可リクエストがありません");
    return { state, value: { kind: "ConfirmContinuation", value: { ...continuation.value, discovered: page.value.discovered } } };
  };

  const currentIn = (state: ProviderState, action: BrowserAction): Step<ProviderState, BrowserPage> =>
    shown({ state, value: rules.authorizationResponse(ProviderState.inquiry(state, action)) }, action);

  const completed = (state: ProviderState, action: BrowserAction, authorizationCode: AuthorizationCode): Step<ProviderState, BrowserPage> =>
    shown(attempted(state, action.actor, rules.completeAction(state.session, CompleteActionInput.of({ ...action, authorizationCode }))), action);

  const settled = (attempt: Attempt<AuthorizationResponse>, action: BrowserAction, authorizationCode: AuthorizationCode): Step<ProviderState, BrowserPage> =>
    attempt.applied && attempt.value.kind === "Complete" ? completed(attempt.state, action, authorizationCode) : shown(attempt, action);

  const operate = (action: BrowserAction, run: (state: ProviderState) => Attempt<AuthorizationResponse>): Operated => {
    const authorizationCode = issue.authorizationCode();
    return { page: store.transact((state) => settled(run(state), action, authorizationCode)), loginCookie: none() };
  };

  const signIn = (
    action: BrowserAction,
    run: (state: ProviderState, browserSecret: BrowserSecret) => Attempt<SignInResponse>,
  ): Operated => {
    const authorizationCode = issue.authorizationCode();
    const browserSecret = issue.browserSecret();
    return store.transact((state) => {
      const signedIn = run(state, browserSecret);
      const { page, loginCookie } = signedIn.value;
      const actor = orElse(mapOption(loginCookie, rules.browserIdOf), () => action.actor);
      const applied = signedIn.applied || loginCookie.kind === "Some";
      const next = settled({ state: signedIn.state, value: page, applied }, { ...action, actor }, authorizationCode);
      return { state: next.state, value: { page: next.value, loginCookie } };
    });
  };

  return {
    start: (browser: BrowserId, requestCookies: SentRequestCookies, query: AuthorizationQuery): Result<Started, CapacityReached> => {
      const rid = issue.requestId();
      const requestSecret = issue.requestSecret();
      const authorizationCode = issue.authorizationCode();
      const action = { rid, actor: browser, presented: some(rules.requestBindingOf(requestSecret)) };
      return store.transact((state): Step<ProviderState, Result<Started, CapacityReached>> => {
        const admitted = RequestCapacity.admit(capacity, int(state.session.requests.size));
        if (admitted.kind === "Err") return { state, value: admitted };
        const input = StartRequestActionInput.of({ ...query, rid, browser, requestCookies, authorizationCode, requestSecret });
        const started = attempted(state, browser, rules.startRequestAction(state.session, input));
        const { page, requestCookie, removedCookies } = started.value;
        const next = settled({ ...started, value: page }, action, authorizationCode);
        return { state: next.state, value: ok({ rid, page: next.value, requestCookie, removedCookies }) };
      });
    },
    current: (action: BrowserAction): Operated => ({
      page: store.read((state) => currentIn(state, action).value),
      loginCookie: none(),
    }),
    complete: (action: BrowserAction, confirmed: Option<Option<AccountId>>): Operated => {
      const authorizationCode = issue.authorizationCode();
      const page = store.transact((state) => {
        const current = currentIn(state, action);
        return current.value.kind === "ConfirmContinuation" && !equals(some(current.value.value.account), confirmed)
          ? current
          : completed(state, action, authorizationCode);
      });
      return { page, loginCookie: none() };
    },
    selectAccount: (action: BrowserAction, account: AccountId): Operated =>
      operate(action, (state) => attempted(state, action.actor, rules.selectAccountAction(state.session, SelectAccountActionInput.of({ ...action, account })))),
    consent: (action: BrowserAction, account: AccountId): Operated =>
      operate(action, (state) => attempted(state, action.actor, rules.consentAction(state.session, ConsentActionInput.of({ ...action, account })))),
    cancel: (action: BrowserAction): Operated =>
      operate(action, (state) => attempted(state, action.actor, rules.cancelAction(state.session, CancelActionInput.of(action)))),
    login: (action: BrowserAction, account: AccountId): Operated =>
      signIn(action, (state, browserSecret) =>
        attempted(state, action.actor, rules.loginAction(state.session, LoginActionInput.of({ ...action, account, browserSecret })))),
    register: (action: BrowserAction, username: Username, password: PasswordHash): Operated => {
      const newAccount = issue.accountId();
      return signIn(action, (state, browserSecret) => {
        const account = orElse(mapOption(AccountDirectory.find(state.directory, username), ({ id }) => id), () => newAccount);
        const outcome = rules.registerAction(state.session, RegisterActionInput.of({ ...action, account, browserSecret }));
        if (outcome.kind !== "Applied") return attempted(state, action.actor, outcome);
        const registered = ProviderState.register(state, outcome.value.state, action.actor, Account.of(account, username, password));
        if (registered.kind === "Err") throw new Error(`アカウントを記録できません: ${registered.value}`);
        return { state: registered.value, value: outcome.value.response, applied: true };
      });
    },
  };
};

export type BrowserOperations = ReturnType<typeof createBrowserOperations>;
