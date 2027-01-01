import {
  arm,
  assign,
  bind,
  bool,
  boolT,
  choice,
  generated,
  guard,
  ifElse,
  initial,
  int,
  intT,
  mapLit,
  mapOf,
  matchOption,
  matchSum,
  none,
  optionOf,
  pick,
  respond,
  setLit,
  setOf,
  some,
  stateVar,
  steps,
  stepMatchOption,
  stepMatchResult,
  stepMatchSum,
  action,
  withoutResponse,
} from "../../src/dsl/core.ts";
import type { ActionBody, DeclaredBody, PlainBody } from "../../src/dsl/core.ts";
import type { ActionStep } from "../../src/ir/ir.ts";
import { accessTokenRepresentatives, browserRepresentatives, challengeMethodRepresentatives, codeRepresentatives, clientStateRepresentatives, nonceRepresentatives, promptTable, redirectRepresentatives, requestSecretRepresentatives, responseTypeRepresentatives, scopeTable, secretRepresentatives, verifierRepresentatives } from "./abstractions.ts";
import { clientAuthenticated } from "./client-auth.ts";
import { documentSampleNames, documentSet } from "./client-document-samples.ts";
import {
  authenticatedOf,
  cancelRequest,
  completeRequest,
  exchangeCode,
  eventsOf,
  grantOf,
  giveConsent,
  isUsed,
  issuanceOf,
  loginAccount,
  logoutAccount,
  registerAccount,
  renewable,
  renewSessions,
  revokeTokensOf,
  s256Challenge,
  selectAccount,
  startRequest,
  verifierMatches,
} from "./rules.ts";
import { browserIdOf, codeIdOf, requestBindingOf, tokenIdOf } from "./confidential-values.ts";
import { registeredClients } from "./redirect-uri.ts";
import { authorizationResponse, signInResponse, startResponse } from "./response.ts";
import {
  AccessToken,
  AccountId,
  AuthorizationCode,
  AuthorizationResponse,
  AuthorizationResponseInput,
  Advance,
  Code as CodeType,
  AuthRequest,
  Authentication,
  BrowserId,
  BrowserSecret,
  Cancellation,
  ChallengeMethodParam,
  CodeChallenge,
  ClientCredentials,
  ClientId,
  ClientLogin,
  ClientSecret,
  ClientState,
  CodeId,
  CodeVerifier,
  Consent,
  Context,
  DocumentResponse,
  Duration,
  Event,
  ExchangeInput,
  FailedOperation,
  Grant,
  Issuance,
  Nonce,
  OpSettings,
  PkceRequirement,
  PromptParam,
  RedirectUri,
  Refusal,
  RegistrationSource,
  RenewedCookie,
  Replay,
  RequestBindingId,
  RequestId,
  RequestObjectUse,
  RequestSecret,
  ResponseTypeParam,
  ScopeParam,
  ScopeToken,
  SignInResponse,
  StartParams,
  StartResponse,
  Token,
  TokenId,
} from "./types.ts";

export const accountIds = choice("accountIds", setOf(AccountId), setLit(AccountId, AccountId.lit("a1"), AccountId.lit("a2")));
export const browserIds = choice("browserIds", setOf(BrowserId), setLit(BrowserId, ...browserRepresentatives.map((_, i) => BrowserId.lit(`b${i + 1}`))));
export const clientCandidates = choice(
  "clientCandidates",
  setOf(ClientId),
  setLit(ClientId, ClientId.lit("c1"), ClientId.lit("c2"), ClientId.lit("cx"), ClientId.lit("c3"), ClientId.lit("c4"), ClientId.lit("client_document"), ClientId.lit("attacker_document")),
);
// 攻撃者の Cookie の入手、被害者のログイン、攻撃者の再利用に、3つのリクエストが要る
export const requestIds = choice("requestIds", setOf(RequestId), setLit(RequestId, RequestId.lit("q1"), RequestId.lit("q2"), RequestId.lit("q3")));
export const codeValues = choice(
  "codeValues",
  setOf(AuthorizationCode),
  setLit(AuthorizationCode, ...codeRepresentatives.map(([, value]) => AuthorizationCode.lit(value))),
);
export const tokenValues = choice(
  "tokenValues",
  setOf(AccessToken),
  setLit(AccessToken, ...accessTokenRepresentatives.map(([, value]) => AccessToken.lit(value))),
);
export const requestSecrets = choice(
  "requestSecrets",
  setOf(RequestSecret),
  setLit(RequestSecret, ...requestSecretRepresentatives.slice(0, 2).map(([, value]) => RequestSecret.lit(value))),
);
export const browserSecrets = choice(
  "browserSecrets",
  setOf(BrowserSecret),
  setLit(BrowserSecret, ...browserRepresentatives.map(([, value]) => BrowserSecret.lit(value))),
);
export const presentedChoices = choice(
  "presentedChoices",
  setOf(optionOf(RequestBindingId)),
  setLit(optionOf(RequestBindingId), none(RequestBindingId), some(RequestBindingId.lit("h1")), some(RequestBindingId.lit("h2"))),
);
const requestCookieMap = mapOf(RequestId, optionOf(RequestBindingId));
export type SentCookies = readonly (readonly [request: string, binding: string | undefined])[];
export const requestCookiesOf = (cookies: SentCookies) =>
  mapLit(
    RequestId,
    optionOf(RequestBindingId),
    cookies.map(([request, binding]) =>
      [RequestId.lit(request), binding === undefined ? none(RequestBindingId) : some(RequestBindingId.lit(binding))] as const),
  );
