import {
  actor,
  actorAction,
  actorVar,
  arm,
  assignOwn,
  bool,
  byDecision,
  choice,
  expose,
  guard,
  initial,
  int,
  invariant,
  mapLit,
  mapOf,
  matchOption,
  matchSum,
  none,
  optionOf,
  partial,
  pick,
  reach,
  send,
  setLit,
  setOf,
  some,
  steps,
} from "../../src/dsl/core.ts";
import type { SetD, X } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";
import {
  AuthorizationQuery, browser, BrowserResponse, CancellationSubmission, CompletionSubmission, ConsentSubmission, LoginSubmission, SelectionSubmission,
  startAuthorization, StartSubmission, submitCancellation, submitCompletion, submitConsent, submitLogin, submitSelection, TabScreen, TabState,
} from "./browser.ts";
import { attackerModel, cookiePlanting, plantedRequestLimits, renewedLoginCookie } from "./decisions.ts";
import { AccountId, BrowserId, Consent, InteractionPage, Operation, Refusal, RequestBindingId, RequestId } from "./types.ts";
import {
  attackerVerifiers,
  browserIds,
  challengeMethodChoices,
  clientCandidates,
  clientStateChoices,
  consents,
  expectedSourceOf,
  hintChoices,
  issuances,
  malformedChoices,
  maxAgeChoices,
  nonceChoices,
  pickAuthorizationQuery,
  promptChoices,
  renewedCookies,
  requestObjectChoices,
  requests,
  responseTypeChoices,
  scopeChoices,
  sessionOf,
  uriChoices,
} from "./world.ts";

export const attackerAccounts = choice("attackerAccounts", setOf(AccountId), setLit(AccountId, AccountId.lit("a2")));

export const attackerRequestIds = choice("attackerRequestIds", setOf(RequestId), setLit(RequestId, RequestId.lit("q1"), RequestId.lit("q2"), RequestId.lit("q3")));

export const cookieAttackerConsts = [attackerAccounts, attackerRequestIds] as const;

export const cookieAttacker = actor("cookieAttacker", {
  kind: "attacker",
  vars: {
    knownCookies: actorVar("attackerKnownCookies", setOf(BrowserId)),
    completedCookies: actorVar("attackerCompletedCookies", setOf(BrowserId)),
    knownRequestCookies: actorVar("attackerKnownRequestCookies", mapOf(RequestId, RequestBindingId)),
    knownAccounts: actorVar("attackerKnownAccounts", setOf(AccountId)),
    receivedPages: actorVar("attackerReceivedPages", mapOf(RequestId, InteractionPage)),
    codeReceivedRequests: actorVar("attackerCodeReceivedRequests", setOf(RequestId)),
  },
  innate: [
    clientCandidates, uriChoices, promptChoices, maxAgeChoices, hintChoices, attackerVerifiers, nonceChoices, clientStateChoices,
    challengeMethodChoices, responseTypeChoices, scopeChoices, requestObjectChoices, malformedChoices, attackerAccounts, attackerRequestIds,
  ],
});

export const cookieAttackerInitialization = steps(
  initial(cookieAttacker.own.knownCookies, setLit(BrowserId)),
  initial(cookieAttacker.own.completedCookies, setLit(BrowserId)),
  initial(cookieAttacker.own.knownRequestCookies, mapLit(RequestId, RequestBindingId, [])),
  initial(cookieAttacker.own.knownAccounts, attackerAccounts),
  initial(cookieAttacker.own.receivedPages, mapLit(RequestId, InteractionPage, [])),
  initial(cookieAttacker.own.codeReceivedRequests, setLit(RequestId)),
);

type OwnX = typeof cookieAttacker.own;
type ResponseX = ReturnType<typeof BrowserResponse.make>;
type PageX = ReturnType<typeof InteractionPage.make>;
type AccountIdsX = ReturnType<typeof AccountId.lit> extends X<infer D> ? X<SetD<D>> : never;

const accountsShownIn = (page: PageX): AccountIdsX =>
  matchSum(page.get("screen"), {
    Create: () => setLit(AccountId),
    SelectAccount: arm("listed", (listed) => listed),
    Login: arm("loginTarget", (loginTarget) =>
      matchSum(loginTarget, {
        AnyAccount: () => setLit(AccountId),
        Suggested: arm("suggested", (suggested) => setLit(AccountId, suggested)),
        Required: arm("required", (required) => setLit(AccountId, required)),
      })),
    Consent: arm("consentScreen", (consentScreen) =>
      matchOption(consentScreen.get("account"), {
        Some: arm("consenting", (consenting) => setLit(AccountId, consenting)),
        None: () => setLit(AccountId),
      })),
  });

