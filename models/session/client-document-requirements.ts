import { defineRequirement } from "../../src/dsl/core.ts";
import { oauthCimd, rfc7591 } from "./documents.ts";

const clientIdentifier = "client_id が Client Identifier URL であるとき";
const onDocument = "クライアントのメタデータ文書を公開するとき";
const onFetch = "クライアントのメタデータ文書を取得するとき";
const onFailure = "クライアントのメタデータ文書を取得できないか、文書が不正なとき";
const onCache = "クライアントのメタデータをキャッシュするとき";

export const cimdUrlHttps = defineRequirement({
  id: "oauth-cimd/url/https-scheme",
  title: "Client Identifier URL のスキームを https とする",
  source: oauthCimd.section("3"),
  statement: {
    level: "MUST",
    quote: "MUST use the https URL scheme",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: clientIdentifier },
});

export const cimdUrlNoUserinfo = defineRequirement({
  id: "oauth-cimd/url/no-userinfo",
  title: "Client Identifier URL に userinfo を含めない",
  source: oauthCimd.section("3"),
  statement: {
    level: "MUST NOT",
    quote: "MUST NOT contain a userinfo component defined by [RFC3986]",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: clientIdentifier },
});

export const cimdUrlPort = defineRequirement({
  id: "oauth-cimd/url/port-allowed",
  title: "Client Identifier URL にポートを含めてよい",
  source: oauthCimd.section("3"),
  statement: {
    level: "MAY",
    quote: "MAY contain a port",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: clientIdentifier },
});

export const cimdUrlPath = defineRequirement({
  id: "oauth-cimd/url/path-required",
  title: "Client Identifier URL に / 以外のパスを含める",
  source: oauthCimd.section("3"),
  statement: {
    level: "MUST",
    quote: "MUST contain a path component other than /",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: clientIdentifier },
});

export const cimdUrlNoDotSegments = defineRequirement({
  id: "oauth-cimd/url/no-dot-segments",
  title: "Client Identifier URL のパスに . と .. の要素を含めない",
  source: oauthCimd.section("3"),
  statement: {
    level: "MUST NOT",
    quote: "MUST NOT contain single-dot or double-dot path components",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: clientIdentifier },
});

export const cimdUrlNoQuery = defineRequirement({
  id: "oauth-cimd/url/no-query",
  title: "Client Identifier URL にクエリを含めない",
  source: oauthCimd.section("3"),
  statement: {
    level: "SHOULD NOT",
    quote: "SHOULD NOT contain a query component",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: clientIdentifier },
});

export const cimdUrlNoFragment = defineRequirement({
  id: "oauth-cimd/url/no-fragment",
  title: "Client Identifier URL にフラグメントを含めない",
  source: oauthCimd.section("3"),
  statement: {
    level: "MUST NOT",
    quote: "MUST NOT contain a fragment component",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: clientIdentifier },
});

export const cimdUrlComparison = defineRequirement({
  id: "oauth-cimd/url/simple-comparison",
  title: "Client Identifier URL を文字列として比べる",
  source: oauthCimd.section("3"),
  statement: {
    level: "MUST",
    quote: "Client Identifier URLs MUST be compared using simple string comparison, as defined in Section 6.2.1 of [RFC3986].",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: "Client Identifier URL を比べるとき" },
});

