import { defineRequirement } from "../../src/dsl/core.ts";
import { oidcCore, oidcDcr, oidcPromptCreate, rfc3986, rfc6749, rfc7636, rfc8252, rfc9110, rfc9700, oidcDiscovery, rfc8414, rfc9207, owaspAsvs, rfc6265, rfc9470 } from "./documents.ts";
import { clientDocumentRequirements } from "./client-document-requirements.ts";
import { tokenRequirements } from "./token-requirements.ts";
import { corsRequirements } from "./cors-requirements.ts";

export * from "./client-document-requirements.ts";
export * from "./token-requirements.ts";
export * from "./cors-requirements.ts";

export const coreRequestValidation = defineRequirement({
  id: "oidc-core/auth-request/validate",
  title: "認可リクエストを検証する",
  document: oidcCore,
  section: "3.1.2.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation",
  keyword: "MUST",
  quote: "The Authorization Server MUST validate the request received as follows:",
  quoteVerified: true,
  subject: "OP",
  condition: "認可リクエストを受け取ったとき",
});

export const coreRequestValidationError = defineRequirement({
  id: "oidc-core/auth-request/error-response",
  title: "検証で誤りを見つけたらエラー応答を返す",
  document: oidcCore,
  section: "3.1.2.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation",
  keyword: "MUST",
  quote: "If the Authorization Server encounters any error, it MUST return an error response",
  quoteVerified: true,
  subject: "OP",
  condition: "検証中にエラーを検出したとき",
});

export const coreSubPositiveOnly = defineRequirement({
  id: "oidc-core/auth-request/sub-positive-only",
  title: "sub が指す利用者のときだけ肯定応答を返す",
  document: oidcCore,
  section: "3.1.2.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation",
  keyword: "MUST",
  quote: "the Authorization Server MUST only send a positive response if the End-User identified by that sub value",
  quoteVerified: true,
  subject: "OP",
  condition: "ID Token に対して sub が特定の値で要求されたとき",
});

export const coreSubOtherUser = defineRequirement({
  id: "oidc-core/auth-request/sub-other-user",
  title: "別の利用者のトークンを返さない",
  document: oidcCore,
  section: "3.1.2.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation",
  keyword: "MUST NOT",
  quote: "The Authorization Server MUST NOT reply with an ID Token or Access Token for a different user",
  quoteVerified: true,
  subject: "OP",
  condition: "sub を指定した要求。別の利用者に有効なセッションがあっても適用 (原文は「even if they have an active session」と読める。この句は取得結果から)",
});

export const corePromptDisplayLogin = defineRequirement({
  id: "oidc-core/prompt-login/ask",
  title: "prompt=login で再認証を求める",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "SHOULD",
  quote: "The Authorization Server SHOULD prompt the End-User for reauthentication",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=login",
});

export const corePromptDisplayConsent = defineRequirement({
  id: "oidc-core/prompt-consent/ask",
  title: "prompt=consent で同意を求める",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "SHOULD",
  quote: "The Authorization Server SHOULD prompt the End-User for consent before returning information to the Client.",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=consent",
});

export const corePromptDisplaySelectAccount = defineRequirement({
  id: "oidc-core/prompt-select-account/ask",
  title: "prompt=select_account でアカウントの選択を求める",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "SHOULD",
  quote: "The Authorization Server SHOULD prompt the End-User to select a user account.",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=select_account",
});

export const corePromptLoginCannot = defineRequirement({
  id: "oidc-core/prompt-login/error-if-cannot",
  title: "再認証できなければエラーを返す",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "If it cannot reauthenticate the End-User, it MUST return an error, typically login_required",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=login で再認証できないとき",
});

export const corePromptConsentCannot = defineRequirement({
  id: "oidc-core/prompt-consent/error-if-cannot",
  title: "同意を得られなければエラーを返す",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "If it cannot obtain consent, it MUST return an error, typically consent_required.",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=consent で同意を得られないとき",
});

export const corePromptSelectAccountCannot = defineRequirement({
  id: "oidc-core/prompt-select-account/error-if-cannot",
  title: "アカウントの選択を得られなければエラーを返す",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "it MUST return an error, typically account_selection_required.",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=select_account で利用者がアカウントを選択しなかったとき",
});

export const corePromptNone = defineRequirement({
  id: "oidc-core/prompt-none/no-ui",
  title: "prompt=none では認証と同意の画面を表示しない",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST NOT",
  quote: "The Authorization Server MUST NOT display any authentication or consent user interface pages",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=none",
});

export const corePromptNoneErrorSentence = defineRequirement({
  id: "oidc-core/prompt-none/error-sentence",
  title: "prompt=none で未認証ならエラーを返す (受動態の記述)",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "語なし",
  quote: "An error is returned if an End-User is not already authenticated or the Client does not have pre-configured",
  quoteVerified: true,
  subject: "明示なし",
  condition: "prompt=none",
});

export const coreNoneCombination = defineRequirement({
  id: "oidc-core/prompt-none/combination-error",
  title: "none と他の値を併用したらエラーにする",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "語なし",
  quote: "If this parameter contains none with any other value, an error is returned",
  quoteVerified: true,
  subject: "明示なし",
  condition: "prompt に none と他の値を併用したとき",
});

export const corePromptUnknownValue = defineRequirement({
  id: "oidc-core/prompt/unknown-value",
  title: "理解できない prompt の値はエラーか無視にする",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MAY",
  quote: "If an OP receives a prompt value outside the set defined above that it does not understand, it MAY return",
  quoteVerified: true,
  subject: "OP",
  condition: "未定義の prompt 値を受け取ったとき",
});

export const coreErrorsMay = defineRequirement({
  id: "oidc-core/error-code/none-may-return",
  title: "prompt=none で完了できないときにエラーコードを返してよい",
  document: oidcCore,
  section: "3.1.2.6",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthError",
  keyword: "MAY",
  quote: "This error MAY be returned when the prompt parameter value in the Authentication Request is none",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=none で、画面表示なしには完了できないとき。interaction_required、login_required、account_selection_required、consent_required の各定義に同じ文がある",
});

export const coreErrorsAccountSelectionRequired = defineRequirement({
  id: "oidc-core/error-code/account-selection-required",
  title: "利用者はアカウントを選択する必要がある",
  document: oidcCore,
  section: "3.1.2.6",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthError",
  keyword: "REQUIRED",
  quote: "The End-User is REQUIRED to select a session at the Authorization Server",
  quoteVerified: true,
  subject: "利用者",
  condition: "account_selection_required の定義",
});

export const coreErrorsAccountSelectionMay = defineRequirement({
  id: "oidc-core/error-code/account-selection-multiple-accounts",
  title: "利用者が複数のアカウントで認証済みのことがある",
  document: oidcCore,
  section: "3.1.2.6",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthError",
  keyword: "MAY",
  quote: "The End-User MAY be authenticated at the Authorization Server with different associated accounts, but the",
  quoteVerified: true,
  subject: "利用者",
  condition: "account_selection_required の定義",
});

export const coreMaxAge = defineRequirement({
  id: "oidc-core/max-age/reauthenticate",
  title: "max_age を超えたら再認証を試みる",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "If the elapsed time is greater than this value, the OP MUST attempt to actively re-authenticate the End-User",
  quoteVerified: true,
  subject: "OP",
  condition: "max_age を指定され、前回の能動的な認証からの経過時間がその値を超えるとき",
});

export const coreMaxAgeAuthTime = defineRequirement({
  id: "oidc-core/max-age/auth-time-claim",
  title: "max_age を使うとき ID Token に auth_time を含める",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "When max_age is used, the ID Token returned MUST include an auth_time Claim Value",
  quoteVerified: true,
  subject: "OP",
  condition: "max_age を使うとき",
});

export const coreMaxAgeZero = defineRequirement({
  id: "oidc-core/max-age/zero-is-login",
  title: "max_age=0 は prompt=login と同等",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "語なし",
  quote: "Note that max_age=0 is equivalent to prompt=login",
  quoteVerified: true,
  subject: "明示なし",
  condition: "max_age=0",
});

export const coreHint = defineRequirement({
  id: "oidc-core/id-token-hint/error-if-other-user",
  title: "id_token_hint の利用者でなければエラーを返す",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "then the Authorization Server returns a positive response; otherwise, it MUST return an error, such as login_required.",
  quoteVerified: true,
  subject: "OP",
  condition: "id_token_hint の利用者が、すでにログイン済みでも、このリクエストでログインしたのでもないとき",
});

export const corePromptLogin = defineRequirement({
  id: "oidc-core/authenticate/prompt-login-always",
  title: "prompt=login は認証済みでも再認証する",
  document: oidcCore,
  section: "3.1.2.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#Authenticates",
  keyword: "MUST",
  quote: "the Authorization Server MUST reauthenticate the End-User even if the End-User is already authenticated",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=login",
});

export const coreAuthenticateCases = defineRequirement({
  id: "oidc-core/authenticate/attempt-cases",
  title: "未認証か prompt=login のとき認証を試みる",
  document: oidcCore,
  section: "3.1.2.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#Authenticates",
  keyword: "MUST",
  quote: "The Authorization Server MUST attempt to Authenticate the End-User in the following cases",
  quoteVerified: true,
  subject: "OP",
  condition: "リスト項目の場合 (利用者が未認証、または prompt=login)",
});

export const corePromptNoneError = defineRequirement({
  id: "oidc-core/authenticate/prompt-none-error",
  title: "prompt=none で認証できなければエラーを返す",
  document: oidcCore,
  section: "3.1.2.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#Authenticates",
  keyword: "MUST",
  quote: "MUST return an error if an End-User is not already Authenticated or could not be silently Authenticated",
  quoteVerified: true,
  subject: "OP",
  condition: "prompt=none",
});

export const corePromptNoneNoInteraction = defineRequirement({
  id: "oidc-core/authenticate/prompt-none-no-interaction",
  title: "prompt=none では利用者と対話しない",
  document: oidcCore,
  section: "3.1.2.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#Authenticates",
  keyword: "MUST NOT",
  quote: "The Authorization Server MUST NOT interact with the End-User in the following case:",
  quoteVerified: true,
  subject: "OP",
  condition: "リスト項目の場合 (prompt=none)",
});

export const coreTokenValidation = defineRequirement({
  id: "oidc-core/token-request/validate",
  title: "トークンリクエストを検証する",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "MUST",
  quote: "The Authorization Server MUST validate the Token Request as follows:",
  quoteVerified: true,
  subject: "OP",
  condition: "トークンリクエストを受け取ったとき",
});

export const registrationCreate = defineRequirement({
  id: "oidc-prompt-create/prompt-create/client-may-request",
  title: "クライアントは prompt=create で登録画面を要求してよい",
  document: oidcPromptCreate,
  section: "4",
  url: "https://openid.net/specs/openid-connect-prompt-create-1_0.html#name-prompt-parameter",
  keyword: "MAY",
  quote: "a client MAY indicate that the desired user experience is for the user to immediately see the user account creation UI",
  quoteVerified: true,
  subject: "RP",
  condition: "OP への認可リクエストで",
});

export const registrationCreateCombination = defineRequirement({
  id: "oidc-prompt-create/prompt-create/no-combination",
  title: "create を他の値と併用しないことが推奨される",
  document: oidcPromptCreate,
  section: "4",
  url: "https://openid.net/specs/openid-connect-prompt-create-1_0.html#name-prompt-parameter",
  keyword: "RECOMMENDED",
  quote: "it is RECOMMENDED that create not be combined with any other values.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "create と他の prompt 値を併用するとき",
});