const rememberCookie = (own: OwnX, response: ResponseX) =>
  assignOwn(
    own.knownCookies,
    own.knownCookies.union(matchOption(response.get("setCookie"), {
      Some: arm("issuedCookie", (issuedCookie) => setLit(BrowserId, issuedCookie)),
      None: () => setLit(BrowserId),
    })),
  );

const rememberRequestCookie = (own: OwnX, response: ResponseX) =>
  assignOwn(
    own.knownRequestCookies,
    matchOption(response.get("requestCookie"), {
      Some: arm("issuedRequestCookie", (issuedRequestCookie) => own.knownRequestCookies.put(response.get("request"), issuedRequestCookie)),
      None: () => own.knownRequestCookies,
    }),
  );

const rememberDisplay = (own: OwnX, response: ResponseX) => [
  assignOwn(
    own.knownAccounts,
    own.knownAccounts.union(matchSum(response.get("display"), {
      Prompted: arm("shownPage", (shownPage) => accountsShownIn(shownPage)),
      CompletionAsked: () => setLit(AccountId),
      CodeDelivered: () => setLit(AccountId),
      ErrorDelivered: () => setLit(AccountId),
      ErrorShown: () => setLit(AccountId),
    })),
  ),
  assignOwn(
    own.receivedPages,
    matchSum(response.get("display"), {
      Prompted: arm("receivedPage", (receivedPage) => own.receivedPages.put(response.get("request"), receivedPage.with({ refusal: none(Refusal) }))),
      CompletionAsked: () => own.receivedPages,
      CodeDelivered: () => own.receivedPages,
      ErrorDelivered: () => own.receivedPages,
      ErrorShown: () => own.receivedPages,
    }),
  ),
  assignOwn(
    own.codeReceivedRequests,
    matchSum(response.get("display"), {
      Prompted: () => own.codeReceivedRequests,
      CompletionAsked: () => own.codeReceivedRequests,
      CodeDelivered: () => own.codeReceivedRequests.union(setLit(RequestId, response.get("request"))),
      ErrorDelivered: () => own.codeReceivedRequests,
      ErrorShown: () => own.codeReceivedRequests,
    }),
  ),
];

const noRequestCookies = mapLit(RequestId, optionOf(RequestBindingId), []);

export const obtainCookie = actorAction(cookieAttacker, "obtainCookie", "攻撃者が Cookie を付けずに認可を開始し、応答の Cookie を知る", (own) =>
  pickAuthorizationQuery((query) =>
    send(
      startAuthorization,
      StartSubmission.make({ cookie: none(BrowserId), requestCookies: noRequestCookies, query: AuthorizationQuery.make(query) }),
      "response",
      (response) => [
        guard(attackerRequestIds.contains(response.get("request"))),
        rememberCookie(own, response),
        rememberRequestCookie(own, response),
        ...rememberDisplay(own, response),
      ],
    ), attackerVerifiers));

export const authorizeWithKnownCookie = actorAction(cookieAttacker, "authorizeWithKnownCookie", "攻撃者が知っている Cookie を付けて認可を開始し、操作なしで完了するかを観測する", (own) =>
  pick("cookie", own.knownCookies, (cookie) =>
  pickAuthorizationQuery((query) =>
    send(
      startAuthorization,
      StartSubmission.make({ cookie: some(cookie), requestCookies: noRequestCookies, query: AuthorizationQuery.make(query) }),
      "response",
      (response) => [
        guard(attackerRequestIds.contains(response.get("request"))),
        assignOwn(
          own.completedCookies,
          matchSum(response.get("display"), {
            Prompted: () => own.completedCookies,
            CompletionAsked: () => own.completedCookies,
            CodeDelivered: () => own.completedCookies.union(setLit(BrowserId, cookie)),
            ErrorDelivered: () => own.completedCookies,
            ErrorShown: () => own.completedCookies,
          }),
        ),
        rememberRequestCookie(own, response),
        ...rememberDisplay(own, response),
      ],
    ), attackerVerifiers)));

