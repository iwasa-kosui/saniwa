import { bool, boolT, defineScope, int, intT, mapLit, mapOf, ModelDefinitionError, none, optionOf, scopeValue, setLit, some } from "../../src/dsl/core.ts";
import type { IdType } from "../../src/dsl/core.ts";
import { accessTokenRepresentatives, browserRepresentatives, challengeMethodRepresentatives, clientStateRepresentatives, codeRepresentatives, nonceRepresentatives, promptTable, redirectRepresentatives, requestSecretRepresentatives, responseTypeRepresentatives, scopeTable, secretRepresentatives, verifierRepresentatives } from "./abstractions.ts";
import {
  conflictRejected,
  consentPromptHonored,
  consentRequired,
  createPromptHonored,
  exchangeBound,
  foreignBrowserDenied,
  foreignResponseFixed,
  operationProgresses,
  grantAuthenticated,
  hintHonored,
  idTokenBound,
  acrAnnounced,
  acrMatchesLogin,
  invalidDestinationNotRedirected,
  loginPromptHonored,
  maxAgeHonored,
  maxAgeZeroAuthenticated,
  nonePendingNever,
  pkceEnforced,
  portVariesOnlyForNativeLoopback,
  reachBasicExchange,
  reachCancelled,
  reachCodeExpired,
  reachConflictRejected,
  reachConsent,
  reachCreate,
  reachCustomScheme,
  reachExchange,
  reachPkceExchange,
  reachExchangeWithoutPkce,
  reachHint,
  reachHintMismatch,
  reachIdTokenNonce,
  reachAcrOmitted,
  reachAcrReturned,
  reachLogin,
  reachLoginConsent,
  reachLogoutMidway,
  reachLoginHint,
  reachLoopbackPortExchange,
  reachMaxAge,
  reachMaxAgeHint,
  reachMaxAgeStale,
  reachMaxAgeZero,
  reachMaxAgeZeroConsent,
  reachMaxAgeZeroTabs,
  reachNone,
  reachNoPrompt,
  reachErrorWithState,
  reachNonOidcRejected,
  reachNoRedirect,
  reachPkceMissing,
  reachPlainRejected,
  reachStateReturned,
  reachPostExchange,
  reachPublicExchange,
  reachForeignReplayKept,
  reachReplayRevoked,
  reachSelectAccount,
  reachUnregisteredScopeDropped,
  reachScopeWithoutOpenidRejected,
  scopesWithinRegistration,
  reachSelectLogin,
  reachSelectLoginConsent,
  reachTwoRequests,
  redirectUriAllowed,
  replayRevokesTokens,
  revokedOnlyByAuthenticated,
  revokedOnlyByIssuedClient,
  selectPromptHonored,
  sessionAtIssuance,
  authorizationResponseBound,
  authTimeCoversRequestLogin,
  loginCookieMatchesSession,
  reachSignedInIssuance,
  renewalKeepsAccounts,
  emptiedCookieStaysEmpty,
  requestCookieMatchesRequest,
  requestCookieExpiresWithRequest,
  issuedBeforeRequestExpiry,
  expiredRequestUnavailable,
  discardedRequestUnobservable,
  discardedTokenUnobservable,
  discardedCodeHasNoUsableToken,
  reachPendingExpired,
  reachIssuedExpired,
  reachFailedExpired,
  requestCookiesWithinLimit,
  requestCookiesKeptWithinLimit,
  olderRequestCookiesRemovedFirst,
  retainedRequestCookiesMatchLimit,
  unusableRequestCookiesRemoved,
  plantedRequestCookiesHarmless,
  reachRequestCookiesOverLimit,
  reachUnusableRequestCookies,
  metadataConsistent,
  singleExchange,
  tokenEndpointResponses,
  tokenClientRead,
  tokenRequestChecked,
  unsupportedParametersRejected,
  webSecureScheme,
} from "./invariants.ts";
import {
  completeTab, consentTab, initialCookies, loginSecretsOfRenewals, loginTab, noStuckTab, openTab, selectTab, reachRefusedScreen, reachTabCompleted, reachTwoTabsCompleted, receiveResponse, requestSecretsOfTabs,
  startBrowsersOfTabs, TabId, tabIds, userAccounts, userRequestIds,
} from "./browser.ts";
import {
  attackerAccounts, attackerRequestIds, attackerCookieNeverSignsInVictim, attackerNeverReceivesVictimCode, authorizeWithKnownCookie, cancelAsAttacker, completeAsAttacker,
  consentAsAttacker, loginAsAttacker, obtainCookie, plantCookie, plantRequest, reachAttackerLearnsVictimAccount, reachAttackerReceivesOwnCode,
  reachVictimConsentsToAttackerRequest, reachVictimLoginBesideAttacker, reachVictimSignsInWithPlantedCookie, selectAsAttacker,
} from "./cookie-attacker.ts";
import { AccessToken, AccountId, AuthorizationCode, BrowserId, BrowserSecret, ChallengeMethodParam, ClientState, ClientCredentials, ClientId, ClientSecret, CodeVerifier, Duration, Nonce, PkceRequirement, PromptParam, RedirectUri, RequestBindingId, RequestId, RequestSecret, RequestObjectUse, ResponseTypeParam, ScopeParam } from "./types.ts";
import {
  accountIds,
  browserIds,
  browserSecrets,
  cancelAction,
  challengeMethodChoices,
  clientStateChoices,
  clientCandidates,
  codeValues,
  completeAction,
  consentAction,
  credentialChoices,
  exchangeAction,
  hintChoices,
  loginAction,
  logoutAction,
  maxAgeChoices,
  malformedChoices,
  documentChoices,
  maxTime,
  nonceChoices,
  pkceChoices,
  presentedChoices,
  promptChoices,
  registerAction,
  requestCookieChoices,
  requestCookiesOf,
  everySentCookies,
  requestIds,
  requestObjectChoices,
  requestSecrets,
  responseTypeChoices,
  scenarioChoices,
  scopeChoices,
  selectAccountAction,
  startRequestAction,
  tick,
  tokenValues,
  uriChoices,
  verifierChoices,
  attackerCredentials,
  attackerVerifiers,
} from "./world.ts";
import type { SentCookies } from "./world.ts";
import {
  discoveredClientPresented, documentClientAdmitted, documentClientCodeBound, documentFailureScreen, documentSupportAnnounced, untrustedFailureNotRedirected, reachAttackerDocumentExchange, reachDocumentChangedExchange,
  reachDocumentExchange, reachDocumentRejected, registeredDestinationKept,
} from "./client-document-invariants.ts";
import { documentSampleNames, documentSet } from "./client-document-samples.ts";
import type { DocumentSample } from "./client-document-samples.ts";
import { attackerExchangeAction, injectCodeAction, leakResponseAction, leakTokenAction, presentForeignCodeAction } from "./attacker.ts";
import {
  bearerRequestChecked, disclosureLimited, foreignAttributesWithheld, injectionPrevented, reachAccountMismatch, reachAttackerExchange, reachInjectionWithChosenChallenge, reachInjectionWithoutPkce, reachScopeUpgrade, reachStolenToken, reachTokenExpired, reachUserInfoClaims,
  stolenCodeUseless, userInfoClaimsPublished,
} from "./security.ts";

type UriLabel = (typeof redirectRepresentatives)[number][0];
type VerifierLabel = (typeof verifierRepresentatives)[number][0];
type SecretLabel = (typeof secretRepresentatives)[number][0];
type CredentialChoice = "none" | readonly ["basic" | "post", SecretLabel];
type NonceLabel = (typeof nonceRepresentatives)[number][0];
type PromptValue = (typeof promptTable)[number][1];

type Choices = {
  readonly accounts: readonly string[];
  readonly browsers: readonly string[];
  readonly clients: readonly string[];
  readonly requests: number;
  readonly codes: number;
  readonly tokens: number;
  readonly requestSecrets: number;
  readonly presented: readonly (string | undefined)[];
  readonly requestCookies: readonly SentCookies[];
  readonly maxTime: number;
  readonly maxAges: readonly (number | undefined)[];
  readonly hints: readonly (string | undefined)[];
  readonly uris: readonly UriLabel[];
  readonly prompts: readonly PromptValue[];
  readonly verifiers: readonly (VerifierLabel | undefined)[];
  readonly credentials: readonly CredentialChoice[];
  readonly pkce: readonly ("PublicClients" | "AllClients")[];
  readonly nonces: readonly (NonceLabel | undefined)[];
  readonly clientStates: readonly ((typeof clientStateRepresentatives)[number][1] | undefined)[];
  readonly responseTypes: readonly (typeof responseTypeRepresentatives)[number][1][];
  readonly scopes: readonly (typeof scopeTable)[number][1][];
  readonly challengeMethods: readonly (typeof challengeMethodRepresentatives)[number][1][];
  readonly requestObjects: readonly ("Absent" | "Request" | "RequestUri")[];
  readonly malformed: readonly boolean[];
  readonly documents: readonly DocumentSample[];
  readonly scenarios: readonly number[];
  readonly tabs: readonly string[];
  readonly initialCookies: readonly (string | undefined)[];
  readonly attackerRequests?: readonly string[];
  readonly userRequests?: readonly string[];
};

const idSet = <N extends string>(type: IdType<N>, values: readonly string[]) =>
  setLit(type, ...values.map((v) => type.lit(v)));

const numbered = (prefix: string, count: number): readonly string[] =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

const concreteOf = <L extends string>(table: readonly (readonly [L, string])[], label: L): string => {
  const found = table.find(([l]) => l === label);
  if (found === undefined) throw new ModelDefinitionError(`代表値 ${label} がありません`);
  return found[1];
};