export const rfcRedirectErrorNoRedirect = defineRequirement({
  id: "rfc6749/redirect-error/no-automatic-redirect",
  title: "不正な宛先へ自動でリダイレクトしない",
  document: rfc6749,
  section: "4.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1",
  keyword: "MUST NOT",
  quote: "the authorization server SHOULD inform the resource owner of the error and MUST NOT automatically redirect",
  quoteVerified: true,
  subject: "OP",
  condition: "redirect_uri が欠落・不正・不一致のとき、または client_id が欠落・不正のとき",
});

export const rfcRedirectErrorInform = defineRequirement({
  id: "rfc6749/redirect-error/inform-owner",
  title: "宛先の誤りを資源所有者に知らせる",
  document: rfc6749,
  section: "4.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1",
  keyword: "SHOULD",
  quote: "the authorization server SHOULD inform the resource owner of the error and MUST NOT automatically redirect",
  quoteVerified: true,
  subject: "OP",
  condition: "同上",
});

export const rfcErrorCodes = defineRequirement({
  id: "rfc6749/error-response/error-code",
  title: "エラー応答に error コードを含める",
  document: rfc6749,
  section: "4.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1",
  keyword: "REQUIRED",
  quote: "REQUIRED. A single ASCII [USASCII] error code from the following:",
  quoteVerified: true,
  subject: "明示なし",
  condition: "エラーレスポンスの error パラメーター",
});

export const rfcInvalidRequest = defineRequirement({
  id: "rfc6749/error-response/invalid-request",
  title: "invalid_request の定義",
  document: rfc6749,
  section: "4.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1",
  keyword: "語なし",
  quote: "The request is missing a required parameter, includes an invalid parameter value,",
  quoteVerified: true,
  subject: "明示なし",
  condition: "invalid_request の定義",
});

export const rfcAccessDenied = defineRequirement({
  id: "rfc6749/error-response/access-denied",
  title: "access_denied の定義",
  document: rfc6749,
  section: "4.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1",
  keyword: "語なし",
  quote: "The resource owner or authorization server denied the request.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "access_denied の定義",
});

export const rfcCodeReuse = defineRequirement({
  id: "rfc6749/code/reuse-denied",
  title: "使用済みの認可コードを拒否する",
  document: rfc6749,
  section: "4.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2",
  keyword: "MUST",
  quote: "If an authorization code is used more than once, the authorization server MUST deny the request",
  quoteVerified: true,
  subject: "OP",
  condition: "認可コードが2回以上使われたとき",
});

export const rfcCodeRevoke = defineRequirement({
  id: "rfc6749/code/revoke-tokens-on-reuse",
  title: "再提示されたコードのトークンを失効させる",
  document: rfc6749,
  section: "4.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2",
  keyword: "SHOULD",
  quote: "the authorization server MUST deny the request and SHOULD revoke (when possible) all tokens previously issued",
  quoteVerified: true,
  subject: "OP",
  condition: "認可コードが2回以上使われたとき。可能な場合 (when possible)",
});

export const rfcExchangeLeadIn = defineRequirement({
  id: "rfc6749/token-request/lead-in",
  title: "アクセストークンリクエストで次の項目を行う (リスト冒頭)",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "MUST",
  quote: "The authorization server MUST:",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンリクエストを受け取ったとき",
});

export const rfcExchangeClientId = defineRequirement({
  id: "rfc6749/token-request/client-id-match",
  title: "コードの発行先の client_id を確認する",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "語なし",
  quote: "ensure that the authorization code was issued to the authenticated confidential client, or if the client is public, ensure that the code was issued to \"client_id\" in the request",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンリクエストを受け取ったとき。リスト項目",
  leadIn: rfcExchangeLeadIn,
});

export const rfcExchangeRedirectUri = defineRequirement({
  id: "rfc6749/token-request/redirect-uri-match",
  title: "redirect_uri が認可リクエストの値と一致することを確認する",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "語なし",
  quote: "ensure that the \"redirect_uri\" parameter is present if the \"redirect_uri\" parameter was included in the initial authorization request as described in Section 4.1.1, and if included ensure that their values are identical",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンリクエストを受け取ったとき。リスト項目",
  leadIn: rfcExchangeLeadIn,
});

export const rfcRedirectFragment = defineRequirement({
  id: "rfc6749/redirect-endpoint/no-fragment",
  title: "リダイレクトエンドポイントにフラグメントを含めない",
  document: rfc6749,
  section: "3.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2",
  keyword: "MUST NOT",
  quote: "The endpoint URI MUST NOT include a fragment component.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "なし",
});

export const rfcRedirectTls = defineRequirement({
  id: "rfc6749/redirect-endpoint/tls",
  title: "リダイレクトエンドポイントに TLS を求める",
  document: rfc6749,
  section: "3.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2.1",
  keyword: "SHOULD",
  quote: "The redirection endpoint SHOULD require the use of TLS as described in Section 1.6",
  quoteVerified: true,
  subject: "明示なし",
  condition: "response type が \"code\" か \"token\" のとき、または、リダイレクトが機微な認証情報を開かれたネットワーク上で送るとき",
});

export const rfcRedirectTlsWarn = defineRequirement({
  id: "rfc6749/redirect-endpoint/warn-without-tls",
  title: "TLS が無ければリダイレクトの前に警告する",
  document: rfc6749,
  section: "3.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2.1",
  keyword: "SHOULD",
  quote: "If TLS is not available, the authorization server SHOULD warn the resource owner about the insecure endpoint",
  quoteVerified: true,
  subject: "OP",
  condition: "TLS を使えないとき。リダイレクトの前に警告する",
});

export const rfcRegistrationRequired = defineRequirement({
  id: "rfc6749/redirect-endpoint/registration-required",
  title: "公開クライアントなどにリダイレクトエンドポイントの登録を求める",
  document: rfc6749,
  section: "3.1.2.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2.2",
  keyword: "MUST",
  quote: "The authorization server MUST require the following clients to register their redirection endpoint",
  quoteVerified: true,
  subject: "OP",
  condition: "public client と、implicit を使う confidential client",
});

export const pkceBinding = defineRequirement({
  id: "rfc7636/code-challenge/bind-to-code",
  title: "code_challenge を認可コードに紐づける",
  document: rfc7636,
  section: "4.4",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4",
  keyword: "MUST",
  quote: "it MUST associate the \"code_challenge\" and \"code_challenge_method\" values with the authorization code",
  quoteVerified: true,
  subject: "OP",
  condition: "認可レスポンスで認可コードを発行するとき",
});

export const pkceBindingNoExpose = defineRequirement({
  id: "rfc7636/code-challenge/no-expose",
  title: "code_challenge を他者が取り出せる形で含めない",
  document: rfc7636,
  section: "4.4",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4",
  keyword: "MUST NOT",
  quote: "The server MUST NOT include the \"code_challenge\" value in client requests in a form that other entities can extract",
  quoteVerified: true,
  subject: "OP",
  condition: "なし",
});

export const pkceVerify = defineRequirement({
  id: "rfc7636/verify/invalid-grant",
  title: "code_verifier が一致しなければ invalid_grant を返す",
  document: rfc7636,
  section: "4.6",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6",
  keyword: "MUST",
  quote: "an error response indicating \"invalid_grant\" as described in Section 5.2 of [RFC6749] MUST be returned",
  quoteVerified: true,
  subject: "OP",
  condition: "code_verifier から計算した値が、保持した code_challenge と等しくないとき",
});

export const pkceVerifyContinue = defineRequirement({
  id: "rfc7636/verify/continue",
  title: "一致すれば通常どおり処理を続ける",
  document: rfc7636,
  section: "4.6",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6",
  keyword: "MUST",
  quote: "If the values are equal, the token endpoint MUST continue processing as normal",
  quoteVerified: true,
  subject: "OP",
  condition: "値が等しいとき",
});

export const pkceS256 = defineRequirement({
  id: "rfc7636/s256/definition",
  title: "S256 の code_challenge の計算式",
  document: rfc7636,
  section: "4.2",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2",
  keyword: "語なし",
  quote: "code_challenge = BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))",
  quoteVerified: true,
  subject: "明示なし",
  condition: "code_challenge_method が S256 のとき",
});

export const pkceS256Required = defineRequirement({
  id: "rfc7636/s256/client-must-use",
  title: "クライアントは S256 を使える限り S256 を使う",
  document: rfc7636,
  section: "4.2",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2",
  keyword: "MUST",
  quote: "If the client is capable of using \"S256\", it MUST use \"S256\"",
  quoteVerified: true,
  subject: "RP",
  condition: "S256 を使えるとき",
});

export const pkceVerifierFormat = defineRequirement({
  id: "rfc7636/code-verifier/format",
  title: "code_verifier は43から128文字の unreserved 文字",
  document: rfc7636,
  section: "4.1",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.1",
  keyword: "語なし",
  quote: "with a minimum length of 43 characters and a maximum length of 128 characters",
  quoteVerified: true,
  subject: "明示なし",
  condition: "なし",
});

export const pkceVerifierEntropy = defineRequirement({
  id: "rfc7636/code-verifier/entropy",
  title: "code_verifier に十分なエントロピーを持たせる",
  document: rfc7636,
  section: "4.1",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.1",
  keyword: "SHOULD",
  quote: "The code verifier SHOULD have enough entropy to make it impractical to guess the value",
  quoteVerified: true,
  subject: "RP",
  condition: "なし (NOTE 内)",
});

export const rfc9700RedirectExact = defineRequirement({
  id: "rfc9700/redirect-uri/exact-match",
  title: "redirect_uri を文字列の完全一致で比較する",
  document: rfc9700,
  section: "2.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1",
  keyword: "MUST",
  quote: "authorization servers MUST utilize exact string matching except for port numbers in localhost redirection URIs",
  quoteVerified: true,
  subject: "OP",
  condition: "クライアントの redirection URI を登録済みの URI と比較するとき。例外はネイティブアプリの localhost URI のポート番号 (4.1.3 を参照)",
});

export const rfc9700NoUnencrypted = defineRequirement({
  id: "rfc9700/authorization-response/no-unencrypted",
  title: "認可レスポンスを暗号化なしの接続で送らない",
  document: rfc9700,
  section: "2.6",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.6",
  keyword: "MUST NOT",
  quote: "Authorization responses MUST NOT be transmitted over unencrypted network connections.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "なし",
});

export const rfc9700NoHttpRedirect = defineRequirement({
  id: "rfc9700/redirect-uri/no-http",
  title: "http スキームの redirect_uri を許さない",
  document: rfc9700,
  section: "2.6",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.6",
  keyword: "MUST NOT",
  quote: "authorization servers MUST NOT allow redirection URIs that use the http scheme except for native clients",
  quoteVerified: true,
  subject: "OP",
  condition: "http スキームの redirection URI。例外は loopback interface redirection を使うネイティブクライアント (RFC 8252 の 7.3)",
});

export const rfc9700ExactEqual = defineRequirement({
  id: "rfc9700/redirect-uri/exact-equal",
  title: "登録済みの URI と認可リクエストの URI が等しいことを確認する",
  document: rfc9700,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.1.3",
  keyword: "MUST",
  quote: "the authorization server MUST ensure that the two URIs are equal",
  quoteVerified: true,
  subject: "OP",
  condition: "登録済み URI と認可リクエストの URI の比較",
});

export const coreRedirectUriRequired = defineRequirement({
  id: "oidc-core/redirect-uri/required",
  title: "認可リクエストに redirect_uri を含める",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "REQUIRED",
  quote: "REQUIRED. Redirection URI to which the response will be sent.",
  quoteVerified: true,
  subject: "RP",
  condition: "認可リクエストの redirect_uri パラメーター",
});