export const loginAsAttacker = actorAction(cookieAttacker, "loginAsAttacker", "攻撃者が、自分が始めたリクエストに、攻撃者のアカウントのログインを送信する", (own) =>
  pick("startedRequest", own.knownRequestCookies.keys(), (startedRequest) =>
  pick("cookie", own.knownCookies, (cookie) =>
  pick("account", attackerAccounts, (account) =>
    send(
      submitLogin,
      LoginSubmission.make({ cookie, requestCookie: some(own.knownRequestCookies.at(startedRequest)), request: startedRequest, account }),
      "response",
      (response) => [rememberCookie(own, response), ...rememberDisplay(own, response)],
    )))));

export const selectAsAttacker = actorAction(cookieAttacker, "selectAsAttacker", "攻撃者が、自分が始めたリクエストに、知っているアカウント識別子の選択を送信する", (own) =>
  pick("startedRequest", own.knownRequestCookies.keys(), (startedRequest) =>
  pick("cookie", own.knownCookies, (cookie) =>
  pick("account", own.knownAccounts, (account) =>
    send(
      submitSelection,
      SelectionSubmission.make({ cookie, requestCookie: some(own.knownRequestCookies.at(startedRequest)), request: startedRequest, account }),
      "response",
      (response) => rememberDisplay(own, response),
    )))));

export const consentAsAttacker = actorAction(cookieAttacker, "consentAsAttacker", "攻撃者が、自分が始めたリクエストに、知っているアカウント識別子の同意を送信する", (own) =>
  pick("startedRequest", own.knownRequestCookies.keys(), (startedRequest) =>
  pick("cookie", own.knownCookies, (cookie) =>
  pick("account", own.knownAccounts, (account) =>
    send(
      submitConsent,
      ConsentSubmission.make({ cookie, requestCookie: some(own.knownRequestCookies.at(startedRequest)), request: startedRequest, account }),
      "response",
      (response) => rememberDisplay(own, response),
    )))));

export const completeAsAttacker = actorAction(cookieAttacker, "completeAsAttacker", "攻撃者が、自分が始めたリクエストに、発行の完了を送信する", (own) =>
  pick("startedRequest", own.knownRequestCookies.keys(), (startedRequest) =>
  pick("cookie", own.knownCookies, (cookie) =>
    send(
      submitCompletion,
      CompletionSubmission.make({ cookie, requestCookie: some(own.knownRequestCookies.at(startedRequest)), request: startedRequest }),
      "response",
      (response) => rememberDisplay(own, response),
    ))));

export const cancelAsAttacker = actorAction(cookieAttacker, "cancelAsAttacker", "攻撃者が、自分が始めたリクエストの取り消しを送信する", (own) =>
  pick("startedRequest", own.knownRequestCookies.keys(), (startedRequest) =>
  pick("cookie", own.knownCookies, (cookie) =>
    send(
      submitCancellation,
      CancellationSubmission.make({ cookie, requestCookie: some(own.knownRequestCookies.at(startedRequest)), request: startedRequest }),
      "response",
      (response) => rememberDisplay(own, response),
    ))));

export const plantCookie = expose(
  "plantCookie",
  cookieAttacker,
  browser,
  {
    id: "session/exposure/planted-cookie",
    title: "攻撃者が、知っている Cookie を被害者のブラウザに植え付ける",
    basis: [byDecision(cookiePlanting)],
  },
  (source, destination) =>
    pick("planted", source.knownCookies, (planted) => steps(assignOwn(destination.jar, some(planted)))),
);

const navigable = (state: ReturnType<typeof TabState.of>): ReturnType<typeof bool> =>
  matchSum(state, {
    Unopened: () => bool(true),
    Awaiting: () => bool(false),
    Showing: () => bool(true),
    Completing: () => bool(true),
    Completed: () => bool(true),
    Stuck: () => bool(true),
  });

export const plantRequest = expose(
  "plantRequest",
  cookieAttacker,
  browser,
  {
    id: "session/exposure/planted-request",
    title: "攻撃者が、自分が始めたリクエストの Cookie を被害者のブラウザに植え付け、そのリクエストの画面を被害者のタブに開かせる",
    basis: [byDecision(cookiePlanting), byDecision(plantedRequestLimits)],
  },
  (source, destination) =>
    pick("plantedRequest", source.receivedPages.keys(), (plantedRequest) =>
    pick("luredTab", destination.tabs.keys(), (luredTab) =>
      steps(
        guard(source.knownRequestCookies.has(plantedRequest)),
        guard(navigable(destination.tabs.at(luredTab))),
        assignOwn(destination.requestJar, destination.requestJar.put(plantedRequest, source.knownRequestCookies.at(plantedRequest))),
        assignOwn(
          destination.tabs,
          destination.tabs.put(luredTab, TabState.of("Showing", TabScreen.make({ request: plantedRequest, page: source.receivedPages.at(plantedRequest) }))),
        ),
      ))),
);