export const everySentCookies: readonly SentCookies[] = ["q1", "q2", "q3"].reduce<readonly SentCookies[]>(
  (all, request) => all.flatMap((cookies) => [cookies, ...[undefined, "h1", "h2"].map((binding) => [...cookies, [request, binding] as const])]),
  [[]],
);
export const requestCookieChoices = choice("requestCookieChoices", setOf(requestCookieMap), setLit(requestCookieMap, ...everySentCookies.map(requestCookiesOf)));
export const maxTime = choice("maxTime", intT, int(3));
export const maxAgeChoices = choice(
  "maxAgeChoices",
  setOf(optionOf(Duration)),
  setLit(optionOf(Duration), none(Duration), some(Duration.seconds(0)), some(Duration.seconds(1))),
);
export const uriChoices = choice(
  "uriChoices",
  setOf(RedirectUri),
  setLit(RedirectUri, ...redirectRepresentatives.map(([, value]) => RedirectUri.lit(value))),
);
export const promptChoices = choice(
  "promptChoices",
  setOf(PromptParam),
  setLit(PromptParam, ...promptTable.map(([, value]) => PromptParam.lit(value))),
);
export const verifierChoices = choice(
  "verifierChoices",
  setOf(optionOf(CodeVerifier)),
  setLit(
    optionOf(CodeVerifier),
    none(CodeVerifier),
    ...verifierRepresentatives.map(([, value]) => some(CodeVerifier.lit(value))),
  ),
);
export const pkceChoices = choice(
  "pkceChoices",
  setOf(PkceRequirement),
  setLit(PkceRequirement, PkceRequirement.of("PublicClients"), PkceRequirement.of("AllClients")),
);
export const credentialChoices = choice(
  "credentialChoices",
  setOf(ClientCredentials),
  setLit(
    ClientCredentials,
    ClientCredentials.of("NoCredentials"),
    ...secretRepresentatives.map(([, value]) => ClientCredentials.of("BasicCredentials", ClientSecret.lit(value))),
    ...secretRepresentatives.map(([, value]) => ClientCredentials.of("PostCredentials", ClientSecret.lit(value))),
  ),
);
export const scenarioChoices = choice(
  "scenarioChoices",
  setOf(intT),
  setLit(intT, int(0), int(1), int(2), int(3), int(4), int(5), int(6)),
);
export const hintChoices = choice(
  "hintChoices",
  setOf(optionOf(AccountId)),
  setLit(optionOf(AccountId), none(AccountId), some(AccountId.lit("a1")), some(AccountId.lit("a2"))),
);

export const nonceChoices = choice(
  "nonceChoices",
  setOf(optionOf(Nonce)),
  setLit(optionOf(Nonce), none(Nonce), ...nonceRepresentatives.map(([, value]) => some(Nonce.lit(value)))),
);