export const coreRedirectUriExact = defineRequirement({
  id: "oidc-core/redirect-uri/exact-match",
  title: "redirect_uri は登録値のいずれかと完全に一致させる",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "This URI MUST exactly match one of the Redirection URI values for the Client pre-registered at the OpenID Provider",
  quoteVerified: true,
  subject: "明示なし",
  condition: "なし。文は『with the matching performed as described in Section 6.2.1 of [RFC3986] (Simple String Comparison)』と続くと見られる (この続きは未照合)",
});

export const coreRedirectUriHttps = defineRequirement({
  id: "oidc-core/redirect-uri/https",
  title: "認可コードフローでは https スキームを使う",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "SHOULD",
  quote: "When using this flow, the Redirection URI SHOULD use the https scheme",
  quoteVerified: true,
  subject: "明示なし",
  condition: "Authorization Code Flow (原文は「When using this flow」)",
});

export const rfcCodeExpire = defineRequirement({
  id: "rfc6749/code/expire-shortly",
  title: "認可コードを発行後まもなく失効させる",
  document: rfc6749,
  section: "4.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2",
  keyword: "MUST",
  quote: "The authorization code MUST expire shortly after it is issued to mitigate the risk of leaks.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "認可コードを発行したとき",
});

export const rfcCodeLifetime = defineRequirement({
  id: "rfc6749/code/max-lifetime",
  title: "認可コードの有効期間は最長10分を推奨する",
  document: rfc6749,
  section: "4.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2",
  keyword: "RECOMMENDED",
  quote: "A maximum authorization code lifetime of 10 minutes is RECOMMENDED.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "認可コードの有効期間",
});

export const rfcCodeBound = defineRequirement({
  id: "rfc6749/code/bound-to-client-and-redirect",
  title: "認可コードはクライアント識別子とリダイレクト URI に束縛される",
  document: rfc6749,
  section: "4.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2",
  keyword: "語なし",
  quote: "The authorization code is bound to the client identifier and redirection URI.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "認可コード",
});

export const rfcTokenClientAuth = defineRequirement({
  id: "rfc6749/token-endpoint/client-authenticate",
  title: "機密クライアントなどはトークンエンドポイントで認証する",
  document: rfc6749,
  section: "3.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.2.1",
  keyword: "MUST",
  quote: "Confidential clients or other clients issued client credentials MUST authenticate with the authorization server as",
  quoteVerified: true,
  subject: "RP",
  condition: "機密クライアント、またはクライアント認証情報を発行されたクライアントが、トークンエンドポイントへリクエストするとき",
});

export const rfcExchangeRequireClientAuth = defineRequirement({
  id: "rfc6749/token-request/require-client-auth",
  title: "機密クライアントなどにクライアント認証を求める",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "語なし",
  quote: "require client authentication for confidential clients or for any client that was issued client credentials",
  quoteVerified: true,
  subject: "OP",
  condition: "機密クライアント、または認証情報を発行されたクライアント。リスト項目 (1 つ目)",
  leadIn: rfcExchangeLeadIn,
});

export const rfcExchangeAuthenticateClient = defineRequirement({
  id: "rfc6749/token-request/authenticate-client",
  title: "クライアント認証が含まれていれば認証する",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "語なし",
  quote: "authenticate the client if client authentication is included,",
  quoteVerified: true,
  subject: "OP",
  condition: "クライアント認証が含まれているとき。リスト項目 (2 つ目)",
  leadIn: rfcExchangeLeadIn,
});

export const rfcExchangeCodeValid = defineRequirement({
  id: "rfc6749/token-request/code-valid",
  title: "認可コードが有効であることを確認する",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "語なし",
  quote: "verify that the authorization code is valid, and",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンリクエストを受け取ったとき。リスト項目 (4 つ目)",
  leadIn: rfcExchangeLeadIn,
});

export const rfcInvalidClient = defineRequirement({
  id: "rfc6749/token-error/invalid-client",
  title: "invalid_client の定義",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "語なし",
  quote: "Client authentication failed (e.g., unknown client, no client authentication included, or unsupported authentication method).",
  quoteVerified: true,
  subject: "明示なし",
  condition: "invalid_client の定義",
});

export const rfcInvalidClient401May = defineRequirement({
  id: "rfc6749/token-error/invalid-client-401-may",
  title: "invalid_client で HTTP 401 を返してよい",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "MAY",
  quote: "The authorization server MAY return an HTTP 401 (Unauthorized) status code to indicate",
  quoteVerified: true,
  subject: "OP",
  condition: "invalid_client のとき",
});

export const rfcInvalidClient401Must = defineRequirement({
  id: "rfc6749/token-error/invalid-client-401-must",
  title: "Authorization ヘッダーで認証を試みたクライアントに HTTP 401 を返す",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "MUST",
  quote: "the authorization server MUST respond with an HTTP 401 (Unauthorized) status code",
  quoteVerified: true,
  subject: "OP",
  condition: "invalid_client で、クライアントが Authorization リクエストヘッダーフィールドで認証を試みたとき",
});

export const rfcInvalidClientChallenge = defineRequirement({
  id: "rfc6749/token-error/invalid-client-challenge",
  title: "Authorization ヘッダーで認証を試みたクライアントに、使った方式に合う WWW-Authenticate を返す",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "MUST",
  quote: 'include the "WWW-Authenticate" response header field matching the authentication scheme used by the client.',
  quoteVerified: true,
  subject: "OP",
  condition: "invalid_client で、クライアントが Authorization リクエストヘッダーフィールドで認証を試みたとき",
});

export const rfcInvalidGrant = defineRequirement({
  id: "rfc6749/token-error/invalid-grant",
  title: "invalid_grant の定義",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "語なし",
  quote: "is invalid, expired, revoked, does not match the redirection URI used in the authorization request,",
  quoteVerified: true,
  subject: "明示なし",
  condition: "invalid_grant の定義",
});

export const coreTokenValidationClientAuth = defineRequirement({
  id: "oidc-core/token-request/client-auth",
  title: "クライアント認証情報を発行されたクライアントを認証する",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "語なし",
  quote: "Authenticate the Client if it was issued Client Credentials or if it uses another Client Authentication method",
  quoteVerified: true,
  subject: "OP",
  condition: "クライアント認証情報を発行されたとき、または別のクライアント認証の方法を使うとき。リスト項目 (1 つ目)",
  leadIn: coreTokenValidation,
});

export const coreTokenValidationCodeIssuedToClient = defineRequirement({
  id: "oidc-core/token-request/code-issued-to-client",
  title: "認可コードが認証されたクライアントに発行されたことを確認する",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "語なし",
  quote: "Ensure the Authorization Code was issued to the authenticated Client.",
  quoteVerified: true,
  subject: "OP",
  condition: "リスト項目 (2 つ目)",
  leadIn: coreTokenValidation,
});

export const coreTokenValidationCodeValid = defineRequirement({
  id: "oidc-core/token-request/code-valid",
  title: "認可コードが有効であることを確認する",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "語なし",
  quote: "Verify that the Authorization Code is valid.",
  quoteVerified: true,
  subject: "OP",
  condition: "リスト項目 (3 つ目)",
  leadIn: coreTokenValidation,
});

export const coreTokenValidationCodeUnused = defineRequirement({
  id: "oidc-core/token-request/code-unused",
  title: "可能なら認可コードが以前に使われていないことを確認する",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "語なし",
  quote: "If possible, verify that the Authorization Code has not been previously used.",
  quoteVerified: true,
  subject: "OP",
  condition: "可能な場合 (If possible)。リスト項目 (4 つ目)",
  leadIn: coreTokenValidation,
});

export const coreTokenValidationRedirectUri = defineRequirement({
  id: "oidc-core/token-request/redirect-uri",
  title: "redirect_uri が認可リクエストの値と同一であることを確認する",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "語なし",
  quote: "Ensure that the redirect_uri parameter value is identical to the redirect_uri parameter value",
  quoteVerified: true,
  subject: "OP",
  condition: "リスト項目 (5 つ目)",
  leadIn: coreTokenValidation,
});

export const coreTokenValidationRedirectUriOmitted = defineRequirement({
  id: "oidc-core/token-request/redirect-uri-omitted",
  title: "redirect_uri が未指定のときはエラーにしても続行してもよい",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "MAY",
  quote: "the Authorization Server MAY return an error (since the Client should have included the parameter)",
  quoteVerified: true,
  subject: "OP",
  condition: "redirect_uri が未指定で、登録された redirect_uri が 1 つだけのとき",
});

export const coreTokenValidationOidcRequest = defineRequirement({
  id: "oidc-core/token-request/oidc-request",
  title: "認可コードが OpenID Connect の認証リクエストに対して発行されたことを確認する",
  document: oidcCore,
  section: "3.1.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation",
  keyword: "語なし",
  quote: "Verify that the Authorization Code used was issued in response to an OpenID Connect Authentication Request",
  quoteVerified: true,
  subject: "OP",
  condition: "リスト項目 (6 つ目)",
  leadIn: coreTokenValidation,
});

export const coreTokenRequestClientAuth = defineRequirement({
  id: "oidc-core/token-request/client-must-authenticate",
  title: "機密クライアントはトークンエンドポイントで認証する",
  document: oidcCore,
  section: "3.1.3.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenRequest",
  keyword: "MUST",
  quote: "If the Client is a Confidential Client, then it MUST authenticate to the Token Endpoint using the authentication method",
  quoteVerified: true,
  subject: "RP",
  condition: "クライアントが Confidential Client のとき",
});

export const pkceMethodDefault = defineRequirement({
  id: "rfc7636/code-challenge-method/default",
  title: "code_challenge_method は省略でき、既定は plain",
  document: rfc7636,
  section: "4.3",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.3",
  keyword: "OPTIONAL",
  quote: "OPTIONAL, defaults to \"plain\" if not present in the request.",
  quoteVerified: true,
  subject: "RP",
  condition: "code_challenge_method パラメーター (認可リクエスト)",
});

export const pkceChallengeRequired = defineRequirement({
  id: "rfc7636/code-challenge/required",
  title: "認可リクエストに code_challenge を含める",
  document: rfc7636,
  section: "4.3",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.3",
  keyword: "REQUIRED",
  quote: "REQUIRED. Code challenge.",
  quoteVerified: true,
  subject: "RP",
  condition: "code_challenge パラメーター (認可リクエスト)",
});

export const pkceMissingChallenge = defineRequirement({
  id: "rfc7636/code-challenge/missing-error",
  title: "PKCE を要求するときに code_challenge が無ければ invalid_request を返す",
  document: rfc7636,
  section: "4.4.1",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4.1",
  keyword: "MUST",
  quote: "the authorization endpoint MUST return the authorization error response with the \"error\" value set to \"invalid_request\".",
  quoteVerified: true,
  subject: "OP",
  condition: "サーバーが公開クライアントに PKCE を要求し、クライアントがリクエストに code_challenge を送らなかったとき",
});

export const pkceUnsupportedTransform = defineRequirement({
  id: "rfc7636/code-challenge-method/unsupported-error",
  title: "対応しない変換方法には invalid_request を返す",
  document: rfc7636,
  section: "4.4.1",
  url: "https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4.1",
  keyword: "MUST",
  quote: "the authorization endpoint MUST return the authorization error response with \"error\" value set to \"invalid_request\".",
  quoteVerified: true,
  subject: "OP",
  condition: "PKCE に対応するサーバーが、要求された変換方法に対応しないとき",
});

