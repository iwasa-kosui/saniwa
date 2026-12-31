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
  int,
  invariant,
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
import { codeIdOf } from "./confidential-values.ts";
import { multipleTabs } from "./decisions.ts";
import { authorizationResponse } from "./response.ts";
import { authenticatedOf, completeRequest, giveConsent, loginAccount, startRequest } from "./rules.ts";
import {
  AccountId,
  AuthorizationCode,
  AuthorizationResponseInput,
  AuthRequest,
  BrowserId,
  ChallengeMethodParam,
  ClientId,
  ClientState,
  CodeChallenge,
  CodeId,
  Context,
  Duration,
  InteractionPage,
  Nonce,
  PageReason,
  PromptParam,
  RedirectUri,
  Refusal,
  RequestId,
  RequestObjectUse,
  ResponseTypeParam,
  ScopeParam,
  Screen,
  StartParams,
} from "./types.ts";
import {
  accountIds,
  applyAdvance,
  browserIds,
  clock,
  codeValues,
  contextOf,
  issueCode,
  pickAuthorizationQuery,
  recordStarted,
  refuse,
  requestIds,
  requests,
  sessions,
  settings,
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
export const BrowserResponse = defineRecord("BrowserResponse", { setCookie: optionOf(BrowserId), request: RequestId, display: Display });
export const TabState = defineSum("TabState", {
  Unopened: unitT,
  Awaiting: BrowserResponse,
  Showing: TabScreen,
  Completing: RequestId,
  Completed: unitT,
  Stuck: PageReason,
});

export const StartSubmission = defineRecord("StartSubmission", { cookie: optionOf(BrowserId), query: AuthorizationQuery });
export const LoginSubmission = defineRecord("LoginSubmission", { cookie: BrowserId, request: RequestId, account: AccountId });
export const ConsentSubmission = defineRecord("ConsentSubmission", { cookie: BrowserId, request: RequestId, account: AccountId });
export const CompletionSubmission = defineRecord("CompletionSubmission", { cookie: BrowserId, request: RequestId });

export const browserTypes = [
  TabId, AuthorizationQuery, TabScreen, Display, BrowserResponse, TabState, StartSubmission, LoginSubmission, ConsentSubmission, CompletionSubmission,
] as const;

export const tabIds = choice("tabIds", setOf(TabId), setLit(TabId, TabId.lit("t1"), TabId.lit("t2")));
export const initialCookies = choice(
  "initialCookies",
  setOf(optionOf(BrowserId)),
  setLit(optionOf(BrowserId), none(BrowserId), some(BrowserId.lit("b1"))),
);

export const browserConsts = [tabIds, initialCookies] as const;

export const browser = actor("browser", {
  kind: "browser",
  vars: { jar: actorVar("browserJar", optionOf(BrowserId)), tabs: actorVar("browserTabs", mapOf(TabId, TabState)) },
  innate: [],
});

export const browserInitialization = pick("initialCookie", initialCookies, (cookie) =>
  steps(
    initial(browser.own.jar, cookie),
    initial(browser.own.tabs, tabIds.mapBy("tab", () => TabState.of("Unopened"))),
  ));

type RequestIdX = ReturnType<typeof RequestId.lit>;
type BrowserX = ReturnType<typeof BrowserId.lit>;
type AuthRequestX = ReturnType<typeof AuthRequest.make>;
type ContextX = ReturnType<typeof Context.make>;
type AdvanceResultX = ReturnType<typeof loginAccount.call>;
type CompletionResultX = ReturnType<typeof completeRequest.call>;
type BoolX = ReturnType<typeof bool>;
type IssuedX = Parameters<typeof AuthorizationResponseInput.make>[0]["issued"];
type RefusalX = Parameters<typeof AuthorizationResponseInput.make>[0]["refusal"];

type DisplayX = ReturnType<typeof Display.of>;

// コードを含む応答をタブに残すと、縮約が秘密の値の保存と判定するため、応答の種類だけを残す
const displayTo = (req: AuthRequestX, actorId: BrowserX, ctx: ContextX, issued: IssuedX, refusal: RefusalX): DisplayX =>
  matchSum(authorizationResponse.call(AuthorizationResponseInput.make({ request: some(req), actor: actorId, context: ctx, now: clock, issued, refusal })), {
    Interact: arm("page", (page) => Display.of("Prompted", page)),
    Complete: () => Display.of("CompletionAsked"),
    Redirect: arm("redirect", (redirect) =>
      matchSum(redirect.get("result"), {
        CodeIssued: () => Display.of("CodeDelivered"),
        ErrorReturned: () => Display.of("ErrorDelivered"),
      })),
    ShowError: arm("errorPage", (errorPage) => Display.of("ErrorShown", errorPage.get("reason"))),
  });

const notFailed = (req: AuthRequestX): BoolX =>
  matchSum(req.get("state"), { Pending: () => bool(true), Issued: () => bool(true), Failed: () => bool(false) });

const unseen = (id: BrowserX) =>
  sessions.at(id).keys().size().eq(int(0))
    .and(requests.keys().forall("earlier", (earlier) => requests.at(earlier).get("browser").neq(id)));

export const startAuthorization = operation(
  "startAuthorization",
  StartSubmission,
  BrowserResponse,
  (request) =>
    generated("rid", requestIds.exclude(requests.keys()), (rid) =>
    generated("browserId", browserIds, (browserId) =>
    generated("authorizationCode", codeValues, (authorizationCode) =>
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
      }),
      (submitted) =>
    bind("started", startRequest.call(submitted, ctx, clock, codeId, settings), (started) =>
      reply(
        BrowserResponse.make({
          setCookie: matchOption(request.get("cookie"), { Some: () => none(BrowserId), None: () => some(browserId) }),
          request: rid,
          display: displayTo(
            started.get("request"),
            browserId,
            ctx,
            matchOption(started.get("code"), { Some: () => some(authorizationCode), None: () => none(AuthorizationCode) }),
            none(Refusal),
          ),
        }),
        // 操作の pick の集合は要求に依存できないため、選んだ後に絞る
        guard(matchOption(request.get("cookie"), { Some: arm("held", (held) => browserId.eq(held)), None: () => unseen(browserId) })),
        guard(notFailed(started.get("request"))),
        ...recordStarted(rid, submitted, started, codeId, ctx),
      )))))))),
  { modelOnly: "Cookie の発行と画面の表示は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

const screenSubmission = (rid: RequestIdX, actorId: BrowserX, run: (req: AuthRequestX, ctx: ContextX) => AdvanceResultX) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req.get("browser")), (ctx) =>
  bind("outcome", run(req, ctx), (outcome) =>
    reply(
      BrowserResponse.make({
        setCookie: none(BrowserId),
        request: rid,
        display: matchResult(outcome, {
          Ok: arm("advance", (advance) => displayTo(advance.get("request"), actorId, advance.get("context"), none(AuthorizationCode), none(Refusal))),
          Err: arm("refusal", (refusal) => displayTo(req, actorId, contextOf(actorId), none(AuthorizationCode), some(refusal))),
        }),
      }),
      stepMatchResult(outcome, {
        Ok: arm("advance", (advance) => [
          guard(notFailed(advance.get("request"))),
          ...applyAdvance(rid, req, advance, actorId),
        ]),
        Err: () => [],
      }),
    ))));

