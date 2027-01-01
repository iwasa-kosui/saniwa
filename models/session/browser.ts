import {
  actor,
  actorAction,
  actorVar,
  arm,
  assign,
  assignOwn,
  bind,
  bool,
  boolT,
  byDecision,
  choice,
  defineId,
  defineRecord,
  defineSum,
  generated,
  guard,
  initial,
  ifElse,
  int,
  intT,
  invariant,
  mapLit,
  mapOf,
  matchOption,
  matchResult,
  matchSum,
  none,
  operation,
  optionOf,
  pick,
  reach,
  reply,
  send,
  setLit,
  setOf,
  some,
  stepMatchOption,
  stepMatchResult,
  stepMatchSum,
  steps,
  unitT,
} from "../../src/dsl/core.ts";
import type { SetD, X } from "../../src/dsl/core.ts";
import { browserRepresentatives, requestSecretRepresentatives } from "./abstractions.ts";
import { browserIdOf, codeIdOf, requestBindingOf } from "./confidential-values.ts";
import { multipleTabs } from "./decisions.ts";
import { authorizationResponse, signInResponse, startResponse } from "./response.ts";
import { authenticatedOf, cancelRequest, completeRequest, giveConsent, loginAccount, selectAccount, startRequest } from "./rules.ts";
import {
  AccountId,
  AuthorizationCode,
  AuthorizationResponseInput,
  AuthRequest,
  BrowserId,
  BrowserSecret,
  Cancellation,
  ChallengeMethodParam,
  ClientId,
  ClientState,
  CodeChallenge,
  CodeId,
  Context,
  DocumentResponse,
  Duration,
  InteractionPage,
  Nonce,
  PageReason,
  PromptParam,
  RedirectUri,
  Refusal,
  RequestBindingId,
  RequestId,
  RequestObjectUse,
  RequestSecret,
  ResponseTypeParam,
  ScopeParam,
  Screen,
  StartParams,
} from "./types.ts";
import {
  applyAdvance,
  applySignIn,
  cancellations,
  clock,
  codeValues,
  contextOf,
  issueCode,
  pickAuthorizationQuery,
  recordStarted,
  refuse,
  renewedCookies,
  requestIds,
  requests,
  sessions,
  settings,
  submissions,
} from "./world.ts";

export const TabId = defineId("TabId");

export const AuthorizationQuery = defineRecord("AuthorizationQuery", {
  client: ClientId,
  redirectUri: RedirectUri,
  prompt: PromptParam,
  maxAge: optionOf(Duration),
  idTokenHint: optionOf(AccountId),
  codeChallenge: optionOf(CodeChallenge),
  challengeMethod: ChallengeMethodParam,
  nonce: optionOf(Nonce),
  clientState: optionOf(ClientState),
  responseType: ResponseTypeParam,
  scope: ScopeParam,
  requestObject: RequestObjectUse,
  malformed: boolT,
});

export const TabScreen = defineRecord("TabScreen", { request: RequestId, page: InteractionPage });
export const Display = defineSum("Display", {
  Prompted: InteractionPage,
  CompletionAsked: unitT,
  CodeDelivered: unitT,
  ErrorDelivered: unitT,
  ErrorShown: PageReason,
});
export const BrowserResponse = defineRecord("BrowserResponse", {
  setCookie: optionOf(BrowserId),
  requestCookie: optionOf(RequestBindingId),
  removedCookies: setOf(RequestId),
  request: RequestId,
  display: Display,
});
export const TabState = defineSum("TabState", {
  Unopened: unitT,
  Awaiting: BrowserResponse,
  Showing: TabScreen,
  Completing: RequestId,
  Completed: unitT,
  Stuck: PageReason,
});

export const StartSubmission = defineRecord("StartSubmission", {
  cookie: optionOf(BrowserId),
  requestCookies: mapOf(RequestId, optionOf(RequestBindingId)),
  query: AuthorizationQuery,
});
export const LoginSubmission = defineRecord("LoginSubmission", {
  cookie: BrowserId,
  requestCookie: optionOf(RequestBindingId),
  request: RequestId,
  account: AccountId,
});
export const SelectionSubmission = defineRecord("SelectionSubmission", {
  cookie: BrowserId,
  requestCookie: optionOf(RequestBindingId),
  request: RequestId,
  account: AccountId,
});
export const ConsentSubmission = defineRecord("ConsentSubmission", {
  cookie: BrowserId,
  requestCookie: optionOf(RequestBindingId),
  request: RequestId,
  account: AccountId,
});
export const CompletionSubmission = defineRecord("CompletionSubmission", {
  cookie: BrowserId,
  requestCookie: optionOf(RequestBindingId),
  request: RequestId,
});
export const CancellationSubmission = defineRecord("CancellationSubmission", {
  cookie: BrowserId,
  requestCookie: optionOf(RequestBindingId),
  request: RequestId,
});