const durationChoice = optionOf(Duration);
const hintChoice = optionOf(AccountId);
const cookieChoice = optionOf(BrowserId);

const presentedChoice = optionOf(RequestBindingId);

const requestCookieMap = mapOf(RequestId, presentedChoice);

const credentialsOf = (c: CredentialChoice) =>
  c === "none"
    ? ClientCredentials.of("NoCredentials")
    : ClientCredentials.of(c[0] === "basic" ? "BasicCredentials" : "PostCredentials", ClientSecret.lit(concreteOf(secretRepresentatives, c[1])));

const browserSecretOf = (browser: string): string => {
  const found = browserRepresentatives.find(([label]) => label === `browser_${browser.slice(1)}`);
  if (found === undefined) throw new ModelDefinitionError(`ブラウザの識別子 ${browser} の代表値がありません`);
  return found[1];
};

const allocationOf = (c: Choices) => {
  const free = c.browsers.filter((b) => !c.initialCookies.includes(b));
  const starts = free.slice(0, c.requests);
  return { starts, logins: c.initialCookies.includes(undefined) ? free.slice(c.requests) : free };
};

const valuesOf = (c: Choices) => [
  scopeValue(accountIds, idSet(AccountId, c.accounts)),
  scopeValue(browserIds, idSet(BrowserId, c.browsers)),
  scopeValue(browserSecrets, setLit(BrowserSecret, ...c.browsers.map((b) => BrowserSecret.lit(browserSecretOf(b))))),
  scopeValue(
    startBrowsersOfTabs,
    mapLit(RequestId, BrowserId, allocationOf(c).starts.map((b, i) => [RequestId.lit(`q${i + 1}`), BrowserId.lit(b)] as const)),
  ),
  scopeValue(
    loginSecretsOfRenewals,
    mapLit(intT, BrowserSecret, allocationOf(c).logins.map((b, i) => [int(i), BrowserSecret.lit(browserSecretOf(b))] as const)),
  ),
  scopeValue(clientCandidates, idSet(ClientId, c.clients)),
  scopeValue(requestIds, idSet(RequestId, numbered("q", c.requests))),
  scopeValue(codeValues, setLit(AuthorizationCode, ...codeRepresentatives.slice(0, c.codes).map(([, value]) => AuthorizationCode.lit(value)))),
  scopeValue(tokenValues, setLit(AccessToken, ...accessTokenRepresentatives.slice(0, c.tokens).map(([, value]) => AccessToken.lit(value)))),
  scopeValue(
    requestSecrets,
    setLit(RequestSecret, ...requestSecretRepresentatives.slice(0, c.requestSecrets).map(([, value]) => RequestSecret.lit(value))),
  ),
  scopeValue(
    presentedChoices,
    setLit(presentedChoice, ...c.presented.map((p) => (p === undefined ? none(RequestBindingId) : some(RequestBindingId.lit(p))))),
  ),
  scopeValue(requestCookieChoices, setLit(requestCookieMap, ...c.requestCookies.map(requestCookiesOf))),
  scopeValue(
    requestSecretsOfTabs,
    mapLit(
      RequestId,
      RequestSecret,
      requestSecretRepresentatives.slice(0, c.requests).map(([, value], i) => [RequestId.lit(`q${i + 1}`), RequestSecret.lit(value)] as const),
    ),
  ),
  scopeValue(maxTime, int(c.maxTime)),
  scopeValue(
    maxAgeChoices,
    setLit(durationChoice, ...c.maxAges.map((a) => (a === undefined ? none(Duration) : some(Duration.seconds(a))))),
  ),
  scopeValue(
    hintChoices,
    setLit(hintChoice, ...c.hints.map((h) => (h === undefined ? none(AccountId) : some(AccountId.lit(h))))),
  ),
  scopeValue(uriChoices, setLit(RedirectUri, ...c.uris.map((u) => RedirectUri.lit(concreteOf(redirectRepresentatives, u))))),
  scopeValue(promptChoices, setLit(PromptParam, ...c.prompts.map((p) => PromptParam.lit(p)))),
  scopeValue(
    verifierChoices,
    setLit(
      optionOf(CodeVerifier),
      ...c.verifiers.map((v) => (v === undefined ? none(CodeVerifier) : some(CodeVerifier.lit(concreteOf(verifierRepresentatives, v))))),
    ),
  ),
  scopeValue(credentialChoices, setLit(ClientCredentials, ...c.credentials.map(credentialsOf))),
  scopeValue(pkceChoices, setLit(PkceRequirement, ...c.pkce.map((p) => PkceRequirement.of(p)))),
  scopeValue(
    nonceChoices,
    setLit(optionOf(Nonce), ...c.nonces.map((n) => (n === undefined ? none(Nonce) : some(Nonce.lit(concreteOf(nonceRepresentatives, n)))))),
  ),
  scopeValue(clientStateChoices, setLit(optionOf(ClientState), ...c.clientStates.map((v) => (v === undefined ? none(ClientState) : some(ClientState.lit(v)))))),
  scopeValue(responseTypeChoices, setLit(ResponseTypeParam, ...c.responseTypes.map((v) => ResponseTypeParam.lit(v)))),
  scopeValue(scopeChoices, setLit(ScopeParam, ...c.scopes.map((v) => ScopeParam.lit(v)))),
  scopeValue(challengeMethodChoices, setLit(ChallengeMethodParam, ...c.challengeMethods.map((v) => ChallengeMethodParam.lit(v)))),
  scopeValue(requestObjectChoices, setLit(RequestObjectUse, ...c.requestObjects.map((v) => RequestObjectUse.of(v)))),
  scopeValue(malformedChoices, setLit(boolT, ...c.malformed.map((v) => bool(v)))),
  scopeValue(documentChoices, documentSet(c.documents)),
  scopeValue(attackerVerifiers, setLit(optionOf(CodeVerifier), none(CodeVerifier), some(CodeVerifier.lit(concreteOf(verifierRepresentatives, "verifier_a"))))),
  scopeValue(attackerCredentials, setLit(ClientCredentials, credentialsOf("none"), credentialsOf(["post", "secret_2"]))),
  scopeValue(scenarioChoices, setLit(intT, ...c.scenarios.map((n) => int(n)))),
  scopeValue(tabIds, idSet(TabId, c.tabs)),
  scopeValue(userAccounts, idSet(AccountId, ["a1"])),
  scopeValue(attackerAccounts, idSet(AccountId, ["a2"])),
  scopeValue(attackerRequestIds, idSet(RequestId, c.attackerRequests ?? numbered("q", c.requests))),
  scopeValue(userRequestIds, idSet(RequestId, c.userRequests ?? numbered("q", c.requests))),
  scopeValue(
    initialCookies,
    setLit(cookieChoice, ...c.initialCookies.map((b) => (b === undefined ? none(BrowserId) : some(BrowserId.lit(b))))),
  ),
];

const base: Choices = {
  accounts: ["a1"],
  browsers: ["b1"],
  clients: ["c1"],
  requests: 1,
  codes: 1,
  tokens: 1,
  requestSecrets: 1,
  presented: ["h1"],
  requestCookies: [[]],
  maxTime: 0,
  maxAges: [undefined],
  hints: [undefined],
  uris: ["uri_callback"],
  prompts: [""],
  verifiers: ["verifier_rfc"],
  credentials: ["none"],
  pkce: ["AllClients"],
  nonces: [undefined],
  clientStates: [undefined],
  responseTypes: ["code"],
  scopes: ["openid"],
  challengeMethods: ["S256"],
  requestObjects: ["Absent"],
  malformed: [false],
  documents: ["unavailable"],
  scenarios: [1],
  tabs: ["t1"],
  initialCookies: [undefined],
};

const wide: Choices = {
  ...base,
  accounts: ["a1", "a2"],
  browsers: ["b1", "b2"],
  clients: ["c1", "c2"],
  requests: 2,
  codes: 2,
  maxTime: 1,
  uris: ["uri_callback", "uri_callback_slash"],
  scenarios: [0, 1, 2, 3],
};

const mismatchedCookies: Pick<Choices, "presented"> = { presented: [undefined, "h1", "h2"] };

export const promptNone = defineScope({
  name: "promptNone",
  summary: "prompt=none。画面を表示せず、操作が必要ならエラーを返す。認証済みか未認証か、max_age と時刻の経過、id_token_hint と複数アカウントを組み合わせる",
  values: valuesOf({
    ...wide,
    maxTime: 2,
    maxAges: [undefined, 0, 1],
    hints: [undefined, "a1", "a2"],
    prompts: ["none"],
  }),
  actions: [tick, startRequestAction, logoutAction],
  invariants: [nonePendingNever, consentRequired, maxAgeHonored, maxAgeZeroAuthenticated, hintHonored, sessionAtIssuance],
  reaches: [reachNone, reachMaxAge],
  mutants: ["pendingForNone"],
  excluded: ["prompt=none と他の値の併用は invalidRequest で扱う。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個までを選ぶ"],
});