export const rfc9700PortException = defineRequirement({
  id: "rfc9700/redirect-uri/localhost-port",
  title: "ネイティブアプリの localhost の URI は、可変のポート番号を許す",
  document: rfc9700,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.1.3",
  keyword: "MUST",
  quote: "the authorization server MUST allow variable port numbers as described in Section 7.3",
  quoteVerified: true,
  subject: "OP",
  condition: "ネイティブアプリが localhost の URI を使うとき",
});

export const rfc8252PrivateUseScheme = defineRequirement({
  id: "rfc8252/private-use-scheme/reverse-domain",
  title: "独自スキームは、管理するドメイン名を逆順にしたものにする",
  document: rfc8252,
  section: "7.1",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-7.1",
  keyword: "MUST",
  quote: "apps MUST use a URI scheme based on a domain name under their control, expressed in reverse order",
  quoteVerified: true,
  subject: "RP",
  condition: "アプリに対応づける URI スキームを選ぶとき (文頭は『When choosing a URI scheme to associate with the app,』)",
});

export const rfc8252ClaimedHttpsRegistration = defineRequirement({
  id: "rfc8252/claimed-https/record-client-type",
  title: "claimed https の URI だけでは種別を区別できないため、登録時にクライアントの種別を記録する",
  document: rfc8252,
  section: "7.2",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-7.2",
  keyword: "REQUIRED",
  quote: "it is REQUIRED in Section 8.4 that the client type be recorded during client registration",
  quoteVerified: true,
  subject: "明示なし",
  condition: "redirect URI だけでは public native app client と confidential web client を区別できないため",
});

export const rfc8252ClaimedHttpsPrefer = defineRequirement({
  id: "rfc8252/claimed-https/prefer",
  title: "可能なら claimed https を使う",
  document: rfc8252,
  section: "7.2",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-7.2",
  keyword: "SHOULD",
  quote: "native apps SHOULD use them over the other options where possible",
  quoteVerified: true,
  subject: "RP",
  condition: "可能な場合 (where possible)。claimed https スキーム URI を使える場合",
});

export const rfc8252LoopbackPort = defineRequirement({
  id: "rfc8252/loopback/any-port",
  title: "ループバックの redirect URI で任意のポートを許す",
  document: rfc8252,
  section: "7.3",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-7.3",
  keyword: "MUST",
  quote: "The authorization server MUST allow any port to be specified at the time of the request for loopback IP redirect URIs",
  quoteVerified: true,
  subject: "OP",
  condition: "loopback IP の redirect URI",
});

export const rfc8252LoopbackIpVersion = defineRequirement({
  id: "rfc8252/loopback/ip-version",
  title: "クライアントは特定の IP のバージョンを仮定しない",
  document: rfc8252,
  section: "7.3",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-7.3",
  keyword: "SHOULD NOT",
  quote: "Clients SHOULD NOT assume that the device supports a particular version of the Internet Protocol",
  quoteVerified: true,
  subject: "RP",
  condition: "なし",
});

export const rfc8252LoopbackBind = defineRequirement({
  id: "rfc8252/loopback/bind-both",
  title: "クライアントは IPv4 と IPv6 の両方でループバックへの束縛を試みる",
  document: rfc8252,
  section: "7.3",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-7.3",
  keyword: "RECOMMENDED",
  quote: "It is RECOMMENDED that clients attempt to bind to the loopback interface using both IPv4 and IPv6",
  quoteVerified: true,
  subject: "RP",
  condition: "なし。文は使える方を使う、と続く",
});

export const rfc8252LocalhostDiscouraged = defineRequirement({
  id: "rfc8252/loopback/localhost-discouraged",
  title: "localhost を redirect URI に使うことは推奨しない",
  document: rfc8252,
  section: "8.3",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.3",
  keyword: "NOT RECOMMENDED",
  quote: "the use of localhost is NOT RECOMMENDED",
  quoteVerified: true,
  subject: "明示なし",
  condition: "redirect URI に localhost を使うとき (loopback IP リテラルとの比較)",
});

export const rfc8252LoopbackListen = defineRequirement({
  id: "rfc8252/loopback/listen-only-loopback",
  title: "ループバックのインターフェースだけで待ち受ける",
  document: rfc8252,
  section: "8.3",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.3",
  keyword: "語なし",
  quote: "Clients should listen on the loopback network interface only, in order to avoid interference by other network actors.",
  quoteVerified: true,
  subject: "RP",
  condition: "loopback redirect",
});

export const rfc8252NativeRegistered = defineRequirement({
  id: "rfc8252/native/registered-as-native",
  title: "ネイティブアプリはネイティブとして登録する",
  document: rfc8252,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4",
  keyword: "MUST",
  quote: "they MUST be registered with the authorization server as such",
  quoteVerified: true,
  subject: "RP",
  condition: "ネイティブアプリは public client に分類される。ただしインスタンスごとの秘密を払い出す Dynamic Client Registration のような仕組みを使う場合を除く",
});

export const rfc8252RecordClientType = defineRequirement({
  id: "rfc8252/registration/record-client-type",
  title: "認可サーバーは登録内容にクライアントの種別を記録する",
  document: rfc8252,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4",
  keyword: "MUST",
  quote: "Authorization servers MUST record the client type in the client registration details",
  quoteVerified: true,
  subject: "OP",
  condition: "なし。目的は要求を種類に応じて処理するため",
});

export const rfc8252RegisterCompleteRedirectUri = defineRequirement({
  id: "rfc8252/registration/complete-redirect-uri",
  title: "認可サーバーはパスを含む完全な redirect URI の登録を求める",
  document: rfc8252,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4",
  keyword: "MUST",
  quote: "Authorization servers MUST require clients to register their complete redirect URI (including the path component)",
  quoteVerified: true,
  subject: "OP",
  condition: "登録済みと完全一致しない redirect URI の認可リクエストは拒否する。例外は loopback redirect (ポートだけ可変)",
});

export const rfc8252LoopbackExactExceptPort = defineRequirement({
  id: "rfc8252/registration/loopback-exact-except-port",
  title: "ループバックはポート以外が完全一致であること",
  document: rfc8252,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4",
  keyword: "語なし",
  quote: "the exception is loopback redirects, where an exact match is required except for the port URI component.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "loopback redirect",
});

export const rfc8252EnforceReverseDomain = defineRequirement({
  id: "rfc8252/registration/enforce-reverse-domain",
  title: "独自スキームが逆順のドメイン名であることを強制する",
  document: rfc8252,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4",
  keyword: "SHOULD",
  quote: "authorization servers SHOULD enforce the requirement in Section 7.1 that clients use schemes",
  quoteVerified: true,
  subject: "OP",
  condition: "独自 (private-use) URI スキームの redirect",
});

export const rfc8252RejectNoPeriodScheme = defineRequirement({
  id: "rfc8252/registration/reject-scheme-without-period",
  title: "ピリオドを含まない独自スキームを拒否する",
  document: rfc8252,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4",
  keyword: "SHOULD",
  quote: "any private-use URI scheme that doesn't contain a period character (\".\") SHOULD be rejected",
  quoteVerified: true,
  subject: "明示なし",
  condition: "独自スキームにピリオドが無いとき (At a minimum)",
});

export const rfc8252PlatformInfo = defineRequirement({
  id: "rfc8252/registration/platform-info",
  title: "OS 固有の識別情報の登録を求めてよい",
  document: rfc8252,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4",
  keyword: "MAY",
  quote: "Authorization servers MAY request the inclusion of other platform-specific information",
  quoteVerified: true,
  subject: "OP",
  condition: "OS がそうした識別機能を持つ場合 (条件は要約由来で原文未照合)",
});

export const dcrApplicationTypeDefault = defineRequirement({
  id: "oidc-dcr/application-type/default-web",
  title: "application_type を省略したときの既定は web とする",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "語なし",
  quote: "The default, if omitted, is web.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "application_type が省略されたとき",
});

export const dcrWebHttps = defineRequirement({
  id: "oidc-dcr/application-type/web-https",
  title: "Implicit Grant を使う web クライアントは https の redirect_uri だけを登録する",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "MUST",
  quote: "Web Clients using the OAuth Implicit Grant Type MUST only register URLs using the https scheme as redirect_uris",
  quoteVerified: true,
  subject: "RP",
  condition: "application_type が web で、OAuth Implicit Grant を使うとき",
});

export const dcrWebNoLocalhost = defineRequirement({
  id: "oidc-dcr/application-type/web-no-localhost",
  title: "Implicit Grant を使う web クライアントは localhost をホスト名に使わない",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "MUST NOT",
  quote: "they MUST NOT use localhost as the hostname",
  quoteVerified: true,
  subject: "RP",
  condition: "同上 (Implicit Grant を使う web クライアント)",
});

export const dcrNativeSchemes = defineRequirement({
  id: "oidc-dcr/application-type/native-schemes",
  title: "ネイティブクライアントは独自スキームか http のループバックだけを登録する",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "MUST",
  quote: "Native Clients MUST only register redirect_uris using custom URI schemes or loopback URLs using the http scheme",
  quoteVerified: true,
  subject: "RP",
  condition: "application_type が native のとき。loopback URL のホスト名は localhost か 127.0.0.1、[::1]",
});

export const dcrNativeExtraConstraints = defineRequirement({
  id: "oidc-dcr/application-type/native-extra-constraints",
  title: "認可サーバーはネイティブクライアントに追加の制約を課してよい",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "MAY",
  quote: "Authorization Servers MAY place additional constraints on Native Clients",
  quoteVerified: true,
  subject: "OP",
  condition: "Native Client",
});

export const dcrRejectHttp = defineRequirement({
  id: "oidc-dcr/application-type/reject-http",
  title: "認可サーバーは http の redirect_uri を拒否してよい",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "MAY",
  quote: "Authorization Servers MAY reject Redirection URI values using the http scheme",
  quoteVerified: true,
  subject: "OP",
  condition: "Native Client の loopback の場合を除く (原文『other than the loopback case for Native Clients』)",
});

export const dcrVerifyConstraints = defineRequirement({
  id: "oidc-dcr/application-type/verify-constraints",
  title: "認可サーバーは登録された redirect_uris がすべて制約に適合することを確認する",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "MUST",
  quote: "The Authorization Server MUST verify that all the registered redirect_uris conform to these constraints",
  quoteVerified: true,
  subject: "OP",
  condition: "登録された全 redirect_uris に対して。constraints は直前の application_type の制約",
});

export const dcrRedirectUrisRequired = defineRequirement({
  id: "oidc-dcr/redirect-uris/required",
  title: "redirect_uris を登録する",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "REQUIRED",
  quote: "REQUIRED. Array of Redirection URI values used by the Client",
  quoteVerified: true,
  subject: "RP",
  condition: "redirect_uris メタデータ",
});

export const dcrRedirectUrisExact = defineRequirement({
  id: "oidc-dcr/redirect-uris/exact-match",
  title: "登録した redirect_uri は、認可リクエストの redirect_uri と完全に一致させる",
  document: oidcDcr,
  section: "2",
  url: "https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata",
  keyword: "MUST",
  quote: "registered Redirection URI values MUST exactly match the redirect_uri parameter value used in each Authorization Request",
  quoteVerified: true,
  subject: "明示なし",
  condition: "各認可リクエスト。登録値のうち1つが一致する",
});

export const coreRedirectUriHttpConfidential = defineRequirement({
  id: "oidc-core/redirect-uri/http-confidential",
  title: "機密クライアントは、OP が許せば http の redirect_uri を使ってよい",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MAY",
  quote: "it MAY use the http scheme, provided that the Client Type is confidential",
  quoteVerified: true,
  subject: "明示なし",
  condition: "Client Type が confidential で、OP がこの場合の http Redirection URI を許可するとき (原文『provided the OP allows the use of http Redirection URIs in this case』)",
});