export const browserTypes = [
  TabId, AuthorizationQuery, TabScreen, Display, BrowserResponse, TabState, StartSubmission, LoginSubmission, SelectionSubmission, ConsentSubmission, CompletionSubmission,
  CancellationSubmission,
] as const;

export const tabIds = choice("tabIds", setOf(TabId), setLit(TabId, TabId.lit("t1"), TabId.lit("t2")));
export const initialCookies = choice(
  "initialCookies",
  setOf(optionOf(BrowserId)),
  setLit(optionOf(BrowserId), none(BrowserId), some(BrowserId.lit("b1"))),
);

export const requestSecretsOfTabs = choice(
  "requestSecretsOfTabs",
  mapOf(RequestId, RequestSecret),
  mapLit(RequestId, RequestSecret, requestSecretRepresentatives.map(([, value], i) => [RequestId.lit(`q${i + 1}`), RequestSecret.lit(value)] as const)),
);

export const startBrowsersOfTabs = choice(
  "startBrowsersOfTabs",
  mapOf(RequestId, BrowserId),
  mapLit(RequestId, BrowserId, [1, 2, 3].map((i) => [RequestId.lit(`q${i}`), BrowserId.lit(`b${i}`)] as const)),
);
export const loginSecretsOfRenewals = choice(
  "loginSecretsOfRenewals",
  mapOf(intT, BrowserSecret),
  mapLit(intT, BrowserSecret, browserRepresentatives.slice(3).map(([, value], i) => [int(i), BrowserSecret.lit(value)] as const)),
);
export const userAccounts = choice("userAccounts", setOf(AccountId), setLit(AccountId, AccountId.lit("a1")));

export const userRequestIds = choice("userRequestIds", setOf(RequestId), setLit(RequestId, RequestId.lit("q1"), RequestId.lit("q2"), RequestId.lit("q3")));

export const browserConsts = [tabIds, userRequestIds, initialCookies, requestSecretsOfTabs, startBrowsersOfTabs, loginSecretsOfRenewals, userAccounts] as const;

export const browser = actor("browser", {
  kind: "browser",
  vars: {
    jar: actorVar("browserJar", optionOf(BrowserId)),
    requestJar: actorVar("browserRequestJar", mapOf(RequestId, RequestBindingId)),
    tabs: actorVar("browserTabs", mapOf(TabId, TabState)),
  },
  innate: [],
});

export const browserInitialization = pick("initialCookie", initialCookies, (cookie) =>
  steps(
    initial(browser.own.jar, cookie),
    initial(browser.own.requestJar, mapLit(RequestId, RequestBindingId, [])),
    initial(browser.own.tabs, tabIds.mapBy("tab", () => TabState.of("Unopened"))),
  ));

type RequestIdX = ReturnType<typeof RequestId.lit>;
type BrowserX = ReturnType<typeof BrowserId.lit>;
type AuthRequestX = ReturnType<typeof AuthRequest.make>;
type ContextX = ReturnType<typeof Context.make>;
type AccountX = ReturnType<typeof AccountId.lit>;
type BrowserSecretX = ReturnType<typeof BrowserSecret.lit>;
type AdvanceResultX = ReturnType<typeof loginAccount.call>;
type CompletionResultX = ReturnType<typeof completeRequest.call>;
type BoolX = ReturnType<typeof bool>;
type IssuedX = Parameters<typeof AuthorizationResponseInput.make>[0]["issued"];
type RefusalX = Parameters<typeof AuthorizationResponseInput.make>[0]["refusal"];
type PresentedX = Parameters<typeof AuthorizationResponseInput.make>[0]["presented"];
type PageX = ReturnType<typeof authorizationResponse.call>;

type DisplayX = ReturnType<typeof Display.of>;