export const promptLogin = defineScope({
  name: "promptLogin",
  summary: "prompt=login。認証済みでも、そのリクエスト内で再認証する。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    prompts: ["login"],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [loginPromptHonored, consentRequired, sessionAtIssuance, authTimeCoversRequestLogin, operationProgresses],
  reaches: [reachLogin, reachCancelled, reachLogoutMidway],
  mutants: ["skipLoginPrompt", "acceptOlderLogin", "forgetDoneOperations"],
  excluded: ["max_age と id_token_hint は選ばない。id_token_hint との併用は promptLoginHint で扱う。コードの交換は扱わない。クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptLoginHint = defineScope({
  name: "promptLoginHint",
  summary: "prompt=login と id_token_hint の同時使用。ヒントのアカウントと異なるアカウントのログインと、ヒントのアカウントの再認証を含む",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    maxTime: 2,
    hints: [undefined, "a1", "a2"],
    prompts: ["login"],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [loginPromptHonored, hintHonored, consentRequired, sessionAtIssuance],
  reaches: [reachLoginHint, reachHintMismatch],
  mutants: ["ignoreHint", "skipLoginPrompt"],
  excluded: ["max_age は選ばない。コードの交換は扱わない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む。リクエストは2個、時刻は 0 から 2 までを選ぶ。他の prompt との併用は選ばない"],
});

export const promptConsent = defineScope({
  name: "promptConsent",
  summary: "prompt=consent。既存の同意があっても、そのリクエスト内で同意する。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    prompts: ["consent"],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [consentPromptHonored, consentRequired, sessionAtIssuance, operationProgresses],
  reaches: [reachConsent, reachCancelled, reachLogoutMidway, reachSignedInIssuance],
  mutants: ["skipConsentPrompt", "forgetDoneOperations"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptSelectAccount = defineScope({
  name: "promptSelectAccount",
  summary: "prompt=select_account。ログイン済みのアカウントを、そのリクエスト内で選択する。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    ...mismatchedCookies,
    prompts: ["select_account"],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [selectPromptHonored, consentRequired, sessionAtIssuance, foreignBrowserDenied, operationProgresses],
  reaches: [reachSelectAccount, reachCancelled, reachLogoutMidway, reachSignedInIssuance],
  mutants: ["skipSelectPrompt", "acceptForeignBrowser", "forgetDoneOperations", "forgetSelectedAccount"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptCreate = defineScope({
  name: "promptCreate",
  summary: "prompt=create。そのリクエスト内で新規登録し、登録したアカウントだけにコードを発行する。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    ...mismatchedCookies,
    scenarios: [0, 1, 2],
    prompts: ["create"],
  }),
  actions: [tick, startRequestAction, registerAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [createPromptHonored, consentRequired, sessionAtIssuance, foreignBrowserDenied, operationProgresses],
  reaches: [reachCreate, reachCancelled, reachLogoutMidway],
  mutants: ["skipCreate", "acceptForeignBrowser", "forgetDoneOperations"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptAbsent = defineScope({
  name: "promptAbsent",
  summary: "prompt の指定なし。未認証なら認証し、同意が無ければ同意を求め、ログイン済みが複数なら選択を求める。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    prompts: [""],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [consentRequired, sessionAtIssuance, hintHonored, operationProgresses, renewalKeepsAccounts, emptiedCookieStaysEmpty],
  reaches: [reachNoPrompt, reachCancelled, reachLogoutMidway, reachSignedInIssuance],
  mutants: ["skipConsentCheck", "reuseConsentOfOtherClient", "ignoreLogout", "authTimeNow", "forgetSelectedAccount", "dropOtherAccounts", "reuseEmptiedCookie"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptCombination = defineScope({
  name: "promptCombination",
  summary: "許される prompt の併用。login と consent、select_account と login、select_account と login と consent",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    scenarios: [1, 2, 3],
    prompts: ["login consent", "select_account login", "select_account login consent"],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, cancelAction],
  invariants: [loginPromptHonored, consentPromptHonored, selectPromptHonored, consentRequired],
  reaches: [reachLoginConsent, reachSelectLogin, reachSelectLoginConsent],
  mutants: [],
  excluded: ["create を含む併用は扱わない。禁止された併用は invalidRequest で扱う。max_age と id_token_hint は選ばない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む"],
});

export const maxAge = defineScope({
  name: "maxAge",
  summary: "max_age と時刻の経過。max_age=0 は prompt=login と同じ扱いになる。ログインの後に時刻が進んでも、そのリクエスト内の認証で max_age を満たし、同意を経て発行できる",
  values: valuesOf({
    ...base,
    browsers: ["b1", "b2", "b3"],
    accounts: ["a1", "a2"],
    requests: 2,
    codes: 2,
    maxTime: 3,
    maxAges: [undefined, 0, 1],
    scenarios: [0, 1, 2],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, logoutAction],
  invariants: [maxAgeHonored, maxAgeZeroAuthenticated, consentRequired, sessionAtIssuance],
  reaches: [reachMaxAge, reachMaxAgeStale, reachMaxAgeZero, reachMaxAgeZeroConsent],
  mutants: ["skipMaxAge", "maxAgeZeroIgnored"],
  excluded: ["max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 3 まで、max_age は なし、0 秒、1 秒を選ぶ。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む"],
});

export const maxAgeTabs = defineScope({
  name: "maxAgeTabs",
  summary: "同じブラウザの2つのタブが max_age=0 で、同じアカウントがそれぞれでログインする。一方のログインが認証時刻を進めても、他方のログインを無効にせず、再ログインなしで両方が発行できる",
  values: valuesOf({
    ...base,
    browsers: ["b1", "b2", "b3"],
    requests: 2,
    codes: 2,
    maxTime: 2,
    maxAges: [0],
    scenarios: [0, 1],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, logoutAction],
  invariants: [maxAgeHonored, maxAgeZeroAuthenticated, consentRequired, sessionAtIssuance],
  reaches: [reachMaxAgeZeroTabs],
  mutants: [],
  excluded: ["アカウントとクライアントは1個、利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む。max_age は 0 秒だけを選ぶ。max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 2 までである"],
});

export const idTokenHint = defineScope({
  name: "idTokenHint",
  summary: "id_token_hint と複数アカウント。ヒントと異なるアカウントではコードを発行しない。max_age と時刻の経過を同時に指定する",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    clients: ["c1"],
    uris: ["uri_callback"],
    maxAges: [undefined, 0, 1],
    hints: [undefined, "a1", "a2"],
    scenarios: [1, 2, 3],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, logoutAction],
  invariants: [hintHonored, maxAgeHonored, maxAgeZeroAuthenticated, consentRequired, sessionAtIssuance],
  reaches: [reachHint, reachHintMismatch, reachMaxAgeHint, reachSignedInIssuance],
  mutants: ["ignoreHint", "maxAgeZeroIgnored"],
  excluded: ["id_token_hint と他の prompt の組み合わせは選ばない。時刻は 0 から 1 までのため、max_age が 1 秒のときの期限切れは選ばない (max_age が 0 秒のときの期限切れは選ぶ)。max_age が 1 秒のときの期限切れと id_token_hint の組み合わせは maxAgeHint で扱う。クライアントは1個、リクエストは2個を選ぶ。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む"],
});

export const maxAgeHint = defineScope({
  name: "maxAgeHint",
  summary: "max_age=1 と id_token_hint の同時使用と時刻の経過。max_age を超えた認証と、ヒントのアカウントと異なるアカウントのログインを組み合わせる",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    clients: ["c1"],
    uris: ["uri_callback"],
    maxTime: 3,
    maxAges: [1],
    hints: [undefined, "a1", "a2"],
    scenarios: [1, 2, 3],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, logoutAction],
  invariants: [hintHonored, maxAgeHonored, consentRequired, sessionAtIssuance],
  reaches: [reachMaxAgeHint, reachMaxAgeStale],
  mutants: ["skipMaxAge"],
  excluded: ["max_age なしと max_age が 0 秒のときの id_token_hint との組み合わせは idTokenHint で扱う。id_token_hint と他の prompt の組み合わせは選ばない。クライアントは1個、リクエストは2個、時刻は 0 から 3 までを選ぶ。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む"],
});

export const concurrentRequests = defineScope({
  name: "concurrentRequests",
  summary: "同じブラウザの2つのリクエストの並行。別のタブでの認証が、他のリクエストの prompt=login を満たさない",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    prompts: ["login", ""],
    scenarios: [0, 1],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, logoutAction],
  invariants: [loginPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachTwoRequests, reachLogin],
  mutants: [],
  excluded: ["3つ以上のリクエストは扱わない。max_age と id_token_hint は選ばない。ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである"],
});

export const foreignBrowser = defineScope({
  name: "foreignBrowser",
  summary: "リクエストの Cookie の値が一致しない操作。認証、同意、取り消し、コードの発行の完了は、開始時に発行した値を示すブラウザからだけ受け付ける",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    ...mismatchedCookies,
    requestSecrets: 2,
    prompts: ["login", ""],
    scenarios: [0, 1],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [foreignBrowserDenied, foreignResponseFixed, loginPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachLogin, reachCancelled],
  mutants: ["acceptForeignBrowser", "acceptAnyRequestCookie", "completeWithoutOriginCheck", "answerForeignBrowser"],
  excluded: ["max_age と id_token_hint は選ばない。ブラウザの識別子は3個、リクエストは2個、リクエストの Cookie の値は2個までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである"],
});

export const foreignBrowserHint = defineScope({
  name: "foreignBrowserHint",
  summary: "id_token_hint と異なるアカウントのログインを、リクエストの Cookie の値が一致しないブラウザから試みる。失敗になる操作も、開始時に発行した値を示すブラウザからだけ受け付ける",
  values: valuesOf({
    ...wide,
    browsers: ["b1", "b2", "b3"],
    ...mismatchedCookies,
    clients: ["c1"],
    uris: ["uri_callback"],
    maxTime: 0,
    hints: [undefined, "a2"],
    prompts: ["", "login"],
    scenarios: [0, 1],
  }),
  actions: [startRequestAction, loginAction, consentAction, completeAction],
  invariants: [foreignBrowserDenied],
  reaches: [reachHintMismatch],
  mutants: ["acceptForeignHintMismatch", "acceptForeignBrowser"],
  excluded: ["max_age は選ばない。アカウントの選択、新規登録、取り消し、ログアウトは扱わない。クライアントは1個、ブラウザの識別子は3個、リクエストは2個までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである"],
});

export const exchangeBinding = defineScope({
  name: "exchangeBinding",
  summary: "コードの交換。client_id、redirect_uri、code_verifier、有効期限が、コードに束縛した値と一致しない交換を拒否する",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    clients: ["c1", "c2"],
    requests: 2,
    codes: 2,
    tokens: 3,
    maxTime: 3,
    uris: ["uri_callback", "uri_callback_slash"],
    verifiers: ["verifier_rfc", "verifier_a", "verifier_b"],
    credentials: [["basic", "secret_1"], ["post", "secret_2"]],
    scenarios: [1, 2],
  }),
  actions: [tick, startRequestAction, exchangeAction],
  invariants: [exchangeBound, singleExchange],
  reaches: [reachExchange, reachCodeExpired],
  mutants: ["ignoreClientBinding", "ignoreRedirectBinding", "ignoreVerifier", "ignoreExpiry"],
  excluded: ["認証情報は、各クライアントの正しい値だけを選ぶ。認証の失敗は clientAuthentication で扱う。コードの発行までの操作 (認証、同意、選択) は扱わない。初期状態でログインと同意が済んでいる。攻撃者の redirect_uri は選ばない"],
});

export const exchangeReplay = defineScope({
  name: "exchangeReplay",
  summary: "コードの再提示と失効。使用済みコードの再提示を拒否し、発行先のクライアントが再提示したときだけ、発行済みのトークンを失効させる。被害者のクライアントが交換した後に、別のクライアントが認証に成功して提示しても、トークンを失効させない",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    clients: ["c1", "c2"],
    requests: 2,
    codes: 2,
    tokens: 3,
    maxTime: 2,
    uris: ["uri_callback", "uri_callback_slash"],
    verifiers: ["verifier_rfc", "verifier_a"],
    credentials: [["basic", "secret_1"], ["post", "secret_2"]],
    scenarios: [1, 2],
  }),
  actions: [tick, startRequestAction, exchangeAction, presentForeignCodeAction],
  invariants: [singleExchange, replayRevokesTokens, revokedOnlyByAuthenticated, revokedOnlyByIssuedClient, discardedCodeHasNoUsableToken],
  reaches: [reachExchange, reachPkceExchange, reachReplayRevoked, reachForeignReplayKept],
  mutants: ["allowCodeReuse", "keepTokensOnReplay", "replayBeforeClientMatch", "discardUsedCode"],
  excluded: ["認証情報は、各クライアントの正しい値だけを選ぶ。認証の失敗は clientAuthentication で扱う。束縛した値の不一致は exchangeBinding で扱う。コードの発行までの操作は扱わない。攻撃者の redirect_uri と3つ目の code_verifier は選ばない。認可コードとアクセストークンの記録を消す操作は、モデルに含めない。記録を消した後の状態遷移は確認していない。認可コードの有効期間は2、アクセストークンの有効期間は1のため、トークンはコードの期限より長く残らない。このため、使用済みのコードの記録をコードの期限だけで消してよいとする誤りは、検出できない。この誤りと、未使用のコードの記録を消してよい時期は、評価器の単体テストで確認する"],
});

export const invalidRequest = defineScope({
  name: "invalidRequest",
  summary: "不正なリクエストの受付の判定。値の組み合わせを広く取り、深さは1とする。未登録のクライアントと redirect_uri、prompt の未知の値と併用、max_age、id_token_hint を含む",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    browsers: ["b1", "b2"],
    clients: ["c1", "c2", "cx"],
    uris: ["uri_callback", "uri_callback_slash", "uri_attacker"],
    prompts: promptTable.map(([, value]) => value),
    maxAges: [undefined, 0, 1],
    hints: [undefined, "a1", "a2"],
    verifiers: ["verifier_rfc", "verifier_a", "verifier_b"],
    scenarios: [0, 1, 2, 3],
  }),
  actions: [startRequestAction],
  invariants: [conflictRejected, invalidDestinationNotRedirected, nonePendingNever, consentRequired, hintHonored, maxAgeHonored, sessionAtIssuance],
  reaches: [reachNoRedirect, reachConflictRejected],
  mutants: ["acceptConflict", "looseRedirectMatch"],
  excluded: ["リクエストの開始の1手だけを探索する。開始後の操作と、2つ目のリクエストは扱わない"],
});

export const redirectUriMatch = defineScope({
  name: "redirectUriMatch",
  summary:
    "redirect_uri の照合。登録済みの URI との完全一致と、ネイティブクライアントのループバックでポートだけが異なる場合を許す。スキーム、ホスト、パスの違いと、web のクライアントのポートの違いは拒否する",
  values: valuesOf({
    ...base,
    clients: ["c1", "c3", "c4"],
    uris: [
      "uri_callback",
      "uri_http",
      "uri_custom",
      "uri_loopback",
      "uri_loopback_port",
      "uri_loopback_path",
      "uri_loopback_host",
      "uri_web_loopback",
      "uri_web_loopback_port",
    ],
    scenarios: [4],
  }),
  actions: [startRequestAction],
  invariants: [redirectUriAllowed, webSecureScheme, portVariesOnlyForNativeLoopback, invalidDestinationNotRedirected],
  reaches: [reachCustomScheme],
  mutants: ["webPortException", "loopbackAnyScheme", "ignoreHostDifference", "ignorePathDifference", "registerWebHttp"],
  excluded: [
    "リクエストの開始の1手だけを探索する。コードの交換は redirectUriExchange で扱う。クライアントは web (c1 と c4) とネイティブ (c3) の3個、リクエストは1個、redirect_uri は12個の代表値のうち9個を選ぶ。クエリ、userinfo、フラグメント、大文字小文字、パーセントエンコード、ホストの接尾辞、IPv6 の別表記を含む URI は代表値に無い。これらの照合は、評価器の単体テストで確認する",
  ],
});

export const redirectUriExchange = defineScope({
  name: "redirectUriExchange",
  summary:
    "ネイティブクライアントのループバックで、登録と異なるポートの redirect_uri を使って発行したコードを、同じ URI で交換できる。交換では、認可リクエストの URI とポートまで完全に一致する値だけを受け付ける",
  values: valuesOf({
    ...base,
    clients: ["c3"],
    uris: ["uri_loopback", "uri_loopback_port", "uri_custom"],
    scenarios: [4],
  }),
  actions: [startRequestAction, exchangeAction],
  invariants: [exchangeBound, singleExchange, redirectUriAllowed],
  reaches: [reachLoopbackPortExchange],
  mutants: ["exchangePortDifference"],
  excluded: [
    "クライアントはネイティブの c3 の1個、リクエストは1個、redirect_uri は3個の代表値を選ぶ。認可コードの有効期限と再提示は exchangeBinding と exchangeReplay で扱う",
  ],
});

export const clientAuthentication = defineScope({
  name: "clientAuthentication",
  summary:
    "コードの交換のクライアント認証。機密クライアントの正しい認証、認証情報の欠落、誤った client_secret、登録と異なる方法、公開クライアントの認証情報、未登録のクライアントと、認証に失敗した再提示を含む。被害者のクライアントが交換した後に、公開クライアントなど別のクライアントを名乗って再提示する場合も含む",
  values: valuesOf({
    ...base,
    clients: ["c1", "c2", "c4", "cx"],
    requests: 2,
    codes: 2,
    tokens: 2,
    uris: ["uri_callback", "uri_callback_slash", "uri_web_loopback"],
    credentials: ["none", ["basic", "secret_1"], ["basic", "secret_2"], ["post", "secret_1"], ["post", "secret_2"]],
    scenarios: [4],
  }),
  actions: [startRequestAction, exchangeAction, presentForeignCodeAction],
  invariants: [grantAuthenticated, revokedOnlyByAuthenticated, revokedOnlyByIssuedClient, replayRevokesTokens, exchangeBound, singleExchange],
  reaches: [reachPublicExchange, reachBasicExchange, reachPostExchange, reachReplayRevoked, reachForeignReplayKept],
  mutants: ["skipClientAuthentication", "ignoreClientSecret", "ignoreAuthenticationMethod", "replayBeforeAuthentication", "replayBeforeClientMatch"],
  excluded: [
    "クライアントは client_secret_basic (c1)、client_secret_post (c2)、公開 (c4)、未登録 (cx) の4個、リクエストは2個、code_verifier は1個を選ぶ。時刻は進めない。ネイティブクライアントの交換は redirectUriExchange で扱う",
  ],
});

export const pkceSettings = defineScope({
  name: "pkceSettings",
  summary:
    "PKCE を必須とする対象の設定。code_challenge の欠落、code_verifier の欠落、code_challenge の無いコードに code_verifier を付けた交換を、機密クライアントと公開クライアントで組み合わせる",
  values: valuesOf({
    ...base,
    clients: ["c1", "c4"],
    requests: 2,
    codes: 2,
    tokens: 2,
    uris: ["uri_callback", "uri_web_loopback"],
    verifiers: [undefined, "verifier_rfc", "verifier_a"],
    credentials: ["none", ["basic", "secret_1"]],
    pkce: ["PublicClients", "AllClients"],
    scenarios: [0, 4],
  }),
  actions: [startRequestAction, exchangeAction],
  invariants: [pkceEnforced, exchangeBound],
  reaches: [reachExchangeWithoutPkce, reachPkceMissing, reachPublicExchange],
  mutants: ["acceptMissingChallenge", "publicPkceOptional", "acceptMissingVerifier", "acceptPkceDowngrade"],
  excluded: [
    "クライアントは client_secret_basic (c1) と公開 (c4) の2個、リクエストは2個を選ぶ。OP の設定は開始時に決まり、途中で変わらない。認証と同意の操作は扱わない。code_challenge_method は S256 だけを選び、ほかの値は requestParameters で扱う",
  ],
});

export const idToken = defineScope({
  name: "idToken",
  summary:
    "コードの交換で作る ID Token の内容。発行者、利用者、クライアント、認証の時刻、nonce、発行時刻、有効期限が、認証リクエストと交換に対応する。2つのリクエストの nonce と利用者を取り違えない",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    clients: ["c1", "c2"],
    requests: 2,
    codes: 2,
    tokens: 2,
    maxTime: 2,
    hints: ["a1", "a2"],
    uris: ["uri_callback", "uri_callback_slash"],
    credentials: [["basic", "secret_1"], ["post", "secret_2"]],
    nonces: [undefined, "nonce_1", "nonce_2"],
    scenarios: [2],
  }),
  actions: [tick, startRequestAction, exchangeAction],
  invariants: [idTokenBound, singleExchange],
  reaches: [reachIdTokenNonce],
  mutants: ["dropNonce", "authTimeFromExchange"],
  excluded: [
    "署名と JWT の符号化は扱わない。リクエスト内の認証は選ばず、初期状態の認証だけを使う。認証の時刻をコードに記録することは maxAge などの検査範囲で確認する。code_verifier は1個、時刻は 0 から 2 までを選ぶ",
  ],
});

export const authenticationContext = defineScope({
  name: "authenticationContext",
  summary:
    "認証の時刻と ID Token の acr。認証の時刻が設定の時刻より前、同じ、後の場合を扱い、設定の時刻より後の認証にだけ設定の値を返す。返した値はメタデータの公開と食い違わない",
  values: valuesOf({
    ...base,
    browsers: ["b1", "b2"],
    maxTime: 2,
    prompts: ["", "login"],
    credentials: [["basic", "secret_1"]],
    scenarios: [1],
  }),
  actions: [tick, startRequestAction, loginAction, completeAction, exchangeAction],
  invariants: [acrMatchesLogin, acrAnnounced],
  reaches: [reachAcrReturned, reachAcrOmitted],
  mutants: ["omitAcr", "acrForOldLogin", "acrForSameSecond", "hideAcrValues", "hideAcrClaim"],
  excluded: [
    "認証の水準を設定していない場合は、単体テストで確認する。複数のアカウントとリクエストは扱わない。利用者は a1、クライアントは c1 とする。a1 は時刻 0 でログイン済みで、同意済みである。時刻は 0 から 2 まで、設定の時刻は 1 とする。同意、アカウントの選択、新規登録、取り消し、ログアウトは扱わない",
  ],
});

export const requestParameters = defineScope({
  name: "requestParameters",
  summary:
    "宛先と prompt 以外のパラメーターの検証。形式の誤りと重複、request と request_uri、response_type、scope、code_challenge_method を組み合わせる。深さは1とする",
  values: valuesOf({
    ...base,
    uris: ["uri_callback", "uri_attacker"],
    prompts: ["", "none"],
    verifiers: [undefined, "verifier_rfc"],
    pkce: ["PublicClients", "AllClients"],
    responseTypes: ["", "code", "token"],
    scopes: ["openid", "openid profile", "", "profile", "openid2 OpenID"],
    challengeMethods: ["", "plain", "S256"],
    requestObjects: ["Absent", "Request", "RequestUri"],
    malformed: [false, true],
    scenarios: [0, 1],
  }),
  actions: [startRequestAction],
  invariants: [unsupportedParametersRejected, pkceEnforced, invalidDestinationNotRedirected],
  reaches: [reachPlainRejected, reachNonOidcRejected],
  mutants: ["acceptPlain", "acceptNonOidc", "acceptMalformed", "acceptUnknownResponseType", "ignoreRequestObject"],
  excluded: [
    "リクエストの開始の1手だけを探索する。値の形式の検査と重複の検出は、HTTP の層の要求であり、HTTP の層は未実装で、DSL から設計し直すため確認していない。ここでは検出した結果だけを選ぶ。max_age と id_token_hint は選ばない",
  ],
});

export const authorizationResponses = defineScope({
  name: "authorizationResponses",
  summary: "認可エンドポイントの応答とメタデータ。操作待ち、コードの発行、リダイレクトで返す失敗、リダイレクトしない失敗と、state の有無を組み合わせる。深さは1とする",
  values: valuesOf({
    ...base,
    browsers: ["b1", "b2"],
    clients: ["c1", "cx"],
    codes: 2,
    requestSecrets: 2,
    uris: ["uri_callback", "uri_attacker"],
    prompts: ["", "none", "login", "none login", "bogus"],
    verifiers: [undefined, "verifier_rfc"],
    clientStates: [undefined, "af0ifjsldkj", "xyz ?&=%"],
    responseTypes: ["code", "token"],
    scopes: ["openid", ""],
    requestObjects: ["Absent", "Request", "RequestUri"],
    scenarios: [0, 1, 3],
  }),
  actions: [startRequestAction],
  invariants: [authorizationResponseBound, metadataConsistent, foreignResponseFixed, requestCookieMatchesRequest],
  reaches: [reachStateReturned, reachErrorWithState],
  mutants: ["dropClientState", "redirectWith307", "screenWith400", "wrongResponseIssuer", "hideIssuerSupport", "redirectUntrusted", "revealIssuedCode", "answerForeignBrowser", "hideRequestCookie", "returnCookieAfterCompletion", "returnUnmatchedCookie"],
  excluded: [
    "リクエストの開始の1手だけを探索する。操作の後の応答は authorizationScreens で扱う。クエリへの符号化は HTTP の層の要求であり、HTTP の層は未実装で、DSL から設計し直すため確認していない。access_denied と account_selection_required の応答は、ここでは選ばない",
  ],
});

export const authorizationScreens = defineScope({
  name: "authorizationScreens",
  summary: "操作の後の応答。アカウントの選択、新規登録、ログイン、同意の画面と、発行の完了の要求が、リクエストの状態と一致する",
  values: valuesOf({
    ...base,
    browsers: ["b1", "b2", "b3"],
    accounts: ["a1", "a2"],
    hints: [undefined, "a1", "a2"],
    prompts: ["", "login", "consent", "select_account", "create"],
    scenarios: [0, 1, 2],
  }),
  actions: [startRequestAction, selectAccountAction, registerAction, loginAction, consentAction, completeAction],
  invariants: [authorizationResponseBound, loginCookieMatchesSession],
  reaches: [reachSelectAccount, reachCreate, reachLogin, reachConsent],
  mutants: ["hideAccountChoices", "showLoginForCreate", "askCompletionEarly", "offerMismatchedAccounts", "suggestRequiredAccount", "acceptOtherAccountConsent", "hideLoginCookie", "returnUnrenewedCookie", "returnLoginCookieToForeignRequest"],
  excluded: [
    "max_age は選ばない。prompt=none と prompt の併用は選ばない。コードの交換、取り消し、ログアウトは扱わないため、操作の後のエラーの応答は確認していない。アカウントは2個、クライアントとリクエストは1個とし、時刻は進めない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む",
  ],
});

export const requestExpiry = defineScope({
  name: "requestExpiry",
  summary: "認可リクエストの期限。開始からログイン、同意、取り消し、発行の完了までの間に時刻が進み、操作待ち、発行済み、失敗のリクエストが期限を過ぎる",
  values: valuesOf({
    ...base,
    browsers: ["b1", "b2", "b3"],
    maxTime: 4,
    prompts: ["", "login"],
    scenarios: [0, 1],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction],
  invariants: [
    expiredRequestUnavailable, issuedBeforeRequestExpiry, requestCookieExpiresWithRequest, requestCookieMatchesRequest, loginCookieMatchesSession,
    authorizationResponseBound, operationProgresses, foreignResponseFixed, discardedRequestUnobservable,
  ],
  reaches: [reachPendingExpired, reachIssuedExpired, reachFailedExpired, reachSignedInIssuance],
  mutants: [
    "operateExpiredRequest", "cancelExpiredRequest", "completeExpiredRequest", "issueAfterRequestExpiry", "showExpiredRequest", "returnExpiredRequestCookie",
    "returnExpiredLoginCookie", "fullRequestCookieLifetime", "discardFreshRequest",
  ],
  excluded: [
    "リクエスト、アカウント、クライアントは1個、リクエストの有効期間は4、時刻は 0 から 4 までとする。このため、期限を過ぎるのは、時刻 0 に開始したリクエストだけで、期限の時刻ちょうどだけを探索する。期限より後の時刻は、評価器の単体テストで確認する。アカウントの選択と新規登録は、期限を過ぎたリクエストが拒否することだけを確認する。max_age、id_token_hint、prompt=none は選ばない。期限の異なる複数のリクエストは、評価器の単体テストで確認する。ブラウザが Max-Age を過ぎた Cookie を送らなくなることは、モデルに含めない。コードの交換は扱わない。リクエストの記録を消す操作は、モデルに含めない。消してよいと判定した記録がある場合と無い場合の応答を、到達した状態ごとに比べる。記録を消した後の状態遷移は確認していない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインは2回までである",
  ],
});

export const requestCookies = defineScope({
  name: "requestCookies",
  summary:
    "リクエストの Cookie の本数の上限。3個のリクエストの開始の間に時刻が進み、ブラウザが送る Cookie を、有効な値、一致しない値、読み取れない値、無しからリクエストごとに選ぶ",
  values: valuesOf({
    ...base,
    requests: 3,
    requestSecrets: 2,
    requestCookies: everySentCookies,
    maxTime: 4,
    prompts: ["", "login", "none login"],
    scenarios: [1],
  }),
  actions: [tick, startRequestAction],
  invariants: [
    requestCookiesWithinLimit, requestCookiesKeptWithinLimit, olderRequestCookiesRemovedFirst, retainedRequestCookiesMatchLimit,
    unusableRequestCookiesRemoved, plantedRequestCookiesHarmless,
  ],
  reaches: [reachRequestCookiesOverLimit, reachUnusableRequestCookies],
  mutants: [
    "ignoreRequestCookieLimit", "omitIssuedRequestCookie", "removeEveryRequestCookie", "removeNewerRequestCookies", "keepUnusableRequestCookies",
    "removeStartedRequestCookie", "countExpiredRequestCookies", "countFinishedRequestCookies", "countPlantedRequestCookies",
    "forgetDroppedRequestCookies",
  ],
  excluded: [
    "リクエストは3個、上限は2本、リクエストの有効期間は4、時刻は 0 から 4 までとする。アカウント、クライアント、ブラウザは1個とし、操作はリクエストの開始だけを選ぶ。期限は、時刻 0 に開始したリクエストと、時刻 1 以後に開始したリクエストの2種類になる。時刻 1 以後に開始したリクエストどうしの新旧は区別しない。3種類以上の期限、3以上の上限、4本以上の Cookie は、評価器の単体テストで確認する。送られた Cookie を調べる順序は1通りだけを探索する。順序によらず結果が同じになることも、評価器の単体テストで確認する。リクエストの Cookie の値は2種類とし、2個以上のリクエストが同じ値を持つ場合も含む。送られる Cookie は、ブラウザの状態によらずに選ぶ。削除の指示に従ったブラウザが次の開始で送る Cookie と、同時に送った開始で一時的に上限を超えることは、モデルに含めない",
  ],
});

export const tokenResponses = defineScope({
  name: "tokenResponses",
  summary:
    "トークンエンドポイントの応答。到達するコードの状態ごとに、クライアント、認証情報、code_verifier、grant_type、形式の誤り、パラメーターの欠落をすべて組み合わせて、規則を直接確かめる。認証情報の読み取り結果は、Authorization ヘッダー、本文の認証情報、本文の client_id を組み合わせて確かめる",
  values: valuesOf({
    ...base,
    clients: ["c1", "c3", "cx"],
    uris: ["uri_callback", "uri_custom"],
    verifiers: [undefined, "verifier_rfc"],
    credentials: ["none", ["basic", "secret_1"], ["post", "secret_1"], ["basic", "secret_2"]],
    maxTime: 2,
    scenarios: [4],
  }),
  actions: [tick, startRequestAction, exchangeAction],
  invariants: [tokenEndpointResponses, tokenRequestChecked, tokenClientRead, metadataConsistent],
  reaches: [reachPublicExchange, reachBasicExchange],
  mutants: ["invalidClientAs400", "dropChallenge", "cacheableTokens", "skipTokenClientAuth", "acceptAnyGrantType", "ignoreUnusableHeader", "acceptTwoAuthMethods", "ignoreUnsupportedCredentials", "acceptCombinedCredentials", "acceptClientIdMismatch", "wrongMetadataIssuer"],
  excluded: ["該当するコードの無い交換は、評価器の単体テストで確認する。JSON への書き出しと ID Token の署名は扱わない"],
});

export const accessTokenUse = defineScope({
  name: "accessTokenUse",
  summary:
    "アクセストークンの期限と失効と、UserInfo が返すクレーム。求める scope と同意、時刻の経過、コードの再提示による失効、攻撃者によるアクセストークンの入手を組み合わせる。すべての属性に値がある利用者、値が無い利用者、別の利用者の属性を渡す",
  values: valuesOf({
    ...base,
    codes: 1,
    tokens: 2,
    maxTime: 2,
    credentials: [["basic", "secret_1"]],
    scopes: ["openid", "openid profile", "openid email", "openid address phone"],
    scenarios: [1],
  }),
  actions: [tick, startRequestAction, consentAction, completeAction, exchangeAction, leakTokenAction],
  invariants: [
    disclosureLimited, userInfoClaimsPublished, foreignAttributesWithheld, bearerRequestChecked, tokenEndpointResponses, consentRequired,
    discardedTokenUnobservable, discardedCodeHasNoUsableToken,
  ],
  reaches: [reachUserInfoClaims, reachAccountMismatch, reachTokenExpired, reachStolenToken],
  mutants: ["ignoreTokenExpiry", "ignoreTokenRevocation", "releaseAllClaims", "neverExpiringToken", "grantUnrequestedScopes", "acceptQueryToken", "wrongExpiresIn", "discardFreshToken", "discardUsedCode", "answerWithOtherAccount", "hideSupportedClaim"],
  excluded: [
    "アカウント、ブラウザ、クライアント、リクエストは1個とする。アクセストークンの有効期間は1、時刻は 0 から 2 までとする。クレームの値は種類ごとに1つの代表値とし、値の違いは確認していない。属性は、すべてに値がある場合と、すべてに値が無い場合だけを渡す。一部の属性に値がある場合と、アカウントの削除は確認していない。認可コードとアクセストークンの記録を消す操作は、モデルに含めない。記録を消した後の状態遷移は確認していない。認可コードの有効期間は2、アクセストークンの有効期間は1のため、トークンはコードの期限より長く残らない。このため、使用済みのコードの記録をコードの期限だけで消してよいとする誤りは、検出できない。この誤りと、未使用のコードの記録を消してよい時期は、評価器の単体テストで確認する。HTTP の層は未実装で、DSL から設計し直す",
  ],
});

export const scopeConsent = defineScope({
  name: "scopeConsent",
  summary: "scope ごとの同意。同意した範囲と異なる scope を求める2つ目のリクエストで、もう一度同意を求める",
  values: valuesOf({
    ...base,
    browsers: ["b1", "b2", "b3"],
    requests: 2,
    codes: 2,
    scopes: ["openid", "openid profile", "openid email"],
    prompts: ["", "none"],
    scenarios: [0, 1, 3],
  }),
  actions: [startRequestAction, loginAction, consentAction, completeAction],
  invariants: [consentRequired],
  reaches: [reachScopeUpgrade, reachSignedInIssuance],
  mutants: ["ignoreScopeConsent", "skipConsentCheck"],
  excluded: ["アカウントとクライアントは1個とする。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む。時刻は進めない。一部の scope だけに同意する操作は無い"],
});

export const clientScopes = defineScope({
  name: "clientScopes",
  summary: "クライアントの登録内容による scope の制限。openid と profile だけを登録したクライアントが、登録内容に無い email を含む scope と、openid を含まない scope も求める",
  values: valuesOf({
    ...base,
    clients: ["c2"],
    uris: ["uri_callback_slash"],
    credentials: [["post", "secret_2"]],
    scopes: ["openid", "openid profile", "openid email", "profile"],
    scenarios: [1],
  }),
  actions: [startRequestAction, consentAction, completeAction, exchangeAction],
  invariants: [scopesWithinRegistration, consentRequired, tokenEndpointResponses],
  reaches: [reachUnregisteredScopeDropped, reachScopeWithoutOpenidRejected],
  mutants: ["ignoreClientScopes"],
  excluded: [
    "アカウント、ブラウザ、クライアント、リクエスト、コード、トークンは1個とする。時刻は進めない。openid が残らない要求は profile だけを選ぶ。登録内容の変更は扱わない。登録した全クライアントの scope が openid を含むことは、定数だけを読むためモデル検査では確認せず、単体テストで確認する",
  ],
});

export const stolenCode = defineScope({
  name: "stolenCode",
  summary:
    "攻撃者が認可応答を読み、コードを自分で交換する。被害者のブラウザでは、クライアントが始めたリクエストと、攻撃者が code_challenge を選んだリクエストの両方が起きる。公開クライアント、機密クライアント、攻撃者が運用するクライアントを組み合わせる",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    browsers: ["b1", "b2"],
    clients: ["c1", "c2", "c4"],
    requests: 2,
    codes: 2,
    tokens: 2,
    uris: ["uri_callback", "uri_callback_slash", "uri_web_loopback"],
    verifiers: [undefined, "verifier_rfc", "verifier_a"],
    pkce: ["PublicClients", "AllClients"],
    scenarios: [5],
  }),
  actions: [startRequestAction, leakResponseAction, attackerExchangeAction],
  invariants: [stolenCodeUseless],
  reaches: [reachAttackerExchange],
  mutants: ["stolenCodeWithoutVerifier", "stolenCodeOfAnotherClient", "stolenCodeWithoutClientAuth"],
  excluded: [
    "被害者 (a1、b1) と攻撃者 (a2、b2) はログイン済みで、同意も済んでいる。攻撃者が運用するクライアントは c2 で、攻撃者は c2 の client_secret だけを知っている。時刻は進めない。クライアントの code_verifier は漏れないとする",
  ],
});

export const codeInjection = defineScope({
  name: "codeInjection",
  summary:
    "攻撃者が知ったコードを、クライアントが応答を待つセッションに注入する。盗んだコードを攻撃者のセッションに入れる場合と、攻撃者のコードを被害者のセッションに入れる場合を、PKCE の有無と組み合わせる",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    browsers: ["b1", "b2"],
    clients: ["c1", "c4"],
    requests: 2,
    codes: 2,
    tokens: 2,
    uris: ["uri_callback", "uri_web_loopback"],
    verifiers: [undefined, "verifier_rfc", "verifier_b"],
    credentials: ["none", ["basic", "secret_1"]],
    pkce: ["PublicClients", "AllClients"],
    scenarios: [5],
  }),
  actions: [startRequestAction, leakResponseAction, injectCodeAction],
  invariants: [injectionPrevented],
  reaches: [reachInjectionWithoutPkce, reachInjectionWithChosenChallenge],
  mutants: ["injectWithoutVerifier"],
  excluded: [
    "被害者 (a1、b1) と攻撃者 (a2、b2) はログイン済みで、同意も済んでいる。クライアントは、応答を待つセッションの code_verifier と自分の認証情報で交換する。state と nonce によるクライアント側の検証は、モデルに含めない。時刻は進めない",
  ],
});