export const coreRedirectUriNativeHttp = defineRequirement({
  id: "oidc-core/redirect-uri/native-http",
  title: "ネイティブアプリは localhost かループバックの IP リテラルで http を使ってよい",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MAY",
  quote: "Also, if the Client is a native application, it MAY use the http scheme with localhost",
  quoteVerified: true,
  subject: "RP",
  condition: "クライアントがネイティブアプリのとき。ホスト名は localhost か IP の loopback リテラル 127.0.0.1、[::1]",
});

export const coreRedirectUriAlternateScheme = defineRequirement({
  id: "oidc-core/redirect-uri/alternate-scheme",
  title: "redirect_uri は、ネイティブアプリへのコールバックなどの別のスキームを使ってよい",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MAY",
  quote: "The Redirection URI MAY use an alternate scheme, such as one that is intended to identify a callback into a native application.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "なし",
});

export const rfc6749RedirectAbsolute = defineRequirement({
  id: "rfc6749/redirect-endpoint/absolute-uri",
  title: "リダイレクトエンドポイントの URI は絶対 URI とする",
  document: rfc6749,
  section: "3.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2",
  keyword: "MUST",
  quote: "The redirection endpoint URI MUST be an absolute URI as defined by [RFC3986] Section 4.3.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "なし",
});

export const rfc3986UserinfoDeprecated = defineRequirement({
  id: "rfc3986/userinfo/user-password-deprecated",
  title: "userinfo の user:password 形式は非推奨である",
  document: rfc3986,
  section: "3.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.1",
  keyword: "語なし",
  quote: "Use of the format \"user:password\" in the userinfo field is deprecated.",
  quoteVerified: true,
  subject: "その他",
  condition: "userinfo に user:password 形式を使うとき",
});

export const rfc3986SchemeLowercase = defineRequirement({
  id: "rfc3986/scheme/lowercase-canonical",
  title: "スキームの正規形は小文字である",
  document: rfc3986,
  section: "3.1",
  url: "https://www.rfc-editor.org/rfc/rfc3986.html#section-3.1",
  keyword: "語なし",
  quote: "the canonical form is lowercase and documents that specify schemes must do so with lowercase letters.",
  quoteVerified: true,
  subject: "その他",
  condition: "スキームを定める文書",
});

export const rfc3986HostCaseInsensitive = defineRequirement({
  id: "rfc3986/host/case-insensitive",
  title: "ホストは大文字小文字を区別しない",
  document: rfc3986,
  section: "3.2.2",
  url: "https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.2",
  keyword: "語なし",
  quote: "The host subcomponent is case-insensitive.",
  quoteVerified: true,
  subject: "その他",
  condition: "なし",
});

export const rfc3986HostLowercase = defineRequirement({
  id: "rfc3986/host/lowercase-producers",
  title: "ホストの登録名と16進アドレスは小文字で生成する",
  document: rfc3986,
  section: "3.2.2",
  url: "https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.2",
  keyword: "語なし",
  quote: "Although host is case-insensitive, producers and normalizers should use lowercase for registered names and hexadecimal",
  quoteVerified: true,
  subject: "その他",
  condition: "ホストの登録名と16進アドレスを生成・正規化するとき",
});

export const rfc3986SimpleStringIdentical = defineRequirement({
  id: "rfc3986/comparison/simple-string-identical",
  title: "文字列として同一の URI は同等である",
  document: rfc3986,
  section: "6.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc3986.html#section-6.2.1",
  keyword: "語なし",
  quote: "If two URIs, when considered as character strings, are identical, then it is safe to conclude that they are equivalent.",
  quoteVerified: true,
  subject: "その他",
  condition: "2つの URI を文字列として比べるとき (Simple String Comparison)",
});

export const rfc3986SimpleStringCodepoint = defineRequirement({
  id: "rfc3986/comparison/simple-string-codepoint",
  title: "文字列の比較はコードポイントごとに行う",
  document: rfc3986,
  section: "6.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc3986.html#section-6.2.1",
  keyword: "語なし",
  quote: "In practical terms, character-by-character comparisons should be done codepoint-by-codepoint",
  quoteVerified: true,
  subject: "その他",
  condition: "文字ごとの比較を行うとき (Simple String Comparison)",
});

export const rfc9110UserinfoDeprecated = defineRequirement({
  id: "rfc9110/userinfo/user-password-deprecated",
  title: "http と https の URI の user:password 形式は非推奨である",
  document: rfc9110,
  section: "4.2.4",
  url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-4.2.4",
  keyword: "語なし",
  quote: "the use of the format \"user:password\" is deprecated.",
  quoteVerified: true,
  subject: "その他",
  condition: "http / https の URI の userinfo に user:password 形式を使うとき",
});

export const rfc9110UserinfoSender = defineRequirement({
  id: "rfc9110/userinfo/sender-must-not-generate",
  title: "送信者は http と https の URI に userinfo を生成しない",
  document: rfc9110,
  section: "4.2.4",
  url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-4.2.4",
  keyword: "MUST NOT",
  quote: "A sender MUST NOT generate the userinfo subcomponent (and its \"@\" delimiter) when an \"http\" or \"https\" URI reference",
  quoteVerified: true,
  subject: "その他",
  condition: "http / https の URI 参照をメッセージ内で生成するとき",
});

export const rfc9110UserinfoRecipient = defineRequirement({
  id: "rfc9110/userinfo/recipient-treat-as-error",
  title: "受信者は userinfo の存在を誤りとして扱う",
  document: rfc9110,
  section: "4.2.4",
  url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-4.2.4",
  keyword: "SHOULD",
  quote: "a recipient SHOULD parse for userinfo and treat its presence as an error;",
  quoteVerified: true,
  subject: "その他",
  condition: "信頼できない出所の http / https の URI 参照を使う前",
});

export const rfcClientIdNotAlone = defineRequirement({
  id: "rfc6749/client-id/not-alone",
  title: "client_id だけではクライアント認証としない",
  document: rfc6749,
  section: "2.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-2.2",
  keyword: "MUST NOT",
  quote: "it is exposed to the resource owner and MUST NOT be used alone for client authentication",
  quoteVerified: true,
  subject: "明示なし",
  condition: "クライアント識別子を扱うとき",
});

export const rfcPublicAuthNotRelied = defineRequirement({
  id: "rfc6749/client-auth/public-not-relied",
  title: "公開クライアントの認証を、クライアントの識別の根拠にしない",
  document: rfc6749,
  section: "2.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3",
  keyword: "MUST NOT",
  quote: "the authorization server MUST NOT rely on public client authentication for the purpose of identifying the client",
  quoteVerified: true,
  subject: "OP",
  condition: "公開クライアントに認証の方法を設けたとき",
});

export const rfcSingleAuthMethod = defineRequirement({
  id: "rfc6749/client-auth/single-method",
  title: "1つのリクエストで複数の認証の方法を使わない",
  document: rfc6749,
  section: "2.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3",
  keyword: "MUST NOT",
  quote: "The client MUST NOT use more than one authentication method in each request.",
  quoteVerified: true,
  subject: "RP",
  condition: "リクエストごと",
});

export const rfcBasicSupported = defineRequirement({
  id: "rfc6749/client-password/basic-supported",
  title: "クライアントのパスワードの認証に HTTP Basic を提供する",
  document: rfc6749,
  section: "2.3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1",
  keyword: "MUST",
  quote: "The authorization server MUST support the HTTP Basic authentication scheme for authenticating clients that were issued a client password.",
  quoteVerified: true,
  subject: "OP",
  condition: "クライアントのパスワードを発行したとき",
});

export const rfcBodyCredentials = defineRequirement({
  id: "rfc6749/client-password/request-body",
  title: "リクエスト本文の認証情報を受け付けてよい",
  document: rfc6749,
  section: "2.3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1",
  keyword: "MAY",
  quote: "the authorization server MAY support including the client credentials in the request-body",
  quoteVerified: true,
  subject: "OP",
  condition: "クライアントのパスワードを発行したとき",
});

export const rfcPasswordTls = defineRequirement({
  id: "rfc6749/client-password/tls",
  title: "パスワードによる認証に TLS を求める",
  document: rfc6749,
  section: "2.3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1",
  keyword: "MUST",
  quote: "The authorization server MUST require the use of TLS",
  quoteVerified: true,
  subject: "OP",
  condition: "パスワードによる認証を使うリクエストを送るとき",
});

export const rfcPasswordBruteForce = defineRequirement({
  id: "rfc6749/client-password/brute-force",
  title: "パスワードによる認証のエンドポイントを総当たりから守る",
  document: rfc6749,
  section: "2.3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1",
  keyword: "MUST",
  quote: "the authorization server MUST protect any endpoint utilizing it against brute force attacks",
  quoteVerified: true,
  subject: "OP",
  condition: "パスワードによる認証を使うエンドポイント",
});

export const rfcUnauthenticatedClientId = defineRequirement({
  id: "rfc6749/token-endpoint/unauthenticated-client-id",
  title: "認証しないクライアントは client_id を送る",
  document: rfc6749,
  section: "3.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.2.1",
  keyword: "MUST",
  quote: "unauthenticated client MUST send its \"client_id\" to prevent itself",
  quoteVerified: true,
  subject: "RP",
  condition: "authorization_code のトークンリクエストで、クライアントが認証しないとき",
});

export const coreClientAuthDefault = defineRequirement({
  id: "oidc-core/client-auth/default-basic",
  title: "認証の方法を登録しなければ client_secret_basic とする",
  document: oidcCore,
  section: "9",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#ClientAuthentication",
  keyword: "語なし",
  quote: "If no method is registered, the default method is client_secret_basic",
  quoteVerified: true,
  subject: "明示なし",
  condition: "クライアントが認証の方法を登録しなかったとき",
});

export const rfc9700ClientAuth = defineRequirement({
  id: "rfc9700/client-auth/enforce",
  title: "可能ならクライアント認証を強制する",
  document: rfc9700,
  section: "2.5",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.5",
  keyword: "SHOULD",
  quote: "Authorization servers SHOULD enforce client authentication if it is feasible",
  quoteVerified: true,
  subject: "OP",
  condition: "認証情報の発行か登録の手順を設け、機密性を保てるとき",
});

export const rfc8252NoSharedSecret = defineRequirement({
  id: "rfc8252/client-auth/no-shared-secret",
  title: "ネイティブアプリに共有の秘密による認証を求めない",
  document: rfc8252,
  section: "8.5",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.5",
  keyword: "NOT RECOMMENDED",
  quote: "NOT RECOMMENDED for authorization servers to require client authentication of public native apps clients using a shared secret",
  quoteVerified: true,
  subject: "OP",
  condition: "公開クライアントであるネイティブアプリ",
});

export const rfc8252SharedSecretPublic = defineRequirement({
  id: "rfc8252/client-auth/shared-secret-as-public",
  title: "共有の秘密を持つネイティブアプリを公開クライアントとして扱う",
  document: rfc8252,
  section: "8.5",
  url: "https://www.rfc-editor.org/rfc/rfc8252.html#section-8.5",
  keyword: "MUST",
  quote: "secret for native app clients MUST treat the client as a public client",
  quoteVerified: true,
  subject: "OP",
  condition: "ネイティブアプリに、静的に含まれる共有の秘密を求めるとき",
});

export const rfc9700PublicPkce = defineRequirement({
  id: "rfc9700/pkce/public-clients",
  title: "公開クライアントは PKCE を使う",
  document: rfc9700,
  section: "2.1.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1",
  keyword: "MUST",
  quote: "Public clients MUST use PKCE",
  quoteVerified: true,
  subject: "RP",
  condition: "公開クライアントが認可コードを使うとき",
});