export const clientStateChoices = choice(
  "clientStateChoices",
  setOf(optionOf(ClientState)),
  setLit(optionOf(ClientState), none(ClientState), ...clientStateRepresentatives.map(([, value]) => some(ClientState.lit(value)))),
);
export const responseTypeChoices = choice("responseTypeChoices", setOf(ResponseTypeParam), setLit(ResponseTypeParam, ...responseTypeRepresentatives.map(([, value]) => ResponseTypeParam.lit(value))));
export const scopeChoices = choice("scopeChoices", setOf(ScopeParam), setLit(ScopeParam, ...scopeTable.map(([, value]) => ScopeParam.lit(value))));
export const challengeMethodChoices = choice("challengeMethodChoices", setOf(ChallengeMethodParam), setLit(ChallengeMethodParam, ...challengeMethodRepresentatives.map(([, value]) => ChallengeMethodParam.lit(value))));
export const requestObjectChoices = choice(
  "requestObjectChoices",
  setOf(RequestObjectUse),
  setLit(RequestObjectUse, RequestObjectUse.of("Absent"), RequestObjectUse.of("Request"), RequestObjectUse.of("RequestUri")),
);
export const malformedChoices = choice("malformedChoices", setOf(boolT), setLit(boolT, bool(false), bool(true)));
export const documentChoices = choice("documentChoices", setOf(optionOf(DocumentResponse)), documentSet(documentSampleNames));

// 攻撃者が自分で作った値。盗んで知る値は、攻撃者の知識の状態変数に入る
export const attackerVerifiers = choice(
  "attackerVerifiers",
  setOf(optionOf(CodeVerifier)),
  setLit(optionOf(CodeVerifier), none(CodeVerifier), some(CodeVerifier.lit(verifierRepresentatives[1][1]))),
);
export const attackerCredentials = choice(
  "attackerCredentials",
  setOf(ClientCredentials),
  setLit(ClientCredentials, ClientCredentials.of("NoCredentials"), ClientCredentials.of("PostCredentials", ClientSecret.lit(secretRepresentatives[1][1]))),
);

export const accounts = stateVar("accounts", setOf(AccountId));
export const sessions = stateVar("sessions", mapOf(BrowserId, mapOf(AccountId, intT)));
export const consents = stateVar("consents", setOf(Consent));
export const requests = stateVar("requests", mapOf(RequestId, AuthRequest));
export const codes = stateVar("codes", mapOf(CodeId, CodeType));
export const tokens = stateVar("tokens", mapOf(TokenId, Token));
export const clock = stateVar("clock", intT);
export const events = stateVar("events", setOf(Event));
export const cancellations = stateVar("cancellations", setOf(Cancellation));
export const issuances = stateVar("issuances", setOf(Issuance));
export const grants = stateVar("grants", setOf(Grant));
export const replayed = stateVar("replayed", setOf(Replay));
export const settings = stateVar("settings", OpSettings);
export const submissions = stateVar("submissions", mapOf(RequestId, StartParams));
export const knownCodes = stateVar("knownCodes", setOf(AuthorizationCode));
export const knownTokens = stateVar("knownTokens", setOf(AccessToken));
export const attackerGrants = stateVar("attackerGrants", setOf(TokenId));
export const clientLogins = stateVar("clientLogins", setOf(ClientLogin));
export const failedOperations = stateVar("failedOperations", setOf(FailedOperation));
export const renewedCookies = stateVar("renewedCookies", setOf(RenewedCookie));
export const emptiedCookies = stateVar("emptiedCookies", setOf(BrowserId));

export const stateVars = [accounts, sessions, consents, requests, codes, tokens, clock, events, cancellations, issuances, grants, replayed, settings, submissions, knownCodes, knownTokens, attackerGrants, clientLogins, failedOperations, renewedCookies, emptiedCookies] as const;

const a1 = AccountId.lit("a1");
const a2 = AccountId.lit("a2");
const emptySession = mapLit(AccountId, intT, []);
const consentOf = (account: typeof a1, client: string, source: "Preregistered" | "Document" = "Preregistered") =>
  Consent.make({ account, client: ClientId.lit(client), source: RegistrationSource.of(source), scope: ScopeToken.lit("openid") });
export const expectedSourceOf = (client: ReturnType<typeof ClientId.lit>) =>
  ifElse(registeredClients.keys().contains(client), RegistrationSource.of("Preregistered"), RegistrationSource.of("Document"));