export const clientDocument = defineScope({
  name: "clientDocument",
  summary:
    "クライアントのメタデータ文書による登録と、認可リクエストの開始。正直なクライアント、自分の文書を公開する攻撃者のクライアント、登録済みのクライアント、どちらの方法でも登録できない client_id に、正しい文書、無い文書、検証に失敗する文書を組み合わせる。深さは1とする",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    browsers: ["b1", "b2"],
    clients: ["client_document", "attacker_document", "c1", "cx"],
    uris: ["uri_callback", "uri_callback_slash", "uri_attacker", "uri_http", "uri_custom", "uri_loopback", "uri_loopback_port", "uri_loopback_path", "uri_web_loopback", "uri_address"],
    prompts: ["", "none", "create", "select_account"],
    verifiers: [undefined, "verifier_rfc"],
    pkce: ["PublicClients", "AllClients"],
    scenarios: [0, 3, 6],
    documents: documentSampleNames,
  }),
  actions: [startRequestAction],
  invariants: [
    documentClientAdmitted, untrustedFailureNotRedirected, registeredDestinationKept, documentFailureScreen, discoveredClientPresented, documentSupportAnnounced, documentClientCodeBound,
    invalidDestinationNotRedirected, authorizationResponseBound, consentRequired, pkceEnforced,
  ],
  reaches: [reachDocumentRejected],
  mutants: [
    "acceptOtherClientDocument", "acceptErrorDocument", "acceptSecretInDocument", "acceptUnsupportedDocumentMethod", "preferDocument", "hideDocumentFailure", "hideClientHost",
    "hideLoopbackDestination", "hideCustomSchemeDestination", "redirectFailureToUntrusted", "hideDocumentSupport", "ignoreDocumentRedirectUri", "acceptAddressRedirectUri", "ignoreConsentSource", "recordWrongCodeSource", "rejectTemporaryFailure",
  ],
  excluded: [
    "リクエストの開始の1手だけを探索する。コードの交換は clientDocumentExchange で扱う。client_id の URL は正しい2個の代表値だけを選ぶ。登録済みの client_id は、URL でない c1 だけを選ぶ。URL の条件、URL の client_id を登録した場合、文書の読み取りの上限、IP アドレスの別表記は、評価器の単体テストで確認する。文書の取得、名前の解決、TLS、キャッシュは外側の層の要求であり、確認していない。設定は Enabled だけを選ぶ。Disabled の場合は、評価器の単体テストで確認する。設定と登録内容はモデルの定数のため、認可の開始の後に設定か登録内容が変わる場合はモデルで検査せず、評価器の単体テストで確認する。正直なクライアントの client_id を名乗る文書に、攻撃者の redirect_uri は選ばない",
  ],
});

