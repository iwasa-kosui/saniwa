module session {
  // 検査範囲 tokenResponses: トークンエンドポイントの応答。到達するコードの状態ごとに、クライアント、認証情報、code_verifier、grant_type、形式の誤り、パラメーターの欠落をすべて組み合わせて、規則を直接確かめる。認証情報の読み取り結果は、Authorization ヘッダー、本文の認証情報、本文の client_id を組み合わせて確かめる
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
  type NoRedirectReason = | NoRedirectReason_UnknownClient | NoRedirectReason_MismatchedRedirectUri | NoRedirectReason_ClientDocumentUnavailable | NoRedirectReason_ClientDocumentRejected | NoRedirectReason_UntrustedDestination
  type PromptError = | PromptError_UnknownValue
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type ExchangeError = | ExchangeError_InvalidClient | ExchangeError_InvalidGrant | ExchangeError_CodeReplayed
  type CodeState = | CodeState_Issued | CodeState_Used(TokenId)
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type RegistrationSource = | RegistrationSource_Preregistered | RegistrationSource_Document
  type Consent = { account: AccountId, client: ClientId, source: RegistrationSource, scope: Scope }
  type AuthRequest = { client: ClientId, source: RegistrationSource, redirectUri: RedirectUri, scopes: Set[Scope], prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge }
  type StartParams = { client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, challengeMethod: ChallengeMethodParam, responseType: ResponseTypeParam, scope: ScopeParam, requestObject: RequestObjectUse, malformed: bool, document: Option_DocumentResponse }
  type Code = { client: ClientId, source: RegistrationSource, redirectUri: RedirectUri, codeChallenge: Option_CodeChallenge, scopes: Set[Scope], expiresAt: int, state: CodeState }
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
  type UriPort = str
  type UriFragment = str
  type UriParts = { scheme: UriScheme, hasAuthority: bool, userinfo: Option_UriUserinfo, host: UriHost, port: Option_UriPort, path: UriPath, query: Option_UriQuery, fragment: Option_UriFragment }
  type PkceRequirement = | PkceRequirement_PublicClients | PkceRequirement_AllClients
  type OpSettings = { pkce: PkceRequirement }
  type ClientSecret = str
  type ClientAuthentication = | ClientAuthentication_NoAuthentication | ClientAuthentication_SecretBasic(SecretDigest) | ClientAuthentication_SecretPost(SecretDigest)
  type ClientCredentials = | ClientCredentials_NoCredentials | ClientCredentials_BasicCredentials(ClientSecret) | ClientCredentials_PostCredentials(ClientSecret)
  type BasicCredential = { client: ClientId, secret: ClientSecret }
  type HeaderCredentials = | HeaderCredentials_NoHeader | HeaderCredentials_UnusableHeader | HeaderCredentials_BasicHeader(BasicCredential)
  type BodySecret = | BodySecret_NoSecret | BodySecret_UnreadableSecret | BodySecret_ReadableSecret(ClientSecret) | BodySecret_UnsupportedCredentials | BodySecret_CombinedCredentials
  type PresentedClient = { client: ClientId, credentials: ClientCredentials }
  type ClientRegistration = { applicationType: Option_ApplicationType, redirectUris: Set[RedirectUri], authentication: ClientAuthentication, scopes: Set[Scope] }
  type ServerUri = str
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
  type RegistrationRule = | RegistrationRule_RedirectUrisPresent | RegistrationRule_NativePublicClient | RegistrationRule_UriInterpretable | RegistrationRule_NoFragment | RegistrationRule_NoUserinfo | RegistrationRule_WebNoHttp | RegistrationRule_WebNoCustomScheme | RegistrationRule_NativeHttpLoopbackOnly | RegistrationRule_NativeSchemeHasPeriod | RegistrationRule_NativeLocalhostWarned | RegistrationRule_ScopesIncludeOpenid
  type RegistrationFindings = { violations: Set[RegistrationRule] }
  type DocumentCredential = | DocumentCredential_ClientSecret | DocumentCredential_ClientSecretExpiresAt | DocumentCredential_PrivateKey | DocumentCredential_Jwks | DocumentCredential_JwksUri
  type DocumentAuthMethod = str
  type DocumentGrantType = str
  type DocumentResponseType = str
  type ClientDocument = { clientId: Option_ClientId, redirectUris: Set[RedirectUri], applicationType: Option_ApplicationType, authMethods: Option_Set_DocumentAuthMethod, authMethod: Option_DocumentAuthMethod, grantTypes: Option_Set_DocumentGrantType, responseTypes: Option_Set_DocumentResponseType, credentials: Set[DocumentCredential] }
  type DocumentResponse = { status: int, document: Option_ClientDocument }
  type DocumentFailure = | DocumentFailure_InvalidClientIdentifier | DocumentFailure_UnexpectedStatus | DocumentFailure_UnreadableDocument | DocumentFailure_ClientIdMismatch | DocumentFailure_SharedSecretIncluded | DocumentFailure_PrivateKeyIncluded | DocumentFailure_BothKeySourcesIncluded | DocumentFailure_SharedSecretMethod | DocumentFailure_MethodNotListed | DocumentFailure_NoSupportedMethod | DocumentFailure_NoSupportedGrantType | DocumentFailure_NoSupportedResponseType | DocumentFailure_AmbiguousRedirectAddress | DocumentFailure_RegistrationRejected(Set[RegistrationRule])
  type ClientIdMetadataDocuments = | ClientIdMetadataDocuments_Disabled | ClientIdMetadataDocuments_Enabled
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_ApplicationType = | Option_ApplicationType_Some(ApplicationType) | Option_ApplicationType_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_AuthorizationCode = | Option_AuthorizationCode_Some(AuthorizationCode) | Option_AuthorizationCode_None
  type Option_ClientDocument = | Option_ClientDocument_Some(ClientDocument) | Option_ClientDocument_None
  type Option_ClientId = | Option_ClientId_Some(ClientId) | Option_ClientId_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_CodeChallenge = | Option_CodeChallenge_Some(CodeChallenge) | Option_CodeChallenge_None
  type Option_CodeVerifier = | Option_CodeVerifier_Some(CodeVerifier) | Option_CodeVerifier_None
  type Option_DocumentAuthMethod = | Option_DocumentAuthMethod_Some(DocumentAuthMethod) | Option_DocumentAuthMethod_None
  type Option_DocumentFailure = | Option_DocumentFailure_Some(DocumentFailure) | Option_DocumentFailure_None
  type Option_DocumentResponse = | Option_DocumentResponse_Some(DocumentResponse) | Option_DocumentResponse_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_ExchangeError = | Option_ExchangeError_Some(ExchangeError) | Option_ExchangeError_None
  type Option_HeaderValue = | Option_HeaderValue_Some(HeaderValue) | Option_HeaderValue_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Option_PresentedClient = | Option_PresentedClient_Some(PresentedClient) | Option_PresentedClient_None
  type Option_RedirectError = | Option_RedirectError_Some(RedirectError) | Option_RedirectError_None
  type Option_RedirectUri = | Option_RedirectUri_Some(RedirectUri) | Option_RedirectUri_None
  type Option_Set_DocumentAuthMethod = | Option_Set_DocumentAuthMethod_Some(Set[DocumentAuthMethod]) | Option_Set_DocumentAuthMethod_None
  type Option_Set_DocumentGrantType = | Option_Set_DocumentGrantType_Some(Set[DocumentGrantType]) | Option_Set_DocumentGrantType_None
  type Option_Set_DocumentResponseType = | Option_Set_DocumentResponseType_Some(Set[DocumentResponseType]) | Option_Set_DocumentResponseType_None
  type Option_UriFragment = | Option_UriFragment_Some(UriFragment) | Option_UriFragment_None
  type Option_UriPort = | Option_UriPort_Some(UriPort) | Option_UriPort_None
  type Option_UriQuery = | Option_UriQuery_Some(UriQuery) | Option_UriQuery_None
  type Option_UriUserinfo = | Option_UriUserinfo_Some(UriUserinfo) | Option_UriUserinfo_None
  type Result_ClientDocument_DocumentFailure = | Result_ClientDocument_DocumentFailure_Ok(ClientDocument) | Result_ClientDocument_DocumentFailure_Err(DocumentFailure)
  type Result_ClientRegistration_DocumentFailure = | Result_ClientRegistration_DocumentFailure_Ok(ClientRegistration) | Result_ClientRegistration_DocumentFailure_Err(DocumentFailure)
  type Result_ClientRegistration_NoRedirectReason = | Result_ClientRegistration_NoRedirectReason_Ok(ClientRegistration) | Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason)
  type Result_Granted_ExchangeError = | Result_Granted_ExchangeError_Ok(Granted) | Result_Granted_ExchangeError_Err(ExchangeError)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  type Result_TokenRequest_TokenError = | Result_TokenRequest_TokenError_Ok(TokenRequest) | Result_TokenRequest_TokenError_Err(TokenError)
  type Result_UriParts_UriError = | Result_UriParts_UriError_Ok(UriParts) | Result_UriParts_UriError_Err(UriError)
  pure val codeLifetime: Duration = 2
  pure val accessTokenLifetime: Duration = 1
  pure val issuer: ServerUri = "server_issuer"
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
  pure val clientIdMetadataDocuments: ClientIdMetadataDocuments = ClientIdMetadataDocuments_Enabled
  pure val sharedSecretMethods: Set[DocumentAuthMethod] = Set("client_secret_basic", "client_secret_post", "client_secret_jwt")
  pure val documentGrantTypes: Set[DocumentGrantType] = Set("authorization_code")
  pure val documentResponseTypes: Set[DocumentResponseType] = Set("code")
  pure val documentClientScopes: Set[Scope] = Set(Scope_Openid)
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
  pure val documentChoices: Set[Option_DocumentResponse] = Set(Option_DocumentResponse_None)
  
  // S256 の code_challenge を code_verifier から計算する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def s256Challenge(verifier: CodeVerifier): CodeChallenge = if ((verifier == "verifier_rfc")) "challenge_rfc" else if ((verifier == "verifier_a")) "challenge_a" else "challenge_b"
  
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
  pure def parseRedirectUri(uri: RedirectUri): Result_UriParts_UriError = if ((uri == "uri_callback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_callback_slash")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", port: Option_UriPort_None, path: "path_callback_slash", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_attacker")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_attacker", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_http")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_custom")) Result_UriParts_UriError_Ok({ scheme: "scheme_custom", hasAuthority: false, userinfo: Option_UriUserinfo_None, host: "host_none", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_8080"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_9090"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_path")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_8080"), path: "path_other", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_host")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_localhost", port: Option_UriPort_Some("port_8080"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_8443"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_9443"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_address")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_address", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else Result_UriParts_UriError_Err(UriError_Unparseable)
  
  // スキームをピリオドで区切った要素の数を返す
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def schemeLabelCount(scheme: UriScheme): int = if ((scheme == "scheme_custom")) 3 else if (((scheme == "scheme_https") or (scheme == "scheme_http"))) 1 else 0
  
  // ホストが IP アドレスを表すか判定する。コロンを含むホストは IPv6 の表記、最後の要素が数字を含み xn-- を含まないホストは IPv4 の表記とみなす。0x7f.1 や 2130706433 のような別表記も含む
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/redirect-uri/address-host: ホストがコロンを含むか、最後の要素が数字を含み xn-- を含まなければ、IP アドレスとみなす
  //   出典: saniwa/client-document/redirect-address-notation 設計判断
  pure def isAddressHost(host: UriHost): bool = (((host == "host_v4") or (host == "host_v6")) or (host == "host_address"))
  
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
  
  // 違反、警告、評価できない規則の3つの集合を、それぞれ和集合にする
  pure def mergeFindings(left: RegistrationFindings, right: RegistrationFindings): RegistrationFindings = { violations: left.violations.union(right.violations) }
  
  // クライアントの種別を踏まえ、登録する1つの redirect_uri が反する規則を、違反と警告と評価できない規則に分けて集める
  // 制約 session/registration/uri-interpretable: redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
  //   出典: rfc6749/redirect-endpoint/absolute-uri RFC 6749 3.1.2 (MUST)
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  //   出典: saniwa/redirect-uri/lowercase-scheme-and-host 設計判断
  //   出典: saniwa/redirect-uri/http-requires-host 設計判断
  //   出典: oidc-dcr/application-type/verify-constraints OpenID Connect Dynamic Client Registration 1.0 2 (MUST)
  //   出典: rfc3986/scheme/lowercase-canonical RFC 3986 3.1 (語なし)
  //   出典: rfc3986/host/case-insensitive RFC 3986 3.2.2 (語なし)
  //   出典: rfc3986/host/lowercase-producers RFC 3986 3.2.2 (語なし)
  // 制約 session/registration/no-fragment: redirect_uri はフラグメントを含まない
  //   出典: rfc6749/redirect-endpoint/no-fragment RFC 6749 3.1.2 (MUST NOT)
  //   出典: oidc-dcr/application-type/verify-constraints OpenID Connect Dynamic Client Registration 1.0 2 (MUST)
  // 制約 session/registration/no-userinfo: redirect_uri は userinfo を含まない
  //   出典: saniwa/redirect-uri/no-userinfo 設計判断
  //   出典: rfc9110/userinfo/recipient-treat-as-error RFC 9110 4.2.4 (SHOULD)
  //   出典: rfc3986/userinfo/user-password-deprecated RFC 3986 3.2.1 (語なし)
  //   出典: rfc9110/userinfo/user-password-deprecated RFC 9110 4.2.4 (語なし)
  // 制約 session/registration/web-no-http: web クライアントは http の redirect_uri を登録しない
  //   出典: rfc9700/redirect-uri/no-http RFC 9700 2.6 (MUST NOT)
  //   出典: oidc-dcr/application-type/reject-http OpenID Connect Dynamic Client Registration 1.0 2 (MAY)
  //   出典: oidc-core/redirect-uri/http-confidential OpenID Connect Core 1.0 3.1.2.1 (MAY)
  //   出典: oidc-dcr/application-type/web-https OpenID Connect Dynamic Client Registration 1.0 2 (MUST)
  //   出典: oidc-core/redirect-uri/https OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  //   出典: rfc6749/redirect-endpoint/tls RFC 6749 3.1.2.1 (SHOULD)
  //   出典: rfc9700/authorization-response/no-unencrypted RFC 9700 2.6 (MUST NOT)
  //   出典: saniwa/redirect-uri/http-follow-rfc9700 設計判断
  // 制約 session/registration/web-no-custom-scheme: web クライアントは独自スキームの redirect_uri を登録しない
  //   出典: saniwa/redirect-uri/no-custom-scheme 設計判断
  //   出典: oidc-core/redirect-uri/alternate-scheme OpenID Connect Core 1.0 3.1.2.1 (MAY)
  // 制約 session/registration/native-http-loopback-only: ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る
  //   出典: rfc9700/redirect-uri/no-http RFC 9700 2.6 (MUST NOT)
  //   出典: oidc-dcr/application-type/native-schemes OpenID Connect Dynamic Client Registration 1.0 2 (MUST)
  //   出典: oidc-core/redirect-uri/native-http OpenID Connect Core 1.0 3.1.2.1 (MAY)
  //   出典: rfc8252/claimed-https/prefer RFC 8252 7.2 (SHOULD)
  //   出典: saniwa/redirect-uri/native-allows-https 設計判断
  // 制約 session/registration/native-scheme-has-period: ネイティブクライアントの独自スキームは、ピリオドを含む
  //   出典: rfc8252/registration/reject-scheme-without-period RFC 8252 8.4 (SHOULD)
  //   出典: rfc8252/registration/enforce-reverse-domain RFC 8252 8.4 (SHOULD)
  //   出典: rfc8252/private-use-scheme/reverse-domain RFC 8252 7.1 (MUST)
  //   出典: oidc-dcr/application-type/native-extra-constraints OpenID Connect Dynamic Client Registration 1.0 2 (MAY)
  //   出典: oidc-core/redirect-uri/alternate-scheme OpenID Connect Core 1.0 3.1.2.1 (MAY)
  pure def redirectUriFindings(applicationType: ApplicationType, uri: RedirectUri): RegistrationFindings = match parseRedirectUri(uri) {
    | Result_UriParts_UriError_Ok(parts) => { violations: (if ((parts.fragment == Option_UriFragment_None)) Set() else Set(RegistrationRule_NoFragment)).union(if ((parts.userinfo == Option_UriUserinfo_None)) Set() else Set(RegistrationRule_NoUserinfo)).union(if (((applicationType == ApplicationType_Web) implies (parts.scheme != "scheme_http"))) Set() else Set(RegistrationRule_WebNoHttp)).union(if (((applicationType == ApplicationType_Web) implies ((parts.scheme == "scheme_https") or (parts.scheme == "scheme_http")))) Set() else Set(RegistrationRule_WebNoCustomScheme)).union(if (((applicationType == ApplicationType_Native) implies ((parts.scheme != "scheme_http") or loopbackHosts.contains(parts.host)))) Set() else Set(RegistrationRule_NativeHttpLoopbackOnly)).union(if (((applicationType == ApplicationType_Native) implies (((parts.scheme == "scheme_https") or (parts.scheme == "scheme_http")) or (schemeLabelCount(parts.scheme) > 1)))) Set() else Set(RegistrationRule_NativeSchemeHasPeriod)) }
    | Result_UriParts_UriError_Err(_) => { violations: Set(RegistrationRule_UriInterpretable) }
  }
  
  // クライアントの登録内容から、反する規則を、違反と警告と評価できない規則に分けて集める。違反が空なら適合とする
  // 制約 session/registration/scopes-openid: 登録する scope は openid を含む
  //   出典: saniwa/scope/openid-required 設計判断
  // 制約 session/registration/redirect-uris-present: redirect_uri を1つ以上登録する
  //   出典: oidc-dcr/redirect-uris/required OpenID Connect Dynamic Client Registration 1.0 2 (REQUIRED)
  // 制約 session/registration/native-public-client: ネイティブクライアントは、認証情報を登録しない
  //   出典: rfc8252/native/registered-as-native RFC 8252 8.4 (MUST)
  //   出典: rfc8252/client-auth/no-shared-secret RFC 8252 8.5 (NOT RECOMMENDED)
  //   出典: rfc8252/client-auth/shared-secret-as-public RFC 8252 8.5 (MUST)
  //   出典: saniwa/client/native-public-only 設計判断
  pure def registrationFindings(registration: ClientRegistration): RegistrationFindings = mergeFindings({ violations: (if (registration.scopes.contains(Scope_Openid)) Set() else Set(RegistrationRule_ScopesIncludeOpenid)).union(if ((registration.redirectUris.size() > 0)) Set() else Set(RegistrationRule_RedirectUrisPresent)).union(if (((effectiveApplicationType(registration.applicationType) == ApplicationType_Native) implies (registration.authentication == ClientAuthentication_NoAuthentication))) Set() else Set(RegistrationRule_NativePublicClient)) }, registration.redirectUris.fold({ violations: Set() }, (found, uri) => mergeFindings(found, redirectUriFindings(effectiveApplicationType(registration.applicationType), uri))))
  
  // 発行者の識別子かエンドポイントの URI を部品に分ける。解釈できなければ失敗を返す
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/server-uri/interpretation: 解釈できない発行者の識別子とエンドポイントは、失敗として返す
  //   出典: saniwa/config/server-uris 設計判断
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  pure def parseServerUri(uri: ServerUri): Result_UriParts_UriError = if ((uri == "server_issuer")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_none", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_authorize")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_authorize", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_token")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_token", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_userinfo")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_userinfo", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_jwks")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_jwks", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else Result_UriParts_UriError_Err(UriError_Unparseable)
  
  // client_id を URL として部品に分ける。解釈できなければ失敗を返す
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/client-identifier/interpretation: URL として解釈できない client_id は、失敗として返す
  //   出典: oauth-cimd/url/https-scheme OAuth Client ID Metadata Document 3 (MUST)
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  //   出典: saniwa/redirect-uri/lowercase-scheme-and-host 設計判断
  //   出典: saniwa/redirect-uri/no-percent-encoded-host 設計判断
  //   出典: saniwa/redirect-uri/no-trailing-dot-host 設計判断
  //   出典: saniwa/redirect-uri/http-requires-host 設計判断
  pure def parseClientIdentifier(client: ClientId): Result_UriParts_UriError = if ((client == "client_document")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", port: Option_UriPort_None, path: "path_client_document", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((client == "attacker_document")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_attacker", port: Option_UriPort_None, path: "path_client_document", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else Result_UriParts_UriError_Err(UriError_Unparseable)
  
  // パスを / で区切った要素に、. か .. を表すものがあるか判定する。ドットを %2e か %2E で書いた要素も対象にする
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/client-identifier/dot-segment: パスの要素が . か .. を表す。ドットは %2e か %2E でもよい
  //   出典: oauth-cimd/url/no-dot-segments OAuth Client ID Metadata Document 3 (MUST NOT)
  //   出典: saniwa/client-document/encoded-dot-segments 設計判断
  pure def hasDotSegment(path: UriPath): bool = false
  
  // client_id の部品が、発行者の識別子の部品と異なるか判定する。部品は元の文字列の部分文字列なので、部品がすべて等しければ文字列も等しい
  // 制約 session/client-identifier/not-issuer: client_id は、自分の発行者の識別子と異なる
  //   出典: oauth-cimd/url/confusion OAuth Client ID Metadata Document 10.1 (SHOULD)
  //   出典: oauth-cimd/url/confusion-targets OAuth Client ID Metadata Document 10.1 (語なし)
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  pure def differsFromIssuer(parts: UriParts): bool = match parseServerUri(issuer) {
    | Result_UriParts_UriError_Ok(issuerParts) => (parts != issuerParts)
    | Result_UriParts_UriError_Err(_) => false
  }
  
  // client_id の URL の部品が、クライアントのメタデータ文書の URL の条件をすべて満たすか判定する
  // 制約 session/client-identifier/https: client_id の URL は https である
  //   出典: oauth-cimd/url/https-scheme OAuth Client ID Metadata Document 3 (MUST)
  // 制約 session/client-identifier/no-userinfo: client_id の URL は userinfo を含まない
  //   出典: oauth-cimd/url/no-userinfo OAuth Client ID Metadata Document 3 (MUST NOT)
  // 制約 session/client-identifier/path: client_id の URL は、空でも / でもないパスを持つ
  //   出典: oauth-cimd/url/path-required OAuth Client ID Metadata Document 3 (MUST)
  // 制約 session/client-identifier/no-query: client_id の URL はクエリを含まない
  //   出典: oauth-cimd/url/no-query OAuth Client ID Metadata Document 3 (SHOULD NOT)
  // 制約 session/client-identifier/no-fragment: client_id の URL はフラグメントを含まない
  //   出典: oauth-cimd/url/no-fragment OAuth Client ID Metadata Document 3 (MUST NOT)
  pure def clientIdentifierPartsAllowed(parts: UriParts): bool = (((((((parts.scheme == "scheme_https") and (parts.userinfo == Option_UriUserinfo_None)) and not(Set("path_none", "path_root").contains(parts.path))) and not(hasDotSegment(parts.path))) and (parts.query == Option_UriQuery_None)) and (parts.fragment == Option_UriFragment_None)) and differsFromIssuer(parts))
  
  // client_id が、クライアントのメタデータ文書の URL として正しいか判定する。外側の層は、リクエストの client_id を正規化せずに渡す。この規則は、client_id が登録済みかどうかと、文書による登録を使う設定かどうかを判定しない。このため、外側の層は、この規則の結果だけで文書を取得せず、usesMetadataDocument の結果で決める。この規則は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレス (RFC 6890) には接続しない。ホストが IP アドレスの client_id でも、同じ確認を行う。この規則は、client_id を saniwa 自身の発行者の識別子とだけ比べる。外側の層は、信頼するほかの認可サーバーかリソースサーバーの識別子と、文字列として等しい client_id の文書を使わない
  // 制約 session/client-identifier/parts: 解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない
  //   出典: oauth-cimd/url/port-allowed OAuth Client ID Metadata Document 3 (MAY)
  //   出典: saniwa/client-document/url-check-only 設計判断
  //   出典: saniwa/client-document/fetch-conditions 設計判断
  // 制約 session/client-identifier/uninterpretable: URL として解釈できない client_id は、クライアントのメタデータ文書の URL ではない
  //   出典: oauth-cimd/url/https-scheme OAuth Client ID Metadata Document 3 (MUST)
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  pure def isClientIdentifierUrl(client: ClientId): bool = match parseClientIdentifier(client) {
    | Result_UriParts_UriError_Ok(parts) => clientIdentifierPartsAllowed(parts)
    | Result_UriParts_UriError_Err(_) => false
  }
  
  // クライアントのメタデータ文書による登録を使う設定か判定する
  // 制約 session/client-document/enabled: 設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す
  //   出典: oauth-cimd/server-metadata/support OAuth Client ID Metadata Document 8 (MUST)
  //   出典: saniwa/client-document/setting 設計判断
  //   出典: saniwa/discovery/by-rule 設計判断
  pure val clientDocumentsEnabled: bool = (clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled)
  
  // クライアントのメタデータ文書で登録内容を決める client_id か判定する。設定 clientIdMetadataDocuments が Enabled で、client_id が登録済みでなく、client_id が文書の URL として正しいときだけ、真を返す。外側の層は、認可リクエストの client_id でこの規則を呼び、真のときだけ、client_id の文字列を変えずに取得先の URL として、文書を取得する。外側の層は、受け取った応答を、認可の開始の操作の document に渡す。この規則が偽のときと、応答を受け取れなかったときは、document に None を渡す。外側の層は、コードの交換では文書を取得しない。取得するときに外側の層が守る条件は、isClientIdentifierUrl、documentReadLimit、documentRegistration の説明に従う
  // 制約 session/client-document/not-registered: 登録済みの client_id には、文書を使わない
  //   出典: saniwa/client-document/registered-first 設計判断
  pure def usesMetadataDocument(client: ClientId): bool = ((clientDocumentsEnabled and not(registeredClients.keys().contains(client))) and isClientIdentifierUrl(client))
  
  // 取得した応答から、検証する文書を取り出す。状態コードが 200 でないか、外側の層が文書を読み取れなかったら、失敗を返す
  // 制約 session/client-document/status: 文書の応答の状態コードは 200 である
  //   出典: oauth-cimd/document/status-ok OAuth Client ID Metadata Document 4 (MUST)
  //   出典: oauth-cimd/discovery/other-status OAuth Client ID Metadata Document 6 (MUST)
  //   出典: saniwa/client-document/given-by-host 設計判断
  //   出典: saniwa/client-document/check-order 設計判断
  // 制約 session/client-document/readable: 外側の層が読み取れなかった文書は、受け入れない
  //   出典: saniwa/client-document/given-by-host 設計判断
  pure def readDocument(response: DocumentResponse): Result_ClientDocument_DocumentFailure = if ((response.status == 200)) match response.document {
    | Option_ClientDocument_Some(document) => Result_ClientDocument_DocumentFailure_Ok(document)
    | Option_ClientDocument_None => Result_ClientDocument_DocumentFailure_Err(DocumentFailure_UnreadableDocument)
  } else Result_ClientDocument_DocumentFailure_Err(DocumentFailure_UnexpectedStatus)
  
  // 文書の応答の状態コードが、再試行で成功する場合がある一時的な失敗を示すか判定する
  // 制約 session/client-document/temporary-status: 文書の応答の状態コードが 408、429、500から599のいずれかなら、一時的な失敗とする
  //   出典: saniwa/client-document/screens 設計判断
  pure def isTemporaryDocumentStatus(status: int): bool = (((status == 408) or (status == 429)) or ((status >= 500) and (status <= 599)))
  
  // 文書の client_id が、リクエストの client_id と文字列として一致しなければ、失敗の理由を返す
  // 制約 session/client-document/client-id: 文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する
  //   出典: oauth-cimd/document/client-id OAuth Client ID Metadata Document 4 (MUST)
  //   出典: oauth-cimd/url/simple-comparison OAuth Client ID Metadata Document 3 (MUST)
  //   出典: oauth-cimd/url/no-normalization OAuth Client ID Metadata Document 3 (MUST NOT)
  pure def documentIdentityFailure(client: ClientId, document: ClientDocument): Option_DocumentFailure = if ((document.clientId == Option_ClientId_Some(client))) Option_DocumentFailure_None else Option_DocumentFailure_Some(DocumentFailure_ClientIdMismatch)
  
  // 文書が共有の秘密か秘密鍵を含むか、jwks と jwks_uri をどちらも含めば、失敗の理由を返す
  // 制約 session/client-document/no-client-secret: 文書に client_secret か client_secret_expires_at があれば、受け入れない
  //   出典: oauth-cimd/restrictions/no-client-secret OAuth Client ID Metadata Document 4.1 (MUST NOT)
  // 制約 session/client-document/no-private-key: 文書に秘密鍵があれば、受け入れない
  //   出典: oauth-cimd/restrictions/no-private-key OAuth Client ID Metadata Document 4.1 (MUST NOT)
  // 制約 session/client-document/one-key-source: 文書に jwks と jwks_uri がどちらもあれば、受け入れない
  //   出典: oauth-cimd/restrictions/one-key-source OAuth Client ID Metadata Document 4.1 (MUST NOT)
  pure def documentCredentialFailure(credentials: Set[DocumentCredential]): Option_DocumentFailure = if ((credentials.contains(DocumentCredential_ClientSecret) or credentials.contains(DocumentCredential_ClientSecretExpiresAt))) Option_DocumentFailure_Some(DocumentFailure_SharedSecretIncluded) else if (credentials.contains(DocumentCredential_PrivateKey)) Option_DocumentFailure_Some(DocumentFailure_PrivateKeyIncluded) else if ((credentials.contains(DocumentCredential_Jwks) and credentials.contains(DocumentCredential_JwksUri))) Option_DocumentFailure_Some(DocumentFailure_BothKeySourcesIncluded) else Option_DocumentFailure_None
  
  // 文書の token_endpoint_auth_method の値を集合にする。項目が無ければ空集合を返す
  // 制約 session/client-document/single-auth-method: token_endpoint_auth_method があれば、その値を、宣言した認証の方式として扱う
  //   出典: oauth-cimd/restrictions/shared-secret-methods OAuth Client ID Metadata Document 4.1 (語なし)
  //   出典: oauth-cimd/client-auth/method-listed OAuth Client ID Metadata Document 5 (MUST)
  pure def singleAuthMethod(document: ClientDocument): Set[DocumentAuthMethod] = match document.authMethod {
    | Option_DocumentAuthMethod_Some(method) => Set(method)
    | Option_DocumentAuthMethod_None => Set()
  }
  
  // 認証の方式を選ぶ候補を返す。token_endpoint_auth_methods_supported があればその値、無ければ token_endpoint_auth_method の値、どちらも無ければ none とする
  // 制約 session/client-document/auth-methods-listed: token_endpoint_auth_methods_supported があれば、その値を候補とする
  //   出典: oauth-cimd/client-auth/recognize-list OAuth Client ID Metadata Document 5 (MUST)
  // 制約 session/client-document/auth-method-absent: 認証の方式を示す項目がどちらも無ければ、none だけを候補とする
  //   出典: oauth-cimd/client-auth/none-assumed OAuth Client ID Metadata Document 5 (MUST)
  //   出典: oauth-cimd/client-auth/no-registration-default OAuth Client ID Metadata Document 5 (MUST NOT)
  pure def declaredAuthMethods(document: ClientDocument): Set[DocumentAuthMethod] = match document.authMethods {
    | Option_Set_DocumentAuthMethod_Some(methods) => methods
    | Option_Set_DocumentAuthMethod_None => if ((document.authMethod == Option_DocumentAuthMethod_None)) Set("none") else singleAuthMethod(document)
  }
  
  // 認証の方式を示す項目が2つともあるとき、token_endpoint_auth_method の値が token_endpoint_auth_methods_supported に含まれるか判定する
  // 制約 session/client-document/auth-method-listed: 認証の方式を示す項目が2つともあれば、token_endpoint_auth_method の値は token_endpoint_auth_methods_supported に含まれる
  //   出典: oauth-cimd/client-auth/method-listed OAuth Client ID Metadata Document 5 (MUST)
  pure def singleAuthMethodListed(document: ClientDocument): bool = match document.authMethods {
    | Option_Set_DocumentAuthMethod_Some(methods) => singleAuthMethod(document).forall(method => methods.contains(method))
    | Option_Set_DocumentAuthMethod_None => true
  }
  
  // 文書が共有の秘密を使う認証の方式を宣言するか、2つの項目が食い違うか、none を選べなければ、失敗の理由を返す
  // 制約 session/client-document/no-shared-secret-method: 文書が共有の秘密を使う認証の方式を1つでも宣言すれば、受け入れない
  //   出典: oauth-cimd/restrictions/shared-secret-methods OAuth Client ID Metadata Document 4.1 (語なし)
  // 制約 session/client-document/none-selectable: 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない
  //   出典: oauth-cimd/client-auth/select-supported OAuth Client ID Metadata Document 5 (SHOULD)
  //   出典: oauth-cimd/client-auth/ignore-unsupported OAuth Client ID Metadata Document 5 (SHOULD NOT)
  //   出典: oauth-cimd/client-auth/abort-unsupported OAuth Client ID Metadata Document 5 (MUST)
  //   出典: saniwa/client-document/public-client-only 設計判断
  pure def documentAuthenticationFailure(document: ClientDocument): Option_DocumentFailure = if (sharedSecretMethods.exists(method => declaredAuthMethods(document).union(singleAuthMethod(document)).contains(method))) Option_DocumentFailure_Some(DocumentFailure_SharedSecretMethod) else if (singleAuthMethodListed(document)) if (declaredAuthMethods(document).contains("none")) Option_DocumentFailure_None else Option_DocumentFailure_Some(DocumentFailure_NoSupportedMethod) else Option_DocumentFailure_Some(DocumentFailure_MethodNotListed)
  
  // 文書の grant_types を返す。項目が無ければ authorization_code だけとする
  // 制約 session/client-document/grant-types-default: 文書に grant_types が無ければ、authorization_code だけを使うものとする
  //   出典: rfc7591/metadata/grant-types-default RFC 7591 2 (語なし)
  pure def declaredGrantTypes(document: ClientDocument): Set[DocumentGrantType] = match document.grantTypes {
    | Option_Set_DocumentGrantType_Some(declared) => declared
    | Option_Set_DocumentGrantType_None => Set("authorization_code")
  }
  
  // 文書の response_types を返す。項目が無ければ code だけとする
  // 制約 session/client-document/response-types-default: 文書に response_types が無ければ、code だけを使うものとする
  //   出典: rfc7591/metadata/response-types-default RFC 7591 2 (語なし)
  pure def declaredResponseTypes(document: ClientDocument): Set[DocumentResponseType] = match document.responseTypes {
    | Option_Set_DocumentResponseType_Some(declared) => declared
    | Option_Set_DocumentResponseType_None => Set("code")
  }
  
  // 文書の grant_types に、OP が対応する値があるか判定する
  // 制約 session/client-document/grant-types: 文書の grant_types は、OP が対応する値を1つ以上含む
  //   出典: oauth-cimd/discovery/intersection OAuth Client ID Metadata Document 6 (MUST)
  //   出典: oauth-cimd/discovery/empty-intersection OAuth Client ID Metadata Document 6 (MUST)
  pure def supportsDeclaredGrantType(document: ClientDocument): bool = declaredGrantTypes(document).exists(grantType => documentGrantTypes.contains(grantType))
  
  // 文書の response_types に、OP が対応する値があるか判定する
  // 制約 session/client-document/response-types: 文書の response_types は、OP が対応する値を1つ以上含む
  //   出典: oauth-cimd/discovery/intersection OAuth Client ID Metadata Document 6 (MUST)
  //   出典: oauth-cimd/discovery/empty-intersection OAuth Client ID Metadata Document 6 (MUST)
  pure def supportsDeclaredResponseType(document: ClientDocument): bool = declaredResponseTypes(document).exists(responseType => documentResponseTypes.contains(responseType))
  
  // 文書の grant_types か response_types に、OP が対応する値が1つも無ければ、失敗の理由を返す
  pure def documentFlowFailure(document: ClientDocument): Option_DocumentFailure = if (supportsDeclaredGrantType(document)) if (supportsDeclaredResponseType(document)) Option_DocumentFailure_None else Option_DocumentFailure_Some(DocumentFailure_NoSupportedResponseType) else Option_DocumentFailure_Some(DocumentFailure_NoSupportedGrantType)
  
  // redirect_uri が https で、ホストが 127.0.0.1 と [::1] 以外の IP アドレスの表記か判定する
  // 制約 session/client-document/redirect-address-uninterpretable: 解釈できない redirect_uri は、登録時の規則が拒否する
  //   出典: saniwa/client-document/check-order 設計判断
  // 制約 session/client-document/redirect-address: 文書の https の redirect_uri のホストは、127.0.0.1 と [::1] を除き、IP アドレスの表記でない
  //   出典: saniwa/client-document/redirect-address-notation 設計判断
  pure def isAmbiguousAddressUri(uri: RedirectUri): bool = match parseRedirectUri(uri) {
    | Result_UriParts_UriError_Ok(parts) => (((parts.scheme == "scheme_https") and isAddressHost(parts.host)) and not(loopbackHosts.contains(parts.host)))
    | Result_UriParts_UriError_Err(_) => false
  }
  
  // 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記があれば、失敗の理由を返す
  // 制約 session/client-document/redirect-addresses: 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記が1つでもあれば、受け入れない
  //   出典: saniwa/client-document/redirect-address-notation 設計判断
  pure def documentAddressFailure(document: ClientDocument): Option_DocumentFailure = if (document.redirectUris.exists(uri => isAmbiguousAddressUri(uri))) Option_DocumentFailure_Some(DocumentFailure_AmbiguousRedirectAddress) else Option_DocumentFailure_None
  
  // 文書の client_id、秘密と鍵、認証の方式、グラントと応答の種類、redirect_uri の IP アドレスの表記を順に調べ、最初に見つけた失敗の理由を返す
  // 制約 session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
  //   出典: saniwa/client-document/check-order 設計判断
  pure def documentFailureOf(client: ClientId, document: ClientDocument): Option_DocumentFailure = match documentIdentityFailure(client, document) {
    | Option_DocumentFailure_Some(identity) => Option_DocumentFailure_Some(identity)
    | Option_DocumentFailure_None => match documentCredentialFailure(document.credentials) {
        | Option_DocumentFailure_Some(credential) => Option_DocumentFailure_Some(credential)
        | Option_DocumentFailure_None => match documentAuthenticationFailure(document) {
            | Option_DocumentFailure_Some(authentication) => Option_DocumentFailure_Some(authentication)
            | Option_DocumentFailure_None => match documentFlowFailure(document) {
                | Option_DocumentFailure_Some(flow) => Option_DocumentFailure_Some(flow)
                | Option_DocumentFailure_None => documentAddressFailure(document)
              }
          }
      }
  }
  
  // 文書で登録するクライアントの種別を決める。application_type があればその値、無ければ redirect_uri から決める
  // 制約 session/client-document/application-type: 文書に application_type が無く、http のループバックの redirect_uri があれば、ネイティブクライアントとする
  //   出典: saniwa/client-document/application-type-inferred 設計判断
  pure def documentApplicationType(document: ClientDocument): ApplicationType = match document.applicationType {
    | Option_ApplicationType_Some(declared) => declared
    | Option_ApplicationType_None => if (document.redirectUris.exists(uri => isHttpLoopbackUri(uri))) ApplicationType_Native else ApplicationType_Web
  }
  
  // 文書から、公開クライアントの登録内容を作る。scope には、文書の値を使わず documentClientScopes を入れる
  pure def registrationOfDocument(document: ClientDocument): ClientRegistration = { applicationType: Option_ApplicationType_Some(documentApplicationType(document)), redirectUris: document.redirectUris, authentication: ClientAuthentication_NoAuthentication, scopes: documentClientScopes }
  
  // 登録内容が登録時の規則に適合すれば返す。反する規則があれば、その規則を失敗の理由に含めて返す
  // 制約 session/client-document/registration: 文書から作った登録内容は、登録時の規則に適合する
  //   出典: oauth-cimd/redirect/registration-required OAuth Client ID Metadata Document 4.2 (MUST)
  //   出典: saniwa/client-document/check-order 設計判断
  pure def acceptedRegistration(registration: ClientRegistration): Result_ClientRegistration_DocumentFailure = if ((registrationFindings(registration).violations.size() == 0)) Result_ClientRegistration_DocumentFailure_Ok(registration) else Result_ClientRegistration_DocumentFailure_Err(DocumentFailure_RegistrationRejected(registrationFindings(registration).violations))
  
  // 取得したクライアントのメタデータ文書を検証し、登録内容を返す。client には、リクエストの client_id を渡す。client が isClientIdentifierUrl の条件を満たさなければ、文書の内容によらず失敗を返す。外側の層は、client_id の文字列を変えずに取得先の URL とし、リダイレクトを追従せず、受け取った状態コードを status に渡す。外側の層は、本文を JSON のオブジェクトとして読めないか、本文が documentReadLimit を超えるか、ClientDocument に写す項目の型か形式が合わなければ、document に None を渡す。形式に合わない項目を、項目が無いものとして渡してはならない。認証の方式、grant_types、response_types の値は、OP が対応しない値、長い値、ASCII でない値も、除かずにそのまま渡す。空の文字列は値の名前にならないため、形式に合わない値とする。文書に無い項目は、None か空集合で渡す。credentials には、文書にある client_secret、client_secret_expires_at、jwks、jwks_uri を、値によらずすべて入れ、jwks の鍵が秘密鍵か共通鍵の成分を含めば PrivateKey も入れる。応答を受け取れなかったときは、この規則を呼ばない。失敗の理由は、ログと調査に使い、利用者の画面に表示しない
  pure def documentRegistration(client: ClientId, response: DocumentResponse): Result_ClientRegistration_DocumentFailure = if (isClientIdentifierUrl(client)) match readDocument(response) {
    | Result_ClientDocument_DocumentFailure_Ok(document) => match documentFailureOf(client, document) {
        | Option_DocumentFailure_Some(failure) => Result_ClientRegistration_DocumentFailure_Err(failure)
        | Option_DocumentFailure_None => acceptedRegistration(registrationOfDocument(document))
      }
    | Result_ClientDocument_DocumentFailure_Err(unusable) => Result_ClientRegistration_DocumentFailure_Err(unusable)
  } else Result_ClientRegistration_DocumentFailure_Err(DocumentFailure_InvalidClientIdentifier)
  
  // 登録済みでない client_id の登録内容を、外側の層が取得した文書から求める。文書を使わない client_id、文書が無い場合、文書の検証に失敗した場合は、リダイレクトしない失敗の理由を返す。文書の応答の状態コードが一時的な失敗を示す場合の理由は、文書が無い場合と同じである
  // 制約 session/destination/known-client: client_id が登録済みでなく、文書でも登録できなければ、リダイレクトしない
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  // 制約 session/destination/document-unavailable: 文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない
  //   出典: oauth-cimd/discovery-error/abort OAuth Client ID Metadata Document 6.1 (SHOULD)
  //   出典: oauth-cimd/discovery-error/no-redirect OAuth Client ID Metadata Document 6.1 (MUST NOT)
  //   出典: saniwa/client-document/screens 設計判断
  // 制約 session/destination/document-rejected: 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない
  //   出典: oauth-cimd/discovery-error/abort OAuth Client ID Metadata Document 6.1 (SHOULD)
  //   出典: oauth-cimd/discovery-error/no-redirect OAuth Client ID Metadata Document 6.1 (MUST NOT)
  //   出典: oauth-cimd/client-auth/abort-unsupported OAuth Client ID Metadata Document 5 (MUST)
  //   出典: saniwa/client-document/screens 設計判断
  pure def discoveredRegistrationOf(client: ClientId, document: Option_DocumentResponse): Result_ClientRegistration_NoRedirectReason = if (not(usesMetadataDocument(client))) Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason_UnknownClient) else match document {
    | Option_DocumentResponse_Some(response) => match documentRegistration(client, response) {
        | Result_ClientRegistration_DocumentFailure_Ok(registration) => Result_ClientRegistration_NoRedirectReason_Ok(registration)
        | Result_ClientRegistration_DocumentFailure_Err(_) => Result_ClientRegistration_NoRedirectReason_Err(if (isTemporaryDocumentStatus(response.status)) NoRedirectReason_ClientDocumentUnavailable else NoRedirectReason_ClientDocumentRejected)
      }
    | Option_DocumentResponse_None => Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason_ClientDocumentUnavailable)
  }
  
  // 認可の開始で、client_id からクライアントの登録内容を求める。登録済みの client_id では、渡された文書を見ない。登録内容が無ければ、リダイレクトしない失敗の理由を返す
  // 制約 session/destination/registered-first: client_id が登録済みなら、渡された文書によらず、登録内容を使う
  //   出典: saniwa/client-document/registered-first 設計判断
  pure def registrationOf(client: ClientId, document: Option_DocumentResponse): Result_ClientRegistration_NoRedirectReason = if (registeredClients.keys().contains(client)) Result_ClientRegistration_NoRedirectReason_Ok(registeredClients.get(client)) else discoveredRegistrationOf(client, document)
  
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
  
  // 登録済みでないクライアントを認証する。文書で登録するクライアントは、認証情報が無いときだけ受け付け、ほかの client_id は、認証に失敗とする
  // 制約 session/client-auth/document-client: 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする
  //   出典: oauth-cimd/client-auth/reject-credentials OAuth Client ID Metadata Document 5 (MUST)
  //   出典: oauth-cimd/discovery-error/token-endpoint OAuth Client ID Metadata Document 6.1 (MUST)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-document/public-client-only 設計判断
  //   出典: saniwa/client-document/at-start 設計判断
  pure def discoveredClientAuthenticated(client: ClientId, credentials: ClientCredentials): bool = if (usesMetadataDocument(client)) credentialsMatch(ClientAuthentication_NoAuthentication, credentials) else false
  
  // トークンエンドポイントのクライアントを認証する。登録済みのクライアントは、認証情報が登録内容に一致するか判定する。文書で登録するクライアントは、公開クライアントとして、認証情報が無いことを確認する。ほかの client_id は、認証に失敗とする
  // 制約 session/client-auth/known-client: 登録済みのクライアントは、文書で登録できる client_id でも、登録内容で認証する
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-document/registered-first 設計判断
  pure def clientAuthenticated(client: ClientId, credentials: ClientCredentials): bool = if (registeredClients.keys().contains(client)) credentialsMatch(registeredClients.get(client).authentication, credentials) else discoveredClientAuthenticated(client, credentials)
  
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
  
  // 宛先と prompt 以外のパラメーターを検証し、受け付けられなければ、エラーを返す。scopes には、理解する scope のうち、クライアントの登録内容に含まれる値を渡す。エラーをリダイレクトで返すかは startFailureOf が決める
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
  //   出典: oauth-cimd/redirect/exact-match OAuth Client ID Metadata Document 4.2 (MUST)
  //   出典: oauth-cimd/redirect/loopback-exception OAuth Client ID Metadata Document 4.2 (語なし)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  pure def checkDestination(registeredClient: ClientRegistration, uri: RedirectUri): Option_NoRedirectReason = if (registeredClient.redirectUris.exists(registered => redirectUriMatches(effectiveApplicationType(registeredClient.applicationType), registered, uri))) Option_NoRedirectReason_None else Option_NoRedirectReason_Some(NoRedirectReason_MismatchedRedirectUri)
  
  // client_id の今の登録内容の出どころを決める。登録済みの client_id は事前の登録とし、ほかは文書とする
  // 制約 session/registration-source/preregistered: 登録済みの client_id の出どころは事前の登録とし、登録済みでない client_id の出どころは文書とする
  //   出典: saniwa/client-document/registration-source 設計判断
  //   出典: saniwa/client-document/registered-first 設計判断
  pure def registrationSourceOf(client: ClientId): RegistrationSource = if (registeredClients.keys().contains(client)) RegistrationSource_Preregistered else RegistrationSource_Document
  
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
  
  // 求められた scope のうち、対象アカウントが、同じ出どころのクライアントに同意していないものがあるか判定する
  // 制約 session/consent/undetermined-needs-consent: 対象アカウントが決まらなければ、同意が必要とする
  //   出典: saniwa/target/undetermined-needs-login 設計判断
  // 制約 session/consent/missing: 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める
  //   出典: oauth-cimd/prior-decision/scope OAuth Client ID Metadata Document 10.12 (MUST)
  //   出典: rfc6749/client-impersonation/repeated-requests RFC 6749 10.2 (SHOULD NOT)
  //   出典: saniwa/consent/required-without-record 設計判断
  //   出典: saniwa/client-document/registration-source 設計判断
  pure def consentMissing(consents: Set[Consent], target: Option_AccountId, client: ClientId, source: RegistrationSource, scopes: Set[Scope]): bool = match target {
    | Option_AccountId_Some(account) => not(scopes.forall(scope => consents.contains({ account: account, client: client, source: source, scope: scope })))
    | Option_AccountId_None => true
  }
  
  // 同意が必要か判定する
  pure def needsConsent(prompts: Set[Prompt], done: Set[Operation], consents: Set[Consent], target: Option_AccountId, client: ClientId, source: RegistrationSource, scopes: Set[Scope]): bool = (consentPrompted(prompts, done) or consentMissing(consents, target, client, source, scopes))
  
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
            if (needsCreate(prompts, done)) Decision_NeedsOperation(Operation_Create) else if (needsSelect(prompts, done, pool, selectableAccounts(req.idTokenHint, loggedIn))) Decision_NeedsOperation(Operation_SelectAccount) else if (needsLogin(prompts, pending, target, ctx.session, req.maxAge, now)) Decision_NeedsOperation(Operation_Login) else if (needsConsent(prompts, done, ctx.consents, target, req.client, req.source, req.scopes)) Decision_NeedsOperation(Operation_Consent) else match target {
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
    | Decision_Ready(account) => Authorization_Granted({ client: req.client, source: req.source, redirectUri: req.redirectUri, codeChallenge: req.codeChallenge, scopes: req.scopes, expiresAt: (now + codeLifetime), state: CodeState_Issued })
    | Decision_NeedsOperation(operation) => if (req.prompts.contains(Prompt_None)) Authorization_Rejected(Failure_Redirected(errorFor(operation))) else Authorization_Waiting(pending)
  }
  
  // 認可リクエストを検証して開始する。宛先の誤りと、文書が無いか検証に失敗した場合は、リダイレクトを伴わない失敗にする。文書で登録するクライアントのリクエストは、ほかの理由の失敗でも、リダイレクトを伴わない失敗にする
  // 制約 session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  // 制約 session/start/registered-scope: 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く
  //   出典: rfc6749/scope/may-ignore RFC 6749 3.3 (MAY)
  //   出典: rfc6749/scope/client-identity RFC 6749 10.3 (SHOULD)
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: saniwa/scope/limited-by-registration 設計判断
  //   出典: saniwa/scope/registration-change 設計判断
  // 制約 session/start/parameter-rejected: 宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーの失敗にする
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
  pure def startRequest(params: StartParams, ctx: Context, now: int, codeId: CodeId, binding: RequestBindingId, settings: OpSettings): Started = match registrationOf(params.client, params.document) {
    | Result_ClientRegistration_NoRedirectReason_Err(reason) => { request: { client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
    | Result_ClientRegistration_NoRedirectReason_Ok(registration) => match checkDestination(registration, params.redirectUri) {
        | Option_NoRedirectReason_Some(reason) => { request: { client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
        | Option_NoRedirectReason_None => {
            val granted = requestedScopes(params.scope).filter(requested => registration.scopes.contains(requested))
            match parameterError(params, granted) {
              | Option_RedirectError_Some(error) => { request: { client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
              | Option_RedirectError_None => match parsePrompt(params.prompt) {
                  | Result_Set_Prompt_PromptError_Err(_) => { request: { client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None }
                  | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None } else if (((params.codeChallenge == Option_CodeChallenge_None) and pkceRequired(settings, registration.authentication))) { request: { client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }, code: Option_Code_None } else {
                      val base = { client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge }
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
  
  // 認可コードの出どころが、発行先のクライアントの今の出どころと一致するか判定する
  // 制約 session/exchange/registration-source: 認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-document/deregistered-client-codes 設計判断
  pure def codeSourceMatches(code: Code): bool = (code.source == registrationSourceOf(code.client))
  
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
  // 制約 session/exchange/issued-client-before-replay: 使用済みかを調べる前に、コードの発行先のクライアントと出どころを確認し、どちらかが異なれば invalid_grant を返してコードもトークンも変えない
  //   出典: saniwa/exchange/issued-client-before-replay 設計判断
  //   出典: saniwa/client-document/deregistered-client-codes 設計判断
  pure def exchangeCode(code: Code, input: ExchangeInput, now: int, tokenId: TokenId, codeId: CodeId): Result_Granted_ExchangeError = if (clientAuthenticated(input.client, input.credentials)) if ((clientMatches(code, input.client) and codeSourceMatches(code))) if (replayDetected(code)) Result_Granted_ExchangeError_Err(ExchangeError_CodeReplayed) else if (((redirectMatches(code, input.redirectUri) and verifierMatches(code, input.verifier)) and notExpired(code, now))) Result_Granted_ExchangeError_Ok({ code: code.with("state", CodeState_Used(tokenId)), token: { scopes: code.scopes, expiresAt: (now + accessTokenLifetime) } }) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidClient)
  
  // コードから発行したトークンを失効させる
  // 制約 session/code/no-token-before-use: 使用済みでないコードから発行したトークンは無い
  //   出典: saniwa/token/of-code 設計判断
  // 制約 session/code/revoke-tokens: 再提示されたコードから発行したトークンを失効させる
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  //   出典: saniwa/exchange/issued-client-before-replay 設計判断
  //   出典: saniwa/client-document/deregistered-client-codes 設計判断
  //   出典: saniwa/token/of-code 設計判断
  pure def revokeTokensOf(tokens: (TokenId -> Token), code: Code): (TokenId -> Token) = match code.state {
    | CodeState_Issued => tokens
    | CodeState_Used(tokenId) => if (tokens.keys().contains(tokenId)) tokens.put(tokenId, tokens.get(tokenId)) else tokens
  }
  
  // トークンリクエストが、Authorization ヘッダーと本文の認証情報の両方か、本文の2つの方法で認証を試みたか判定する。読み取れない値と、対応しない方法の認証情報も、認証の試みに数える
  // 制約 session/token-request/two-methods: Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  //   出典: rfc6749/client-auth/single-method RFC 6749 2.3 (MUST NOT)
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  //   出典: saniwa/client-auth/unsupported-credentials 設計判断
  pure def usesTwoMethods(params: TokenParams): bool = match params.header {
    | HeaderCredentials_NoHeader => (params.bodySecret == BodySecret_CombinedCredentials)
    | HeaderCredentials_UnusableHeader => match params.bodySecret {
        | BodySecret_NoSecret => false
        | BodySecret_UnreadableSecret => true
        | BodySecret_ReadableSecret(_) => true
        | BodySecret_UnsupportedCredentials => true
        | BodySecret_CombinedCredentials => true
      }
    | HeaderCredentials_BasicHeader(_) => match params.bodySecret {
        | BodySecret_NoSecret => false
        | BodySecret_UnreadableSecret => true
        | BodySecret_ReadableSecret(_) => true
        | BodySecret_UnsupportedCredentials => true
        | BodySecret_CombinedCredentials => true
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
  
  // トークンリクエストから、認証するクライアントと認証情報を1組にして取り出す。Authorization ヘッダーか本文の client_secret を読み取れない場合、対応しない方法の認証情報がある場合、2つの方法を併用した場合、client_id が無い場合は、None を渡す
  // 制約 session/token-request/presented-header: Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  //   出典: saniwa/client-auth/public-without-credentials 設計判断
  // 制約 session/token-request/presented-body: Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない
  //   出典: rfc6749/client-password/request-body RFC 6749 2.3.1 (MAY)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  //   出典: saniwa/client-auth/unsupported-credentials 設計判断
  // 制約 session/token-request/presented-basic: Basic の client_id と client_secret は、本文に認証情報が無い場合だけ認証に使う
  //   出典: rfc6749/client-auth/single-method RFC 6749 2.3 (MUST NOT)
  pure def presentedClientOf(params: TokenParams): Option_PresentedClient = match params.header {
    | HeaderCredentials_NoHeader => match params.client {
        | Option_ClientId_Some(named) => match params.bodySecret {
            | BodySecret_NoSecret => Option_PresentedClient_Some({ client: named, credentials: ClientCredentials_NoCredentials })
            | BodySecret_UnreadableSecret => Option_PresentedClient_None
            | BodySecret_ReadableSecret(sent) => Option_PresentedClient_Some({ client: named, credentials: ClientCredentials_PostCredentials(sent) })
            | BodySecret_UnsupportedCredentials => Option_PresentedClient_None
            | BodySecret_CombinedCredentials => Option_PresentedClient_None
          }
        | Option_ClientId_None => Option_PresentedClient_None
      }
    | HeaderCredentials_UnusableHeader => Option_PresentedClient_None
    | HeaderCredentials_BasicHeader(basic) => match params.bodySecret {
        | BodySecret_NoSecret => Option_PresentedClient_Some({ client: basic.client, credentials: ClientCredentials_BasicCredentials(basic.secret) })
        | BodySecret_UnreadableSecret => Option_PresentedClient_None
        | BodySecret_ReadableSecret(_) => Option_PresentedClient_None
        | BodySecret_UnsupportedCredentials => Option_PresentedClient_None
        | BodySecret_CombinedCredentials => Option_PresentedClient_None
      }
  }
  
  // トークンリクエストのパラメーターとクライアントの認証を確かめ、コードの交換の入力にする。外側の層は、値の無いパラメーターを先に除き、client には本文の client_id だけを渡す。外側の層は、header には、Authorization ヘッダーが無ければ NoHeader を、Basic の client_id と client_secret を読み取れれば BasicHeader を渡し、値が無いか、Basic 以外の方式か、復号できないか、client_id か client_secret が形式に合わなければ UnusableHeader を渡す。外側の層は、方式の名前の大文字と小文字を区別しない。外側の層は、bodySecret には、本文の client_secret が無ければ NoSecret を、形式に合えば ReadableSecret を、形式に合わなければ UnreadableSecret を渡す。外側の層は、本文に client_assertion か client_assertion_type があれば、値を検証せずに UnsupportedCredentials を渡し、client_secret もあれば CombinedCredentials を渡す。外側の層は、対応しない方法の認証情報を、認証情報が無いものとして渡さない。外側の層は、Authorization ヘッダーが2つ以上あるか、同じ名前のパラメーターが2つ以上あるか、本文の client_id、grant_type、code、redirect_uri、code_verifier のどれかが形式に合わなければ、malformed を true にする。外側の層は、形式に合わない値を、値が無いものとして渡さない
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
      sessions' = browserIds.filter(candidate => (((candidate == "b1") and (scenario >= 1)) or ((candidate == "b2") and (scenario >= 5)))).mapBy(browser => if ((browser == "b2")) Map(("a2", 0)) else if ((scenario == 2)) Map(("a1", 0), ("a2", 0)) else Map(("a1", 0))),
      consents' = if ((scenario == 1)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 2)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 4)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c2", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c3", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c4", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 5)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c2", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c2", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c4", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c4", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 6)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "client_document", source: RegistrationSource_Document, scope: Scope_Openid }, { account: "a2", client: "client_document", source: RegistrationSource_Document, scope: Scope_Openid }, { account: "a2", client: "attacker_document", source: RegistrationSource_Document, scope: Scope_Openid }, { account: "a1", client: "attacker_document", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else Set(),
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
  
  // 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む。requestCookies には、ブラウザが送ったリクエストの Cookie の識別子と値のダイジェストを渡す。値を読み取れない Cookie には None を渡す。組み込むアプリケーションは、応答の removedCookies の識別子に対応する Cookie を、ブラウザから削除する。document には、usesMetadataDocument が client について真を返すときだけ、client の URL から取得した応答を渡す。真を返さないときと、応答を受け取れなかったときは None を渡す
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
    nondet document = documentChoices.oneOf()
    nondet authorizationCode = codeValues.oneOf()
    nondet requestSecret = requestSecrets.oneOf()
    val codeId = codeIdOf(authorizationCode)
    val requestBinding = requestBindingOf(requestSecret)
    val ctx = { session: if (sessions.keys().contains(browser)) sessions.get(browser) else Map(), consents: consents }
    val submitted = { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed, document: document }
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
  
  // 制約 session/invariant/token-client-read: Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる
  //   出典: rfc6749/token-error/invalid-request RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: rfc6749/client-auth/single-method RFC 6749 2.3 (MUST NOT)
  //   出典: saniwa/token-endpoint/client-id-mismatch 設計判断
  //   出典: saniwa/client-auth/unreadable-credentials 設計判断
  //   出典: saniwa/client-auth/unsupported-credentials 設計判断
  //   出典: saniwa/client-auth/public-without-credentials 設計判断
  //   出典: saniwa/token-endpoint/check-order 設計判断
  val tokenClientRead = codeValues.filter(issuedValue => codes.keys().contains(codeIdOf(issuedValue))).forall(code => clientCandidates.forall(client => Set(HeaderCredentials_NoHeader, HeaderCredentials_UnusableHeader, HeaderCredentials_BasicHeader({ client: client, secret: "secret_1" }), HeaderCredentials_BasicHeader({ client: client, secret: "secret_2" })).forall(header => Set(BodySecret_NoSecret, BodySecret_UnreadableSecret, BodySecret_ReadableSecret("secret_1"), BodySecret_UnsupportedCredentials, BodySecret_CombinedCredentials).forall(bodySecret => Set(Option_ClientId_None, Option_ClientId_Some(client), Option_ClientId_Some(if ((client == "c1")) "c3" else "c1")).forall(bodyClient => match checkTokenRequest({ malformed: false, grantType: "grant_type_code", code: Option_AuthorizationCode_Some(code), redirectUri: Option_RedirectUri_Some(codes.get(codeIdOf(code)).redirectUri), verifier: Option_CodeVerifier_None, client: bodyClient, header: header, bodySecret: bodySecret }) {
    | Result_TokenRequest_TokenError_Ok(request) => (((not(((((header != HeaderCredentials_NoHeader) and (bodySecret != BodySecret_NoSecret)) or (bodySecret == BodySecret_CombinedCredentials)) or (((header != HeaderCredentials_NoHeader) and (header != HeaderCredentials_UnusableHeader)) and (bodyClient == Option_ClientId_Some(if ((client == "c1")) "c3" else "c1"))))) and (match header {
        | HeaderCredentials_NoHeader => match bodyClient {
            | Option_ClientId_Some(named) => match bodySecret {
                | BodySecret_NoSecret => ((registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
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
                  })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(named))) and Set("client_document", "attacker_document").contains(named)) and (ClientCredentials_NoCredentials == ClientCredentials_NoCredentials)))
                | BodySecret_UnreadableSecret => false
                | BodySecret_ReadableSecret(sent) => ((registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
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
                  })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(named))) and Set("client_document", "attacker_document").contains(named)) and (ClientCredentials_PostCredentials(sent) == ClientCredentials_NoCredentials)))
                | BodySecret_UnsupportedCredentials => false
                | BodySecret_CombinedCredentials => false
              }
            | Option_ClientId_None => false
          }
        | HeaderCredentials_UnusableHeader => false
        | HeaderCredentials_BasicHeader(fromHeader) => ((bodySecret == BodySecret_NoSecret) and ((registeredClients.keys().contains(fromHeader.client) and (match registeredClients.get(fromHeader.client).authentication {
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
          })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(fromHeader.client))) and Set("client_document", "attacker_document").contains(fromHeader.client)) and (ClientCredentials_BasicCredentials(fromHeader.secret) == ClientCredentials_NoCredentials))))
      })) and (if (((header != HeaderCredentials_NoHeader) and (header != HeaderCredentials_UnusableHeader))) (request.input.client == client) else (Option_ClientId_Some(request.input.client) == bodyClient))) and ((registeredClients.keys().contains(request.input.client) and (match registeredClients.get(request.input.client).authentication {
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
      })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(request.input.client))) and Set("client_document", "attacker_document").contains(request.input.client)) and (request.input.credentials == ClientCredentials_NoCredentials))))
    | Result_TokenRequest_TokenError_Err(failure) => if (((((header != HeaderCredentials_NoHeader) and (bodySecret != BodySecret_NoSecret)) or (bodySecret == BodySecret_CombinedCredentials)) or (((header != HeaderCredentials_NoHeader) and (header != HeaderCredentials_UnusableHeader)) and (bodyClient == Option_ClientId_Some(if ((client == "c1")) "c3" else "c1"))))) (failure == TokenError_InvalidRequest) else ((failure == TokenError_InvalidClient) and not(match header {
        | HeaderCredentials_NoHeader => match bodyClient {
            | Option_ClientId_Some(named) => match bodySecret {
                | BodySecret_NoSecret => ((registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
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
                  })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(named))) and Set("client_document", "attacker_document").contains(named)) and (ClientCredentials_NoCredentials == ClientCredentials_NoCredentials)))
                | BodySecret_UnreadableSecret => false
                | BodySecret_ReadableSecret(sent) => ((registeredClients.keys().contains(named) and (match registeredClients.get(named).authentication {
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
                  })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(named))) and Set("client_document", "attacker_document").contains(named)) and (ClientCredentials_PostCredentials(sent) == ClientCredentials_NoCredentials)))
                | BodySecret_UnsupportedCredentials => false
                | BodySecret_CombinedCredentials => false
              }
            | Option_ClientId_None => false
          }
        | HeaderCredentials_UnusableHeader => false
        | HeaderCredentials_BasicHeader(fromHeader) => ((bodySecret == BodySecret_NoSecret) and ((registeredClients.keys().contains(fromHeader.client) and (match registeredClients.get(fromHeader.client).authentication {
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
          })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(fromHeader.client))) and Set("client_document", "attacker_document").contains(fromHeader.client)) and (ClientCredentials_BasicCredentials(fromHeader.secret) == ClientCredentials_NoCredentials))))
      }))
  })))))
  
  val allInvariants = and {
    tokenEndpointResponses,
    tokenRequestChecked,
    tokenClientRead,
  }
}