export const initialization = pick("scenario", scenarioChoices, (scenario) =>
  pick("pkce", pkceChoices, (pkce) =>
  steps(
    initial(accounts, ifElse(scenario.ge(int(2)), setLit(AccountId, a1, a2), setLit(AccountId, a1))),
    initial(
      sessions,
      browserIds
        .filter("candidate", (candidate) =>
          candidate.eq(BrowserId.lit("b1")).and(scenario.ge(int(1))).or(candidate.eq(BrowserId.lit("b2")).and(scenario.ge(int(5)))))
        .mapBy("browser", (browser) =>
          ifElse(
            browser.eq(BrowserId.lit("b2")),
            mapLit(AccountId, intT, [[a2, int(0)]]),
            ifElse(
              scenario.eq(int(2)),
              mapLit(AccountId, intT, [[a1, int(0)], [a2, int(0)]]),
              mapLit(AccountId, intT, [[a1, int(0)]]),
            ),
          )),
    ),
    initial(
      consents,
      ifElse(
        scenario.eq(int(1)),
        setLit(Consent, consentOf(a1, "c1")),
        ifElse(
          scenario.eq(int(2)),
          setLit(Consent, consentOf(a1, "c1"), consentOf(a2, "c1")),
          ifElse(
            scenario.eq(int(4)),
            setLit(
              Consent,
              consentOf(a1, "c1"),
              consentOf(a1, "c2"),
              consentOf(a1, "c3"),
              consentOf(a1, "c4"),
            ),
            ifElse(
              scenario.eq(int(5)),
              setLit(Consent, ...["c1", "c2", "c4"].flatMap((client) => [consentOf(a1, client), consentOf(a2, client)])),
              ifElse(
                scenario.eq(int(6)),
                setLit(
                  Consent,
                  consentOf(a1, "c1"),
                  consentOf(a2, "c1"),
                  consentOf(a1, "client_document", "Document"),
                  consentOf(a2, "client_document", "Document"),
                  consentOf(a2, "attacker_document", "Document"),
                  consentOf(a1, "attacker_document"),
                ),
                setLit(Consent),
              ),
            ),
          ),
        ),
      ),
    ),
    initial(requests, mapLit(RequestId, AuthRequest, [])),
    initial(codes, mapLit(CodeId, CodeType, [])),
    initial(tokens, mapLit(TokenId, Token, [])),
    initial(clock, int(0)),
    initial(events, setLit(Event)),
    initial(cancellations, setLit(Cancellation)),
    initial(issuances, setLit(Issuance)),
    initial(grants, setLit(Grant)),
    initial(replayed, setLit(Replay)),
    initial(settings, OpSettings.make({ pkce })),
    initial(submissions, mapLit(RequestId, StartParams, [])),
    initial(knownCodes, setLit(AuthorizationCode)),
    initial(knownTokens, setLit(AccessToken)),
    initial(attackerGrants, setLit(TokenId)),
    initial(clientLogins, setLit(ClientLogin)),
    initial(failedOperations, setLit(FailedOperation)),
    initial(renewedCookies, setLit(RenewedCookie)),
    initial(emptiedCookies, setLit(BrowserId)),
  )));

type AuthRequestX = ReturnType<typeof AuthRequest.make>;
type AdvanceX = ReturnType<typeof Advance.make>;
type BrowserX = ReturnType<typeof BrowserId.lit>;
type RequestIdX = ReturnType<typeof RequestId.lit>;
type CodeIdX = ReturnType<typeof CodeId.lit>;
type AuthorizationCodeX = ReturnType<typeof AuthorizationCode.lit>;
type StartParamsX = ReturnType<typeof StartParams.make>;
type StartedX = ReturnType<typeof startRequest.call>;
type PresentedX = Parameters<typeof completeRequest.call>[1];
type RefusalX = Parameters<typeof AuthorizationResponseInput.make>[0]["refusal"];
type RequestCookiesX = Parameters<typeof startResponse.call>[3];
type SecretX = ReturnType<typeof RequestSecret.lit>;
type BrowserSecretX = ReturnType<typeof BrowserSecret.lit>;
type AccountIdX = ReturnType<typeof AccountId.lit>;
type CodeX = ReturnType<typeof CodeType.make>;
type IssuedAuthenticationX = ReturnType<typeof authenticatedOf.call>;