export const clientDocumentExchange = defineScope({
  name: "clientDocumentExchange",
  summary:
    "文書で登録するクライアントのコードの交換。正直なクライアントの文書の redirect_uri が2つのリクエストの間で変わる場合と、攻撃者が自分の文書で登録したクライアントとして、盗んだコードを交換する場合を含む。登録済みの機密クライアントのコードも対象にする",
  values: valuesOf({
    ...base,
    accounts: ["a1", "a2"],
    browsers: ["b1", "b2"],
    clients: ["client_document", "attacker_document", "c1"],
    requests: 2,
    codes: 2,
    tokens: 2,
    uris: ["uri_callback", "uri_callback_slash", "uri_attacker"],
    verifiers: ["verifier_rfc", "verifier_a"],
    credentials: ["none", ["basic", "secret_1"]],
    scenarios: [6],
    documents: ["unavailable", "accepted", "moved", "attacker"],
  }),
  actions: [startRequestAction, leakResponseAction, attackerExchangeAction, exchangeAction],
  invariants: [documentClientCodeBound, grantAuthenticated, exchangeBound, stolenCodeUseless, singleExchange],
  reaches: [reachDocumentExchange, reachDocumentChangedExchange, reachAttackerDocumentExchange],
  mutants: ["ignoreDocumentRedirectUri", "acceptDocumentClientCredentials", "documentClientTakesOtherCodes", "ignoreClientBinding"],
  excluded: [
    "被害者 (a1、b1) と攻撃者 (a2、b2) はログイン済みである。正直なクライアントと c1 には2人が同意し、攻撃者のクライアントの文書には攻撃者だけが同意している。a1 は、攻撃者のクライアントの client_id に、事前の登録の出どころの同意を持つ。同意の操作は扱わない。時刻は進めない。ループバックの redirect_uri の交換は redirectUriExchange で扱う。設定と登録内容はモデルの定数のため、発行の後に設定か登録内容が変わる交換は、モデルで検査しない。登録の取り消しと、文書から登録への切り替えは、単体テストで確認する。発行の後に設定を変える交換は確認していない",
  ],
});