export const rfc9700ConfidentialPkce = defineRequirement({
  id: "rfc9700/pkce/confidential-clients",
  title: "機密クライアントにも PKCE を推奨する",
  document: rfc9700,
  section: "2.1.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1",
  keyword: "RECOMMENDED",
  quote: "For confidential clients, the use of PKCE [RFC7636] is RECOMMENDED",
  quoteVerified: true,
  subject: "RP",
  condition: "機密クライアントが認可コードを使うとき",
});

export const rfc9700PkceSupport = defineRequirement({
  id: "rfc9700/pkce/support",
  title: "PKCE に対応する",
  document: rfc9700,
  section: "2.1.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1",
  keyword: "MUST",
  quote: "Authorization servers MUST support PKCE",
  quoteVerified: true,
  subject: "OP",
  condition: "なし",
});

export const rfc9700PkceEnforce = defineRequirement({
  id: "rfc9700/pkce/enforce-verifier",
  title: "code_challenge があれば code_verifier の正しい使用を強制する",
  document: rfc9700,
  section: "2.1.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1",
  keyword: "MUST",
  quote: "the authorization server MUST enforce the correct usage of code_verifier at the token endpoint",
  quoteVerified: true,
  subject: "OP",
  condition: "クライアントが有効な code_challenge を認可リクエストで送ったとき",
});

export const rfc9700PkceDowngrade = defineRequirement({
  id: "rfc9700/pkce/downgrade",
  title: "code_challenge が無かったコードに、code_verifier を付けた交換を拒否する",
  document: rfc9700,
  section: "2.1.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1",
  keyword: "MUST",
  quote: "accepted only if a code_challenge parameter was present in the authorization request",
  quoteVerified: true,
  subject: "OP",
  condition: "トークンリクエストが code_verifier を含むとき",
});

export const rfc9700PkceDetect = defineRequirement({
  id: "rfc9700/pkce/detect-support",
  title: "PKCE への対応を検出する手段を提供する",
  document: rfc9700,
  section: "2.1.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1",
  keyword: "MUST",
  quote: "Authorization servers MUST provide a way to detect their support for PKCE",
  quoteVerified: true,
  subject: "OP",
  condition: "なし",
});

export const coreIdTokenIss = defineRequirement({
  id: "oidc-core/id-token/iss",
  title: "ID Token に発行者の識別子を含める",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "REQUIRED",
  quote: "REQUIRED. Issuer Identifier for the Issuer of the response.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token の iss",
});

export const coreIdTokenIssUrl = defineRequirement({
  id: "oidc-core/id-token/iss-url",
  title: "iss は https の URL で、クエリとフラグメントを含まない",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "語なし",
  quote: "The iss value is a case-sensitive URL using the https scheme that contains scheme, host, and optionally, port number and path components and no query or fragment components.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token の iss",
});

export const coreIdTokenSub = defineRequirement({
  id: "oidc-core/id-token/sub",
  title: "ID Token に利用者の識別子を含める",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "REQUIRED",
  quote: "REQUIRED. Subject Identifier.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token の sub",
});

export const coreIdTokenSubLength = defineRequirement({
  id: "oidc-core/id-token/sub-length",
  title: "sub は255文字以下の ASCII とする",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "MUST NOT",
  quote: "It MUST NOT exceed 255 ASCII",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token の sub",
});

export const coreIdTokenAud = defineRequirement({
  id: "oidc-core/id-token/aud",
  title: "aud に、要求したクライアントの client_id を含める",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "MUST",
  quote: "It MUST contain the OAuth 2.0 client_id of the Relying Party as an audience value.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token の aud",
});

export const coreIdTokenExp = defineRequirement({
  id: "oidc-core/id-token/exp",
  title: "ID Token に有効期限を含める",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "REQUIRED",
  quote: "REQUIRED. Expiration time on or after which the ID Token MUST NOT be accepted",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token の exp",
});

export const coreIdTokenIat = defineRequirement({
  id: "oidc-core/id-token/iat",
  title: "ID Token に発行時刻を含める",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "REQUIRED",
  quote: "REQUIRED. Time at which the JWT was issued.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token の iat",
});

export const coreIdTokenAuthTime = defineRequirement({
  id: "oidc-core/id-token/auth-time",
  title: "auth_time は利用者を認証した時刻とする",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "REQUIRED",
  quote: "When a max_age request is made or when auth_time is requested as an Essential Claim, then this Claim is REQUIRED; otherwise, its inclusion is OPTIONAL.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "max_age を使うか、auth_time を必須の Claim として要求したとき",
});

export const coreIdTokenNonce = defineRequirement({
  id: "oidc-core/id-token/nonce",
  title: "認証リクエストの nonce を ID Token に含める",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "MUST",
  quote: "If present in the Authentication Request, Authorization Servers MUST include a nonce Claim in the ID Token with the Claim Value being the nonce value sent in the Authentication Request.",
  quoteVerified: true,
  subject: "OP",
  condition: "認証リクエストに nonce があるとき",
});

export const coreIdTokenNonceUntouched = defineRequirement({
  id: "oidc-core/id-token/nonce-untouched",
  title: "nonce の値に他の処理をしない",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "SHOULD",
  quote: "Authorization Servers SHOULD perform no other processing on nonce values used.",
  quoteVerified: true,
  subject: "OP",
  condition: "nonce を受け取ったとき",
});

export const coreIdTokenAcr = defineRequirement({
  id: "oidc-core/id-token/acr",
  title: "acr は、行った認証が満たした認証の水準を示す",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "OPTIONAL",
  quote: "identifies the Authentication Context Class that the authentication performed satisfied",
  quoteVerified: true,
  subject: "明示なし",
  condition: "acr クレーム",
});

export const coreIdTokenAcrRegisteredName = defineRequirement({
  id: "oidc-core/id-token/acr-registered-name",
  title: "acr の値には、絶対 URI か登録名を使う",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "SHOULD",
  quote: "registered name SHOULD be used as the acr value",
  quoteVerified: true,
  subject: "明示なし",
  condition: "acr の値を決めるとき",
});

export const coreIdTokenAcrRegisteredMeaning = defineRequirement({
  id: "oidc-core/id-token/acr-registered-meaning",
  title: "登録名を、登録と違う意味で使わない",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "MUST NOT",
  quote: "registered names MUST NOT be used with a different meaning than that which is registered.",
  quoteVerified: true,
  subject: "その他",
  condition: "登録名を acr の値に使う者",
});

export const coreAcrValuesVoluntary = defineRequirement({
  id: "oidc-core/auth-request/acr-values-voluntary",
  title: "acr_values は、acr を任意のクレームとして要求する",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "語なし",
  quote: "The acr Claim is requested as a Voluntary Claim by this parameter.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "acr_values パラメーター",
});

export const coreAcrSessionValue = defineRequirement({
  id: "oidc-core/acr/session-value",
  title: "任意の acr の要求には、現在のセッションの acr を返す",
  document: oidcCore,
  section: "5.5.1.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#acrSemantics",
  keyword: "SHOULD",
  quote: "the Authorization Server SHOULD return the session's current acr as the value of the acr Claim.",
  quoteVerified: true,
  subject: "OP",
  condition: "acr が任意のクレームで、要求された値を返せないとき",
});

export const coreAcrValuesMti = defineRequirement({
  id: "oidc-core/server-mti/acr-values",
  title: "acr_values による認証の水準の要求に対応する",
  document: oidcCore,
  section: "15.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#ServerMTI",
  keyword: "MUST",
  quote: "OPs MUST support requests for specific Authentication Context Class Reference values via the acr_values parameter",
  quoteVerified: true,
  subject: "OP",
  condition: "acr_values で値を指定されたとき。このパラメーターで最低限必要な対応は、指定されてもエラーにしないことである",
});

export const coreIdTokenSigned = defineRequirement({
  id: "oidc-core/id-token/signed",
  title: "ID Token に署名する",
  document: oidcCore,
  section: "2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#IDToken",
  keyword: "MUST",
  quote: "ID Tokens MUST be signed using JWS",
  quoteVerified: true,
  subject: "明示なし",
  condition: "ID Token を発行するとき",
});

export const coreIdTokenRs256 = defineRequirement({
  id: "oidc-core/op/rs256",
  title: "RS256 での署名に対応する",
  document: oidcCore,
  section: "15.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#ServerMTI",
  keyword: "MUST",
  quote: "OPs MUST support signing ID Tokens with the RSA SHA-256 algorithm",
  quoteVerified: true,
  subject: "OP",
  condition: "ID Token に署名しない登録だけを許す OP を除く",
});

export const coreScopeOpenid = defineRequirement({
  id: "oidc-core/scope/openid",
  title: "認証リクエストに openid の scope を含める",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "OpenID Connect requests MUST contain the openid scope value.",
  quoteVerified: true,
  subject: "RP",
  condition: "認証リクエストを送るとき",
});

export const coreScopeUnknownIgnored = defineRequirement({
  id: "oidc-core/scope/unknown-ignored",
  title: "理解しない scope の値を無視する",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "SHOULD",
  quote: "Scope values used that are not understood by an implementation SHOULD be ignored.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "理解しない scope の値を受け取ったとき",
});

export const coreRequestNotSupported = defineRequirement({
  id: "oidc-core/request-object/request-not-supported",
  title: "request パラメーターに対応しなければ request_not_supported を返す",
  document: oidcCore,
  section: "6.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#RequestObject",
  keyword: "MUST",
  quote: "Should an OP not support this parameter and an RP uses it, the OP MUST return the request_not_supported error.",
  quoteVerified: true,
  subject: "OP",
  condition: "対応しない request パラメーターを受け取ったとき",
});

export const coreRequestUriNotSupported = defineRequirement({
  id: "oidc-core/request-object/request-uri-not-supported",
  title: "request_uri パラメーターに対応しなければ request_uri_not_supported を返す",
  document: oidcCore,
  section: "6.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#RequestUriParameter",
  keyword: "MUST",
  quote: "Should an OP not support this parameter and an RP uses it, the OP MUST return the request_uri_not_supported error.",
  quoteVerified: true,
  subject: "OP",
  condition: "対応しない request_uri パラメーターを受け取ったとき",
});

export const rfcResponseTypeError = defineRequirement({
  id: "rfc6749/response-type/missing-or-unknown",
  title: "response_type が無いか理解できなければエラー応答を返す",
  document: rfc6749,
  section: "3.1.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.1",
  keyword: "MUST",
  quote: "If an authorization request is missing the \"response_type\" parameter, or if the response type is not understood, the authorization server MUST return an error response as described in Section 4.1.2.1.",
  quoteVerified: true,
  subject: "OP",
  condition: "response_type が無いか理解できないとき",
});

export const rfcUnsupportedResponseType = defineRequirement({
  id: "rfc6749/error-response/unsupported-response-type",
  title: "unsupported_response_type の定義",
  document: rfc6749,
  section: "4.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1",
  keyword: "語なし",
  quote: "The authorization server does not support obtaining an authorization code using this method.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "unsupported_response_type の定義",
});

export const rfcInvalidScope = defineRequirement({
  id: "rfc6749/error-response/invalid-scope",
  title: "invalid_scope の定義",
  document: rfc6749,
  section: "4.1.2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1",
  keyword: "語なし",
  quote: "The requested scope is invalid, unknown, or malformed.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "invalid_scope の定義",
});