// 初めて来たブラウザは、どのアカウントでもログインしていないものとして扱う
export const sessionOf = (browser: BrowserX) => ifElse(sessions.has(browser), sessions.at(browser), emptySession);
export const contextOf = (browser: BrowserX) => Context.make({ accounts, session: sessionOf(browser), consents });

const advanced = (
  rid: RequestIdX,
  req: AuthRequestX,
  adv: AdvanceX,
  actor: BrowserX,
  presented: PresentedX,
  stored: AuthRequestX,
  nextSessions: ReturnType<typeof renewSessions.call>,
  holder: BrowserX,
): readonly ActionStep[] => [
  assign(requests, requests.put(rid, stored)),
  assign(sessions, nextSessions),
  assign(consents, adv.get("context").get("consents")),
  assign(accounts, adv.get("context").get("accounts")),
  assign(events, events.union(eventsOf.call(rid, presented, req, adv.get("request"), sessionOf(actor), clock))),
  assign(failedOperations, matchSum(adv.get("request").get("state"), {
    Pending: () => failedOperations,
    Issued: () => failedOperations,
    Failed: () => failedOperations.union(setLit(FailedOperation, FailedOperation.make({ request: rid, browser: holder, presented }))),
  })),
];

export const applyAdvance = (
  rid: RequestIdX,
  req: AuthRequestX,
  adv: AdvanceX,
  actor: BrowserX,
  presented: PresentedX,
  stored: AuthRequestX = adv.get("request"),
): readonly ActionStep[] =>
  advanced(rid, req, adv, actor, presented, stored, sessions.put(actor, adv.get("context").get("session")), actor);

export const applySignIn = (
  rid: RequestIdX,
  req: AuthRequestX,
  adv: AdvanceX,
  actor: BrowserX,
  renewed: BrowserX,
  presented: PresentedX,
): readonly ActionStep[] => [
  guard(renewable.call(actor, renewed, sessions)),
  ...advanced(rid, req, adv, actor, presented, adv.get("request"), renewSessions.call(sessions, actor, renewed, adv.get("context").get("session")), renewed),
  assign(renewedCookies, renewedCookies.union(setLit(RenewedCookie, RenewedCookie.make({ previous: actor, renewed })))),
  assign(emptiedCookies, emptiedCookies.union(setLit(BrowserId, actor))),
];

export const refuse = (): readonly ActionStep[] => [guard(bool(false))];

export const issueCode = (
  rid: RequestIdX,
  actor: BrowserX,
  presented: PresentedX,
  code: CodeX,
  codeId: CodeIdX,
  authenticated: IssuedAuthenticationX,
  stored: readonly ActionStep[] = [],
): readonly ActionStep[] => [
  guard(codes.has(codeId).not()),
  ...stored,
  assign(codes, codes.put(codeId, code)),
  assign(issuances, issuances.union(setLit(Issuance, issuanceOf.call(rid, actor, presented, code, codeId, sessionOf(actor), clock, authenticated)))),
];

export const recordStarted = (
  rid: RequestIdX,
  submitted: StartParamsX,
  started: StartedX,
  codeId: CodeIdX,
): readonly ActionStep[] => [
  assign(submissions, submissions.put(rid, submitted)),
  assign(requests, requests.put(rid, started.get("request"))),
  stepMatchOption(started.get("code"), {
    Some: arm("code", (code) => issueCode(rid, submitted.get("browser"), some(started.get("request").get("binding")), code, codeId, none(Authentication))),
    None: () => [],
  }),
];

const requestAt = (rid: RequestIdX) => ifElse(requests.has(rid), some(requests.at(rid)), none(AuthRequest));

const issuedBy = (code: AuthorizationCodeX | undefined, applied: ReturnType<typeof bool>) =>
  code === undefined ? none(AuthorizationCode) : ifElse(applied, some(code), none(AuthorizationCode));

const respondToBrowser = (
  rid: RequestIdX,
  actor: BrowserX,
  presented: PresentedX,
  code: AuthorizationCodeX | undefined,
  inner: PlainBody,
): DeclaredBody =>
  respond(
    AuthorizationResponse,
    ["refusal", Refusal],
    "applied",
    (refusal: RefusalX, applied) =>
      authorizationResponse.call(AuthorizationResponseInput.make({
        request: requestAt(rid),
        presented,
        context: contextOf(actor),
        now: clock,
        issued: issuedBy(code, applied),
        refusal,
      })),
    inner,
  );