const twoTabs: Choices = {
  ...base,
  browsers: numbered("b", 6),
  requests: 2,
  codes: 2,
  scenarios: [0],
  tabs: ["t1", "t2"],
};

const tabActions = [openTab, receiveResponse, loginTab, consentTab, completeTab];
const promptedTabInvariants = [noStuckTab, loginPromptHonored, consentPromptHonored];

export const tabsSharingCookie = defineScope({
  name: "tabsSharingCookie",
  summary: "発行済みの Cookie があるブラウザの2つのタブ。片方のタブのログインで、もう片方のタブの次に必要な操作が変わる",
  values: valuesOf({ ...twoTabs, initialCookies: ["b1"], prompts: [""] }),
  actions: tabActions,
  invariants: [noStuckTab, consentRequired],
  reaches: [reachTabCompleted, reachTwoTabsCompleted, reachRefusedScreen],
  mutants: ["skipConsentCheck", "refusalWithoutScreen"],
  excluded: ["アカウントとクライアントは1個、タブとリクエストは2個、Cookie は発行済みの b1 だけを選ぶ。時刻は進めない。ブラウザの識別子は6個とする。Cookie の値は再利用しないため、ログインでの値の入れ替えは5回まで探索する。prompt は指定しない。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。上限を超えたときに続けられなくなるタブは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。"],
});

