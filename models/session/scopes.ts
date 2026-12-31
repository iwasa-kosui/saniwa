import { bool, boolT, defineScope, int, intT, ModelDefinitionError, none, optionOf, scopeValue, setLit, some } from "../../src/dsl/core.ts";
import type { IdType } from "../../src/dsl/core.ts";
import { challengeMethodTable, promptTable, redirectRepresentatives, verifierRepresentatives } from "./abstractions.ts";
import { presentationTable } from "./client-auth.ts";
import {
  authFailureKeepsState,
  conflictRejected,
  confidentialAuthenticated,
  consentPromptHonored,
  consentRequired,
  createPromptHonored,
  exchangeBound,
  foreignBrowserDenied,
  hintHonored,
  invalidDestinationNotRedirected,
  loginPromptHonored,
  maxAgeHonored,
  maxAgeZeroAuthenticated,
  nonePendingNever,
  pkceDowngradeRejected,
  pkceMethodS256Only,
  pkceRequiredEnforced,
  portVariesOnlyForNativeLoopback,
  publicClientPkceVerified,
  reachAuthRetry,
  reachCancelled,
  reachCodeExpired,
  reachConfidentialExchange,
  reachConfidentialWithoutPkce,
  reachConflictRejected,
  reachConsent,
  reachCreate,
  reachCustomScheme,
  reachExchange,
  reachHint,
  reachHintMismatch,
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
  reachNoRedirect,
  reachPkceMethodRejected,
  reachPkceMissingRejected,
  reachPublicExchange,
  reachReplayRevoked,
  reachSelectAccount,
  reachSelectLogin,
  reachSelectLoginConsent,
  reachTwoRequests,
  redirectUriAllowed,
  replayRevokesTokens,
  selectPromptHonored,
  sessionAtIssuance,
  singleExchange,
  webSecureScheme,
} from "./invariants.ts";
import {
  AccountId,
  BrowserId,
  ChallengeMethodParam,
  ClientId,
  CodeId,
  CodeVerifier,
  Duration,
  Presentation,
  PromptParam,
  RedirectUri,
  RequestId,
  TokenId,
} from "./types.ts";
import {
  accountIds,
  browserIds,
  cancelAction,
  challengeMethodChoices,
  challengeProvidedChoices,
  clientCandidates,
  codeIds,
  completeAction,
  confidentialPkceRequired,
  consentAction,
  exchangeAction,
  hintChoices,
  loginAction,
  logoutAction,
  maxAgeChoices,
  maxTime,
  presentationChoices,
  promptChoices,
  registerAction,
  requestIds,
  scenarioChoices,
  selectAccountAction,
  startRequestAction,
  tick,
  tokenIds,
  uriChoices,
  verifierChoices,
  verifierGivenChoices,
} from "./world.ts";

type UriLabel = (typeof redirectRepresentatives)[number][0];
type VerifierLabel = (typeof verifierRepresentatives)[number][0];
type PromptValue = (typeof promptTable)[number][1];
type MethodLabel = (typeof challengeMethodTable)[number][0];
type PresentationLabel = (typeof presentationTable)[number][0];

type Choices = {
  readonly accounts: readonly string[];
  readonly browsers: readonly string[];
  readonly clients: readonly string[];
  readonly requests: number;
  readonly codes: number;
  readonly tokens: number;
  readonly maxTime: number;
  readonly maxAges: readonly (number | undefined)[];
  readonly hints: readonly (string | undefined)[];
  readonly uris: readonly UriLabel[];
  readonly prompts: readonly PromptValue[];
  readonly verifiers: readonly VerifierLabel[];
  readonly scenarios: readonly number[];
  readonly confidentialPkceRequired: boolean;
  readonly challenges: readonly boolean[];
  readonly methods: readonly (MethodLabel | undefined)[];
  readonly verifierGiven: readonly boolean[];
  readonly presentations: readonly PresentationLabel[];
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

const presentationOf = (label: PresentationLabel) => {
  const found = presentationTable.find(([l]) => l === label);
  if (found === undefined) throw new ModelDefinitionError(`認証情報の提示 ${label} がありません`);
  return found[1];
};

const durationChoice = optionOf(Duration);
const methodChoice = optionOf(ChallengeMethodParam);
const hintChoice = optionOf(AccountId);

const valuesOf = (c: Choices) => [
  scopeValue(accountIds, idSet(AccountId, c.accounts)),
  scopeValue(browserIds, idSet(BrowserId, c.browsers)),
  scopeValue(clientCandidates, idSet(ClientId, c.clients)),
  scopeValue(requestIds, idSet(RequestId, numbered("q", c.requests))),
  scopeValue(codeIds, idSet(CodeId, numbered("k", c.codes))),
  scopeValue(tokenIds, idSet(TokenId, numbered("t", c.tokens))),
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
    setLit(CodeVerifier, ...c.verifiers.map((v) => CodeVerifier.lit(concreteOf(verifierRepresentatives, v)))),
  ),
  scopeValue(scenarioChoices, setLit(intT, ...c.scenarios.map((n) => int(n)))),
  scopeValue(confidentialPkceRequired, bool(c.confidentialPkceRequired)),
  scopeValue(challengeProvidedChoices, setLit(boolT, ...c.challenges.map((b) => bool(b)))),
  scopeValue(
    challengeMethodChoices,
    setLit(
      methodChoice,
      ...c.methods.map((m) => (m === undefined ? none(ChallengeMethodParam) : some(ChallengeMethodParam.lit(concreteOf(challengeMethodTable, m))))),
    ),
  ),
  scopeValue(verifierGivenChoices, setLit(boolT, ...c.verifierGiven.map((b) => bool(b)))),
  scopeValue(presentationChoices, setLit(Presentation, ...c.presentations.map(presentationOf))),
];