const respondToStart = (
  rid: RequestIdX,
  browser: BrowserX,
  requestCookies: RequestCookiesX,
  secret: SecretX,
  code: AuthorizationCodeX,
  inner: PlainBody,
): DeclaredBody =>
  respond(
    StartResponse,
    ["refusal", Refusal],
    "applied",
    (refusal: RefusalX, applied) =>
      startResponse.call(requests, rid, secret, requestCookies, contextOf(browser), clock, issuedBy(code, applied), refusal),
    inner,
  );

const respondToSignIn = (
  rid: RequestIdX,
  actor: BrowserX,
  presented: PresentedX,
  account: AccountIdX,
  secret: BrowserSecretX,
  inner: PlainBody,
): DeclaredBody =>
  respond(
    SignInResponse,
    ["refusal", Refusal],
    "applied",
    (refusal: RefusalX) =>
      signInResponse.call(requestAt(rid), presented, contextOf(actor), sessionOf(browserIdOf.call(secret)), account, secret, clock, refusal),
    inner,
  );

export const tick = action("tick", "時刻が1進む", steps(guard(clock.lt(maxTime)), assign(clock, clock.add(int(1)))));

/** code_verifier の有無に対応する、認可リクエストの code_challenge */
export const challengeOf = (verifier: Parameters<typeof verifierMatches.call>[1]) =>
  matchOption(verifier, { Some: arm("value", (value) => some(s256Challenge.call(value))), None: () => none(CodeChallenge) });

export const pickAuthorizationQuery = <B extends ActionBody>(
  k: (query: Omit<Parameters<typeof StartParams.make>[0], "browser" | "document">) => B,
  verifiers: typeof verifierChoices | typeof attackerVerifiers = verifierChoices,
): B =>
  pick("client", clientCandidates, (client) =>
  pick("uri", uriChoices, (uri) =>
  pick("raw", promptChoices, (raw) =>
  pick("maxAge", maxAgeChoices, (maxAge) =>
  pick("hint", hintChoices, (hint) =>
  pick("challenge", verifiers.map("verifier", (verifier) => challengeOf(verifier)), (challenge) =>
  pick("nonce", nonceChoices, (nonce) =>
  pick("clientState", clientStateChoices, (clientState) =>
  pick("challengeMethod", challengeMethodChoices, (challengeMethod) =>
  pick("responseType", responseTypeChoices, (responseType) =>
  pick("scope", scopeChoices, (scope) =>
  pick("requestObject", requestObjectChoices, (requestObject) =>
  pick("malformed", malformedChoices, (malformed) =>
    k({
      client,
      redirectUri: uri,
      prompt: raw,
      maxAge,
      idTokenHint: hint,
      codeChallenge: challenge,
      challengeMethod,
      nonce,
      clientState,
      responseType,
      scope,
      requestObject,
      malformed,
    }))))))))))))));

export const startRequestAction = action(
  "startRequestAction",
  "利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む。requestCookies には、ブラウザが送ったリクエストの Cookie の識別子と値のダイジェストを渡す。値を読み取れない Cookie には None を渡す。組み込むアプリケーションは、応答の removedCookies の識別子に対応する Cookie を、ブラウザから削除する。document には、usesMetadataDocument が client について真を返すときだけ、client の URL から取得した応答を渡す。真を返さないときと、応答を受け取れなかったときは None を渡す",
  generated("rid", requestIds.exclude(requests.keys()), (rid) =>
  pick("browser", browserIds, (browser) =>
  pick("requestCookies", requestCookieChoices, (requestCookies) =>
  pickAuthorizationQuery((query) =>
  pick("document", documentChoices, (document) =>
  generated("authorizationCode", codeValues, (authorizationCode) =>
  generated("requestSecret", requestSecrets, (requestSecret) =>
  bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
  bind("requestBinding", requestBindingOf.call(requestSecret), (requestBinding) =>
  bind("ctx", contextOf(browser), (ctx) =>
  bind("submitted", StartParams.make({ browser, ...query, document }), (submitted) =>
  bind("started", startRequest.call(submitted, ctx, clock, codeId, requestBinding, settings), (started) =>
    respondToStart(rid, browser, requestCookies, requestSecret, authorizationCode,
      steps(...recordStarted(rid, submitted, started, codeId))),
  )))))))))))),
);

