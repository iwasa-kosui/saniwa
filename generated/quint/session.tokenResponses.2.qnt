module session {
  // 検査範囲 tokenResponses: トークンエンドポイントの応答。到達するコードの状態ごとに、クライアント、認証情報、code_verifier、grant_type、形式の誤り、パラメーターの欠落をすべて組み合わせて、規則を直接確かめる。認証情報の読み取り結果は、Authorization ヘッダー、本文の client_secret、本文の client_id を組み合わせて確かめる
  // 対象: 不変条件 tokenEndpointResponses、tokenRequestChecked、tokenClientRead。到達確認 なし
  // 影響錐の縮約で除いた状態変数: accounts、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  type AccountId = str
  type BrowserId = str
  type ClientId = str
  type RequestId = str
  type CodeId = str
  type TokenId = str
  type RequestBindingId = str
  type RedirectUri = str
  type CodeVerifier = str
  type CodeChallenge = str
  type PromptParam = str
  type Duration = int
  type Prompt = | Prompt_None | Prompt_Login | Prompt_Consent | Prompt_SelectAccount | Prompt_Create
  type Scope = | Scope_Openid | Scope_Profile | Scope_Email | Scope_Address | Scope_Phone
  type Operation = | Operation_Create | Operation_SelectAccount | Operation_Login | Operation_Consent
  type RedirectError = | RedirectError_InvalidRequest | RedirectError_LoginRequired | RedirectError_AccountSelectionRequired | RedirectError_ConsentRequired | RedirectError_AccessDenied | RedirectError_UnsupportedResponseType | RedirectError_InvalidScope | RedirectError_RequestNotSupported | RedirectError_RequestUriNotSupported
  type NoRedirectReason = | NoRedirectReason_UnknownClient | NoRedirectReason_MismatchedRedirectUri
  type PromptError = | PromptError_UnknownValue
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type ExchangeError = | ExchangeError_InvalidClient | ExchangeError_InvalidGrant | ExchangeError_CodeReplayed
  type CodeState = | CodeState_Issued | CodeState_Used(TokenId)
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type Consent = { account: AccountId, client: ClientId, scope: Scope }
  type AuthRequest = { client: ClientId, redirectUri: RedirectUri, scopes: Set[Scope], prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge }
  type StartParams = { client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, challengeMethod: ChallengeMethodParam, responseType: ResponseTypeParam, scope: ScopeParam, requestObject: RequestObjectUse, malformed: bool }
  type Code = { client: ClientId, redirectUri: RedirectUri, codeChallenge: Option_CodeChallenge, scopes: Set[Scope], expiresAt: int, state: CodeState }
  type Token = { scopes: Set[Scope], expiresAt: int }
  type Context = { session: (AccountId -> int), consents: Set[Consent] }
  type Started = { request: AuthRequest, code: Option_Code }
  type Granted = { code: Code, token: Token }
  type ExchangeInput = { client: ClientId, credentials: ClientCredentials, redirectUri: RedirectUri, verifier: Option_CodeVerifier }
  type Decision = | Decision_NeedsOperation(Operation) | Decision_Ready(AccountId)
  type Authorization = | Authorization_Waiting(PendingState) | Authorization_Granted(Code) | Authorization_Rejected(Failure)
  type ApplicationType = | ApplicationType_Web | ApplicationType_Native
  type UriError = | UriError_Unparseable | UriError_PercentEncodedHost | UriError_NotLowercase | UriError_TrailingDotHost | UriError_MissingHost
  type UriScheme = str
  type UriHost = str
  type UriPath = str
  type UriQuery = str
  type UriUserinfo = str
  type UriFragment = str
  type UriParts = { scheme: UriScheme, hasAuthority: bool, userinfo: Option_UriUserinfo, host: UriHost, path: UriPath, query: Option_UriQuery, fragment: Option_UriFragment }
  type PkceRequirement = | PkceRequirement_PublicClients | PkceRequirement_AllClients
  type OpSettings = { pkce: PkceRequirement }
  type ClientSecret = str
  type ClientAuthentication = | ClientAuthentication_NoAuthentication | ClientAuthentication_SecretBasic(SecretDigest) | ClientAuthentication_SecretPost(SecretDigest)
  type ClientCredentials = | ClientCredentials_NoCredentials | ClientCredentials_BasicCredentials(ClientSecret) | ClientCredentials_PostCredentials(ClientSecret)
  type BasicCredential = { client: ClientId, secret: ClientSecret }
  type HeaderCredentials = | HeaderCredentials_NoHeader | HeaderCredentials_UnusableHeader | HeaderCredentials_BasicHeader(BasicCredential)
  type BodySecret = | BodySecret_NoSecret | BodySecret_UnreadableSecret | BodySecret_ReadableSecret(ClientSecret)
  type PresentedClient = { client: ClientId, credentials: ClientCredentials }
  type ClientRegistration = { applicationType: Option_ApplicationType, redirectUris: Set[RedirectUri], authentication: ClientAuthentication, scopes: Set[Scope] }
  type ScopeParam = str
  type GrantedScope = str
  type ResponseTypeParam = str
  type ChallengeMethodParam = str
  type RequestObjectUse = | RequestObjectUse_Absent | RequestObjectUse_Request | RequestObjectUse_RequestUri
  type ErrorCode = str
  type HeaderValue = str
  type GrantTypeParam = str
  type TokenError = | TokenError_InvalidRequest | TokenError_InvalidClient | TokenError_InvalidGrant | TokenError_UnsupportedGrantType
  type TokenParams = { malformed: bool, grantType: GrantTypeParam, code: Option_AuthorizationCode, redirectUri: Option_RedirectUri, verifier: Option_CodeVerifier, client: Option_ClientId, header: HeaderCredentials, bodySecret: BodySecret }
  type TokenRequest = { code: CodeId, input: ExchangeInput }
  type TokenResponse = { status: int, accessToken: AccessToken, tokenType: HeaderValue, expiresIn: int, scope: GrantedScope, cacheControl: HeaderValue, pragma: HeaderValue }
  type TokenErrorResponse = { status: int, error: ErrorCode, challenge: Option_HeaderValue, cacheControl: HeaderValue, pragma: HeaderValue }
  type AuthorizationCode = str
  type AccessToken = str
  type RequestSecret = str
  type SecretDigest = str
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_ApplicationType = | Option_ApplicationType_Some(ApplicationType) | Option_ApplicationType_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_AuthorizationCode = | Option_AuthorizationCode_Some(AuthorizationCode) | Option_AuthorizationCode_None
  type Option_ClientId = | Option_ClientId_Some(ClientId) | Option_ClientId_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_CodeChallenge = | Option_CodeChallenge_Some(CodeChallenge) | Option_CodeChallenge_None
  type Option_CodeVerifier = | Option_CodeVerifier_Some(CodeVerifier) | Option_CodeVerifier_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_ExchangeError = | Option_ExchangeError_Some(ExchangeError) | Option_ExchangeError_None
  type Option_HeaderValue = | Option_HeaderValue_Some(HeaderValue) | Option_HeaderValue_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Option_PresentedClient = | Option_PresentedClient_Some(PresentedClient) | Option_PresentedClient_None
  type Option_RedirectError = | Option_RedirectError_Some(RedirectError) | Option_RedirectError_None
  type Option_RedirectUri = | Option_RedirectUri_Some(RedirectUri) | Option_RedirectUri_None
  type Option_UriFragment = | Option_UriFragment_Some(UriFragment) | Option_UriFragment_None
  type Option_UriQuery = | Option_UriQuery_Some(UriQuery) | Option_UriQuery_None
  type Option_UriUserinfo = | Option_UriUserinfo_Some(UriUserinfo) | Option_UriUserinfo_None
  type Result_ClientRegistration_NoRedirectReason = | Result_ClientRegistration_NoRedirectReason_Ok(ClientRegistration) | Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason)
  type Result_Granted_ExchangeError = | Result_Granted_ExchangeError_Ok(Granted) | Result_Granted_ExchangeError_Err(ExchangeError)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  type Result_TokenRequest_TokenError = | Result_TokenRequest_TokenError_Ok(TokenRequest) | Result_TokenRequest_TokenError_Err(TokenError)
  type Result_UriParts_UriError = | Result_UriParts_UriError_Ok(UriParts) | Result_UriParts_UriError_Err(UriError)
  pure val codeLifetime: Duration = 2
  pure val accessTokenLifetime: Duration = 1
  pure val registeredClients: (ClientId -> ClientRegistration) = Map(("c1", { applicationType: Option_ApplicationType_None, redirectUris: Set("uri_callback"), authentication: ClientAuthentication_SecretBasic("digest_1"), scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c2", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_callback_slash"), authentication: ClientAuthentication_SecretPost("digest_2"), scopes: Set(Scope_Openid, Scope_Profile) }), ("c3", { applicationType: Option_ApplicationType_Some(ApplicationType_Native), redirectUris: Set("uri_custom", "uri_loopback", "uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c4", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }))
  pure val loopbackHosts: Set[UriHost] = Set("host_v4", "host_v6", "host_localhost")
  pure val initialPending: PendingState = { selected: Option_AccountId_None, done: Set(), authenticated: Option_Authentication_None }
  pure val supportedResponseTypes: Set[ResponseTypeParam] = Set("response_type_code")
  pure val supportedChallengeMethods: Set[ChallengeMethodParam] = Set("method_s256")
  pure val supportedScopes: Set[Scope] = Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone)
  pure val successStatus: int = 200
  pure val badRequestStatus: int = 400
  pure val unauthorizedStatus: int = 401
  pure val clientChallenge: HeaderValue = "header_basic"
  pure val noStore: HeaderValue = "header_no_store"
  pure val noCache: HeaderValue = "header_no_cache"
  pure val bearer: HeaderValue = "header_bearer"
  pure val supportedGrantTypes: Set[GrantTypeParam] = Set("grant_type_code")
  pure val browserIds: Set[BrowserId] = Set("b1")
  pure val clientCandidates: Set[ClientId] = Set("c1", "c3", "cx")
  pure val requestIds: Set[RequestId] = Set("q1")
  pure val codeValues: Set[AuthorizationCode] = Set("code_1")
  pure val tokenValues: Set[AccessToken] = Set("token_1")
  pure val requestSecrets: Set[RequestSecret] = Set("request_1")
  pure val maxTime: int = 2
  pure val maxAgeChoices: Set[Option_Duration] = Set(Option_Duration_None)
  pure val hintChoices: Set[Option_AccountId] = Set(Option_AccountId_None)
  pure val uriChoices: Set[RedirectUri] = Set("uri_callback", "uri_custom")
  pure val promptChoices: Set[PromptParam] = Set("prompt_empty")
  pure val verifierChoices: Set[Option_CodeVerifier] = Set(Option_CodeVerifier_None, Option_CodeVerifier_Some("verifier_rfc"))
  pure val credentialChoices: Set[ClientCredentials] = Set(ClientCredentials_NoCredentials, ClientCredentials_BasicCredentials("secret_1"), ClientCredentials_PostCredentials("secret_1"), ClientCredentials_BasicCredentials("secret_2"))
  pure val pkceChoices: Set[PkceRequirement] = Set(PkceRequirement_AllClients)
  pure val scenarioChoices: Set[int] = Set(4)
  pure val responseTypeChoices: Set[ResponseTypeParam] = Set("response_type_code")
  pure val scopeChoices: Set[ScopeParam] = Set("scope_openid")
  pure val challengeMethodChoices: Set[ChallengeMethodParam] = Set("method_s256")
  pure val requestObjectChoices: Set[RequestObjectUse] = Set(RequestObjectUse_Absent)
  pure val malformedChoices: Set[bool] = Set(false)
  
  // S256 の code_challenge を code_verifier から計算する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def s256Challenge(verifier: CodeVerifier): CodeChallenge = if ((verifier == "verifier_rfc")) "challenge_rfc" else if ((verifier == "verifier_a")) "challenge_a" else "challenge_b"
  
  // 認可の開始で、client_id からクライアントの登録内容を求める。登録内容が無ければ、リダイレクトしない失敗の理由を返す
  // 制約 session/destination/known-client: client_id が登録済みでなければ、リダイレクトしない
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  pure def registrationOf(client: ClientId): Result_ClientRegistration_NoRedirectReason = if (not(registeredClients.keys().contains(client))) Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason_UnknownClient) else Result_ClientRegistration_NoRedirectReason_Ok(registeredClients.get(client))
  
  // 認可コードから、保存に使う識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def codeIdOf(code: AuthorizationCode): CodeId = if ((code == "code_1")) "k1" else "k2"
  
  // アクセストークンから、保存に使う識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def tokenIdOf(token: AccessToken): TokenId = if ((token == "token_1")) "t1" else if ((token == "token_2")) "t2" else "t3"
  
  // 認可リクエストごとの Cookie の値から、照合に使う識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def requestBindingOf(secret: RequestSecret): RequestBindingId = if ((secret == "request_1")) "h1" else if ((secret == "request_2")) "h2" else "h3"
  
  // client_secret から、登録に使うダイジェストを求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def secretDigestOf(secret: ClientSecret): SecretDigest = if ((secret == "secret_1")) "digest_1" else "digest_2"
  
  // redirect_uri が文字列として完全一致するか判定する
  // 制約 session/redirect-uri/exact-match: redirect_uri は文字列として完全に一致する
  //   出典: rfc9700/redirect-uri/exact-match RFC 9700 2.1 (MUST)
  //   出典: rfc9700/redirect-uri/exact-equal RFC 9700 4.1.3 (MUST)
  //   出典: oidc-core/redirect-uri/exact-match OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-dcr/redirect-uris/exact-match OpenID Connect Dynamic Client Registration 1.0 2 (MUST)
  //   出典: rfc8252/registration/complete-redirect-uri RFC 8252 8.4 (MUST)
  //   出典: rfc3986/comparison/simple-string-identical RFC 3986 6.2.1 (語なし)
  //   出典: rfc3986/comparison/simple-string-codepoint RFC 3986 6.2.1 (語なし)
  pure def uriExactMatch(left: RedirectUri, right: RedirectUri): bool = (left == right)
  
  // redirect_uri を部品に分ける。解釈できなければ失敗を返す
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/redirect-uri/interpretation: 解釈できない redirect_uri は、失敗として返す
  //   出典: rfc6749/redirect-endpoint/absolute-uri RFC 6749 3.1.2 (MUST)
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  pure def parseRedirectUri(uri: RedirectUri): Result_UriParts_UriError = if ((uri == "uri_callback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_callback_slash")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", path: "path_callback_slash", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_attacker")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_attacker", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_http")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_custom")) Result_UriParts_UriError_Ok({ scheme: "scheme_custom", hasAuthority: false, userinfo: Option_UriUserinfo_None, host: "host_none", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_path")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_other", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_host")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_localhost", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else Result_UriParts_UriError_Err(UriError_Unparseable)
  
  // 登録内容の application_type を返す。省略されていれば web とする
  // 制約 session/registration/application-type-default: application_type が省略されていれば web とする
  //   出典: oidc-dcr/application-type/default-web OpenID Connect Dynamic Client Registration 1.0 2 (語なし)
  //   出典: saniwa/client/application-type-not-client-type 設計判断
  pure def effectiveApplicationType(declared: Option_ApplicationType): ApplicationType = match declared {
    | Option_ApplicationType_Some(declaredType) => declaredType
    | Option_ApplicationType_None => ApplicationType_Web
  }
  
  // redirect_uri のスキームが http で、ホストがループバックのホストか判定する
  // 制約 session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  // 制約 session/redirect-uri/http-loopback: redirect_uri のスキームが http で、ホストが、ループバックのホストである
  //   出典: oidc-core/redirect-uri/native-http OpenID Connect Core 1.0 3.1.2.1 (MAY)
  //   出典: rfc8252/loopback/any-port RFC 8252 7.3 (MUST)
  //   出典: saniwa/redirect-uri/localhost-port-exception 設計判断
  //   出典: saniwa/redirect-uri/loopback-exception-http-only 設計判断
  //   出典: saniwa/redirect-uri/loopback-literal-hosts 設計判断
  pure def isHttpLoopbackUri(uri: RedirectUri): bool = match parseRedirectUri(uri) {
    | Result_UriParts_UriError_Ok(parts) => ((parts.scheme == "scheme_http") and loopbackHosts.contains(parts.host))
    | Result_UriParts_UriError_Err(_) => false
  }
  
  // 2つの URI の部品が、ポート以外すべて一致し、どちらも userinfo とフラグメントを含まないか判定する
  // 制約 session/redirect-uri/equal-except-port: ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない
  //   出典: rfc8252/registration/loopback-exact-except-port RFC 8252 8.4 (語なし)
  //   出典: rfc9700/redirect-uri/localhost-port RFC 9700 4.1.3 (MUST)
  //   出典: saniwa/redirect-uri/no-userinfo 設計判断
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  pure def uriPartsEqualExceptPort(left: UriParts, right: UriParts): bool = (((((((((left.scheme == right.scheme) and (left.hasAuthority == right.hasAuthority)) and (left.host == right.host)) and (left.path == right.path)) and (left.query == right.query)) and (left.userinfo == Option_UriUserinfo_None)) and (right.userinfo == Option_UriUserinfo_None)) and (left.fragment == Option_UriFragment_None)) and (right.fragment == Option_UriFragment_None))
  
  // 2つの redirect_uri が、ポート以外の元の文字列として一致するか判定する。どちらかが解釈できなければ一致としない
  // 制約 session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  pure def redirectUriEqualExceptPort(left: RedirectUri, right: RedirectUri): bool = match parseRedirectUri(left) {
    | Result_UriParts_UriError_Ok(leftParts) => match parseRedirectUri(right) {
        | Result_UriParts_UriError_Ok(rightParts) => uriPartsEqualExceptPort(leftParts, rightParts)
        | Result_UriParts_UriError_Err(_) => false
      }
    | Result_UriParts_UriError_Err(_) => false
  }
  
  // 認可リクエストの redirect_uri が、登録済みの redirect_uri に一致するか判定する。登録済みの値との完全一致か、ネイティブクライアントの http のループバックでポートだけが異なる場合に一致とする
  // 制約 session/redirect-uri/loopback-port-exception: ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする
  //   出典: rfc9700/redirect-uri/localhost-port RFC 9700 4.1.3 (MUST)
  //   出典: rfc8252/loopback/any-port RFC 8252 7.3 (MUST)
  //   出典: rfc9700/redirect-uri/exact-match RFC 9700 2.1 (MUST)
  //   出典: rfc8252/registration/complete-redirect-uri RFC 8252 8.4 (MUST)
  //   出典: saniwa/redirect-uri/localhost-port-exception 設計判断
  //   出典: saniwa/redirect-uri/loopback-exception-http-only 設計判断
  pure def redirectUriMatches(applicationType: ApplicationType, registered: RedirectUri, requested: RedirectUri): bool = (uriExactMatch(registered, requested) or ((((applicationType == ApplicationType_Native) and isHttpLoopbackUri(registered)) and isHttpLoopbackUri(requested)) and redirectUriEqualExceptPort(registered, requested)))
  
  // 提示された認証情報が、登録した認証の方法と client_secret に一致するか判定する
  // 制約 session/client-auth/public: 公開クライアントは、認証情報を付けない場合だけ受け付ける
  //   出典: rfc6749/client-auth/public-not-relied RFC 6749 2.3 (MUST NOT)
  //   出典: saniwa/client/type-from-authentication 設計判断
  //   出典: saniwa/client-auth/public-without-credentials 設計判断
  // 制約 session/client-auth/basic: client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける
  //   出典: rfc6749/client-password/basic-supported RFC 6749 2.3.1 (MUST)
  //   出典: rfc6749/token-request/authenticate-client RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/client-auth OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: oidc-core/token-request/client-must-authenticate OpenID Connect Core 1.0 3.1.3.1 (MUST)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-auth/registered-method-only 設計判断
  //   出典: saniwa/client-secret/equality 設計判断
  // 制約 session/client-auth/post: client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける
  //   出典: rfc6749/client-password/request-body RFC 6749 2.3.1 (MAY)
  //   出典: rfc6749/token-request/authenticate-client RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/client-auth OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: oidc-core/token-request/client-must-authenticate OpenID Connect Core 1.0 3.1.3.1 (MUST)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-auth/registered-method-only 設計判断
  //   出典: saniwa/client-secret/equality 設計判断
  pure def credentialsMatch(registered: ClientAuthentication, presented: ClientCredentials): bool = match registered {
    | ClientAuthentication_NoAuthentication => (presented == ClientCredentials_NoCredentials)
    | ClientAuthentication_SecretBasic(basicDigest) => match presented {
        | ClientCredentials_NoCredentials => false
        | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
        | ClientCredentials_PostCredentials(_) => false
      }
    | ClientAuthentication_SecretPost(postDigest) => match presented {
        | ClientCredentials_NoCredentials => false
        | ClientCredentials_BasicCredentials(_) => false
        | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
      }
  }
  
  // トークンエンドポイントのクライアントが登録済みで、認証情報が登録内容に一致するか判定する
  // 制約 session/client-auth/known-client: 登録済みでないクライアントは、認証に失敗とする
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  pure def clientAuthenticated(client: ClientId, credentials: ClientCredentials): bool = if (registeredClients.keys().contains(client)) credentialsMatch(registeredClients.get(client).authentication, credentials) else false
  
  // OP の設定とクライアントの種別から、認可リクエストに code_challenge を必須とするか判定する
  // 制約 session/pkce/public-required: 公開クライアントには、設定によらず PKCE を必須とする
  //   出典: rfc9700/pkce/public-clients RFC 9700 2.1.1 (MUST)
  //   出典: saniwa/client/type-from-authentication 設計判断
  //   出典: saniwa/settings/pkce-requirement 設計判断
  // 制約 session/pkce/all-required: 設定がすべてのクライアントを対象とするなら、機密クライアントにも PKCE を必須とする
  //   出典: rfc9700/pkce/confidential-clients RFC 9700 2.1.1 (RECOMMENDED)
  //   出典: saniwa/settings/pkce-requirement 設計判断
  //   出典: saniwa/settings/pkce-all-clients 設計判断
  pure def pkceRequired(settings: OpSettings, authentication: ClientAuthentication): bool = ((authentication == ClientAuthentication_NoAuthentication) or (settings.pkce == PkceRequirement_AllClients))
  
  // scope の空白で区切った値のうち、対応するものを集める。大文字小文字を区別し、ほかの値は無視する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/scope/understood: 認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する
  //   出典: oidc-core/scope/unknown-ignored OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  //   出典: saniwa/scope/standard 設計判断
  pure def requestedScopes(scope: ScopeParam): Set[Scope] = if ((scope == "scope_openid")) Set(Scope_Openid) else if ((scope == "scope_openid_profile")) Set(Scope_Openid, Scope_Profile) else if ((scope == "scope_openid_email")) Set(Scope_Openid, Scope_Email) else if ((scope == "scope_openid_contact")) Set(Scope_Openid, Scope_Address, Scope_Phone) else if ((scope == "scope_empty")) Set() else if ((scope == "scope_profile")) Set(Scope_Profile) else if ((scope == "scope_similar")) Set() else Set()
  
  // 与えた scope を、openid、profile、email、address、phone の順に空白で区切った文字列にする
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/token-response/scope: トークン応答の scope は、与えた scope の値をすべて含み、ほかの値を含まない
  //   出典: rfc6749/token-response/scope RFC 6749 5.1 (REQUIRED)
  //   出典: saniwa/token-response/scope 設計判断
  pure def grantedScope(scopes: Set[Scope]): GrantedScope = if ((scopes == Set())) "granted_scope_empty" else if ((scopes == Set(Scope_Openid))) "granted_scope_openid" else if ((scopes == Set(Scope_Profile))) "granted_scope_profile" else if ((scopes == Set(Scope_Openid, Scope_Profile))) "granted_scope_openid_profile" else if ((scopes == Set(Scope_Email))) "granted_scope_email" else if ((scopes == Set(Scope_Openid, Scope_Email))) "granted_scope_openid_email" else if ((scopes == Set(Scope_Profile, Scope_Email))) "granted_scope_profile_email" else if ((scopes == Set(Scope_Openid, Scope_Profile, Scope_Email))) "granted_scope_openid_profile_email" else if ((scopes == Set(Scope_Address))) "granted_scope_address" else if ((scopes == Set(Scope_Openid, Scope_Address))) "granted_scope_openid_address" else if ((scopes == Set(Scope_Profile, Scope_Address))) "granted_scope_profile_address" else if ((scopes == Set(Scope_Openid, Scope_Profile, Scope_Address))) "granted_scope_openid_profile_address" else if ((scopes == Set(Scope_Email, Scope_Address))) "granted_scope_email_address" else if ((scopes == Set(Scope_Openid, Scope_Email, Scope_Address))) "granted_scope_openid_email_address" else if ((scopes == Set(Scope_Profile, Scope_Email, Scope_Address))) "granted_scope_profile_email_address" else if ((scopes == Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address))) "granted_scope_openid_profile_email_address" else if ((scopes == Set(Scope_Phone))) "granted_scope_phone" else if ((scopes == Set(Scope_Openid, Scope_Phone))) "granted_scope_openid_phone" else if ((scopes == Set(Scope_Profile, Scope_Phone))) "granted_scope_profile_phone" else if ((scopes == Set(Scope_Openid, Scope_Profile, Scope_Phone))) "granted_scope_openid_profile_phone" else if ((scopes == Set(Scope_Email, Scope_Phone))) "granted_scope_email_phone" else if ((scopes == Set(Scope_Openid, Scope_Email, Scope_Phone))) "granted_scope_openid_email_phone" else if ((scopes == Set(Scope_Profile, Scope_Email, Scope_Phone))) "granted_scope_profile_email_phone" else if ((scopes == Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Phone))) "granted_scope_openid_profile_email_phone" else if ((scopes == Set(Scope_Address, Scope_Phone))) "granted_scope_address_phone" else if ((scopes == Set(Scope_Openid, Scope_Address, Scope_Phone))) "granted_scope_openid_address_phone" else if ((scopes == Set(Scope_Profile, Scope_Address, Scope_Phone))) "granted_scope_profile_address_phone" else if ((scopes == Set(Scope_Openid, Scope_Profile, Scope_Address, Scope_Phone))) "granted_scope_openid_profile_address_phone" else if ((scopes == Set(Scope_Email, Scope_Address, Scope_Phone))) "granted_scope_email_address_phone" else if ((scopes == Set(Scope_Openid, Scope_Email, Scope_Address, Scope_Phone))) "granted_scope_openid_email_address_phone" else if ((scopes == Set(Scope_Profile, Scope_Email, Scope_Address, Scope_Phone))) "granted_scope_profile_email_address_phone" else if ((scopes == Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone))) "granted_scope_openid_profile_email_address_phone" else "granted_scope_empty"
  
  // 求められた scope に openid があるか判定する
  // 制約 session/scope/openid: 認可リクエストの scope は openid を含む
  //   出典: oidc-core/scope/openid OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/token-request/oidc-request OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: saniwa/scope/openid-required 設計判断
  pure def includesOpenid(scopes: Set[Scope]): bool = scopes.contains(Scope_Openid)
  
  // code_challenge があるとき、変換の方法が S256 か判定する。方法が無ければ plain を意味するため、対応しない
  // 制約 session/pkce/method-supported: code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない
  //   出典: rfc7636/code-challenge-method/unsupported-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc7636/code-challenge-method/default RFC 7636 4.3 (OPTIONAL)
  //   出典: saniwa/pkce/s256-only 設計判断
  pure def challengeMethodSupported(params: StartParams): bool = ((params.codeChallenge == Option_CodeChallenge_None) or supportedChallengeMethods.contains(params.challengeMethod))
  
  // 宛先と prompt 以外のパラメーターを検証し、受け付けられなければ、リダイレクトで返すエラーを返す。scopes には、理解する scope のうち、クライアントの登録内容に含まれる値を渡す
  // 制約 session/parameter/malformed: 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする
  //   出典: rfc6749/authorization-endpoint/parameter-once RFC 6749 3.1 (MUST NOT)
  //   出典: rfc6749/error-response/invalid-request RFC 6749 4.1.2.1 (語なし)
  //   出典: saniwa/parameter/malformed 設計判断
  //   出典: saniwa/parameter/check-order 設計判断
  // 制約 session/parameter/request-object: request パラメーターがあれば、request_not_supported の失敗にする
  //   出典: oidc-core/request-object/request-not-supported OpenID Connect Core 1.0 6.1 (MUST)
  // 制約 session/parameter/request-uri: request_uri パラメーターがあれば、request_uri_not_supported の失敗にする
  //   出典: oidc-core/request-object/request-uri-not-supported OpenID Connect Core 1.0 6.2 (MUST)
  // 制約 session/parameter/response-type-missing: response_type が無ければ、invalid_request の失敗にする
  //   出典: rfc6749/response-type/missing-or-unknown RFC 6749 3.1.1 (MUST)
  //   出典: rfc6749/error-response/invalid-request RFC 6749 4.1.2.1 (語なし)
  //   出典: rfc6749/authorization-endpoint/empty-as-omitted RFC 6749 3.1 (MUST)
  // 制約 session/parameter/response-type-code: response_type が code でなければ、unsupported_response_type の失敗にする
  //   出典: rfc6749/response-type/missing-or-unknown RFC 6749 3.1.1 (MUST)
  //   出典: rfc6749/error-response/unsupported-response-type RFC 6749 4.1.2.1 (語なし)
  // 制約 session/parameter/scope-openid: scope に openid が無ければ、invalid_scope の失敗にする
  //   出典: rfc6749/error-response/invalid-scope RFC 6749 4.1.2.1 (語なし)
  //   出典: saniwa/scope/openid-required 設計判断
  pure def parameterError(params: StartParams, scopes: Set[Scope]): Option_RedirectError = if (params.malformed) Option_RedirectError_Some(RedirectError_InvalidRequest) else if ((params.requestObject == RequestObjectUse_Request)) Option_RedirectError_Some(RedirectError_RequestNotSupported) else if ((params.requestObject == RequestObjectUse_RequestUri)) Option_RedirectError_Some(RedirectError_RequestUriNotSupported) else if ((params.responseType == "response_type_empty")) Option_RedirectError_Some(RedirectError_InvalidRequest) else if (not(supportedResponseTypes.contains(params.responseType))) Option_RedirectError_Some(RedirectError_UnsupportedResponseType) else if (not(includesOpenid(scopes))) Option_RedirectError_Some(RedirectError_InvalidScope) else if (challengeMethodSupported(params)) Option_RedirectError_None else Option_RedirectError_Some(RedirectError_InvalidRequest)
  
  // redirect_uri がクライアントの登録内容と一致するか検証し、一致しなければリダイレクトしない失敗の理由を返す
  // 制約 session/destination/registered-uri: redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/redirect-uri/exact-match OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  pure def checkDestination(registeredClient: ClientRegistration, uri: RedirectUri): Option_NoRedirectReason = if (registeredClient.redirectUris.exists(registered => redirectUriMatches(effectiveApplicationType(registeredClient.applicationType), registered, uri))) Option_NoRedirectReason_None else Option_NoRedirectReason_Some(NoRedirectReason_MismatchedRedirectUri)
  
  // prompt を空白区切りで分解し、未知の値があれば拒否する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/prompt/unknown-value-rejected: 理解できない prompt の値は、無視せずエラーにする
  //   出典: oidc-core/prompt/unknown-value OpenID Connect Core 1.0 3.1.2.1 (MAY)
  //   出典: saniwa/prompt/reject-unknown-value 設計判断
  pure def parsePrompt(raw: PromptParam): Result_Set_Prompt_PromptError = if ((raw == "prompt_empty")) Result_Set_Prompt_PromptError_Ok(Set()) else if ((raw == "prompt_none")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_None)) else if ((raw == "prompt_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Login)) else if ((raw == "prompt_consent")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Consent)) else if ((raw == "prompt_select_account")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_SelectAccount)) else if ((raw == "prompt_create")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Create)) else if ((raw == "prompt_none_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_None, Prompt_Login)) else if ((raw == "prompt_create_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Create, Prompt_Login)) else if ((raw == "prompt_login_consent")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Login, Prompt_Consent)) else if ((raw == "prompt_select_account_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_SelectAccount, Prompt_Login)) else if ((raw == "prompt_select_account_login_consent")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_SelectAccount, Prompt_Login, Prompt_Consent)) else if ((raw == "prompt_unknown")) Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue) else if ((raw == "prompt_double_space")) Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue) else if ((raw == "prompt_upper")) Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue) else Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue)
  
  // none または create を他の値と併用していないか判定する
  // 制約 session/prompt/none-alone: none を他の値と併用したらエラーにする
  //   出典: oidc-core/prompt-none/combination-error OpenID Connect Core 1.0 3.1.2.1 (語なし)
  //   出典: oidc-core/auth-request/error-response OpenID Connect Core 1.0 3.1.2.2 (MUST)
  // 制約 session/prompt/create-alone: create を他の値と併用したらエラーにする
  //   出典: oidc-prompt-create/prompt-create/no-combination Initiating User Registration via OpenID Connect 1.0 4 (RECOMMENDED)
  //   出典: oidc-core/auth-request/error-response OpenID Connect Core 1.0 3.1.2.2 (MUST)
  pure def hasPromptConflict(prompts: Set[Prompt]): bool = ((prompts.contains(Prompt_None) and (prompts.size() > 1)) or (prompts.contains(Prompt_Create) and (prompts.size() > 1)))
  
  // max_age=0 を prompt=login と同じ扱いにした prompt の集合を返す
  // 制約 session/max-age/absent-keeps-prompts: max_age が無ければ、prompt を変えない
  //   出典: saniwa/parameter/absent-not-applied 設計判断
  // 制約 session/max-age/zero-is-login: max_age=0 を prompt=login と同じ扱いにする
  //   出典: oidc-core/max-age/zero-is-login OpenID Connect Core 1.0 3.1.2.1 (語なし)
  pure def effectivePrompts(prompts: Set[Prompt], maxAge: Option_Duration): Set[Prompt] = match maxAge {
    | Option_Duration_Some(limit) => if ((limit == 0)) prompts.union(Set(Prompt_Login)) else prompts
    | Option_Duration_None => prompts
  }
  
  // 対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める
  // 制約 session/target/candidates-selected-first: 選択済みのアカウントがあれば、それだけを候補にする
  //   出典: saniwa/target/candidate-priority 設計判断
  // 制約 session/target/candidates-hint-before-logged-in: 選択済みが無ければ、id_token_hint のアカウントをログイン済みのアカウントより先に候補にする
  //   出典: saniwa/target/candidate-priority 設計判断
  pure def candidates(hint: Option_AccountId, selected: Option_AccountId, loggedIn: Set[AccountId]): Set[AccountId] = match selected {
    | Option_AccountId_Some(chosen) => Set(chosen)
    | Option_AccountId_None => match hint {
        | Option_AccountId_Some(hinted) => Set(hinted)
        | Option_AccountId_None => loggedIn
      }
  }
  
  // 候補がちょうど1つのときだけ、そのアカウントを返す
  // 制約 session/target/sole-candidate: 対象アカウントは、候補がちょうど1つのときだけ決まる
  //   出典: saniwa/account-selection/required-when-ambiguous 設計判断
  pure def soleCandidate(pool: Set[AccountId]): Option_AccountId = if ((pool.size() == 1)) pool.fold(Option_AccountId_None, (found, account) => Option_AccountId_Some(account)) else Option_AccountId_None
  
  // ログイン済みのアカウントのうち、選んでも id_token_hint と矛盾しないものを返す
  // 制約 session/target/selectable-without-hint: id_token_hint が無ければ、ログイン済みのすべてのアカウントを選択できる
  //   出典: saniwa/parameter/absent-not-applied 設計判断
  // 制約 session/target/selectable-hinted: id_token_hint があれば、そのアカウントがログイン済みのときに限り、それだけを選択できる
  //   出典: oidc-core/auth-request/sub-positive-only OpenID Connect Core 1.0 3.1.2.2 (MUST)
  //   出典: saniwa/target/candidate-priority 設計判断
  pure def selectableAccounts(hint: Option_AccountId, loggedIn: Set[AccountId]): Set[AccountId] = match hint {
    | Option_AccountId_Some(hinted) => if (loggedIn.contains(hinted)) Set(hinted) else Set()
    | Option_AccountId_None => loggedIn
  }
  
  // prompt=create が未実施か判定する
  // 制約 session/prompt-create/pending: prompt=create のリクエスト内の登録が未実施なら、登録を求める
  //   出典: oidc-prompt-create/prompt-create/client-may-request Initiating User Registration via OpenID Connect 1.0 4 (MAY)
  pure def needsCreate(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Create) and not(done.contains(Operation_Create)))
  
  // アカウントの選択が必要か判定する
  // 制約 session/prompt-select-account/pending: prompt=select_account のリクエスト内の選択が未実施で、選択できるアカウントがあるなら、選択を求める
  //   出典: oidc-core/prompt-select-account/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  // 制約 session/prompt-select-account/ambiguous-target: 候補が複数で対象が決まらないなら、prompt が無くても選択を求める
  //   出典: saniwa/account-selection/required-when-ambiguous 設計判断
  //   出典: oidc-core/error-code/account-selection-required OpenID Connect Core 1.0 3.1.2.6 (REQUIRED)
  //   出典: oidc-core/error-code/account-selection-multiple-accounts OpenID Connect Core 1.0 3.1.2.6 (MAY)
  pure def needsSelect(prompts: Set[Prompt], done: Set[Operation], pool: Set[AccountId], selectable: Set[AccountId]): bool = (((prompts.contains(Prompt_SelectAccount) and not(done.contains(Operation_SelectAccount))) and (selectable.size() > 0)) or (pool.size() > 1))
  
  // prompt=login のリクエスト内の認証が未実施か判定する
  // 制約 session/prompt-login/pending: prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める
  //   出典: oidc-core/authenticate/prompt-login-always OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/prompt-login/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  pure def promptedLogin(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Login) and not(done.contains(Operation_Login)))
  
  // 対象アカウントが操作したブラウザにログインしていないか判定する
  // 制約 session/authentication/undetermined-needs-login: 対象アカウントが決まらなければ、認証が必要とする
  //   出典: saniwa/target/undetermined-needs-login 設計判断
  // 制約 session/authentication/target-not-logged-in: 対象アカウントがログインしていなければ、認証を試みる
  //   出典: oidc-core/authenticate/attempt-cases OpenID Connect Core 1.0 3.1.2.3 (MUST)
  pure def sessionMissing(target: Option_AccountId, loggedIn: Set[AccountId]): bool = match target {
    | Option_AccountId_Some(account) => not(loggedIn.contains(account))
    | Option_AccountId_None => true
  }
  
  // アカウントの最後の認証からの経過時間が max_age を超えているか判定する
  // 制約 session/max-age/absent-not-expired: max_age が無ければ、期限切れとしない
  //   出典: saniwa/parameter/absent-not-applied 設計判断
  // 制約 session/max-age/has-authentication: アカウントの最後の認証の記録がある
  //   出典: oidc-core/max-age/reauthenticate OpenID Connect Core 1.0 3.1.2.1 (MUST)
  // 制約 session/max-age/expired: 最後の認証からの経過時間が max_age を超えたら、再認証を試みる
  //   出典: oidc-core/max-age/reauthenticate OpenID Connect Core 1.0 3.1.2.1 (MUST)
  pure def expiredAuth(account: AccountId, session: (AccountId -> int), maxAge: Option_Duration, now: int): bool = match maxAge {
    | Option_Duration_Some(limit) => if (session.keys().contains(account)) ((now - session.get(account)) > limit) else false
    | Option_Duration_None => false
  }
  
  // アカウントがこのリクエスト内で認証し、ブラウザのログインの認証時刻がその記録の時刻以上か判定する
  // 制約 session/max-age/no-request-authentication: リクエスト内の認証の記録が無ければ、認証していないとする
  //   出典: saniwa/max-age/reauth-within-request 設計判断
  // 制約 session/max-age/request-login-recorded: このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている
  //   出典: saniwa/max-age/reauth-within-request 設計判断
  // 制約 session/max-age/login-not-older: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である
  //   出典: saniwa/max-age/reauth-within-request 設計判断
  pure def authenticatedInRequest(authenticated: Option_Authentication, account: AccountId, session: (AccountId -> int)): bool = match authenticated {
    | Option_Authentication_Some(record) => if (((record.account == account) and session.keys().contains(account))) (session.get(account) >= record.at) else false
    | Option_Authentication_None => false
  }
  
  // 最後の認証からの経過時間が max_age を超え、かつこのリクエスト内で認証していないか判定する
  // 制約 session/max-age/no-target-not-stale: 対象アカウントが決まらなければ、期限切れの判定をしない
  //   出典: saniwa/target/undetermined-needs-login 設計判断
  pure def authStale(target: Option_AccountId, session: (AccountId -> int), maxAge: Option_Duration, now: int, authenticated: Option_Authentication): bool = match target {
    | Option_AccountId_Some(account) => (expiredAuth(account, session, maxAge, now) and not(authenticatedInRequest(authenticated, account, session)))
    | Option_AccountId_None => false
  }
  
  // ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前か判定する
  // 制約 session/login/no-request-record-not-outdated: リクエスト内の認証の記録が無ければ、ログインが古いとしない
  //   出典: saniwa/request/login-not-older-than-request 設計判断
  // 制約 session/login/request-record-of-target: このリクエスト内の認証の記録が対象アカウントのもので、ブラウザがそのアカウントにログインしている
  //   出典: saniwa/request/login-not-older-than-request 設計判断
  // 制約 session/login/older-than-request: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前なら、認証を求める
  //   出典: saniwa/request/login-not-older-than-request 設計判断
  pure def requestLoginOutdated(authenticated: Option_Authentication, target: Option_AccountId, session: (AccountId -> int)): bool = match authenticated {
    | Option_Authentication_Some(record) => if (((target == Option_AccountId_Some(record.account)) and session.keys().contains(record.account))) (session.get(record.account) < record.at) else false
    | Option_Authentication_None => false
  }
  
  // 認証が必要か判定する
  pure def needsLogin(prompts: Set[Prompt], pending: PendingState, target: Option_AccountId, session: (AccountId -> int), maxAge: Option_Duration, now: int): bool = (((promptedLogin(prompts, pending.done) or sessionMissing(target, session.keys())) or authStale(target, session, maxAge, now, pending.authenticated)) or requestLoginOutdated(pending.authenticated, target, session))
  
  // prompt=consent のリクエスト内の同意が未実施か判定する
  // 制約 session/prompt-consent/pending: prompt=consent のリクエスト内の同意が未実施なら、同意を求める
  //   出典: oidc-core/prompt-consent/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  pure def consentPrompted(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Consent) and not(done.contains(Operation_Consent)))
  
  // 求められた scope のうち、対象アカウントがクライアントに同意していないものがあるか判定する
  // 制約 session/consent/undetermined-needs-consent: 対象アカウントが決まらなければ、同意が必要とする
  //   出典: saniwa/target/undetermined-needs-login 設計判断
  // 制約 session/consent/missing: 求められた scope のどれかに、対象アカウントとクライアントの組の同意が無ければ、prompt が無くても同意を求める
  //   出典: saniwa/consent/required-without-record 設計判断
  pure def consentMissing(consents: Set[Consent], target: Option_AccountId, client: ClientId, scopes: Set[Scope]): bool = match target {
    | Option_AccountId_Some(account) => not(scopes.forall(scope => consents.contains({ account: account, client: client, scope: scope })))
    | Option_AccountId_None => true
  }
  
  // 同意が必要か判定する
  pure def needsConsent(prompts: Set[Prompt], done: Set[Operation], consents: Set[Consent], target: Option_AccountId, client: ClientId, scopes: Set[Scope]): bool = (consentPrompted(prompts, done) or consentMissing(consents, target, client, scopes))
  
  // 次に必要な操作を、状態から導出する。順序は create、select_account、login、consent
  // 制約 session/operation-order/create: create を最初に判定する
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/operation-order/select-account: create の次に select_account を判定する
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/operation-order/login: select_account の次に login を判定する
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/operation-order/consent: login の次に consent を判定する
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/target/ready-or-login: 必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める
  //   出典: saniwa/operation/order 設計判断
  //   出典: saniwa/target/undetermined-needs-login 設計判断
  pure def nextOperation(req: AuthRequest, pending: PendingState, ctx: Context, now: int): Decision = {
    val prompts = effectivePrompts(req.prompts, req.maxAge)
    {
      val done = pending.done
      {
        val loggedIn = ctx.session.keys()
        {
          val pool = candidates(req.idTokenHint, pending.selected, loggedIn)
          {
            val target = soleCandidate(pool)
            if (needsCreate(prompts, done)) Decision_NeedsOperation(Operation_Create) else if (needsSelect(prompts, done, pool, selectableAccounts(req.idTokenHint, loggedIn))) Decision_NeedsOperation(Operation_SelectAccount) else if (needsLogin(prompts, pending, target, ctx.session, req.maxAge, now)) Decision_NeedsOperation(Operation_Login) else if (needsConsent(prompts, done, ctx.consents, target, req.client, req.scopes)) Decision_NeedsOperation(Operation_Consent) else match target {
              | Option_AccountId_Some(account) => Decision_Ready(account)
              | Option_AccountId_None => Decision_NeedsOperation(Operation_Login)
            }
          }
        }
      }
    }
  }
  
  // prompt=none のときに、画面なしでは実行できない操作に対応するエラーコードを返す
  // 制約 session/error-code/account-selection-required: prompt=none で選択が必要なときは account_selection_required を返す
  //   出典: oidc-core/error-code/none-may-return OpenID Connect Core 1.0 3.1.2.6 (MAY)
  //   出典: oidc-core/error-code/account-selection-required OpenID Connect Core 1.0 3.1.2.6 (REQUIRED)
  // 制約 session/error-code/login-required: prompt=none で認証が必要なときは login_required を返す
  //   出典: oidc-core/authenticate/prompt-none-error OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/error-code/none-may-return OpenID Connect Core 1.0 3.1.2.6 (MAY)
  // 制約 session/error-code/consent-required: prompt=none で同意が必要なときは consent_required を返す
  //   出典: oidc-core/error-code/none-may-return OpenID Connect Core 1.0 3.1.2.6 (MAY)
  pure def errorFor(operation: Operation): RedirectError = if ((operation == Operation_SelectAccount)) RedirectError_AccountSelectionRequired else if ((operation == Operation_Login)) RedirectError_LoginRequired else if ((operation == Operation_Consent)) RedirectError_ConsentRequired else RedirectError_InvalidRequest
  
  // 必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする
  // 制約 session/authorize/grant-when-ready: 必要な操作が残っていなければ、コードを発行する
  //   出典: saniwa/authorize/grant-when-ready 設計判断
  // 制約 session/prompt-none/no-waiting: prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する
  //   出典: oidc-core/prompt-none/no-ui OpenID Connect Core 1.0 3.1.2.1 (MUST NOT)
  //   出典: oidc-core/authenticate/prompt-none-error OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/authenticate/prompt-none-no-interaction OpenID Connect Core 1.0 3.1.2.3 (MUST NOT)
  //   出典: oidc-core/prompt-none/error-sentence OpenID Connect Core 1.0 3.1.2.1 (語なし)
  pure def authorize(req: AuthRequest, pending: PendingState, ctx: Context, now: int): Authorization = match nextOperation(req, pending, ctx, now) {
    | Decision_Ready(account) => Authorization_Granted({ client: req.client, redirectUri: req.redirectUri, codeChallenge: req.codeChallenge, scopes: req.scopes, expiresAt: (now + codeLifetime), state: CodeState_Issued })
    | Decision_NeedsOperation(operation) => if (req.prompts.contains(Prompt_None)) Authorization_Rejected(Failure_Redirected(errorFor(operation))) else Authorization_Waiting(pending)
  }
  
  // 認可リクエストを検証して開始する。宛先の誤りはリダイレクトを伴わない失敗にする
  // 制約 session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  // 制約 session/start/registered-scope: 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く
  //   出典: rfc6749/scope/may-ignore RFC 6749 3.3 (MAY)
  //   出典: rfc6749/scope/client-identity RFC 6749 10.3 (SHOULD)
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: saniwa/scope/limited-by-registration 設計判断
  //   出典: saniwa/scope/registration-change 設計判断
  // 制約 session/start/parameter-rejected: 宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーをリダイレクトで返す失敗にする
  //   出典: oidc-core/auth-request/error-response OpenID Connect Core 1.0 3.1.2.2 (MUST)
  //   出典: saniwa/parameter/check-order 設計判断
  // 制約 session/start/prompt-rejected: prompt を分解できなければ、invalid_request の失敗にする
  //   出典: oidc-core/prompt/unknown-value OpenID Connect Core 1.0 3.1.2.1 (MAY)
  //   出典: rfc6749/error-response/invalid-request RFC 6749 4.1.2.1 (語なし)
  //   出典: oidc-core/auth-request/error-response OpenID Connect Core 1.0 3.1.2.2 (MUST)
  //   出典: saniwa/prompt/reject-unknown-value 設計判断
  // 制約 session/start/pkce-missing: PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする
  //   出典: rfc7636/code-challenge/missing-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc6749/error-response/invalid-request RFC 6749 4.1.2.1 (語なし)
  //   出典: saniwa/settings/pkce-requirement 設計判断
  // 制約 session/start/authorization-outcome: 認可の結果を、リクエストの状態に対応づける
  //   出典: saniwa/request/authorization-outcome 設計判断
  pure def startRequest(params: StartParams, ctx: Context, now: int, codeId: CodeId, binding: RequestBindingId, settings: OpSettings): Started = match registrationOf(params.client) {
    | Result_ClientRegistration_NoRedirectReason_Err(reason) => { request: { client: params.client, redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
    | Result_ClientRegistration_NoRedirectReason_Ok(registration) => match checkDestination(registration, params.redirectUri) {
        | Option_NoRedirectReason_Some(reason) => { request: { client: params.client, redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
        | Option_NoRedirectReason_None => {
            val granted = requestedScopes(params.scope).filter(requested => registration.scopes.contains(requested))
            match parameterError(params, granted) {
              | Option_RedirectError_Some(error) => { request: { client: params.client, redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
              | Option_RedirectError_None => match parsePrompt(params.prompt) {
                  | Result_Set_Prompt_PromptError_Err(_) => { request: { client: params.client, redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
                  | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { client: params.client, redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None } else if (((params.codeChallenge == Option_CodeChallenge_None) and pkceRequired(settings, registration.authentication))) { request: { client: params.client, redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None } else {
                      val base = { client: params.client, redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }
                      match authorize(base, initialPending, ctx, now) {
                        | Authorization_Waiting(pending) => { request: base, code: Option_Code_None }
                        | Authorization_Granted(code) => { request: base, code: Option_Code_Some(code) }
                        | Authorization_Rejected(failure) => { request: base, code: Option_Code_None }
                      }
                    }
                }
            }
          }
      }
  }
  
  // コードが使用済みか、状態から読み取る
  // 制約 session/code/used-state: 認可コードの使用済みは、コードの状態から読み取る
  //   出典: rfc6749/code/reuse-denied RFC 6749 4.1.2 (MUST)
  pure def isUsed(code: Code): bool = match code.state {
    | CodeState_Issued => false
    | CodeState_Used(_) => true
  }
  
  // 使用済みコードの再提示か判定する
  // 制約 session/code/replay-denied: 使用済みの認可コードの再提示を拒否する
  //   出典: rfc6749/code/reuse-denied RFC 6749 4.1.2 (MUST)
  //   出典: oidc-core/token-request/code-unused OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-request/code-valid RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-valid OpenID Connect Core 1.0 3.1.3.2 (語なし)
  pure def replayDetected(code: Code): bool = isUsed(code)
  
  // 交換の client_id がコードに束縛した値と一致するか判定する
  // 制約 session/exchange/client-id-match: 交換の client_id は、コードの発行先の値と一致する
  //   出典: rfc6749/token-request/client-id-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-issued-to-client OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  pure def clientMatches(code: Code, client: ClientId): bool = (code.client == client)
  
  // 交換の redirect_uri がコードに束縛した値と完全一致するか判定する
  // 制約 session/exchange/redirect-uri-match: 交換の redirect_uri は、認可リクエストの値と一致する
  //   出典: rfc6749/token-request/redirect-uri-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/redirect-uri OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  pure def redirectMatches(code: Code, uri: RedirectUri): bool = uriExactMatch(code.redirectUri, uri)
  
  // code_verifier の有無と、計算した S256 の code_challenge が、コードに束縛した値と一致するか判定する
  // 制約 session/exchange/verifier-match: code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す
  //   出典: rfc7636/verify/invalid-grant RFC 7636 4.6 (MUST)
  //   出典: rfc7636/verify/continue RFC 7636 4.6 (MUST)
  //   出典: rfc7636/s256/definition RFC 7636 4.2 (語なし)
  //   出典: rfc9700/pkce/enforce-verifier RFC 9700 2.1.1 (MUST)
  //   出典: rfc9700/pkce/support RFC 9700 2.1.1 (MUST)
  // 制約 session/exchange/no-pkce-downgrade: code_challenge の無い認可リクエストで発行したコードは、code_verifier を付けた交換を拒否する
  //   出典: rfc9700/pkce/downgrade RFC 9700 2.1.1 (MUST)
  pure def verifierMatches(code: Code, verifier: Option_CodeVerifier): bool = match code.codeChallenge {
    | Option_CodeChallenge_Some(challenge) => match verifier {
        | Option_CodeVerifier_Some(presented) => (s256Challenge(presented) == challenge)
        | Option_CodeVerifier_None => false
      }
    | Option_CodeChallenge_None => (verifier == Option_CodeVerifier_None)
  }
  
  // コードが有効期限内か判定する
  // 制約 session/exchange/not-expired: 有効期限を過ぎた認可コードは交換できない
  //   出典: rfc6749/code/expire-shortly RFC 6749 4.1.2 (MUST)
  //   出典: rfc6749/token-request/code-valid RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-valid OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  pure def notExpired(code: Code, now: int): bool = (now < code.expiresAt)
  
  // クライアントを認証し、コードの発行先と照合してから、コードを交換する。束縛した値がすべて一致したときだけ成功し、発行先のクライアントによる使用済みコードの再提示は拒否する
  // 制約 session/exchange/client-authenticated: 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す
  //   出典: rfc6749/token-request/require-client-auth RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/token-request/authenticate-client RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/client-auth OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/client-id/not-alone RFC 6749 2.2 (MUST NOT)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: rfc9700/client-auth/enforce RFC 9700 2.5 (SHOULD)
  //   出典: saniwa/exchange/authenticate-before-code 設計判断
  // 制約 session/exchange/issued-client-before-replay: 使用済みかを調べる前に、コードの発行先のクライアントかを確認し、異なれば invalid_grant を返してコードもトークンも変えない
  //   出典: saniwa/exchange/issued-client-before-replay 設計判断
  pure def exchangeCode(code: Code, input: ExchangeInput, now: int, tokenId: TokenId, codeId: CodeId): Result_Granted_ExchangeError = if (clientAuthenticated(input.client, input.credentials)) if (clientMatches(code, input.client)) if (replayDetected(code)) Result_Granted_ExchangeError_Err(ExchangeError_CodeReplayed) else if (((redirectMatches(code, input.redirectUri) and verifierMatches(code, input.verifier)) and notExpired(code, now))) Result_Granted_ExchangeError_Ok({ code: code.with("state", CodeState_Used(tokenId)), token: { scopes: code.scopes, expiresAt: (now + accessTokenLifetime) } }) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidClient)
  
  // コードから発行したトークンを失効させる
  // 制約 session/code/no-token-before-use: 使用済みでないコードから発行したトークンは無い
  //   出典: saniwa/token/of-code 設計判断
  // 制約 session/code/revoke-tokens: 再提示されたコードから発行したトークンを失効させる
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  //   出典: saniwa/exchange/issued-client-before-replay 設計判断
  //   出典: saniwa/token/of-code 設計判断
  pure def revokeTokensOf(tokens: (TokenId -> Token), code: Code): (TokenId -> Token) = match code.state {
    | CodeState_Issued => tokens
    | CodeState_Used(tokenId) => if (tokens.keys().contains(tokenId)) tokens.put(tokenId, tokens.get(tokenId)) else tokens
  }
  
  // トークンリクエストが、Authorization ヘッダーと本文の client_secret の両方で認証を試みたか判定する。読み取れない値も、認証の試みに数える
  // 制約 session/token-request/two-methods: Authorization ヘッダーでの認証の試みと、本文の client_secret での認証の試みの両方があれば、2つの認証の方法の併用とする
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  //   出典: rfc6749/client-auth/single-method RFC 6749 2.3 (MUST NOT)
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  pure def usesTwoMethods(params: TokenParams): bool = match params.header {
    | HeaderCredentials_NoHeader => false
    | HeaderCredentials_UnusableHeader => match params.bodySecret {
        | BodySecret_NoSecret => false
        | BodySecret_UnreadableSecret => true
        | BodySecret_ReadableSecret(_) => true
      }
    | HeaderCredentials_BasicHeader(_) => match params.bodySecret {
        | BodySecret_NoSecret => false
        | BodySecret_UnreadableSecret => true
        | BodySecret_ReadableSecret(_) => true
      }
  }
  
  // Authorization ヘッダーの Basic の client_id と、本文の client_id が、両方あって異なるか判定する
  // 制約 session/token-request/client-id-mismatch: Authorization ヘッダーの Basic の client_id と本文の client_id が両方あって異なれば、食い違いとする
  //   出典: saniwa/token-endpoint/client-id-mismatch 設計判断
  pure def clientIdsDiffer(params: TokenParams): bool = match params.header {
    | HeaderCredentials_NoHeader => false
    | HeaderCredentials_UnusableHeader => false
    | HeaderCredentials_BasicHeader(basic) => match params.client {
        | Option_ClientId_Some(named) => (named != basic.client)
        | Option_ClientId_None => false
      }
  }
  
  // トークンリクエストから、認証するクライアントと認証情報を1組にして取り出す。Authorization ヘッダーか本文の client_secret を読み取れない場合、2つの方法を併用した場合、client_id が無い場合は、None を渡す
  // 制約 session/token-request/presented-header: Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  //   出典: saniwa/client-auth/public-without-credentials 設計判断
  // 制約 session/token-request/presented-body: Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れなければ、認証するクライアントを取り出さない
  //   出典: rfc6749/client-password/request-body RFC 6749 2.3.1 (MAY)
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  // 制約 session/token-request/presented-basic: Basic の client_id と client_secret は、本文に client_secret が無い場合だけ認証に使う
  //   出典: rfc6749/client-auth/single-method RFC 6749 2.3 (MUST NOT)
  pure def presentedClientOf(params: TokenParams): Option_PresentedClient = match params.header {
    | HeaderCredentials_NoHeader => match params.client {
        | Option_ClientId_Some(named) => match params.bodySecret {
            | BodySecret_NoSecret => Option_PresentedClient_Some({ client: named, credentials: ClientCredentials_NoCredentials })
            | BodySecret_UnreadableSecret => Option_PresentedClient_None
            | BodySecret_ReadableSecret(sent) => Option_PresentedClient_Some({ client: named, credentials: ClientCredentials_PostCredentials(sent) })
          }
        | Option_ClientId_None => Option_PresentedClient_None
      }
    | HeaderCredentials_UnusableHeader => Option_PresentedClient_None
    | HeaderCredentials_BasicHeader(basic) => match params.bodySecret {
        | BodySecret_NoSecret => Option_PresentedClient_Some({ client: basic.client, credentials: ClientCredentials_BasicCredentials(basic.secret) })
        | BodySecret_UnreadableSecret => Option_PresentedClient_None
        | BodySecret_ReadableSecret(_) => Option_PresentedClient_None
      }
  }
  
  // トークンリクエストのパラメーターとクライアントの認証を確かめ、コードの交換の入力にする。外側の層は、値の無いパラメーターを先に除き、client には本文の client_id だけを渡す。外側の層は、header には、Authorization ヘッダーが無ければ NoHeader を、Basic の client_id と client_secret を読み取れれば BasicHeader を渡し、値が無いか、Basic 以外の方式か、復号できないか、client_id か client_secret が形式に合わなければ UnusableHeader を渡す。外側の層は、方式の名前の大文字と小文字を区別しない。外側の層は、bodySecret には、本文の client_secret が無ければ NoSecret を、形式に合えば ReadableSecret を、形式に合わなければ UnreadableSecret を渡す。外側の層は、Authorization ヘッダーが2つ以上あるか、同じ名前のパラメーターが2つ以上あるか、本文の client_id、grant_type、code、redirect_uri、code_verifier のどれかが形式に合わなければ、malformed を true にする。外側の層は、形式に合わない値を、値が無いものとして渡さない
  // 制約 session/token-request/malformed: 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  //   出典: rfc6749/client-auth/single-method RFC 6749 2.3 (MUST NOT)
  //   出典: saniwa/token-endpoint/malformed 設計判断
  //   出典: saniwa/token-endpoint/client-id-mismatch 設計判断
  //   出典: saniwa/token-endpoint/check-order 設計判断
  // 制約 session/token-request/grant-type: 対応しない grant_type は、unsupported_grant_type の失敗にする
  //   出典: rfc6749/token-error/unsupported-grant-type RFC 6749 5.2 (語なし)
  // 制約 session/token-request/client-missing: 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  //   出典: saniwa/client-auth/public-without-credentials 設計判断
  //   出典: saniwa/token-endpoint/check-order 設計判断
  // 制約 session/token-request/client-authenticated: クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする
  //   出典: rfc6749/token-request/require-client-auth RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/exchange/authenticate-before-code 設計判断
  // 制約 session/token-request/code-missing: code が無ければ、invalid_request の失敗にする
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  // 制約 session/token-request/redirect-uri-missing: redirect_uri が無ければ、invalid_request の失敗にする
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-request/redirect-uri-match RFC 6749 4.1.3 (語なし)
  pure def checkTokenRequest(params: TokenParams): Result_TokenRequest_TokenError = if ((((params.malformed or (params.grantType == "grant_type_empty")) or usesTwoMethods(params)) or clientIdsDiffer(params))) Result_TokenRequest_TokenError_Err(TokenError_InvalidRequest) else if (supportedGrantTypes.contains(params.grantType)) match presentedClientOf(params) {
    | Option_PresentedClient_Some(presented) => if (clientAuthenticated(presented.client, presented.credentials)) match params.code {
        | Option_AuthorizationCode_Some(code) => match params.redirectUri {
            | Option_RedirectUri_Some(uri) => Result_TokenRequest_TokenError_Ok({ code: codeIdOf(code), input: { client: presented.client, credentials: presented.credentials, redirectUri: uri, verifier: params.verifier } })
            | Option_RedirectUri_None => Result_TokenRequest_TokenError_Err(TokenError_InvalidRequest)
          }
        | Option_AuthorizationCode_None => Result_TokenRequest_TokenError_Err(TokenError_InvalidRequest)
      } else Result_TokenRequest_TokenError_Err(TokenError_InvalidClient)
    | Option_PresentedClient_None => Result_TokenRequest_TokenError_Err(TokenError_InvalidClient)
  } else Result_TokenRequest_TokenError_Err(TokenError_UnsupportedGrantType)
  
  // コードの交換の失敗を、トークンエンドポイントのエラーにする。該当するコードが無ければ None を渡す
  // 制約 session/http/unknown-code: 存在しないコードは、無効なコードと同じ invalid_grant とする
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  // 制約 session/http/exchange-error: 認証の失敗は invalid_client とし、無効なコードと使用済みのコードは区別せず invalid_grant とする
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  pure def tokenErrorOf(failure: Option_ExchangeError): TokenError = match failure {
    | Option_ExchangeError_Some(reason) => match reason {
        | ExchangeError_InvalidClient => TokenError_InvalidClient
        | ExchangeError_InvalidGrant => TokenError_InvalidGrant
        | ExchangeError_CodeReplayed => TokenError_InvalidGrant
      }
    | Option_ExchangeError_None => TokenError_InvalidGrant
  }
  
  // トークンエンドポイントのエラーを、状態コードとヘッダーを持つ応答にする
  // 制約 session/http/token-error: トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す
  //   出典: rfc6749/token-error/status RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-error/invalid-client-401-must RFC 6749 5.2 (MUST)
  //   出典: rfc6749/token-error/invalid-client-401-may RFC 6749 5.2 (MAY)
  //   出典: rfc9110/authentication/www-authenticate RFC 9110 11.6.1 (MUST)
  //   出典: saniwa/token-endpoint/invalid-client-401 設計判断
  pure def tokenErrorResponse(error: TokenError): TokenErrorResponse = match error {
    | TokenError_InvalidRequest => { status: badRequestStatus, error: "error_invalid_request", challenge: Option_HeaderValue_None, cacheControl: noStore, pragma: noCache }
    | TokenError_InvalidClient => { status: unauthorizedStatus, error: "error_invalid_client", challenge: Option_HeaderValue_Some(clientChallenge), cacheControl: noStore, pragma: noCache }
    | TokenError_InvalidGrant => { status: badRequestStatus, error: "error_invalid_grant", challenge: Option_HeaderValue_None, cacheControl: noStore, pragma: noCache }
    | TokenError_UnsupportedGrantType => { status: badRequestStatus, error: "error_unsupported_grant_type", challenge: Option_HeaderValue_None, cacheControl: noStore, pragma: noCache }
  }
  
  // 成功したトークン応答のうち、ID Token の署名を除く部分を作る
  pure def tokenResponse(accessToken: AccessToken, token: Token, now: int): TokenResponse = { status: successStatus, accessToken: accessToken, tokenType: bearer, expiresIn: (token.expiresAt - now), scope: grantedScope(token.scopes), cacheControl: noStore, pragma: noCache }
  
  var sessions: (BrowserId -> (AccountId -> int))
  var consents: Set[Consent]
  var requests: (RequestId -> AuthRequest)
  var codes: (CodeId -> Code)
  var tokens: (TokenId -> Token)
  var clock: int
  var settings: OpSettings
  
  action init = {
    nondet scenario = scenarioChoices.oneOf()
    nondet pkce = pkceChoices.oneOf()
    all {
      sessions' = browserIds.filter(candidate => (((candidate == "b1") and (scenario >= 1)) or ((candidate == "b2") and (scenario == 5)))).mapBy(browser => if ((browser == "b2")) Map(("a2", 0)) else if ((scenario == 2)) Map(("a1", 0), ("a2", 0)) else Map(("a1", 0))),
      consents' = if ((scenario == 1)) Set({ account: "a1", client: "c1", scope: Scope_Openid }) else if ((scenario == 2)) Set({ account: "a1", client: "c1", scope: Scope_Openid }, { account: "a2", client: "c1", scope: Scope_Openid }) else if ((scenario == 4)) Set({ account: "a1", client: "c1", scope: Scope_Openid }, { account: "a1", client: "c2", scope: Scope_Openid }, { account: "a1", client: "c3", scope: Scope_Openid }, { account: "a1", client: "c4", scope: Scope_Openid }) else if ((scenario == 5)) Set({ account: "a1", client: "c1", scope: Scope_Openid }, { account: "a2", client: "c1", scope: Scope_Openid }, { account: "a1", client: "c2", scope: Scope_Openid }, { account: "a2", client: "c2", scope: Scope_Openid }, { account: "a1", client: "c4", scope: Scope_Openid }, { account: "a2", client: "c4", scope: Scope_Openid }) else Set(),
      requests' = Map(),
      codes' = Map(),
      tokens' = Map(),
      clock' = 0,
      settings' = { pkce: pkce },
    }
  }
  
  // 時刻が1進む
  action tick = {
    all {
      (clock < maxTime),
      clock' = (clock + 1),
      sessions' = sessions,
      consents' = consents,
      requests' = requests,
      codes' = codes,
      tokens' = tokens,
      settings' = settings,
    }
  }
  
  // 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む。requestCookies には、ブラウザが送ったリクエストの Cookie の識別子と値のダイジェストを渡す。値を読み取れない Cookie には None を渡す。組み込むアプリケーションは、応答の removedCookies の識別子に対応する Cookie を、ブラウザから削除する
  action startRequestAction = {
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    nondet browser = browserIds.oneOf()
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet raw = promptChoices.oneOf()
    nondet maxAge = maxAgeChoices.oneOf()
    nondet hint = hintChoices.oneOf()
    nondet challenge = verifierChoices.map(verifier => match verifier {
      | Option_CodeVerifier_Some(value) => Option_CodeChallenge_Some(s256Challenge(value))
      | Option_CodeVerifier_None => Option_CodeChallenge_None
    }).oneOf()
    nondet challengeMethod = challengeMethodChoices.oneOf()
    nondet responseType = responseTypeChoices.oneOf()
    nondet scope = scopeChoices.oneOf()
    nondet requestObject = requestObjectChoices.oneOf()
    nondet malformed = malformedChoices.oneOf()
    nondet authorizationCode = codeValues.oneOf()
    nondet requestSecret = requestSecrets.oneOf()
    val codeId = codeIdOf(authorizationCode)
    val requestBinding = requestBindingOf(requestSecret)
    val ctx = { session: if (sessions.keys().contains(browser)) sessions.get(browser) else Map(), consents: consents }
    val submitted = { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed }
    val started = startRequest(submitted, ctx, clock, codeId, requestBinding, settings)
    all {
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          sessions' = sessions,
          consents' = consents,
          tokens' = tokens,
          clock' = clock,
          settings' = settings,
        }
        | Option_Code_None => all {
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          settings' = settings,
        }
      },
    }
  }
  
  // クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む
  action exchangeAction = {
    nondet codeId = codes.keys().oneOf()
    nondet client = clientCandidates.oneOf()
    nondet credentials = credentialChoices.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet verifier = verifierChoices.oneOf()
    nondet accessToken = tokenValues.oneOf()
    val input = { client: client, credentials: credentials, redirectUri: uri, verifier: verifier }
    val tokenId = tokenIdOf(accessToken)
    val code = codes.get(codeId)
    all {
      match exchangeCode(code, input, clock, tokenId, codeId) {
        | Result_Granted_ExchangeError_Ok(granted) => all {
          not(tokens.keys().contains(tokenId)),
          codes' = codes.put(codeId, granted.code),
          tokens' = tokens.put(tokenId, granted.token),
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          clock' = clock,
          settings' = settings,
        }
        | Result_Granted_ExchangeError_Err(failure) => all {
          match failure {
            | ExchangeError_InvalidClient => all {
              false,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              tokens' = tokens,
              clock' = clock,
              settings' = settings,
            }
            | ExchangeError_InvalidGrant => all {
              false,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              tokens' = tokens,
              clock' = clock,
              settings' = settings,
            }
            | ExchangeError_CodeReplayed => all {
              tokens' = revokeTokensOf(tokens, code),
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              clock' = clock,
              settings' = settings,
            }
          },
        }
      },
    }
  }
  
  action step = any {
    tick,
    startRequestAction,
    exchangeAction,
  }
  
  // 制約 session/invariant/token-endpoint-responses: コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない
  //   出典: rfc6749/token-error/invalid-client-401-must RFC 6749 5.2 (MUST)
  //   出典: rfc6749/token-error/invalid-client-401-may RFC 6749 5.2 (MAY)
  //   出典: rfc6749/token-error/invalid-client-challenge RFC 6749 5.2 (MUST)
  //   出典: rfc9110/authentication/www-authenticate RFC 9110 11.6.1 (MUST)
  //   出典: rfc6749/token-error/status RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-response/no-store RFC 6749 5.1 (MUST)
  //   出典: oidc-core/token-response/no-store OpenID Connect Core 1.0 3.1.3.3 (MUST)
  //   出典: oidc-core/token-response/token-type OpenID Connect Core 1.0 3.1.3.3 (MUST)
  //   出典: rfc6749/token-response/scope RFC 6749 5.1 (REQUIRED)
  //   出典: rfc6749/token-response/expires-in RFC 6749 5.1 (RECOMMENDED)
  //   出典: saniwa/token-endpoint/invalid-client-401 設計判断
  //   出典: saniwa/token-response/scope 設計判断
  val tokenEndpointResponses = codes.keys().forall(code => clientCandidates.forall(client => credentialChoices.forall(credentials => verifierChoices.forall(verifier => match exchangeCode(codes.get(code), { client: client, credentials: credentials, redirectUri: codes.get(code).redirectUri, verifier: verifier }, clock, "t1", code) {
    | Result_Granted_ExchangeError_Ok(granted) => ((((((tokenResponse("token_1", granted.token, clock).status == 200) and (tokenResponse("token_1", granted.token, clock).accessToken == "token_1")) and (tokenResponse("token_1", granted.token, clock).tokenType == "header_bearer")) and (tokenResponse("token_1", granted.token, clock).expiresIn == accessTokenLifetime)) and ((((((((((((((((((((((((((((((((false or ((codes.get(code).scopes == Set()) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_empty"))) or ((codes.get(code).scopes == Set(Scope_Openid)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid"))) or ((codes.get(code).scopes == Set(Scope_Profile)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile"))) or ((codes.get(code).scopes == Set(Scope_Email)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_email"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Email)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_email"))) or ((codes.get(code).scopes == Set(Scope_Profile, Scope_Email)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile_email"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile, Scope_Email)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile_email"))) or ((codes.get(code).scopes == Set(Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_address"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_address"))) or ((codes.get(code).scopes == Set(Scope_Profile, Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile_address"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile, Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile_address"))) or ((codes.get(code).scopes == Set(Scope_Email, Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_email_address"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Email, Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_email_address"))) or ((codes.get(code).scopes == Set(Scope_Profile, Scope_Email, Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile_email_address"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile_email_address"))) or ((codes.get(code).scopes == Set(Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_phone"))) or ((codes.get(code).scopes == Set(Scope_Profile, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile_phone"))) or ((codes.get(code).scopes == Set(Scope_Email, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_email_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Email, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_email_phone"))) or ((codes.get(code).scopes == Set(Scope_Profile, Scope_Email, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile_email_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile_email_phone"))) or ((codes.get(code).scopes == Set(Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_address_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_address_phone"))) or ((codes.get(code).scopes == Set(Scope_Profile, Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile_address_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile, Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile_address_phone"))) or ((codes.get(code).scopes == Set(Scope_Email, Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_email_address_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Email, Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_email_address_phone"))) or ((codes.get(code).scopes == Set(Scope_Profile, Scope_Email, Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_profile_email_address_phone"))) or ((codes.get(code).scopes == Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone)) and (tokenResponse("token_1", granted.token, clock).scope == "granted_scope_openid_profile_email_address_phone")))) and ((tokenResponse("token_1", granted.token, clock).cacheControl == "header_no_store") and (tokenResponse("token_1", granted.token, clock).pragma == "header_no_cache")))
    | Result_Granted_ExchangeError_Err(failure) => (((tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).cacheControl == "header_no_store") and (tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).pragma == "header_no_cache")) and (if (clientAuthenticated(client, credentials)) (((tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).status == 400) and (tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).error == "error_invalid_grant")) and (tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).challenge == Option_HeaderValue_None)) else (((tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).status == 401) and (tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).error == "error_invalid_client")) and (tokenErrorResponse(tokenErrorOf(Option_ExchangeError_Some(failure))).challenge == Option_HeaderValue_Some("header_basic")))))
  }))))
  
  // 制約 session/invariant/token-request-checked: コードを調べるのは、形式が正しく、grant_type が authorization_code で、クライアントを認証でき、code と redirect_uri があるトークンリクエストだけである。認証の失敗は、ほかの誤りが無ければ invalid_client になる
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-error/unsupported-grant-type RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-request/require-client-auth RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/token-endpoint/check-order 設計判断
  val tokenRequestChecked = codeValues.filter(issuedValue => codes.keys().contains(codeIdOf(issuedValue))).forall(code => Set(false, true).forall(malformed => Set("grant_type_code", "grant_type_empty", "grant_type_refresh").forall(grantType => clientCandidates.forall(client => credentialChoices.forall(credentials => Set(false, true).forall(complete => match checkTokenRequest({ malformed: malformed, grantType: grantType, code: Option_AuthorizationCode_Some(code), redirectUri: if (complete) Option_RedirectUri_Some(codes.get(codeIdOf(code)).redirectUri) else Option_RedirectUri_None, verifier: Option_CodeVerifier_None, client: Option_ClientId_Some(client), header: match credentials {
    | ClientCredentials_NoCredentials => HeaderCredentials_NoHeader
    | ClientCredentials_BasicCredentials(basic) => HeaderCredentials_BasicHeader({ client: client, secret: basic })
    | ClientCredentials_PostCredentials(_) => HeaderCredentials_NoHeader
  }, bodySecret: match credentials {
    | ClientCredentials_NoCredentials => BodySecret_NoSecret
    | ClientCredentials_BasicCredentials(_) => BodySecret_NoSecret
    | ClientCredentials_PostCredentials(post) => BodySecret_ReadableSecret(post)
  } }) {
    | Result_TokenRequest_TokenError_Ok(request) => (((((((not(malformed) and (grantType != "grant_type_empty")) and (grantType == "grant_type_code")) and complete) and clientAuthenticated(client, credentials)) and (request.code == codeIdOf(code))) and (request.input.client == client)) and (request.input.redirectUri == codes.get(codeIdOf(code)).redirectUri))
    | Result_TokenRequest_TokenError_Err(failure) => ((((failure == TokenError_UnsupportedGrantType) == ((not(malformed) and (grantType != "grant_type_empty")) and not((grantType == "grant_type_code")))) and ((failure == TokenError_InvalidClient) == (((not(malformed) and (grantType != "grant_type_empty")) and (grantType == "grant_type_code")) and not(clientAuthenticated(client, credentials))))) and (failure != TokenError_InvalidGrant))
  }))))))
  
  // 制約 session/invariant/token-client-read: Authorization ヘッダーと本文の client_secret の併用と、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: rfc6749/client-auth/single-method RFC 6749 2.3 (MUST NOT)
  //   出典: saniwa/token-endpoint/client-id-mismatch 設計判断
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  //   出典: saniwa/client-auth/public-without-credentials 設計判断
  //   出典: saniwa/token-endpoint/check-order 設計判断
  val tokenClientRead = codeValues.filter(issuedValue => codes.keys().contains(codeIdOf(issuedValue))).forall(code => clientCandidates.forall(client => Set(HeaderCredentials_NoHeader, HeaderCredentials_UnusableHeader, HeaderCredentials_BasicHeader({ client: client, secret: "secret_1" }), HeaderCredentials_BasicHeader({ client: client, secret: "secret_2" })).forall(header => Set(BodySecret_NoSecret, BodySecret_UnreadableSecret, BodySecret_ReadableSecret("secret_1")).forall(bodySecret => Set(Option_ClientId_None, Option_ClientId_Some(client), Option_ClientId_Some(if ((client == "c1")) "c3" else "c1")).forall(bodyClient => match checkTokenRequest({ malformed: false, grantType: "grant_type_code", code: Option_AuthorizationCode_Some(code), redirectUri: Option_RedirectUri_Some(codes.get(codeIdOf(code)).redirectUri), verifier: Option_CodeVerifier_None, client: bodyClient, header: header, bodySecret: bodySecret }) {
    | Result_TokenRequest_TokenError_Ok(request) => (((not((((header != HeaderCredentials_NoHeader) and (bodySecret != BodySecret_NoSecret)) or (((header != HeaderCredentials_NoHeader) and (header != HeaderCredentials_UnusableHeader)) and (bodyClient == Option_ClientId_Some(if ((client == "c1")) "c3" else "c1"))))) and (match header {
        | HeaderCredentials_NoHeader => match bodyClient {
            | Option_ClientId_Some(named) => match bodySecret {
                | BodySecret_NoSecret => (registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
                    | ClientAuthentication_NoAuthentication => (ClientCredentials_NoCredentials == ClientCredentials_NoCredentials)
                    | ClientAuthentication_SecretBasic(basicDigest) => match ClientCredentials_NoCredentials {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
                        | ClientCredentials_PostCredentials(_) => false
                      }
                    | ClientAuthentication_SecretPost(postDigest) => match ClientCredentials_NoCredentials {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(_) => false
                        | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
                      }
                  }))
                | BodySecret_UnreadableSecret => false
                | BodySecret_ReadableSecret(sent) => (registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
                    | ClientAuthentication_NoAuthentication => (ClientCredentials_PostCredentials(sent) == ClientCredentials_NoCredentials)
                    | ClientAuthentication_SecretBasic(basicDigest) => match ClientCredentials_PostCredentials(sent) {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
                        | ClientCredentials_PostCredentials(_) => false
                      }
                    | ClientAuthentication_SecretPost(postDigest) => match ClientCredentials_PostCredentials(sent) {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(_) => false
                        | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
                      }
                  }))
              }
            | Option_ClientId_None => false
          }
        | HeaderCredentials_UnusableHeader => false
        | HeaderCredentials_BasicHeader(fromHeader) => ((bodySecret == BodySecret_NoSecret) and (registeredClients.keys().contains(fromHeader.client) and (match registeredClients.get(fromHeader.client).authentication {
            | ClientAuthentication_NoAuthentication => (ClientCredentials_BasicCredentials(fromHeader.secret) == ClientCredentials_NoCredentials)
            | ClientAuthentication_SecretBasic(basicDigest) => match ClientCredentials_BasicCredentials(fromHeader.secret) {
                | ClientCredentials_NoCredentials => false
                | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
                | ClientCredentials_PostCredentials(_) => false
              }
            | ClientAuthentication_SecretPost(postDigest) => match ClientCredentials_BasicCredentials(fromHeader.secret) {
                | ClientCredentials_NoCredentials => false
                | ClientCredentials_BasicCredentials(_) => false
                | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
              }
          })))
      })) and (if (((header != HeaderCredentials_NoHeader) and (header != HeaderCredentials_UnusableHeader))) (request.input.client == client) else (Option_ClientId_Some(request.input.client) == bodyClient))) and (registeredClients.keys().contains(request.input.client) and (match registeredClients.get(request.input.client).authentication {
        | ClientAuthentication_NoAuthentication => (request.input.credentials == ClientCredentials_NoCredentials)
        | ClientAuthentication_SecretBasic(basicDigest) => match request.input.credentials {
            | ClientCredentials_NoCredentials => false
            | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
            | ClientCredentials_PostCredentials(_) => false
          }
        | ClientAuthentication_SecretPost(postDigest) => match request.input.credentials {
            | ClientCredentials_NoCredentials => false
            | ClientCredentials_BasicCredentials(_) => false
            | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
          }
      })))
    | Result_TokenRequest_TokenError_Err(failure) => if ((((header != HeaderCredentials_NoHeader) and (bodySecret != BodySecret_NoSecret)) or (((header != HeaderCredentials_NoHeader) and (header != HeaderCredentials_UnusableHeader)) and (bodyClient == Option_ClientId_Some(if ((client == "c1")) "c3" else "c1"))))) (failure == TokenError_InvalidRequest) else ((failure == TokenError_InvalidClient) and not(match header {
        | HeaderCredentials_NoHeader => match bodyClient {
            | Option_ClientId_Some(named) => match bodySecret {
                | BodySecret_NoSecret => (registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
                    | ClientAuthentication_NoAuthentication => (ClientCredentials_NoCredentials == ClientCredentials_NoCredentials)
                    | ClientAuthentication_SecretBasic(basicDigest) => match ClientCredentials_NoCredentials {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
                        | ClientCredentials_PostCredentials(_) => false
                      }
                    | ClientAuthentication_SecretPost(postDigest) => match ClientCredentials_NoCredentials {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(_) => false
                        | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
                      }
                  }))
                | BodySecret_UnreadableSecret => false
                | BodySecret_ReadableSecret(sent) => (registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
                    | ClientAuthentication_NoAuthentication => (ClientCredentials_PostCredentials(sent) == ClientCredentials_NoCredentials)
                    | ClientAuthentication_SecretBasic(basicDigest) => match ClientCredentials_PostCredentials(sent) {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
                        | ClientCredentials_PostCredentials(_) => false
                      }
                    | ClientAuthentication_SecretPost(postDigest) => match ClientCredentials_PostCredentials(sent) {
                        | ClientCredentials_NoCredentials => false
                        | ClientCredentials_BasicCredentials(_) => false
                        | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
                      }
                  }))
              }
            | Option_ClientId_None => false
          }
        | HeaderCredentials_UnusableHeader => false
        | HeaderCredentials_BasicHeader(fromHeader) => ((bodySecret == BodySecret_NoSecret) and (registeredClients.keys().contains(fromHeader.client) and (match registeredClients.get(fromHeader.client).authentication {
            | ClientAuthentication_NoAuthentication => (ClientCredentials_BasicCredentials(fromHeader.secret) == ClientCredentials_NoCredentials)
            | ClientAuthentication_SecretBasic(basicDigest) => match ClientCredentials_BasicCredentials(fromHeader.secret) {
                | ClientCredentials_NoCredentials => false
                | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
                | ClientCredentials_PostCredentials(_) => false
              }
            | ClientAuthentication_SecretPost(postDigest) => match ClientCredentials_BasicCredentials(fromHeader.secret) {
                | ClientCredentials_NoCredentials => false
                | ClientCredentials_BasicCredentials(_) => false
                | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
              }
          })))
      }))
  })))))
  
  val allInvariants = and {
    tokenEndpointResponses,
    tokenRequestChecked,
    tokenClientRead,
  }
}
