import { defineRequirement } from "../../src/dsl/core.ts";
import { oidcCore, oidcDiscovery, rfc6749, rfc6750, rfc9700 } from "./documents.ts";

export const bearerOneMethod = defineRequirement({
  id: "rfc6750/request/one-method",
  title: "アクセストークンを送る方法を1つに限る",
  document: rfc6750,
  section: "2",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-2",
  keyword: "MUST NOT",
  quote: "Clients MUST NOT use more than one method to transmit the token in each request.",
  quoteVerified: true,
  subject: "RP",
  condition: "アクセストークンを送るとき",
});

export const bearerHeader = defineRequirement({
  id: "rfc6750/request/header",
  title: "Authorization ヘッダーのアクセストークンを受け付ける",
  document: rfc6750,
  section: "2.1",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-2.1",
  keyword: "MUST",
  quote: "Resource servers MUST support this method.",
  quoteVerified: true,
  subject: "その他",
  condition: "アクセストークンを受け取るとき",
});

export const bearerForm = defineRequirement({
  id: "rfc6750/request/form-body",
  title: "本文の access_token を受け付けてよい",
  document: rfc6750,
  section: "2.2",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-2.2",
  keyword: "MAY",
  quote: "Resource servers MAY support this method.",
  quoteVerified: true,
  subject: "その他",
  condition: "本文が application/x-www-form-urlencoded のとき",
});

export const bearerChallenge = defineRequirement({
  id: "rfc6750/challenge/include",
  title: "認証できないリクエストに WWW-Authenticate を返す",
  document: rfc6750,
  section: "3",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-3",
  keyword: "MUST",
  quote: "the resource server MUST include the HTTP \"WWW-Authenticate\" response header field",
  quoteVerified: true,
  subject: "その他",
  condition: "認証情報が無いか、アクセストークンが利用を許さないとき",
});

export const bearerScheme = defineRequirement({
  id: "rfc6750/challenge/scheme",
  title: "WWW-Authenticate の方式を Bearer とする",
  document: rfc6750,
  section: "3",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-3",
  keyword: "MUST",
  quote: "All challenges defined by this specification MUST use the auth-scheme value \"Bearer\".",
  quoteVerified: true,
  subject: "その他",
  condition: "WWW-Authenticate を返すとき",
});

export const bearerErrorAttribute = defineRequirement({
  id: "rfc6750/challenge/error",
  title: "アクセストークンの認証に失敗したら error を含める",
  document: rfc6750,
  section: "3",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-3",
  keyword: "SHOULD",
  quote: "If the protected resource request included an access token and failed authentication, the resource server SHOULD include the \"error\" attribute",
  quoteVerified: true,
  subject: "その他",
  condition: "アクセストークンを含むリクエストの認証に失敗したとき",
});

export const bearerInvalidRequest = defineRequirement({
  id: "rfc6750/error/invalid-request",
  title: "形式の誤りに invalid_request と HTTP 400 を返す",
  document: rfc6750,
  section: "3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1",
  keyword: "SHOULD",
  quote: "uses more than one method for including an access token, or is otherwise malformed. The resource server SHOULD respond with the HTTP 400 (Bad Request) status code.",
  quoteVerified: true,
  subject: "その他",
  condition: "リクエストの形式が正しくないとき",
});

export const bearerInvalidToken = defineRequirement({
  id: "rfc6750/error/invalid-token",
  title: "使えないアクセストークンに invalid_token と HTTP 401 を返す",
  document: rfc6750,
  section: "3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1",
  keyword: "SHOULD",
  quote: "The access token provided is expired, revoked, malformed, or invalid for other reasons. The resource SHOULD respond with the HTTP 401 (Unauthorized) status code.",
  quoteVerified: true,
  subject: "その他",
  condition: "アクセストークンが期限切れ、失効済み、形式の誤りのいずれかのとき",
});

export const bearerNoInformation = defineRequirement({
  id: "rfc6750/error/no-information",
  title: "認証情報が無ければエラーコードを返さない",
  document: rfc6750,
  section: "3.1",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1",
  keyword: "SHOULD NOT",
  quote: "the resource server SHOULD NOT include an error code or other error information",
  quoteVerified: true,
  subject: "その他",
  condition: "リクエストに認証情報が無いとき",
});