const base: Choices = {
  accounts: ["a1"],
  browsers: ["b1"],
  clients: ["c1"],
  requests: 1,
  codes: 1,
  tokens: 1,
  maxTime: 0,
  maxAges: [undefined],
  hints: [undefined],
  uris: ["uri_callback"],
  prompts: [""],
  verifiers: ["verifier_rfc"],
  scenarios: [1],
  confidentialPkceRequired: true,
  challenges: [true],
  methods: ["method_s256"],
  verifierGiven: [true],
  presentations: ["absent"],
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
    prompts: ["login"],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [loginPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachLogin, reachCancelled, reachLogoutMidway],
  mutants: ["skipLoginPrompt"],
  excluded: ["max_age と id_token_hint は選ばない。id_token_hint との併用は promptLoginHint で扱う。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptLoginHint = defineScope({
  name: "promptLoginHint",
  summary: "prompt=login と id_token_hint の同時使用。ヒントのアカウントと異なるアカウントのログインと、ヒントのアカウントの再認証を含む",
  values: valuesOf({
    ...wide,
    browsers: ["b1"],
    maxTime: 2,
    hints: [undefined, "a1", "a2"],
    prompts: ["login"],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [loginPromptHonored, hintHonored, consentRequired, sessionAtIssuance],
  reaches: [reachLoginHint, reachHintMismatch],
  mutants: ["ignoreHint", "skipLoginPrompt"],
  excluded: ["max_age は選ばない。コードの交換は扱わない。ブラウザは1個、リクエストは2個、時刻は 0 から 2 までを選ぶ。他の prompt との併用は選ばない"],
});

export const promptConsent = defineScope({
  name: "promptConsent",
  summary: "prompt=consent。既存の同意があっても、そのリクエスト内で同意する。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    prompts: ["consent"],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [consentPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachConsent, reachCancelled, reachLogoutMidway],
  mutants: ["skipConsentPrompt"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptSelectAccount = defineScope({
  name: "promptSelectAccount",
  summary: "prompt=select_account。ログイン済みのアカウントを、そのリクエスト内で選択する。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    prompts: ["select_account"],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [selectPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachSelectAccount, reachCancelled, reachLogoutMidway],
  mutants: ["skipSelectPrompt"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptCreate = defineScope({
  name: "promptCreate",
  summary: "prompt=create。そのリクエスト内で新規登録し、登録したアカウントだけにコードを発行する。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    scenarios: [0, 1, 2],
    prompts: ["create"],
  }),
  actions: [tick, startRequestAction, registerAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [createPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachCreate, reachCancelled, reachLogoutMidway],
  mutants: ["skipCreate"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptAbsent = defineScope({
  name: "promptAbsent",
  summary: "prompt の指定なし。未認証なら認証し、同意が無ければ同意を求め、ログイン済みが複数なら選択を求める。操作の途中のログアウトと取り消しを含む",
  values: valuesOf({
    ...wide,
    prompts: [""],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [consentRequired, sessionAtIssuance, hintHonored],
  reaches: [reachNoPrompt, reachCancelled, reachLogoutMidway],
  mutants: ["skipConsentCheck", "ignoreLogout"],
  excluded: ["max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う"],
});

export const promptCombination = defineScope({
  name: "promptCombination",
  summary: "許される prompt の併用。login と consent、select_account と login、select_account と login と consent",
  values: valuesOf({
    ...wide,
    scenarios: [1, 2, 3],
    prompts: ["login consent", "select_account login", "select_account login consent"],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, cancelAction],
  invariants: [loginPromptHonored, consentPromptHonored, selectPromptHonored, consentRequired],
  reaches: [reachLoginConsent, reachSelectLogin, reachSelectLoginConsent],
  mutants: [],
  excluded: ["create を含む併用は扱わない。禁止された併用は invalidRequest で扱う。max_age と id_token_hint は選ばない"],
});

export const maxAge = defineScope({
  name: "maxAge",
  summary: "max_age と時刻の経過。max_age=0 は prompt=login と同じ扱いになる。ログインの後に時刻が進んでも、そのリクエスト内の認証で max_age を満たし、同意を経て発行できる",
  values: valuesOf({
    ...base,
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
  excluded: ["max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 3 まで、max_age は なし、0 秒、1 秒を選ぶ。ブラウザは1個である"],
});

export const maxAgeTabs = defineScope({
  name: "maxAgeTabs",
  summary: "同じブラウザの2つのタブが max_age=0 で、同じアカウントがそれぞれでログインする。一方のログインが認証時刻を進めても、他方のログインを無効にせず、再ログインなしで両方が発行できる",
  values: valuesOf({
    ...base,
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
  excluded: ["アカウント、ブラウザ、クライアントは1個、max_age は 0 秒だけを選ぶ。max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 2 までである"],
});

export const idTokenHint = defineScope({
  name: "idTokenHint",
  summary: "id_token_hint と複数アカウント。ヒントと異なるアカウントではコードを発行しない。max_age と時刻の経過を同時に指定する",
  values: valuesOf({
    ...wide,
    browsers: ["b1"],
    clients: ["c1"],
    uris: ["uri_callback"],
    maxAges: [undefined, 0, 1],
    hints: [undefined, "a1", "a2"],
    scenarios: [1, 2, 3],
  }),
  actions: [tick, startRequestAction, selectAccountAction, loginAction, consentAction, completeAction, logoutAction],
  invariants: [hintHonored, maxAgeHonored, maxAgeZeroAuthenticated, consentRequired, sessionAtIssuance],
  reaches: [reachHint, reachHintMismatch, reachMaxAgeHint],
  mutants: ["ignoreHint", "maxAgeZeroIgnored"],
  excluded: ["id_token_hint と他の prompt の組み合わせは選ばない。時刻は 0 から 1 までのため、max_age が 1 秒のときの期限切れは選ばない (max_age が 0 秒のときの期限切れは選ぶ)。max_age が 1 秒のときの期限切れと id_token_hint の組み合わせは maxAgeHint で扱う。ブラウザとクライアントは1個、リクエストは2個を選ぶ"],
});

export const maxAgeHint = defineScope({
  name: "maxAgeHint",
  summary: "max_age=1 と id_token_hint の同時使用と時刻の経過。max_age を超えた認証と、ヒントのアカウントと異なるアカウントのログインを組み合わせる",
  values: valuesOf({
    ...wide,
    browsers: ["b1"],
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
  excluded: ["max_age なしと max_age が 0 秒のときの id_token_hint との組み合わせは idTokenHint で扱う。id_token_hint と他の prompt の組み合わせは選ばない。ブラウザとクライアントは1個、リクエストは2個、時刻は 0 から 3 までを選ぶ"],
});

export const concurrentRequests = defineScope({
  name: "concurrentRequests",
  summary: "同じブラウザの2つのリクエストの並行。別のタブでの認証が、他のリクエストの prompt=login を満たさない",
  values: valuesOf({
    ...wide,
    prompts: ["login", ""],
    scenarios: [0, 1],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, logoutAction],
  invariants: [loginPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachTwoRequests, reachLogin],
  mutants: [],
  excluded: ["3つ以上のリクエストは扱わない。max_age と id_token_hint は選ばない"],
});

export const foreignBrowser = defineScope({
  name: "foreignBrowser",
  summary: "開始元と異なるブラウザからの操作。認証、同意、取り消しはリクエストを開始したブラウザからだけ受け付ける",
  values: valuesOf({
    ...wide,
    prompts: ["login", ""],
    scenarios: [0, 1],
  }),
  actions: [tick, startRequestAction, loginAction, consentAction, completeAction, cancelAction, logoutAction],
  invariants: [foreignBrowserDenied, loginPromptHonored, consentRequired, sessionAtIssuance],
  reaches: [reachLogin, reachCancelled],
  mutants: ["acceptForeignBrowser"],
  excluded: ["max_age と id_token_hint は選ばない。ブラウザは2個、リクエストは2個までを選ぶ"],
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
    scenarios: [1, 2],
    presentations: ["absent", "basic_ok"],
  }),
  actions: [tick, startRequestAction, exchangeAction],
  invariants: [exchangeBound, singleExchange],
  reaches: [reachExchange, reachCodeExpired],
  mutants: ["ignoreClientBinding", "ignoreRedirectBinding", "ignoreVerifier", "ignoreExpiry"],
  excluded: ["コードの発行までの操作 (認証、同意、選択) は扱わない。初期状態でログインと同意が済んでいる。攻撃者の redirect_uri は選ばない。クライアント認証は、登録した方法で照合に成功する提示 (c1) と、認証情報なしの公開クライアント (c2) だけを選び、認証の失敗は clientAuthentication で扱う。code_verifier は必ず提示する"],
});

export const exchangeReplay = defineScope({
  name: "exchangeReplay",
  summary: "コードの再提示と失効。使用済みコードの再提示を拒否し、発行済みのトークンを失効させる",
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
    scenarios: [1, 2],
    presentations: ["absent", "basic_ok"],
  }),
  actions: [tick, startRequestAction, exchangeAction],
  invariants: [singleExchange, replayRevokesTokens],
  reaches: [reachExchange, reachReplayRevoked],
  mutants: ["allowCodeReuse", "keepTokensOnReplay"],
  excluded: ["束縛した値の不一致は exchangeBinding で扱う。コードの発行までの操作は扱わない。攻撃者の redirect_uri と3つ目の code_verifier は選ばない。クライアント認証は、登録した方法で照合に成功する提示 (c1) と、認証情報なしの公開クライアント (c2) だけを選び、認証の失敗は clientAuthentication で扱う。code_verifier は必ず提示する"],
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
    "リクエストの開始の1手だけを探索する。コードの交換は redirectUriExchange で扱う。クライアントは web (c1 と c4) とネイティブ (c3) の3個、リクエストは1個、redirect_uri は11個の代表値のうち9個を選ぶ。クエリ、userinfo、フラグメント、大文字小文字、パーセントエンコード、ホストの接尾辞、IPv6 の別表記を含む URI は代表値に無い。これらの照合は、評価器の単体テストで確認する",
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
    "クライアントはネイティブの c3 の1個、リクエストは1個、redirect_uri は3個の代表値を選ぶ。認可コードの有効期限と再提示は exchangeBinding と exchangeReplay で扱う。クライアント認証は、認証情報なしの公開クライアントだけを選ぶ",
  ],
});

export const clientAuthentication = defineScope({
  name: "clientAuthentication",
  summary:
    "コードの交換でのクライアント認証。機密クライアント (client_secret_basic を既定とする c1 と、private_key_jwt を登録した c4) と公開クライアント (c2) が、登録した方法、別の方法、認証情報なし、複数の方法、照合の失敗で交換する。認証に失敗したら、コードとトークンの状態を変えず、正しい認証で同じコードを交換できる。認証に成功した別のクライアントが他のクライアントのコードを提示した場合も含む",
  values: valuesOf({
    ...base,
    accounts: ["a1"],
    clients: ["c1", "c2", "c4"],
    requests: 2,
    codes: 2,
    tokens: 2,
    uris: ["uri_callback", "uri_callback_slash", "uri_web_loopback"],
    scenarios: [5],
    presentations: ["absent", "basic_ok", "basic_bad", "post_ok", "multiple", "private_key_jwt_ok", "private_key_jwt_bad"],
  }),
  actions: [startRequestAction, exchangeAction],
  invariants: [confidentialAuthenticated, authFailureKeepsState, exchangeBound, singleExchange, replayRevokesTokens],
  reaches: [reachConfidentialExchange, reachPublicExchange, reachAuthRetry],
  mutants: ["ignoreAuthMethodMatch", "acceptConfidentialUnauthenticated", "failureConsumesCode", "failureRevokesTokens"],
  excluded: [
    "client_secret_post と client_secret_jwt の照合に失敗する提示と、client_secret_jwt の提示は選ばない。client_secret_post は、照合に成功する提示だけを選ぶ。照合の結果は、環境が成功と失敗を選ぶ。照合の正しさは外部関数の契約が担保し、モデル検査では扱わない。時刻は 0 に固定し、有効期限は扱わない。認可までの操作 (認証、同意、選択) は扱わず、初期状態でログインと同意が済んでいる。ブラウザは1個、アカウントは1個、リクエストは2個を選ぶ。code_challenge は S256 で、code_verifier は代表値1個だけを選ぶ",
  ],
});

const pkceExchangeValues = (policy: boolean) =>
  valuesOf({
    ...base,
    accounts: ["a1"],
    clients: ["c1", "c2"],
    requests: 2,
    codes: 2,
    tokens: 2,
    uris: ["uri_callback", "uri_callback_slash"],
    verifiers: ["verifier_rfc", "verifier_a"],
    scenarios: [5],
    confidentialPkceRequired: policy,
    challenges: [true, false],
    methods: ["method_s256", undefined],
    verifierGiven: [true, false],
    presentations: ["absent", "basic_ok"],
  });

const pkceExchangeExcluded =
  "code_challenge_method は S256 と省略を選び、plain と未知の方法は pkceAuthorization で扱う。クライアント認証は、登録した方法の成功と、認証情報なしを選び、失敗は clientAuthentication で扱う。時刻は 0 に固定する。有効期限と、認可までの操作 (認証、同意、選択) は扱わない。初期状態でログインと同意が済んでいる。ブラウザは1個、アカウントは1個を選ぶ";

export const pkceExchange = defineScope({
  name: "pkceExchange",
  summary:
    "機密クライアントにも PKCE を必須とする方針 (既定) でのコードの交換。公開クライアントのトークンは、すべて PKCE の検証を経る。code_challenge の無いコードは、PKCE を必須としない場合を除いて発行されず、code_challenge を持つコードの交換は code_verifier を求める",
  values: pkceExchangeValues(true),
  actions: [startRequestAction, exchangeAction],
  invariants: [publicClientPkceVerified, pkceDowngradeRejected, pkceRequiredEnforced, exchangeBound],
  reaches: [reachPublicExchange, reachConfidentialExchange],
  mutants: ["allowPublicWithoutPkce", "ignoreConfidentialPkcePolicy"],
  excluded: [pkceExchangeExcluded],
});

export const pkceExchangeOptional = defineScope({
  name: "pkceExchangeOptional",
  summary:
    "機密クライアントに PKCE を必須としない方針でのコードの交換。PKCE を使わない機密クライアントだけが、code_challenge の無いコードを交換できる。code_challenge の無いコードの交換に code_verifier が含まれていたら拒否する",
  values: pkceExchangeValues(false),
  actions: [startRequestAction, exchangeAction],
  invariants: [publicClientPkceVerified, pkceDowngradeRejected, pkceRequiredEnforced, exchangeBound],
  reaches: [reachConfidentialWithoutPkce, reachPublicExchange],
  mutants: ["skipDowngradeCheck"],
  excluded: [pkceExchangeExcluded],
});

export const pkceAuthorization = defineScope({
  name: "pkceAuthorization",
  summary:
    "認可リクエストの PKCE の検証。S256 だけを受け付け、plain、未知の方法、省略 (既定は plain)、code_challenge の無い code_challenge_method を invalid_request にする。公開クライアントと、方針が必須のときの機密クライアントに code_challenge を求める。深さは1とする",
  values: valuesOf({
    ...base,
    clients: ["c1", "c2"],
    uris: ["uri_callback", "uri_callback_slash"],
    scenarios: [5],
    challenges: [true, false],
    methods: ["method_s256", "method_plain", "method_unknown", undefined],
  }),
  actions: [startRequestAction],
  invariants: [pkceMethodS256Only, pkceRequiredEnforced],
  reaches: [reachPkceMethodRejected, reachPkceMissingRejected],
  mutants: ["acceptPlainMethod", "ignoreConfidentialPkcePolicy"],
  excluded: ["リクエストの開始の1手だけを探索する。方針は機密クライアントに PKCE を必須とする値だけを選ぶ。他の値は pkceExchangeOptional で扱う。code_challenge の値は代表値1個、コードの交換は扱わない"],
});

export const scopes = [
  promptNone, promptLogin, promptLoginHint, promptConsent, promptSelectAccount, promptCreate, promptAbsent, promptCombination,
  maxAge, maxAgeTabs, idTokenHint, maxAgeHint, concurrentRequests, foreignBrowser, exchangeBinding, exchangeReplay, invalidRequest,
  redirectUriMatch, redirectUriExchange, clientAuthentication, pkceExchange, pkceExchangeOptional, pkceAuthorization,
] as const;