// コードを含む応答をタブに残すと、縮約が秘密の値の保存と判定するため、応答の種類だけを残す
const displayOf = (page: PageX): DisplayX =>
  matchSum(page, {
    Interact: arm("page", (page) => Display.of("Prompted", page)),
    Complete: () => Display.of("CompletionAsked"),
    Redirect: arm("redirect", (redirect) =>
      matchSum(redirect.get("result"), {
        CodeIssued: () => Display.of("CodeDelivered"),
        ErrorReturned: () => Display.of("ErrorDelivered"),
      })),
    ShowError: arm("errorPage", (errorPage) => Display.of("ErrorShown", errorPage.get("reason"))),
  });

const displayTo = (req: AuthRequestX, presented: PresentedX, ctx: ContextX, issued: IssuedX, refusal: RefusalX): DisplayX =>
  displayOf(authorizationResponse.call(AuthorizationResponseInput.make({ request: some(req), presented, context: ctx, now: clock, issued, refusal })));

const notFailed = (req: AuthRequestX): BoolX =>
  matchSum(req.get("state"), { Pending: () => bool(true), Issued: () => bool(true), Failed: () => bool(false) });

const unseen = (id: BrowserX) =>
  sessions.has(id).not()
    .and(submissions.keys().forall("earlier", (earlier) => submissions.at(earlier).get("browser").neq(id)))
    .and(renewedCookies.forall("renewal", (renewal) => renewal.get("previous").neq(id).and(renewal.get("renewed").neq(id))));

export const startAuthorization = operation(
  "startAuthorization",
  StartSubmission,
  BrowserResponse,
  (request) =>
    generated("rid", requestIds.exclude(requests.keys()), (rid) =>
    bind("browserId", matchOption(request.get("cookie"), { Some: arm("held", (held) => held), None: () => startBrowsersOfTabs.at(rid) }), (browserId) =>
    generated("authorizationCode", codeValues, (authorizationCode) =>
    bind("requestSecret", requestSecretsOfTabs.at(rid), (requestSecret) =>
    bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
    bind("ctx", contextOf(browserId), (ctx) =>
    bind(
      "submitted",
      StartParams.make({
        browser: browserId,
        client: request.get("query").get("client"),
        redirectUri: request.get("query").get("redirectUri"),
        prompt: request.get("query").get("prompt"),
        maxAge: request.get("query").get("maxAge"),
        idTokenHint: request.get("query").get("idTokenHint"),
        codeChallenge: request.get("query").get("codeChallenge"),
        challengeMethod: request.get("query").get("challengeMethod"),
        nonce: request.get("query").get("nonce"),
        clientState: request.get("query").get("clientState"),
        responseType: request.get("query").get("responseType"),
        scope: request.get("query").get("scope"),
        requestObject: request.get("query").get("requestObject"),
        malformed: request.get("query").get("malformed"),
        document: none(DocumentResponse),
      }),
      (submitted) =>
    bind("started", startRequest.call(submitted, ctx, clock, codeId, requestBindingOf.call(requestSecret), settings), (started) =>
    bind(
      "answered",
      startResponse.call(
        requests.put(rid, started.get("request")),
        rid,
        requestSecret,
        request.get("requestCookies"),
        ctx,
        clock,
        matchOption(started.get("code"), { Some: () => some(authorizationCode), None: () => none(AuthorizationCode) }),
        none(Refusal),
      ),
      (answered) =>
      reply(
        BrowserResponse.make({
          setCookie: matchOption(request.get("cookie"), { Some: () => none(BrowserId), None: () => some(browserId) }),
          requestCookie: matchOption(answered.get("requestCookie"), {
            Some: arm("issuedRequestCookie", (issuedRequestCookie) => some(requestBindingOf.call(issuedRequestCookie.get("secret")))),
            None: () => none(RequestBindingId),
          }),
          removedCookies: answered.get("removedCookies"),
          request: rid,
          display: displayOf(answered.get("page")),
        }),
        // 操作の pick の集合は要求に依存できないため、選んだ後に絞る
        guard(matchOption(request.get("cookie"), { Some: () => bool(true), None: () => unseen(browserId) })),
        guard(notFailed(started.get("request"))),
        ...recordStarted(rid, submitted, started, codeId),
      )))))))))),
  { modelOnly: "Cookie の発行と画面の表示は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

const screenSubmission = (
  rid: RequestIdX,
  actorId: BrowserX,
  presented: PresentedX,
  run: (req: AuthRequestX, ctx: ContextX) => AdvanceResultX,
) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actorId), (ctx) =>
  bind("outcome", run(req, ctx), (outcome) =>
    reply(
      BrowserResponse.make({
        setCookie: none(BrowserId),
        requestCookie: none(RequestBindingId),
        removedCookies: setLit(RequestId),
        request: rid,
        display: matchResult(outcome, {
          Ok: arm("advance", (advance) => displayTo(advance.get("request"), presented, advance.get("context"), none(AuthorizationCode), none(Refusal))),
          Err: arm("refusal", (refusal) => displayTo(req, presented, contextOf(actorId), none(AuthorizationCode), some(refusal))),
        }),
      }),
      stepMatchResult(outcome, {
        Ok: arm("advance", (advance) => [
          guard(notFailed(advance.get("request"))),
          ...applyAdvance(rid, req, advance, actorId, presented),
        ]),
        Err: () => [],
      }),
    ))));

