module session {
  // 検査範囲 plantedRequest: 攻撃者が、自分が始めたリクエストの Cookie と画面を被害者のブラウザに植え付け、攻撃者と被害者が同じリクエストを操作する。ログイン状態の Cookie の植え付けも組み合わせる
  // 対象: 不変条件 attackerNeverReceivesVictimCode、consentRequired。到達確認 reachAttackerReceivesOwnCode
  // 影響錐の縮約で除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerCompletedCookies
  type AccountId = str
  type BrowserId = str
  type ClientId = str
  type RequestId = str
  type CodeId = str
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
  type Refusal = | Refusal_WrongBrowser | Refusal_NotPending | Refusal_NotNextOperation | Refusal_NotLoggedIn | Refusal_UnknownAccount | Refusal_AlreadyRegistered | Refusal_AccountMismatch
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type RequestState = | RequestState_Pending(PendingState) | RequestState_Issued(CodeId) | RequestState_Failed(Failure)
  type RegistrationSource = | RegistrationSource_Preregistered | RegistrationSource_Document
  type Consent = { account: AccountId, client: ClientId, source: RegistrationSource, scope: Scope }
  type AuthRequest = { binding: RequestBindingId, client: ClientId, source: RegistrationSource, redirectUri: RedirectUri, scopes: Set[Scope], prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, expiresAt: int, state: RequestState }
  type StartParams = { browser: BrowserId, client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, challengeMethod: ChallengeMethodParam, responseType: ResponseTypeParam, scope: ScopeParam, requestObject: RequestObjectUse, malformed: bool, document: Option_DocumentResponse }
  type Code = { account: AccountId }
  type Context = { accounts: Set[AccountId], session: (AccountId -> int), consents: Set[Consent] }
  type Advance = { context: Context, request: AuthRequest }
  type Started = { request: AuthRequest, code: Option_Code }
  type Decision = | Decision_NeedsOperation(Operation) | Decision_Ready(AccountId)
  type Authorization = | Authorization_Waiting(PendingState) | Authorization_Granted(Code) | Authorization_Rejected(Failure)
  type Issuance = { request: RequestId, account: AccountId }
  type RenewedCookie = { previous: BrowserId, renewed: BrowserId }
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
  type ClientAuthentication = | ClientAuthentication_NoAuthentication | ClientAuthentication_SecretBasic(SecretDigest) | ClientAuthentication_SecretPost(SecretDigest)
  type ClientRegistration = { applicationType: Option_ApplicationType, redirectUris: Set[RedirectUri], authentication: ClientAuthentication, scopes: Set[Scope] }
  type ServerUri = str
  type ScopeParam = str
  type ResponseTypeParam = str
  type ChallengeMethodParam = str
  type RequestObjectUse = | RequestObjectUse_Absent | RequestObjectUse_Request | RequestObjectUse_RequestUri
  type ErrorCode = str
  type AuthorizationResult = | AuthorizationResult_CodeIssued(AuthorizationCode) | AuthorizationResult_ErrorReturned(ErrorCode)
  type AuthorizationRedirect = { result: AuthorizationResult }
  type ErrorPage = { reason: PageReason }
  type AuthorizationCode = str
  type BrowserSecret = str
  type RequestSecret = str
  type SecretDigest = str
  type PageReason = | PageReason_UnknownClient | PageReason_MismatchedRedirectUri | PageReason_ClientDocumentUnavailable | PageReason_ClientDocumentRejected | PageReason_UntrustedDestination | PageReason_AlreadyCompleted | PageReason_UnknownRequest
  type ConsentScreen = { account: Option_AccountId, scopes: Set[Scope] }
  type LoginTarget = | LoginTarget_AnyAccount | LoginTarget_Suggested(AccountId) | LoginTarget_Required(AccountId)
  type Screen = | Screen_Create | Screen_SelectAccount(Set[AccountId]) | Screen_Login(LoginTarget) | Screen_Consent(ConsentScreen)
  type InteractionPage = { status: int, client: ClientId, discovered: Option_ClientPresentation, screen: Screen, refusal: Option_Refusal }
  type CompletionPage = { present: bool }
  type AuthorizationResponse = | AuthorizationResponse_Interact(InteractionPage) | AuthorizationResponse_Complete(CompletionPage) | AuthorizationResponse_Redirect(AuthorizationRedirect) | AuthorizationResponse_ShowError(ErrorPage)
  type RequestCookie = { secret: RequestSecret }
  type RequestCookieRetention = { candidates: Set[RequestId], droppedUntil: Option_Int }
  type StartResponse = { page: AuthorizationResponse, requestCookie: Option_RequestCookie, removedCookies: Set[RequestId] }
  type SignInResponse = { page: AuthorizationResponse, loginCookie: Option_BrowserSecret }
  type AuthorizationResponseInput = { request: Option_AuthRequest, presented: Option_RequestBindingId, context: Context, now: int, issued: Option_AuthorizationCode, refusal: Option_Refusal }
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
  type ClientPresentation = { host: UriHost, port: Option_UriPort, redirectHost: UriHost, redirectPort: Option_UriPort, redirectScheme: UriScheme, mayReachLocalApp: bool }
  type TabId = str
  type AuthorizationQuery = { client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, challengeMethod: ChallengeMethodParam, responseType: ResponseTypeParam, scope: ScopeParam, requestObject: RequestObjectUse, malformed: bool }
  type TabScreen = { request: RequestId, page: InteractionPage }
  type Display = | Display_Prompted(InteractionPage) | Display_CompletionAsked | Display_CodeDelivered | Display_ErrorDelivered | Display_ErrorShown(PageReason)
  type BrowserResponse = { setCookie: Option_BrowserId, requestCookie: Option_RequestBindingId, removedCookies: Set[RequestId], request: RequestId, display: Display }
  type TabState = | TabState_Unopened | TabState_Awaiting(BrowserResponse) | TabState_Showing(TabScreen) | TabState_Completing(RequestId) | TabState_Completed | TabState_Stuck(PageReason)
  type StartSubmission = { cookie: Option_BrowserId, requestCookies: (RequestId -> Option_RequestBindingId), query: AuthorizationQuery }
  type LoginSubmission = { cookie: BrowserId, requestCookie: Option_RequestBindingId, request: RequestId, account: AccountId }
  type SelectionSubmission = { cookie: BrowserId, requestCookie: Option_RequestBindingId, request: RequestId, account: AccountId }
  type ConsentSubmission = { cookie: BrowserId, requestCookie: Option_RequestBindingId, request: RequestId, account: AccountId }
  type CompletionSubmission = { cookie: BrowserId, requestCookie: Option_RequestBindingId, request: RequestId }
  type CancellationSubmission = { cookie: BrowserId, requestCookie: Option_RequestBindingId, request: RequestId }
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_ApplicationType = | Option_ApplicationType_Some(ApplicationType) | Option_ApplicationType_None
  type Option_AuthRequest = | Option_AuthRequest_Some(AuthRequest) | Option_AuthRequest_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_AuthorizationCode = | Option_AuthorizationCode_Some(AuthorizationCode) | Option_AuthorizationCode_None
  type Option_BrowserId = | Option_BrowserId_Some(BrowserId) | Option_BrowserId_None
  type Option_BrowserSecret = | Option_BrowserSecret_Some(BrowserSecret) | Option_BrowserSecret_None
  type Option_ClientDocument = | Option_ClientDocument_Some(ClientDocument) | Option_ClientDocument_None
  type Option_ClientId = | Option_ClientId_Some(ClientId) | Option_ClientId_None
  type Option_ClientPresentation = | Option_ClientPresentation_Some(ClientPresentation) | Option_ClientPresentation_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_CodeChallenge = | Option_CodeChallenge_Some(CodeChallenge) | Option_CodeChallenge_None
  type Option_CodeVerifier = | Option_CodeVerifier_Some(CodeVerifier) | Option_CodeVerifier_None
  type Option_DocumentAuthMethod = | Option_DocumentAuthMethod_Some(DocumentAuthMethod) | Option_DocumentAuthMethod_None
  type Option_DocumentFailure = | Option_DocumentFailure_Some(DocumentFailure) | Option_DocumentFailure_None
  type Option_DocumentResponse = | Option_DocumentResponse_Some(DocumentResponse) | Option_DocumentResponse_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_Int = | Option_Int_Some(int) | Option_Int_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Option_RedirectError = | Option_RedirectError_Some(RedirectError) | Option_RedirectError_None
  type Option_Refusal = | Option_Refusal_Some(Refusal) | Option_Refusal_None
  type Option_RequestBindingId = | Option_RequestBindingId_Some(RequestBindingId) | Option_RequestBindingId_None
  type Option_RequestCookie = | Option_RequestCookie_Some(RequestCookie) | Option_RequestCookie_None
  type Option_Set_DocumentAuthMethod = | Option_Set_DocumentAuthMethod_Some(Set[DocumentAuthMethod]) | Option_Set_DocumentAuthMethod_None
  type Option_Set_DocumentGrantType = | Option_Set_DocumentGrantType_Some(Set[DocumentGrantType]) | Option_Set_DocumentGrantType_None
  type Option_Set_DocumentResponseType = | Option_Set_DocumentResponseType_Some(Set[DocumentResponseType]) | Option_Set_DocumentResponseType_None
  type Option_UriFragment = | Option_UriFragment_Some(UriFragment) | Option_UriFragment_None
  type Option_UriPort = | Option_UriPort_Some(UriPort) | Option_UriPort_None
  type Option_UriQuery = | Option_UriQuery_Some(UriQuery) | Option_UriQuery_None
  type Option_UriUserinfo = | Option_UriUserinfo_Some(UriUserinfo) | Option_UriUserinfo_None
  type Result_Advance_Refusal = | Result_Advance_Refusal_Ok(Advance) | Result_Advance_Refusal_Err(Refusal)
  type Result_AuthRequest_Refusal = | Result_AuthRequest_Refusal_Ok(AuthRequest) | Result_AuthRequest_Refusal_Err(Refusal)
  type Result_ClientDocument_DocumentFailure = | Result_ClientDocument_DocumentFailure_Ok(ClientDocument) | Result_ClientDocument_DocumentFailure_Err(DocumentFailure)
  type Result_ClientRegistration_DocumentFailure = | Result_ClientRegistration_DocumentFailure_Ok(ClientRegistration) | Result_ClientRegistration_DocumentFailure_Err(DocumentFailure)
  type Result_ClientRegistration_NoRedirectReason = | Result_ClientRegistration_NoRedirectReason_Ok(ClientRegistration) | Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason)
  type Result_PendingState_Refusal = | Result_PendingState_Refusal_Ok(PendingState) | Result_PendingState_Refusal_Err(Refusal)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  type Result_Started_Refusal = | Result_Started_Refusal_Ok(Started) | Result_Started_Refusal_Err(Refusal)
  type Result_UriParts_UriError = | Result_UriParts_UriError_Ok(UriParts) | Result_UriParts_UriError_Err(UriError)
  pure val requestLifetime: Duration = 4
  pure val requestCookieLimit: int = 2
  pure val issuer: ServerUri = "server_issuer"
  pure val registeredClients: (ClientId -> ClientRegistration) = Map(("c1", { applicationType: Option_ApplicationType_None, redirectUris: Set("uri_callback"), authentication: ClientAuthentication_SecretBasic("digest_1"), scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c2", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_callback_slash"), authentication: ClientAuthentication_SecretPost("digest_2"), scopes: Set(Scope_Openid, Scope_Profile) }), ("c3", { applicationType: Option_ApplicationType_Some(ApplicationType_Native), redirectUris: Set("uri_custom", "uri_loopback", "uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c4", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }))
  pure val loopbackHosts: Set[UriHost] = Set("host_v4", "host_v6", "host_localhost")
  pure val initialPending: PendingState = { selected: Option_AccountId_None, done: Set(), authenticated: Option_Authentication_None }
  pure val supportedResponseTypes: Set[ResponseTypeParam] = Set("response_type_code")
  pure val supportedChallengeMethods: Set[ChallengeMethodParam] = Set("method_s256")
  pure val supportedScopes: Set[Scope] = Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone)
  pure val successStatus: int = 200
  pure val clientIdMetadataDocuments: ClientIdMetadataDocuments = ClientIdMetadataDocuments_Enabled
  pure val sharedSecretMethods: Set[DocumentAuthMethod] = Set("client_secret_basic", "client_secret_post", "client_secret_jwt")
  pure val documentGrantTypes: Set[DocumentGrantType] = Set("authorization_code")
  pure val documentResponseTypes: Set[DocumentResponseType] = Set("code")
  pure val documentClientScopes: Set[Scope] = Set(Scope_Openid)
  pure val browserIds: Set[BrowserId] = Set("b1", "b2", "b3", "b4", "b5", "b6")
  pure val clientCandidates: Set[ClientId] = Set("c1")
  pure val requestIds: Set[RequestId] = Set("q1")
  pure val codeValues: Set[AuthorizationCode] = Set("code_1")
  pure val maxTime: int = 0
  pure val maxAgeChoices: Set[Option_Duration] = Set(Option_Duration_None)
  pure val hintChoices: Set[Option_AccountId] = Set(Option_AccountId_None)
  pure val uriChoices: Set[RedirectUri] = Set("uri_callback")
  pure val promptChoices: Set[PromptParam] = Set("prompt_empty", "prompt_login", "prompt_consent", "prompt_select_account")
  pure val verifierChoices: Set[Option_CodeVerifier] = Set(Option_CodeVerifier_Some("verifier_rfc"))
  pure val pkceChoices: Set[PkceRequirement] = Set(PkceRequirement_AllClients)
  pure val scenarioChoices: Set[int] = Set(3)
  pure val responseTypeChoices: Set[ResponseTypeParam] = Set("response_type_code")
  pure val scopeChoices: Set[ScopeParam] = Set("scope_openid")
  pure val challengeMethodChoices: Set[ChallengeMethodParam] = Set("method_s256")
  pure val requestObjectChoices: Set[RequestObjectUse] = Set(RequestObjectUse_Absent)
  pure val malformedChoices: Set[bool] = Set(false)
  pure val attackerVerifiers: Set[Option_CodeVerifier] = Set(Option_CodeVerifier_None, Option_CodeVerifier_Some("verifier_a"))
  pure val tabIds: Set[TabId] = Set("t1")
  pure val userRequestIds: Set[RequestId] = Set("q1")
  pure val initialCookies: Set[Option_BrowserId] = Set(Option_BrowserId_None, Option_BrowserId_Some("b1"))
  pure val requestSecretsOfTabs: (RequestId -> RequestSecret) = Map(("q1", "request_1"))
  pure val startBrowsersOfTabs: (RequestId -> BrowserId) = Map(("q1", "b2"))
  pure val loginSecretsOfRenewals: (int -> BrowserSecret) = Map((0, "browser_3"), (1, "browser_4"), (2, "browser_5"), (3, "browser_6"))
  pure val userAccounts: Set[AccountId] = Set("a1")
  pure val attackerAccounts: Set[AccountId] = Set("a2")
  pure val attackerRequestIds: Set[RequestId] = Set("q1")
  
  // S256 の code_challenge を code_verifier から計算する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def s256Challenge(verifier: CodeVerifier): CodeChallenge = if ((verifier == "verifier_rfc")) "challenge_rfc" else if ((verifier == "verifier_a")) "challenge_a" else "challenge_b"
  
  // 認可リクエストの期限を、開始時刻に設定の有効期間を足して求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def requestExpiryAt(startedAt: int): int = if (((startedAt + requestLifetime) > maxTime)) (maxTime + 1) else (startedAt + requestLifetime)
  
  // 認可コードから、保存に使う識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def codeIdOf(code: AuthorizationCode): CodeId = if ((code == "code_1")) "k1" else "k2"
  
  // Cookie の値から、ブラウザの識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def browserIdOf(secret: BrowserSecret): BrowserId = if ((secret == "browser_1")) "b1" else if ((secret == "browser_2")) "b2" else if ((secret == "browser_3")) "b3" else if ((secret == "browser_4")) "b4" else if ((secret == "browser_5")) "b5" else "b6"
  
  // 認可リクエストごとの Cookie の値から、照合に使う識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def requestBindingOf(secret: RequestSecret): RequestBindingId = if ((secret == "request_1")) "h1" else if ((secret == "request_2")) "h2" else "h3"
  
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
  
  // ホストをピリオドで区切った最後の要素が localhost か判定する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/redirect-uri/localhost-name: ホストの最後の要素が localhost である
  //   出典: rfc8252/loopback/localhost-discouraged RFC 8252 8.3 (NOT RECOMMENDED)
  //   出典: saniwa/redirect-uri/localhost-names-warned 設計判断
  pure def isLocalhostName(host: UriHost): bool = (host == "host_localhost")
  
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
  
  // client_id と redirect_uri の部品から、文書で登録したクライアントの画面に表示する値を作る
  // 制約 session/client-document/non-https-destination: redirect_uri のスキームが https でなければ、利用者の端末のアプリに届く可能性があると示す
  //   出典: saniwa/client-document/presentation 設計判断
  // 制約 session/client-document/loopback-destination: redirect_uri のホストが 127.0.0.1、[::1]、localhost か、末尾の要素が localhost の名前なら、スキームによらず、利用者の端末のアプリに届く可能性があると示す
  //   出典: saniwa/client-document/presentation 設計判断
  //   出典: saniwa/client-document/redirect-address-notation 設計判断
  pure def presentationOf(clientParts: UriParts, redirectParts: UriParts): ClientPresentation = { host: clientParts.host, port: clientParts.port, redirectHost: redirectParts.host, redirectPort: redirectParts.port, redirectScheme: redirectParts.scheme, mayReachLocalApp: ((redirectParts.scheme != "scheme_https") or (loopbackHosts.contains(redirectParts.host) or isLocalhostName(redirectParts.host))) }
  
  // 文書で登録するクライアントについて、画面に表示する値を返す。host と port は client_id のホスト名とポートである。redirectHost、redirectPort、redirectScheme は redirect_uri のホスト名、ポート、スキームである。port と redirectPort は、URL に書かれたポートを持ち、URL にポートが書かれていなければ None になる。mayReachLocalApp は、redirect_uri が利用者の端末のアプリに届く可能性があるときに真になる。https 以外のスキームと、ループバックのホストが該当する。名前を解決した結果は調べない。登録済みのクライアントには None を返す。redirect_uri には、受け付けた認可リクエストの値を渡す。組み込むアプリケーションは host を表示する。port が Some なら、組み込むアプリケーションはポートも表示する。redirectPort が Some なら、組み込むアプリケーションは redirect_uri のポートも表示する。mayReachLocalApp が真なら、組み込むアプリケーションは、利用者の端末のアプリに認可コードを送る可能性があることを警告する。組み込むアプリケーションは、発行の完了の要求で確認の画面を表示する場合も、同じように表示する
  // 制約 session/client-document/presented: 文書で登録するクライアントには、client_id のホスト名とポートと、redirect_uri のホスト名、ポート、スキームを、画面に渡す
  //   出典: oauth-cimd/display/hostname OAuth Client ID Metadata Document 10.6 (SHOULD)
  //   出典: saniwa/client-document/presentation 設計判断
  // 制約 session/client-document/presented-parts: 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
  //   出典: saniwa/client-document/presentation 設計判断
  pure def clientPresentation(client: ClientId, redirectUri: RedirectUri): Option_ClientPresentation = if (usesMetadataDocument(client)) match parseClientIdentifier(client) {
    | Result_UriParts_UriError_Ok(clientParts) => match parseRedirectUri(redirectUri) {
        | Result_UriParts_UriError_Ok(redirectParts) => Option_ClientPresentation_Some(presentationOf(clientParts, redirectParts))
        | Result_UriParts_UriError_Err(_) => Option_ClientPresentation_None
      }
    | Result_UriParts_UriError_Err(_) => Option_ClientPresentation_None
  } else Option_ClientPresentation_None
  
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
  
  // 認可リクエストのクライアントが、開始時の出どころのまま、今も有効か判定する
  // 制約 session/request/validity-by-source: リクエストが今も有効かは、開始時の出どころごとに判定する
  //   出典: saniwa/client-document/registration-source 設計判断
  // 制約 session/request/still-registered: 事前の登録で始めたリクエストは、client_id が今も登録済みの間だけ有効である
  //   出典: saniwa/client-document/registration-source 設計判断
  // 制約 session/request/registered-destination-kept: 事前の登録で始めたリクエストは、redirect_uri が今の登録内容と一致する間だけ有効である
  //   出典: saniwa/client-document/registration-source 設計判断
  // 制約 session/request/still-document: 文書で始めたリクエストは、client_id に文書を使う間だけ有効である
  //   出典: saniwa/client-document/registration-source 設計判断
  //   出典: saniwa/client-document/setting 設計判断
  pure def registrationStillValid(req: AuthRequest): bool = match req.source {
    | RegistrationSource_Preregistered => if (registeredClients.keys().contains(req.client)) match checkDestination(registeredClients.get(req.client), req.redirectUri) {
        | Option_NoRedirectReason_Some(_) => false
        | Option_NoRedirectReason_None => true
      } else false
    | RegistrationSource_Document => usesMetadataDocument(req.client)
  }
  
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
  
  // id_token_hint のアカウントと異なるか判定する
  // 制約 session/hint/absent-no-mismatch: id_token_hint が無ければ、不一致としない
  //   出典: saniwa/parameter/absent-not-applied 設計判断
  // 制約 session/hint/subject-mismatch: id_token_hint の利用者と異なるアカウントには肯定応答を返さない
  //   出典: oidc-core/id-token-hint/error-if-other-user OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/auth-request/sub-other-user OpenID Connect Core 1.0 3.1.2.2 (MUST NOT)
  //   出典: oidc-core/auth-request/sub-positive-only OpenID Connect Core 1.0 3.1.2.2 (MUST)
  //   出典: oidc-core/prompt-login/error-if-cannot OpenID Connect Core 1.0 3.1.2.1 (MUST)
  pure def hintMismatch(hint: Option_AccountId, account: AccountId): bool = match hint {
    | Option_AccountId_Some(hinted) => (hinted != account)
    | Option_AccountId_None => false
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
    | Decision_Ready(account) => Authorization_Granted({ account: account })
    | Decision_NeedsOperation(operation) => if (req.prompts.contains(Prompt_None)) Authorization_Rejected(Failure_Redirected(errorFor(operation))) else Authorization_Waiting(pending)
  }
  
  // 認可の開始の失敗を、利用者の操作なしにリダイレクトで返してよいか判定し、返してはならなければ、リダイレクトを伴わない失敗に変える。登録済みのクライアントの redirect_uri だけを、信頼する宛先とする
  // 制約 session/start/failure-kept: リダイレクトを伴わない失敗は、理由を変えない
  //   出典: saniwa/client-document/untrusted-destination 設計判断
  // 制約 session/start/trusted-destination: 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである
  //   出典: rfc9700/open-redirector/trusted-only RFC 9700 4.11.2 (SHOULD)
  //   出典: rfc9700/open-redirector/precautions RFC 9700 4.11.2 (MUST)
  //   出典: rfc9700/open-redirector/authenticate-first RFC 9700 4.11.2 (MUST)
  //   出典: rfc9700/open-redirector/inform-user RFC 9700 4.11.2 (MAY)
  //   出典: saniwa/client-document/untrusted-destination 設計判断
  //   出典: saniwa/response/trusted-registered-destination 設計判断
  pure def startFailureOf(client: ClientId, failure: Failure): Failure = match failure {
    | Failure_Redirected(error) => if (registeredClients.keys().contains(client)) Failure_Redirected(error) else Failure_NotRedirected(NoRedirectReason_UntrustedDestination)
    | Failure_NotRedirected(reason) => Failure_NotRedirected(reason)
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
    | Result_ClientRegistration_NoRedirectReason_Err(reason) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_NotRedirected(reason))) }, code: Option_Code_None }
    | Result_ClientRegistration_NoRedirectReason_Ok(registration) => match checkDestination(registration, params.redirectUri) {
        | Option_NoRedirectReason_Some(reason) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_NotRedirected(reason))) }, code: Option_Code_None }
        | Option_NoRedirectReason_None => {
            val granted = requestedScopes(params.scope).filter(requested => registration.scopes.contains(requested))
            match parameterError(params, granted) {
              | Option_RedirectError_Some(error) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(error))) }, code: Option_Code_None }
              | Option_RedirectError_None => match parsePrompt(params.prompt) {
                  | Result_Set_Prompt_PromptError_Err(_) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(RedirectError_InvalidRequest))) }, code: Option_Code_None }
                  | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(RedirectError_InvalidRequest))) }, code: Option_Code_None } else if (((params.codeChallenge == Option_CodeChallenge_None) and pkceRequired(settings, registration.authentication))) { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(RedirectError_InvalidRequest))) }, code: Option_Code_None } else {
                      val base = { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Pending(initialPending) }
                      match authorize(base, initialPending, ctx, now) {
                        | Authorization_Waiting(pending) => { request: base.with("state", RequestState_Pending(pending)), code: Option_Code_None }
                        | Authorization_Granted(code) => { request: base.with("state", RequestState_Issued(codeId)), code: Option_Code_Some(code) }
                        | Authorization_Rejected(failure) => { request: base.with("state", RequestState_Failed(startFailureOf(params.client, failure))), code: Option_Code_None }
                      }
                    }
                }
            }
          }
      }
  }
  
  // 提示した値が、リクエストの開始時に発行した Cookie のダイジェストと一致するか判定する
  // 制約 session/request/same-browser: 操作は、リクエストの開始時に発行した Cookie の値を示すブラウザからだけ受け付ける
  //   出典: saniwa/request/same-browser 設計判断
  //   出典: saniwa/request/cookie 設計判断
  pure def originMatches(presented: Option_RequestBindingId, req: AuthRequest): bool = (presented == Option_RequestBindingId_Some(req.binding))
  
  // 認可リクエストが期限内か判定する
  // 制約 session/request/not-expired: 認可リクエストは、現在時刻が期限より前の間だけ続けられる
  //   出典: saniwa/request/lifetime 設計判断
  //   出典: saniwa/response/expired-request 設計判断
  pure def requestFresh(req: AuthRequest, now: int): bool = (now < req.expiresAt)
  
  // 操作を受け付けられるか判定する。リクエストの Cookie の値が一致し、期限内の操作待ちで、クライアントが開始時の出どころのまま有効で、次に必要な操作と一致するときだけ受け付ける
  // 制約 session/operation/pending-only: 操作は、操作待ちのリクエストだけが受け付ける
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/operation/none-when-ready: 必要な操作が残っていなければ、操作を受け付けない
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/operation/next-only: 次に必要な操作と一致する操作だけを受け付ける
  //   出典: saniwa/operation/order 設計判断
  pure def acceptOperation(req: AuthRequest, presented: Option_RequestBindingId, ctx: Context, now: int, operation: Operation): Result_PendingState_Refusal = if (not(originMatches(presented, req))) Result_PendingState_Refusal_Err(Refusal_WrongBrowser) else if (not(requestFresh(req, now))) Result_PendingState_Refusal_Err(Refusal_NotPending) else if (not(registrationStillValid(req))) Result_PendingState_Refusal_Err(Refusal_NotPending) else match req.state {
    | RequestState_Pending(pending) => match nextOperation(req, pending, ctx, now) {
        | Decision_NeedsOperation(following) => if ((following == operation)) Result_PendingState_Refusal_Ok(pending) else Result_PendingState_Refusal_Err(Refusal_NotNextOperation)
        | Decision_Ready(_) => Result_PendingState_Refusal_Err(Refusal_NotNextOperation)
      }
    | RequestState_Issued(_) => Result_PendingState_Refusal_Err(Refusal_NotPending)
    | RequestState_Failed(_) => Result_PendingState_Refusal_Err(Refusal_NotPending)
  }
  
  // 操作の結果を反映する。id_token_hint と異なるアカウントなら login_required で失敗にする
  pure def settle(req: AuthRequest, ctx: Context, account: AccountId, done: Set[Operation], authenticated: Option_Authentication): Advance = { context: ctx, request: req.with("state", if (hintMismatch(req.idTokenHint, account)) RequestState_Failed(Failure_Redirected(RedirectError_LoginRequired)) else RequestState_Pending({ selected: Option_AccountId_Some(account), done: done, authenticated: authenticated })) }
  
  // 認証の記録のうち、指定したアカウントのものだけを残す
  // 制約 session/max-age/record-of-account: リクエスト内の認証の記録は、対象アカウントのものだけを残す
  //   出典: saniwa/max-age/reauth-within-request 設計判断
  pure def authenticationFor(authenticated: Option_Authentication, account: AccountId): Option_Authentication = match authenticated {
    | Option_Authentication_Some(record) => if ((record.account == account)) Option_Authentication_Some(record) else Option_Authentication_None
    | Option_Authentication_None => Option_Authentication_None
  }
  
  // ログイン済みのアカウントを選択する。別のアカウントを選び直したら、以前の認証の記録を残さない
  // 制約 session/select-account/logged-in: 選択できるのは、操作したブラウザにログイン済みのアカウントだけである
  //   出典: oidc-core/prompt-select-account/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  pure def selectAccount(req: AuthRequest, presented: Option_RequestBindingId, account: AccountId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, presented, ctx, now, Operation_SelectAccount) {
    | Result_PendingState_Refusal_Err(refusal) => Result_Advance_Refusal_Err(refusal)
    | Result_PendingState_Refusal_Ok(pending) => if (ctx.session.keys().contains(account)) Result_Advance_Refusal_Ok(settle(req, ctx, account, pending.done.union(Set(Operation_SelectAccount)), authenticationFor(pending.authenticated, account))) else Result_Advance_Refusal_Err(Refusal_NotLoggedIn)
  }
  
  // リクエスト内で再認証する。選択済みのアカウントがあればそのアカウントだけが認証できる。認証したアカウントと時刻を記録する
  // 制約 session/login/known-account: 登録済みのアカウントだけが認証できる
  //   出典: saniwa/login/known-account-only 設計判断
  // 制約 session/login/no-selection-any-account: 選択済みのアカウントが無ければ、登録済みのどのアカウントも認証できる
  //   出典: saniwa/login/selected-account-only 設計判断
  // 制約 session/login/selected-account: 選択済みのアカウントがあれば、そのアカウントだけが認証できる
  //   出典: saniwa/login/selected-account-only 設計判断
  // 制約 session/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
  //   出典: saniwa/login/selects-account 設計判断
  pure def loginAccount(req: AuthRequest, presented: Option_RequestBindingId, account: AccountId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, presented, ctx, now, Operation_Login) {
    | Result_PendingState_Refusal_Err(refusal) => Result_Advance_Refusal_Err(refusal)
    | Result_PendingState_Refusal_Ok(pending) => if (not(ctx.accounts.contains(account))) Result_Advance_Refusal_Err(Refusal_UnknownAccount) else match pending.selected {
        | Option_AccountId_Some(chosen) => if ((chosen != account)) Result_Advance_Refusal_Err(Refusal_AccountMismatch) else Result_Advance_Refusal_Ok(settle(req, ctx.with("session", ctx.session.put(account, now)), account, pending.done.union(Set(Operation_Login)).union(match pending.selected {
            | Option_AccountId_Some(_) => Set()
            | Option_AccountId_None => Set(Operation_SelectAccount)
          }), Option_Authentication_Some({ account: account, at: now })))
        | Option_AccountId_None => Result_Advance_Refusal_Ok(settle(req, ctx.with("session", ctx.session.put(account, now)), account, pending.done.union(Set(Operation_Login)).union(match pending.selected {
            | Option_AccountId_Some(_) => Set()
            | Option_AccountId_None => Set(Operation_SelectAccount)
          }), Option_Authentication_Some({ account: account, at: now })))
      }
  }
  
  // 対象アカウントが、クライアントが求めた scope のすべてに、このリクエスト内で同意する。account には、同意画面に表示したアカウントを渡す
  // 制約 session/consent/target-required: 対象アカウントが決まらないうちは、同意を受け付けない
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/consent/displayed-account: 同意画面に表示したアカウントが、現在の対象アカウントと異なれば、同意を受け付けない
  //   出典: saniwa/consent/displayed-account 設計判断
  pure def giveConsent(req: AuthRequest, presented: Option_RequestBindingId, account: AccountId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, presented, ctx, now, Operation_Consent) {
    | Result_PendingState_Refusal_Err(refusal) => Result_Advance_Refusal_Err(refusal)
    | Result_PendingState_Refusal_Ok(pending) => match soleCandidate(candidates(req.idTokenHint, pending.selected, ctx.session.keys())) {
        | Option_AccountId_Some(target) => if ((target != account)) Result_Advance_Refusal_Err(Refusal_AccountMismatch) else Result_Advance_Refusal_Ok(settle(req, ctx.with("consents", ctx.consents.union(req.scopes.map(scope => { account: target, client: req.client, source: req.source, scope: scope }))), target, pending.done.union(Set(Operation_Consent)), pending.authenticated))
        | Option_AccountId_None => Result_Advance_Refusal_Err(Refusal_NotNextOperation)
      }
  }
  
  // 利用者が期限内のリクエストの操作を取り消す。access_denied で失敗にする
  // 制約 session/cancel/pending-only: 取り消せるのは、操作待ちのリクエストだけである
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/cancel/access-denied: 利用者が取り消したら、access_denied で失敗にする
  //   出典: oidc-core/prompt-login/error-if-cannot OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/prompt-consent/error-if-cannot OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/prompt-select-account/error-if-cannot OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: rfc6749/error-response/access-denied RFC 6749 4.1.2.1 (語なし)
  //   出典: saniwa/cancel/access-denied 設計判断
  pure def cancelRequest(req: AuthRequest, presented: Option_RequestBindingId, now: int): Result_AuthRequest_Refusal = if (not(originMatches(presented, req))) Result_AuthRequest_Refusal_Err(Refusal_WrongBrowser) else if (not(requestFresh(req, now))) Result_AuthRequest_Refusal_Err(Refusal_NotPending) else if (not(registrationStillValid(req))) Result_AuthRequest_Refusal_Err(Refusal_NotPending) else match req.state {
    | RequestState_Pending(_) => Result_AuthRequest_Refusal_Ok(req.with("state", RequestState_Failed(Failure_Redirected(RedirectError_AccessDenied))))
    | RequestState_Issued(_) => Result_AuthRequest_Refusal_Err(Refusal_NotPending)
    | RequestState_Failed(_) => Result_AuthRequest_Refusal_Err(Refusal_NotPending)
  }
  
  // 必要な操作が済んだ期限内のリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない
  // 制約 session/complete/pending-only: 発行を完了できるのは、操作待ちのリクエストだけである
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/complete/grant-only-when-ready: 必要な操作が残っていなければコードを発行し、残っていれば発行しない
  //   出典: saniwa/authorize/grant-when-ready 設計判断
  pure def completeRequest(req: AuthRequest, presented: Option_RequestBindingId, ctx: Context, now: int, codeId: CodeId): Result_Started_Refusal = if (not(originMatches(presented, req))) Result_Started_Refusal_Err(Refusal_WrongBrowser) else if (not(requestFresh(req, now))) Result_Started_Refusal_Err(Refusal_NotPending) else if (not(registrationStillValid(req))) Result_Started_Refusal_Err(Refusal_NotPending) else match req.state {
    | RequestState_Pending(pending) => match authorize(req, pending, ctx, now) {
        | Authorization_Granted(code) => Result_Started_Refusal_Ok({ request: req.with("state", RequestState_Issued(codeId)), code: Option_Code_Some(code) })
        | Authorization_Waiting(_) => Result_Started_Refusal_Err(Refusal_NotNextOperation)
        | Authorization_Rejected(_) => Result_Started_Refusal_Err(Refusal_NotNextOperation)
      }
    | RequestState_Issued(_) => Result_Started_Refusal_Err(Refusal_NotPending)
    | RequestState_Failed(_) => Result_Started_Refusal_Err(Refusal_NotPending)
  }
  
  // ログインと新規登録で、ログイン状態の Cookie の値を替えられるか判定する。移し先が今の値と異なり、sessions に移し先のキーが無いときだけ替えられる。空になった値はキーが残るため、移し先にできない
  // 制約 session/login-cookie/renewed-value: 替えた後の値は、今の値と異なる
  //   出典: owasp-asvs/session/renew-on-authentication OWASP Application Security Verification Standard 7.2.4 (語なし)
  //   出典: saniwa/request/renew-login-cookie 設計判断
  // 制約 session/login-cookie/unused-value: 替えた後の値は、ログイン状態のキーが無い値である
  //   出典: saniwa/request/renew-login-cookie 設計判断
  pure def renewable(current: BrowserId, renewed: BrowserId, sessions: (BrowserId -> (AccountId -> int))): bool = ((renewed != current) and not(sessions.keys().contains(renewed)))
  
  // ログイン状態を、今の値から新しい値に移す。新しい値は session を持ち、今の値は空になる。今の値のキーは、使用済みの値と分かるように残す
  pure def renewSessions(sessions: (BrowserId -> (AccountId -> int)), current: BrowserId, renewed: BrowserId, session: (AccountId -> int)): (BrowserId -> (AccountId -> int)) = sessions.put(current, Map()).put(renewed, session)
  
  // リクエストの状態から、リクエスト内の認証の記録を取り出す
  pure def authenticatedOf(state: RequestState): Option_Authentication = match state {
    | RequestState_Pending(pending) => pending.authenticated
    | RequestState_Issued(_) => Option_Authentication_None
    | RequestState_Failed(_) => Option_Authentication_None
  }
  
  // コードの発行を検査用の履歴として記録する。発行時点のログインの認証時刻と、リクエスト内の認証の時刻も記録する
  pure def issuanceOf(request: RequestId, actor: BrowserId, presented: Option_RequestBindingId, code: Code, codeId: CodeId, session: (AccountId -> int), now: int, authenticated: Option_Authentication): Issuance = { request: request, account: code.account }
  
  // リダイレクトで返すエラーを、error パラメーターの値にする
  // 制約 session/http/authorization-error-code: 認可応答の error は、規格が定める1つのコードとする
  //   出典: rfc6749/error-response/error-code RFC 6749 4.1.2.1 (REQUIRED)
  //   出典: rfc6749/error-response/unsupported-response-type RFC 6749 4.1.2.1 (語なし)
  //   出典: rfc6749/error-response/invalid-scope RFC 6749 4.1.2.1 (語なし)
  //   出典: oidc-core/request-object/request-not-supported OpenID Connect Core 1.0 6.1 (MUST)
  //   出典: oidc-core/request-object/request-uri-not-supported OpenID Connect Core 1.0 6.2 (MUST)
  pure def errorCodeOf(error: RedirectError): ErrorCode = match error {
    | RedirectError_InvalidRequest => "error_invalid_request"
    | RedirectError_LoginRequired => "error_login_required"
    | RedirectError_AccountSelectionRequired => "error_account_selection_required"
    | RedirectError_ConsentRequired => "error_consent_required"
    | RedirectError_AccessDenied => "error_access_denied"
    | RedirectError_UnsupportedResponseType => "error_unsupported_response_type"
    | RedirectError_InvalidScope => "error_invalid_scope"
    | RedirectError_RequestNotSupported => "error_request_not_supported"
    | RedirectError_RequestUriNotSupported => "error_request_uri_not_supported"
  }
  
  // 認可の結果を、検証した宛先へのリダイレクトにする
  pure def redirectOf(req: AuthRequest, result: AuthorizationResult): AuthorizationRedirect = { result: result }
  
  // 宛先を信頼できない認可リクエストへの、リダイレクトを伴わない応答を作る
  pure def errorPage(reason: PageReason): ErrorPage = { reason: reason }
  
  // リダイレクトできない失敗の理由を、画面に示す理由にする
  // 制約 session/http/page-reason: リダイレクトできない失敗の理由を、そのまま画面に示す
  //   出典: saniwa/response/error-page 設計判断
  //   出典: saniwa/client-document/screens 設計判断
  //   出典: saniwa/client-document/untrusted-destination 設計判断
  pure def pageReasonOf(reason: NoRedirectReason): PageReason = match reason {
    | NoRedirectReason_UnknownClient => PageReason_UnknownClient
    | NoRedirectReason_MismatchedRedirectUri => PageReason_MismatchedRedirectUri
    | NoRedirectReason_ClientDocumentUnavailable => PageReason_ClientDocumentUnavailable
    | NoRedirectReason_ClientDocumentRejected => PageReason_ClientDocumentRejected
    | NoRedirectReason_UntrustedDestination => PageReason_UntrustedDestination
  }
  
  // ログインの画面に、認証できるアカウントが決まっていれば必須として、ログイン済みが1つなら候補として渡す
  // 制約 session/response/login-required-by-selection: 選択済みのアカウントがあれば、そのアカウントを必須とする
  //   出典: saniwa/login/selected-account-only 設計判断
  // 制約 session/response/login-required-by-hint: 選択済みが無く id_token_hint があれば、そのアカウントを必須とする
  //   出典: saniwa/target/candidate-priority 設計判断
  // 制約 session/response/login-suggested: 必須のアカウントが無ければ、ログイン済みが1つのときはそのアカウントを候補とし、ほかは指定しない
  //   出典: saniwa/response/next-step 設計判断
  pure def loginTargetOf(hint: Option_AccountId, selected: Option_AccountId, loggedIn: Set[AccountId]): LoginTarget = match selected {
    | Option_AccountId_Some(chosen) => LoginTarget_Required(chosen)
    | Option_AccountId_None => match hint {
        | Option_AccountId_Some(hinted) => LoginTarget_Required(hinted)
        | Option_AccountId_None => match soleCandidate(loggedIn) {
            | Option_AccountId_Some(only) => LoginTarget_Suggested(only)
            | Option_AccountId_None => LoginTarget_AnyAccount
          }
      }
  }
  
  // 次に必要な操作の画面に、表示に必要な値だけを渡す
  // 制約 session/response/screen-values: 画面には、操作の種類ごとに、表示に必要な値だけを渡す
  //   出典: saniwa/response/next-step 設計判断
  pure def interactionScreen(operation: Operation, req: AuthRequest, pending: PendingState, ctx: Context): Screen = match operation {
    | Operation_Create => Screen_Create
    | Operation_SelectAccount => Screen_SelectAccount(selectableAccounts(req.idTokenHint, ctx.session.keys()))
    | Operation_Login => Screen_Login(loginTargetOf(req.idTokenHint, pending.selected, ctx.session.keys()))
    | Operation_Consent => Screen_Consent({ account: soleCandidate(candidates(req.idTokenHint, pending.selected, ctx.session.keys())), scopes: req.scopes })
  }
  
  // 失敗したリクエストの応答を決める
  // 制約 session/http/redirect-error: リダイレクトで返すと決めた失敗は、エラーを redirect_uri へ返す
  //   出典: rfc6749/error-response/error-code RFC 6749 4.1.2.1 (REQUIRED)
  //   出典: saniwa/response/as-data 設計判断
  // 制約 session/http/no-redirect: 宛先を信頼できない失敗は、リダイレクトせずに返す
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: saniwa/response/error-page 設計判断
  pure def failureResponse(req: AuthRequest, failure: Failure): AuthorizationResponse = match failure {
    | Failure_Redirected(error) => AuthorizationResponse_Redirect(redirectOf(req, AuthorizationResult_ErrorReturned(errorCodeOf(error))))
    | Failure_NotRedirected(reason) => AuthorizationResponse_ShowError(errorPage(pageReasonOf(reason)))
  }
  
  // 応答を決める対象のリクエストを返す。期限を過ぎたリクエストは、存在しないリクエストとして None にする
  // 制約 session/response/expired-as-unknown: 期限を過ぎたリクエストへの応答は、リクエストの状態によらず、存在しないリクエストへの応答と同じにする
  //   出典: saniwa/response/expired-request 設計判断
  pure def availableRequest(request: Option_AuthRequest, now: int): Option_AuthRequest = match request {
    | Option_AuthRequest_Some(req) => if (requestFresh(req, now)) Option_AuthRequest_Some(req) else Option_AuthRequest_None
    | Option_AuthRequest_None => Option_AuthRequest_None
  }
  
  // 操作待ちのリクエストか、失敗をリダイレクトで返すと決めたリクエストで、クライアントが開始時の出どころのまま有効でないか判定する
  // 制約 session/response/withdrawn-by-state: 発行済みのリクエストの応答は、クライアントの有効性で変えない
  //   出典: saniwa/client-document/registration-source 設計判断
  //   出典: saniwa/response/code-once 設計判断
  // 制約 session/response/withdrawn-redirect: 失敗のリクエストは、リダイレクトで返すと決めたものだけを、クライアントの有効性で判定する
  //   出典: saniwa/client-document/registration-source 設計判断
  pure def registrationWithdrawn(req: AuthRequest): bool = match req.state {
    | RequestState_Pending(_) => not(registrationStillValid(req))
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(_) => not(registrationStillValid(req))
        | Failure_NotRedirected(_) => false
      }
  }
  
  // 認可リクエストの状態と、操作したブラウザから、ブラウザに返す応答を決める。request には、識別子に対応するリクエストが無ければ None を渡す。期限を過ぎたリクエストには、存在しないリクエストと同じ応答を返す。操作待ちか、リダイレクトで返すと決めた失敗のリクエストで、クライアントが開始時の出どころのまま有効でなければ、リダイレクトせずに、理由を UnknownClient とする画面を返す。presented には、ブラウザが送ったリクエストの Cookie の値のダイジェストを渡し、Cookie が無ければ None を渡す。issued には、この操作で発行した認可コードを渡し、refusal には、この操作を拒否した理由を渡す。画面と発行の完了の要求の discovered は、文書で登録したクライアントのときだけ Some になる。discovered の値は clientPresentation が決める
  // 制約 session/response/unknown-request: 存在しないリクエストの識別子には、固定の画面を返す
  //   出典: saniwa/response/other-browser 設計判断
  // 制約 session/response/same-browser: リクエストの状態に応じた応答は、開始時に発行した Cookie の値を示すブラウザにだけ返し、ほかのブラウザには固定の画面を返す
  //   出典: saniwa/request/same-browser 設計判断
  //   出典: saniwa/response/other-browser 設計判断
  // 制約 session/http/authorization-response: 操作待ちなら次の手順を求め、コードを発行したか失敗したら、その結果をブラウザに返す
  //   出典: saniwa/response/as-data 設計判断
  // 制約 session/response/next-step: 操作待ちなら、次に必要な操作の画面を返し、必要な操作が済んでいれば、発行の完了を求める
  //   出典: saniwa/response/next-step 設計判断
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/http/already-completed: 発行した操作の応答でなければ、認可コードを返さず、完了したことを示す
  //   出典: saniwa/response/code-once 設計判断
  //   出典: saniwa/storage/digest-only 設計判断
  // 制約 session/http/issued-code: 返す認可コードは、このリクエストに発行したものに限る
  //   出典: saniwa/response/code-once 設計判断
  // 制約 session/response/registration-withdrawn: 開始時の出どころでクライアントが有効でないリクエストには、操作の画面も失敗のリダイレクトも返さず、未知のクライアントの画面を返す
  //   出典: saniwa/client-document/registration-source 設計判断
  pure def authorizationResponse(input: AuthorizationResponseInput): AuthorizationResponse = match availableRequest(input.request, input.now) {
    | Option_AuthRequest_Some(req) => if (originMatches(input.presented, req)) {
        val answered = match req.state {
          | RequestState_Pending(pending) => match nextOperation(req, pending, input.context, input.now) {
              | Decision_NeedsOperation(needed) => AuthorizationResponse_Interact({ status: successStatus, client: req.client, discovered: clientPresentation(req.client, req.redirectUri), screen: interactionScreen(needed, req, pending, input.context), refusal: input.refusal })
              | Decision_Ready(_) => AuthorizationResponse_Complete({ present: true })
            }
          | RequestState_Issued(codeId) => match input.issued {
              | Option_AuthorizationCode_Some(code) => if ((codeIdOf(code) == codeId)) AuthorizationResponse_Redirect(redirectOf(req, AuthorizationResult_CodeIssued(code))) else AuthorizationResponse_ShowError(errorPage(PageReason_AlreadyCompleted))
              | Option_AuthorizationCode_None => AuthorizationResponse_ShowError(errorPage(PageReason_AlreadyCompleted))
            }
          | RequestState_Failed(failure) => failureResponse(req, failure)
        }
        if (registrationWithdrawn(req)) AuthorizationResponse_ShowError(errorPage(PageReason_UnknownClient)) else answered
      } else AuthorizationResponse_ShowError(errorPage(PageReason_UnknownRequest))
    | Option_AuthRequest_None => AuthorizationResponse_ShowError(errorPage(PageReason_UnknownRequest))
  }
  
  // 認可リクエストの開始の応答に含める、リクエストの Cookie の値と Max-Age を決める。リクエストが操作待ちで、値のダイジェストが記録した値と一致すれば、開始を呼び直したときも値を返す。Max-Age は、期限までの残り秒数である
  // 制約 session/response/request-cookie-max-age: リクエストの Cookie の値を返すときは、期限までの残り秒数を Max-Age として含める
  //   出典: saniwa/request/cookie-max-age 設計判断
  // 制約 session/response/no-request-cookie-without-request: リクエストが無ければ、リクエストの Cookie の値を返さない
  //   出典: saniwa/request/cookie 設計判断
  // 制約 session/response/request-cookie-pending: リクエストの Cookie の値は、開始したリクエストが操作待ちのときだけ返す
  //   出典: saniwa/request/cookie 設計判断
  // 制約 session/response/request-cookie-match: リクエストの Cookie の値は、そのダイジェストがリクエストに記録した値と一致するときだけ返す
  //   出典: saniwa/request/cookie 設計判断
  pure def requestCookieOf(request: Option_AuthRequest, secret: RequestSecret, now: int): Option_RequestCookie = match request {
    | Option_AuthRequest_Some(req) => if (((match req.state {
        | RequestState_Pending(_) => true
        | RequestState_Issued(_) => false
        | RequestState_Failed(_) => false
      }) and originMatches(Option_RequestBindingId_Some(requestBindingOf(secret)), req))) Option_RequestCookie_Some({ secret: secret }) else Option_RequestCookie_None
    | Option_AuthRequest_None => Option_RequestCookie_None
  }
  
  // 識別子に対応するリクエストの記録を返す。記録が無ければ None を返す
  // 制約 session/response/recorded-request: 識別子に対応する記録が無ければ、存在しないリクエストとして扱う
  //   出典: saniwa/response/other-browser 設計判断
  //   出典: saniwa/request/unusable-cookies 設計判断
  pure def recordedRequest(requests: (RequestId -> AuthRequest), rid: RequestId): Option_AuthRequest = if (requests.keys().contains(rid)) Option_AuthRequest_Some(requests.get(rid)) else Option_AuthRequest_None
  
  // ブラウザが送ったリクエストの Cookie を、本数に数えるか判定する。リクエストの続行に使える Cookie だけを数える
  // 制約 session/response/count-recorded-request-cookie: 記録の無いリクエストの Cookie は、本数に数えず、削除の対象にする
  //   出典: saniwa/request/unusable-cookies 設計判断
  // 制約 session/response/count-fresh-request-cookie: 期限を過ぎたリクエストの Cookie は、本数に数えず、削除の対象にする
  //   出典: saniwa/request/unusable-cookies 設計判断
  // 制約 session/response/count-matching-request-cookie: 値がリクエストの記録と一致しない Cookie と、値を読み取れない Cookie は、本数に数えず、削除の対象にする
  //   出典: saniwa/request/unusable-cookies 設計判断
  // 制約 session/response/count-pending-request-cookie: 操作待ちでないリクエストの Cookie は、本数に数えず、削除の対象にする
  //   出典: saniwa/request/unusable-cookies 設計判断
  pure def requestCookieCounted(request: Option_AuthRequest, presented: Option_RequestBindingId, now: int): bool = match request {
    | Option_AuthRequest_Some(req) => ((requestFresh(req, now) and originMatches(presented, req)) and (match req.state {
        | RequestState_Pending(_) => true
        | RequestState_Issued(_) => false
        | RequestState_Failed(_) => false
      }))
    | Option_AuthRequest_None => false
  }
  
  // ブラウザが送ったリクエストの Cookie のうち、残せる本数を決める。issued には、この開始で発行する Cookie を渡す
  // 制約 session/response/count-issued-request-cookie: この開始で Cookie を発行するときは、発行する1本を含めて上限に収める
  //   出典: saniwa/request/cookie-limit 設計判断
  pure def requestCookieCapacity(issued: Option_RequestCookie): int = match issued {
    | Option_RequestCookie_Some(_) => (requestCookieLimit - 1)
    | Option_RequestCookie_None => requestCookieLimit
  }
  
  // リクエストの期限のうち、最も早いものを求める。first には、比較を始めるリクエストの識別子を渡す
  // 制約 session/response/earliest-request-expiry: 本数に数える Cookie の新旧は、リクエストの期限で比べる
  //   出典: saniwa/request/cookie-limit 設計判断
  pure def earliestRequestExpiry(requests: (RequestId -> AuthRequest), rids: Set[RequestId], first: RequestId): int = rids.fold(requests.get(first).expiresAt, (earliest, rid) => if ((requests.get(rid).expiresAt < earliest)) requests.get(rid).expiresAt else earliest)
  
  // 残す候補のリクエストの Cookie から、期限が expiry のものをすべて落とし、落とした期限を記録する
  // 制約 session/response/drop-request-cookies-of-same-expiry: 期限が同じ Cookie は、識別子で順序を決めず、まとめて落とす
  //   出典: saniwa/request/cookie-limit 設計判断
  pure def dropRequestCookiesAt(requests: (RequestId -> AuthRequest), held: Set[RequestId], expiry: int): RequestCookieRetention = { candidates: held.fold(held, (kept, rid) => if ((requests.get(rid).expiresAt == expiry)) kept.exclude(Set(rid)) else kept), droppedUntil: Option_Int_Some(expiry) }
  
  // 本数に数えるリクエストの Cookie を1本加えて、残す候補を決め直す。候補が残せる本数を超えたら、期限が最も早い候補を落とす。retention の droppedUntil は、それまでに落とした Cookie の最も遅い期限である
  // 制約 session/response/skip-older-request-cookie: 落とした Cookie と期限が同じか、それより早い Cookie は残さない
  //   出典: saniwa/request/cookie-limit 設計判断
  // 制約 session/response/retain-newer-request-cookie: 候補の数が残せる本数以下なら、候補をすべて残す
  //   出典: saniwa/request/cookie-limit 設計判断
  pure def retainRequestCookie(requests: (RequestId -> AuthRequest), retention: RequestCookieRetention, rid: RequestId, capacity: int): RequestCookieRetention = {
    val held = retention.candidates.union(Set(rid))
    if (match retention.droppedUntil {
      | Option_Int_Some(dropped) => (requests.get(rid).expiresAt <= dropped)
      | Option_Int_None => false
    }) retention else if ((held.size() <= capacity)) retention.with("candidates", held) else dropRequestCookiesAt(requests, held, earliestRequestExpiry(requests, held, rid))
  }
  
  // ブラウザが送ったリクエストの Cookie のうち、ブラウザに残すものの識別子を集める。excluded には、対象から除くリクエストの識別子を渡し、capacity には、残せる本数を渡す。残すのは、本数に数える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものである。結果は、Cookie を調べる順序によらない
  pure def retainedRequestCookies(requests: (RequestId -> AuthRequest), requestCookies: (RequestId -> Option_RequestBindingId), excluded: RequestId, now: int, capacity: int): Set[RequestId] = requestCookies.keys().exclude(Set(excluded)).fold({ candidates: Set(), droppedUntil: Option_Int_None }, (retention, rid) => if (requestCookieCounted(recordedRequest(requests, rid), requestCookies.get(rid), now)) retainRequestCookie(requests, retention, rid, capacity) else retention).candidates
  
  // 認可リクエストの開始の応答で、ブラウザから削除するリクエストの Cookie の識別子を決める。rid には、この開始のリクエストの識別子を渡す。このリクエストの Cookie と、残す Cookie を除いて、ブラウザが送ったすべてのリクエストの Cookie を削除の対象にする
  pure def removedRequestCookies(requests: (RequestId -> AuthRequest), requestCookies: (RequestId -> Option_RequestBindingId), rid: RequestId, now: int, issued: Option_RequestCookie): Set[RequestId] = requestCookies.keys().exclude(Set(rid)).exclude(retainedRequestCookies(requests, requestCookies, rid, now, requestCookieCapacity(issued)))
  
  // 認可リクエストの開始の応答を決める。requests には、この開始のリクエストと、requestCookies の識別子に対応するリクエストの記録を渡す。secret には、この開始のために作ったリクエストの Cookie の値を渡し、開始を呼び直すときは同じ値を渡す。requestCookies には、ブラウザが送ったリクエストの Cookie を、Cookie の名前から作った識別子と、値から作ったダイジェストの組で渡す。値を読み取れない Cookie には None を渡す。requestCookie が Some のときだけ、組み込むアプリケーションは、secret を Cookie の値とし、maxAge を Cookie の Max-Age とする。組み込むアプリケーションは、removedCookies の識別子に対応する Cookie を、ブラウザから削除する。名前から識別子を作れないリクエストの Cookie は、渡さずに削除する
  pure def startResponse(requests: (RequestId -> AuthRequest), rid: RequestId, secret: RequestSecret, requestCookies: (RequestId -> Option_RequestBindingId), context: Context, now: int, issued: Option_AuthorizationCode, refusal: Option_Refusal): StartResponse = {
    val request = recordedRequest(requests, rid)
    {
      val requestCookie = requestCookieOf(availableRequest(request, now), secret, now)
      { page: authorizationResponse({ request: request, presented: Option_RequestBindingId_Some(requestBindingOf(secret)), context: context, now: now, issued: issued, refusal: refusal }), requestCookie: requestCookie, removedCookies: removedRequestCookies(requests, requestCookies, rid, now, requestCookie) }
    }
  }
  
  // ログインと新規登録の応答に含める、ログイン状態の Cookie の値を決める。リクエストの Cookie の値が一致し、新しい値のログイン状態に対象のアカウントがあれば、操作を適用しなかった呼び直しでも値を返す
  // 制約 session/response/no-login-cookie-without-request: リクエストが無ければ、ログイン状態の Cookie の値を返さない
  //   出典: saniwa/response/login-cookie 設計判断
  // 制約 session/response/login-cookie-request: ログイン状態の Cookie の値は、リクエストの Cookie の値が一致する呼び出しにだけ返す
  //   出典: saniwa/response/login-cookie 設計判断
  // 制約 session/response/login-cookie-signed-in: ログイン状態の Cookie の値は、その値のログイン状態に対象のアカウントがあるときだけ返す
  //   出典: saniwa/response/login-cookie 設計判断
  pure def loginCookieOf(request: Option_AuthRequest, presented: Option_RequestBindingId, renewedSession: (AccountId -> int), account: AccountId, secret: BrowserSecret): Option_BrowserSecret = match request {
    | Option_AuthRequest_Some(req) => if ((originMatches(presented, req) and renewedSession.keys().contains(account))) Option_BrowserSecret_Some(secret) else Option_BrowserSecret_None
    | Option_AuthRequest_None => Option_BrowserSecret_None
  }
  
  // ログインと新規登録の応答を決める。context には今の Cookie のログイン状態を渡し、secret には、この操作のために作ったログイン状態の Cookie の値を渡す。呼び直すときは同じ値を渡す。renewedSession には、その値のログイン状態を渡す。loginCookie が Some のときだけ、組み込むアプリケーションはその値を Cookie に保存させる。このとき画面は、新しい値のログイン状態で決める
  // 制約 session/response/login-cookie-screen: ログイン状態の Cookie の値を返すときは、新しい値のログイン状態で画面を決め、返さないときは、今の値のログイン状態で決める
  //   出典: saniwa/response/login-cookie 設計判断
  pure def signInResponse(request: Option_AuthRequest, presented: Option_RequestBindingId, context: Context, renewedSession: (AccountId -> int), account: AccountId, secret: BrowserSecret, now: int, refusal: Option_Refusal): SignInResponse = {
    val loginCookie = loginCookieOf(availableRequest(request, now), presented, renewedSession, account, secret)
    { page: authorizationResponse({ request: request, presented: presented, context: match loginCookie {
      | Option_BrowserSecret_Some(_) => context.with("session", renewedSession)
      | Option_BrowserSecret_None => context
    }, now: now, issued: Option_AuthorizationCode_None, refusal: refusal }), loginCookie: loginCookie }
  }
  
  var accounts: Set[AccountId]
  var sessions: (BrowserId -> (AccountId -> int))
  var consents: Set[Consent]
  var requests: (RequestId -> AuthRequest)
  var codes: (CodeId -> Code)
  var clock: int
  var issuances: Set[Issuance]
  var settings: OpSettings
  var submissions: (RequestId -> StartParams)
  var renewedCookies: Set[RenewedCookie]
  var browserJar: Option_BrowserId
  var browserRequestJar: (RequestId -> RequestBindingId)
  var browserTabs: (TabId -> TabState)
  var attackerKnownCookies: Set[BrowserId]
  var attackerKnownRequestCookies: (RequestId -> RequestBindingId)
  var attackerKnownAccounts: Set[AccountId]
  var attackerReceivedPages: (RequestId -> InteractionPage)
  var attackerCodeReceivedRequests: Set[RequestId]
  
  action init = {
    nondet scenario = scenarioChoices.oneOf()
    nondet pkce = pkceChoices.oneOf()
    nondet initialCookie = initialCookies.oneOf()
    all {
      accounts' = if ((scenario >= 2)) Set("a1", "a2") else Set("a1"),
      sessions' = browserIds.filter(candidate => (((candidate == "b1") and (scenario >= 1)) or ((candidate == "b2") and (scenario >= 5)))).mapBy(browser => if ((browser == "b2")) Map(("a2", 0)) else if ((scenario == 2)) Map(("a1", 0), ("a2", 0)) else Map(("a1", 0))),
      consents' = if ((scenario == 1)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 2)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 4)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c2", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c3", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c4", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 5)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c2", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c2", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "c4", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c4", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else if ((scenario == 6)) Set({ account: "a1", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a2", client: "c1", source: RegistrationSource_Preregistered, scope: Scope_Openid }, { account: "a1", client: "client_document", source: RegistrationSource_Document, scope: Scope_Openid }, { account: "a2", client: "client_document", source: RegistrationSource_Document, scope: Scope_Openid }, { account: "a2", client: "attacker_document", source: RegistrationSource_Document, scope: Scope_Openid }, { account: "a1", client: "attacker_document", source: RegistrationSource_Preregistered, scope: Scope_Openid }) else Set(),
      requests' = Map(),
      codes' = Map(),
      clock' = 0,
      issuances' = Set(),
      settings' = { pkce: pkce },
      submissions' = Map(),
      renewedCookies' = Set(),
      browserJar' = initialCookie,
      browserRequestJar' = Map(),
      browserTabs' = tabIds.mapBy(tab => TabState_Unopened),
      attackerKnownCookies' = Set(),
      attackerKnownRequestCookies' = Map(),
      attackerKnownAccounts' = attackerAccounts,
      attackerReceivedPages' = Map(),
      attackerCodeReceivedRequests' = Set(),
    }
  }
  
  // 利用者がタブを開き、認可リクエストを OP に送る
  action openTab = {
    nondet tab = tabIds.oneOf()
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
    val request = { cookie: browserJar, requestCookies: browserRequestJar.keys().mapBy(sent => Option_RequestBindingId_Some(browserRequestJar.get(sent))), query: { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed } }
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    val browserId = match request.cookie {
      | Option_BrowserId_Some(held) => held
      | Option_BrowserId_None => startBrowsersOfTabs.get(rid)
    }
    nondet authorizationCode = codeValues.oneOf()
    val requestSecret = requestSecretsOfTabs.get(rid)
    val codeId = codeIdOf(authorizationCode)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browserId)) sessions.get(browserId) else Map(), consents: consents }
    val submitted = { browser: browserId, client: request.query.client, redirectUri: request.query.redirectUri, prompt: request.query.prompt, maxAge: request.query.maxAge, idTokenHint: request.query.idTokenHint, codeChallenge: request.query.codeChallenge, challengeMethod: request.query.challengeMethod, responseType: request.query.responseType, scope: request.query.scope, requestObject: request.query.requestObject, malformed: request.query.malformed, document: Option_DocumentResponse_None }
    val started = startRequest(submitted, ctx, clock, codeId, requestBindingOf(requestSecret), settings)
    val answered = startResponse(requests.put(rid, started.request), rid, requestSecret, request.requestCookies, ctx, clock, match started.code {
      | Option_Code_Some(_) => Option_AuthorizationCode_Some(authorizationCode)
      | Option_Code_None => Option_AuthorizationCode_None
    }, Option_Refusal_None)
    val response = { setCookie: match request.cookie {
      | Option_BrowserId_Some(_) => Option_BrowserId_None
      | Option_BrowserId_None => Option_BrowserId_Some(browserId)
    }, requestCookie: match answered.requestCookie {
      | Option_RequestCookie_Some(issuedRequestCookie) => Option_RequestBindingId_Some(requestBindingOf(issuedRequestCookie.secret))
      | Option_RequestCookie_None => Option_RequestBindingId_None
    }, removedCookies: answered.removedCookies, request: rid, display: match answered.page {
      | AuthorizationResponse_Interact(page) => Display_Prompted(page)
      | AuthorizationResponse_Complete(_) => Display_CompletionAsked
      | AuthorizationResponse_Redirect(redirect) => match redirect.result {
          | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
          | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
        }
      | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
    } }
    all {
      (browserTabs.get(tab) == TabState_Unopened),
      match request.cookie {
        | Option_BrowserId_Some(_) => true
        | Option_BrowserId_None => ((not(sessions.keys().contains(browserId)) and submissions.keys().forall(earlier => (submissions.get(earlier).browser != browserId))) and renewedCookies.forall(renewal => ((renewal.previous != browserId) and (renewal.renewed != browserId))))
      },
      match started.request.state {
        | RequestState_Pending(_) => true
        | RequestState_Issued(_) => true
        | RequestState_Failed(_) => false
      },
      submissions' = submissions.put(rid, submitted),
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          issuances' = issuances.union(Set(issuanceOf(rid, submitted.browser, Option_RequestBindingId_Some(started.request.binding), code, codeId, if (sessions.keys().contains(submitted.browser)) sessions.get(submitted.browser) else Map(), clock, Option_Authentication_None))),
          userRequestIds.contains(response.request),
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          clock' = clock,
          settings' = settings,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | Option_Code_None => all {
          userRequestIds.contains(response.request),
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // タブが応答を受け取り、Cookie を保存して画面を表示する
  action receiveResponse = {
    nondet tab = tabIds.oneOf()
    all {
      match browserTabs.get(tab) {
        | TabState_Awaiting(received) => all {
          browserJar' = match received.setCookie {
            | Option_BrowserId_Some(issued) => Option_BrowserId_Some(issued)
            | Option_BrowserId_None => browserJar
          },
          browserRequestJar' = match received.requestCookie {
            | Option_RequestBindingId_Some(issuedForRequest) => browserRequestJar.keys().exclude(received.removedCookies).mapBy(remaining => browserRequestJar.get(remaining)).put(received.request, issuedForRequest)
            | Option_RequestBindingId_None => browserRequestJar.keys().exclude(received.removedCookies).mapBy(remaining => browserRequestJar.get(remaining))
          },
          browserTabs' = browserTabs.put(tab, match received.display {
            | Display_Prompted(page) => TabState_Showing({ request: received.request, page: page })
            | Display_CompletionAsked => TabState_Completing(received.request)
            | Display_CodeDelivered => TabState_Completed
            | Display_ErrorDelivered => TabState_Completed
            | Display_ErrorShown(reason) => TabState_Stuck(reason)
          }),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | TabState_Unopened => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | TabState_Showing(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | TabState_Completing(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | TabState_Completed => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | TabState_Stuck(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // 利用者が、タブに表示されたログイン画面を送信する
  action loginTab = {
    nondet tab = tabIds.oneOf()
    nondet screen = (match browserTabs.get(tab) {
      | TabState_Showing(shown) => Set(shown)
      | TabState_Unopened => Set()
      | TabState_Awaiting(_) => Set()
      | TabState_Completing(_) => Set()
      | TabState_Completed => Set()
      | TabState_Stuck(_) => Set()
    }).filter(candidate => match candidate.page.screen {
      | Screen_Create => false
      | Screen_SelectAccount(_) => false
      | Screen_Login(_) => true
      | Screen_Consent(_) => false
    }).oneOf()
    nondet cookie = (match browserJar {
      | Option_BrowserId_Some(held) => Set(held)
      | Option_BrowserId_None => Set()
    }).oneOf()
    nondet account = userAccounts.oneOf()
    val request = { cookie: cookie, requestCookie: if (browserRequestJar.keys().contains(screen.request)) Option_RequestBindingId_Some(browserRequestJar.get(screen.request)) else Option_RequestBindingId_None, request: screen.request, account: account }
    nondet renewal = loginSecretsOfRenewals.keys().filter(index => (index == renewedCookies.size())).oneOf()
    val browserSecret = loginSecretsOfRenewals.get(renewal)
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val renewed = browserIdOf(browserSecret)
    val outcome = loginAccount(req, request.requestCookie, request.account, ctx, clock)
    val signedIn = match outcome {
      | Result_Advance_Refusal_Ok(advance) => signInResponse(Option_AuthRequest_Some(advance.request), request.requestCookie, advance.context, advance.context.session, request.account, browserSecret, clock, Option_Refusal_None)
      | Result_Advance_Refusal_Err(refusal) => signInResponse(Option_AuthRequest_Some(req), request.requestCookie, ctx, { accounts: accounts, session: if (sessions.keys().contains(renewed)) sessions.get(renewed) else Map(), consents: consents }.session, request.account, browserSecret, clock, Option_Refusal_Some(refusal))
    }
    val response = { setCookie: match signedIn.loginCookie {
      | Option_BrowserSecret_Some(issuedLoginCookie) => Option_BrowserId_Some(browserIdOf(issuedLoginCookie))
      | Option_BrowserSecret_None => Option_BrowserId_None
    }, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match signedIn.page {
      | AuthorizationResponse_Interact(page) => Display_Prompted(page)
      | AuthorizationResponse_Complete(_) => Display_CompletionAsked
      | AuthorizationResponse_Redirect(redirect) => match redirect.result {
          | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
          | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
        }
      | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
    } }
    all {
      match outcome {
        | Result_Advance_Refusal_Ok(advance) => all {
          match advance.request.state {
            | RequestState_Pending(_) => true
            | RequestState_Issued(_) => true
            | RequestState_Failed(_) => false
          },
          renewable(request.cookie, renewed, sessions),
          requests' = requests.put(request.request, advance.request),
          sessions' = renewSessions(sessions, request.cookie, renewed, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          renewedCookies' = renewedCookies.union(Set({ previous: request.cookie, renewed: renewed })),
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | Result_Advance_Refusal_Err(_) => all {
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // 利用者が、タブに表示されたアカウントの選択画面で、表示されたアカウントを1つ選んで送信する
  action selectTab = {
    nondet tab = tabIds.oneOf()
    nondet screen = (match browserTabs.get(tab) {
      | TabState_Showing(shown) => Set(shown)
      | TabState_Unopened => Set()
      | TabState_Awaiting(_) => Set()
      | TabState_Completing(_) => Set()
      | TabState_Completed => Set()
      | TabState_Stuck(_) => Set()
    }).filter(candidate => match candidate.page.screen {
      | Screen_Create => false
      | Screen_SelectAccount(_) => true
      | Screen_Login(_) => false
      | Screen_Consent(_) => false
    }).oneOf()
    nondet cookie = (match browserJar {
      | Option_BrowserId_Some(held) => Set(held)
      | Option_BrowserId_None => Set()
    }).oneOf()
    nondet selectedAccount = (match screen.page.screen {
      | Screen_Create => Set()
      | Screen_SelectAccount(listedAccounts) => listedAccounts
      | Screen_Login(_) => Set()
      | Screen_Consent(_) => Set()
    }).oneOf()
    val request = { cookie: cookie, requestCookie: if (browserRequestJar.keys().contains(screen.request)) Option_RequestBindingId_Some(browserRequestJar.get(screen.request)) else Option_RequestBindingId_None, request: screen.request, account: selectedAccount }
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val outcome = selectAccount(req, request.requestCookie, request.account, ctx, clock)
    val response = { setCookie: Option_BrowserId_None, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match outcome {
      | Result_Advance_Refusal_Ok(advance) => match authorizationResponse({ request: Option_AuthRequest_Some(advance.request), presented: request.requestCookie, context: advance.context, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
      | Result_Advance_Refusal_Err(refusal) => match authorizationResponse({ request: Option_AuthRequest_Some(req), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_Some(refusal) }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
    } }
    all {
      match outcome {
        | Result_Advance_Refusal_Ok(advance) => all {
          match advance.request.state {
            | RequestState_Pending(_) => true
            | RequestState_Issued(_) => true
            | RequestState_Failed(_) => false
          },
          requests' = requests.put(request.request, advance.request),
          sessions' = sessions.put(request.cookie, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | Result_Advance_Refusal_Err(_) => all {
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // 利用者が、タブに表示された同意画面を送信する
  action consentTab = {
    nondet tab = tabIds.oneOf()
    nondet screen = (match browserTabs.get(tab) {
      | TabState_Showing(shown) => Set(shown)
      | TabState_Unopened => Set()
      | TabState_Awaiting(_) => Set()
      | TabState_Completing(_) => Set()
      | TabState_Completed => Set()
      | TabState_Stuck(_) => Set()
    }).filter(candidate => match candidate.page.screen {
      | Screen_Create => false
      | Screen_SelectAccount(_) => false
      | Screen_Login(_) => false
      | Screen_Consent(_) => true
    }).oneOf()
    nondet cookie = (match browserJar {
      | Option_BrowserId_Some(held) => Set(held)
      | Option_BrowserId_None => Set()
    }).oneOf()
    nondet displayedAccount = (match screen.page.screen {
      | Screen_Create => Set()
      | Screen_SelectAccount(_) => Set()
      | Screen_Login(_) => Set()
      | Screen_Consent(consent) => match consent.account {
          | Option_AccountId_Some(shownAccount) => Set(shownAccount)
          | Option_AccountId_None => Set()
        }
    }).oneOf()
    val request = { cookie: cookie, requestCookie: if (browserRequestJar.keys().contains(screen.request)) Option_RequestBindingId_Some(browserRequestJar.get(screen.request)) else Option_RequestBindingId_None, request: screen.request, account: displayedAccount }
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val outcome = giveConsent(req, request.requestCookie, request.account, ctx, clock)
    val response = { setCookie: Option_BrowserId_None, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match outcome {
      | Result_Advance_Refusal_Ok(advance) => match authorizationResponse({ request: Option_AuthRequest_Some(advance.request), presented: request.requestCookie, context: advance.context, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
      | Result_Advance_Refusal_Err(refusal) => match authorizationResponse({ request: Option_AuthRequest_Some(req), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_Some(refusal) }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
    } }
    all {
      match outcome {
        | Result_Advance_Refusal_Ok(advance) => all {
          match advance.request.state {
            | RequestState_Pending(_) => true
            | RequestState_Issued(_) => true
            | RequestState_Failed(_) => false
          },
          requests' = requests.put(request.request, advance.request),
          sessions' = sessions.put(request.cookie, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | Result_Advance_Refusal_Err(_) => all {
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // タブが、求められた発行の完了を送信する
  action completeTab = {
    nondet tab = tabIds.oneOf()
    nondet completingRequest = (match browserTabs.get(tab) {
      | TabState_Completing(completing) => Set(completing)
      | TabState_Unopened => Set()
      | TabState_Awaiting(_) => Set()
      | TabState_Showing(_) => Set()
      | TabState_Completed => Set()
      | TabState_Stuck(_) => Set()
    }).oneOf()
    nondet cookie = (match browserJar {
      | Option_BrowserId_Some(held) => Set(held)
      | Option_BrowserId_None => Set()
    }).oneOf()
    val request = { cookie: cookie, requestCookie: if (browserRequestJar.keys().contains(completingRequest)) Option_RequestBindingId_Some(browserRequestJar.get(completingRequest)) else Option_RequestBindingId_None, request: completingRequest }
    nondet authorizationCode = codeValues.oneOf()
    val codeId = codeIdOf(authorizationCode)
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val completion = completeRequest(req, request.requestCookie, ctx, clock, codeId)
    val response = { setCookie: Option_BrowserId_None, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match completion {
      | Result_Started_Refusal_Ok(completed) => match authorizationResponse({ request: Option_AuthRequest_Some(completed.request), presented: request.requestCookie, context: ctx, now: clock, issued: match completed.code {
          | Option_Code_Some(_) => Option_AuthorizationCode_Some(authorizationCode)
          | Option_Code_None => Option_AuthorizationCode_None
        }, refusal: Option_Refusal_None }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
      | Result_Started_Refusal_Err(refusal) => match authorizationResponse({ request: Option_AuthRequest_Some(req), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_Some(refusal) }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
    } }
    all {
      match completion {
        | Result_Started_Refusal_Ok(completed) => all {
          match completed.code {
            | Option_Code_Some(code) => all {
              not(codes.keys().contains(codeId)),
              requests' = requests.put(request.request, completed.request),
              codes' = codes.put(codeId, code),
              issuances' = issuances.union(Set(issuanceOf(request.request, request.cookie, request.requestCookie, code, codeId, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock, authenticatedOf(req.state)))),
              browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              clock' = clock,
              settings' = settings,
              submissions' = submissions,
              renewedCookies' = renewedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              attackerKnownCookies' = attackerKnownCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
            | Option_Code_None => all {
              false,
              browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              clock' = clock,
              issuances' = issuances,
              settings' = settings,
              submissions' = submissions,
              renewedCookies' = renewedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              attackerKnownCookies' = attackerKnownCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
          },
        }
        | Result_Started_Refusal_Err(_) => all {
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // 攻撃者が Cookie を付けずに認可を開始し、応答の Cookie を知る
  action obtainCookie = {
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet raw = promptChoices.oneOf()
    nondet maxAge = maxAgeChoices.oneOf()
    nondet hint = hintChoices.oneOf()
    nondet challenge = attackerVerifiers.map(verifier => match verifier {
      | Option_CodeVerifier_Some(value) => Option_CodeChallenge_Some(s256Challenge(value))
      | Option_CodeVerifier_None => Option_CodeChallenge_None
    }).oneOf()
    nondet challengeMethod = challengeMethodChoices.oneOf()
    nondet responseType = responseTypeChoices.oneOf()
    nondet scope = scopeChoices.oneOf()
    nondet requestObject = requestObjectChoices.oneOf()
    nondet malformed = malformedChoices.oneOf()
    val request = { cookie: Option_BrowserId_None, requestCookies: Map(), query: { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed } }
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    val browserId = match request.cookie {
      | Option_BrowserId_Some(held) => held
      | Option_BrowserId_None => startBrowsersOfTabs.get(rid)
    }
    nondet authorizationCode = codeValues.oneOf()
    val requestSecret = requestSecretsOfTabs.get(rid)
    val codeId = codeIdOf(authorizationCode)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browserId)) sessions.get(browserId) else Map(), consents: consents }
    val submitted = { browser: browserId, client: request.query.client, redirectUri: request.query.redirectUri, prompt: request.query.prompt, maxAge: request.query.maxAge, idTokenHint: request.query.idTokenHint, codeChallenge: request.query.codeChallenge, challengeMethod: request.query.challengeMethod, responseType: request.query.responseType, scope: request.query.scope, requestObject: request.query.requestObject, malformed: request.query.malformed, document: Option_DocumentResponse_None }
    val started = startRequest(submitted, ctx, clock, codeId, requestBindingOf(requestSecret), settings)
    val answered = startResponse(requests.put(rid, started.request), rid, requestSecret, request.requestCookies, ctx, clock, match started.code {
      | Option_Code_Some(_) => Option_AuthorizationCode_Some(authorizationCode)
      | Option_Code_None => Option_AuthorizationCode_None
    }, Option_Refusal_None)
    val response = { setCookie: match request.cookie {
      | Option_BrowserId_Some(_) => Option_BrowserId_None
      | Option_BrowserId_None => Option_BrowserId_Some(browserId)
    }, requestCookie: match answered.requestCookie {
      | Option_RequestCookie_Some(issuedRequestCookie) => Option_RequestBindingId_Some(requestBindingOf(issuedRequestCookie.secret))
      | Option_RequestCookie_None => Option_RequestBindingId_None
    }, removedCookies: answered.removedCookies, request: rid, display: match answered.page {
      | AuthorizationResponse_Interact(page) => Display_Prompted(page)
      | AuthorizationResponse_Complete(_) => Display_CompletionAsked
      | AuthorizationResponse_Redirect(redirect) => match redirect.result {
          | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
          | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
        }
      | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
    } }
    all {
      match request.cookie {
        | Option_BrowserId_Some(_) => true
        | Option_BrowserId_None => ((not(sessions.keys().contains(browserId)) and submissions.keys().forall(earlier => (submissions.get(earlier).browser != browserId))) and renewedCookies.forall(renewal => ((renewal.previous != browserId) and (renewal.renewed != browserId))))
      },
      match started.request.state {
        | RequestState_Pending(_) => true
        | RequestState_Issued(_) => true
        | RequestState_Failed(_) => false
      },
      submissions' = submissions.put(rid, submitted),
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          issuances' = issuances.union(Set(issuanceOf(rid, submitted.browser, Option_RequestBindingId_Some(started.request.binding), code, codeId, if (sessions.keys().contains(submitted.browser)) sessions.get(submitted.browser) else Map(), clock, Option_Authentication_None))),
          attackerRequestIds.contains(response.request),
          attackerKnownCookies' = attackerKnownCookies.union(match response.setCookie {
            | Option_BrowserId_Some(issuedCookie) => Set(issuedCookie)
            | Option_BrowserId_None => Set()
          }),
          attackerKnownRequestCookies' = match response.requestCookie {
            | Option_RequestBindingId_Some(issuedRequestCookie) => attackerKnownRequestCookies.put(response.request, issuedRequestCookie)
            | Option_RequestBindingId_None => attackerKnownRequestCookies
          },
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          clock' = clock,
          settings' = settings,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
        }
        | Option_Code_None => all {
          attackerRequestIds.contains(response.request),
          attackerKnownCookies' = attackerKnownCookies.union(match response.setCookie {
            | Option_BrowserId_Some(issuedCookie) => Set(issuedCookie)
            | Option_BrowserId_None => Set()
          }),
          attackerKnownRequestCookies' = match response.requestCookie {
            | Option_RequestBindingId_Some(issuedRequestCookie) => attackerKnownRequestCookies.put(response.request, issuedRequestCookie)
            | Option_RequestBindingId_None => attackerKnownRequestCookies
          },
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
        }
      },
    }
  }
  
  // 攻撃者が知っている Cookie を付けて認可を開始し、操作なしで完了するかを観測する
  action authorizeWithKnownCookie = {
    nondet cookie = attackerKnownCookies.oneOf()
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet raw = promptChoices.oneOf()
    nondet maxAge = maxAgeChoices.oneOf()
    nondet hint = hintChoices.oneOf()
    nondet challenge = attackerVerifiers.map(verifier => match verifier {
      | Option_CodeVerifier_Some(value) => Option_CodeChallenge_Some(s256Challenge(value))
      | Option_CodeVerifier_None => Option_CodeChallenge_None
    }).oneOf()
    nondet challengeMethod = challengeMethodChoices.oneOf()
    nondet responseType = responseTypeChoices.oneOf()
    nondet scope = scopeChoices.oneOf()
    nondet requestObject = requestObjectChoices.oneOf()
    nondet malformed = malformedChoices.oneOf()
    val request = { cookie: Option_BrowserId_Some(cookie), requestCookies: Map(), query: { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed } }
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    val browserId = match request.cookie {
      | Option_BrowserId_Some(held) => held
      | Option_BrowserId_None => startBrowsersOfTabs.get(rid)
    }
    nondet authorizationCode = codeValues.oneOf()
    val requestSecret = requestSecretsOfTabs.get(rid)
    val codeId = codeIdOf(authorizationCode)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browserId)) sessions.get(browserId) else Map(), consents: consents }
    val submitted = { browser: browserId, client: request.query.client, redirectUri: request.query.redirectUri, prompt: request.query.prompt, maxAge: request.query.maxAge, idTokenHint: request.query.idTokenHint, codeChallenge: request.query.codeChallenge, challengeMethod: request.query.challengeMethod, responseType: request.query.responseType, scope: request.query.scope, requestObject: request.query.requestObject, malformed: request.query.malformed, document: Option_DocumentResponse_None }
    val started = startRequest(submitted, ctx, clock, codeId, requestBindingOf(requestSecret), settings)
    val answered = startResponse(requests.put(rid, started.request), rid, requestSecret, request.requestCookies, ctx, clock, match started.code {
      | Option_Code_Some(_) => Option_AuthorizationCode_Some(authorizationCode)
      | Option_Code_None => Option_AuthorizationCode_None
    }, Option_Refusal_None)
    val response = { setCookie: match request.cookie {
      | Option_BrowserId_Some(_) => Option_BrowserId_None
      | Option_BrowserId_None => Option_BrowserId_Some(browserId)
    }, requestCookie: match answered.requestCookie {
      | Option_RequestCookie_Some(issuedRequestCookie) => Option_RequestBindingId_Some(requestBindingOf(issuedRequestCookie.secret))
      | Option_RequestCookie_None => Option_RequestBindingId_None
    }, removedCookies: answered.removedCookies, request: rid, display: match answered.page {
      | AuthorizationResponse_Interact(page) => Display_Prompted(page)
      | AuthorizationResponse_Complete(_) => Display_CompletionAsked
      | AuthorizationResponse_Redirect(redirect) => match redirect.result {
          | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
          | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
        }
      | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
    } }
    all {
      match request.cookie {
        | Option_BrowserId_Some(_) => true
        | Option_BrowserId_None => ((not(sessions.keys().contains(browserId)) and submissions.keys().forall(earlier => (submissions.get(earlier).browser != browserId))) and renewedCookies.forall(renewal => ((renewal.previous != browserId) and (renewal.renewed != browserId))))
      },
      match started.request.state {
        | RequestState_Pending(_) => true
        | RequestState_Issued(_) => true
        | RequestState_Failed(_) => false
      },
      submissions' = submissions.put(rid, submitted),
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          issuances' = issuances.union(Set(issuanceOf(rid, submitted.browser, Option_RequestBindingId_Some(started.request.binding), code, codeId, if (sessions.keys().contains(submitted.browser)) sessions.get(submitted.browser) else Map(), clock, Option_Authentication_None))),
          attackerRequestIds.contains(response.request),
          attackerKnownRequestCookies' = match response.requestCookie {
            | Option_RequestBindingId_Some(issuedRequestCookie) => attackerKnownRequestCookies.put(response.request, issuedRequestCookie)
            | Option_RequestBindingId_None => attackerKnownRequestCookies
          },
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          clock' = clock,
          settings' = settings,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
        }
        | Option_Code_None => all {
          attackerRequestIds.contains(response.request),
          attackerKnownRequestCookies' = match response.requestCookie {
            | Option_RequestBindingId_Some(issuedRequestCookie) => attackerKnownRequestCookies.put(response.request, issuedRequestCookie)
            | Option_RequestBindingId_None => attackerKnownRequestCookies
          },
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
        }
      },
    }
  }
  
  // 攻撃者が、自分が始めたリクエストに、攻撃者のアカウントのログインを送信する
  action loginAsAttacker = {
    nondet startedRequest = attackerKnownRequestCookies.keys().oneOf()
    nondet cookie = attackerKnownCookies.oneOf()
    nondet account = attackerAccounts.oneOf()
    val request = { cookie: cookie, requestCookie: Option_RequestBindingId_Some(attackerKnownRequestCookies.get(startedRequest)), request: startedRequest, account: account }
    nondet renewal = loginSecretsOfRenewals.keys().filter(index => (index == renewedCookies.size())).oneOf()
    val browserSecret = loginSecretsOfRenewals.get(renewal)
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val renewed = browserIdOf(browserSecret)
    val outcome = loginAccount(req, request.requestCookie, request.account, ctx, clock)
    val signedIn = match outcome {
      | Result_Advance_Refusal_Ok(advance) => signInResponse(Option_AuthRequest_Some(advance.request), request.requestCookie, advance.context, advance.context.session, request.account, browserSecret, clock, Option_Refusal_None)
      | Result_Advance_Refusal_Err(refusal) => signInResponse(Option_AuthRequest_Some(req), request.requestCookie, ctx, { accounts: accounts, session: if (sessions.keys().contains(renewed)) sessions.get(renewed) else Map(), consents: consents }.session, request.account, browserSecret, clock, Option_Refusal_Some(refusal))
    }
    val response = { setCookie: match signedIn.loginCookie {
      | Option_BrowserSecret_Some(issuedLoginCookie) => Option_BrowserId_Some(browserIdOf(issuedLoginCookie))
      | Option_BrowserSecret_None => Option_BrowserId_None
    }, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match signedIn.page {
      | AuthorizationResponse_Interact(page) => Display_Prompted(page)
      | AuthorizationResponse_Complete(_) => Display_CompletionAsked
      | AuthorizationResponse_Redirect(redirect) => match redirect.result {
          | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
          | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
        }
      | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
    } }
    all {
      match outcome {
        | Result_Advance_Refusal_Ok(advance) => all {
          match advance.request.state {
            | RequestState_Pending(_) => true
            | RequestState_Issued(_) => true
            | RequestState_Failed(_) => false
          },
          renewable(request.cookie, renewed, sessions),
          requests' = requests.put(request.request, advance.request),
          sessions' = renewSessions(sessions, request.cookie, renewed, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          renewedCookies' = renewedCookies.union(Set({ previous: request.cookie, renewed: renewed })),
          attackerKnownCookies' = attackerKnownCookies.union(match response.setCookie {
            | Option_BrowserId_Some(issuedCookie) => Set(issuedCookie)
            | Option_BrowserId_None => Set()
          }),
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
        | Result_Advance_Refusal_Err(_) => all {
          attackerKnownCookies' = attackerKnownCookies.union(match response.setCookie {
            | Option_BrowserId_Some(issuedCookie) => Set(issuedCookie)
            | Option_BrowserId_None => Set()
          }),
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
      },
    }
  }
  
  // 攻撃者が、自分が始めたリクエストに、知っているアカウント識別子の選択を送信する
  action selectAsAttacker = {
    nondet startedRequest = attackerKnownRequestCookies.keys().oneOf()
    nondet cookie = attackerKnownCookies.oneOf()
    nondet account = attackerKnownAccounts.oneOf()
    val request = { cookie: cookie, requestCookie: Option_RequestBindingId_Some(attackerKnownRequestCookies.get(startedRequest)), request: startedRequest, account: account }
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val outcome = selectAccount(req, request.requestCookie, request.account, ctx, clock)
    val response = { setCookie: Option_BrowserId_None, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match outcome {
      | Result_Advance_Refusal_Ok(advance) => match authorizationResponse({ request: Option_AuthRequest_Some(advance.request), presented: request.requestCookie, context: advance.context, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
      | Result_Advance_Refusal_Err(refusal) => match authorizationResponse({ request: Option_AuthRequest_Some(req), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_Some(refusal) }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
    } }
    all {
      match outcome {
        | Result_Advance_Refusal_Ok(advance) => all {
          match advance.request.state {
            | RequestState_Pending(_) => true
            | RequestState_Issued(_) => true
            | RequestState_Failed(_) => false
          },
          requests' = requests.put(request.request, advance.request),
          sessions' = sessions.put(request.cookie, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
        | Result_Advance_Refusal_Err(_) => all {
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
      },
    }
  }
  
  // 攻撃者が、自分が始めたリクエストに、知っているアカウント識別子の同意を送信する
  action consentAsAttacker = {
    nondet startedRequest = attackerKnownRequestCookies.keys().oneOf()
    nondet cookie = attackerKnownCookies.oneOf()
    nondet account = attackerKnownAccounts.oneOf()
    val request = { cookie: cookie, requestCookie: Option_RequestBindingId_Some(attackerKnownRequestCookies.get(startedRequest)), request: startedRequest, account: account }
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val outcome = giveConsent(req, request.requestCookie, request.account, ctx, clock)
    val response = { setCookie: Option_BrowserId_None, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match outcome {
      | Result_Advance_Refusal_Ok(advance) => match authorizationResponse({ request: Option_AuthRequest_Some(advance.request), presented: request.requestCookie, context: advance.context, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
      | Result_Advance_Refusal_Err(refusal) => match authorizationResponse({ request: Option_AuthRequest_Some(req), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_Some(refusal) }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
    } }
    all {
      match outcome {
        | Result_Advance_Refusal_Ok(advance) => all {
          match advance.request.state {
            | RequestState_Pending(_) => true
            | RequestState_Issued(_) => true
            | RequestState_Failed(_) => false
          },
          requests' = requests.put(request.request, advance.request),
          sessions' = sessions.put(request.cookie, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
        | Result_Advance_Refusal_Err(_) => all {
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
      },
    }
  }
  
  // 攻撃者が、自分が始めたリクエストに、発行の完了を送信する
  action completeAsAttacker = {
    nondet startedRequest = attackerKnownRequestCookies.keys().oneOf()
    nondet cookie = attackerKnownCookies.oneOf()
    val request = { cookie: cookie, requestCookie: Option_RequestBindingId_Some(attackerKnownRequestCookies.get(startedRequest)), request: startedRequest }
    nondet authorizationCode = codeValues.oneOf()
    val codeId = codeIdOf(authorizationCode)
    val req = requests.get(request.request)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }
    val completion = completeRequest(req, request.requestCookie, ctx, clock, codeId)
    val response = { setCookie: Option_BrowserId_None, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match completion {
      | Result_Started_Refusal_Ok(completed) => match authorizationResponse({ request: Option_AuthRequest_Some(completed.request), presented: request.requestCookie, context: ctx, now: clock, issued: match completed.code {
          | Option_Code_Some(_) => Option_AuthorizationCode_Some(authorizationCode)
          | Option_Code_None => Option_AuthorizationCode_None
        }, refusal: Option_Refusal_None }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
      | Result_Started_Refusal_Err(refusal) => match authorizationResponse({ request: Option_AuthRequest_Some(req), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_Some(refusal) }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
    } }
    all {
      match completion {
        | Result_Started_Refusal_Ok(completed) => all {
          match completed.code {
            | Option_Code_Some(code) => all {
              not(codes.keys().contains(codeId)),
              requests' = requests.put(request.request, completed.request),
              codes' = codes.put(codeId, code),
              issuances' = issuances.union(Set(issuanceOf(request.request, request.cookie, request.requestCookie, code, codeId, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock, authenticatedOf(req.state)))),
              attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
                | Display_Prompted(shownPage) => match shownPage.screen {
                    | Screen_Create => Set()
                    | Screen_SelectAccount(listed) => listed
                    | Screen_Login(loginTarget) => match loginTarget {
                        | LoginTarget_AnyAccount => Set()
                        | LoginTarget_Suggested(suggested) => Set(suggested)
                        | LoginTarget_Required(required) => Set(required)
                      }
                    | Screen_Consent(consentScreen) => match consentScreen.account {
                        | Option_AccountId_Some(consenting) => Set(consenting)
                        | Option_AccountId_None => Set()
                      }
                  }
                | Display_CompletionAsked => Set()
                | Display_CodeDelivered => Set()
                | Display_ErrorDelivered => Set()
                | Display_ErrorShown(_) => Set()
              }),
              attackerReceivedPages' = match response.display {
                | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
                | Display_CompletionAsked => attackerReceivedPages
                | Display_CodeDelivered => attackerReceivedPages
                | Display_ErrorDelivered => attackerReceivedPages
                | Display_ErrorShown(_) => attackerReceivedPages
              },
              attackerCodeReceivedRequests' = match response.display {
                | Display_Prompted(_) => attackerCodeReceivedRequests
                | Display_CompletionAsked => attackerCodeReceivedRequests
                | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
                | Display_ErrorDelivered => attackerCodeReceivedRequests
                | Display_ErrorShown(_) => attackerCodeReceivedRequests
              },
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              clock' = clock,
              settings' = settings,
              submissions' = submissions,
              renewedCookies' = renewedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
            }
            | Option_Code_None => all {
              false,
              attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
                | Display_Prompted(shownPage) => match shownPage.screen {
                    | Screen_Create => Set()
                    | Screen_SelectAccount(listed) => listed
                    | Screen_Login(loginTarget) => match loginTarget {
                        | LoginTarget_AnyAccount => Set()
                        | LoginTarget_Suggested(suggested) => Set(suggested)
                        | LoginTarget_Required(required) => Set(required)
                      }
                    | Screen_Consent(consentScreen) => match consentScreen.account {
                        | Option_AccountId_Some(consenting) => Set(consenting)
                        | Option_AccountId_None => Set()
                      }
                  }
                | Display_CompletionAsked => Set()
                | Display_CodeDelivered => Set()
                | Display_ErrorDelivered => Set()
                | Display_ErrorShown(_) => Set()
              }),
              attackerReceivedPages' = match response.display {
                | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
                | Display_CompletionAsked => attackerReceivedPages
                | Display_CodeDelivered => attackerReceivedPages
                | Display_ErrorDelivered => attackerReceivedPages
                | Display_ErrorShown(_) => attackerReceivedPages
              },
              attackerCodeReceivedRequests' = match response.display {
                | Display_Prompted(_) => attackerCodeReceivedRequests
                | Display_CompletionAsked => attackerCodeReceivedRequests
                | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
                | Display_ErrorDelivered => attackerCodeReceivedRequests
                | Display_ErrorShown(_) => attackerCodeReceivedRequests
              },
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              clock' = clock,
              issuances' = issuances,
              settings' = settings,
              submissions' = submissions,
              renewedCookies' = renewedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
            }
          },
        }
        | Result_Started_Refusal_Err(_) => all {
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
      },
    }
  }
  
  // 攻撃者が、自分が始めたリクエストの取り消しを送信する
  action cancelAsAttacker = {
    nondet startedRequest = attackerKnownRequestCookies.keys().oneOf()
    nondet cookie = attackerKnownCookies.oneOf()
    val request = { cookie: cookie, requestCookie: Option_RequestBindingId_Some(attackerKnownRequestCookies.get(startedRequest)), request: startedRequest }
    val req = requests.get(request.request)
    val cancelled = cancelRequest(req, request.requestCookie, clock)
    val response = { setCookie: Option_BrowserId_None, requestCookie: Option_RequestBindingId_None, removedCookies: Set(), request: request.request, display: match cancelled {
      | Result_AuthRequest_Refusal_Ok(failed) => match authorizationResponse({ request: Option_AuthRequest_Some(failed), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
      | Result_AuthRequest_Refusal_Err(refusal) => match authorizationResponse({ request: Option_AuthRequest_Some(req), presented: request.requestCookie, context: { accounts: accounts, session: if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_Some(refusal) }) {
          | AuthorizationResponse_Interact(page) => Display_Prompted(page)
          | AuthorizationResponse_Complete(_) => Display_CompletionAsked
          | AuthorizationResponse_Redirect(redirect) => match redirect.result {
              | AuthorizationResult_CodeIssued(_) => Display_CodeDelivered
              | AuthorizationResult_ErrorReturned(_) => Display_ErrorDelivered
            }
          | AuthorizationResponse_ShowError(errorPage) => Display_ErrorShown(errorPage.reason)
        }
    } }
    all {
      match cancelled {
        | Result_AuthRequest_Refusal_Ok(failedRequest) => all {
          requests' = requests.put(request.request, failedRequest),
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
        | Result_AuthRequest_Refusal_Err(_) => all {
          attackerKnownAccounts' = attackerKnownAccounts.union(match response.display {
            | Display_Prompted(shownPage) => match shownPage.screen {
                | Screen_Create => Set()
                | Screen_SelectAccount(listed) => listed
                | Screen_Login(loginTarget) => match loginTarget {
                    | LoginTarget_AnyAccount => Set()
                    | LoginTarget_Suggested(suggested) => Set(suggested)
                    | LoginTarget_Required(required) => Set(required)
                  }
                | Screen_Consent(consentScreen) => match consentScreen.account {
                    | Option_AccountId_Some(consenting) => Set(consenting)
                    | Option_AccountId_None => Set()
                  }
              }
            | Display_CompletionAsked => Set()
            | Display_CodeDelivered => Set()
            | Display_ErrorDelivered => Set()
            | Display_ErrorShown(_) => Set()
          }),
          attackerReceivedPages' = match response.display {
            | Display_Prompted(receivedPage) => attackerReceivedPages.put(response.request, receivedPage.with("refusal", Option_Refusal_None))
            | Display_CompletionAsked => attackerReceivedPages
            | Display_CodeDelivered => attackerReceivedPages
            | Display_ErrorDelivered => attackerReceivedPages
            | Display_ErrorShown(_) => attackerReceivedPages
          },
          attackerCodeReceivedRequests' = match response.display {
            | Display_Prompted(_) => attackerCodeReceivedRequests
            | Display_CompletionAsked => attackerCodeReceivedRequests
            | Display_CodeDelivered => attackerCodeReceivedRequests.union(Set(response.request))
            | Display_ErrorDelivered => attackerCodeReceivedRequests
            | Display_ErrorShown(_) => attackerCodeReceivedRequests
          },
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          renewedCookies' = renewedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
        }
      },
    }
  }
  
  // 攻撃者が、知っている Cookie を被害者のブラウザに植え付ける
  action plantCookie = {
    nondet planted = attackerKnownCookies.oneOf()
    all {
      browserJar' = Option_BrowserId_Some(planted),
      accounts' = accounts,
      sessions' = sessions,
      consents' = consents,
      requests' = requests,
      codes' = codes,
      clock' = clock,
      issuances' = issuances,
      settings' = settings,
      submissions' = submissions,
      renewedCookies' = renewedCookies,
      browserRequestJar' = browserRequestJar,
      browserTabs' = browserTabs,
      attackerKnownCookies' = attackerKnownCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
    }
  }
  
  // 攻撃者が、自分が始めたリクエストの Cookie を被害者のブラウザに植え付け、そのリクエストの画面を被害者のタブに開かせる
  action plantRequest = {
    nondet plantedRequest = attackerReceivedPages.keys().oneOf()
    nondet luredTab = browserTabs.keys().oneOf()
    all {
      attackerKnownRequestCookies.keys().contains(plantedRequest),
      match browserTabs.get(luredTab) {
        | TabState_Unopened => true
        | TabState_Awaiting(_) => false
        | TabState_Showing(_) => true
        | TabState_Completing(_) => true
        | TabState_Completed => true
        | TabState_Stuck(_) => true
      },
      browserRequestJar' = browserRequestJar.put(plantedRequest, attackerKnownRequestCookies.get(plantedRequest)),
      browserTabs' = browserTabs.put(luredTab, TabState_Showing({ request: plantedRequest, page: attackerReceivedPages.get(plantedRequest) })),
      accounts' = accounts,
      sessions' = sessions,
      consents' = consents,
      requests' = requests,
      codes' = codes,
      clock' = clock,
      issuances' = issuances,
      settings' = settings,
      submissions' = submissions,
      renewedCookies' = renewedCookies,
      browserJar' = browserJar,
      attackerKnownCookies' = attackerKnownCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
    }
  }
  
  action step = any {
    openTab,
    receiveResponse,
    loginTab,
    selectTab,
    consentTab,
    completeTab,
    obtainCookie,
    authorizeWithKnownCookie,
    loginAsAttacker,
    selectAsAttacker,
    consentAsAttacker,
    completeAsAttacker,
    cancelAsAttacker,
    plantCookie,
    plantRequest,
  }
  
  // 制約 session/invariant/consent-required: 必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウント、クライアント、登録内容の出どころの組の同意が記録されている
  //   出典: oauth-cimd/prior-decision/scope OAuth Client ID Metadata Document 10.12 (MUST)
  //   出典: rfc6749/client-impersonation/repeated-requests RFC 6749 10.2 (SHOULD NOT)
  //   出典: saniwa/consent/required-without-record 設計判断
  //   出典: saniwa/client-document/registration-source 設計判断
  val consentRequired = issuances.forall(issuance => requests.get(issuance.request).scopes.forall(scope => consents.contains({ account: issuance.account, client: requests.get(issuance.request).client, source: if (registeredClients.keys().contains(requests.get(issuance.request).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: scope })))
  
  // 制約 session/invariant/attacker-without-victim-code: 攻撃者への応答で認可コードを渡したどのリクエストも、発行先のアカウントは被害者ではない
  //   出典: saniwa/attacker/model 設計判断
  //   出典: saniwa/attacker/planted-cookie 設計判断
  val attackerNeverReceivesVictimCode = attackerCodeReceivedRequests.forall(received => issuances.forall(issuance => ((issuance.request != received) or (issuance.account != "a1"))))
  
  val allInvariants = and {
    consentRequired,
    attackerNeverReceivesVictimCode,
  }
  
  // 攻撃者が、自分のアカウントの認可コードを応答で受け取る
  val reachAttackerReceivesOwnCode = attackerCodeReceivedRequests.exists(received => issuances.exists(issuance => ((issuance.request == received) and attackerAccounts.contains(issuance.account))))
}
