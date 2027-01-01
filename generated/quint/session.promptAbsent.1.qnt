module session {
  // 検査範囲 promptAbsent: prompt の指定なし。未認証なら認証し、同意が無ければ同意を求め、ログイン済みが複数なら選択を求める。操作の途中のログアウトと取り消しを含む
  // 対象: 不変条件 consentRequired、sessionAtIssuance、hintHonored、operationProgresses、renewalKeepsAccounts。到達確認 reachNoPrompt、reachLogoutMidway、reachSignedInIssuance
  // 影響錐の縮約で除いた状態変数: tokens、events、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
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
  type NoRedirectReason = | NoRedirectReason_UnknownClient | NoRedirectReason_MismatchedRedirectUri
  type PromptError = | PromptError_UnknownValue
  type Refusal = | Refusal_WrongBrowser | Refusal_NotPending | Refusal_NotNextOperation | Refusal_NotLoggedIn | Refusal_UnknownAccount | Refusal_AlreadyRegistered | Refusal_AccountMismatch
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type RequestState = | RequestState_Pending(PendingState) | RequestState_Issued(CodeId) | RequestState_Failed(Failure)
  type Consent = { account: AccountId, client: ClientId, scope: Scope }
  type AuthRequest = { binding: RequestBindingId, client: ClientId, scopes: Set[Scope], prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, expiresAt: int, state: RequestState }
  type StartParams = { browser: BrowserId, client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, challengeMethod: ChallengeMethodParam, responseType: ResponseTypeParam, scope: ScopeParam, requestObject: RequestObjectUse, malformed: bool }
  type Code = { account: AccountId, authTime: int }
  type Context = { accounts: Set[AccountId], session: (AccountId -> int), consents: Set[Consent] }
  type Advance = { context: Context, request: AuthRequest }
  type Started = { request: AuthRequest, code: Option_Code }
  type Decision = | Decision_NeedsOperation(Operation) | Decision_Ready(AccountId)
  type Authorization = | Authorization_Waiting(PendingState) | Authorization_Granted(Code) | Authorization_Rejected(Failure)
  type Issuance = { request: RequestId, account: AccountId, authTime: int, sessionAt: Option_Int, authenticatedAt: Option_Int }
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
  type ClientAuthentication = | ClientAuthentication_NoAuthentication | ClientAuthentication_SecretBasic(SecretDigest) | ClientAuthentication_SecretPost(SecretDigest)
  type ClientRegistration = { applicationType: Option_ApplicationType, redirectUris: Set[RedirectUri], authentication: ClientAuthentication, scopes: Set[Scope] }
  type ScopeParam = str
  type ResponseTypeParam = str
  type ChallengeMethodParam = str
  type RequestObjectUse = | RequestObjectUse_Absent | RequestObjectUse_Request | RequestObjectUse_RequestUri
  type AuthorizationCode = str
  type BrowserSecret = str
  type RequestSecret = str
  type SecretDigest = str
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_ApplicationType = | Option_ApplicationType_Some(ApplicationType) | Option_ApplicationType_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_CodeChallenge = | Option_CodeChallenge_Some(CodeChallenge) | Option_CodeChallenge_None
  type Option_CodeVerifier = | Option_CodeVerifier_Some(CodeVerifier) | Option_CodeVerifier_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_Int = | Option_Int_Some(int) | Option_Int_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Option_RedirectError = | Option_RedirectError_Some(RedirectError) | Option_RedirectError_None
  type Option_RequestBindingId = | Option_RequestBindingId_Some(RequestBindingId) | Option_RequestBindingId_None
  type Option_UriFragment = | Option_UriFragment_Some(UriFragment) | Option_UriFragment_None
  type Option_UriQuery = | Option_UriQuery_Some(UriQuery) | Option_UriQuery_None
  type Option_UriUserinfo = | Option_UriUserinfo_Some(UriUserinfo) | Option_UriUserinfo_None
  type Result_Advance_Refusal = | Result_Advance_Refusal_Ok(Advance) | Result_Advance_Refusal_Err(Refusal)
  type Result_AuthRequest_Refusal = | Result_AuthRequest_Refusal_Ok(AuthRequest) | Result_AuthRequest_Refusal_Err(Refusal)
  type Result_ClientRegistration_NoRedirectReason = | Result_ClientRegistration_NoRedirectReason_Ok(ClientRegistration) | Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason)
  type Result_PendingState_Refusal = | Result_PendingState_Refusal_Ok(PendingState) | Result_PendingState_Refusal_Err(Refusal)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  type Result_Started_Refusal = | Result_Started_Refusal_Ok(Started) | Result_Started_Refusal_Err(Refusal)
  type Result_UriParts_UriError = | Result_UriParts_UriError_Ok(UriParts) | Result_UriParts_UriError_Err(UriError)
  pure val requestLifetime: Duration = 4
  pure val registeredClients: (ClientId -> ClientRegistration) = Map(("c1", { applicationType: Option_ApplicationType_None, redirectUris: Set("uri_callback"), authentication: ClientAuthentication_SecretBasic("digest_1"), scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c2", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_callback_slash"), authentication: ClientAuthentication_SecretPost("digest_2"), scopes: Set(Scope_Openid, Scope_Profile) }), ("c3", { applicationType: Option_ApplicationType_Some(ApplicationType_Native), redirectUris: Set("uri_custom", "uri_loopback", "uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c4", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }))
  pure val loopbackHosts: Set[UriHost] = Set("host_v4", "host_v6", "host_localhost")
  pure val initialPending: PendingState = { selected: Option_AccountId_None, done: Set(), authenticated: Option_Authentication_None }
  pure val supportedResponseTypes: Set[ResponseTypeParam] = Set("response_type_code")
  pure val supportedChallengeMethods: Set[ChallengeMethodParam] = Set("method_s256")
  pure val supportedScopes: Set[Scope] = Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone)
  pure val accountIds: Set[AccountId] = Set("a1", "a2")
  pure val browserIds: Set[BrowserId] = Set("b1", "b2", "b3")
  pure val clientCandidates: Set[ClientId] = Set("c1", "c2")
  pure val requestIds: Set[RequestId] = Set("q1", "q2")
  pure val codeValues: Set[AuthorizationCode] = Set("code_1", "code_2")
  pure val requestSecrets: Set[RequestSecret] = Set("request_1")
  pure val browserSecrets: Set[BrowserSecret] = Set("browser_1", "browser_2", "browser_3")
  pure val presentedChoices: Set[Option_RequestBindingId] = Set(Option_RequestBindingId_Some("h1"))
  pure val maxTime: int = 1
  pure val maxAgeChoices: Set[Option_Duration] = Set(Option_Duration_None)
  pure val hintChoices: Set[Option_AccountId] = Set(Option_AccountId_None)
  pure val uriChoices: Set[RedirectUri] = Set("uri_callback", "uri_callback_slash")
  pure val promptChoices: Set[PromptParam] = Set("prompt_empty")
  pure val verifierChoices: Set[Option_CodeVerifier] = Set(Option_CodeVerifier_Some("verifier_rfc"))
  pure val pkceChoices: Set[PkceRequirement] = Set(PkceRequirement_AllClients)
  pure val scenarioChoices: Set[int] = Set(0, 1, 2, 3)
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
  
  // アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す
  // 制約 session/auth-time/recorded: 最後の認証の時刻を認可コードに記録する
  //   出典: oidc-core/max-age/auth-time-claim OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/id-token/auth-time OpenID Connect Core 1.0 2 (REQUIRED)
  //   出典: saniwa/id-token/auth-time-always 設計判断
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
    | Decision_Ready(account) => Authorization_Granted({ account: account, authTime: authTimeOf(ctx.session, account, now) })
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
    | Result_ClientRegistration_NoRedirectReason_Err(reason) => { request: { binding: binding, client: params.client, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(Failure_NotRedirected(reason)) }, code: Option_Code_None }
    | Result_ClientRegistration_NoRedirectReason_Ok(registration) => match checkDestination(registration, params.redirectUri) {
        | Option_NoRedirectReason_Some(reason) => { request: { binding: binding, client: params.client, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(Failure_NotRedirected(reason)) }, code: Option_Code_None }
        | Option_NoRedirectReason_None => {
            val granted = requestedScopes(params.scope).filter(requested => registration.scopes.contains(requested))
            match parameterError(params, granted) {
              | Option_RedirectError_Some(error) => { request: { binding: binding, client: params.client, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(Failure_Redirected(error)) }, code: Option_Code_None }
              | Option_RedirectError_None => match parsePrompt(params.prompt) {
                  | Result_Set_Prompt_PromptError_Err(_) => { request: { binding: binding, client: params.client, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None }
                  | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { binding: binding, client: params.client, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None } else if (((params.codeChallenge == Option_CodeChallenge_None) and pkceRequired(settings, registration.authentication))) { request: { binding: binding, client: params.client, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None } else {
                      val base = { binding: binding, client: params.client, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, expiresAt: requestExpiryAt(now), state: RequestState_Pending(initialPending) }
                      match authorize(base, initialPending, ctx, now) {
                        | Authorization_Waiting(pending) => { request: base.with("state", RequestState_Pending(pending)), code: Option_Code_None }
                        | Authorization_Granted(code) => { request: base.with("state", RequestState_Issued(codeId)), code: Option_Code_Some(code) }
                        | Authorization_Rejected(failure) => { request: base.with("state", RequestState_Failed(failure)), code: Option_Code_None }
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
  
  // 操作を受け付けられるか判定する。リクエストの Cookie の値が一致し、期限内の操作待ちで、次に必要な操作と一致するときだけ受け付ける
  // 制約 session/operation/pending-only: 操作は、操作待ちのリクエストだけが受け付ける
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/operation/none-when-ready: 必要な操作が残っていなければ、操作を受け付けない
  //   出典: saniwa/operation/order 設計判断
  // 制約 session/operation/next-only: 次に必要な操作と一致する操作だけを受け付ける
  //   出典: saniwa/operation/order 設計判断
  pure def acceptOperation(req: AuthRequest, presented: Option_RequestBindingId, ctx: Context, now: int, operation: Operation): Result_PendingState_Refusal = if (not(originMatches(presented, req))) Result_PendingState_Refusal_Err(Refusal_WrongBrowser) else if (not(requestFresh(req, now))) Result_PendingState_Refusal_Err(Refusal_NotPending) else match req.state {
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
        | Option_AccountId_Some(target) => if ((target != account)) Result_Advance_Refusal_Err(Refusal_AccountMismatch) else Result_Advance_Refusal_Ok(settle(req, ctx.with("consents", ctx.consents.union(req.scopes.map(scope => { account: target, client: req.client, scope: scope }))), target, pending.done.union(Set(Operation_Consent)), pending.authenticated))
        | Option_AccountId_None => Result_Advance_Refusal_Err(Refusal_NotNextOperation)
      }
  }
  
  // アカウントを新規登録し、そのアカウントでログインした状態にする。登録は認証を兼ね、ログインと同じ認証の記録を残す
  // 制約 session/registration/new-account: 登録済みのアカウントは再登録しない
  //   出典: saniwa/prompt-create/no-duplicate-account 設計判断
  pure def registerAccount(req: AuthRequest, presented: Option_RequestBindingId, account: AccountId, ctx: Context, now: int): Result_Advance_Refusal = match acceptOperation(req, presented, ctx, now, Operation_Create) {
    | Result_PendingState_Refusal_Err(refusal) => Result_Advance_Refusal_Err(refusal)
    | Result_PendingState_Refusal_Ok(pending) => if (ctx.accounts.contains(account)) Result_Advance_Refusal_Err(Refusal_AlreadyRegistered) else Result_Advance_Refusal_Ok(settle(req, ctx.with("accounts", ctx.accounts.union(Set(account))).with("session", ctx.session.put(account, now)), account, pending.done.union(Set(Operation_Create, Operation_Login)), Option_Authentication_Some({ account: account, at: now })))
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
  pure def cancelRequest(req: AuthRequest, presented: Option_RequestBindingId, now: int): Result_AuthRequest_Refusal = if (not(originMatches(presented, req))) Result_AuthRequest_Refusal_Err(Refusal_WrongBrowser) else if (not(requestFresh(req, now))) Result_AuthRequest_Refusal_Err(Refusal_NotPending) else match req.state {
    | RequestState_Pending(_) => Result_AuthRequest_Refusal_Ok(req.with("state", RequestState_Failed(Failure_Redirected(RedirectError_AccessDenied))))
    | RequestState_Issued(_) => Result_AuthRequest_Refusal_Err(Refusal_NotPending)
    | RequestState_Failed(_) => Result_AuthRequest_Refusal_Err(Refusal_NotPending)
  }
  
  // 必要な操作が済んだ期限内のリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない
  // 制約 session/complete/pending-only: 発行を完了できるのは、操作待ちのリクエストだけである
  //   出典: saniwa/request/pending-only 設計判断
  // 制約 session/complete/grant-only-when-ready: 必要な操作が残っていなければコードを発行し、残っていれば発行しない
  //   出典: saniwa/authorize/grant-when-ready 設計判断
  pure def completeRequest(req: AuthRequest, presented: Option_RequestBindingId, ctx: Context, now: int, codeId: CodeId): Result_Started_Refusal = if (not(originMatches(presented, req))) Result_Started_Refusal_Err(Refusal_WrongBrowser) else if (not(requestFresh(req, now))) Result_Started_Refusal_Err(Refusal_NotPending) else match req.state {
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
  pure def issuanceOf(request: RequestId, actor: BrowserId, presented: Option_RequestBindingId, code: Code, codeId: CodeId, session: (AccountId -> int), now: int, authenticated: Option_Authentication): Issuance = { request: request, account: code.account, authTime: code.authTime, sessionAt: if (session.keys().contains(code.account)) Option_Int_Some(session.get(code.account)) else Option_Int_None, authenticatedAt: match authenticationFor(authenticated, code.account) {
    | Option_Authentication_Some(record) => Option_Int_Some(record.at)
    | Option_Authentication_None => Option_Int_None
  } }
  
  var accounts: Set[AccountId]
  var sessions: (BrowserId -> (AccountId -> int))
  var consents: Set[Consent]
  var requests: (RequestId -> AuthRequest)
  var codes: (CodeId -> Code)
  var clock: int
  var issuances: Set[Issuance]
  var settings: OpSettings
  
  action init = {
    nondet scenario = scenarioChoices.oneOf()
    nondet pkce = pkceChoices.oneOf()
    all {
      accounts' = if ((scenario >= 2)) Set("a1", "a2") else Set("a1"),
      sessions' = browserIds.filter(candidate => (((candidate == "b1") and (scenario >= 1)) or ((candidate == "b2") and (scenario == 5)))).mapBy(browser => if ((browser == "b2")) Map(("a2", 0)) else if ((scenario == 2)) Map(("a1", 0), ("a2", 0)) else Map(("a1", 0))),
      consents' = if ((scenario == 1)) Set({ account: "a1", client: "c1", scope: Scope_Openid }) else if ((scenario == 2)) Set({ account: "a1", client: "c1", scope: Scope_Openid }, { account: "a2", client: "c1", scope: Scope_Openid }) else if ((scenario == 4)) Set({ account: "a1", client: "c1", scope: Scope_Openid }, { account: "a1", client: "c2", scope: Scope_Openid }, { account: "a1", client: "c3", scope: Scope_Openid }, { account: "a1", client: "c4", scope: Scope_Openid }) else if ((scenario == 5)) Set({ account: "a1", client: "c1", scope: Scope_Openid }, { account: "a2", client: "c1", scope: Scope_Openid }, { account: "a1", client: "c2", scope: Scope_Openid }, { account: "a2", client: "c2", scope: Scope_Openid }, { account: "a1", client: "c4", scope: Scope_Openid }, { account: "a2", client: "c4", scope: Scope_Openid }) else Set(),
      requests' = Map(),
      codes' = Map(),
      clock' = 0,
      issuances' = Set(),
      settings' = { pkce: pkce },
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
      issuances' = issuances,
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
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browser)) sessions.get(browser) else Map(), consents: consents }
    val submitted = { browser: browser, client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed }
    val started = startRequest(submitted, ctx, clock, codeId, requestBinding, settings)
    all {
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          issuances' = issuances.union(Set(issuanceOf(rid, submitted.browser, Option_RequestBindingId_Some(started.request.binding), code, codeId, if (sessions.keys().contains(submitted.browser)) sessions.get(submitted.browser) else Map(), clock, Option_Authentication_None))),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          clock' = clock,
          settings' = settings,
        }
        | Option_Code_None => all {
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
      },
    }
  }
  
  // ブラウザがログイン済みのアカウントを選択する。開始時と異なるブラウザの操作を含む
  action selectAccountAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet presented = presentedChoices.oneOf()
    nondet account = accountIds.oneOf()
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }
    all {
      match selectAccount(req, presented, account, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          requests' = requests.put(rid, advance.request),
          sessions' = sessions.put(actor, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
        | Result_Advance_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
      },
    }
  }
  
  // ブラウザがリクエスト内で認証し、ログイン状態の Cookie の値を替える
  action loginAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet presented = presentedChoices.oneOf()
    nondet account = accountIds.oneOf()
    nondet browserSecret = browserSecrets.oneOf()
    val renewed = browserIdOf(browserSecret)
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }
    all {
      match loginAccount(req, presented, account, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          renewable(actor, renewed, sessions),
          requests' = requests.put(rid, advance.request),
          sessions' = renewSessions(sessions, actor, renewed, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
        | Result_Advance_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
      },
    }
  }
  
  // ブラウザがリクエスト内で同意する
  action consentAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet presented = presentedChoices.oneOf()
    nondet account = accountIds.oneOf()
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }
    all {
      match giveConsent(req, presented, account, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          requests' = requests.put(rid, advance.request),
          sessions' = sessions.put(actor, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
        | Result_Advance_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
      },
    }
  }
  
  // ブラウザが操作を取り消す
  action cancelAction = {
    nondet rid = requests.keys().oneOf()
    nondet presented = presentedChoices.oneOf()
    val req = requests.get(rid)
    all {
      match cancelRequest(req, presented, clock) {
        | Result_AuthRequest_Refusal_Ok(cancelled) => all {
          requests' = requests.put(rid, cancelled),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
        | Result_AuthRequest_Refusal_Err(_) => all {
          false,
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
      },
    }
  }
  
  // ブラウザが、必要な操作が済んだリクエストのコードの発行を完了する。開始時と異なるブラウザの操作を含む
  action completeAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet presented = presentedChoices.oneOf()
    nondet authorizationCode = codeValues.oneOf()
    val codeId = codeIdOf(authorizationCode)
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }
    all {
      match completeRequest(req, presented, ctx, clock, codeId) {
        | Result_Started_Refusal_Ok(completed) => all {
          match completed.code {
            | Option_Code_Some(code) => all {
              not(codes.keys().contains(codeId)),
              requests' = requests.put(rid, completed.request),
              codes' = codes.put(codeId, code),
              issuances' = issuances.union(Set(issuanceOf(rid, actor, presented, code, codeId, if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), clock, authenticatedOf(req.state)))),
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              clock' = clock,
              settings' = settings,
            }
            | Option_Code_None => all {
              false,
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              clock' = clock,
              issuances' = issuances,
              settings' = settings,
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
          clock' = clock,
          issuances' = issuances,
          settings' = settings,
        }
      },
    }
  }
  
  // ブラウザのアカウントがログアウトする。操作の途中を含む。NotApplicable は、ログアウトが完了したことを意味しない
  action logoutAction = {
    nondet browser = browserIds.oneOf()
    nondet account = accountIds.oneOf()
    all {
      sessions.keys().contains(browser),
      sessions.get(browser).keys().contains(account),
      sessions' = sessions.put(browser, logoutAccount(sessions.get(browser), account)),
      accounts' = accounts,
      consents' = consents,
      requests' = requests,
      codes' = codes,
      clock' = clock,
      issuances' = issuances,
      settings' = settings,
    }
  }
  
  action step = any {
    tick,
    startRequestAction,
    selectAccountAction,
    loginAction,
    consentAction,
    cancelAction,
    completeAction,
    logoutAction,
  }
  
  // 制約 session/invariant/consent-required: 必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウントとクライアントの組の同意が記録されている
  //   出典: saniwa/consent/required-without-record 設計判断
  val consentRequired = issuances.forall(issuance => requests.get(issuance.request).scopes.forall(scope => consents.contains({ account: issuance.account, client: requests.get(issuance.request).client, scope: scope })))
  
  // 制約 session/invariant/hint-honored: id_token_hint と異なるアカウントにコードを発行しない
  //   出典: oidc-core/id-token-hint/error-if-other-user OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: oidc-core/auth-request/sub-other-user OpenID Connect Core 1.0 3.1.2.2 (MUST NOT)
  //   出典: oidc-core/auth-request/sub-positive-only OpenID Connect Core 1.0 3.1.2.2 (MUST)
  val hintHonored = issuances.forall(issuance => match requests.get(issuance.request).idTokenHint {
    | Option_AccountId_Some(hinted) => (issuance.account == hinted)
    | Option_AccountId_None => true
  })
  
  // 制約 session/invariant/session-at-issuance: 発行時点で、対象アカウントが操作したブラウザにログインしていて、その認証時刻がコードの認証時刻と等しい
  //   出典: oidc-core/authenticate/attempt-cases OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: saniwa/request/logout-midway 設計判断
  //   出典: saniwa/request/login-state-of-acting-browser 設計判断
  val sessionAtIssuance = issuances.forall(issuance => (issuance.sessionAt == Option_Int_Some(issuance.authTime)))
  
  // 制約 session/invariant/renewal-keeps-accounts: ログインと新規登録で Cookie の値を替えると、新しい値は、認証したアカウントと、前の値でログイン済みだったすべてのアカウントを持つ。前の値は空になり、ほかの値は変わらない
  //   出典: owasp-asvs/session/renew-on-authentication OWASP Application Security Verification Standard 7.2.4 (語なし)
  //   出典: saniwa/request/carry-accounts-on-renewal 設計判断
  val renewalKeepsAccounts = browserIds.forall(actor => browserIds.forall(renewed => (renewable(actor, renewed, sessions) implies requests.keys().forall(request => accountIds.forall(account => ((match (if ((Operation_Login == Operation_Create)) registerAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((Operation_Login == Operation_SelectAccount)) selectAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((Operation_Login == Operation_Login)) loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else giveConsent(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock)) {
    | Result_Advance_Refusal_Ok(advance) => ((((renewSessions(sessions, actor, renewed, advance.context.session).get(actor).keys().size() == 0) and renewSessions(sessions, actor, renewed, advance.context.session).get(renewed).keys().contains(account)) and { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }.session.keys().forall(kept => (renewSessions(sessions, actor, renewed, advance.context.session).get(renewed).keys().contains(kept) and ((kept != account) implies (renewSessions(sessions, actor, renewed, advance.context.session).get(renewed).get(kept) == { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }.session.get(kept)))))) and browserIds.forall(other => (((other != actor) and (other != renewed)) implies (if (sessions.keys().contains(other)) (renewSessions(sessions, actor, renewed, advance.context.session).keys().contains(other) and (renewSessions(sessions, actor, renewed, advance.context.session).get(other) == sessions.get(other))) else not(renewSessions(sessions, actor, renewed, advance.context.session).keys().contains(other))))))
    | Result_Advance_Refusal_Err(_) => true
  }) and (match (if ((Operation_Create == Operation_Create)) registerAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((Operation_Create == Operation_SelectAccount)) selectAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((Operation_Create == Operation_Login)) loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else giveConsent(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock)) {
    | Result_Advance_Refusal_Ok(advance) => ((((renewSessions(sessions, actor, renewed, advance.context.session).get(actor).keys().size() == 0) and renewSessions(sessions, actor, renewed, advance.context.session).get(renewed).keys().contains(account)) and { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }.session.keys().forall(kept => (renewSessions(sessions, actor, renewed, advance.context.session).get(renewed).keys().contains(kept) and ((kept != account) implies (renewSessions(sessions, actor, renewed, advance.context.session).get(renewed).get(kept) == { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }.session.get(kept)))))) and browserIds.forall(other => (((other != actor) and (other != renewed)) implies (if (sessions.keys().contains(other)) (renewSessions(sessions, actor, renewed, advance.context.session).keys().contains(other) and (renewSessions(sessions, actor, renewed, advance.context.session).get(other) == sessions.get(other))) else not(renewSessions(sessions, actor, renewed, advance.context.session).keys().contains(other))))))
    | Result_Advance_Refusal_Err(_) => true
  })))))))
  
  // 制約 session/invariant/operation-progress: 期限内の操作待ちのリクエストで、次に必要な操作を受け付けられるアカウントで実行すると、必要な操作は後の段階に進むか、完了か失敗になる。必要な操作が済んでいれば、発行を完了できる。登録できるアカウントが残っていない prompt=create は除く
  //   出典: saniwa/response/next-step 設計判断
  //   出典: saniwa/operation/order 設計判断
  val operationProgresses = requests.keys().forall(request => match requests.get(request).state {
    | RequestState_Pending(waiting) => ((clock < requests.get(request).expiresAt) implies browserIds.forall(actor => match nextOperation(requests.get(request), waiting, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
        | Decision_NeedsOperation(needed) => ((accountIds.exists(account => match (if ((needed == Operation_Create)) registerAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((needed == Operation_SelectAccount)) selectAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((needed == Operation_Login)) loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else giveConsent(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock)) {
            | Result_Advance_Refusal_Ok(_) => true
            | Result_Advance_Refusal_Err(_) => false
          }) or ((needed == Operation_Create) and accountIds.forall(registered => accounts.contains(registered)))) and accountIds.forall(account => match (if ((needed == Operation_Create)) registerAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((needed == Operation_SelectAccount)) selectAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((needed == Operation_Login)) loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else giveConsent(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock)) {
            | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                | RequestState_Pending(following) => match nextOperation(advance.request, following, advance.context, clock) {
                    | Decision_NeedsOperation(subsequent) => ((if ((subsequent == Operation_Create)) 0 else if ((subsequent == Operation_SelectAccount)) 1 else if ((subsequent == Operation_Login)) 2 else 3) > (if ((needed == Operation_Create)) 0 else if ((needed == Operation_SelectAccount)) 1 else if ((needed == Operation_Login)) 2 else 3))
                    | Decision_Ready(_) => true
                  }
                | RequestState_Issued(_) => true
                | RequestState_Failed(_) => true
              }
            | Result_Advance_Refusal_Err(_) => true
          }))
        | Decision_Ready(_) => match completeRequest(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, "completion") {
            | Result_Started_Refusal_Ok(_) => true
            | Result_Started_Refusal_Err(_) => false
          }
      }))
    | RequestState_Issued(_) => true
    | RequestState_Failed(_) => true
  })
  
  val allInvariants = and {
    consentRequired,
    hintHonored,
    sessionAtIssuance,
    renewalKeepsAccounts,
    operationProgresses,
  }
  
  // prompt が無くてコードを発行できる
  val reachNoPrompt = issuances.exists(issuance => (requests.get(issuance.request).prompts == Set()))
  
  // 操作待ちのリクエストで選択済みのアカウントが、どのブラウザの識別子にもログインしていない
  val reachLogoutMidway = requests.keys().exists(request => match requests.get(request).state {
    | RequestState_Pending(pending) => match pending.selected {
        | Option_AccountId_Some(account) => browserIds.forall(browser => not((if (sessions.keys().contains(browser)) sessions.get(browser) else Map()).keys().contains(account)))
        | Option_AccountId_None => false
      }
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  })
  
  // リクエスト内でログインか新規登録をした利用者に、コードを発行できる
  val reachSignedInIssuance = issuances.exists(issuance => (issuance.authenticatedAt != Option_Int_None))
}