export const bearerUnguessable = defineRequirement({
  id: "rfc6750/token/unguessable",
  title: "参照として使うアクセストークンを推測できない値にする",
  document: rfc6750,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-5.2",
  keyword: "MUST",
  quote: "Such references MUST be infeasible for an attacker to guess",
  quoteVerified: true,
  subject: "明示なし",
  condition: "アクセストークンが、認可の情報への参照であるとき",
});

export const bearerLifetimeLimited = defineRequirement({
  id: "rfc6750/token/lifetime-limited",
  title: "アクセストークンの有効期間を限る",
  document: rfc6750,
  section: "5.2",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-5.2",
  keyword: "MUST",
  quote: "the lifetime of the token MUST be limited",
  quoteVerified: true,
  subject: "明示なし",
  condition: "アクセストークンを発行するとき",
});

export const bearerShortLived = defineRequirement({
  id: "rfc6750/token/short-lived",
  title: "アクセストークンの有効期間を1時間以下にする",
  document: rfc6750,
  section: "5.3",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-5.3",
  keyword: "SHOULD",
  quote: "Token servers SHOULD issue short-lived (one hour or less) bearer tokens",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンを発行するとき",
});

export const bearerNoUrl = defineRequirement({
  id: "rfc6750/token/no-url",
  title: "アクセストークンを URL で渡さない",
  document: rfc6750,
  section: "5.3",
  url: "https://www.rfc-editor.org/rfc/rfc6750.html#section-5.3",
  keyword: "SHOULD NOT",
  quote: "Bearer tokens SHOULD NOT be passed in page URLs",
  quoteVerified: true,
  subject: "明示なし",
  condition: "アクセストークンを渡すとき",
});

export const coreAccessTokenLifetime = defineRequirement({
  id: "oidc-core/access-token/short-lifetime",
  title: "アクセストークンの有効期間を短くする",
  document: oidcCore,
  section: "16.18",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#TokenLifetime",
  keyword: "SHOULD",
  quote: "Access Token lifetimes SHOULD therefore be kept to single use or very short lifetimes.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "アクセストークンを発行するとき",
});

export const coreUserInfoMethods = defineRequirement({
  id: "oidc-core/userinfo/methods",
  title: "UserInfo エンドポイントで GET と POST を受け付ける",
  document: oidcCore,
  section: "5.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#UserInfo",
  keyword: "MUST",
  quote: "The UserInfo Endpoint MUST support the use of the HTTP GET and HTTP POST methods",
  quoteVerified: true,
  subject: "OP",
  condition: "UserInfo エンドポイント",
});

export const coreUserInfoBearer = defineRequirement({
  id: "oidc-core/userinfo/bearer",
  title: "UserInfo エンドポイントで Bearer のアクセストークンを受け付ける",
  document: oidcCore,
  section: "5.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#UserInfo",
  keyword: "MUST",
  quote: "The UserInfo Endpoint MUST accept Access Tokens as OAuth 2.0 Bearer Token Usage",
  quoteVerified: true,
  subject: "OP",
  condition: "UserInfo エンドポイント",
});

export const coreUserInfoCors = defineRequirement({
  id: "oidc-core/userinfo/cors",
  title: "UserInfo エンドポイントで CORS に対応する",
  document: oidcCore,
  section: "5.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#UserInfo",
  keyword: "SHOULD",
  quote: "The UserInfo Endpoint SHOULD support the use of Cross-Origin Resource Sharing (CORS)",
  quoteVerified: true,
  subject: "OP",
  condition: "UserInfo エンドポイント",
});

export const coreUserInfoOmit = defineRequirement({
  id: "oidc-core/userinfo/omit-missing",
  title: "返さないクレームの名前を、応答から省く",
  document: oidcCore,
  section: "5.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#UserInfoResponse",
  keyword: "SHOULD",
  quote: "If a Claim is not returned, that Claim Name SHOULD be omitted from the JSON object representing the Claims",
  quoteVerified: true,
  subject: "明示なし",
  condition: "クレームを返さないとき",
});

export const coreUserInfoSub = defineRequirement({
  id: "oidc-core/userinfo/sub",
  title: "UserInfo の応答に sub を必ず含める",
  document: oidcCore,
  section: "5.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#UserInfoResponse",
  keyword: "MUST",
  quote: "The sub (subject) Claim MUST always be returned in the UserInfo Response.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "UserInfo の応答を返すとき",
});

