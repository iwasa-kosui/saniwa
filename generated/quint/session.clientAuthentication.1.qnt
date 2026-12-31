module session {
  // 検査範囲 clientAuthentication: コードの交換でのクライアント認証。機密クライアント (client_secret_basic を既定とする c1 と、private_key_jwt を登録した c4) と公開クライアント (c2) が、登録した方法、別の方法、認証情報なし、複数の方法、照合の失敗で交換する。認証に失敗したら、コードとトークンの状態を変えず、正しい認証で同じコードを交換できる。認証に成功した別のクライアントが他のクライアントのコードを提示した場合も含む
  // 対象: 不変条件 confidentialAuthenticated、authFailureKeepsState、exchangeBound、singleExchange、replayRevokesTokens。到達確認 reachConfidentialExchange、reachPublicExchange
  // 影響錐の縮約で除いた状態変数: accounts、events、cancellations、issuances、lastRejection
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
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type ExchangeError = | ExchangeError_InvalidGrant | ExchangeError_CodeReplayed
  type CodeState = | CodeState_Issued | CodeState_Used(TokenId)
  type TokenState = | TokenState_Active | TokenState_Revoked
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type Consent = { account: AccountId, client: ClientId }
  type AuthRequest = { client: ClientId, redirectUri: RedirectUri, prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, pkce: Option_Pkce }
  type StartParams = { client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, codeChallengeMethod: Option_ChallengeMethodParam }
  type Code = { client: ClientId, redirectUri: RedirectUri, pkce: Option_Pkce, expiresAt: int, state: CodeState }
  type Token = { code: CodeId, client: ClientId, state: TokenState }
  type Context = { session: (AccountId -> int), consents: Set[Consent] }
  type Started = { request: AuthRequest, code: Option_Code }
  type Granted = { code: Code, token: Token }
  type ExchangeInput = { redirectUri: RedirectUri, verifier: Option_CodeVerifier }
  type Decision = | Decision_NeedsOperation(Operation) | Decision_Ready(AccountId)
  type Authorization = | Authorization_Waiting(PendingState) | Authorization_Granted(Code) | Authorization_Rejected(Failure)
  type Grant = { code: CodeId, token: TokenId, client: ClientId, redirectUri: RedirectUri, verifier: Option_CodeVerifier, presentation: Presentation, at: int }
  type ClientType = | ClientType_Confidential | ClientType_Public
  type ClientAuthMethod = | ClientAuthMethod_ClientSecretBasic | ClientAuthMethod_ClientSecretPost | ClientAuthMethod_ClientSecretJwt | ClientAuthMethod_PrivateKeyJwt | ClientAuthMethod_None
  type PresentedMethod = | PresentedMethod_ClientSecretBasic | PresentedMethod_ClientSecretPost | PresentedMethod_ClientSecretJwt | PresentedMethod_PrivateKeyJwt
  type CredentialCheck = | CredentialCheck_Verified | CredentialCheck_Rejected
  type ClientAuthError = | ClientAuthError_UnknownClient | ClientAuthError_CredentialsMissing | ClientAuthError_MultipleMethods | ClientAuthError_MethodMismatch | ClientAuthError_CredentialRejected
  type PkceError = | PkceError_UnsupportedMethod | PkceError_MethodWithoutChallenge | PkceError_ChallengeRequired
  type Pkce = { challenge: CodeChallenge }
  type Presented = { method: PresentedMethod, check: CredentialCheck }
  type Presentation = | Presentation_Absent | Presentation_Single(Presented) | Presentation_Multiple
  type AuthenticatedClient = { client: ClientId }
  type ClientIdentity = | ClientIdentity_Authenticated(AuthenticatedClient) | ClientIdentity_Identified(ClientId)
  type ApplicationType = | ApplicationType_Web | ApplicationType_Native
  type UriError = | UriError_Unparseable | UriError_PercentEncodedHost | UriError_NotLowercase | UriError_TrailingDotHost | UriError_MissingHost
  type UriScheme = str
  type UriHost = str
  type UriPath = str
  type UriQuery = str
  type UriUserinfo = str
  type UriFragment = str
  type UriParts = { scheme: UriScheme, hasAuthority: bool, userinfo: Option_UriUserinfo, host: UriHost, path: UriPath, query: Option_UriQuery, fragment: Option_UriFragment }
  type ClientRegistration = { applicationType: Option_ApplicationType, clientType: ClientType, tokenEndpointAuthMethod: Option_ClientAuthMethod, redirectUris: Set[RedirectUri] }
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_ApplicationType = | Option_ApplicationType_Some(ApplicationType) | Option_ApplicationType_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_ChallengeMethodParam = | Option_ChallengeMethodParam_Some(ChallengeMethodParam) | Option_ChallengeMethodParam_None
  type Option_ClientAuthMethod = | Option_ClientAuthMethod_Some(ClientAuthMethod) | Option_ClientAuthMethod_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_CodeChallenge = | Option_CodeChallenge_Some(CodeChallenge) | Option_CodeChallenge_None
  type Option_CodeVerifier = | Option_CodeVerifier_Some(CodeVerifier) | Option_CodeVerifier_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Option_Pkce = | Option_Pkce_Some(Pkce) | Option_Pkce_None
  type Option_UriFragment = | Option_UriFragment_Some(UriFragment) | Option_UriFragment_None
  type Option_UriQuery = | Option_UriQuery_Some(UriQuery) | Option_UriQuery_None
  type Option_UriUserinfo = | Option_UriUserinfo_Some(UriUserinfo) | Option_UriUserinfo_None
  type Result_ClientIdentity_ClientAuthError = | Result_ClientIdentity_ClientAuthError_Ok(ClientIdentity) | Result_ClientIdentity_ClientAuthError_Err(ClientAuthError)
  type Result_Granted_ExchangeError = | Result_Granted_ExchangeError_Ok(Granted) | Result_Granted_ExchangeError_Err(ExchangeError)
  type Result_Option_Pkce_PkceError = | Result_Option_Pkce_PkceError_Ok(Option_Pkce) | Result_Option_Pkce_PkceError_Err(PkceError)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  type Result_UriParts_UriError = | Result_UriParts_UriError_Ok(UriParts) | Result_UriParts_UriError_Err(UriError)
  pure val codeLifetime: Duration = 2
  pure val registeredClients: (ClientId -> ClientRegistration) = Map(("c1", { applicationType: Option_ApplicationType_None, clientType: ClientType_Confidential, tokenEndpointAuthMethod: Option_ClientAuthMethod_None, redirectUris: Set("uri_callback") }), ("c2", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), clientType: ClientType_Public, tokenEndpointAuthMethod: Option_ClientAuthMethod_Some(ClientAuthMethod_None), redirectUris: Set("uri_callback_slash") }), ("c3", { applicationType: Option_ApplicationType_Some(ApplicationType_Native), clientType: ClientType_Public, tokenEndpointAuthMethod: Option_ClientAuthMethod_Some(ClientAuthMethod_None), redirectUris: Set("uri_custom", "uri_loopback", "uri_web_loopback") }), ("c4", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), clientType: ClientType_Confidential, tokenEndpointAuthMethod: Option_ClientAuthMethod_Some(ClientAuthMethod_PrivateKeyJwt), redirectUris: Set("uri_web_loopback") }))
  pure val loopbackHosts: Set[UriHost] = Set("host_v4", "host_v6", "host_localhost")
  pure val initialPending: PendingState = { selected: Option_AccountId_None, done: Set(), authenticated: Option_Authentication_None }
  pure val browserIds: Set[BrowserId] = Set("b1")
  pure val clientCandidates: Set[ClientId] = Set("c1", "c2", "c4")
  pure val requestIds: Set[RequestId] = Set("q1", "q2")
  pure val codeIds: Set[CodeId] = Set("k1", "k2")
  pure val tokenIds: Set[TokenId] = Set("t1", "t2")
  pure val maxAgeChoices: Set[Option_Duration] = Set(Option_Duration_None)
  pure val hintChoices: Set[Option_AccountId] = Set(Option_AccountId_None)
  pure val uriChoices: Set[RedirectUri] = Set("uri_callback", "uri_callback_slash", "uri_web_loopback")
  pure val promptChoices: Set[PromptParam] = Set("prompt_empty")
  pure val verifierChoices: Set[CodeVerifier] = Set("verifier_rfc")
  pure val scenarioChoices: Set[int] = Set(5)
  pure val confidentialPkceRequired: bool = true
  pure val challengeProvidedChoices: Set[bool] = Set(true)
  pure val challengeMethodChoices: Set[Option_ChallengeMethodParam] = Set(Option_ChallengeMethodParam_Some("method_s256"))
  pure val verifierGivenChoices: Set[bool] = Set(true)
  pure val presentationChoices: Set[Presentation] = Set(Presentation_Absent, Presentation_Single({ method: PresentedMethod_ClientSecretBasic, check: CredentialCheck_Verified }), Presentation_Single({ method: PresentedMethod_ClientSecretBasic, check: CredentialCheck_Rejected }), Presentation_Single({ method: PresentedMethod_ClientSecretPost, check: CredentialCheck_Verified }), Presentation_Multiple, Presentation_Single({ method: PresentedMethod_PrivateKeyJwt, check: CredentialCheck_Verified }), Presentation_Single({ method: PresentedMethod_PrivateKeyJwt, check: CredentialCheck_Rejected }))
  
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
  pure def parseRedirectUri(uri: RedirectUri): Result_UriParts_UriError = if ((uri == "uri_callback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_callback_slash")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", path: "path_callback_slash", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_attacker")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_attacker", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_http")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_client", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_custom")) Result_UriParts_UriError_Ok({ scheme: "scheme_custom", hasAuthority: false, userinfo: Option_UriUserinfo_None, host: "host_none", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_path")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_other", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_loopback_host")) Result_UriParts_UriError_Ok({ scheme: "scheme_http", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_localhost", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "uri_web_loopback_port")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_v4", path: "path_callback", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else Result_UriParts_UriError_Err(UriError_Unparseable)
  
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
        | Option_ChallengeMethodParam_Some(named) => if ((named == "method_s256")) Result_Option_Pkce_PkceError_Ok(Option_Pkce_Some({ challenge: given })) else Result_Option_Pkce_PkceError_Err(PkceError_UnsupportedMethod)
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
  
  // 必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする
  // 制約 session/authorize/grant-when-ready: 必要な操作が残っていなければ、コードを発行する
  //   出典: saniwa/authorize/grant-when-ready 設計判断
  // 制約 session/prompt-none/no-waiting: prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する
  //   出典: oidc-core/prompt-none/no-ui OpenID Connect Core 1.0 3.1.2.1 (MUST NOT)
  //   出典: oidc-core/authenticate/prompt-none-error OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: oidc-core/authenticate/prompt-none-no-interaction OpenID Connect Core 1.0 3.1.2.3 (MUST NOT)
  //   出典: oidc-core/prompt-none/error-sentence OpenID Connect Core 1.0 3.1.2.1 (語なし)
  pure def authorize(req: AuthRequest, pending: PendingState, ctx: Context, now: int): Authorization = match nextOperation(req, pending, ctx, now) {
    | Decision_Ready(account) => Authorization_Granted({ client: req.client, redirectUri: req.redirectUri, pkce: req.pkce, expiresAt: (now + codeLifetime), state: CodeState_Issued })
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
    | Option_NoRedirectReason_Some(reason) => { request: { client: params.client, redirectUri: params.redirectUri, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, pkce: Option_Pkce_None }, code: Option_Code_None }
    | Option_NoRedirectReason_None => match parsePrompt(params.prompt) {
        | Result_Set_Prompt_PromptError_Err(_) => { request: { client: params.client, redirectUri: params.redirectUri, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, pkce: Option_Pkce_None }, code: Option_Code_None }
        | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, pkce: Option_Pkce_None }, code: Option_Code_None } else match validatePkce(registeredClients.get(params.client).clientType, params.codeChallenge, params.codeChallengeMethod, confidentialPkceRequired) {
            | Result_Option_Pkce_PkceError_Err(_) => { request: { client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, pkce: Option_Pkce_None }, code: Option_Code_None }
            | Result_Option_Pkce_PkceError_Ok(pkce) => {
                val base = { client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, pkce: pkce }
                match authorize(base, initialPending, ctx, now) {
                  | Authorization_Waiting(pending) => { request: base, code: Option_Code_None }
                  | Authorization_Granted(code) => { request: base, code: Option_Code_Some(code) }
                  | Authorization_Rejected(failure) => { request: base, code: Option_Code_None }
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
    | Presentation_Single(presented) => if (presentedMatches(effectiveAuthMethod(registeredClients.get(client).tokenEndpointAuthMethod), presented.method)) if ((presented.check == CredentialCheck_Verified)) Result_ClientIdentity_ClientAuthError_Ok(ClientIdentity_Authenticated({ client: client })) else Result_ClientIdentity_ClientAuthError_Err(ClientAuthError_CredentialRejected) else Result_ClientIdentity_ClientAuthError_Err(ClientAuthError_MethodMismatch)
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
  pure def exchangeCode(code: Code, input: ExchangeInput, identity: ClientIdentity, now: int, tokenId: TokenId, codeId: CodeId): Result_Granted_ExchangeError = if (replayDetected(code)) Result_Granted_ExchangeError_Err(ExchangeError_CodeReplayed) else if (((((clientMatches(code, identity) and redirectMatches(code, input.redirectUri)) and noDowngrade(code, input.verifier)) and verifierMatches(code, input.verifier)) and notExpired(code, now))) Result_Granted_ExchangeError_Ok({ code: code.with("state", CodeState_Used(tokenId)), token: { code: codeId, client: code.client, state: TokenState_Active } }) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant)
  
  // コードから発行したトークンをすべて失効させる
  // 制約 session/code/revoke-tokens: 再提示されたコードから発行したトークンを失効させる
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  pure def revokeTokensOf(tokens: (TokenId -> Token), codeId: CodeId): (TokenId -> Token) = tokens.keys().mapBy(tokenId => if ((tokens.get(tokenId).code == codeId)) tokens.get(tokenId).with("state", TokenState_Revoked) else tokens.get(tokenId))
  
  // コードの交換の成功を検査用の履歴として記録する。提示された認証情報と照合の結果も、そのまま記録する
  pure def grantOf(codeId: CodeId, input: ExchangeInput, client: ClientId, presentation: Presentation, tokenId: TokenId, now: int): Grant = { code: codeId, token: tokenId, client: client, redirectUri: input.redirectUri, verifier: input.verifier, presentation: presentation, at: now }
  
  var sessions: (BrowserId -> (AccountId -> int))
  var consents: Set[Consent]
  var requests: (RequestId -> AuthRequest)
  var codes: (CodeId -> Code)
  var tokens: (TokenId -> Token)
  var clock: int
  var grants: Set[Grant]
  var replayed: Set[CodeId]
  
  action init = {
    nondet scenario = scenarioChoices.oneOf()
    all {
      sessions' = browserIds.mapBy(browser => if (((browser == "b1") and (scenario >= 1))) if ((scenario == 2)) Map(("a1", 0), ("a2", 0)) else Map(("a1", 0)) else Map()),
      consents' = if ((scenario == 1)) Set({ account: "a1", client: "c1" }) else if ((scenario == 2)) Set({ account: "a1", client: "c1" }, { account: "a2", client: "c1" }) else if ((scenario == 4)) Set({ account: "a1", client: "c1" }, { account: "a1", client: "c3" }, { account: "a1", client: "c4" }) else if ((scenario == 5)) Set({ account: "a1", client: "c1" }, { account: "a1", client: "c2" }, { account: "a1", client: "c4" }) else Set(),
      requests' = Map(),
      codes' = Map(),
      tokens' = Map(),
      clock' = 0,
      grants' = Set(),
      replayed' = Set(),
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
    val ctx = { session: sessions.get(browser), consents: consents }
    val started = startRequest({ client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: if (challengeProvided) Option_CodeChallenge_Some(challenge) else Option_CodeChallenge_None, codeChallengeMethod: challengeMethod }, ctx, clock, codeId, confidentialPkceRequired)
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
          grants' = grants,
          replayed' = replayed,
        }
        | Option_Code_None => all {
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          grants' = grants,
          replayed' = replayed,
        }
      },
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
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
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
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              clock' = clock,
            }
            | Result_Granted_ExchangeError_Err(failure) => all {
              match failure {
                | ExchangeError_InvalidGrant => all {
                  false,
                  sessions' = sessions,
                  consents' = consents,
                  requests' = requests,
                  codes' = codes,
                  tokens' = tokens,
                  clock' = clock,
                  grants' = grants,
                }
                | ExchangeError_CodeReplayed => all {
                  tokens' = revokeTokensOf(tokens, codeId),
                  sessions' = sessions,
                  consents' = consents,
                  requests' = requests,
                  codes' = codes,
                  clock' = clock,
                  grants' = grants,
                }
              },
            }
          },
        }
      },
    }
  }
  
  action step = any {
    startRequestAction,
    exchangeAction,
  }
  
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
  
  val allInvariants = and {
    singleExchange,
    replayRevokesTokens,
    exchangeBound,
    confidentialAuthenticated,
    authFailureKeepsState,
  }
  
  // 機密クライアントが認証して、コードの交換に成功する
  val reachConfidentialExchange = grants.exists(grant => (registeredClients.get(grant.client).clientType == ClientType_Confidential))
  
  // 公開クライアントが client_id と PKCE の code_verifier を提示して、コードの交換に成功する
  val reachPublicExchange = grants.exists(grant => (registeredClients.get(grant.client).clientType == ClientType_Public))
}