const completionSubmission = (rid: RequestIdX, actorId: BrowserX, run: (req: AuthRequestX, ctx: ContextX, codeId: ReturnType<typeof CodeId.lit>) => CompletionResultX) =>
  generated("authorizationCode", codeValues, (authorizationCode) =>
  bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req.get("browser")), (ctx) =>
  bind("completion", run(req, ctx, codeId), (completion) =>
    reply(
      BrowserResponse.make({
        setCookie: none(BrowserId),
        request: rid,
        display: matchResult(completion, {
          Ok: arm("completed", (completed) =>
            displayTo(
              completed.get("request"),
              actorId,
              ctx,
              matchOption(completed.get("code"), { Some: () => some(authorizationCode), None: () => none(AuthorizationCode) }),
              none(Refusal),
            )),
          Err: arm("refusal", (refusal) => displayTo(req, actorId, contextOf(actorId), none(AuthorizationCode), some(refusal))),
        }),
      }),
      stepMatchResult(completion, {
        Ok: arm("completed", (completed) => [
          stepMatchOption(completed.get("code"), {
            Some: arm("code", (code) =>
              issueCode(rid, actorId, code, codeId, ctx.get("session"), authenticatedOf.call(req.get("state")), [
                assign(requests, requests.put(rid, completed.get("request"))),
              ])),
            None: refuse,
          }),
        ]),
        Err: () => [],
      }),
    ))))));

