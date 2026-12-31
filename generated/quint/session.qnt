module session {
  type AccountId = str
  type BrowserId = str
  type ClientId = str
  type RequestId = str
  type CodeId = str
  type TokenId = str
  type RedirectUri = str
  type CodeVerifier = str
  type CodeChallenge = str
  type ChallengeMethodParam = str
  type PromptParam = str
  type Duration = int
  type Prompt = | Prompt_None | Prompt_Login | Prompt_Consent | Prompt_SelectAccount | Prompt_Create
  type Operation = | Operation_Create | Operation_SelectAccount | Operation_Login | Operation_Consent
  type RedirectError = | RedirectError_InvalidRequest | RedirectError_LoginRequired | RedirectError_AccountSelectionRequired | RedirectError_ConsentRequired | RedirectError_AccessDenied
  type NoRedirectReason = | NoRedirectReason_UnknownClient | NoRedirectReason_MismatchedRedirectUri
  type PromptError = | PromptError_UnknownValue
  type Refusal = | Refusal_WrongBrowser | Refusal_NotPending | Refusal_NotNextOperation | Refusal_NotLoggedIn | Refusal_UnknownAccount | Refusal_AlreadyRegistered | Refusal_AccountMismatch
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type ExchangeError = | ExchangeError_InvalidGrant | ExchangeError_CodeReplayed
  type CodeState = | CodeState_Issued | CodeState_Used(TokenId)
  type TokenState = | TokenState_Active | TokenState_Revoked
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type RequestState = | RequestState_Pending(PendingState) | RequestState_Issued(CodeId) | RequestState_Failed(Failure)
  type Consent = { account: AccountId, client: ClientId }
  type AuthRequest = { browser: BrowserId, client: ClientId, redirectUri: RedirectUri, prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, codeChallengeMethod: Option_ChallengeMethodParam, pkce: Option_Pkce, state: RequestState }
  type StartParams = { browser: BrowserId, client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, codeChallengeMethod: Option_ChallengeMethodParam }
  type Code = { account: AccountId, client: ClientId, redirectUri: RedirectUri, pkce: Option_Pkce, authTime: int, expiresAt: int, state: CodeState }
  type Token = { code: CodeId, account: AccountId, client: ClientId, state: TokenState }
  type Context = { accounts: Set[AccountId], session: (AccountId -> int), consents: Set[Consent] }
  type Advance = { context: Context, request: AuthRequest }
  type Started = { request: AuthRequest, code: Option_Code }
  type Granted = { code: Code, token: Token }
  type ExchangeInput = { redirectUri: RedirectUri, verifier: Option_CodeVerifier }
  type Decision = | Decision_NeedsOperation(Operation) | Decision_Ready(AccountId)
  type Authorization = | Authorization_Waiting(PendingState) | Authorization_Granted(Code) | Authorization_Rejected(Failure)
  type Event = { kind: Operation, request: RequestId, browser: BrowserId, account: AccountId, replacedExpired: bool }
  type Cancellation = { request: RequestId, browser: BrowserId }
  type Issuance = { request: RequestId, account: AccountId, code: CodeId, authTime: int, at: int, hadSession: bool, authenticatedAt: Option_Int }
  type Grant = { code: CodeId, token: TokenId, client: ClientId, redirectUri: RedirectUri, verifier: Option_CodeVerifier, presentation: Presentation, at: int }
  type ClientType = | ClientType_Confidential | ClientType_Public
  type ClientAuthMethod = | ClientAuthMethod_ClientSecretBasic | ClientAuthMethod_ClientSecretPost | ClientAuthMethod_ClientSecretJwt | ClientAuthMethod_PrivateKeyJwt | ClientAuthMethod_None
  type PresentedMethod = | PresentedMethod_ClientSecretBasic | PresentedMethod_ClientSecretPost | PresentedMethod_ClientSecretJwt | PresentedMethod_PrivateKeyJwt
  type CredentialCheck = | CredentialCheck_Verified | CredentialCheck_Rejected
  type ClientAuthError = | ClientAuthError_UnknownClient | ClientAuthError_CredentialsMissing | ClientAuthError_MultipleMethods | ClientAuthError_MethodMismatch | ClientAuthError_CredentialRejected
  type ChallengeMethod = | ChallengeMethod_S256
  type PkceError = | PkceError_UnsupportedMethod | PkceError_MethodWithoutChallenge | PkceError_ChallengeRequired
  type Pkce = { challenge: CodeChallenge, method: ChallengeMethod }
  type Presented = { method: PresentedMethod, check: CredentialCheck }
  type Presentation = | Presentation_Absent | Presentation_Single(Presented) | Presentation_Multiple
  type AuthenticatedClient = { client: ClientId, method: PresentedMethod }
  type ClientIdentity = | ClientIdentity_Authenticated(AuthenticatedClient) | ClientIdentity_Identified(ClientId)
  type Rejection = { code: CodeId, client: ClientId, codeState: CodeState }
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
  type ClientRegistration = { applicationType: Option_ApplicationType, clientType: ClientType, tokenEndpointAuthMethod: Option_ClientAuthMethod, redirectUris: Set[RedirectUri] }
  type RegistrationRule = | RegistrationRule_RedirectUrisPresent | RegistrationRule_UriInterpretable | RegistrationRule_NoFragment | RegistrationRule_NoUserinfo | RegistrationRule_WebNoHttp | RegistrationRule_WebNoCustomScheme | RegistrationRule_NativeHttpLoopbackOnly | RegistrationRule_NativeSchemeHasPeriod | RegistrationRule_NativeLocalhostWarned | RegistrationRule_PublicClientNoAuthentication | RegistrationRule_ConfidentialClientAuthenticates | RegistrationRule_NativeClientIsPublic | RegistrationRule_ClientSecretPostWarned | RegistrationRule_SymmetricSecretWarned
  type RegistrationFindings = { violations: Set[RegistrationRule], warnings: Set[RegistrationRule], unevaluated: Set[RegistrationRule] }
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_ApplicationType = | Option_ApplicationType_Some(ApplicationType) | Option_ApplicationType_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_ChallengeMethodParam = | Option_ChallengeMethodParam_Some(ChallengeMethodParam) | Option_ChallengeMethodParam_None
  type Option_ClientAuthMethod = | Option_ClientAuthMethod_Some(ClientAuthMethod) | Option_ClientAuthMethod_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_CodeChallenge = | Option_CodeChallenge_Some(CodeChallenge) | Option_CodeChallenge_None
  type Option_CodeVerifier = | Option_CodeVerifier_Some(CodeVerifier) | Option_CodeVerifier_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_Int = | Option_Int_Some(int) | Option_Int_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Option_Pkce = | Option_Pkce_Some(Pkce) | Option_Pkce_None
  type Option_Rejection = | Option_Rejection_Some(Rejection) | Option_Rejection_None
  type Option_UriFragment = | Option_UriFragment_Some(UriFragment) | Option_UriFragment_None
  type Option_UriPort = | Option_UriPort_Some(UriPort) | Option_UriPort_None
  type Option_UriQuery = | Option_UriQuery_Some(UriQuery) | Option_UriQuery_None
  type Option_UriUserinfo = | Option_UriUserinfo_Some(UriUserinfo) | Option_UriUserinfo_None
  type Result_Advance_Refusal = | Result_Advance_Refusal_Ok(Advance) | Result_Advance_Refusal_Err(Refusal)
  type Result_AuthRequest_Refusal = | Result_AuthRequest_Refusal_Ok(AuthRequest) | Result_AuthRequest_Refusal_Err(Refusal)
  type Result_ClientIdentity_ClientAuthError = | Result_ClientIdentity_ClientAuthError_Ok(ClientIdentity) | Result_ClientIdentity_ClientAuthError_Err(ClientAuthError)
  type Result_Granted_ExchangeError = | Result_Granted_ExchangeError_Ok(Granted) | Result_Granted_ExchangeError_Err(ExchangeError)
  type Result_Option_Pkce_PkceError = | Result_Option_Pkce_PkceError_Ok(Option_Pkce) | Result_Option_Pkce_PkceError_Err(PkceError)
  type Result_PendingState_Refusal = | Result_PendingState_Refusal_Ok(PendingState) | Result_PendingState_Refusal_Err(Refusal)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  type Result_Started_Refusal = | Result_Started_Refusal_Ok(Started) | Result_Started_Refusal_Err(Refusal)
  type Result_UriParts_UriError = | Result_UriParts_UriError_Ok(UriParts) | Result_UriParts_UriError_Err(UriError)
  pure val codeLifetime: Duration = 2
  pure val registeredClients: (ClientId -> ClientRegistration) = Map(("c1", { applicationType: Option_ApplicationType_None, clientType: ClientType_Confidential, tokenEndpointAuthMethod: Option_ClientAuthMethod_None, redirectUris: Set("uri_callback") }), ("c2", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), clientType: ClientType_Public, tokenEndpointAuthMethod: Option_ClientAuthMethod_Some(ClientAuthMethod_None), redirectUris: Set("uri_callback_slash") }), ("c3", { applicationType: Option_ApplicationType_Some(ApplicationType_Native), clientType: ClientType_Public, tokenEndpointAuthMethod: Option_ClientAuthMethod_Some(ClientAuthMethod_None), redirectUris: Set("uri_custom", "uri_loopback", "uri_web_loopback") }), ("c4", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), clientType: ClientType_Confidential, tokenEndpointAuthMethod: Option_ClientAuthMethod_Some(ClientAuthMethod_PrivateKeyJwt), redirectUris: Set("uri_web_loopback") }))
  pure val loopbackHosts: Set[UriHost] = Set("host_v4", "host_v6", "host_localhost")
  pure val initialPending: PendingState = { selected: Option_AccountId_None, done: Set(), authenticated: Option_Authentication_None }
  pure val accountIds: Set[AccountId] = Set("a1", "a2")
  pure val browserIds: Set[BrowserId] = Set("b1", "b2")
  pure val clientCandidates: Set[ClientId] = Set("c1", "c2", "cx", "c3", "c4")
  pure val requestIds: Set[RequestId] = Set("q1", "q2")
  pure val codeIds: Set[CodeId] = Set("k1", "k2")
  pure val tokenIds: Set[TokenId] = Set("t1", "t2", "t3")
  pure val maxTime: int = 3
  pure val maxAgeChoices: Set[Option_Duration] = Set(Option_Duration_None, Option_Duration_Some(0), Option_Duration_Some(1))
  pure val hintChoices: Set[Option_AccountId] = Set(Option_AccountId_None, Option_AccountId_Some("a1"), Option_AccountId_Some("a2"))
  pure val uriChoices: Set[RedirectUri] = Set("uri_callback", "uri_callback_slash", "uri_attacker", "uri_http", "uri_custom", "uri_loopback", "uri_loopback_port", "uri_loopback_path", "uri_loopback_host", "uri_web_loopback", "uri_web_loopback_port")
  pure val promptChoices: Set[PromptParam] = Set("prompt_empty", "prompt_none", "prompt_login", "prompt_consent", "prompt_select_account", "prompt_create", "prompt_none_login", "prompt_create_login", "prompt_login_consent", "prompt_select_account_login", "prompt_select_account_login_consent", "prompt_unknown", "prompt_double_space", "prompt_upper")
  pure val verifierChoices: Set[CodeVerifier] = Set("verifier_rfc", "verifier_a", "verifier_b")
  pure val scenarioChoices: Set[int] = Set(0, 1, 2, 3, 4, 5)
  pure val confidentialPkceRequired: bool = true
  pure val challengeProvidedChoices: Set[bool] = Set(true, false)
  pure val challengeMethodChoices: Set[Option_ChallengeMethodParam] = Set(Option_ChallengeMethodParam_Some("method_s256"), Option_ChallengeMethodParam_Some("method_plain"), Option_ChallengeMethodParam_Some("method_unknown"), Option_ChallengeMethodParam_None)
  pure val verifierGivenChoices: Set[bool] = Set(true, false)
  pure val presentationChoices: Set[Presentation] = Set(Presentation_Absent, Presentation_Single({ method: PresentedMethod_ClientSecretBasic, check: CredentialCheck_Verified }), Presentation_Single({ method: PresentedMethod_ClientSecretBasic, check: CredentialCheck_Rejected }), Presentation_Single({ method: PresentedMethod_ClientSecretPost, check: CredentialCheck_Verified }), Presentation_Single({ method: PresentedMethod_ClientSecretPost, check: CredentialCheck_Rejected }), Presentation_Single({ method: PresentedMethod_ClientSecretJwt, check: CredentialCheck_Verified }), Presentation_Single({ method: PresentedMethod_PrivateKeyJwt, check: CredentialCheck_Verified }), Presentation_Single({ method: PresentedMethod_PrivateKeyJwt, check: CredentialCheck_Rejected }), Presentation_Multiple)
  
  // S256 の code_challenge を code_verifier から計算する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def s256Challenge(verifier: CodeVerifier): CodeChallenge = if ((verifier == "verifier_rfc")) "challenge_rfc" else if ((verifier == "verifier_a")) "challenge_a" else "challenge_b"
  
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
  pure def parseRedirectUri(uri: RedirectUri): Result_UriParts_UriError = if ((uri == "uri_callback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_callback_slash")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", port: Option_UriPort_None, path: "path_callback_slash", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_attacker")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_attacker", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_http")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_custom")) Result_UriParts_UriError_Ok({ scheme: "scheme_custom", hasAuthority: false, userinfo: Option_UriUserinfo_None, host: "host_none", port: Option_UriPort_None, path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_8080"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_9090"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_path")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_8080"), path: "path_other", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_host")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_localhost", port: Option_UriPort_Some("port_8080"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_8443"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", port: Option_UriPort_Some("port_9443"), path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else Result_UriParts_UriError_Err(UriError_Unparseable)
  
  // スキームをピリオドで区切った要素の数を返す
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def schemeLabelCount(scheme: UriScheme): int = if ((scheme == "scheme_custom")) 3 else if (((scheme == "scheme_https") or (scheme == "scheme_http"))) 1 else 0
  
  // ホストをピリオドで区切った最後の要素が localhost か判定する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/redirect-uri/localhost-name: ホストの最後の要素が localhost である
  //   出典: rfc8252/loopback/localhost-discouraged RFC 8252 8.3 (NOT RECOMMENDED)
  //   出典: saniwa/redirect-uri/localhost-names-warned 設計判断
  pure def isLocalhostName(host: UriHost): bool = (host == "host_localhost")
  
  // 登録内容の application_type を返す。省略されていれば web とする
  // 制約 session/registration/application-type-default: application_type が省略されていれば web とする
  //   出典: oidc-dcr/application-type/default-web OpenID Connect Dynamic Client Registration 1.0 2 (語なし)
  //   出典: saniwa/client/application-type-not-client-type 設計判断
  pure def effectiveApplicationType(declared: Option_ApplicationType): ApplicationType = match declared {
    | Option_ApplicationType_Some(declaredType) => declaredType
    | Option_ApplicationType_None => ApplicationType_Web
  }
  
  // 登録内容のトークンエンドポイントの認証方法を返す。省略されていれば client_secret_basic とする
  // 制約 session/registration/auth-method-default: 認証方法が省略されていれば client_secret_basic とする
  //   出典: oidc-core/client-auth/default-basic OpenID Connect Core 1.0 9 (語なし)
  //   出典: oidc-dcr/token-endpoint-auth-method/default-basic OpenID Connect Dynamic Client Registration 1.0 2 (語なし)
  //   出典: oidc-dcr/token-endpoint-auth-method/optional OpenID Connect Dynamic Client Registration 1.0 2 (OPTIONAL)
  //   出典: saniwa/client-auth/five-methods 設計判断
  pure def effectiveAuthMethod(declared: Option_ClientAuthMethod): ClientAuthMethod = match declared {
    | Option_ClientAuthMethod_Some(declaredMethod) => declaredMethod
    | Option_ClientAuthMethod_None => ClientAuthMethod_ClientSecretBasic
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
  pure def mergeFindings(left: RegistrationFindings, right: RegistrationFindings): RegistrationFindings = { violations: left.violations.union(right.violations), warnings: left.warnings.union(right.warnings), unevaluated: left.unevaluated.union(right.unevaluated) }
  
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
  // 制約 session/registration/native-localhost-warned: ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す
  //   出典: rfc8252/loopback/localhost-discouraged RFC 8252 8.3 (NOT RECOMMENDED)
  //   出典: saniwa/redirect-uri/localhost-allowed-with-warning 設計判断
  //   出典: saniwa/redirect-uri/localhost-names-warned 設計判断
  pure def redirectUriFindings(applicationType: ApplicationType, uri: RedirectUri): RegistrationFindings = match parseRedirectUri(uri) {
    | Result_UriParts_UriError_Ok(parts) => { violations: (if ((parts.fragment == Option_UriFragment_None)) Set() else Set(RegistrationRule_NoFragment)).union(if ((parts.userinfo == Option_UriUserinfo_None)) Set() else Set(RegistrationRule_NoUserinfo)).union(if (((applicationType == ApplicationType_Web) implies (parts.scheme != "scheme_http"))) Set() else Set(RegistrationRule_WebNoHttp)).union(if (((applicationType == ApplicationType_Web) implies ((parts.scheme == "scheme_https") or (parts.scheme == "scheme_http")))) Set() else Set(RegistrationRule_WebNoCustomScheme)).union(if (((applicationType == ApplicationType_Native) implies ((parts.scheme != "scheme_http") or loopbackHosts.contains(parts.host)))) Set() else Set(RegistrationRule_NativeHttpLoopbackOnly)).union(if (((applicationType == ApplicationType_Native) implies (((parts.scheme == "scheme_https") or (parts.scheme == "scheme_http")) or (schemeLabelCount(parts.scheme) > 1)))) Set() else Set(RegistrationRule_NativeSchemeHasPeriod)), warnings: if (((applicationType == ApplicationType_Native) implies not(isLocalhostName(parts.host)))) Set() else Set(RegistrationRule_NativeLocalhostWarned), unevaluated: Set() }
    | Result_UriParts_UriError_Err(_) => { violations: Set(RegistrationRule_UriInterpretable), warnings: Set(), unevaluated: Set(RegistrationRule_NoFragment).union(Set(RegistrationRule_NoUserinfo)).union(if ((applicationType == ApplicationType_Web)) Set(RegistrationRule_WebNoHttp) else Set()).union(if ((applicationType == ApplicationType_Web)) Set(RegistrationRule_WebNoCustomScheme) else Set()).union(if ((applicationType == ApplicationType_Native)) Set(RegistrationRule_NativeHttpLoopbackOnly) else Set()).union(if ((applicationType == ApplicationType_Native)) Set(RegistrationRule_NativeSchemeHasPeriod) else Set()).union(if ((applicationType == ApplicationType_Native)) Set(RegistrationRule_NativeLocalhostWarned) else Set()) }
  }
  
  // クライアントの登録内容から、反する規則を、違反と警告と評価できない規則に分けて集める。違反が空なら適合とする
  // 制約 session/registration/redirect-uris-present: redirect_uri を1つ以上登録する
  //   出典: oidc-dcr/redirect-uris/required OpenID Connect Dynamic Client Registration 1.0 2 (REQUIRED)
  // 制約 session/registration/public-client-no-authentication: 公開クライアントのトークンエンドポイントの認証方法は none である
  //   出典: rfc6749/client-auth/public-no-rely RFC 6749 2.3 (MUST NOT)
  //   出典: oidc-core/client-auth/none OpenID Connect Core 1.0 9 (語なし)
  //   出典: rfc6749/client-type/public RFC 6749 2.1 (語なし)
  //   出典: saniwa/client-auth/public-none-only 設計判断
  // 制約 session/registration/confidential-client-authenticates: 機密クライアントのトークンエンドポイントの認証方法は none ではない
  //   出典: rfc6749/client-auth/confidential-establish RFC 6749 2.3 (語なし)
  //   出典: rfc6749/client-type/confidential RFC 6749 2.1 (語なし)
  //   出典: rfc9700/client-auth/enforce RFC 9700 2.5 (SHOULD)
  //   出典: oidc-core/token-request/client-must-authenticate OpenID Connect Core 1.0 3.1.3.1 (MUST)
  // 制約 session/registration/native-client-is-public: ネイティブのクライアントは公開クライアントとして登録する
  //   出典: rfc8252/native/registered-as-native RFC 8252 8.4 (MUST)
  //   出典: saniwa/client-auth/native-is-public 設計判断
  // 制約 session/registration/client-secret-post-warned: 認証方法に client_secret_post を選ばない。推奨されないが許す
  //   出典: rfc6749/client-password/body-not-recommended RFC 6749 2.3.1 (NOT RECOMMENDED)
  //   出典: oidc-core/client-auth/client-secret-post OpenID Connect Core 1.0 9 (語なし)
  //   出典: saniwa/client-auth/client-secret-post-warned 設計判断
  // 制約 session/registration/symmetric-secret-warned: 機密クライアントの認証方法に、非対称の暗号を使う private_key_jwt を選ぶ。推奨されるが、共有の秘密を使う方法も許す
  //   出典: rfc9700/client-auth/asymmetric-recommended RFC 9700 2.5 (RECOMMENDED)
  //   出典: saniwa/client-auth/asymmetric-recommended-warned 設計判断
  pure def registrationFindings(registration: ClientRegistration): RegistrationFindings = mergeFindings({ violations: (if ((registration.redirectUris.size() > 0)) Set() else Set(RegistrationRule_RedirectUrisPresent)).union(if (((registration.clientType == ClientType_Public) implies (effectiveAuthMethod(registration.tokenEndpointAuthMethod) == ClientAuthMethod_None))) Set() else Set(RegistrationRule_PublicClientNoAuthentication)).union(if (((registration.clientType == ClientType_Confidential) implies (effectiveAuthMethod(registration.tokenEndpointAuthMethod) != ClientAuthMethod_None))) Set() else Set(RegistrationRule_ConfidentialClientAuthenticates)).union(if (((effectiveApplicationType(registration.applicationType) == ApplicationType_Native) implies (registration.clientType == ClientType_Public))) Set() else Set(RegistrationRule_NativeClientIsPublic)), warnings: (if ((effectiveAuthMethod(registration.tokenEndpointAuthMethod) != ClientAuthMethod_ClientSecretPost)) Set() else Set(RegistrationRule_ClientSecretPostWarned)).union(if ((((registration.clientType == ClientType_Confidential) and (effectiveAuthMethod(registration.tokenEndpointAuthMethod) != ClientAuthMethod_None)) implies (effectiveAuthMethod(registration.tokenEndpointAuthMethod) == ClientAuthMethod_PrivateKeyJwt))) Set() else Set(RegistrationRule_SymmetricSecretWarned)), unevaluated: Set() }, registration.redirectUris.fold({ violations: Set(), warnings: Set(), unevaluated: Set() }, (found, uri) => mergeFindings(found, redirectUriFindings(effectiveApplicationType(registration.applicationType), uri))))
  
  // client_id と redirect_uri が登録済みか検証し、不正ならリダイレクトしない失敗の理由を返す
  // 制約 session/destination/known-client: client_id が登録済みでなければ、リダイレクトしない
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  // 制約 session/destination/registered-uri: redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/redirect-uri/exact-match OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  pure def checkDestination(client: ClientId, uri: RedirectUri): Option_NoRedirectReason = if (not(registeredClients.keys().contains(client))) Option_NoRedirectReason_Some(NoRedirectReason_UnknownClient) else if (registeredClients.get(client).redirectUris.exists(registered => redirectUriMatches(effectiveApplicationType(registeredClients.get(client).applicationType), registered, uri))) Option_NoRedirectReason_None else Option_NoRedirectReason_Some(NoRedirectReason_MismatchedRedirectUri)
  
  // クライアントの種別と方針から、認可リクエストに PKCE を必須とするか判定する
  // 制約 session/pkce/public-required: 公開クライアントの認可リクエストには PKCE を必須とする
  //   出典: rfc9700/pkce/public-clients-must RFC 9700 2.1.1 (MUST)
  // 制約 session/pkce/confidential-policy: 機密クライアントの認可リクエストに PKCE を必須とするかは、方針の定数が決める
  //   出典: rfc9700/pkce/confidential-recommended RFC 9700 2.1.1 (RECOMMENDED)
  //   出典: rfc7636/compatibility/accept-non-pkce RFC 7636 5 (MAY)
  //   出典: saniwa/pkce/confidential-default-required 設計判断
  pure def pkceRequiredFor(clientType: ClientType, confidentialRequired: bool): bool = if ((clientType == ClientType_Public)) true else confidentialRequired
  
  // 認可リクエストの code_challenge と code_challenge_method を検証し、保持する PKCE の値を返す。S256 だけを受け付ける
  // 制約 session/pkce/method-omitted: code_challenge_method が省略されたリクエストは、既定の plain として拒否する
  //   出典: rfc7636/code-challenge-method/default RFC 7636 4.3 (OPTIONAL)
  //   出典: rfc7636/code-challenge-method/unsupported-error RFC 7636 4.4.1 (MUST)
  //   出典: saniwa/pkce/s256-only 設計判断
  // 制約 session/pkce/method-s256: code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する
  //   出典: rfc9700/pkce/server-support RFC 9700 2.1.1 (MUST)
  //   出典: rfc7636/code-challenge-method/s256-mandatory RFC 7636 7.2 (語なし)
  //   出典: rfc7636/code-challenge-method/plain-should-not RFC 7636 7.2 (SHOULD NOT)
  //   出典: rfc7636/code-challenge-method/plain-permitted RFC 7636 4.2 (語なし)
  //   出典: rfc7636/code-challenge-method/unsupported-error RFC 7636 4.4.1 (MUST)
  //   出典: saniwa/pkce/s256-only 設計判断
  // 制約 session/pkce/method-without-challenge: code_challenge が無いのに code_challenge_method があるリクエストを拒否する
  //   出典: rfc7636/code-challenge/required RFC 7636 4.3 (REQUIRED)
  //   出典: saniwa/pkce/method-needs-challenge 設計判断
  // 制約 session/pkce/challenge-required: PKCE を必須とするクライアントのリクエストに code_challenge が無ければ拒否し、必須でなければ PKCE なしで受け付ける
  //   出典: rfc7636/code-challenge/missing-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc9700/pkce/public-clients-must RFC 9700 2.1.1 (MUST)
  //   出典: rfc7636/compatibility/accept-non-pkce RFC 7636 5 (MAY)
  pure def validatePkce(clientType: ClientType, challenge: Option_CodeChallenge, method: Option_ChallengeMethodParam, confidentialRequired: bool): Result_Option_Pkce_PkceError = match challenge {
    | Option_CodeChallenge_Some(given) => match method {
        | Option_ChallengeMethodParam_Some(named) => if ((named == "method_s256")) Result_Option_Pkce_PkceError_Ok(Option_Pkce_Some({ challenge: given, method: ChallengeMethod_S256 })) else Result_Option_Pkce_PkceError_Err(PkceError_UnsupportedMethod)
        | Option_ChallengeMethodParam_None => Result_Option_Pkce_PkceError_Err(PkceError_UnsupportedMethod)
      }
    | Option_CodeChallenge_None => match method {
        | Option_ChallengeMethodParam_Some(_) => Result_Option_Pkce_PkceError_Err(PkceError_MethodWithoutChallenge)
        | Option_ChallengeMethodParam_None => if (pkceRequiredFor(clientType, confidentialRequired)) Result_Option_Pkce_PkceError_Err(PkceError_ChallengeRequired) else Result_Option_Pkce_PkceError_Ok(Option_Pkce_None)
      }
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
  
  // prompt=create が未実施か判定する
  // 制約 session/prompt-create/pending: prompt=create のリクエスト内の登録が未実施なら、登録を求める
  //   出典: oidc-prompt-create/prompt-create/client-may-request Initiating User Registration via OpenID Connect 1.0 4 (MAY)
  pure def needsCreate(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Create) and not(done.contains(Operation_Create)))
  
  // アカウントの選択が必要か判定する
  // 制約 session/prompt-select-account/pending: prompt=select_account のリクエスト内の選択が未実施で、ログイン済みのアカウントがあるなら、選択を求める
  //   出典: oidc-core/prompt-select-account/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  // 制約 session/prompt-select-account/ambiguous-target: 候補が複数で対象が決まらないなら、prompt が無くても選択を求める
  //   出典: saniwa/account-selection/required-when-ambiguous 設計判断
  //   出典: oidc-core/error-code/account-selection-required OpenID Connect Core 1.0 3.1.2.6 (REQUIRED)
  //   出典: oidc-core/error-code/account-selection-multiple-accounts OpenID Connect Core 1.0 3.1.2.6 (MAY)
  pure def needsSelect(prompts: Set[Prompt], done: Set[Operation], pool: Set[AccountId], loggedIn: Set[AccountId]): bool = (((prompts.contains(Prompt_SelectAccount) and not(done.contains(Operation_SelectAccount))) and (loggedIn.size() > 0)) or (pool.size() > 1))
  
  // prompt=login のリクエスト内の認証が未実施か判定する
  // 制約 session/prompt-login/pending: prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める
  //   出典: oidc-core/authenticate/prompt-login-always OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/prompt-login/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  pure def promptedLogin(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Login) and not(done.contains(Operation_Login)))
  
  // 対象アカウントが開始元のブラウザにログインしていないか判定する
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
  
  // 認証が必要か判定する
  pure def needsLogin(prompts: Set[Prompt], pending: PendingState, target: Option_AccountId, session: (AccountId -> int), maxAge: Option_Duration, now: int): bool = ((promptedLogin(prompts, pending.done) or sessionMissing(target, session.keys())) or authStale(target, session, maxAge, now, pending.authenticated))
  
  // prompt=consent のリクエスト内の同意が未実施か判定する
  // 制約 session/prompt-consent/pending: prompt=consent のリクエスト内の同意が未実施なら、同意を求める
  //   出典: oidc-core/prompt-consent/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  pure def consentPrompted(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Consent) and not(done.contains(Operation_Consent)))
  
  // 対象アカウントとクライアントの組に既存の同意が無いか判定する
  // 制約 session/consent/undetermined-needs-consent: 対象アカウントが決まらなければ、同意が必要とする
  //   出典: saniwa/target/undetermined-needs-login 設計判断
  // 制約 session/consent/missing: 対象アカウントとクライアントの組の同意が無ければ、prompt が無くても同意を求める
  //   出典: saniwa/consent/required-without-record 設計判断
  pure def consentMissing(consents: Set[Consent], target: Option_AccountId, client: ClientId): bool = match target {
    | Option_AccountId_Some(account) => not(consents.contains({ account: account, client: client }))
    | Option_AccountId_None => true
  }
  
  // 同意が必要か判定する
  pure def needsConsent(prompts: Set[Prompt], done: Set[Operation], consents: Set[Consent], target: Option_AccountId, client: ClientId): bool = (consentPrompted(prompts, done) or consentMissing(consents, target, client))
  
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
            if (needsCreate(prompts, done)) Decision_NeedsOperation(Operation_Create) else if (needsSelect(prompts, done, pool, loggedIn)) Decision_NeedsOperation(Operation_SelectAccount) else if (needsLogin(prompts, pending, target, ctx.session, req.maxAge, now)) Decision_NeedsOperation(Operation_Login) else if (needsConsent(prompts, done, ctx.consents, target, req.client)) Decision_NeedsOperation(Operation_Consent) else match target {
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
  
  // アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す
  // 制約 session/auth-time/recorded: 最後の認証の時刻を認可コードに記録する
  //   出典: oidc-core/max-age/auth-time-claim OpenID Connect Core 1.0 3.1.2.1 (MUST)
  pure def authTimeOf(session: (AccountId -> int), account: AccountId, now: int): int = if (session.keys().contains(account)) session.get(account) else now
  
  // 必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする
  // 制約 session/authorize/grant-when-ready: 必要な操作が残っていなければ、コードを発行する
  //   出典: saniwa/authorize/grant-when-ready 設計判断
  // 制約 session/prompt-none/no-waiting: prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する
  //   出典: oidc-core/prompt-none/no-ui OpenID Connect Core 1.0 3.1.2.1 (MUST NOT)
  //   出典: oidc-core/authenticate/prompt-none-error OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/authenticate/prompt-none-no-interaction OpenID Connect Core 1.0 3.1.2.3 (MUST NOT)
  //   出典: oidc-core/prompt-none/error-sentence OpenID Connect Core 1.0 3.1.2.1 (語なし)
  pure def authorize(req: AuthRequest, pending: PendingState, ctx: Context, now: int): Authorization = match nextOperation(req, pending, ctx, now) {
    | Decision_Ready(account) => Authorization_Granted({ account: account, client: req.client, redirectUri: req.redirectUri, pkce: req.pkce, authTime: authTimeOf(ctx.session, account, now), expiresAt: (now + codeLifetime), state: CodeState_Issued })
    | Decision_NeedsOperation(operation) => if (req.prompts.contains(Prompt_None)) Authorization_Rejected(Failure_Redirected(errorFor(operation))) else Authorization_Waiting(pending)
  }
  
  // 認可リクエストを検証して開始する。宛先の誤りはリダイレクトを伴わない失敗にする
  // 制約 session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  // 制約 session/start/prompt-rejected: prompt を分解できなければ、invalid_request の失敗にする
  //   出典: oidc-core/prompt/unknown-value OpenID Connect Core 1.0 3.1.2.1 (MAY)
  //   出典: rfc6749/error-response/invalid-request RFC 6749 4.1.2.1 (語なし)
  //   出典: oidc-core/auth-request/error-response OpenID Connect Core 1.0 3.1.2.2 (MUST)
  //   出典: saniwa/prompt/reject-unknown-value 設計判断
  // 制約 session/start/pkce-rejected: PKCE のパラメーターが不正なら、invalid_request の失敗にする
  //   出典: rfc7636/code-challenge/missing-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc7636/code-challenge-method/unsupported-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc6749/error-response/invalid-request RFC 6749 4.1.2.1 (語なし)
  // 制約 session/start/authorization-outcome: 認可の結果を、リクエストの状態に対応づける
  //   出典: saniwa/request/authorization-outcome 設計判断
  pure def startRequest(params: StartParams, ctx: Context, now: int, codeId: CodeId, confidentialPkceRequired: bool): Started = match checkDestination(params.client, params.redirectUri) {
    | Option_NoRedirectReason_Some(reason) => { request: { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, codeChallengeMethod: params.codeChallengeMethod, pkce: Option_Pkce_None, state: RequestState_Failed(Failure_NotRedirected(reason)) }, code: Option_Code_None }
    | Option_NoRedirectReason_None => match parsePrompt(params.prompt) {
        | Result_Set_Prompt_PromptError_Err(_) => { request: { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, codeChallengeMethod: params.codeChallengeMethod, pkce: Option_Pkce_None, state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None }
        | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, codeChallengeMethod: params.codeChallengeMethod, pkce: Option_Pkce_None, state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None } else match validatePkce(registeredClients.get(params.client).clientType, params.codeChallenge, params.codeChallengeMethod, confidentialPkceRequired) {
            | Result_Option_Pkce_PkceError_Err(_) => { request: { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, codeChallengeMethod: params.codeChallengeMethod, pkce: Option_Pkce_None, state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None }
            | Result_Option_Pkce_PkceError_Ok(pkce) => {
                val base = { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, codeChallengeMethod: params.codeChallengeMethod, pkce: pkce, state: RequestState_Pending(initialPending) }
                match authorize(base, initialPending, ctx, now) {
                  | Authorization_Waiting(pending) => { request: base.with("state", RequestState_Pending(pending)), code: Option_Code_None }
                  | Authorization_Granted(code) => { request: base.with("state", RequestState_Issued(codeId)), code: Option_Code_Some(code) }
                  | Authorization_Rejected(failure) => { request: base.with("state", RequestState_Failed(failure)), code: Option_Code_None }
                }
              }
          }
      }
  }
  
  // 操作したブラウザがリクエストを開始したブラウザか判定する
  // 制約 session/request/same-browser: 操作は、リクエストを開始したブラウザからだけ受け付ける
  //   出典: saniwa/request/same-browser 設計判断
  pure def originMatches(actor: BrowserId, req: AuthRequest): bool = (actor == req.browser)
  
  // 操作を受け付けられるか判定する。開始元のブラウザで、操作待ちで、次に必要な操作と一致するときだけ受け付ける
  // 制約 session/operation/pending-only: 操作は、操作待ちのリクエストだけが受け付ける
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/operation/none-when-ready: 必要な操作が残っていなければ、操作を受け付けない
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/operation/next-only: 次に必要な操作と一致する操作だけを受け付ける
  //   出典: saniwa/operation/order 設計判断
  pure def acceptOperation(req: AuthRequest, actor: BrowserId, ctx: Context, now: int, operation: Operation): Result_PendingState_Refusal = if (not(originMatches(actor, req))) Result_PendingState_Refusal_Err(Refusal_WrongBrowser) else match req.state {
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
  // 制約 session/select-account/logged-in: 選択できるのは、開始元のブラウザにログイン済みのアカウントだけである
  //   出典: oidc-core/prompt-select-account/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  pure def selectAccount(req: AuthRequest, actor: BrowserId, account: AccountId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, actor, ctx, now, Operation_SelectAccount) {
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
  pure def loginAccount(req: AuthRequest, actor: BrowserId, account: AccountId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, actor, ctx, now, Operation_Login) {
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
  
  // 対象アカウントとクライアントの組の同意を、このリクエスト内で与える
  // 制約 session/consent/target-required: 対象アカウントが決まらないうちは、同意を受け付けない
  //   出典: saniwa/operation/order 設計判断
  pure def giveConsent(req: AuthRequest, actor: BrowserId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, actor, ctx, now, Operation_Consent) {
    | Result_PendingState_Refusal_Err(refusal) => Result_Advance_Refusal_Err(refusal)
    | Result_PendingState_Refusal_Ok(pending) => match soleCandidate(candidates(req.idTokenHint, pending.selected, ctx.session.keys())) {
        | Option_AccountId_Some(account) => Result_Advance_Refusal_Ok(settle(req, ctx.with("consents", ctx.consents.union(Set({ account: account, client: req.client }))), account, pending.done.union(Set(Operation_Consent)), pending.authenticated))
        | Option_AccountId_None => Result_Advance_Refusal_Err(Refusal_NotNextOperation)
      }
  }
  
  // アカウントを新規登録し、そのアカウントでログインした状態にする。登録は認証を兼ね、ログインと同じ認証の記録を残す
  // 制約 session/registration/new-account: 登録済みのアカウントは再登録しない
  //   出典: saniwa/prompt-create/no-duplicate-account 設計判断
  pure def registerAccount(req: AuthRequest, actor: BrowserId, account: AccountId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, actor, ctx, now, Operation_Create) {
    | Result_PendingState_Refusal_Err(refusal) => Result_Advance_Refusal_Err(refusal)
    | Result_PendingState_Refusal_Ok(pending) => if (ctx.accounts.contains(account)) Result_Advance_Refusal_Err(Refusal_AlreadyRegistered) else Result_Advance_Refusal_Ok(settle(req, ctx.with("accounts", ctx.accounts.union(Set(account))).with("session", ctx.session.put(account, now)), account, pending.done.union(Set(Operation_Create, Operation_Login)), Option_Authentication_Some({ account: account, at: now })))
  }
  
  // 利用者が操作を取り消す。access_denied で失敗にする
  // 制約 session/cancel/pending-only: 取り消せるのは、操作待ちのリクエストだけである
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/cancel/access-denied: 利用者が取り消したら、access_denied で失敗にする
  //   出典: oidc-core/prompt-login/error-if-cannot OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/prompt-consent/error-if-cannot OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/prompt-select-account/error-if-cannot OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: rfc6749/error-response/access-denied RFC 6749 4.1.2.1 (語なし)
  //   出典: saniwa/cancel/access-denied 設計判断
  pure def cancelRequest(req: AuthRequest, actor: BrowserId): Result_AuthRequest_Refusal = if (not(originMatches(actor, req))) Result_AuthRequest_Refusal_Err(Refusal_WrongBrowser) else match req.state {
    | RequestState_Pending(_) => Result_AuthRequest_Refusal_Ok(req.with("state", RequestState_Failed(Failure_Redirected(RedirectError_AccessDenied))))
    | RequestState_Issued(_) => Result_AuthRequest_Refusal_Err(Refusal_NotPending)
    | RequestState_Failed(_) => Result_AuthRequest_Refusal_Err(Refusal_NotPending)
  }
  
  // 必要な操作が済んだリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない
  // 制約 session/complete/pending-only: 発行を完了できるのは、操作待ちのリクエストだけである
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/complete/grant-only-when-ready: 必要な操作が残っていなければコードを発行し、残っていれば発行しない
  //   出典: saniwa/authorize/grant-when-ready 設計判断
  pure def completeRequest(req: AuthRequest, ctx: Context, now: int, codeId: CodeId): Result_Started_Refusal = match req.state {
    | RequestState_Pending(pending) => match authorize(req, pending, ctx, now) {
        | Authorization_Granted(code) => Result_Started_Refusal_Ok({ request: req.with("state", RequestState_Issued(codeId)), code: Option_Code_Some(code) })
        | Authorization_Waiting(_) => Result_Started_Refusal_Err(Refusal_NotNextOperation)
        | Authorization_Rejected(_) => Result_Started_Refusal_Err(Refusal_NotNextOperation)
      }
    | RequestState_Issued(_) => Result_Started_Refusal_Err(Refusal_NotPending)
    | RequestState_Failed(_) => Result_Started_Refusal_Err(Refusal_NotPending)
  }
  
  // ブラウザのログインセッションからアカウントを外す
  pure def logoutAccount(session: (AccountId -> int), account: AccountId): (AccountId -> int) = session.keys().exclude(Set(account)).mapBy(kept => session.get(kept))
  
  // リクエストの状態から完了した操作の集合を取り出す
  pure def doneOf(state: RequestState): Set[Operation] = match state {
    | RequestState_Pending(pending) => pending.done
    | RequestState_Issued(_) => Set()
    | RequestState_Failed(_) => Set()
  }
  
  // リクエストの状態から、リクエスト内の認証の記録を取り出す
  pure def authenticatedOf(state: RequestState): Option_Authentication = match state {
    | RequestState_Pending(pending) => pending.authenticated
    | RequestState_Issued(_) => Option_Authentication_None
    | RequestState_Failed(_) => Option_Authentication_None
  }
  
  // 操作の前後の差から、起きた操作の事実を検査用の履歴として作る。ログインの事実には、操作の前に max_age を超えた認証があったかも記録する
  pure def eventsOf(request: RequestId, actor: BrowserId, before: AuthRequest, after: AuthRequest, session: (AccountId -> int), now: int): Set[Event] = match after.state {
    | RequestState_Pending(pending) => match pending.selected {
        | Option_AccountId_Some(account) => pending.done.exclude(doneOf(before.state)).map(operation => { kind: operation, request: request, browser: actor, account: account, replacedExpired: ((operation == Operation_Login) and expiredAuth(account, session, before.maxAge, now)) })
        | Option_AccountId_None => Set()
      }
    | RequestState_Issued(_) => Set()
    | RequestState_Failed(_) => Set()
  }
  
  // コードの発行を検査用の履歴として記録する。発行時点でログインしていたかと、リクエスト内の認証の時刻も記録する
  pure def issuanceOf(request: RequestId, code: Code, codeId: CodeId, session: (AccountId -> int), now: int, authenticated: Option_Authentication): Issuance = { request: request, account: code.account, code: codeId, authTime: code.authTime, at: now, hadSession: session.keys().contains(code.account), authenticatedAt: match authenticationFor(authenticated, code.account) {
    | Option_Authentication_Some(record) => Option_Int_Some(record.at)
    | Option_Authentication_None => Option_Int_None
  } }
  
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
  
  // 提示された認証方法に対応する、登録の認証方法を返す
  // 制約 session/client-auth/presented-method-registered-form: 提示された認証方法を、同じ名前の登録の認証方法に対応づける
  //   出典: oidc-core/client-auth/client-secret-basic OpenID Connect Core 1.0 9 (語なし)
  //   出典: oidc-core/client-auth/client-secret-post OpenID Connect Core 1.0 9 (語なし)
  //   出典: oidc-core/client-auth/client-secret-jwt OpenID Connect Core 1.0 9 (語なし)
  //   出典: oidc-core/client-auth/private-key-jwt OpenID Connect Core 1.0 9 (語なし)
  //   出典: rfc6749/client-password/basic-support RFC 6749 2.3.1 (MUST)
  pure def registeredFor(presented: PresentedMethod): ClientAuthMethod = match presented {
    | PresentedMethod_ClientSecretBasic => ClientAuthMethod_ClientSecretBasic
    | PresentedMethod_ClientSecretPost => ClientAuthMethod_ClientSecretPost
    | PresentedMethod_ClientSecretJwt => ClientAuthMethod_ClientSecretJwt
    | PresentedMethod_PrivateKeyJwt => ClientAuthMethod_PrivateKeyJwt
  }
  
  // 提示された認証方法が、クライアントの登録した認証方法と一致するか判定する
  // 制約 session/client-auth/method-matches-registration: 提示した認証方法は、クライアントが登録した認証方法と一致する。一致しなければクライアント認証に失敗する (invalid_client)
  //   出典: oidc-core/token-request/client-must-authenticate OpenID Connect Core 1.0 3.1.3.1 (MUST)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  pure def presentedMatches(registered: ClientAuthMethod, presented: PresentedMethod): bool = (registered == registeredFor(presented))
  
  // クライアント認証の提示と、外部関数の照合の結果から、認証済みのクライアント、認証していない公開クライアントの識別、失敗のどれかを返す。失敗は invalid_client に当たり、コードの誤りの invalid_grant (ExchangeError) とは別の型で表す
  // 制約 session/client-auth/unknown-client: 登録されていない client_id は、クライアント認証に失敗する (invalid_client)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  // 制約 session/client-auth/multiple-methods: 1つのリクエストで複数の認証方法が提示されたら、クライアント認証に失敗する (invalid_client)
  //   出典: rfc6749/client-auth/one-method RFC 6749 2.3 (MUST NOT)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  // 制約 session/client-auth/confidential-requires-credentials: 公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。機密クライアントは認証情報なしでは認証に失敗する (invalid_client)
  //   出典: rfc6749/token-request/require-client-auth RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/client-auth/public-no-rely RFC 6749 2.3 (MUST NOT)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: rfc6749/token-endpoint/client-authenticate RFC 6749 3.2.1 (MUST)
  //   出典: rfc9700/client-auth/enforce RFC 9700 2.5 (SHOULD)
  // 制約 session/client-auth/credential-verified: 認証情報の照合に成功したときだけ、クライアントを認証済みとする。失敗したらクライアント認証に失敗する (invalid_client)
  //   出典: rfc6749/token-request/authenticate-client RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/client-auth OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-error/invalid-client RFC 6749 5.2 (語なし)
  //   出典: saniwa/model/credential-verdict-from-environment 設計判断
  pure def authenticateClient(client: ClientId, presentation: Presentation): Result_ClientIdentity_ClientAuthError = if (not(registeredClients.keys().contains(client))) Result_ClientIdentity_ClientAuthError_Err(ClientAuthError_UnknownClient) else match presentation {
    | Presentation_Multiple => Result_ClientIdentity_ClientAuthError_Err(ClientAuthError_MultipleMethods)
    | Presentation_Absent => if ((registeredClients.get(client).clientType == ClientType_Public)) Result_ClientIdentity_ClientAuthError_Ok(ClientIdentity_Identified(client)) else Result_ClientIdentity_ClientAuthError_Err(ClientAuthError_CredentialsMissing)
    | Presentation_Single(presented) => if (presentedMatches(effectiveAuthMethod(registeredClients.get(client).tokenEndpointAuthMethod), presented.method)) if ((presented.check == CredentialCheck_Verified)) Result_ClientIdentity_ClientAuthError_Ok(ClientIdentity_Authenticated({ client: client, method: presented.method })) else Result_ClientIdentity_ClientAuthError_Err(ClientAuthError_CredentialRejected) else Result_ClientIdentity_ClientAuthError_Err(ClientAuthError_MethodMismatch)
  }
  
  // 認証済みのクライアントか、認証していない公開クライアントの識別から、client_id を取り出す
  pure def identityClient(identity: ClientIdentity): ClientId = match identity {
    | ClientIdentity_Authenticated(authenticated) => authenticated.client
    | ClientIdentity_Identified(claimed) => claimed
  }
  
  // 交換したクライアントが、コードの発行先のクライアントと一致するか判定する
  // 制約 session/exchange/client-id-match: コードは、認証済みのクライアントに発行されたものである
  //   出典: rfc6749/token-request/client-id-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-issued-to-client OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  // 制約 session/exchange/public-client-id-match: コードは、公開クライアントが提示した client_id に発行されたものである
  //   出典: rfc6749/token-request/client-id-match RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  pure def clientMatches(code: Code, identity: ClientIdentity): bool = match identity {
    | ClientIdentity_Authenticated(authenticated) => (code.client == authenticated.client)
    | ClientIdentity_Identified(claimed) => (code.client == claimed)
  }
  
  // 交換の redirect_uri がコードに束縛した値と完全一致するか判定する
  // 制約 session/exchange/redirect-uri-match: 交換の redirect_uri は、認可リクエストの値と一致する
  //   出典: rfc6749/token-request/redirect-uri-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/redirect-uri OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  pure def redirectMatches(code: Code, uri: RedirectUri): bool = uriExactMatch(code.redirectUri, uri)
  
  // コードが code_challenge を持つとき、code_verifier から計算した S256 の code_challenge が、保持した値と一致するか判定する。code_challenge を持たないコードは照合する値が無く、真を返す
  // 制約 session/exchange/no-challenge-nothing-to-verify: code_challenge を持たないコードは、照合する値が無い。code_verifier の扱いは noDowngrade が決める
  //   出典: saniwa/request/authorization-outcome 設計判断
  // 制約 session/exchange/verifier-required: code_challenge を持つコードの交換で code_verifier が無ければ、invalid_grant を返す
  //   出典: rfc7636/verify/invalid-grant RFC 7636 4.6 (MUST)
  //   出典: saniwa/pkce/missing-verifier-rejected 設計判断
  // 制約 session/exchange/verifier-match: code_verifier から計算した code_challenge が、保持した値と一致しなければ invalid_grant を返す
  //   出典: rfc7636/verify/invalid-grant RFC 7636 4.6 (MUST)
  //   出典: rfc7636/verify/continue RFC 7636 4.6 (MUST)
  //   出典: rfc7636/s256/definition RFC 7636 4.2 (語なし)
  pure def verifierMatches(code: Code, verifier: Option_CodeVerifier): bool = match code.pkce {
    | Option_Pkce_Some(pkce) => match verifier {
        | Option_CodeVerifier_Some(presented) => (s256Challenge(presented) == pkce.challenge)
        | Option_CodeVerifier_None => false
      }
    | Option_Pkce_None => true
  }
  
  // code_challenge を持たないコードの交換に code_verifier が含まれていないか判定する。含まれていれば PKCE のダウングレード攻撃の疑いとして拒否する
  // 制約 session/exchange/downgrade-challenge-present: code_challenge を持つコードは、ダウングレードの検査の対象にならない。code_verifier の照合は verifierMatches が扱う
  //   出典: saniwa/request/authorization-outcome 設計判断
  // 制約 session/exchange/no-verifier-without-challenge: code_challenge を持たないコードの交換に code_verifier が含まれていれば、拒否する
  //   出典: rfc9700/pkce/downgrade-mitigation RFC 9700 2.1.1 (MUST)
  //   出典: rfc9700/pkce/downgrade-reject RFC 9700 4.8.2 (MUST)
  pure def noDowngrade(code: Code, verifier: Option_CodeVerifier): bool = match code.pkce {
    | Option_Pkce_Some(_) => true
    | Option_Pkce_None => (verifier == Option_CodeVerifier_None)
  }
  
  // コードが有効期限内か判定する
  // 制約 session/exchange/not-expired: 有効期限を過ぎた認可コードは交換できない
  //   出典: rfc6749/code/expire-shortly RFC 6749 4.1.2 (MUST)
  //   出典: rfc6749/token-request/code-valid RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-valid OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-error/invalid-grant RFC 6749 5.2 (語なし)
  pure def notExpired(code: Code, now: int): bool = (now < code.expiresAt)
  
  // クライアント認証を済ませたクライアントのコードの交換を判定する。束縛した値がすべて一致したときだけ成功し、使用済みコードの再提示は拒否する
  pure def exchangeCode(code: Code, input: ExchangeInput, identity: ClientIdentity, now: int, tokenId: TokenId, codeId: CodeId): Result_Granted_ExchangeError = if (replayDetected(code)) Result_Granted_ExchangeError_Err(ExchangeError_CodeReplayed) else if (((((clientMatches(code, identity) and redirectMatches(code, input.redirectUri)) and noDowngrade(code, input.verifier)) and verifierMatches(code, input.verifier)) and notExpired(code, now))) Result_Granted_ExchangeError_Ok({ code: code.with("state", CodeState_Used(tokenId)), token: { code: codeId, account: code.account, client: code.client, state: TokenState_Active } }) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant)
  
  // コードから発行したトークンをすべて失効させる
  // 制約 session/code/revoke-tokens: 再提示されたコードから発行したトークンを失効させる
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  pure def revokeTokensOf(tokens: (TokenId -> Token), codeId: CodeId): (TokenId -> Token) = tokens.keys().mapBy(tokenId => if ((tokens.get(tokenId).code == codeId)) tokens.get(tokenId).with("state", TokenState_Revoked) else tokens.get(tokenId))
  
  // コードの交換の成功を検査用の履歴として記録する。提示された認証情報と照合の結果も、そのまま記録する
  pure def grantOf(codeId: CodeId, input: ExchangeInput, client: ClientId, presentation: Presentation, tokenId: TokenId, now: int): Grant = { code: codeId, token: tokenId, client: client, redirectUri: input.redirectUri, verifier: input.verifier, presentation: presentation, at: now }
  
  // クライアント認証の失敗を検査用の履歴として記録する。失敗したときのコードの状態も記録する
  pure def rejectionOf(codeId: CodeId, client: ClientId, code: Code): Rejection = { code: codeId, client: client, codeState: code.state }
  
  var accounts: Set[AccountId]
  var sessions: (BrowserId -> (AccountId -> int))
  var consents: Set[Consent]
  var requests: (RequestId -> AuthRequest)
  var codes: (CodeId -> Code)
  var tokens: (TokenId -> Token)
  var clock: int
  var events: Set[Event]
  var cancellations: Set[Cancellation]
  var issuances: Set[Issuance]
  var grants: Set[Grant]
  var replayed: Set[CodeId]
  var lastRejection: Option_Rejection
  
  action init = {
    nondet scenario = scenarioChoices.oneOf()
    all {
      accounts' = if ((scenario >= 2)) Set("a1", "a2") else Set("a1"),
      sessions' = browserIds.mapBy(browser => if (((browser == "b1") and (scenario >= 1))) if ((scenario == 2)) Map(("a1", 0), ("a2", 0)) else Map(("a1", 0)) else Map()),
      consents' = if ((scenario == 1)) Set({ account: "a1", client: "c1" }) else if ((scenario == 2)) Set({ account: "a1", client: "c1" }, { account: "a2", client: "c1" }) else if ((scenario == 4)) Set({ account: "a1", client: "c1" }, { account: "a1", client: "c3" }, { account: "a1", client: "c4" }) else if ((scenario == 5)) Set({ account: "a1", client: "c1" }, { account: "a1", client: "c2" }, { account: "a1", client: "c4" }) else Set(),
      requests' = Map(),
      codes' = Map(),
      tokens' = Map(),
      clock' = 0,
      events' = Set(),
      cancellations' = Set(),
      issuances' = Set(),
      grants' = Set(),
      replayed' = Set(),
      lastRejection' = Option_Rejection_None,
    }
  }
  
  // 時刻が1進む
  action tick = {
    all {
      (clock < maxTime),
      clock' = (clock + 1),
      accounts' = accounts,
      sessions' = sessions,
      consents' = consents,
      requests' = requests,
      codes' = codes,
      tokens' = tokens,
      events' = events,
      cancellations' = cancellations,
      issuances' = issuances,
      grants' = grants,
      replayed' = replayed,
      lastRejection' = lastRejection,
    }
  }
  
  // 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む
  action startRequestAction = {
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    nondet browser = browserIds.oneOf()
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet raw = promptChoices.oneOf()
    nondet maxAge = maxAgeChoices.oneOf()
    nondet hint = hintChoices.oneOf()
    nondet verifier = verifierChoices.oneOf()
    nondet challengeProvided = challengeProvidedChoices.oneOf()
    nondet challengeMethod = challengeMethodChoices.oneOf()
    val challenge = s256Challenge(verifier)
    nondet codeId = codeIds.oneOf()
    val ctx = { accounts: accounts, session: sessions.get(browser), consents: consents }
    val started = startRequest({ browser: browser, client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: if (challengeProvided) Option_CodeChallenge_Some(challenge) else Option_CodeChallenge_None, codeChallengeMethod: challengeMethod }, ctx, clock, codeId, confidentialPkceRequired)
    all {
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          issuances' = issuances.union(Set(issuanceOf(rid, code, codeId, ctx.session, clock, Option_Authentication_None))),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
        | Option_Code_None => all {
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
      },
    }
  }
  
  // ブラウザがログイン済みのアカウントを選択する。開始元と異なるブラウザの操作を含む
  action selectAccountAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet account = accountIds.oneOf()
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: sessions.get(req.browser), consents: consents }
    all {
      match selectAccount(req, actor, account, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          requests' = requests.put(rid, advance.request),
          sessions' = sessions.put(req.browser, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          events' = events.union(eventsOf(rid, actor, req, advance.request, sessions.get(req.browser), clock)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
        | Result_Advance_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
      },
    }
  }
  
  // ブラウザがリクエスト内で認証する
  action loginAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet account = accountIds.oneOf()
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: sessions.get(req.browser), consents: consents }
    all {
      match loginAccount(req, actor, account, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          requests' = requests.put(rid, advance.request),
          sessions' = sessions.put(req.browser, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          events' = events.union(eventsOf(rid, actor, req, advance.request, sessions.get(req.browser), clock)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
        | Result_Advance_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
      },
    }
  }
  
  // ブラウザがリクエスト内で同意する
  action consentAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: sessions.get(req.browser), consents: consents }
    all {
      match giveConsent(req, actor, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          requests' = requests.put(rid, advance.request),
          sessions' = sessions.put(req.browser, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          events' = events.union(eventsOf(rid, actor, req, advance.request, sessions.get(req.browser), clock)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
        | Result_Advance_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
      },
    }
  }
  
  // ブラウザがアカウントを新規登録する
  action registerAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet account = accountIds.oneOf()
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: sessions.get(req.browser), consents: consents }
    all {
      match registerAccount(req, actor, account, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          requests' = requests.put(rid, advance.request),
          sessions' = sessions.put(req.browser, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          events' = events.union(eventsOf(rid, actor, req, advance.request, sessions.get(req.browser), clock)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
        | Result_Advance_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
      },
    }
  }
  
  // ブラウザが操作を取り消す
  action cancelAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    val req = requests.get(rid)
    all {
      match cancelRequest(req, actor) {
        | Result_AuthRequest_Refusal_Ok(cancelled) => all {
          requests' = requests.put(rid, cancelled),
          cancellations' = cancellations.union(Set({ request: rid, browser: actor })),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
        | Result_AuthRequest_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
      },
    }
  }
  
  // 必要な操作が済んだリクエストにコードの発行を完了する
  action completeAction = {
    nondet rid = requests.keys().oneOf()
    nondet codeId = codeIds.oneOf()
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: sessions.get(req.browser), consents: consents }
    all {
      match completeRequest(req, ctx, clock, codeId) {
        | Result_Started_Refusal_Ok(completed) => all {
          match completed.code {
            | Option_Code_Some(code) => all {
              not(codes.keys().contains(codeId)),
              requests' = requests.put(rid, completed.request),
              codes' = codes.put(codeId, code),
              issuances' = issuances.union(Set(issuanceOf(rid, code, codeId, ctx.session, clock, authenticatedOf(req.state)))),
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              grants' = grants,
              replayed' = replayed,
              lastRejection' = lastRejection,
            }
            | Option_Code_None => all {
              false,
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              issuances' = issuances,
              grants' = grants,
              replayed' = replayed,
              lastRejection' = lastRejection,
            }
          },
        }
        | Result_Started_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          lastRejection' = lastRejection,
        }
      },
    }
  }
  
  // ブラウザのアカウントがログアウトする。操作の途中を含む
  action logoutAction = {
    nondet browser = browserIds.oneOf()
    nondet account = accountIds.oneOf()
    all {
      sessions.get(browser).keys().contains(account),
      sessions' = sessions.put(browser, logoutAccount(sessions.get(browser), account)),
      accounts' = accounts,
      consents' = consents,
      requests' = requests,
      codes' = codes,
      tokens' = tokens,
      clock' = clock,
      events' = events,
      cancellations' = cancellations,
      issuances' = issuances,
      grants' = grants,
      replayed' = replayed,
      lastRejection' = lastRejection,
    }
  }
  
  // クライアントがクライアント認証を提示してコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示、code_verifier の欠落を含む
  action exchangeAction = {
    nondet codeId = codes.keys().oneOf()
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet verifier = verifierChoices.oneOf()
    nondet verifierGiven = verifierGivenChoices.oneOf()
    nondet presentation = presentationChoices.oneOf()
    nondet tokenId = tokenIds.oneOf()
    val code = codes.get(codeId)
    val input = { redirectUri: uri, verifier: if (verifierGiven) Option_CodeVerifier_Some(verifier) else Option_CodeVerifier_None }
    all {
      match authenticateClient(client, presentation) {
        | Result_ClientIdentity_ClientAuthError_Err(_) => all {
          lastRejection' = Option_Rejection_Some(rejectionOf(codeId, client, code)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
        }
        | Result_ClientIdentity_ClientAuthError_Ok(identity) => all {
          replayed' = if (isUsed(code)) replayed.union(Set(codeId)) else replayed,
          match exchangeCode(code, input, identity, clock, tokenId, codeId) {
            | Result_Granted_ExchangeError_Ok(granted) => all {
              not(tokens.keys().contains(tokenId)),
              codes' = codes.put(codeId, granted.code),
              tokens' = tokens.put(tokenId, granted.token),
              grants' = grants.union(Set(grantOf(codeId, input, identityClient(identity), presentation, tokenId, clock))),
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              issuances' = issuances,
              lastRejection' = lastRejection,
            }
            | Result_Granted_ExchangeError_Err(failure) => all {
              match failure {
                | ExchangeError_InvalidGrant => all {
                  false,
                  accounts' = accounts,
                  sessions' = sessions,
                  consents' = consents,
                  requests' = requests,
                  codes' = codes,
                  tokens' = tokens,
                  clock' = clock,
                  events' = events,
                  cancellations' = cancellations,
                  issuances' = issuances,
                  grants' = grants,
                  lastRejection' = lastRejection,
                }
                | ExchangeError_CodeReplayed => all {
                  tokens' = revokeTokensOf(tokens, codeId),
                  accounts' = accounts,
                  sessions' = sessions,
                  consents' = consents,
                  requests' = requests,
                  codes' = codes,
                  clock' = clock,
                  events' = events,
                  cancellations' = cancellations,
                  issuances' = issuances,
                  grants' = grants,
                  lastRejection' = lastRejection,
                }
              },
            }
          },
        }
      },
    }
  }
  
  action step = any {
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
  }
  
  // 制約 session/invariant/consent-required: 必要な同意なしにコードを発行しない。発行したアカウントとクライアントの組の同意が記録されている
  //   出典: saniwa/consent/required-without-record 設計判断
  val consentRequired = issuances.forall(issuance => consents.contains({ account: issuance.account, client: requests.get(issuance.request).client }))
  
  // 制約 session/invariant/login-prompt-honored: prompt=login のとき、そのリクエスト内の認証なしにコードを発行しない
  //   出典: oidc-core/authenticate/prompt-login-always OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/prompt-login/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  val loginPromptHonored = issuances.forall(issuance => (requests.get(issuance.request).prompts.contains(Prompt_Login) implies events.exists(event => (((event.kind == Operation_Login) and (event.request == issuance.request)) and (event.account == issuance.account)))))
  
  // 制約 session/invariant/select-prompt-honored: prompt=select_account のとき、そのリクエスト内の選択なしにコードを発行しない
  //   出典: oidc-core/prompt-select-account/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  val selectPromptHonored = issuances.forall(issuance => (requests.get(issuance.request).prompts.contains(Prompt_SelectAccount) implies events.exists(event => (((event.kind == Operation_SelectAccount) and (event.request == issuance.request)) and (event.account == issuance.account)))))
  
  // 制約 session/invariant/consent-prompt-honored: prompt=consent のとき、そのリクエスト内の同意なしにコードを発行しない
  //   出典: oidc-core/prompt-consent/ask OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  val consentPromptHonored = issuances.forall(issuance => (requests.get(issuance.request).prompts.contains(Prompt_Consent) implies events.exists(event => (((event.kind == Operation_Consent) and (event.request == issuance.request)) and (event.account == issuance.account)))))
  
  // 制約 session/invariant/create-prompt-honored: prompt=create のとき、そのリクエスト内で登録したアカウント以外にコードを発行しない
  //   出典: oidc-prompt-create/prompt-create/client-may-request Initiating User Registration via OpenID Connect 1.0 4 (MAY)
  //   出典: saniwa/prompt-create/registration-authenticates 設計判断
  val createPromptHonored = issuances.forall(issuance => (requests.get(issuance.request).prompts.contains(Prompt_Create) implies events.exists(event => (((event.kind == Operation_Create) and (event.request == issuance.request)) and (event.account == issuance.account)))))
  
  // 制約 session/invariant/none-never-pending: prompt=none のリクエストは操作待ちにならず、失敗するときは操作の取り消しではなくエラーコードを返す
  //   出典: oidc-core/prompt-none/no-ui OpenID Connect Core 1.0 3.1.2.1 (MUST NOT)
  //   出典: oidc-core/authenticate/prompt-none-error OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/authenticate/prompt-none-no-interaction OpenID Connect Core 1.0 3.1.2.3 (MUST NOT)
  val nonePendingNever = requests.keys().forall(request => (requests.get(request).prompts.contains(Prompt_None) implies (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => true
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(error) => (error != RedirectError_AccessDenied)
        | Failure_NotRedirected(_) => true
      }
  })))
  
  // 制約 session/invariant/max-age-honored: 発行時点の認証からの経過時間が max_age を超えないか、そのリクエスト内で対象アカウントが認証した
  //   出典: oidc-core/max-age/reauthenticate OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: saniwa/max-age/reauth-within-request 設計判断
  val maxAgeHonored = issuances.forall(issuance => match requests.get(issuance.request).maxAge {
    | Option_Duration_Some(limit) => (((issuance.at - issuance.authTime) <= limit) or events.exists(event => (((event.kind == Operation_Login) and (event.request == issuance.request)) and (event.account == issuance.account))))
    | Option_Duration_None => true
  })
  
  // 制約 session/invariant/hint-honored: id_token_hint と異なるアカウントにコードを発行しない
  //   出典: oidc-core/id-token-hint/error-if-other-user OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/auth-request/sub-other-user OpenID Connect Core 1.0 3.1.2.2 (MUST NOT)
  //   出典: oidc-core/auth-request/sub-positive-only OpenID Connect Core 1.0 3.1.2.2 (MUST)
  val hintHonored = issuances.forall(issuance => match requests.get(issuance.request).idTokenHint {
    | Option_AccountId_Some(hinted) => (issuance.account == hinted)
    | Option_AccountId_None => true
  })
  
  // 制約 session/invariant/session-at-issuance: 発行時点で、対象アカウントが開始元のブラウザにログインしている
  //   出典: oidc-core/authenticate/attempt-cases OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: saniwa/request/logout-midway 設計判断
  val sessionAtIssuance = issuances.forall(issuance => issuance.hadSession)
  
  // 制約 session/invariant/foreign-browser-denied: 開始元と異なるブラウザの操作で、リクエストが進まない
  //   出典: saniwa/request/same-browser 設計判断
  val foreignBrowserDenied = (events.forall(event => (event.browser == requests.get(event.request).browser)) and cancellations.forall(cancellation => (cancellation.browser == requests.get(cancellation.request).browser)))
  
  // 制約 session/invariant/single-exchange: 1つのコードの交換は最大1回成功する
  //   出典: rfc6749/code/reuse-denied RFC 6749 4.1.2 (MUST)
  //   出典: oidc-core/token-request/code-unused OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-request/code-valid RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-valid OpenID Connect Core 1.0 3.1.3.2 (語なし)
  val singleExchange = grants.forall(first => grants.forall(second => ((first.code == second.code) implies (first.token == second.token))))
  
  // 制約 session/invariant/replay-revokes-tokens: 再提示されたコードのトークンは有効でない
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  val replayRevokesTokens = tokens.keys().forall(tokenId => (replayed.contains(tokens.get(tokenId).code) implies (tokens.get(tokenId).state == TokenState_Revoked)))
  
  // 制約 session/invariant/exchange-bound: 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する
  //   出典: rfc6749/token-request/client-id-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-issued-to-client OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-request/redirect-uri-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/redirect-uri OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc7636/verify/invalid-grant RFC 7636 4.6 (MUST)
  //   出典: rfc7636/code-challenge/bind-to-code RFC 7636 4.4 (MUST)
  //   出典: rfc6749/code/expire-shortly RFC 6749 4.1.2 (MUST)
  //   出典: rfc6749/token-request/code-valid RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-valid OpenID Connect Core 1.0 3.1.3.2 (語なし)
  val exchangeBound = grants.forall(grant => ((((grant.client == codes.get(grant.code).client) and (grant.redirectUri == codes.get(grant.code).redirectUri)) and (match codes.get(grant.code).pkce {
    | Option_Pkce_Some(pkce) => match grant.verifier {
        | Option_CodeVerifier_Some(presented) => (s256Challenge(presented) == pkce.challenge)
        | Option_CodeVerifier_None => false
      }
    | Option_Pkce_None => true
  })) and (grant.at < codes.get(grant.code).expiresAt)))
  
  // 制約 session/invariant/max-age-zero-authenticated: max_age=0 のとき、そのリクエスト内の認証なしにコードを発行しない
  //   出典: oidc-core/max-age/zero-is-login OpenID Connect Core 1.0 3.1.2.1 (語なし)
  val maxAgeZeroAuthenticated = issuances.forall(issuance => match requests.get(issuance.request).maxAge {
    | Option_Duration_Some(limit) => ((limit == 0) implies events.exists(event => (((event.kind == Operation_Login) and (event.request == issuance.request)) and (event.account == issuance.account))))
    | Option_Duration_None => true
  })
  
  // 制約 session/invariant/conflict-rejected: none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない
  //   出典: oidc-core/prompt-none/combination-error OpenID Connect Core 1.0 3.1.2.1 (語なし)
  //   出典: oidc-core/auth-request/error-response OpenID Connect Core 1.0 3.1.2.2 (MUST)
  //   出典: oidc-prompt-create/prompt-create/no-combination Initiating User Registration via OpenID Connect 1.0 4 (RECOMMENDED)
  val conflictRejected = requests.keys().forall(request => (((requests.get(request).prompts.contains(Prompt_None) or requests.get(request).prompts.contains(Prompt_Create)) and (requests.get(request).prompts.size() > 1)) implies (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => true
  })))
  
  // 制約 session/invariant/invalid-destination-not-redirected: client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: rfc9700/redirect-uri/exact-match RFC 9700 2.1 (MUST)
  //   出典: rfc9700/redirect-uri/exact-equal RFC 9700 4.1.3 (MUST)
  //   出典: oidc-core/redirect-uri/exact-match OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: rfc6749/redirect-endpoint/registration-required RFC 6749 3.1.2.2 (MUST)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  val invalidDestinationNotRedirected = requests.keys().forall(request => (not((registeredClients.keys().contains(requests.get(request).client) and registeredClients.get(requests.get(request).client).redirectUris.exists(registered => match parseRedirectUri(registered) {
    | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(requests.get(request).redirectUri) {
        | Result_UriParts_UriError_Ok(requestedParts) => ((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and ((registeredParts.port == requestedParts.port) or (((effectiveApplicationType(registeredClients.get(requests.get(request).client).applicationType) == ApplicationType_Native) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host)))))
        | Result_UriParts_UriError_Err(_) => false
      }
    | Result_UriParts_UriError_Err(_) => false
  }))) implies (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(_) => false
        | Failure_NotRedirected(_) => true
      }
  })))
  
  // 制約 session/invariant/redirect-uri-allowed: 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される
  //   出典: rfc9700/redirect-uri/exact-equal RFC 9700 4.1.3 (MUST)
  //   出典: rfc9700/redirect-uri/exact-match RFC 9700 2.1 (MUST)
  //   出典: rfc9700/redirect-uri/localhost-port RFC 9700 4.1.3 (MUST)
  //   出典: rfc8252/loopback/any-port RFC 8252 7.3 (MUST)
  //   出典: rfc8252/registration/complete-redirect-uri RFC 8252 8.4 (MUST)
  //   出典: oidc-core/redirect-uri/exact-match OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-dcr/redirect-uris/exact-match OpenID Connect Dynamic Client Registration 1.0 2 (MUST)
  //   出典: rfc6749/redirect-endpoint/absolute-uri RFC 6749 3.1.2 (MUST)
  //   出典: saniwa/redirect-uri/loopback-exception-http-only 設計判断
  //   出典: rfc8252/registration/record-client-type RFC 8252 8.4 (MUST)
  //   出典: rfc8252/claimed-https/record-client-type RFC 8252 7.2 (REQUIRED)
  val redirectUriAllowed = codes.keys().forall(codeId => (registeredClients.keys().contains(codes.get(codeId).client) and registeredClients.get(codes.get(codeId).client).redirectUris.exists(registered => match parseRedirectUri(registered) {
    | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(codes.get(codeId).redirectUri) {
        | Result_UriParts_UriError_Ok(requestedParts) => ((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and ((registeredParts.port == requestedParts.port) or (((effectiveApplicationType(registeredClients.get(codes.get(codeId).client).applicationType) == ApplicationType_Native) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host)))))
        | Result_UriParts_UriError_Err(_) => false
      }
    | Result_UriParts_UriError_Err(_) => false
  })))
  
  // 制約 session/invariant/web-secure-scheme: web のクライアントに、https 以外のスキーム (http と独自スキーム) の redirect_uri でコードを発行しない
  //   出典: rfc9700/redirect-uri/no-http RFC 9700 2.6 (MUST NOT)
  //   出典: oidc-dcr/application-type/verify-constraints OpenID Connect Dynamic Client Registration 1.0 2 (MUST)
  //   出典: oidc-core/redirect-uri/https OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  //   出典: rfc9700/authorization-response/no-unencrypted RFC 9700 2.6 (MUST NOT)
  //   出典: saniwa/redirect-uri/no-custom-scheme 設計判断
  val webSecureScheme = codes.keys().forall(codeId => ((registeredClients.keys().contains(codes.get(codeId).client) and (effectiveApplicationType(registeredClients.get(codes.get(codeId).client).applicationType) == ApplicationType_Web)) implies (match parseRedirectUri(codes.get(codeId).redirectUri) {
    | Result_UriParts_UriError_Ok(parts) => (parts.scheme == "scheme_https")
    | Result_UriParts_UriError_Err(_) => false
  })))
  
  // 制約 session/invariant/port-varies-only-native-loopback: 発行したコードの redirect_uri が、登録済みの redirect_uri とポートだけ異なるのは、ネイティブクライアントの http のループバックのときだけである
  //   出典: rfc9700/redirect-uri/localhost-port RFC 9700 4.1.3 (MUST)
  //   出典: rfc8252/registration/loopback-exact-except-port RFC 8252 8.4 (語なし)
  //   出典: rfc8252/loopback/any-port RFC 8252 7.3 (MUST)
  //   出典: saniwa/redirect-uri/localhost-port-exception 設計判断
  //   出典: saniwa/redirect-uri/loopback-exception-http-only 設計判断
  val portVariesOnlyForNativeLoopback = codes.keys().forall(codeId => (registeredClients.keys().contains(codes.get(codeId).client) implies registeredClients.get(codes.get(codeId).client).redirectUris.forall(registered => match parseRedirectUri(registered) {
    | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(codes.get(codeId).redirectUri) {
        | Result_UriParts_UriError_Ok(requestedParts) => (((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and (registeredParts.port != requestedParts.port)) implies (((effectiveApplicationType(registeredClients.get(codes.get(codeId).client).applicationType) == ApplicationType_Native) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))))
        | Result_UriParts_UriError_Err(_) => true
      }
    | Result_UriParts_UriError_Err(_) => true
  })))
  
  // 制約 session/invariant/confidential-authenticated: 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している
  //   出典: rfc6749/token-request/require-client-auth RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/token-request/authenticate-client RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/client-auth OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: oidc-core/token-request/client-must-authenticate OpenID Connect Core 1.0 3.1.3.1 (MUST)
  //   出典: rfc6749/client-auth/one-method RFC 6749 2.3 (MUST NOT)
  //   出典: rfc6749/token-endpoint/client-authenticate RFC 6749 3.2.1 (MUST)
  //   出典: rfc9700/client-auth/enforce RFC 9700 2.5 (SHOULD)
  //   出典: rfc6749/token-request/client-id-match RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/client-auth/public-no-rely RFC 6749 2.3 (MUST NOT)
  val confidentialAuthenticated = tokens.keys().forall(tokenId => grants.exists(grant => ((((grant.token == tokenId) and (grant.code == tokens.get(tokenId).code)) and (grant.client == tokens.get(tokenId).client)) and (match grant.presentation {
    | Presentation_Absent => (registeredClients.get(tokens.get(tokenId).client).clientType == ClientType_Public)
    | Presentation_Multiple => false
    | Presentation_Single(presented) => (((registeredClients.get(tokens.get(tokenId).client).clientType == ClientType_Confidential) and (presented.check == CredentialCheck_Verified)) and (((((presented.method == PresentedMethod_ClientSecretBasic) and (effectiveAuthMethod(registeredClients.get(tokens.get(tokenId).client).tokenEndpointAuthMethod) == ClientAuthMethod_ClientSecretBasic)) or ((presented.method == PresentedMethod_ClientSecretPost) and (effectiveAuthMethod(registeredClients.get(tokens.get(tokenId).client).tokenEndpointAuthMethod) == ClientAuthMethod_ClientSecretPost))) or ((presented.method == PresentedMethod_ClientSecretJwt) and (effectiveAuthMethod(registeredClients.get(tokens.get(tokenId).client).tokenEndpointAuthMethod) == ClientAuthMethod_ClientSecretJwt))) or ((presented.method == PresentedMethod_PrivateKeyJwt) and (effectiveAuthMethod(registeredClients.get(tokens.get(tokenId).client).tokenEndpointAuthMethod) == ClientAuthMethod_PrivateKeyJwt))))
  }))))
  
  // 制約 session/invariant/auth-failure-keeps-state: コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない
  //   出典: saniwa/exchange/authenticate-before-code 設計判断
  //   出典: rfc6749/token-request/authenticate-client RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/client-auth OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/code/reuse-denied RFC 6749 4.1.2 (MUST)
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  //   出典: saniwa/exchange/foreign-code 設計判断
  val authFailureKeepsState = (codes.keys().forall(codeId => match codes.get(codeId).state {
    | CodeState_Issued => true
    | CodeState_Used(tokenId) => grants.exists(grant => ((grant.code == codeId) and (grant.token == tokenId)))
  }) and tokens.keys().forall(tokenId => ((tokens.get(tokenId).state == TokenState_Revoked) implies replayed.contains(tokens.get(tokenId).code))))
  
  // 制約 session/invariant/public-client-pkce-verified: 公開クライアントに発行したトークンは、すべて PKCE の検証を経ている。コードが code_challenge を持ち、交換が code_verifier を提示し、その S256 が一致する
  //   出典: rfc9700/pkce/public-clients-must RFC 9700 2.1.1 (MUST)
  //   出典: rfc9700/pkce/server-support RFC 9700 2.1.1 (MUST)
  //   出典: rfc7636/verify/invalid-grant RFC 7636 4.6 (MUST)
  //   出典: rfc7636/code-challenge/missing-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc6749/token-request/client-id-match RFC 6749 4.1.3 (語なし)
  val publicClientPkceVerified = tokens.keys().forall(tokenId => ((registeredClients.get(tokens.get(tokenId).client).clientType == ClientType_Public) implies grants.exists(grant => (((grant.token == tokenId) and (grant.code == tokens.get(tokenId).code)) and (match codes.get(grant.code).pkce {
    | Option_Pkce_Some(pkce) => match grant.verifier {
        | Option_CodeVerifier_Some(presented) => (s256Challenge(presented) == pkce.challenge)
        | Option_CodeVerifier_None => false
      }
    | Option_Pkce_None => false
  })))))
  
  // 制約 session/invariant/pkce-downgrade-rejected: code_challenge を持たないコードの交換に、code_verifier が提示されていない
  //   出典: rfc9700/pkce/downgrade-mitigation RFC 9700 2.1.1 (MUST)
  //   出典: rfc9700/pkce/downgrade-reject RFC 9700 4.8.2 (MUST)
  val pkceDowngradeRejected = grants.forall(grant => match codes.get(grant.code).pkce {
    | Option_Pkce_Some(_) => true
    | Option_Pkce_None => (grant.verifier == Option_CodeVerifier_None)
  })
  
  // 制約 session/invariant/pkce-method-s256-only: 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない
  //   出典: rfc7636/code-challenge-method/unsupported-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc7636/code-challenge-method/s256-mandatory RFC 7636 7.2 (語なし)
  //   出典: rfc7636/code-challenge-method/plain-should-not RFC 7636 7.2 (SHOULD NOT)
  //   出典: rfc7636/code-challenge-method/default RFC 7636 4.3 (OPTIONAL)
  //   出典: rfc9700/pkce/server-support RFC 9700 2.1.1 (MUST)
  //   出典: saniwa/pkce/s256-only 設計判断
  //   出典: saniwa/pkce/method-needs-challenge 設計判断
  val pkceMethodS256Only = requests.keys().forall(request => ((match requests.get(request).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => true
    | RequestState_Failed(_) => false
  }) implies (((requests.get(request).codeChallenge == Option_CodeChallenge_None) and (requests.get(request).codeChallengeMethod == Option_ChallengeMethodParam_None)) or ((requests.get(request).codeChallenge != Option_CodeChallenge_None) and (requests.get(request).codeChallengeMethod == Option_ChallengeMethodParam_Some("method_s256"))))))
  
  // 制約 session/invariant/pkce-required-enforced: 受け付けたリクエストは、公開クライアントのとき、機密クライアントで PKCE を必須とする方針のとき、code_challenge を送っている。交換に成功したコードも、同じ場合に code_challenge を持つ
  //   出典: rfc7636/code-challenge/missing-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc9700/pkce/public-clients-must RFC 9700 2.1.1 (MUST)
  //   出典: rfc9700/pkce/confidential-recommended RFC 9700 2.1.1 (RECOMMENDED)
  //   出典: rfc7636/compatibility/accept-non-pkce RFC 7636 5 (MAY)
  //   出典: saniwa/pkce/confidential-default-required 設計判断
  val pkceRequiredEnforced = (requests.keys().forall(request => ((match requests.get(request).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => true
    | RequestState_Failed(_) => false
  }) implies (((registeredClients.get(requests.get(request).client).clientType == ClientType_Public) or confidentialPkceRequired) implies (requests.get(request).codeChallenge != Option_CodeChallenge_None)))) and grants.forall(grant => (((registeredClients.get(grant.client).clientType == ClientType_Public) or confidentialPkceRequired) implies (codes.get(grant.code).pkce != Option_Pkce_None))))
  
  val allInvariants = and {
    consentRequired,
    loginPromptHonored,
    selectPromptHonored,
    consentPromptHonored,
    createPromptHonored,
    nonePendingNever,
    maxAgeHonored,
    hintHonored,
    sessionAtIssuance,
    foreignBrowserDenied,
    singleExchange,
    replayRevokesTokens,
    exchangeBound,
    maxAgeZeroAuthenticated,
    conflictRejected,
    invalidDestinationNotRedirected,
    redirectUriAllowed,
    webSecureScheme,
    portVariesOnlyForNativeLoopback,
    confidentialAuthenticated,
    authFailureKeepsState,
    publicClientPkceVerified,
    pkceDowngradeRejected,
    pkceMethodS256Only,
    pkceRequiredEnforced,
  }
  
  // prompt=none でコードを発行できる
  val reachNone = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_None)))
  
  // prompt=login でコードを発行できる
  val reachLogin = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_Login)))
  
  // prompt=consent でコードを発行できる
  val reachConsent = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_Consent)))
  
  // prompt=select_account でコードを発行できる
  val reachSelectAccount = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_SelectAccount)))
  
  // prompt=create でコードを発行できる
  val reachCreate = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_Create)))
  
  // prompt が無くてコードを発行できる
  val reachNoPrompt = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set()))
  
  // コードの交換が成功する
  val reachExchange = (grants.size() > 0)
  
  // コードの再提示でトークンが失効する
  val reachReplayRevoked = tokens.keys().exists(tokenId => ((tokens.get(tokenId).state == TokenState_Revoked) and replayed.contains(tokens.get(tokenId).code)))
  
  // リダイレクトを伴わない失敗に到達する
  val reachNoRedirect = requests.keys().exists(request => match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(_) => false
        | Failure_NotRedirected(_) => true
      }
  })
  
  // prompt=login consent でコードを発行できる
  val reachLoginConsent = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_Login, Prompt_Consent)))
  
  // prompt=select_account login でコードを発行できる
  val reachSelectLogin = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_SelectAccount, Prompt_Login)))
  
  // max_age を指定したリクエストでコードを発行できる
  val reachMaxAge = issuances.exists(issuance => match requests.get(issuance.request).maxAge {
    | Option_Duration_Some(_) => true
    | Option_Duration_None => false
  })
  
  // max_age を超えた以前の認証があるとき、再認証でそれを置き換えてコードを発行できる
  val reachMaxAgeStale = issuances.exists(issuance => ((requests.get(issuance.request).maxAge == Option_Duration_Some(1)) and events.exists(event => ((((event.kind == Operation_Login) and (event.request == issuance.request)) and (event.account == issuance.account)) and event.replacedExpired))))
  
  // max_age=0 のリクエストでコードを発行できる
  val reachMaxAgeZero = issuances.exists(issuance => (requests.get(issuance.request).maxAge == Option_Duration_Some(0)))
  
  // max_age=0 のリクエストで、ログインの後に時刻が進み、同意して、コードを発行できる
  val reachMaxAgeZeroConsent = issuances.exists(issuance => ((((requests.get(issuance.request).maxAge == Option_Duration_Some(0)) and (issuance.at > issuance.authTime)) and events.exists(event => (((event.kind == Operation_Login) and (event.request == issuance.request)) and (event.account == issuance.account)))) and events.exists(event => (((event.kind == Operation_Consent) and (event.request == issuance.request)) and (event.account == issuance.account)))))
  
  // 同じブラウザの2つのリクエストが max_age=0 で、同じアカウントが時刻を変えて両方でログインし、別のタブのログインが認証時刻を進めた後、時刻が進んでも、再ログインなしで両方がコードを発行できる
  val reachMaxAgeZeroTabs = issuances.exists(first => issuances.exists(second => match first.authenticatedAt {
    | Option_Int_Some(firstLogin) => match second.authenticatedAt {
        | Option_Int_Some(secondLogin) => ((((((((((first.request != second.request) and (first.account == second.account)) and (requests.get(first.request).browser == requests.get(second.request).browser)) and (requests.get(first.request).maxAge == Option_Duration_Some(0))) and (requests.get(second.request).maxAge == Option_Duration_Some(0))) and (firstLogin < first.authTime)) and (first.authTime == secondLogin)) and (second.authTime == secondLogin)) and (first.at > first.authTime)) and (second.at > second.authTime))
        | Option_Int_None => false
      }
    | Option_Int_None => false
  }))
  
  // id_token_hint を指定したリクエストでコードを発行できる
  val reachHint = issuances.exists(issuance => match requests.get(issuance.request).idTokenHint {
    | Option_AccountId_Some(_) => true
    | Option_AccountId_None => false
  })
  
  // id_token_hint と異なるアカウントがログインし、prompt=none ではないリクエストが login_required で失敗する
  val reachHintMismatch = requests.keys().exists(request => match requests.get(request).idTokenHint {
    | Option_AccountId_Some(hinted) => ((not(requests.get(request).prompts.contains(Prompt_None)) and sessions.get(requests.get(request).browser).keys().exists(account => (account != hinted))) and (match requests.get(request).state {
        | RequestState_Pending(_) => false
        | RequestState_Issued(_) => false
        | RequestState_Failed(failure) => match failure {
            | Failure_Redirected(error) => (error == RedirectError_LoginRequired)
            | Failure_NotRedirected(_) => false
          }
      }))
    | Option_AccountId_None => false
  })
  
  // 2つのリクエストがそれぞれコードを発行する
  val reachTwoRequests = issuances.exists(first => issuances.exists(second => (first.request != second.request)))
  
  // 操作の取り消しでリクエストが失敗する
  val reachCancelled = (cancellations.size() > 0)
  
  // 操作の途中のログアウトで、選択済みのアカウントがログインしていない操作待ちになる
  val reachLogoutMidway = requests.keys().exists(request => match requests.get(request).state {
    | RequestState_Pending(pending) => match pending.selected {
        | Option_AccountId_Some(account) => not(sessions.get(requests.get(request).browser).keys().contains(account))
        | Option_AccountId_None => false
      }
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  })
  
  // 未使用のコードが有効期限を過ぎる
  val reachCodeExpired = codes.keys().exists(codeId => match codes.get(codeId).state {
    | CodeState_Issued => (clock >= codes.get(codeId).expiresAt)
    | CodeState_Used(_) => false
  })
  
  // 併用できない prompt のリクエストが失敗する
  val reachConflictRejected = requests.keys().exists(request => ((requests.get(request).prompts.size() > 1) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(error) => (error == RedirectError_InvalidRequest)
        | Failure_NotRedirected(_) => false
      }
  })))
  
  // prompt=select_account login consent でコードを発行できる
  val reachSelectLoginConsent = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set(Prompt_SelectAccount, Prompt_Login, Prompt_Consent)))
  
  // max_age と id_token_hint を同時に指定したリクエストでコードを発行できる
  val reachMaxAgeHint = issuances.exists(issuance => match requests.get(issuance.request).maxAge {
    | Option_Duration_Some(_) => match requests.get(issuance.request).idTokenHint {
        | Option_AccountId_Some(_) => true
        | Option_AccountId_None => false
      }
    | Option_Duration_None => false
  })
  
  // prompt=login と id_token_hint を同時に指定したリクエストでコードを発行できる
  val reachLoginHint = issuances.exists(issuance => ((requests.get(issuance.request).prompts == Set(Prompt_Login)) and (match requests.get(issuance.request).idTokenHint {
    | Option_AccountId_Some(_) => true
    | Option_AccountId_None => false
  })))
  
  // ネイティブクライアントの独自スキームの redirect_uri でコードを発行できる
  val reachCustomScheme = codes.keys().exists(codeId => match parseRedirectUri(codes.get(codeId).redirectUri) {
    | Result_UriParts_UriError_Ok(parts) => (parts.scheme == "scheme_custom")
    | Result_UriParts_UriError_Err(_) => false
  })
  
  // ネイティブクライアントのループバックで、登録と異なるポートの redirect_uri を使い、コードの発行から交換まで成功する
  val reachLoopbackPortExchange = grants.exists(grant => registeredClients.get(grant.client).redirectUris.exists(registered => match parseRedirectUri(registered) {
    | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(grant.redirectUri) {
        | Result_UriParts_UriError_Ok(requestedParts) => ((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and (registeredParts.port != requestedParts.port))
        | Result_UriParts_UriError_Err(_) => false
      }
    | Result_UriParts_UriError_Err(_) => false
  }))
  
  // 機密クライアントが認証して、コードの交換に成功する
  val reachConfidentialExchange = grants.exists(grant => (registeredClients.get(grant.client).clientType == ClientType_Confidential))
  
  // 公開クライアントが client_id と PKCE の code_verifier を提示して、コードの交換に成功する
  val reachPublicExchange = grants.exists(grant => (registeredClients.get(grant.client).clientType == ClientType_Public))
  
  // クライアント認証の失敗の後に、同じクライアントが正しい認証で、未使用だった同じコードの交換に成功する
  val reachAuthRetry = match lastRejection {
    | Option_Rejection_Some(rejection) => grants.exists(grant => (((rejection.code == grant.code) and (rejection.client == grant.client)) and (rejection.codeState == CodeState_Issued)))
    | Option_Rejection_None => false
  }
  
  // PKCE を使わない機密クライアントが、コードの交換に成功する
  val reachConfidentialWithoutPkce = grants.exists(grant => ((registeredClients.get(grant.client).clientType == ClientType_Confidential) and (codes.get(grant.code).pkce == Option_Pkce_None)))
  
  // code_challenge_method が S256 ではないリクエストが、invalid_request で失敗する
  val reachPkceMethodRejected = requests.keys().exists(request => ((requests.get(request).codeChallengeMethod == Option_ChallengeMethodParam_Some("method_plain")) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(error) => (error == RedirectError_InvalidRequest)
        | Failure_NotRedirected(_) => false
      }
  })))
  
  // 公開クライアントの code_challenge の無いリクエストが、invalid_request で失敗する
  val reachPkceMissingRejected = requests.keys().exists(request => (((registeredClients.keys().contains(requests.get(request).client) and (registeredClients.get(requests.get(request).client).clientType == ClientType_Public)) and (requests.get(request).codeChallenge == Option_CodeChallenge_None)) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(error) => (error == RedirectError_InvalidRequest)
        | Failure_NotRedirected(_) => false
      }
  })))
}