const completionSubmission = (
  rid: RequestIdX,
  actorId: BrowserX,
  presented: PresentedX,
  run: (req: AuthRequestX, ctx: ContextX, codeId: ReturnType<typeof CodeId.lit>) => CompletionResultX,
) =>
  generated("authorizationCode", codeValues, (authorizationCode) =>
  bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actorId), (ctx) =>
  bind("completion", run(req, ctx, codeId), (completion) =>
    reply(
      BrowserResponse.make({
        setCookie: none(BrowserId),
        requestCookie: none(RequestBindingId),
        removedCookies: setLit(RequestId),
        request: rid,
        display: matchResult(completion, {
          Ok: arm("completed", (completed) =>
            displayTo(
              completed.get("request"),
              presented,
              ctx,
              matchOption(completed.get("code"), { Some: () => some(authorizationCode), None: () => none(AuthorizationCode) }),
              none(Refusal),
            )),
          Err: arm("refusal", (refusal) => displayTo(req, presented, contextOf(actorId), none(AuthorizationCode), some(refusal))),
        }),
      }),
      stepMatchResult(completion, {
        Ok: arm("completed", (completed) => [
          stepMatchOption(completed.get("code"), {
            Some: arm("code", (code) =>
              issueCode(rid, actorId, presented, code, codeId, authenticatedOf.call(req.get("state")), [
                assign(requests, requests.put(rid, completed.get("request"))),
              ])),
            None: refuse,
          }),
        ]),
        Err: () => [],
      }),
    ))))));

const signInSubmission = (
  rid: RequestIdX,
  actorId: BrowserX,
  presented: PresentedX,
  account: AccountX,
  secret: BrowserSecretX,
  run: (req: AuthRequestX, ctx: ContextX) => AdvanceResultX,
) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actorId), (ctx) =>
  bind("renewed", browserIdOf.call(secret), (renewed) =>
  bind("outcome", run(req, ctx), (outcome) =>
  bind("signedIn", matchResult(outcome, {
    Ok: arm("advance", (advance) =>
      signInResponse.call(
        some(advance.get("request")), presented, advance.get("context"), advance.get("context").get("session"), account, secret, clock, none(Refusal),
      )),
    Err: arm("refusal", (refusal) =>
      signInResponse.call(some(req), presented, ctx, contextOf(renewed).get("session"), account, secret, clock, some(refusal))),
  }), (signedIn) =>
    reply(
      BrowserResponse.make({
        setCookie: matchOption(signedIn.get("loginCookie"), {
          Some: arm("issuedLoginCookie", (issuedLoginCookie) => some(browserIdOf.call(issuedLoginCookie))),
          None: () => none(BrowserId),
        }),
        requestCookie: none(RequestBindingId),
        removedCookies: setLit(RequestId),
        request: rid,
        display: displayOf(signedIn.get("page")),
      }),
      stepMatchResult(outcome, {
        Ok: arm("advance", (advance) => [
          guard(notFailed(advance.get("request"))),
          ...applySignIn(rid, req, advance, actorId, renewed, presented),
        ]),
        Err: () => [],
      }),
    ))))));