export const tabsWithoutCookie = defineScope({
  name: "tabsWithoutCookie",
  summary: "Cookie の無いブラウザで同時に開いた2つのタブ。認可の開始ごとに別のログイン状態の Cookie を発行し、後の応答が先の値を上書きする。リクエストごとの Cookie は、リクエストごとに残る",
  values: valuesOf({ ...twoTabs, initialCookies: [undefined], prompts: ["login consent"] }),
  actions: tabActions,
  invariants: promptedTabInvariants,
  reaches: [reachTabCompleted, reachTwoTabsCompleted, reachRefusedScreen],
  mutants: ["skipLoginPrompt", "skipConsentPrompt", "refusalWithoutScreen", "denyStartingBrowser", "sharedRequestCookie", "removeOtherTabCookies"],
  excluded: ["アカウントとクライアントは1個、タブとリクエストは2個、最初の Cookie は無い状態だけを選ぶ。時刻は進めない。ブラウザの識別子は6個とする。Cookie の値は再利用しないため、ログインでの値の入れ替えは4回まで探索する。別のタブの操作で次に必要な操作が変わらないように、prompt は login consent だけを選ぶ。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。上限を超えたときに続けられなくなるタブは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。"],
});

export const tabsControl = defineScope({
  name: "tabsControl",
  summary: "発行済みの Cookie があるブラウザの2つのタブで、どちらのリクエストも、そのリクエスト内の認証と同意を求める。2つの行き止まりの原因が無い対照",
  values: valuesOf({ ...twoTabs, initialCookies: ["b1"], prompts: ["login consent"] }),
  actions: tabActions,
  invariants: promptedTabInvariants,
  reaches: [reachTabCompleted, reachTwoTabsCompleted],
  mutants: ["denyStartingBrowser", "skipLoginPrompt", "skipConsentPrompt"],
  excluded: ["アカウントとクライアントは1個、タブとリクエストは2個、Cookie は発行済みの b1 だけを選ぶ。時刻は進めない。ブラウザの識別子は6個とする。Cookie の値は再利用しないため、ログインでの値の入れ替えは5回まで探索する。prompt は login consent だけを選ぶ。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。上限を超えたときに続けられなくなるタブは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。"],
});

const attackerAndVictim: Choices = {
  ...base,
  browsers: numbered("b", 6),
  requests: 3,
  codes: 2,
  scenarios: [0],
};

const cookieActions = [obtainCookie, authorizeWithKnownCookie, ...tabActions];
const cookieInvariants = [attackerCookieNeverSignsInVictim, consentRequired];