export const coreUserInfoJson = defineRequirement({
  id: "oidc-core/userinfo/content-type",
  title: "UserInfo の応答を application/json で返す",
  document: oidcCore,
  section: "5.3.2",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#UserInfoResponse",
  keyword: "MUST",
  quote: "The content-type of the HTTP response MUST be application/json if the response body is a text JSON object",
  quoteVerified: true,
  subject: "明示なし",
  condition: "UserInfo の応答が JSON のとき",
});

export const coreUserInfoError = defineRequirement({
  id: "oidc-core/userinfo/error",
  title: "UserInfo のエラーを Bearer のエラー応答で返す",
  document: oidcCore,
  section: "5.3.3",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#UserInfoError",
  keyword: "語なし",
  quote: "When an error condition occurs, the UserInfo Endpoint returns an Error Response as defined in Section 3 of OAuth 2.0 Bearer Token Usage",
  quoteVerified: true,
  subject: "OP",
  condition: "UserInfo エンドポイントでエラーが起きたとき",
});

export const coreScopeProfile = defineRequirement({
  id: "oidc-core/scope/profile",
  title: "profile の scope で、プロフィールのクレームを求める",
  document: oidcCore,
  section: "5.4",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims",
  keyword: "OPTIONAL",
  quote: "OPTIONAL. This scope value requests access to the End-User's default profile Claims, which are: name, family_name, given_name, middle_name, nickname, preferred_username, profile, picture, website, gender, birthdate, zoneinfo, locale, and updated_at.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "scope に profile があるとき",
});

export const coreScopeEmail = defineRequirement({
  id: "oidc-core/scope/email",
  title: "email の scope で、メールアドレスのクレームを求める",
  document: oidcCore,
  section: "5.4",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims",
  keyword: "OPTIONAL",
  quote: "OPTIONAL. This scope value requests access to the email and email_verified Claims.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "scope に email があるとき",
});

export const coreScopeAddress = defineRequirement({
  id: "oidc-core/scope/address",
  title: "address の scope で、住所のクレームを求める",
  document: oidcCore,
  section: "5.4",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims",
  keyword: "OPTIONAL",
  quote: "OPTIONAL. This scope value requests access to the address Claim.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "scope に address があるとき",
});

export const coreScopePhone = defineRequirement({
  id: "oidc-core/scope/phone",
  title: "phone の scope で、電話番号のクレームを求める",
  document: oidcCore,
  section: "5.4",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims",
  keyword: "OPTIONAL",
  quote: "OPTIONAL. This scope value requests access to the phone_number and phone_number_verified Claims.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "scope に phone があるとき",
});

export const discoveryUserInfoHttps = defineRequirement({
  id: "oidc-discovery/metadata/userinfo-endpoint-https",
  title: "UserInfo エンドポイントを https とする",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "MUST",
  quote: "This URL MUST use the https scheme and MAY contain port, path, and query parameter components.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "userinfo_endpoint",
});

export const discoveryClaimsSupported = defineRequirement({
  id: "oidc-discovery/metadata/claims-supported",
  title: "値を返しうるクレームの名前を、メタデータで示す",
  document: oidcDiscovery,
  section: "3",
  url: "https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata",
  keyword: "RECOMMENDED",
  quote: "JSON array containing a list of the Claim Names of the Claims that the OpenID Provider MAY be able to supply values for.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "claims_supported",
});

export const rfcAccessTokenConfidential = defineRequirement({
  id: "rfc6749/access-token/confidential",
  title: "アクセストークンを、通信でも保存でも秘密に保つ",
  document: rfc6749,
  section: "10.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-10.3",
  keyword: "MUST",
  quote: "MUST be kept confidential in transit and storage",
  quoteVerified: true,
  subject: "明示なし",
  condition: "アクセストークンを扱うとき",
});

export const rfcAccessTokenUnguessable = defineRequirement({
  id: "rfc6749/access-token/unguessable",
  title: "アクセストークンを、偽造も推測もできない値にする",
  document: rfc6749,
  section: "10.3",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-10.3",
  keyword: "MUST",
  quote: "The authorization server MUST ensure that access tokens cannot be generated, modified, or guessed to produce valid access tokens by unauthorized parties.",
  quoteVerified: true,
  subject: "OP",
  condition: "アクセストークンを発行するとき",
});

export const rfcCredentialGuessing = defineRequirement({
  id: "rfc6749/credentials/no-guessing",
  title: "認証に使う値を推測できなくする",
  document: rfc6749,
  section: "10.10",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-10.10",
  keyword: "MUST",
  quote: "The authorization server MUST prevent attackers from guessing access tokens, authorization codes, refresh tokens, resource owner passwords, and client credentials.",
  quoteVerified: true,
  subject: "OP",
  condition: "認証に使う値を発行するとき",
});