export const submitLogin = operation(
  "submitLogin",
  LoginSubmission,
  BrowserResponse,
  (request) =>
    pick("renewal", loginSecretsOfRenewals.keys().filter("index", (index) => index.eq(renewedCookies.size())), (renewal) =>
    bind("browserSecret", loginSecretsOfRenewals.at(renewal), (browserSecret) =>
      signInSubmission(
        request.get("request"), request.get("cookie"), request.get("requestCookie"), request.get("account"), browserSecret,
        (req, ctx) => loginAccount.call(req, request.get("requestCookie"), request.get("account"), ctx, clock),
      ))),
  { modelOnly: "ログイン画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

export const submitSelection = operation(
  "submitSelection",
  SelectionSubmission,
  BrowserResponse,
  (request) =>
    screenSubmission(request.get("request"), request.get("cookie"), request.get("requestCookie"), (req, ctx) =>
      selectAccount.call(req, request.get("requestCookie"), request.get("account"), ctx, clock)),
  { modelOnly: "アカウントの選択画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

export const submitConsent = operation(
  "submitConsent",
  ConsentSubmission,
  BrowserResponse,
  (request) =>
    screenSubmission(request.get("request"), request.get("cookie"), request.get("requestCookie"), (req, ctx) =>
      giveConsent.call(req, request.get("requestCookie"), request.get("account"), ctx, clock)),
  { modelOnly: "同意画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

export const submitCompletion = operation(
  "submitCompletion",
  CompletionSubmission,
  BrowserResponse,
  (request) =>
    completionSubmission(request.get("request"), request.get("cookie"), request.get("requestCookie"), (req, ctx, codeId) =>
      completeRequest.call(req, request.get("requestCookie"), ctx, clock, codeId)),
  { modelOnly: "発行の完了の呼び出しは組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

export const submitCancellation = operation(
  "submitCancellation",
  CancellationSubmission,
  BrowserResponse,
  (request) =>
    bind("req", requests.at(request.get("request")), (req) =>
    bind("cancelled", cancelRequest.call(req, request.get("requestCookie"), clock), (cancelled) =>
      reply(
        BrowserResponse.make({
          setCookie: none(BrowserId),
          requestCookie: none(RequestBindingId),
          removedCookies: setLit(RequestId),
          request: request.get("request"),
          display: matchResult(cancelled, {
            Ok: arm("failed", (failed) =>
              displayTo(failed, request.get("requestCookie"), contextOf(request.get("cookie")), none(AuthorizationCode), none(Refusal))),
            Err: arm("refusal", (refusal) =>
              displayTo(req, request.get("requestCookie"), contextOf(request.get("cookie")), none(AuthorizationCode), some(refusal))),
          }),
        }),
        stepMatchResult(cancelled, {
          Ok: arm("failedRequest", (failedRequest) => [
            assign(requests, requests.put(request.get("request"), failedRequest)),
            assign(cancellations, cancellations.union(setLit(Cancellation, Cancellation.make({
              request: request.get("request"), browser: request.get("cookie"), presented: request.get("requestCookie"),
            })))),
          ]),
          Err: () => [],
        }),
      ))),
  { modelOnly: "操作の取り消しの呼び出しは組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

type TabStateX = ReturnType<typeof TabState.of>;
type ScreensX = ReturnType<typeof TabScreen.make> extends X<infer D> ? X<SetD<D>> : never;
type ScreenX = ReturnType<typeof Screen.of>;
type ResponseX = ReturnType<typeof BrowserResponse.make>;
type RequestIdsX = ReturnType<typeof RequestId.lit> extends X<infer D> ? X<SetD<D>> : never;
type TabX = ReturnType<typeof TabId.lit>;
type AccountIdsX = ReturnType<typeof AccountId.lit> extends X<infer D> ? X<SetD<D>> : never;

const screensAsking = (state: TabStateX, asked: (screen: ScreenX) => BoolX): ScreensX => {
  const shownScreens: ScreensX = matchSum(state, {
    Showing: arm("shown", (shown) => setLit(TabScreen, shown)),
    Unopened: () => setLit(TabScreen),
    Awaiting: () => setLit(TabScreen),
    Completing: () => setLit(TabScreen),
    Completed: () => setLit(TabScreen),
    Stuck: () => setLit(TabScreen),
  });
  return shownScreens.filter("candidate", (candidate) => asked(candidate.get("page").get("screen")));
};

const asksLogin = (screen: ScreenX): BoolX =>
  matchSum(screen, { Create: () => bool(false), SelectAccount: () => bool(false), Login: () => bool(true), Consent: () => bool(false) });
const asksSelection = (screen: ScreenX): BoolX =>
  matchSum(screen, { Create: () => bool(false), SelectAccount: () => bool(true), Login: () => bool(false), Consent: () => bool(false) });
const asksConsent = (screen: ScreenX): BoolX =>
  matchSum(screen, { Create: () => bool(false), SelectAccount: () => bool(false), Login: () => bool(false), Consent: () => bool(true) });

const displayedAccounts = (screen: ScreenX): AccountIdsX =>
  matchSum(screen, {
    Create: () => setLit(AccountId),
    SelectAccount: () => setLit(AccountId),
    Login: () => setLit(AccountId),
    Consent: arm("consent", (consent) =>
      matchOption(consent.get("account"), { Some: arm("shownAccount", (shownAccount) => setLit(AccountId, shownAccount)), None: () => setLit(AccountId) })),
  });

const selectableIn = (screen: ScreenX): AccountIdsX =>
  matchSum(screen, {
    Create: () => setLit(AccountId),
    SelectAccount: arm("listedAccounts", (listedAccounts) => listedAccounts),
    Login: () => setLit(AccountId),
    Consent: () => setLit(AccountId),
  });

const completingRequests = (state: TabStateX): RequestIdsX =>
  matchSum(state, {
    Completing: arm("completing", (completing) => setLit(RequestId, completing)),
    Unopened: () => setLit(RequestId),
    Awaiting: () => setLit(RequestId),
    Showing: () => setLit(RequestId),
    Completed: () => setLit(RequestId),
    Stuck: () => setLit(RequestId),
  });

const cookiesIn = (jar: typeof browser.own.jar) =>
  matchOption(jar, { Some: arm("held", (held) => setLit(BrowserId, held)), None: () => setLit(BrowserId) });

const requestCookieIn = (jar: typeof browser.own.requestJar, rid: RequestIdX) =>
  ifElse(jar.has(rid), some(jar.at(rid)), none(RequestBindingId));

const requestCookiesSent = (jar: typeof browser.own.requestJar) => jar.keys().mapBy("sent", (sent) => some(jar.at(sent)));

const requestCookiesAfter = (jar: typeof browser.own.requestJar, response: ResponseX) =>
  jar.keys().exclude(response.get("removedCookies")).mapBy("remaining", (remaining) => jar.at(remaining));

const awaiting = (tab: TabX) => (response: ResponseX) => [
  assignOwn(browser.own.tabs, browser.own.tabs.put(tab, TabState.of("Awaiting", response))),
];

export const openTab = actorAction(browser, "openTab", "利用者がタブを開き、認可リクエストを OP に送る", (own) =>
  pick("tab", tabIds, (tab) =>
  pickAuthorizationQuery((query) =>
    send(
      startAuthorization,
      StartSubmission.make({ cookie: own.jar, requestCookies: requestCookiesSent(own.requestJar), query: AuthorizationQuery.make(query) }),
      "response",
      (response) => [guard(userRequestIds.contains(response.get("request"))), ...awaiting(tab)(response)],
      guard(own.tabs.at(tab).eq(TabState.of("Unopened"))),
    ))));

export const receiveResponse = actorAction(browser, "receiveResponse", "タブが応答を受け取り、Cookie を保存して画面を表示する", (own) =>
  pick("tab", tabIds, (tab) =>
    steps(
      stepMatchSum(own.tabs.at(tab), {
        Awaiting: arm("received", (received) => [
          assignOwn(own.jar, matchOption(received.get("setCookie"), { Some: arm("issued", (issued) => some(issued)), None: () => own.jar })),
          assignOwn(
            own.requestJar,
            matchOption(received.get("requestCookie"), {
              Some: arm("issuedForRequest", (issuedForRequest) => requestCookiesAfter(own.requestJar, received).put(received.get("request"), issuedForRequest)),
              None: () => requestCookiesAfter(own.requestJar, received),
            }),
          ),
          assignOwn(
            own.tabs,
            own.tabs.put(tab, matchSum(received.get("display"), {
              Prompted: arm("page", (page) => TabState.of("Showing", TabScreen.make({ request: received.get("request"), page }))),
              CompletionAsked: () => TabState.of("Completing", received.get("request")),
              CodeDelivered: () => TabState.of("Completed"),
              ErrorDelivered: () => TabState.of("Completed"),
              ErrorShown: arm("reason", (reason) => TabState.of("Stuck", reason)),
            })),
          ),
        ]),
        Unopened: refuse,
        Showing: refuse,
        Completing: refuse,
        Completed: refuse,
        Stuck: refuse,
      }),
    )));

export const loginTab = actorAction(browser, "loginTab", "利用者が、タブに表示されたログイン画面を送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("screen", screensAsking(own.tabs.at(tab), asksLogin), (screen) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
  pick("account", userAccounts, (account) =>
    send(
      submitLogin,
      LoginSubmission.make({ cookie, requestCookie: requestCookieIn(own.requestJar, screen.get("request")), request: screen.get("request"), account }),
      "response",
      awaiting(tab),
    ))))));

export const selectTab = actorAction(browser, "selectTab", "利用者が、タブに表示されたアカウントの選択画面で、表示されたアカウントを1つ選んで送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("screen", screensAsking(own.tabs.at(tab), asksSelection), (screen) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
  pick("selectedAccount", selectableIn(screen.get("page").get("screen")), (selectedAccount) =>
    send(
      submitSelection,
      SelectionSubmission.make({ cookie, requestCookie: requestCookieIn(own.requestJar, screen.get("request")), request: screen.get("request"), account: selectedAccount }),
      "response",
      awaiting(tab),
    ))))));

export const consentTab = actorAction(browser, "consentTab", "利用者が、タブに表示された同意画面を送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("screen", screensAsking(own.tabs.at(tab), asksConsent), (screen) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
  pick("displayedAccount", displayedAccounts(screen.get("page").get("screen")), (displayedAccount) =>
    send(
      submitConsent,
      ConsentSubmission.make({ cookie, requestCookie: requestCookieIn(own.requestJar, screen.get("request")), request: screen.get("request"), account: displayedAccount }),
      "response",
      awaiting(tab),
    ))))));

export const completeTab = actorAction(browser, "completeTab", "タブが、求められた発行の完了を送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("completingRequest", completingRequests(own.tabs.at(tab)), (completingRequest) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
    send(
      submitCompletion,
      CompletionSubmission.make({ cookie, requestCookie: requestCookieIn(own.requestJar, completingRequest), request: completingRequest }),
      "response",
      awaiting(tab),
    )))));