export const rfcParameterOnce = defineRequirement({
  id: "rfc6749/authorization-endpoint/parameter-once",
  title: "パラメーターを2回以上含めない",
  document: rfc6749,
  section: "3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1",
  keyword: "MUST NOT",
  quote: "Request and response parameters MUST NOT be included more than once.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "認可エンドポイントのリクエストと応答",
});

export const rfcParameterEmpty = defineRequirement({
  id: "rfc6749/authorization-endpoint/empty-as-omitted",
  title: "値の無いパラメーターを、無いものとして扱う",
  document: rfc6749,
  section: "3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1",
  keyword: "MUST",
  quote: "Parameters sent without a value MUST be treated as if they were omitted from the request.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "値の無いパラメーターを受け取ったとき",
});

export const coreTokenResponseIdToken = defineRequirement({
  id: "oidc-core/token-response/id-token",
  title: "トークン応答に ID Token を含める",
  document: oidcCore,
  section: "3.1.3.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenResponse",
  keyword: "MUST",
  quote: "the following parameters MUST be included in the response:",
  quoteVerified: true,
  subject: "明示なし",
  condition: "成功したトークン応答",
});

export const coreTokenTypeBearer = defineRequirement({
  id: "oidc-core/token-response/token-type",
  title: "token_type を Bearer とする",
  document: oidcCore,
  section: "3.1.3.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenResponse",
  keyword: "MUST",
  quote: "response parameter value MUST be Bearer",
  quoteVerified: true,
  subject: "明示なし",
  condition: "成功したトークン応答で、クライアントと別の種類を取り決めていないとき",
});

export const coreTokenResponseNoStore = defineRequirement({
  id: "oidc-core/token-response/no-store",
  title: "秘密を含むトークン応答をキャッシュさせない",
  document: oidcCore,
  section: "3.1.3.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenResponse",
  keyword: "MUST",
  quote: "All Token Responses that contain tokens, secrets, or other sensitive information MUST include the following HTTP response header fields and values:",
  quoteVerified: true,
  subject: "明示なし",
  condition: "トークンや秘密を含むトークン応答",
});

export const coreAuthorizationGetPost = defineRequirement({
  id: "oidc-core/authorization-endpoint/get-and-post",
  title: "認可エンドポイントで GET と POST を受け付ける",
  document: oidcCore,
  section: "3.1.2.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest",
  keyword: "MUST",
  quote: "Authorization Servers MUST support the use of the HTTP GET and POST methods",
  quoteVerified: true,
  subject: "OP",
  condition: "認可エンドポイント",
});

export const rfcResponseState = defineRequirement({
  id: "rfc6749/authorization-response/state",
  title: "リクエストの state を、応答にそのまま含める",
  document: rfc6749,
  section: "4.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2",
  keyword: "REQUIRED",
  quote: "REQUIRED if the \"state\" parameter was present in the client authorization request. The exact value received from the client.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "認可リクエストに state があったときの、成功と失敗の応答 (4.1.2.1 に同じ文がある)",
});

export const rfcRedirectQueryRetained = defineRequirement({
  id: "rfc6749/redirect-uri/query-retained",
  title: "redirect_uri にあるクエリを残して、応答のパラメーターを加える",
  document: rfc6749,
  section: "3.1.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2",
  keyword: "MUST",
  quote: "which MUST be retained when adding additional query parameters.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "redirect_uri がクエリを含むとき",
});

export const rfcTokenNoStore = defineRequirement({
  id: "rfc6749/token-response/no-store",
  title: "秘密を含む応答に Cache-Control と Pragma を付ける",
  document: rfc6749,
  section: "5.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1",
  keyword: "MUST",
  quote: "The authorization server MUST include the HTTP \"Cache-Control\" response header field [RFC2616] with a value of \"no-store\" in any response containing tokens, credentials, or other sensitive information, as well as the \"Pragma\" response header field [RFC2616] with a value of \"no-cache\".",
  quoteVerified: true,
  subject: "OP",
  condition: "トークン、認証情報、秘密の情報を含む応答",
});

export const rfcTokenScope = defineRequirement({
  id: "rfc6749/token-response/scope",
  title: "要求と異なる scope を与えたら、応答の scope で知らせる",
  document: rfc6749,
  section: "5.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1",
  keyword: "REQUIRED",
  quote: "OPTIONAL, if identical to the scope requested by the client; otherwise, REQUIRED.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "成功したトークン応答",
});

export const rfcTokenExpiresIn = defineRequirement({
  id: "rfc6749/token-response/expires-in",
  title: "アクセストークンの有効期間を知らせる",
  document: rfc6749,
  section: "5.1",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1",
  keyword: "RECOMMENDED",
  quote: "RECOMMENDED. The lifetime in seconds of the access token.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "成功したトークン応答",
});

export const rfcTokenErrorStatus = defineRequirement({
  id: "rfc6749/token-error/status",
  title: "トークンエンドポイントのエラーを HTTP 400 で返す",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "語なし",
  quote: "The authorization server responds with an HTTP 400 (Bad Request) status code (unless specified otherwise)",
  quoteVerified: true,
  subject: "OP",
  condition: "トークンエンドポイントのエラー応答",
});

export const rfcTokenInvalidRequest = defineRequirement({
  id: "rfc6749/token-error/invalid-request",
  title: "トークンエンドポイントの invalid_request の定義",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "語なし",
  quote: "repeats a parameter, includes multiple credentials, utilizes more than one mechanism for authenticating the client, or is otherwise malformed.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "invalid_request の定義",
});

export const rfcUnsupportedGrantType = defineRequirement({
  id: "rfc6749/token-error/unsupported-grant-type",
  title: "unsupported_grant_type の定義",
  document: rfc6749,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2",
  keyword: "語なし",
  quote: "The authorization grant type is not supported by the authorization server.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "unsupported_grant_type の定義",
});

export const rfcGrantTypeCode = defineRequirement({
  id: "rfc6749/token-request/grant-type",
  title: "grant_type を authorization_code とする",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "REQUIRED",
  quote: "REQUIRED. Value MUST be set to \"authorization_code\".",
  quoteVerified: true,
  subject: "RP",
  condition: "認可コードの交換",
});

export const rfc9110Unauthorized = defineRequirement({
  id: "rfc9110/authentication/www-authenticate",
  title: "401 の応答に WWW-Authenticate を付ける",
  document: rfc9110,
  section: "11.6.1",
  url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-11.6.1",
  keyword: "MUST",
  quote: "A server generating a 401 (Unauthorized) response MUST send a WWW-Authenticate header field containing at least one challenge.",
  quoteVerified: true,
  subject: "OP",
  condition: "401 を返すとき",
});

export const rfc9110Ok = defineRequirement({
  id: "rfc9110/status/ok",
  title: "200 (OK) はリクエストの成功を示す",
  document: rfc9110,
  section: "15.3.1",
  url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.1",
  keyword: "語なし",
  quote: "The 200 (OK) status code indicates that the request has succeeded.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "200 を返すとき",
});

export const rfc9207Iss = defineRequirement({
  id: "rfc9207/iss/included",
  title: "認可応答に iss を含める",
  document: rfc9207,
  section: "2",
  url: "https://www.rfc-editor.org/rfc/rfc9207.html#section-2",
  keyword: "MUST",
  quote: "an authorization server supporting this specification MUST indicate its identity by including the iss parameter in the response.",
  quoteVerified: true,
  subject: "OP",
  condition: "成功と失敗の認可応答",
});

export const rfc9207IssUrl = defineRequirement({
  id: "rfc9207/iss/https-url",
  title: "iss を、クエリとフラグメントを含まない https の URL とする",
  document: rfc9207,
  section: "2",
  url: "https://www.rfc-editor.org/rfc/rfc9207.html#section-2",
  keyword: "MUST",
  quote: "Its value MUST be a URL that uses the \"https\" scheme without any query or fragment components.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "認可応答の iss",
});

export const rfc9207MetadataIssuer = defineRequirement({
  id: "rfc9207/metadata/issuer-identical",
  title: "メタデータの issuer を、iss と同じ値にする",
  document: rfc9207,
  section: "2.3",
  url: "https://www.rfc-editor.org/rfc/rfc9207.html#section-2.3",
  keyword: "MUST",
  quote: "issuer MUST be identical to the iss parameter's value.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "メタデータを公開するとき",
});

export const rfc9207MetadataSupport = defineRequirement({
  id: "rfc9207/metadata/iss-supported",
  title: "iss への対応をメタデータで示す",
  document: rfc9207,
  section: "2.3",
  url: "https://www.rfc-editor.org/rfc/rfc9207.html#section-2.3",
  keyword: "MUST",
  quote: "The server MUST indicate its support for the iss parameter by setting the metadata parameter authorization_response_iss_parameter_supported, defined in Section 3, to true.",
  quoteVerified: true,
  subject: "OP",
  condition: "メタデータを公開するとき",
});

export const rfc9700No307 = defineRequirement({
  id: "rfc9700/redirect/no-307",
  title: "認可の応答で HTTP 307 を使わない",
  document: rfc9700,
  section: "4.12",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.12",
  keyword: "MUST NOT",
  quote: "Authorization servers that redirect a request that potentially contains the user's credentials therefore MUST NOT use the HTTP 307 status code for redirection.",
  quoteVerified: true,
  subject: "OP",
  condition: "利用者の認証情報を含みうるリクエストをリダイレクトするとき",
});

export const rfc9700Use303 = defineRequirement({
  id: "rfc9700/redirect/use-303",
  title: "認可の応答で HTTP 303 を使う",
  document: rfc9700,
  section: "4.12",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.12",
  keyword: "SHOULD",
  quote: "server SHOULD use HTTP status code 303 (See Other).",
  quoteVerified: true,
  subject: "OP",
  condition: "利用者の認証情報を含みうるリクエストをリダイレクトするとき",
});

export const rfc8414ChallengeMethods = defineRequirement({
  id: "rfc8414/metadata/code-challenge-methods",
  title: "対応する code_challenge_method を公開する",
  document: rfc8414,
  section: "2",
  url: "https://www.rfc-editor.org/rfc/rfc8414.html#section-2",
  keyword: "OPTIONAL",
  quote: "OPTIONAL. JSON array containing a list of Proof Key for Code Exchange (PKCE) [RFC7636] code challenge methods supported by this authorization server.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "メタデータ",
});

export const discoveryIssuer = defineRequirement({
  id: "oidc-discovery/metadata/issuer-identical",
  title: "メタデータの issuer を、ID Token の iss と同じ値にする",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST",
  quote: "This also MUST be identical to the iss Claim value in ID Tokens issued from this Issuer.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "issuer",
});

export const discoveryAuthorizationHttps = defineRequirement({
  id: "oidc-discovery/metadata/authorization-endpoint-https",
  title: "認可エンドポイントを https とする",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST",
  quote: "This URL MUST use the https scheme and MAY contain port, path, and query parameter components.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "authorization_endpoint",
});

export const discoveryTokenHttps = defineRequirement({
  id: "oidc-discovery/metadata/token-endpoint-https",
  title: "トークンエンドポイントを https とする",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST",
  quote: "This is REQUIRED unless only the Implicit Flow is used. This URL MUST use the https scheme",
  quoteVerified: true,
  subject: "明示なし",
  condition: "token_endpoint",
});

export const discoveryJwksHttps = defineRequirement({
  id: "oidc-discovery/metadata/jwks-uri-https",
  title: "jwks_uri を https とする",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST",
  quote: "document, which MUST use the https scheme. This contains the signing key(s)",
  quoteVerified: true,
  subject: "明示なし",
  condition: "jwks_uri",
});

