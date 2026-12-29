import { defineRequirement } from "../../src/dsl/core.ts";
import { oidcCore, oidcPromptCreate, rfc6749, rfc7636, rfc9700 } from "./documents.ts";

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

export const rfcExchangeClientId = defineRequirement({
  id: "rfc6749/token-request/client-id-match",
  title: "コードの発行先の client_id を確認する",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "MUST",
  quote: "The authorization server MUST:",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンリクエストを受け取ったとき。リスト項目: 「ensure that the authorization code was issued to the authenticated confidential client, or if the client is public, ensure that the code was issued to \"client_id\" in the request」",
});

export const rfcExchangeRedirectUri = defineRequirement({
  id: "rfc6749/token-request/redirect-uri-match",
  title: "redirect_uri が認可リクエストの値と一致することを確認する",
  document: rfc6749,
  section: "4.1.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3",
  keyword: "MUST",
  quote: "The authorization server MUST:",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンリクエストを受け取ったとき。リスト項目: 「ensure that the \"redirect_uri\" parameter is present if the \"redirect_uri\" parameter was included in the initial authorization request as described in Section 4.1.1, and if included ensure that their values are identical」",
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

export const requirements = [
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
] as const;