export const selectAccountAction = action(
  "selectAccountAction",
  "ブラウザがログイン済みのアカウントを選択する。開始時と異なるブラウザの操作を含む",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("presented", presentedChoices, (presented) =>
  pick("account", accountIds, (account) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actor), (ctx) =>
    respondToBrowser(rid, actor, presented, undefined,
      steps(
        stepMatchResult(selectAccount.call(req, presented, account, ctx, clock), {
          Ok: arm("advance", (adv) => applyAdvance(rid, req, adv, actor, presented)),
          Err: refuse,
        }),
      )))))))),
);

export const loginAction = action(
  "loginAction",
  "ブラウザがリクエスト内で認証し、ログイン状態の Cookie の値を替える",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("presented", presentedChoices, (presented) =>
  pick("account", accountIds, (account) =>
  generated("browserSecret", browserSecrets, (browserSecret) =>
  bind("renewed", browserIdOf.call(browserSecret), (renewed) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actor), (ctx) =>
    respondToSignIn(rid, actor, presented, account, browserSecret,
      steps(
        stepMatchResult(loginAccount.call(req, presented, account, ctx, clock), {
          Ok: arm("advance", (adv) => applySignIn(rid, req, adv, actor, renewed, presented)),
          Err: refuse,
        }),
      )))))))))),
);

export const consentAction = action(
  "consentAction",
  "ブラウザがリクエスト内で同意する",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("presented", presentedChoices, (presented) =>
  pick("account", accountIds, (account) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actor), (ctx) =>
    respondToBrowser(rid, actor, presented, undefined,
      steps(
        stepMatchResult(giveConsent.call(req, presented, account, ctx, clock), {
          Ok: arm("advance", (adv) => applyAdvance(rid, req, adv, actor, presented)),
          Err: refuse,
        }),
      )))))))),
);

export const registerAction = action(
  "registerAction",
  "ブラウザがアカウントを新規登録し、ログイン状態の Cookie の値を替える",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("presented", presentedChoices, (presented) =>
  pick("account", accountIds, (account) =>
  generated("browserSecret", browserSecrets, (browserSecret) =>
  bind("renewed", browserIdOf.call(browserSecret), (renewed) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actor), (ctx) =>
    respondToSignIn(rid, actor, presented, account, browserSecret,
      steps(
        stepMatchResult(registerAccount.call(req, presented, account, ctx, clock), {
          Ok: arm("advance", (adv) => applySignIn(rid, req, adv, actor, renewed, presented)),
          Err: refuse,
        }),
      )))))))))),
);

export const cancelAction = action(
  "cancelAction",
  "ブラウザが操作を取り消す",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("presented", presentedChoices, (presented) =>
  bind("req", requests.at(rid), (req) =>
    respondToBrowser(rid, actor, presented, undefined,
      steps(
        stepMatchResult(cancelRequest.call(req, presented, clock), {
          Ok: arm("cancelled", (next) => [
            assign(requests, requests.put(rid, next)),
            assign(cancellations, cancellations.union(setLit(Cancellation, Cancellation.make({ request: rid, browser: actor, presented })))),
          ]),
          Err: refuse,
        }),
      )))))),
);

export const completeAction = action(
  "completeAction",
  "ブラウザが、必要な操作が済んだリクエストのコードの発行を完了する。開始時と異なるブラウザの操作を含む",
  pick("rid", requests.keys(), (rid) =>
  pick("actor", browserIds, (actor) =>
  pick("presented", presentedChoices, (presented) =>
  generated("authorizationCode", codeValues, (authorizationCode) =>
  bind("codeId", codeIdOf.call(authorizationCode), (codeId) =>
  bind("req", requests.at(rid), (req) =>
  bind("ctx", contextOf(actor), (ctx) =>
    respondToBrowser(rid, actor, presented, authorizationCode,
      steps(
        stepMatchResult(completeRequest.call(req, presented, ctx, clock, codeId), {
          Ok: arm("completed", (done) => [
            stepMatchOption(done.get("code"), {
              Some: arm("code", (code) =>
                issueCode(rid, actor, presented, code, codeId, authenticatedOf.call(req.get("state")), [
                  assign(requests, requests.put(rid, done.get("request"))),
                ])),
              None: refuse,
            }),
          ]),
          Err: refuse,
        }),
      ))))))))),
);