export const discoveryJwksNoPrivate = defineRequirement({
  id: "oidc-discovery/metadata/jwks-no-private-key",
  title: "JWK Set に秘密の鍵を含めない",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST NOT",
  quote: "The JWK Set MUST NOT contain private or symmetric key values.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "jwks_uri の JWK Set",
});

export const discoveryScopeOpenid = defineRequirement({
  id: "oidc-discovery/metadata/scope-openid",
  title: "openid の scope に対応する",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST",
  quote: "The server MUST support the openid scope value.",
  quoteVerified: true,
  subject: "OP",
  condition: "scopes_supported",
});

export const discoveryRs256 = defineRequirement({
  id: "oidc-discovery/metadata/rs256",
  title: "ID Token の署名のアルゴリズムに RS256 を含める",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST",
  quote: "The algorithm RS256 MUST be included.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "id_token_signing_alg_values_supported",
});

export const discoveryRequestUriDefault = defineRequirement({
  id: "oidc-discovery/metadata/request-uri-default",
  title: "request_uri_parameter_supported の既定値は true である",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "語なし",
  quote: "If omitted, the default value is true.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "request_uri_parameter_supported を省略したとき",
});

export const discoveryAcrValuesSupported = defineRequirement({
  id: "oidc-discovery/metadata/acr-values-supported",
  title: "対応する認証の水準を、メタデータで示す",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "OPTIONAL",
  quote: "JSON array containing a list of the Authentication Context Class References that this OP supports.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "acr_values_supported",
});

export const rfc9470AcrNecessary = defineRequirement({
  id: "rfc9470/acr-values/necessary",
  title: "要求された acr を、要求の成功に必要な条件として扱う",
  document: rfc9470,
  section: "5",
  url: "https://www.rfc-editor.org/rfc/rfc9470.html#section-5",
  keyword: "SHOULD",
  quote: "the authorization server SHOULD consider the requested acr value as necessary for successfully fulfilling the request",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンのために acr_values で認証の水準を要求されたとき",
});

export const rfc9470MetadataSignal = defineRequirement({
  id: "rfc9470/metadata/honor-signal",
  title: "acr_values_supported の公開は、acr_values と max_age に従う合図である",
  document: rfc9470,
  section: "7",
  url: "https://www.rfc-editor.org/rfc/rfc9470.html#section-7",
  keyword: "語なし",
  quote: "signals that the authorization server will understand and honor the acr_values and max_age parameters",
  quoteVerified: true,
  subject: "明示なし",
  condition: "acr_values_supported を公開するとき",
});

export const discoveryJson = defineRequirement({
  id: "oidc-discovery/configuration/json",
  title: "メタデータを application/json で返す",
  document: oidcDiscovery,
  section: "4",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfig",
  keyword: "MUST",
  quote: "MUST point to a JSON document compliant with this specification and MUST be returned using the application/json content type.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "/.well-known/openid-configuration",
});

export const discoverySuccess = defineRequirement({
  id: "oidc-discovery/configuration/success-response",
  title: "メタデータの成功の応答は、HTTP 200 で JSON オブジェクトを返す",
  document: oidcDiscovery,
  section: "4.2",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfigurationResponse",
  keyword: "MUST",
  quote: "A successful response MUST use the 200 OK HTTP status code and return a JSON object using the application/json content type that contains a set of Claims as its members that are a subset of the Metadata values defined in Section 3 (OpenID Provider Metadata).",
  quoteVerified: true,
  subject: "明示なし",
  condition: "/.well-known/openid-configuration の成功の応答",
});

export const asvsRenewSessionToken = defineRequirement({
  id: "owasp-asvs/session/renew-on-authentication",
  title: "認証のたびに新しいセッショントークンを発行し、今のトークンを終了する",
  document: owaspAsvs,
  section: "7.2.4",
  url: "https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x16-V7-Session-Management.md",
  keyword: "語なし",
  quote: "Verify that the application generates a new session token on user authentication, including re-authentication, and terminates the current session token.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "利用者を認証したとき。再認証を含む",
});

export const rfc6265SessionFixation = defineRequirement({
  id: "rfc6265/session/fixation",
  title: "session fixation の脆弱性を避ける",
  document: rfc6265,
  section: "8.4",
  url: "https://www.rfc-editor.org/rfc/rfc6265.html#section-8.4",
  keyword: "SHOULD",
  quote: 'For example, the server SHOULD take care to avoid "session fixation" vulnerabilities.',
  quoteVerified: true,
  subject: "明示なし",
  condition: "セッションの識別子を Cookie に保存するとき",
});

export const requirements = [
  asvsRenewSessionToken,
  rfc6265SessionFixation,
  coreRequestValidation,
  coreRequestValidationError,
  coreSubPositiveOnly,
  coreSubOtherUser,
  corePromptDisplayLogin,
  corePromptDisplayConsent,
  corePromptDisplaySelectAccount,
  corePromptLoginCannot,
  corePromptConsentCannot,
  corePromptSelectAccountCannot,
  corePromptNone,
  corePromptNoneErrorSentence,
  coreNoneCombination,
  corePromptUnknownValue,
  coreErrorsMay,
  coreErrorsAccountSelectionRequired,
  coreErrorsAccountSelectionMay,
  coreMaxAge,
  coreMaxAgeAuthTime,
  coreMaxAgeZero,
  coreHint,
  corePromptLogin,
  coreAuthenticateCases,
  corePromptNoneError,
  corePromptNoneNoInteraction,
  coreTokenValidation,
  registrationCreate,
  registrationCreateCombination,
  rfcRedirectErrorNoRedirect,
  rfcRedirectErrorInform,
  rfcErrorCodes,
  rfcInvalidRequest,
  rfcAccessDenied,
  rfcCodeReuse,
  rfcCodeRevoke,
  rfcExchangeClientId,
  rfcExchangeRedirectUri,
  rfcRedirectFragment,
  rfcRedirectTls,
  rfcRedirectTlsWarn,
  rfcRegistrationRequired,
  pkceBinding,
  pkceBindingNoExpose,
  pkceVerify,
  pkceVerifyContinue,
  pkceS256,
  pkceS256Required,
  pkceVerifierFormat,
  pkceVerifierEntropy,
  rfc9700RedirectExact,
  rfc9700NoUnencrypted,
  rfc9700NoHttpRedirect,
  rfc9700ExactEqual,
  coreRedirectUriRequired,
  coreRedirectUriExact,
  coreRedirectUriHttps,
  rfcExchangeLeadIn,
  rfcCodeExpire,
  rfcCodeLifetime,
  rfcCodeBound,
  rfcTokenClientAuth,
  rfcExchangeRequireClientAuth,
  rfcExchangeAuthenticateClient,
  rfcExchangeCodeValid,
  rfcInvalidClient,
  rfcInvalidClient401May,
  rfcInvalidClient401Must,
  rfcInvalidClientChallenge,
  rfcInvalidGrant,
  coreTokenValidationClientAuth,
  coreTokenValidationCodeIssuedToClient,
  coreTokenValidationCodeValid,
  coreTokenValidationCodeUnused,
  coreTokenValidationRedirectUri,
  coreTokenValidationRedirectUriOmitted,
  coreTokenValidationOidcRequest,
  coreTokenRequestClientAuth,
  pkceMethodDefault,
  pkceChallengeRequired,
  pkceMissingChallenge,
  pkceUnsupportedTransform,
  rfc9700PortException,
  rfc8252PrivateUseScheme,
  rfc8252ClaimedHttpsRegistration,
  rfc8252ClaimedHttpsPrefer,
  rfc8252LoopbackPort,
  rfc8252LoopbackIpVersion,
  rfc8252LoopbackBind,
  rfc8252LocalhostDiscouraged,
  rfc8252LoopbackListen,
  rfc8252NativeRegistered,
  rfc8252RecordClientType,
  rfc8252RegisterCompleteRedirectUri,
  rfc8252LoopbackExactExceptPort,
  rfc8252EnforceReverseDomain,
  rfc8252RejectNoPeriodScheme,
  rfc8252PlatformInfo,
  dcrApplicationTypeDefault,
  dcrWebHttps,
  dcrWebNoLocalhost,
  dcrNativeSchemes,
  dcrNativeExtraConstraints,
  dcrRejectHttp,
  dcrVerifyConstraints,
  dcrRedirectUrisRequired,
  dcrRedirectUrisExact,
  coreRedirectUriHttpConfidential,
  coreRedirectUriNativeHttp,
  coreRedirectUriAlternateScheme,
  rfc6749RedirectAbsolute,
  rfc3986UserinfoDeprecated,
  rfc3986SchemeLowercase,
  rfc3986HostCaseInsensitive,
  rfc3986HostLowercase,
  rfc3986SimpleStringIdentical,
  rfc3986SimpleStringCodepoint,
  rfc9110UserinfoDeprecated,
  rfc9110UserinfoSender,
  rfc9110UserinfoRecipient,
  rfcClientIdNotAlone,
  rfcPublicAuthNotRelied,
  rfcSingleAuthMethod,
  rfcBasicSupported,
  rfcBodyCredentials,
  rfcPasswordTls,
  rfcPasswordBruteForce,
  rfcUnauthenticatedClientId,
  coreClientAuthDefault,
  rfc9700ClientAuth,
  rfc8252NoSharedSecret,
  rfc8252SharedSecretPublic,
  rfc9700PublicPkce,
  rfc9700ConfidentialPkce,
  rfc9700PkceSupport,
  rfc9700PkceEnforce,
  rfc9700PkceDowngrade,
  rfc9700PkceDetect,
  coreIdTokenIss,
  coreIdTokenIssUrl,
  coreIdTokenSub,
  coreIdTokenSubLength,
  coreIdTokenAud,
  coreIdTokenExp,
  coreIdTokenIat,
  coreIdTokenAuthTime,
  coreIdTokenNonce,
  coreIdTokenNonceUntouched,
  coreIdTokenAcr,
  coreIdTokenAcrRegisteredName,
  coreIdTokenAcrRegisteredMeaning,
  coreAcrValuesVoluntary,
  coreAcrSessionValue,
  coreAcrValuesMti,
  coreIdTokenSigned,
  coreIdTokenRs256,
  coreScopeOpenid,
  coreScopeUnknownIgnored,
  coreRequestNotSupported,
  coreRequestUriNotSupported,
  rfcResponseTypeError,
  rfcUnsupportedResponseType,
  rfcInvalidScope,
  rfcParameterOnce,
  rfcParameterEmpty,
  coreTokenResponseIdToken,
  coreTokenTypeBearer,
  coreTokenResponseNoStore,
  coreAuthorizationGetPost,
  rfcResponseState,
  rfcRedirectQueryRetained,
  rfcTokenNoStore,
  rfcTokenScope,
  rfcTokenExpiresIn,
  rfcTokenErrorStatus,
  rfcTokenInvalidRequest,
  rfcUnsupportedGrantType,
  rfcGrantTypeCode,
  rfc9110Unauthorized,
  rfc9110Ok,
  rfc9207Iss,
  rfc9207IssUrl,
  rfc9207MetadataIssuer,
  rfc9207MetadataSupport,
  rfc9700No307,
  rfc9700Use303,
  rfc8414ChallengeMethods,
  discoveryIssuer,
  discoveryAuthorizationHttps,
  discoveryTokenHttps,
  discoveryJwksHttps,
  discoveryJwksNoPrivate,
  discoveryScopeOpenid,
  discoveryRs256,
  discoveryRequestUriDefault,
  discoveryAcrValuesSupported,
  rfc9470AcrNecessary,
  rfc9470MetadataSignal,
  discoveryJson,
  discoverySuccess,
  ...tokenRequirements,
  ...clientDocumentRequirements,
  ...corsRequirements,
] as const;