// 既存の検査範囲に合わせ、被害者を a1、攻撃者を a2 とする
const victim = AccountId.lit("a1");

export const attackerCookieNeverSignsInVictim = invariant(
  "attackerCookieNeverSignsInVictim",
  {
    id: "session/invariant/attacker-cookie-without-victim-login",
    title: "攻撃者が知っているどの Cookie も、被害者がログインしたセッションを指さない。攻撃者自身のアカウントでのログインは数えない",
    basis: [
      partial(rq.rfc6265SessionFixation, "手段の指定は無い。ログインと新規登録で値を替える手段は、設計判断による。"),
      byDecision(cookiePlanting),
      byDecision(renewedLoginCookie),
    ],
  },
  cookieAttacker.own.knownCookies.forall("cookie", (cookie) => sessionOf(cookie).has(victim).not()),
);

export const attackerNeverReceivesVictimCode = invariant(
  "attackerNeverReceivesVictimCode",
  {
    id: "session/invariant/attacker-without-victim-code",
    title: "攻撃者への応答で認可コードを渡したどのリクエストも、発行先のアカウントは被害者ではない",
    basis: [byDecision(attackerModel), byDecision(cookiePlanting)],
  },
  cookieAttacker.own.codeReceivedRequests.forall("received", (received) =>
    issuances.forall("issuance", (issuance) => issuance.get("request").neq(received).or(issuance.get("account").neq(victim)))),
);

export const reachAttackerReceivesOwnCode = reach(
  "reachAttackerReceivesOwnCode",
  "攻撃者が、自分のアカウントの認可コードを応答で受け取る",
  cookieAttacker.own.codeReceivedRequests.exists("received", (received) =>
    issuances.exists("issuance", (issuance) => issuance.get("request").eq(received).and(attackerAccounts.contains(issuance.get("account"))))),
);

export const reachAttackerLearnsVictimAccount = reach(
  "reachAttackerLearnsVictimAccount",
  "残る危険。攻撃者が、自分が始めたリクエストへの応答から、被害者のアカウント識別子を知る",
  cookieAttacker.own.knownAccounts.contains(victim),
);

export const reachVictimConsentsToAttackerRequest = reach(
  "reachVictimConsentsToAttackerRequest",
  "残る危険。攻撃者が始めたリクエストのクライアントと scope に、被害者の同意が記録される",
  cookieAttacker.own.knownRequestCookies.keys().exists("started", (started) =>
    matchSum(requests.at(started).get("state"), {
      Pending: arm("waiting", (waiting) =>
        waiting.get("selected").eq(some(victim))
          .and(waiting.get("done").contains(Operation.of("Consent")))
          .and(requests.at(started).get("scopes").forall("scope", (scope) =>
            consents.contains(Consent.make({ account: victim, client: requests.at(started).get("client"), source: expectedSourceOf(requests.at(started).get("client")), scope }))))),
      Issued: () => bool(false),
      Failed: () => bool(false),
    })),
);

export const reachVictimSignsInWithPlantedCookie = reach(
  "reachVictimSignsInWithPlantedCookie",
  "被害者が、攻撃者の知る Cookie の値を持ったままログインし、値が替わる",
  renewedCookies.exists("renewal", (renewal) =>
    cookieAttacker.own.knownCookies.contains(renewal.get("previous")).and(sessionOf(renewal.get("renewed")).has(victim))),
);

export const reachVictimLoginBesideAttacker = reach(
  "reachVictimLoginBesideAttacker",
  "攻撃者が Cookie を知っている状態で、被害者がログインする",
  cookieAttacker.own.knownCookies.size().gt(int(0))
    .and(browserIds.exists("browser", (id) => sessionOf(id).has(victim))),
);

export const cookieAttackerActions = [
  obtainCookie, authorizeWithKnownCookie, loginAsAttacker, selectAsAttacker, consentAsAttacker, completeAsAttacker, cancelAsAttacker,
] as const;
export const cookieAttackerExposures = [plantCookie, plantRequest] as const;
export const cookieAttackerInvariants = [attackerCookieNeverSignsInVictim, attackerNeverReceivesVictimCode] as const;
export const cookieAttackerReaches = [
  reachVictimSignsInWithPlantedCookie, reachVictimLoginBesideAttacker, reachAttackerReceivesOwnCode, reachAttackerLearnsVictimAccount,
  reachVictimConsentsToAttackerRequest,
] as const;