export const logoutAction = action(
  "logoutAction",
  "ブラウザのアカウントがログアウトする。操作の途中を含む。NotApplicable は、ログアウトが完了したことを意味しない",
  pick("browser", browserIds, (browser) =>
  pick("account", accountIds, (account) =>
    withoutResponse("ログアウトは認可リクエストの操作ではなく、次に表示する画面は組み込むアプリケーションが決めるため",
      steps(
        guard(sessions.has(browser)),
        guard(sessions.at(browser).has(account)),
        assign(sessions, sessions.put(browser, logoutAccount.call(sessions.at(browser), account))),
        assign(emptiedCookies, ifElse(
          logoutAccount.call(sessions.at(browser), account).keys().size().eq(int(0)),
          emptiedCookies.union(setLit(BrowserId, browser)),
          emptiedCookies,
        )),
      )))),
);

type InputX = ReturnType<typeof ExchangeInput.make>;
type AccessTokenX = ReturnType<typeof AccessToken.lit>;

/** コードの交換。成功したときに、呼び出し側の履歴も記録する */
export const exchanged = (
  codeId: CodeIdX,
  input: InputX,
  accessToken: AccessTokenX,
  record: (tokenId: ReturnType<typeof TokenId.lit>) => readonly ActionStep[],
  conditions: readonly ActionStep[] = [],
) =>
  bind("tokenId", tokenIdOf.call(accessToken), (tokenId) =>
  bind("code", codes.at(codeId), (code) =>
    steps(
      ...conditions,
      assign(
        replayed,
        ifElse(
          isUsed.call(code).and(clientAuthenticated.call(input.get("client"), input.get("credentials"))),
          replayed.union(setLit(Replay, Replay.make({ code: codeId, client: input.get("client") }))),
          replayed,
        ),
      ),
      stepMatchResult(exchangeCode.call(code, input, clock, tokenId, codeId), {
        Ok: arm("granted", (granted) => [
          guard(tokens.has(tokenId).not()),
          assign(codes, codes.put(codeId, granted.get("code"))),
          assign(tokens, tokens.put(tokenId, granted.get("token"))),
          assign(grants, grants.union(setLit(Grant, grantOf.call(codeId, input, tokenId, clock)))),
          ...record(tokenId),
        ]),
        Err: arm("failure", (failure) => [
          stepMatchSum(failure, {
            InvalidClient: refuse,
            InvalidGrant: refuse,
            CodeReplayed: () => [assign(tokens, revokeTokensOf.call(tokens, code))],
          }),
        ]),
      }),
    )));

export const exchangeAction = action(
  "exchangeAction",
  "クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む",
  pick("codeId", codes.keys(), (codeId) =>
  pick("client", clientCandidates, (client) =>
  pick("credentials", credentialChoices, (credentials) =>
  pick("uri", uriChoices, (uri) =>
  pick("verifier", verifierChoices, (verifier) =>
  generated("accessToken", tokenValues, (accessToken) =>
  bind("input", ExchangeInput.make({ client, credentials, redirectUri: uri, verifier }), (input) =>
    withoutResponse("トークンエンドポイントの応答は tokenResponse が決め、ブラウザの画面を返さないため",
      exchanged(codeId, input, accessToken, () => [])),
  ))))))),
);

export const actions = [
  tick,
  startRequestAction,
  selectAccountAction,
  loginAction,
  consentAction,
  registerAction,
  cancelAction,
  completeAction,
  logoutAction,
  exchangeAction,
] as const;

export const consts = [
  accountIds, browserIds, clientCandidates, requestIds, codeValues, tokenValues, requestSecrets, browserSecrets, presentedChoices, requestCookieChoices, maxTime, maxAgeChoices, hintChoices,
  uriChoices, promptChoices, verifierChoices, credentialChoices, pkceChoices, scenarioChoices, nonceChoices, clientStateChoices,
  responseTypeChoices, scopeChoices, challengeMethodChoices, requestObjectChoices, malformedChoices, documentChoices, attackerVerifiers, attackerCredentials,
] as const;
