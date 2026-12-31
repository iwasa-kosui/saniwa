import {
  actor,
  actorAction,
  actorVar,
  arm,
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
import { authenticatedOf, completeRequest, giveConsent, loginAccount, nextOperation, startRequest } from "./rules.ts";
import {
  AccountId,
  AuthRequest,
  BrowserId,
  ChallengeMethodParam,
  ClientId,
  ClientState,
  CodeChallenge,
  Context,
  Duration,
  Nonce,
  Operation,
  PromptParam,
  RedirectUri,
  Refusal,
  RequestId,
  RequestObjectUse,
  ResponseTypeParam,
  ScopeParam,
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

export const TabScreen = defineRecord("TabScreen", { request: RequestId, operation: Operation });
export const Display = defineSum("Display", { Prompted: TabScreen, Finished: unitT, Refused: Refusal });
export const BrowserResponse = defineRecord("BrowserResponse", { setCookie: optionOf(BrowserId), display: Display });
export const TabState = defineSum("TabState", { Unopened: unitT, Awaiting: BrowserResponse, Showing: TabScreen, Completed: unitT, Stuck: Refusal });

export const StartSubmission = defineRecord("StartSubmission", { cookie: optionOf(BrowserId), query: AuthorizationQuery });
export const LoginSubmission = defineRecord("LoginSubmission", { cookie: BrowserId, request: RequestId, account: AccountId });
export const ConsentSubmission = defineRecord("ConsentSubmission", { cookie: BrowserId, request: RequestId });

export const browserTypes = [
  TabId, AuthorizationQuery, TabScreen, Display, BrowserResponse, TabState, StartSubmission, LoginSubmission, ConsentSubmission,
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
type BoolX = ReturnType<typeof bool>;
type DisplayX = ReturnType<typeof Display.of>;

const screenAfter = (rid: RequestIdX, req: AuthRequestX, ctx: ContextX): DisplayX =>
  matchSum(req.get("state"), {
    Pending: arm("pending", (pending) =>
      matchSum(nextOperation.call(req, pending, ctx, clock), {
        NeedsOperation: arm("needed", (needed) => Display.of("Prompted", TabScreen.make({ request: rid, operation: needed }))),
        Ready: () => Display.of("Finished"),
      })),
    Issued: () => Display.of("Finished"),
    Failed: () => Display.of("Finished"),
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
          display: screenAfter(rid, started.get("request"), ctx),
        }),
        // 操作の pick の集合は要求に依存できないため、選んだ後に絞る
        guard(matchOption(request.get("cookie"), { Some: arm("held", (held) => browserId.eq(held)), None: () => unseen(browserId) })),
        guard(notFailed(started.get("request"))),
        ...recordStarted(rid, submitted, started, codeId, ctx),
      )))))))),
  { modelOnly: "Cookie の発行と画面の表示は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

const screenSubmission = (rid: RequestIdX, actorId: BrowserX, run: (req: AuthRequestX, ctx: ContextX) => AdvanceResultX) =>
  generated("authorizationCode", codeValues, (authorizationCode) =>
  bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(req.get("browser")), (ctx) =>
  bind("outcome", run(req, ctx), (outcome) =>
    reply(
      BrowserResponse.make({
        setCookie: none(BrowserId),
        display: matchResult(outcome, {
          Ok: arm("advance", (advance) => screenAfter(rid, advance.get("request"), advance.get("context"))),
          Err: arm("refusal", (refusal) => Display.of("Refused", refusal)),
        }),
      }),
      stepMatchResult(outcome, {
        Ok: arm("advance", (advance) => [
          guard(notFailed(advance.get("request"))),
          stepMatchResult(completeRequest.call(advance.get("request"), actorId, advance.get("context"), clock, codeId), {
            Ok: arm("completed", (completed) => [
              stepMatchOption(completed.get("code"), {
                Some: arm("code", (code) =>
                  issueCode(
                    rid,
                    actorId,
                    code,
                    codeId,
                    advance.get("context").get("session"),
                    authenticatedOf.call(advance.get("request").get("state")),
                    applyAdvance(rid, req, advance, actorId, completed.get("request")),
                  )),
                None: refuse,
              }),
            ]),
            Err: () => applyAdvance(rid, req, advance, actorId),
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
      giveConsent.call(req, request.get("cookie"), ctx, clock)),
  { modelOnly: "同意画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う" },
);

type TabStateX = ReturnType<typeof TabState.of>;
type ScreensX = ReturnType<typeof TabScreen.make> extends X<infer D> ? X<SetD<D>> : never;
type OperationX = ReturnType<typeof Operation.of>;
type ResponseX = ReturnType<typeof BrowserResponse.make>;
type TabX = ReturnType<typeof TabId.lit>;

const screensAsking = (state: TabStateX, asked: OperationX): ScreensX => {
  const shownScreens: ScreensX = matchSum(state, {
    Showing: arm("shown", (shown) => setLit(TabScreen, shown)),
    Unopened: () => setLit(TabScreen),
    Awaiting: () => setLit(TabScreen),
    Completed: () => setLit(TabScreen),
    Stuck: () => setLit(TabScreen),
  });
  return shownScreens.filter("candidate", (candidate) => candidate.get("operation").eq(asked));
};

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
              Prompted: arm("screen", (screen) => TabState.of("Showing", screen)),
              Finished: () => TabState.of("Completed"),
              Refused: arm("refusal", (refusal) => TabState.of("Stuck", refusal)),
            })),
          ),
        ]),
        Unopened: refuse,
        Showing: refuse,
        Completed: refuse,
        Stuck: refuse,
      }),
    )));

export const loginTab = actorAction(browser, "loginTab", "利用者が、タブに表示されたログイン画面を送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("screen", screensAsking(own.tabs.at(tab), Operation.of("Login")), (screen) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
  pick("account", accountIds, (account) =>
    send(submitLogin, LoginSubmission.make({ cookie, request: screen.get("request"), account }), "response", awaiting(tab)))))));

export const consentTab = actorAction(browser, "consentTab", "利用者が、タブに表示された同意画面を送信する", (own) =>
  pick("tab", tabIds, (tab) =>
  pick("screen", screensAsking(own.tabs.at(tab), Operation.of("Consent")), (screen) =>
  pick("cookie", cookiesIn(own.jar), (cookie) =>
    send(submitConsent, ConsentSubmission.make({ cookie, request: screen.get("request") }), "response", awaiting(tab))))));

export const browserOperations = [startAuthorization, submitLogin, submitConsent] as const;
export const browserActions = [openTab, receiveResponse, loginTab, consentTab] as const;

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

export const browserInvariants = [noStuckTab] as const;
export const browserReaches = [reachTabCompleted, reachTwoTabsCompleted] as const;