export const browserOperations = [startAuthorization, submitLogin, submitSelection, submitConsent, submitCompletion, submitCancellation] as const;
export const browserActions = [openTab, receiveResponse, loginTab, selectTab, consentTab, completeTab] as const;

export const noStuckTab = invariant(
  "noStuckTab",
  {
    id: "session/invariant/no-stuck-tab",
    title: "利用者が複数のタブで認可を進めても、どのタブも、操作を拒否されて次の行動が無い状態にならない",
    basis: [byDecision(multipleTabs)],
  },
  tabIds.forall("tab", (tab) =>
    matchSum(browser.own.tabs.at(tab), {
      Unopened: () => bool(true),
      Awaiting: () => bool(true),
      Showing: () => bool(true),
      Completing: () => bool(true),
      Completed: () => bool(true),
      Stuck: () => bool(false),
    })),
);

const completed = (tab: TabX) => browser.own.tabs.at(tab).eq(TabState.of("Completed"));

export const reachTabCompleted = reach("reachTabCompleted", "1つのタブの認可が完了する", tabIds.exists("tab", completed));
export const reachTwoTabsCompleted = reach(
  "reachTwoTabsCompleted",
  "2つのタブの認可がどちらも完了する",
  tabIds.exists("first", (first) => completed(first).and(tabIds.exists("second", (second) => second.neq(first).and(completed(second))))),
);

export const reachRefusedScreen = reach(
  "reachRefusedScreen",
  "操作を拒否されたタブに、次の画面を表示する",
  tabIds.exists("tab", (tab) =>
    matchSum(browser.own.tabs.at(tab), {
      Unopened: () => bool(false),
      Awaiting: () => bool(false),
      Showing: arm("shown", (shown) => shown.get("page").get("refusal").neq(none(Refusal))),
      Completing: () => bool(false),
      Completed: () => bool(false),
      Stuck: () => bool(false),
    })),
);

export const browserInvariants = [noStuckTab] as const;
export const browserReaches = [reachTabCompleted, reachTwoTabsCompleted, reachRefusedScreen] as const;