export const rfcCredentialProbability = defineRequirement({
  id: "rfc6749/credentials/probability",
  title: "生成した値を推測できる確率を 2^(-128) 以下にする",
  document: rfc6749,
  section: "10.10",
  url: "https://www.rfc-editor.org/rfc/rfc6749.html#section-10.10",
  keyword: "MUST",
  quote: "MUST be less than or equal to 2^(-128) and SHOULD be less than or equal to 2^(-160)",
  quoteVerified: true,
  subject: "明示なし",
  condition: "利用者が扱わない値を生成するとき",
});

export const rfc9700NoPlaintext = defineRequirement({
  id: "rfc9700/access-token/no-plaintext",
  title: "アクセストークンを平文で保存しない",
  document: rfc9700,
  section: "4.9.3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.9.3",
  keyword: "MUST",
  quote: "The resource server MUST treat access tokens like other sensitive secrets and not store or transfer them in plaintext.",
  quoteVerified: true,
  subject: "その他",
  condition: "アクセストークンを保存するか渡すとき",
});

export const rfc9700MinimumPrivilege = defineRequirement({
  id: "rfc9700/access-token/minimum-privilege",
  title: "アクセストークンの権限を必要な範囲に限る",
  document: rfc9700,
  section: "2.3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-2.3",
  keyword: "SHOULD",
  quote: "The privileges associated with an access token SHOULD be restricted to the minimum required for the particular application or use case.",
  quoteVerified: true,
  subject: "明示なし",
  condition: "アクセストークンを発行するとき",
});

export const rfc9700RedirectPrecautions = defineRequirement({
  id: "rfc9700/open-redirector/precautions",
  title: "攻撃者の宛先へのリダイレクトの脅威に予防策を取る",
  document: rfc9700,
  section: "4.11.2",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2",
  keyword: "MUST",
  quote: "The authorization server MUST take precautions to prevent these threats.",
  quoteVerified: true,
  subject: "OP",
  condition: "攻撃者が、自分の redirect_uri を登録したクライアントで認可リクエストを送るとき",
});

export const rfc9700AuthenticateBeforeRedirect = defineRequirement({
  id: "rfc9700/open-redirector/authenticate-first",
  title: "リダイレクトの前に利用者を認証し、silent authentication を除いて必要なら認証情報の入力を求める",
  document: rfc9700,
  section: "4.11.2",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2",
  keyword: "MUST",
  quote: "The authorization server MUST always authenticate the user first and, with the exception of the silent authentication use case, prompt the user for credentials when needed, before redirecting the user.",
  quoteVerified: true,
  subject: "OP",
  condition: "利用者をリダイレクトするとき",
});

export const rfc9700RedirectTrustedOnly = defineRequirement({
  id: "rfc9700/open-redirector/trusted-only",
  title: "信頼する redirect_uri にだけ自動でリダイレクトする",
  document: rfc9700,
  section: "4.11.2",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2",
  keyword: "SHOULD",
  quote: "The authorization server SHOULD only automatically redirect the user agent if it trusts the redirection URI.",
  quoteVerified: true,
  subject: "OP",
  condition: "利用者の操作なしにリダイレクトするとき",
});

export const rfc9700InformUntrusted = defineRequirement({
  id: "rfc9700/open-redirector/inform-user",
  title: "信頼しない redirect_uri であることを利用者に知らせ、判断を任せてよい",
  document: rfc9700,
  section: "4.11.2",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2",
  keyword: "MAY",
  quote: "If the URI is not trusted, the authorization server MAY inform the user and rely on the user to make the correct decision.",
  quoteVerified: true,
  subject: "OP",
  condition: "redirect_uri を信頼しないとき",
});

export const rfc9700AttackerTypes = defineRequirement({
  id: "rfc9700/attacker/all-types",
  title: "起こりうるすべての種類の攻撃者を考慮する",
  document: rfc9700,
  section: "3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-3",
  keyword: "MUST",
  quote: "Implementers MUST take into account all possible types of attackers in the environment of their OAuth implementations.",
  quoteVerified: true,
  subject: "その他",
  condition: "OAuth を実装するとき",
});