export const plantedCookie = defineScope({
  name: "plantedCookie",
  summary: "攻撃者が自分で発行を受けた Cookie を被害者のブラウザに植え付け、被害者がその Cookie のままログインする",
  values: valuesOf(attackerAndVictim),
  actions: [...cookieActions, plantCookie],
  invariants: cookieInvariants,
  reaches: [reachVictimSignsInWithPlantedCookie, reachTabCompleted],
  mutants: ["skipConsentCheck", "keepCookieOnLogin", "keepOldSession"],
  excluded: ["アカウントとクライアントとタブは1個、リクエストは3個とする。ブラウザの識別子は6個とし、開始で発行する値とログインで替える値に3個ずつ使う。Cookie の値は再利用しないため、ログインでの値の入れ替えは3回まで探索する。被害者はログインしておらず、最初の Cookie を持たない。攻撃者は、ログインと同意の操作を行わない。Cookie の値とそのダイジェストは区別しない。時刻は進めない。prompt は指定しない。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。攻撃者が始めたリクエストを被害者が操作することと、攻撃者が画面を送信して発行を完了することは、この範囲では扱わない。この2つは plantedRequest と plantedRequestBesideOwn で扱う。攻撃者は、開始でリクエストの Cookie を送らない。リクエストの Cookie の植え付けで、被害者の手続きの Cookie が削除の対象になることは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。"],
});

export const cookieWithoutPlanting = defineScope({
  name: "cookieWithoutPlanting",
  summary: "攻撃者と被害者がそれぞれの Cookie で認可を進め、Cookie の植え付けが起きない対照",
  values: valuesOf(attackerAndVictim),
  actions: cookieActions,
  invariants: cookieInvariants,
  reaches: [reachVictimLoginBesideAttacker, reachTabCompleted],
  mutants: ["shareBrowserIdentity", "skipConsentCheck"],
  excluded: ["アカウントとクライアントとタブは1個、リクエストは3個とする。ブラウザの識別子は6個とし、開始で発行する値とログインで替える値に3個ずつ使う。Cookie の値は再利用しないため、ログインでの値の入れ替えは3回まで探索する。被害者はログインしておらず、最初の Cookie を持たない。攻撃者は、ログインと同意の操作を行わない。Cookie の値とそのダイジェストは区別しない。時刻は進めない。prompt は指定しない。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。攻撃者が始めたリクエストを被害者が操作することと、攻撃者が画面を送信して発行を完了することは、この範囲では扱わない。この2つは plantedRequest と plantedRequestBesideOwn で扱う。攻撃者は、開始でリクエストの Cookie を送らない。リクエストの Cookie の植え付けで、被害者の手続きの Cookie が削除の対象になることは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。"],
});

const attackerOperating: Choices = {
  ...attackerAndVictim,
  accounts: ["a1", "a2"],
  requests: 1,
  codes: 1,
  scenarios: [3],
  initialCookies: [undefined, "b1"],
};

const attackerOperations = [loginAsAttacker, selectAsAttacker, consentAsAttacker, completeAsAttacker, cancelAsAttacker];
const plantedRequestActions = [...cookieActions, selectTab, ...attackerOperations, plantCookie, plantRequest];

export const plantedRequest = defineScope({
  name: "plantedRequest",
  summary: "攻撃者が、自分が始めたリクエストの Cookie と画面を被害者のブラウザに植え付け、攻撃者と被害者が同じリクエストを操作する。ログイン状態の Cookie の植え付けも組み合わせる",
  values: valuesOf({ ...attackerOperating, prompts: ["", "login", "consent", "select_account"] }),
  actions: plantedRequestActions,
  invariants: [attackerNeverReceivesVictimCode, attackerCookieNeverSignsInVictim, consentRequired],
  reaches: [reachAttackerReceivesOwnCode, reachAttackerLearnsVictimAccount, reachVictimConsentsToAttackerRequest],
  mutants: ["deliverCodeWithoutLogin", "deliverCodeThroughKeptCookie"],
  excluded: ["アカウントは2個、クライアントとタブとリクエストは1個とする。被害者がログインできるのは a1 だけ、攻撃者がログインできるのは a2 だけとする。被害者の最初の状態は、a1 でログイン済みの Cookie を持つか、ログイン状態の Cookie を持たないかのどちらかとする。Cookie を持たない場合も、どの登場人物も知らない識別子 b1 に、a1 のログインが残る。リクエストは1個のため、被害者自身の手続きが並行する場合は plantedRequestBesideOwn で扱う。ブラウザの識別子は6個とする。開始で発行する値とログインで替える値の割り当てを固定する。Cookie の値は再利用しないため、ログインでの値の入れ替えは4回まで探索する。割り当ての順序による動作の違いは確認していない。prompt は、指定なし、login、consent、select_account のどれか1つを選び、値の併用は扱わない。攻撃者が被害者のタブに開かせる画面は、攻撃者がそのリクエストで最後に受け取った画面とする。OP が、被害者のタブが開いた時点の状態で画面を決める動作は確認していない。開かせた画面が古ければ、OP は被害者の操作を拒否し、次の画面を返す。応答を待つタブには、画面を開かせない。攻撃者が操作するのは、自分が始めたリクエストだけとする。被害者が始めたリクエストの識別子と Cookie を攻撃者が知る場合は、確認していない。攻撃者は、開始でリクエストの Cookie を送らない。認可コードの行き先は、OP が応答を返したブラウザだけで判定する。被害者のブラウザからクライアントに認可コードが届いた後の経路は、検査しない。攻撃者が運用するクライアントが被害者の認可コードを受け取る場合も、検査しない。攻撃者が自分のアカウントでログインした Cookie を植え付け、被害者に攻撃者のアカウントで認可を完了させる攻撃には、不変条件を定めていない。Cookie の値とそのダイジェストは区別しない。時刻は進めないため、期限を過ぎたリクエストの操作は確認していない。id_token_hint と max_age は指定しない。開始の失敗、新規登録、ログアウト、被害者による取り消しは扱わない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。"],
});

export const plantedRequestBesideOwn = defineScope({
  name: "plantedRequestBesideOwn",
  summary: "被害者が自分で始めた認可と並行して、攻撃者が、自分が始めたリクエストの Cookie と画面を被害者のブラウザに植え付ける",
  values: valuesOf({ ...attackerOperating, requests: 2, codes: 2, attackerRequests: ["q1"], userRequests: ["q2"] }),
  actions: plantedRequestActions,
  invariants: [attackerNeverReceivesVictimCode, consentRequired],
  reaches: [reachAttackerReceivesOwnCode, reachTabCompleted],
  mutants: ["deliverCodeThroughKeptCookie"],
  excluded: ["アカウントとリクエストは2個、クライアントとタブは1個とする。被害者がログインできるのは a1 だけ、攻撃者がログインできるのは a2 だけとする。被害者の最初の状態は、a1 でログイン済みの Cookie を持つか、ログイン状態の Cookie を持たないかのどちらかとする。Cookie を持たない場合も、どの登場人物も知らない識別子 b1 に、a1 のログインが残る。状態数を抑えるため、q1 は攻撃者だけが始め、q2 は被害者だけが始めるように固定する。このため、攻撃者が2つのリクエストを使う場合と、被害者が2つのリクエストを始める場合は、この範囲では確認していない。タブは1個のため、被害者が自分の手続きの途中で攻撃者の画面を開くと、自分の手続きの画面には戻らない。ブラウザの識別子は6個とする。開始で発行する値とログインで替える値の割り当てを固定する。Cookie の値は再利用しないため、ログインでの値の入れ替えは3回まで探索する。割り当ての順序による動作の違いは確認していない。prompt は指定しない。攻撃者が知る Cookie の値が被害者のログインを指さないことは、この範囲では判定しない。plantedCookie と plantedRequest で判定する。変異 deliverCodeWithoutLogin は、prompt を指定しないとログインの画面が表示されず、認可が進まないため、plantedRequest で検出する。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。植え付けで被害者の手続きの Cookie が削除の対象になることは確認していない。攻撃者が被害者のタブに開かせる画面は、攻撃者がそのリクエストで最後に受け取った画面とする。OP が、被害者のタブが開いた時点の状態で画面を決める動作は確認していない。開かせた画面が古ければ、OP は被害者の操作を拒否し、次の画面を返す。応答を待つタブには、画面を開かせない。攻撃者が操作するのは、自分が始めたリクエストだけとする。被害者が始めたリクエストの識別子と Cookie を攻撃者が知る場合は、確認していない。攻撃者は、開始でリクエストの Cookie を送らない。認可コードの行き先は、OP が応答を返したブラウザだけで判定する。被害者のブラウザからクライアントに認可コードが届いた後の経路は、検査しない。攻撃者が運用するクライアントが被害者の認可コードを受け取る場合も、検査しない。攻撃者が自分のアカウントでログインした Cookie を植え付け、被害者に攻撃者のアカウントで認可を完了させる攻撃には、不変条件を定めていない。Cookie の値とそのダイジェストは区別しない。時刻は進めないため、期限を過ぎたリクエストの操作は確認していない。id_token_hint と max_age は指定しない。開始の失敗、新規登録、ログアウト、被害者による取り消しは扱わない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。"],
});

export const scopes = [
  promptNone, promptLogin, promptLoginHint, promptConsent, promptSelectAccount, promptCreate, promptAbsent, promptCombination,
  maxAge, maxAgeTabs, idTokenHint, maxAgeHint, concurrentRequests, foreignBrowser, foreignBrowserHint, exchangeBinding, exchangeReplay, invalidRequest,
  redirectUriMatch, redirectUriExchange, clientAuthentication, pkceSettings, idToken, authenticationContext, requestParameters, authorizationResponses, authorizationScreens, requestExpiry, requestCookies, tokenResponses,
  accessTokenUse, scopeConsent, clientScopes, stolenCode, codeInjection, clientDocument, clientDocumentExchange, tabsSharingCookie, tabsWithoutCookie, tabsControl,
  plantedCookie, cookieWithoutPlanting, plantedRequest, plantedRequestBesideOwn,
] as const;