export const cimdUrlNotNormalized = defineRequirement({
  id: "oauth-cimd/url/no-normalization",
  title: "認可サーバーは Client Identifier URL を正規化せずに比べる",
  source: oauthCimd.section("3"),
  statement: {
    level: "MUST NOT",
    quote: "as the Authorization Server MUST NOT normalize Client Identifier URLs when performing comparison.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "Client Identifier URL を比べるとき" },
});

export const cimdUrlClientNormalizes = defineRequirement({
  id: "oauth-cimd/url/client-normalizes",
  title: "クライアントは自分の Client Identifier URL を正規化する",
  source: oauthCimd.section("3"),
  statement: {
    level: "SHOULD",
    quote: "The client SHOULD normalize its Client Identifier URL as described in Sections 6.2.2 and 6.2.3 of [RFC3986],",
    verified: true,
  },
  applicability: { subject: "RP", condition: "クライアントが Client Identifier URL を決めるとき" },
});

export const cimdDocumentClientId = defineRequirement({
  id: "oauth-cimd/document/client-id",
  title: "文書の client_id を Client Identifier URL と一致させる",
  source: oauthCimd.section("4"),
  statement: {
    level: "MUST",
    quote: "MUST contain a client_id property whose value MUST match the Client Identifier URL",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onDocument },
});

export const cimdDocumentFetchedUrl = defineRequirement({
  id: "oauth-cimd/document/fetched-url",
  title: "文書の client_id を、文書の取得に使った URL と一致させる",
  source: oauthCimd.section("4"),
  statement: {
    level: "MUST",
    quote: "which MUST also match the URL that the authorization server used to fetch the document;",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onFetch },
});

export const cimdDocumentStatus = defineRequirement({
  id: "oauth-cimd/document/status-ok",
  title: "文書を HTTP 200 で返す",
  source: oauthCimd.section("4"),
  statement: {
    level: "MUST",
    quote: "The Client ID Metadata Document MUST be served with a 200 OK HTTP status code.",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onDocument },
});

export const cimdNoClientSecret = defineRequirement({
  id: "oauth-cimd/restrictions/no-client-secret",
  title: "文書に client_secret と client_secret_expires_at を含めない",
  source: oauthCimd.section("4.1"),
  statement: {
    level: "MUST NOT",
    quote: "the client_secret and client_secret_expires_at properties MUST NOT be used",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onDocument },
});

export const cimdSharedSecretMethods = defineRequirement({
  id: "oauth-cimd/restrictions/auth-methods",
  title: "認証の方式を示す2つの項目に、禁じられた方式を含めない",
  source: oauthCimd.section("4.1"),
  statement: {
    level: "MUST NOT",
    quote: "the token_endpoint_auth_method and token_endpoint_auth_methods_supported properties MUST NOT include",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onDocument },
});

export const cimdSharedSecretMethodsAny = defineRequirement({
  id: "oauth-cimd/restrictions/shared-secret-methods",
  title: "共有の秘密を使うすべての方式を禁じる",
  source: oauthCimd.section("4.1"),
  statement: {
    level: "語なし",
    quote: "or any other method based around a shared symmetric secret",
    verified: true,
    leadIn: cimdSharedSecretMethods,
  },
  applicability: { subject: "明示なし", condition: onDocument },
});

export const cimdNoPrivateKey = defineRequirement({
  id: "oauth-cimd/restrictions/no-private-key",
  title: "文書に秘密鍵を含めない",
  source: oauthCimd.section("4.1"),
  statement: {
    level: "MUST NOT",
    quote: "private key material MUST NOT be included in the Client ID Metadata Document;",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onDocument },
});

export const cimdOneKeySource = defineRequirement({
  id: "oauth-cimd/restrictions/one-key-source",
  title: "jwks_uri と jwks を併記しない",
  source: oauthCimd.section("4.1"),
  statement: {
    level: "MUST NOT",
    quote: "The \"jwks_uri\" and \"jwks\" parameters MUST NOT both be present in the same request or response, as described in [RFC7591]",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onDocument },
});

export const cimdRedirectRegistration = defineRequirement({
  id: "oauth-cimd/redirect/registration-required",
  title: "認可サーバーは redirect_uri の登録を求める",
  source: oauthCimd.section("4.2"),
  statement: {
    level: "MUST",
    quote: "According to [RFC9700], the authorization server MUST require registration of redirect URLs",
    verified: true,
  },
  applicability: { subject: "OP", condition: "redirect_uri を使うグラントのとき" },
});

export const cimdRedirectExact = defineRequirement({
  id: "oauth-cimd/redirect/exact-match",
  title: "認可リクエストの redirect_uri を、登録した値と文字列として比べる",
  source: oauthCimd.section("4.2"),
  statement: {
    level: "MUST",
    quote: "and MUST ensure that the redirect URL in an authorization request is an exact match (using simple string comparison) of a registered redirect URL.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "認可リクエストを受け取ったとき" },
});

export const cimdRedirectLoopback = defineRequirement({
  id: "oauth-cimd/redirect/loopback-exception",
  title: "ループバックの redirect_uri では、ポートの違いを許す",
  source: oauthCimd.section("4.2"),
  statement: {
    level: "語なし",
    quote: "An exception is made for redirect URIs on the loopback network interface, which allow for randomly assigned ports.",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: "redirect_uri がループバックのインターフェースを指すとき" },
});

export const cimdAuthNoneAssumed = defineRequirement({
  id: "oauth-cimd/client-auth/none-assumed",
  title: "認証の方式を示す項目がどちらも無ければ、none とみなす",
  source: oauthCimd.section("5"),
  statement: {
    level: "MUST",
    quote: "the authorization server MUST assume the token endpoint authentication method of none.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書に token_endpoint_auth_method も token_endpoint_auth_methods_supported も無いとき" },
});

export const cimdAuthNoDefault = defineRequirement({
  id: "oauth-cimd/client-auth/no-registration-default",
  title: "token_endpoint_auth_method に RFC 7591 の既定値を使わない",
  source: oauthCimd.section("5"),
  statement: {
    level: "MUST NOT",
    quote: "Authorization servers MUST NOT apply the default value of token_endpoint_auth_method defined in Section 2 of [RFC7591],",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書に token_endpoint_auth_method が無いとき" },
});

export const cimdAuthRecognizesList = defineRequirement({
  id: "oauth-cimd/client-auth/recognize-list",
  title: "token_endpoint_auth_methods_supported の有無を認識する",
  source: oauthCimd.section("5"),
  statement: {
    level: "MUST",
    quote: "Authorization servers MUST recognise the presence of the token_endpoint_auth_methods_supported property, even if they do not",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書を読み取るとき" },
});

export const cimdAuthMethodListed = defineRequirement({
  id: "oauth-cimd/client-auth/method-listed",
  title: "token_endpoint_auth_method の値を、token_endpoint_auth_methods_supported に含める",
  source: oauthCimd.section("5"),
  statement: {
    level: "MUST",
    quote: "then the value in token_endpoint_auth_method MUST be included within token_endpoint_auth_methods_supported",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: "文書に2つの項目がどちらもあるとき" },
});

export const cimdAuthSelectSupported = defineRequirement({
  id: "oauth-cimd/client-auth/select-supported",
  title: "クライアントが挙げた方式から、対応する方式を選ぶ",
  source: oauthCimd.section("5"),
  statement: {
    level: "SHOULD",
    quote: "An authorization server SHOULD select one of the values in token_endpoint_auth_methods_supported that it supports",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書に token_endpoint_auth_methods_supported があるとき" },
});

export const cimdAuthIgnoreUnsupported = defineRequirement({
  id: "oauth-cimd/client-auth/ignore-unsupported",
  title: "対応しない方式が残っていても誤りとしない",
  source: oauthCimd.section("5"),
  statement: {
    level: "SHOULD NOT",
    quote: "that it supports, and SHOULD NOT consider it an error that it does not support the remaining values",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書の token_endpoint_auth_methods_supported に、対応する方式としない方式があるとき" },
});

export const cimdAuthRejectCredentials = defineRequirement({
  id: "oauth-cimd/client-auth/reject-credentials",
  title: "none のクライアントが認証情報を送ったら invalid_client で拒否する",
  source: oauthCimd.section("5"),
  statement: {
    level: "MUST",
    quote: "the authorization server MUST reject the request with invalid_client.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "認証の方式が none と決まったクライアントが、トークンリクエストに認証情報を付けたとき" },
});

export const cimdAuthUnsupported = defineRequirement({
  id: "oauth-cimd/client-auth/abort-unsupported",
  title: "対応する方式が1つも無ければ、認可リクエストとトークンリクエストを invalid_client で中止する",
  source: oauthCimd.section("5"),
  statement: {
    level: "MUST",
    quote: "the authorization server MUST abort the authorization request and token requests with invalid_client.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書が宣言した認証の方式に、認可サーバーが1つも対応していないとき" },
});

export const cimdFetch = defineRequirement({
  id: "oauth-cimd/discovery/fetch",
  title: "Client Identifier URL から文書を自動で取得する",
  source: oauthCimd.section("6"),
  statement: {
    level: "SHOULD",
    quote: "Authorization servers SHOULD automatically fetch the Client ID Metadata Document at the Client Identifier URL to retrieve",
    verified: true,
  },
  applicability: { subject: "OP", condition: clientIdentifier },
});

export const cimdIntersection = defineRequirement({
  id: "oauth-cimd/discovery/intersection",
  title: "grant_types と response_types を、対応する値との共通部分に絞る",
  source: oauthCimd.section("6"),
  statement: {
    level: "MUST",
    quote: "The Authorization Server MUST filter the grant_types and response_types array-valued fields and find the intersection",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書を読み取るとき" },
});

export const cimdEmptyIntersection = defineRequirement({
  id: "oauth-cimd/discovery/empty-intersection",
  title: "grant_types か response_types の共通部分が空なら拒否する",
  source: oauthCimd.section("6"),
  statement: {
    level: "MUST",
    quote: "If the intersection of either of these two properties is empty, the Authorization Server MUST reject the request with",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書の grant_types か response_types に、対応する値が無いとき" },
});

export const cimdAcceptHeader = defineRequirement({
  id: "oauth-cimd/discovery/accept-header",
  title: "文書の取得で application/json の Accept ヘッダーを送る",
  source: oauthCimd.section("6"),
  statement: {
    level: "SHOULD",
    quote: "The Authorization Server SHOULD send an Accept header of application/json as described in Section 12.5.1 of [RFC9110]",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFetch },
});

export const cimdRefetch = defineRequirement({
  id: "oauth-cimd/discovery/refetch",
  title: "文書を定期的に取得し直す",
  source: oauthCimd.section("6"),
  statement: {
    level: "SHOULD",
    quote: "Authorization servers SHOULD periodically re-fetch the Client ID Metadata Document as the contents may change over time.",
    verified: true,
  },
  applicability: { subject: "OP", condition: onCache },
});

export const cimdOtherStatus = defineRequirement({
  id: "oauth-cimd/discovery/other-status",
  title: "200 以外の状態コードをエラーの応答として扱う",
  source: oauthCimd.section("6"),
  statement: {
    level: "MUST",
    quote: "The authorization server MUST treat all other HTTP status codes as an error response, as described in Section 6.1.",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFetch },
});

export const cimdNoRedirectFollowing = defineRequirement({
  id: "oauth-cimd/discovery/no-redirect-following",
  title: "文書の取得で HTTP のリダイレクトを自動で追従しない",
  source: oauthCimd.section("6"),
  statement: {
    level: "MUST NOT",
    quote: "The authorization server MUST NOT automatically follow HTTP redirects when fetching the Client ID Metadata Document.",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFetch },
});

export const cimdAbortOnFailure = defineRequirement({
  id: "oauth-cimd/discovery-error/abort",
  title: "文書の取得に失敗したら認可リクエストを中止する",
  source: oauthCimd.section("6.1"),
  statement: {
    level: "SHOULD",
    quote: "SHOULD abort the authorization request",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書の取得を試みて失敗したとき" },
});

export const cimdNoRedirectOnFailure = defineRequirement({
  id: "oauth-cimd/discovery-error/no-redirect",
  title: "文書を取得できないか不正なら、クライアントへリダイレクトしない",
  source: oauthCimd.section("6.1"),
  statement: {
    level: "MUST NOT",
    quote: "MUST NOT redirect the user agent to the client",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFailure },
});

export const cimdInformUser = defineRequirement({
  id: "oauth-cimd/discovery-error/inform-user",
  title: "文書を取得できないか不正なら、利用者にエラーを知らせる",
  source: oauthCimd.section("6.1"),
  statement: {
    level: "SHOULD",
    quote: "and SHOULD inform the user of the error.",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFailure },
});

export const cimdTokenEndpointFailure = defineRequirement({
  id: "oauth-cimd/discovery-error/token-endpoint",
  title: "トークンエンドポイントでは invalid_client を返す",
  source: oauthCimd.section("6.1"),
  statement: {
    level: "MUST",
    quote: "At the token endpoint or pushed authorization request endpoint, the authorization server MUST return an invalid_client error,",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFailure },
});

export const cimdKeepCached = defineRequirement({
  id: "oauth-cimd/discovery-error/keep-cached",
  title: "一時的な失敗では、キャッシュした正しいメタデータを捨てない",
  source: oauthCimd.section("6.1"),
  statement: {
    level: "SHOULD NOT",
    quote: "An authorization server SHOULD NOT discard previously cached valid client metadata on transient failures.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書の取得が一時的に失敗したとき" },
});

export const cimdCacheHeaders = defineRequirement({
  id: "oauth-cimd/cache/http-headers",
  title: "HTTP のキャッシュのヘッダーに従う",
  source: oauthCimd.section("6.2"),
  statement: {
    level: "SHOULD",
    quote: "The authorization server SHOULD respect HTTP cache headers [RFC9111] when caching client metadata.",
    verified: true,
  },
  applicability: { subject: "OP", condition: onCache },
});

export const cimdCacheMaximum = defineRequirement({
  id: "oauth-cimd/cache/maximum",
  title: "キャッシュの期間に上限を設ける",
  source: oauthCimd.section("6.2"),
  statement: {
    level: "SHOULD",
    quote: "The authorization server SHOULD enforce a maximum effective cache duration regardless of the cache directives in the response",
    verified: true,
  },
  applicability: { subject: "OP", condition: onCache },
});

export const cimdCacheMinimum = defineRequirement({
  id: "oauth-cimd/cache/minimum",
  title: "指示が無ければ、キャッシュの期間に下限を設ける",
  source: oauthCimd.section("6.2"),
  statement: {
    level: "SHOULD",
    quote: "The authorization server SHOULD also enforce a minimum effective cache duration when none is otherwise indicated.",
    verified: true,
  },
  applicability: { subject: "OP", condition: "応答にキャッシュの期間の指示が無いとき" },
});

export const cimdCacheNoErrors = defineRequirement({
  id: "oauth-cimd/cache/no-errors",
  title: "エラーの応答をキャッシュしない",
  source: oauthCimd.section("6.2"),
  statement: {
    level: "MUST NOT",
    quote: "The authorization server MUST NOT cache error responses.",
    verified: true,
  },
  applicability: { subject: "OP", condition: onCache },
});

export const cimdCacheNoInvalid = defineRequirement({
  id: "oauth-cimd/cache/no-invalid-documents",
  title: "不正な文書をキャッシュしない",
  source: oauthCimd.section("6.2"),
  statement: {
    level: "MUST NOT",
    quote: "The authorization server also MUST NOT cache documents which are invalid or malformed.",
    verified: true,
  },
  applicability: { subject: "OP", condition: onCache },
});

export const cimdRateLimit = defineRequirement({
  id: "oauth-cimd/cache/rate-limit",
  title: "繰り返しの取得を避けるため、回数を制限してよい",
  source: oauthCimd.section("6.2"),
  statement: {
    level: "MAY",
    quote: "The authorization server MAY implement rate limiting or other measures to avoid repeatedly fetching",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFetch },
});

export const cimdResponseIss = defineRequirement({
  id: "oauth-cimd/authorization-response/iss",
  title: "認可応答に iss を含める",
  source: oauthCimd.section("7"),
  statement: {
    level: "MUST",
    quote: "The authorization response MUST include the iss parameter, as defined in [RFC9207].",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: "認可応答を返すとき" },
});

export const cimdMetadataSupport = defineRequirement({
  id: "oauth-cimd/server-metadata/support",
  title: "対応していることを認可サーバーのメタデータで示す",
  source: oauthCimd.section("8"),
  statement: {
    level: "MUST",
    quote: "Authorization servers that publish Authorization Server Metadata [RFC8414] MUST include the following property to signal",
    verified: true,
  },
  applicability: { subject: "OP", condition: "認可サーバーのメタデータを公開するとき" },
});

export const cimdIdentifierConfusion = defineRequirement({
  id: "oauth-cimd/url/confusion",
  title: "ほかの主体の識別子と等しい Client Identifier URL を拒否する",
  source: oauthCimd.section("10.1"),
  statement: {
    level: "SHOULD",
    quote: "To prevent token confusion attacks, an authorization server SHOULD reject a Client Identifier URL that is equal, using simple",
    verified: true,
  },
  applicability: { subject: "OP", condition: clientIdentifier },
});

export const cimdIdentifierConfusionTargets = defineRequirement({
  id: "oauth-cimd/url/confusion-targets",
  title: "比べる相手は、自分の発行者の識別子と、信頼する主体の識別子とする",
  source: oauthCimd.section("10.1"),
  statement: {
    level: "語なし",
    quote: "to its own issuer identifier, or to the identifier of any authorization server",
    verified: true,
  },
  applicability: { subject: "OP", condition: clientIdentifier },
});

export const cimdHostnameDisplay = defineRequirement({
  id: "oauth-cimd/display/hostname",
  title: "認可の画面に client_id のホスト名を表示する",
  source: oauthCimd.section("10.6"),
  statement: {
    level: "SHOULD",
    quote: "The authorization server SHOULD display the hostname of the client_id on the authorization interface,",
    verified: true,
  },
  applicability: { subject: "OP", condition: "認可の画面を表示するとき" },
});

export const cimdSpecialUseAddresses = defineRequirement({
  id: "oauth-cimd/ssrf/special-use-addresses",
  title: "特別用途の IP アドレスに解決する URL から取得しない",
  source: oauthCimd.section("10.7"),
  statement: {
    level: "MUST NOT",
    quote: "Authorization servers MUST NOT fetch a Client ID Metadata Document URL or any URLs contained within",
    verified: true,
  },
  applicability: { subject: "OP", condition: "文書の URL か、文書に含まれる URL が、特別用途の IP アドレスに解決するとき" },
});

export const cimdLoopbackFetchProduction = defineRequirement({
  id: "oauth-cimd/ssrf/no-loopback-in-production",
  title: "ループバックからの取得を許す例外を、本番の配備で使わない",
  source: oauthCimd.section("10.7"),
  statement: {
    level: "MUST NOT",
    quote: "Authorization servers MUST NOT apply this exception in production deployments, since doing so would allow",
    verified: true,
  },
  applicability: { subject: "OP", condition: "本番に配備するとき" },
});

export const cimdSizeLimit = defineRequirement({
  id: "oauth-cimd/document-size/limit",
  title: "読み取って処理するデータの量を制限する",
  source: oauthCimd.section("10.11"),
  statement: {
    level: "SHOULD",
    quote: "Instead, authorization servers SHOULD limit the amount of data they read and process when fetching a Client ID Metadata Document",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFetch },
});

export const cimdSizeRecommended = defineRequirement({
  id: "oauth-cimd/document-size/recommended",
  title: "読み取る大きさの上限として5キロバイトを勧める",
  source: oauthCimd.section("10.11"),
  statement: {
    level: "語なし",
    quote: "The recommended maximum size to read is 5 kilobytes",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: onFetch },
});

export const cimdDecisionScope = defineRequirement({
  id: "oauth-cimd/prior-decision/scope",
  title: "保存した認可の判断を、Client Identifier URL と resource の組ごとに分ける",
  source: oauthCimd.section("10.12"),
  statement: {
    level: "MUST",
    quote: "Any mechanism an authorization server uses to persist or reuse a prior authorization decision for a client MUST be scoped",
    verified: true,
  },
  applicability: { subject: "明示なし", condition: "以前の認可の判断を保存するか、再利用するとき" },
});

export const cimdFetchPrivacy = defineRequirement({
  id: "oauth-cimd/privacy/no-user-information",
  title: "文書の取得で、Cookie、利用者の情報、不要なヘッダーを送らない",
  source: oauthCimd.section("11.1"),
  statement: {
    level: "SHOULD",
    quote: "Authorization servers SHOULD avoid sending cookies, user-specific information, or unnecessary request headers when",
    verified: true,
  },
  applicability: { subject: "OP", condition: onFetch },
});

export const rfc7591GrantTypesDefault = defineRequirement({
  id: "rfc7591/metadata/grant-types-default",
  title: "grant_types の省略は authorization_code だけを表す",
  source: rfc7591.section("2"),
  statement: {
    level: "語なし",
    quote: "If omitted, the default behavior is that the client will use only the \"authorization_code\" Grant Type.",
    verified: true,
  },
  applicability: { subject: "RP", condition: "クライアントのメタデータに grant_types が無いとき" },
});

export const rfc7591ResponseTypesDefault = defineRequirement({
  id: "rfc7591/metadata/response-types-default",
  title: "response_types の省略は code だけを表す",
  source: rfc7591.section("2"),
  statement: {
    level: "語なし",
    quote: "If omitted, the default is that the client will use only the \"code\" response type.",
    verified: true,
  },
  applicability: { subject: "RP", condition: "クライアントのメタデータに response_types が無いとき" },
});

export const rfc7591UnknownIgnored = defineRequirement({
  id: "rfc7591/metadata/unknown-ignored",
  title: "理解できないメタデータを無視する",
  source: rfc7591.section("2"),
  statement: {
    level: "MUST",
    quote: "The authorization server MUST ignore any client metadata sent by the client that it does not understand",
    verified: true,
  },
  applicability: { subject: "OP", condition: "クライアントが、認可サーバーの理解できないメタデータを送ったとき" },
});

export const clientDocumentRequirements = [
  cimdUrlHttps,
  cimdUrlNoUserinfo,
  cimdUrlPort,
  cimdUrlPath,
  cimdUrlNoDotSegments,
  cimdUrlNoQuery,
  cimdUrlNoFragment,
  cimdUrlComparison,
  cimdUrlNotNormalized,
  cimdUrlClientNormalizes,
  cimdDocumentClientId,
  cimdDocumentFetchedUrl,
  cimdDocumentStatus,
  cimdNoClientSecret,
  cimdSharedSecretMethods,
  cimdSharedSecretMethodsAny,
  cimdNoPrivateKey,
  cimdOneKeySource,
  cimdRedirectRegistration,
  cimdRedirectExact,
  cimdRedirectLoopback,
  cimdAuthNoneAssumed,
  cimdAuthNoDefault,
  cimdAuthRecognizesList,
  cimdAuthMethodListed,
  cimdAuthSelectSupported,
  cimdAuthIgnoreUnsupported,
  cimdAuthRejectCredentials,
  cimdAuthUnsupported,
  cimdFetch,
  cimdIntersection,
  cimdEmptyIntersection,
  cimdAcceptHeader,
  cimdRefetch,
  cimdOtherStatus,
  cimdNoRedirectFollowing,
  cimdAbortOnFailure,
  cimdNoRedirectOnFailure,
  cimdInformUser,
  cimdTokenEndpointFailure,
  cimdKeepCached,
  cimdCacheHeaders,
  cimdCacheMaximum,
  cimdCacheMinimum,
  cimdCacheNoErrors,
  cimdCacheNoInvalid,
  cimdRateLimit,
  cimdResponseIss,
  cimdMetadataSupport,
  cimdIdentifierConfusion,
  cimdIdentifierConfusionTargets,
  cimdHostnameDisplay,
  cimdSpecialUseAddresses,
  cimdLoopbackFetchProduction,
  cimdSizeLimit,
  cimdSizeRecommended,
  cimdDecisionScope,
  cimdFetchPrivacy,
  rfc7591GrantTypesDefault,
  rfc7591ResponseTypesDefault,
  rfc7591UnknownIgnored,
] as const;