export const rfc9700WebAttacker = defineRequirement({
  id: "rfc9700/attacker/web",
  title: "攻撃者は、自分の認証情報と、知った秘密を使う",
  document: rfc9700,
  section: "3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-3",
  keyword: "語なし",
  quote: "Web attackers can use their own user credentials to create new messages as well as any secrets they learned previously.",
  quoteVerified: true,
  subject: "その他",
  condition: "攻撃者 A1",
});

export const rfc9700ResponseLeak = defineRequirement({
  id: "rfc9700/attacker/authorization-response",
  title: "攻撃者は、認可応答の内容を読む",
  document: rfc9700,
  section: "3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-3",
  keyword: "語なし",
  quote: "Attackers that can read, but not modify, the contents of the authorization response",
  quoteVerified: true,
  subject: "その他",
  condition: "攻撃者 A3",
});

export const rfc9700TokenLeak = defineRequirement({
  id: "rfc9700/attacker/access-token",
  title: "攻撃者は、アクセストークンを入手する",
  document: rfc9700,
  section: "3",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-3",
  keyword: "語なし",
  quote: "Attackers that can acquire an access token issued by an authorization server.",
  quoteVerified: true,
  subject: "その他",
  condition: "攻撃者 A5",
});

export const rfc9700StolenCode = defineRequirement({
  id: "rfc9700/code-injection/stolen-code",
  title: "code_verifier を知らない攻撃者は、盗んだコードを交換できない",
  document: rfc9700,
  section: "4.5.3.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.5.3.1",
  keyword: "語なし",
  quote: "PKCE ensures that an attacker cannot redeem a stolen authorization code at the token endpoint of the authorization server without knowledge of the code_verifier.",
  quoteVerified: true,
  subject: "その他",
  condition: "公開クライアントに発行したコードを、攻撃者が盗んだとき",
});

export const rfc9700CodeInjection = defineRequirement({
  id: "rfc9700/code-injection/verifier-mismatch",
  title: "注入したコードは、クライアントの code_verifier と一致しない",
  document: rfc9700,
  section: "4.5.3.1",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.5.3.1",
  keyword: "語なし",
  quote: "the client uses its correct verifier, but the code is associated with a code_challenge that does not match this verifier.",
  quoteVerified: true,
  subject: "その他",
  condition: "盗んだコードを、攻撃者が自分のセッションに注入したとき",
});

export const rfc9700InjectionLimit = defineRequirement({
  id: "rfc9700/code-injection/limitation",
  title: "攻撃者が被害者のリクエストの code_challenge を変えられれば、PKCE では防げない",
  document: rfc9700,
  section: "4.5.4",
  url: "https://www.rfc-editor.org/rfc/rfc9700.html#section-4.5.4",
  keyword: "語なし",
  quote: "An attacker can circumvent the countermeasures described above if they can modify the nonce or code_challenge values that are used in the victim's authorization request.",
  quoteVerified: true,
  subject: "その他",
  condition: "攻撃者が、被害者の認可リクエストの内容を選べるとき",
});

/** アクセストークン、UserInfo、秘密の保存、攻撃者についての要求 */
export const tokenRequirements = [
  bearerOneMethod,
  bearerHeader,
  bearerForm,
  bearerChallenge,
  bearerScheme,
  bearerErrorAttribute,
  bearerInvalidRequest,
  bearerInvalidToken,
  bearerNoInformation,
  bearerUnguessable,
  bearerLifetimeLimited,
  bearerShortLived,
  bearerNoUrl,
  coreAccessTokenLifetime,
  coreUserInfoMethods,
  coreUserInfoBearer,
  coreUserInfoCors,
  coreUserInfoOmit,
  coreUserInfoSub,
  coreUserInfoJson,
  coreUserInfoError,
  coreScopeProfile,
  coreScopeEmail,
  coreScopeAddress,
  coreScopePhone,
  discoveryUserInfoHttps,
  discoveryClaimsSupported,
  rfcAccessTokenConfidential,
  rfcAccessTokenUnguessable,
  rfcCredentialGuessing,
  rfcCredentialProbability,
  rfc9700NoPlaintext,
  rfc9700MinimumPrivilege,
  rfc9700RedirectPrecautions,
  rfc9700AuthenticateBeforeRedirect,
  rfc9700RedirectTrustedOnly,
  rfc9700InformUntrusted,
  rfc9700AttackerTypes,
  rfc9700WebAttacker,
  rfc9700ResponseLeak,
  rfc9700TokenLeak,
  rfc9700StolenCode,
  rfc9700CodeInjection,
  rfc9700InjectionLimit,
] as const;