export const submitLogin = operation(
  "submitLogin",
  LoginSubmission,
  BrowserResponse,
  (request) =>
    screenSubmission(request.get("request"), request.get("cookie"), (req, ctx) =>
      loginAccount.call(req, request.get("cookie"), request.get("account"), ctx, clock)),
  { modelOnly: "ログイン画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

export const submitConsent = operation(
  "submitConsent",
  ConsentSubmission,
  BrowserResponse,
  (request) =>
    screenSubmission(request.get("request"), request.get("cookie"), (req, ctx) =>
      giveConsent.call(req, request.get("cookie"), request.get("account"), ctx, clock)),
  { modelOnly: "同意画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

export const submitCompletion = operation(
  "submitCompletion",
  CompletionSubmission,
  BrowserResponse,
  (request) =>
    completionSubmission(request.get("request"), request.get("cookie"), (req, ctx, codeId) =>
      completeRequest.call(req, request.get("cookie"), ctx, clock, codeId)),
  { modelOnly: "発行の完了の呼び出しは組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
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

const awaiting = (tab: TabX) => (response: ResponseX) => [
  assignOwn(browser.own.tabs, browser.own.tabs.put(tab, TabState.of("Awaiting", response))),
];

export const openTab = actorAction(browser, "openTab", "利用者がタブを開き、認可リクエストを OP に送る", (own) =>
  pick("tab", tabIds, (tab) =>
  pickAuthorizationQuery((query) =>
    send(
      startAuthorization,
      StartSubmission.make({ cookie: own.jar, query: AuthorizationQuery.make(query) }),
      "response",
      awaiting(tab),
      guard(own.tabs.at(tab).eq(TabState.of("Unopened"))),
    ))));

export const receiveResponse = actorAction(browser, "receiveResponse", "タブが応答を受け取り、Cookie を保存して画面を表示する", (own) =>
  pick("tab", tabIds, (tab) =>
    steps(
      stepMatchSum(own.tabs.at(tab), {
        Awaiting: arm("received", (received) => [
          assignOwn(own.jar, matchOption(received.get("setCookie"), { Some: arm("issued", (issued) => some(issued)), None: () => own.jar })),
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
  pick("account", accountIds, (account) =>
    send(submitLogin, LoginSubmission.make({ cookie, request: screen.get("request"), account }), "response", awaiting(tab)))))));

export const consentTab = actorAction(browser, "consentTab", "利用者が、タブに表示された同意画面を送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("screen", screensAsking(own.tabs.at(tab), asksConsent), (screen) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
  pick("displayedAccount", displayedAccounts(screen.get("page").get("screen")), (displayedAccount) =>
    send(submitConsent, ConsentSubmission.make({ cookie, request: screen.get("request"), account: displayedAccount }), "response", awaiting(tab)))))));

export const completeTab = actorAction(browser, "completeTab", "タブが、求められた発行の完了を送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("completingRequest", completingRequests(own.tabs.at(tab)), (completingRequest) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
    send(submitCompletion, CompletionSubmission.make({ cookie, request: completingRequest }), "response", awaiting(tab))))));

export const browserOperations = [startAuthorization, submitLogin, submitConsent, submitCompletion] as const;
export const browserActions = [openTab, receiveResponse, loginTab, consentTab, completeTab] as const;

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
