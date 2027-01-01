module session {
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
  type RegisteredScopeError = | RegisteredScopeError_UnknownValue
  type Refusal = | Refusal_WrongBrowser | Refusal_NotPending | Refusal_NotNextOperation | Refusal_NotLoggedIn | Refusal_UnknownAccount | Refusal_AlreadyRegistered | Refusal_AccountMismatch
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type ExchangeError = | ExchangeError_InvalidClient | ExchangeError_InvalidGrant | ExchangeError_CodeReplayed
  type CodeState = | CodeState_Issued | CodeState_Used(TokenId)
  type TokenState = | TokenState_Active | TokenState_Revoked
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type RequestState = | RequestState_Pending(PendingState) | RequestState_Issued(CodeId) | RequestState_Failed(Failure)
  type RegistrationSource = | RegistrationSource_Preregistered | RegistrationSource_Document
  type Consent = { account: AccountId, client: ClientId, source: RegistrationSource, scope: Scope }
  type AuthRequest = { binding: RequestBindingId, client: ClientId, source: RegistrationSource, redirectUri: RedirectUri, scopes: Set[Scope], prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, nonce: Option_Nonce, clientState: Option_ClientState, expiresAt: int, state: RequestState }
  type StartParams = { browser: BrowserId, client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, challengeMethod: ChallengeMethodParam, nonce: Option_Nonce, clientState: Option_ClientState, responseType: ResponseTypeParam, scope: ScopeParam, requestObject: RequestObjectUse, malformed: bool, document: Option_DocumentResponse }
  type Code = { account: AccountId, client: ClientId, source: RegistrationSource, redirectUri: RedirectUri, codeChallenge: Option_CodeChallenge, nonce: Option_Nonce, scopes: Set[Scope], authTime: int, expiresAt: int, state: CodeState }
  type Token = { code: CodeId, account: AccountId, client: ClientId, scopes: Set[Scope], expiresAt: int, idToken: IdTokenClaims, state: TokenState }
  type Context = { accounts: Set[AccountId], session: (AccountId -> int), consents: Set[Consent] }
  type Advance = { context: Context, request: AuthRequest }
  type Started = { request: AuthRequest, code: Option_Code }
  type Granted = { code: Code, token: Token }
  type ExchangeInput = { client: ClientId, credentials: ClientCredentials, redirectUri: RedirectUri, verifier: Option_CodeVerifier }
  type Decision = | Decision_NeedsOperation(Operation) | Decision_Ready(AccountId)
  type Authorization = | Authorization_Waiting(PendingState) | Authorization_Granted(Code) | Authorization_Rejected(Failure)
  type Event = { kind: Operation, request: RequestId, presented: Option_RequestBindingId, account: AccountId, replacedExpired: bool }
  type Cancellation = { request: RequestId, browser: BrowserId, presented: Option_RequestBindingId }
  type FailedOperation = { request: RequestId, browser: BrowserId, presented: Option_RequestBindingId }
  type Issuance = { request: RequestId, browser: BrowserId, presented: Option_RequestBindingId, account: AccountId, code: CodeId, authTime: int, at: int, sessionAt: Option_Int, authenticatedAt: Option_Int }
  type Grant = { code: CodeId, token: TokenId, client: ClientId, credentials: ClientCredentials, redirectUri: RedirectUri, verifier: Option_CodeVerifier, at: int }
  type Replay = { code: CodeId, client: ClientId }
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
  type ClientSecret = str
  type ClientAuthentication = | ClientAuthentication_NoAuthentication | ClientAuthentication_SecretBasic(SecretDigest) | ClientAuthentication_SecretPost(SecretDigest)
  type ClientCredentials = | ClientCredentials_NoCredentials | ClientCredentials_BasicCredentials(ClientSecret) | ClientCredentials_PostCredentials(ClientSecret)
  type BasicCredential = { client: ClientId, secret: ClientSecret }
  type HeaderCredentials = | HeaderCredentials_NoHeader | HeaderCredentials_UnusableHeader | HeaderCredentials_BasicHeader(BasicCredential)
  type BodySecret = | BodySecret_NoSecret | BodySecret_UnreadableSecret | BodySecret_ReadableSecret(ClientSecret) | BodySecret_UnsupportedCredentials | BodySecret_CombinedCredentials
  type PresentedClient = { client: ClientId, credentials: ClientCredentials }
  type ClientRegistration = { applicationType: Option_ApplicationType, redirectUris: Set[RedirectUri], authentication: ClientAuthentication, scopes: Set[Scope] }
  type Nonce = str
  type ServerUri = str
  type IdTokenClaims = { issuer: ServerUri, subject: AccountId, audience: ClientId, expiresAt: int, issuedAt: int, authTime: int, nonce: Option_Nonce, acr: Option_AcrValue }
  type ScopeParam = str
  type ScopeToken = str
  type GrantedScope = str
  type ResponseTypeParam = str
  type ChallengeMethodParam = str
  type RequestObjectUse = | RequestObjectUse_Absent | RequestObjectUse_Request | RequestObjectUse_RequestUri
  type ClientState = str
  type ErrorCode = str
  type HeaderValue = str
  type GrantTypeParam = str
  type MetadataValue = str
  type TokenError = | TokenError_InvalidRequest | TokenError_InvalidClient | TokenError_InvalidGrant | TokenError_UnsupportedGrantType
  type AuthorizationResult = | AuthorizationResult_CodeIssued(AuthorizationCode) | AuthorizationResult_ErrorReturned(ErrorCode)
  type AuthorizationRedirect = { status: int, destination: RedirectUri, result: AuthorizationResult, clientState: Option_ClientState, issuer: ServerUri }
  type ErrorPage = { status: int, reason: PageReason }
  type UnverifiedDestination = { client: ClientId, redirectUri: RedirectUri }
  type TokenParams = { malformed: bool, grantType: GrantTypeParam, code: Option_AuthorizationCode, redirectUri: Option_RedirectUri, verifier: Option_CodeVerifier, client: Option_ClientId, header: HeaderCredentials, bodySecret: BodySecret }
  type TokenRequest = { code: CodeId, input: ExchangeInput }
  type TokenResponse = { status: int, accessToken: AccessToken, tokenType: HeaderValue, expiresIn: int, scope: GrantedScope, cacheControl: HeaderValue, pragma: HeaderValue }
  type TokenErrorResponse = { status: int, error: ErrorCode, challenge: Option_HeaderValue, cacheControl: HeaderValue, pragma: HeaderValue }
  type Endpoints = { authorization: ServerUri, token: ServerUri, userInfo: ServerUri, jwks: ServerUri }
  type ProviderMetadata = { issuer: ServerUri, authorizationEndpoint: ServerUri, tokenEndpoint: ServerUri, userinfoEndpoint: ServerUri, jwksUri: ServerUri, scopesSupported: Set[ScopeToken], claimsSupported: Set[ClaimName], responseTypesSupported: Set[ResponseTypeParam], responseModesSupported: Set[MetadataValue], grantTypesSupported: Set[GrantTypeParam], subjectTypesSupported: Set[MetadataValue], idTokenSigningAlgValuesSupported: Set[MetadataValue], tokenEndpointAuthMethodsSupported: Set[MetadataValue], codeChallengeMethodsSupported: Set[ChallengeMethodParam], promptValuesSupported: Set[MetadataValue], requestParameterSupported: bool, requestUriParameterSupported: bool, authorizationResponseIssParameterSupported: bool, clientIdMetadataDocumentSupported: bool, acrValuesSupported: Option_Set_AcrValue }
  type AuthorizationCode = str
  type AccessToken = str
  type BrowserSecret = str
  type RequestSecret = str
  type SecretDigest = str
  type ClaimName = str
  type PageReason = | PageReason_UnknownClient | PageReason_MismatchedRedirectUri | PageReason_ClientDocumentUnavailable | PageReason_ClientDocumentRejected | PageReason_UntrustedDestination | PageReason_AlreadyCompleted | PageReason_UnknownRequest
  type ConsentScreen = { account: Option_AccountId, scopes: Set[Scope] }
  type LoginTarget = | LoginTarget_AnyAccount | LoginTarget_Suggested(AccountId) | LoginTarget_Required(AccountId)
  type Screen = | Screen_Create | Screen_SelectAccount(Set[AccountId]) | Screen_Login(LoginTarget) | Screen_Consent(ConsentScreen)
  type InteractionPage = { status: int, client: ClientId, discovered: Option_ClientPresentation, screen: Screen, refusal: Option_Refusal }
  type CompletionPage = { discovered: Option_ClientPresentation }
  type AuthorizationResponse = | AuthorizationResponse_Interact(InteractionPage) | AuthorizationResponse_Complete(CompletionPage) | AuthorizationResponse_Redirect(AuthorizationRedirect) | AuthorizationResponse_ShowError(ErrorPage)
  type RequestCookie = { secret: RequestSecret, maxAge: int }
  type RequestCookieRetention = { candidates: Set[RequestId], droppedUntil: Option_Int }
  type StartResponse = { page: AuthorizationResponse, requestCookie: Option_RequestCookie, removedCookies: Set[RequestId] }
  type SignInResponse = { page: AuthorizationResponse, loginCookie: Option_BrowserSecret }
  type AuthorizationResponseInput = { request: Option_AuthRequest, presented: Option_RequestBindingId, context: Context, now: int, issued: Option_AuthorizationCode, refusal: Option_Refusal }
  type BearerError = | BearerError_Unauthenticated | BearerError_InvalidRequest | BearerError_InvalidToken
  type PresentedToken = | PresentedToken_NoToken | PresentedToken_UnreadableToken | PresentedToken_ReadableToken(AccessToken)
  type BearerParams = { malformed: bool, token: PresentedToken }
  type DisplayText = str
  type EmailAddress = str
  type PhoneNumber = str
  type Birthdate = str
  type TimeZoneName = str
  type LanguageTag = str
  type AddressText = str
  type AddressMember = str
  type WebUri = str
  type ClaimValue = | ClaimValue_Text(DisplayText) | ClaimValue_Email(EmailAddress) | ClaimValue_Phone(PhoneNumber) | ClaimValue_Date(Birthdate) | ClaimValue_Zone(TimeZoneName) | ClaimValue_Language(LanguageTag) | ClaimValue_Link(WebUri) | ClaimValue_Verified(bool) | ClaimValue_Timestamp(int) | ClaimValue_Address((AddressMember -> AddressText))
  type AccountEmail = { address: EmailAddress, verified: bool }
  type AccountPhone = { number: PhoneNumber, verified: bool }
  type PostalAddress = { formatted: Option_AddressText, streetAddress: Option_AddressText, locality: Option_AddressText, region: Option_AddressText, postalCode: Option_AddressText, country: Option_AddressText }
  type AccountClaims = { account: AccountId, name: Option_DisplayText, givenName: Option_DisplayText, familyName: Option_DisplayText, middleName: Option_DisplayText, nickname: Option_DisplayText, preferredUsername: Option_DisplayText, profile: Option_WebUri, picture: Option_WebUri, website: Option_WebUri, gender: Option_DisplayText, birthdate: Option_Birthdate, zoneinfo: Option_TimeZoneName, locale: Option_LanguageTag, updatedAt: Option_Int, email: Option_AccountEmail, phone: Option_AccountPhone, address: Option_PostalAddress }
  type UserInfo = { status: int, subject: AccountId, claims: (ClaimName -> ClaimValue), cacheControl: HeaderValue }
  type UserInfoError = | UserInfoError_Rejected(BearerError) | UserInfoError_AccountMismatch
  type UserInfoErrorResponse = { status: int, challenge: Option_HeaderValue, cacheControl: HeaderValue }
  type BearerErrorResponse = { status: int, challenge: HeaderValue, cacheControl: HeaderValue }
  type ClientLogin = { session: RequestId, code: CodeId, account: AccountId }
  type RegistrationRule = | RegistrationRule_RedirectUrisPresent | RegistrationRule_NativePublicClient | RegistrationRule_UriInterpretable | RegistrationRule_NoFragment | RegistrationRule_NoUserinfo | RegistrationRule_WebNoHttp | RegistrationRule_WebNoCustomScheme | RegistrationRule_NativeHttpLoopbackOnly | RegistrationRule_NativeSchemeHasPeriod | RegistrationRule_NativeLocalhostWarned | RegistrationRule_ScopesIncludeOpenid
  type RegistrationFindings = { violations: Set[RegistrationRule], warnings: Set[RegistrationRule], unevaluated: Set[RegistrationRule] }
  type AcrValue = str
  type AuthenticationContext = { value: AcrValue, satisfiedByLoginsAfter: int }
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
  type AuthorizationQuery = { client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: Option_CodeChallenge, challengeMethod: ChallengeMethodParam, nonce: Option_Nonce, clientState: Option_ClientState, responseType: ResponseTypeParam, scope: ScopeParam, requestObject: RequestObjectUse, malformed: bool }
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
  type Option_AccountClaims = | Option_AccountClaims_Some(AccountClaims) | Option_AccountClaims_None
  type Option_AccountEmail = | Option_AccountEmail_Some(AccountEmail) | Option_AccountEmail_None
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_AccountPhone = | Option_AccountPhone_Some(AccountPhone) | Option_AccountPhone_None
  type Option_AcrValue = | Option_AcrValue_Some(AcrValue) | Option_AcrValue_None
  type Option_AddressText = | Option_AddressText_Some(AddressText) | Option_AddressText_None
  type Option_ApplicationType = | Option_ApplicationType_Some(ApplicationType) | Option_ApplicationType_None
  type Option_AuthRequest = | Option_AuthRequest_Some(AuthRequest) | Option_AuthRequest_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_AuthenticationContext = | Option_AuthenticationContext_Some(AuthenticationContext) | Option_AuthenticationContext_None
  type Option_AuthorizationCode = | Option_AuthorizationCode_Some(AuthorizationCode) | Option_AuthorizationCode_None
  type Option_Birthdate = | Option_Birthdate_Some(Birthdate) | Option_Birthdate_None
  type Option_BrowserId = | Option_BrowserId_Some(BrowserId) | Option_BrowserId_None
  type Option_BrowserSecret = | Option_BrowserSecret_Some(BrowserSecret) | Option_BrowserSecret_None
  type Option_ClaimValue = | Option_ClaimValue_Some(ClaimValue) | Option_ClaimValue_None
  type Option_ClientDocument = | Option_ClientDocument_Some(ClientDocument) | Option_ClientDocument_None
  type Option_ClientId = | Option_ClientId_Some(ClientId) | Option_ClientId_None
  type Option_ClientPresentation = | Option_ClientPresentation_Some(ClientPresentation) | Option_ClientPresentation_None
  type Option_ClientState = | Option_ClientState_Some(ClientState) | Option_ClientState_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_CodeChallenge = | Option_CodeChallenge_Some(CodeChallenge) | Option_CodeChallenge_None
  type Option_CodeVerifier = | Option_CodeVerifier_Some(CodeVerifier) | Option_CodeVerifier_None
  type Option_DisplayText = | Option_DisplayText_Some(DisplayText) | Option_DisplayText_None
  type Option_DocumentAuthMethod = | Option_DocumentAuthMethod_Some(DocumentAuthMethod) | Option_DocumentAuthMethod_None
  type Option_DocumentFailure = | Option_DocumentFailure_Some(DocumentFailure) | Option_DocumentFailure_None
  type Option_DocumentResponse = | Option_DocumentResponse_Some(DocumentResponse) | Option_DocumentResponse_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_ExchangeError = | Option_ExchangeError_Some(ExchangeError) | Option_ExchangeError_None
  type Option_HeaderValue = | Option_HeaderValue_Some(HeaderValue) | Option_HeaderValue_None
  type Option_Int = | Option_Int_Some(int) | Option_Int_None
  type Option_LanguageTag = | Option_LanguageTag_Some(LanguageTag) | Option_LanguageTag_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Option_Nonce = | Option_Nonce_Some(Nonce) | Option_Nonce_None
  type Option_PostalAddress = | Option_PostalAddress_Some(PostalAddress) | Option_PostalAddress_None
  type Option_PresentedClient = | Option_PresentedClient_Some(PresentedClient) | Option_PresentedClient_None
  type Option_RedirectError = | Option_RedirectError_Some(RedirectError) | Option_RedirectError_None
  type Option_RedirectUri = | Option_RedirectUri_Some(RedirectUri) | Option_RedirectUri_None
  type Option_Refusal = | Option_Refusal_Some(Refusal) | Option_Refusal_None
  type Option_RequestBindingId = | Option_RequestBindingId_Some(RequestBindingId) | Option_RequestBindingId_None
  type Option_RequestCookie = | Option_RequestCookie_Some(RequestCookie) | Option_RequestCookie_None
  type Option_RequestSecret = | Option_RequestSecret_Some(RequestSecret) | Option_RequestSecret_None
  type Option_Set_AcrValue = | Option_Set_AcrValue_Some(Set[AcrValue]) | Option_Set_AcrValue_None
  type Option_Set_DocumentAuthMethod = | Option_Set_DocumentAuthMethod_Some(Set[DocumentAuthMethod]) | Option_Set_DocumentAuthMethod_None
  type Option_Set_DocumentGrantType = | Option_Set_DocumentGrantType_Some(Set[DocumentGrantType]) | Option_Set_DocumentGrantType_None
  type Option_Set_DocumentResponseType = | Option_Set_DocumentResponseType_Some(Set[DocumentResponseType]) | Option_Set_DocumentResponseType_None
  type Option_TimeZoneName = | Option_TimeZoneName_Some(TimeZoneName) | Option_TimeZoneName_None
  type Option_Token = | Option_Token_Some(Token) | Option_Token_None
  type Option_UriFragment = | Option_UriFragment_Some(UriFragment) | Option_UriFragment_None
  type Option_UriPort = | Option_UriPort_Some(UriPort) | Option_UriPort_None
  type Option_UriQuery = | Option_UriQuery_Some(UriQuery) | Option_UriQuery_None
  type Option_UriUserinfo = | Option_UriUserinfo_Some(UriUserinfo) | Option_UriUserinfo_None
  type Option_WebUri = | Option_WebUri_Some(WebUri) | Option_WebUri_None
  type Result_Advance_Refusal = | Result_Advance_Refusal_Ok(Advance) | Result_Advance_Refusal_Err(Refusal)
  type Result_AuthRequest_Refusal = | Result_AuthRequest_Refusal_Ok(AuthRequest) | Result_AuthRequest_Refusal_Err(Refusal)
  type Result_ClientDocument_DocumentFailure = | Result_ClientDocument_DocumentFailure_Ok(ClientDocument) | Result_ClientDocument_DocumentFailure_Err(DocumentFailure)
  type Result_ClientRegistration_DocumentFailure = | Result_ClientRegistration_DocumentFailure_Ok(ClientRegistration) | Result_ClientRegistration_DocumentFailure_Err(DocumentFailure)
  type Result_ClientRegistration_NoRedirectReason = | Result_ClientRegistration_NoRedirectReason_Ok(ClientRegistration) | Result_ClientRegistration_NoRedirectReason_Err(NoRedirectReason)
  type Result_Granted_ExchangeError = | Result_Granted_ExchangeError_Ok(Granted) | Result_Granted_ExchangeError_Err(ExchangeError)
  type Result_PendingState_Refusal = | Result_PendingState_Refusal_Ok(PendingState) | Result_PendingState_Refusal_Err(Refusal)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  type Result_Set_Scope_RegisteredScopeError = | Result_Set_Scope_RegisteredScopeError_Ok(Set[Scope]) | Result_Set_Scope_RegisteredScopeError_Err(RegisteredScopeError)
  type Result_Started_Refusal = | Result_Started_Refusal_Ok(Started) | Result_Started_Refusal_Err(Refusal)
  type Result_TokenId_BearerError = | Result_TokenId_BearerError_Ok(TokenId) | Result_TokenId_BearerError_Err(BearerError)
  type Result_TokenRequest_TokenError = | Result_TokenRequest_TokenError_Ok(TokenRequest) | Result_TokenRequest_TokenError_Err(TokenError)
  type Result_UnverifiedDestination_PageReason = | Result_UnverifiedDestination_PageReason_Ok(UnverifiedDestination) | Result_UnverifiedDestination_PageReason_Err(PageReason)
  type Result_UriParts_UriError = | Result_UriParts_UriError_Ok(UriParts) | Result_UriParts_UriError_Err(UriError)
  type Result_UserInfo_UserInfoError = | Result_UserInfo_UserInfoError_Ok(UserInfo) | Result_UserInfo_UserInfoError_Err(UserInfoError)
  pure val codeLifetime: Duration = 2
  pure val accessTokenLifetime: Duration = 1
  pure val requestLifetime: Duration = 4
  pure val requestCookieLimit: int = 2
  pure val issuer: ServerUri = "server_issuer"
  pure val idTokenLifetime: Duration = 3600
  pure val authenticationContext: Option_AuthenticationContext = Option_AuthenticationContext_Some({ value: "acr_password", satisfiedByLoginsAfter: 1 })
  pure val registeredClients: (ClientId -> ClientRegistration) = Map(("c1", { applicationType: Option_ApplicationType_None, redirectUris: Set("uri_callback"), authentication: ClientAuthentication_SecretBasic("digest_1"), scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c2", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_callback_slash"), authentication: ClientAuthentication_SecretPost("digest_2"), scopes: Set(Scope_Openid, Scope_Profile) }), ("c3", { applicationType: Option_ApplicationType_Some(ApplicationType_Native), redirectUris: Set("uri_custom", "uri_loopback", "uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }), ("c4", { applicationType: Option_ApplicationType_Some(ApplicationType_Web), redirectUris: Set("uri_web_loopback"), authentication: ClientAuthentication_NoAuthentication, scopes: Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone) }))
  pure val loopbackHosts: Set[UriHost] = Set("host_v4", "host_v6", "host_localhost")
  pure val initialPending: PendingState = { selected: Option_AccountId_None, done: Set(), authenticated: Option_Authentication_None }
  pure val supportedResponseTypes: Set[ResponseTypeParam] = Set("response_type_code")
  pure val supportedChallengeMethods: Set[ChallengeMethodParam] = Set("method_s256")
  pure val supportedScopes: Set[Scope] = Set(Scope_Openid, Scope_Profile, Scope_Email, Scope_Address, Scope_Phone)
  pure val profileClaims: Set[ClaimName] = Set("claim_name", "claim_family_name", "claim_given_name", "claim_middle_name", "claim_nickname", "claim_preferred_username", "claim_profile", "claim_picture", "claim_website", "claim_gender", "claim_birthdate", "claim_zoneinfo", "claim_locale", "claim_updated_at")
  pure val emailClaims: Set[ClaimName] = Set("claim_email", "claim_email_verified")
  pure val addressClaims: Set[ClaimName] = Set("claim_address")
  pure val phoneClaims: Set[ClaimName] = Set("claim_phone_number", "claim_phone_number_verified")
  pure val subjectClaims: Set[ClaimName] = Set("claim_sub")
  pure val idTokenClaimNames: Set[ClaimName] = Set("claim_iss", "claim_sub", "claim_aud", "claim_exp", "claim_iat", "claim_auth_time", "claim_nonce")
  pure val redirectStatus: int = 303
  pure val successStatus: int = 200
  pure val badRequestStatus: int = 400
  pure val unauthorizedStatus: int = 401
  pure val serverErrorStatus: int = 500
  pure val clientChallenge: HeaderValue = "header_basic"
  pure val noStore: HeaderValue = "header_no_store"
  pure val noCache: HeaderValue = "header_no_cache"
  pure val bearer: HeaderValue = "header_bearer"
  pure val supportedGrantTypes: Set[GrantTypeParam] = Set("grant_type_code")
  pure val signingAlgorithms: Set[MetadataValue] = Set("metadata_rs256")
  pure val issInResponseSupported: bool = true
  pure val requestObjectSupported: bool = false
  pure val endpoints: Endpoints = { authorization: "server_authorize", token: "server_token", userInfo: "server_userinfo", jwks: "server_jwks" }
  pure val clientIdMetadataDocuments: ClientIdMetadataDocuments = ClientIdMetadataDocuments_Enabled
  pure val maxDocumentBytes: int = 5120
  pure val sharedSecretMethods: Set[DocumentAuthMethod] = Set("client_secret_basic", "client_secret_post", "client_secret_jwt")
  pure val documentGrantTypes: Set[DocumentGrantType] = Set("authorization_code")
  pure val documentResponseTypes: Set[DocumentResponseType] = Set("code")
  pure val documentClientScopes: Set[Scope] = Set(Scope_Openid)
  pure val accountIds: Set[AccountId] = Set("a1", "a2")
  pure val browserIds: Set[BrowserId] = Set("b1", "b2", "b3", "b4", "b5", "b6")
  pure val clientCandidates: Set[ClientId] = Set("c1", "c2", "cx", "c3", "c4", "client_document", "attacker_document")
  pure val requestIds: Set[RequestId] = Set("q1", "q2", "q3")
  pure val codeValues: Set[AuthorizationCode] = Set("code_1", "code_2")
  pure val tokenValues: Set[AccessToken] = Set("token_1", "token_2", "token_3")
  pure val requestSecrets: Set[RequestSecret] = Set("request_1", "request_2")
  pure val browserSecrets: Set[BrowserSecret] = Set("browser_1", "browser_2", "browser_3", "browser_4", "browser_5", "browser_6")
  pure val presentedChoices: Set[Option_RequestBindingId] = Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2"))
  pure val requestCookieChoices: Set[(RequestId -> Option_RequestBindingId)] = Set(Map(), Map(("q3", Option_RequestBindingId_None)), Map(("q3", Option_RequestBindingId_Some("h1"))), Map(("q3", Option_RequestBindingId_Some("h2"))), Map(("q2", Option_RequestBindingId_None)), Map(("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_None)), Map(("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q2", Option_RequestBindingId_Some("h1"))), Map(("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_None)), Map(("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q2", Option_RequestBindingId_Some("h2"))), Map(("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_None)), Map(("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_None), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h1")), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_None), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h1")), ("q3", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h2"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_None)), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h1"))), Map(("q1", Option_RequestBindingId_Some("h2")), ("q2", Option_RequestBindingId_Some("h2")), ("q3", Option_RequestBindingId_Some("h2"))))
  pure val maxTime: int = 3
  pure val maxAgeChoices: Set[Option_Duration] = Set(Option_Duration_None, Option_Duration_Some(0), Option_Duration_Some(1))
  pure val hintChoices: Set[Option_AccountId] = Set(Option_AccountId_None, Option_AccountId_Some("a1"), Option_AccountId_Some("a2"))
  pure val uriChoices: Set[RedirectUri] = Set("uri_callback", "uri_callback_slash", "uri_attacker", "uri_http", "uri_custom", "uri_loopback", "uri_loopback_port", "uri_loopback_path", "uri_loopback_host", "uri_web_loopback", "uri_web_loopback_port", "uri_address")
  pure val promptChoices: Set[PromptParam] = Set("prompt_empty", "prompt_none", "prompt_login", "prompt_consent", "prompt_select_account", "prompt_create", "prompt_none_login", "prompt_create_login", "prompt_login_consent", "prompt_select_account_login", "prompt_select_account_login_consent", "prompt_unknown", "prompt_double_space", "prompt_upper")
  pure val verifierChoices: Set[Option_CodeVerifier] = Set(Option_CodeVerifier_None, Option_CodeVerifier_Some("verifier_rfc"), Option_CodeVerifier_Some("verifier_a"), Option_CodeVerifier_Some("verifier_b"))
  pure val credentialChoices: Set[ClientCredentials] = Set(ClientCredentials_NoCredentials, ClientCredentials_BasicCredentials("secret_1"), ClientCredentials_BasicCredentials("secret_2"), ClientCredentials_PostCredentials("secret_1"), ClientCredentials_PostCredentials("secret_2"))
  pure val pkceChoices: Set[PkceRequirement] = Set(PkceRequirement_PublicClients, PkceRequirement_AllClients)
  pure val scenarioChoices: Set[int] = Set(0, 1, 2, 3, 4, 5, 6)
  pure val nonceChoices: Set[Option_Nonce] = Set(Option_Nonce_None, Option_Nonce_Some("nonce_1"), Option_Nonce_Some("nonce_2"))
  pure val clientStateChoices: Set[Option_ClientState] = Set(Option_ClientState_None, Option_ClientState_Some("client_state_1"), Option_ClientState_Some("client_state_2"))
  pure val responseTypeChoices: Set[ResponseTypeParam] = Set("response_type_code", "response_type_empty", "response_type_token")
  pure val scopeChoices: Set[ScopeParam] = Set("scope_openid", "scope_openid_profile", "scope_openid_email", "scope_openid_contact", "scope_empty", "scope_profile", "scope_similar")
  pure val challengeMethodChoices: Set[ChallengeMethodParam] = Set("method_s256", "method_empty", "method_plain")
  pure val requestObjectChoices: Set[RequestObjectUse] = Set(RequestObjectUse_Absent, RequestObjectUse_Request, RequestObjectUse_RequestUri)
  pure val malformedChoices: Set[bool] = Set(false, true)
  pure val documentChoices: Set[Option_DocumentResponse] = Set(Option_DocumentResponse_None, Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback_slash"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_Some(Set("none", "private_key_jwt")), authMethod: Option_DocumentAuthMethod_Some("private_key_jwt"), grantTypes: Option_Set_DocumentGrantType_Some(Set("authorization_code", "refresh_token")), responseTypes: Option_Set_DocumentResponseType_Some(Set("code", "token")), credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_loopback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_web_loopback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_address"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_custom"), applicationType: Option_ApplicationType_Some(ApplicationType_Native), authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_loopback"), applicationType: Option_ApplicationType_Some(ApplicationType_Web), authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_http"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set(), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 404, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 503, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_None }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set(DocumentCredential_ClientSecret) }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set(DocumentCredential_ClientSecretExpiresAt) }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set(DocumentCredential_Jwks, DocumentCredential_PrivateKey) }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set(DocumentCredential_Jwks, DocumentCredential_JwksUri) }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_Some(Set("none", "client_secret_post")), authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_Some("private_key_jwt"), grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_Some(Set("none")), authMethod: Option_DocumentAuthMethod_Some("private_key_jwt"), grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_Some(Set("refresh_token")), responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("client_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_Some(Set("token")), credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("attacker_document"), redirectUris: Set("uri_attacker"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("attacker_document"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("c1"), redirectUris: Set("uri_attacker"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }), Option_DocumentResponse_Some({ status: 200, document: Option_ClientDocument_Some({ clientId: Option_ClientId_Some("cx"), redirectUris: Set("uri_callback"), applicationType: Option_ApplicationType_None, authMethods: Option_Set_DocumentAuthMethod_None, authMethod: Option_DocumentAuthMethod_None, grantTypes: Option_Set_DocumentGrantType_None, responseTypes: Option_Set_DocumentResponseType_None, credentials: Set() }) }))
  pure val attackerVerifiers: Set[Option_CodeVerifier] = Set(Option_CodeVerifier_None, Option_CodeVerifier_Some("verifier_a"))
  pure val attackerCredentials: Set[ClientCredentials] = Set(ClientCredentials_NoCredentials, ClientCredentials_PostCredentials("secret_2"))
  pure val tabIds: Set[TabId] = Set("t1", "t2")
  pure val userRequestIds: Set[RequestId] = Set("q1", "q2", "q3")
  pure val initialCookies: Set[Option_BrowserId] = Set(Option_BrowserId_None, Option_BrowserId_Some("b1"))
  pure val requestSecretsOfTabs: (RequestId -> RequestSecret) = Map(("q1", "request_1"), ("q2", "request_2"), ("q3", "request_3"))
  pure val startBrowsersOfTabs: (RequestId -> BrowserId) = Map(("q1", "b1"), ("q2", "b2"), ("q3", "b3"))
  pure val loginSecretsOfRenewals: (int -> BrowserSecret) = Map((0, "browser_4"), (1, "browser_5"), (2, "browser_6"))
  pure val userAccounts: Set[AccountId] = Set("a1")
  pure val attackerAccounts: Set[AccountId] = Set("a2")
  pure val attackerRequestIds: Set[RequestId] = Set("q1", "q2", "q3")
  
  // S256 の code_challenge を code_verifier から計算する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def s256Challenge(verifier: CodeVerifier): CodeChallenge = if ((verifier == "verifier_rfc")) "challenge_rfc" else if ((verifier == "verifier_a")) "challenge_a" else "challenge_b"
  
  // 設定で渡す認可リクエストの有効期間が、許す範囲にあるか判定する
  // 制約 session/config/request-lifetime: 認可リクエストの有効期間は、1秒以上86400秒以下とする
  //   出典: saniwa/request/lifetime 設計判断
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def requestLifetimeAllowed(lifetime: Duration): bool = ((lifetime > 0) and (lifetime <= 86400))
  
  // 認可リクエストの期限を、開始時刻に設定の有効期間を足して求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def requestExpiryAt(startedAt: int): int = if (((startedAt + requestLifetime) > maxTime)) (maxTime + 1) else (startedAt + requestLifetime)
  
  // 認可コードから、保存に使う識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def codeIdOf(code: AuthorizationCode): CodeId = if ((code == "code_1")) "k1" else "k2"
  
  // アクセストークンから、保存に使う識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def tokenIdOf(token: AccessToken): TokenId = if ((token == "token_1")) "t1" else if ((token == "token_2")) "t2" else "t3"
  
  // Cookie の値から、ブラウザの識別子を求める
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def browserIdOf(secret: BrowserSecret): BrowserId = if ((secret == "browser_1")) "b1" else if ((secret == "browser_2")) "b2" else if ((secret == "browser_3")) "b3" else if ((secret == "browser_4")) "b4" else if ((secret == "browser_5")) "b5" else "b6"
  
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
  // 制約 session/registration/scopes-openid: 登録する scope は openid を含む
  //   出典: saniwa/scope/openid-required 設計判断
  // 制約 session/registration/redirect-uris-present: redirect_uri を1つ以上登録する
  //   出典: oidc-dcr/redirect-uris/required OpenID Connect Dynamic Client Registration 1.0 2 (REQUIRED)
  // 制約 session/registration/native-public-client: ネイティブクライアントは、認証情報を登録しない
  //   出典: rfc8252/native/registered-as-native RFC 8252 8.4 (MUST)
  //   出典: rfc8252/client-auth/no-shared-secret RFC 8252 8.5 (NOT RECOMMENDED)
  //   出典: rfc8252/client-auth/shared-secret-as-public RFC 8252 8.5 (MUST)
  //   出典: saniwa/client/native-public-only 設計判断
  pure def registrationFindings(registration: ClientRegistration): RegistrationFindings = mergeFindings({ violations: (if (registration.scopes.contains(Scope_Openid)) Set() else Set(RegistrationRule_ScopesIncludeOpenid)).union(if ((registration.redirectUris.size() > 0)) Set() else Set(RegistrationRule_RedirectUrisPresent)).union(if (((effectiveApplicationType(registration.applicationType) == ApplicationType_Native) implies (registration.authentication == ClientAuthentication_NoAuthentication))) Set() else Set(RegistrationRule_NativePublicClient)), warnings: Set(), unevaluated: Set() }, registration.redirectUris.fold({ violations: Set(), warnings: Set(), unevaluated: Set() }, (found, uri) => mergeFindings(found, redirectUriFindings(effectiveApplicationType(registration.applicationType), uri))))
  
  // 設定で渡すすべてのクライアントが、登録時の規則に適合するか判定する
  // 制約 session/config/registered-clients: 登録時の規則に反するクライアントを、設定で受け付けない
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def registeredClientsAllowed(clients: (ClientId -> ClientRegistration)): bool = clients.keys().forall(id => (registrationFindings(clients.get(id)).violations.size() == 0))
  
  // 発行者の識別子かエンドポイントの URI を部品に分ける。解釈できなければ失敗を返す
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/server-uri/interpretation: 解釈できない発行者の識別子とエンドポイントは、失敗として返す
  //   出典: saniwa/config/server-uris 設計判断
  //   出典: saniwa/redirect-uri/verbatim-text 設計判断
  pure def parseServerUri(uri: ServerUri): Result_UriParts_UriError = if ((uri == "server_issuer")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_none", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_authorize")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_authorize", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_token")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_token", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_userinfo")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_userinfo", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else if ((uri == "server_jwks")) Result_UriParts_UriError_Ok({ scheme: "scheme_https", hasAuthority: true, userinfo: Option_UriUserinfo_None, host: "host_op", port: Option_UriPort_None, path: "path_jwks", query: Option_UriQuery_None, fragment: Option_UriFragment_None }) else Result_UriParts_UriError_Err(UriError_Unparseable)
  
  // https の URL で、クエリもフラグメントも userinfo も含まないか判定する
  // 制約 session/server-uri/plain-https: 発行者の識別子とエンドポイントは https の URL で、クエリもフラグメントも userinfo も含まない
  //   出典: saniwa/config/server-uris 設計判断
  pure def plainHttpsUri(uri: ServerUri): bool = match parseServerUri(uri) {
    | Result_UriParts_UriError_Ok(parts) => ((((parts.scheme == "scheme_https") and (parts.query == Option_UriQuery_None)) and (parts.fragment == Option_UriFragment_None)) and (parts.userinfo == Option_UriUserinfo_None))
    | Result_UriParts_UriError_Err(_) => false
  }
  
  // 設定で渡す発行者の識別子が、https の URL で、クエリもフラグメントも userinfo も含まないか判定する
  // 制約 session/config/issuer: 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない
  //   出典: oidc-core/id-token/iss-url OpenID Connect Core 1.0 2 (語なし)
  //   出典: rfc9207/iss/https-url RFC 9207 2 (MUST)
  //   出典: saniwa/config/checked-at-start 設計判断
  //   出典: saniwa/config/server-uris 設計判断
  pure def issuerAllowed(uri: ServerUri): bool = plainHttpsUri(uri)
  
  // 設定で渡す ID Token の有効期間が、許す範囲にあるか判定する
  // 制約 session/config/id-token-lifetime: ID Token の有効期間は、1秒以上86400秒以下とする
  //   出典: saniwa/id-token/lifetime 設計判断
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def idTokenLifetimeAllowed(lifetime: Duration): bool = ((lifetime > 0) and (lifetime <= 86400))
  
  // 認証リクエストの nonce を、変えずに ID Token の nonce とする
  // 制約 session/id-token/nonce: 認証リクエストに nonce があれば、同じ値を ID Token に含める
  //   出典: oidc-core/id-token/nonce OpenID Connect Core 1.0 2 (MUST)
  //   出典: oidc-core/id-token/nonce-untouched OpenID Connect Core 1.0 2 (SHOULD)
  pure def nonceClaimOf(code: Code): Option_Nonce = match code.nonce {
    | Option_Nonce_Some(value) => Option_Nonce_Some(value)
    | Option_Nonce_None => Option_Nonce_None
  }
  
  // 認証の時刻から、ID Token の acr を決める。設定の時刻より後の認証にだけ、設定の値を返す
  // 制約 session/id-token/acr-unconfigured: 認証の水準を設定していなければ、acr を返さない
  //   出典: saniwa/id-token/acr 設計判断
  // 制約 session/id-token/acr-after-switch: 認証の時刻が設定の時刻より後の場合だけ、設定の値を acr にする
  //   出典: oidc-core/id-token/acr OpenID Connect Core 1.0 2 (OPTIONAL)
  //   出典: saniwa/id-token/acr 設計判断
  pure def acrOf(authTime: int): Option_AcrValue = match authenticationContext {
    | Option_AuthenticationContext_Some(context) => if ((authTime > context.satisfiedByLoginsAfter)) Option_AcrValue_Some(context.value) else Option_AcrValue_None
    | Option_AuthenticationContext_None => Option_AcrValue_None
  }
  
  // 交換するコードと現在時刻から、ID Token の内容を作る
  pure def idTokenClaimsOf(code: Code, now: int): IdTokenClaims = { issuer: issuer, subject: code.account, audience: code.client, expiresAt: (now + idTokenLifetime), issuedAt: now, authTime: code.authTime, nonce: nonceClaimOf(code), acr: acrOf(code.authTime) }
  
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
  
  // クライアントのメタデータ文書として読み取る上限のバイト数を返す。外側の層は、本文がこの大きさを超えたら読み取りを打ち切り、documentRegistration の document に None を渡す
  pure val documentReadLimit: int = maxDocumentBytes
  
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
  
  // 設定で渡す、文書で登録するクライアントの scope が、openid を含むか判定する
  // 制約 session/config/document-client-scopes: 文書で登録するクライアントに許可する scope は openid を含む
  //   出典: saniwa/client-document/scope-by-setting 設計判断
  //   出典: saniwa/scope/openid-required 設計判断
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def documentClientScopesAllowed(scopes: Set[Scope]): bool = scopes.contains(Scope_Openid)
  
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
  
  // scope の値を、リクエストとメタデータと応答で使う文字列にする
  // 制約 session/scope/token: scope の値の文字列は openid、profile、email、address、phone とする
  //   出典: saniwa/scope/standard 設計判断
  pure def scopeToken(scope: Scope): ScopeToken = match scope {
    | Scope_Openid => "scope_token_openid"
    | Scope_Profile => "scope_token_profile"
    | Scope_Email => "scope_token_email"
    | Scope_Address => "scope_token_address"
    | Scope_Phone => "scope_token_phone"
  }
  
  // scope の空白で区切った値のうち、対応するものを集める。大文字小文字を区別し、ほかの値は無視する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 制約 session/scope/understood: 認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する
  //   出典: oidc-core/scope/unknown-ignored OpenID Connect Core 1.0 3.1.2.1 (SHOULD)
  //   出典: saniwa/scope/standard 設計判断
  pure def requestedScopes(scope: ScopeParam): Set[Scope] = if ((scope == "scope_openid")) Set(Scope_Openid) else if ((scope == "scope_openid_profile")) Set(Scope_Openid, Scope_Profile) else if ((scope == "scope_openid_email")) Set(Scope_Openid, Scope_Email) else if ((scope == "scope_openid_contact")) Set(Scope_Openid, Scope_Address, Scope_Phone) else if ((scope == "scope_empty")) Set() else if ((scope == "scope_profile")) Set(Scope_Profile) else if ((scope == "scope_similar")) Set() else Set()
  
  // クライアントに登録する scope の空白で区切った値を、集合にする。大文字小文字を区別し、対応しない値があれば失敗を返す
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  pure def parseRegisteredScopes(raw: ScopeParam): Result_Set_Scope_RegisteredScopeError = if ((raw == "scope_openid")) Result_Set_Scope_RegisteredScopeError_Ok(Set(Scope_Openid)) else if ((raw == "scope_openid_profile")) Result_Set_Scope_RegisteredScopeError_Ok(Set(Scope_Openid, Scope_Profile)) else if ((raw == "scope_openid_email")) Result_Set_Scope_RegisteredScopeError_Ok(Set(Scope_Openid, Scope_Email)) else if ((raw == "scope_openid_contact")) Result_Set_Scope_RegisteredScopeError_Ok(Set(Scope_Openid, Scope_Address, Scope_Phone)) else if ((raw == "scope_empty")) Result_Set_Scope_RegisteredScopeError_Ok(Set()) else if ((raw == "scope_profile")) Result_Set_Scope_RegisteredScopeError_Ok(Set(Scope_Profile)) else if ((raw == "scope_similar")) Result_Set_Scope_RegisteredScopeError_Err(RegisteredScopeError_UnknownValue) else Result_Set_Scope_RegisteredScopeError_Err(RegisteredScopeError_UnknownValue)
  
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
    | Decision_Ready(account) => Authorization_Granted({ account: account, client: req.client, source: req.source, redirectUri: req.redirectUri, codeChallenge: req.codeChallenge, nonce: req.nonce, scopes: req.scopes, authTime: authTimeOf(ctx.session, account, now), expiresAt: (now + codeLifetime), state: CodeState_Issued })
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
    | Result_ClientRegistration_NoRedirectReason_Err(reason) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, nonce: params.nonce, clientState: params.clientState, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_NotRedirected(reason))) }, code: Option_Code_None }
    | Result_ClientRegistration_NoRedirectReason_Ok(registration) => match checkDestination(registration, params.redirectUri) {
        | Option_NoRedirectReason_Some(reason) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: Set(), prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, nonce: params.nonce, clientState: params.clientState, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_NotRedirected(reason))) }, code: Option_Code_None }
        | Option_NoRedirectReason_None => {
            val granted = requestedScopes(params.scope).filter(requested => registration.scopes.contains(requested))
            match parameterError(params, granted) {
              | Option_RedirectError_Some(error) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, nonce: params.nonce, clientState: params.clientState, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(error))) }, code: Option_Code_None }
              | Option_RedirectError_None => match parsePrompt(params.prompt) {
                  | Result_Set_Prompt_PromptError_Err(_) => { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, nonce: params.nonce, clientState: params.clientState, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(RedirectError_InvalidRequest))) }, code: Option_Code_None }
                  | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, nonce: params.nonce, clientState: params.clientState, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(RedirectError_InvalidRequest))) }, code: Option_Code_None } else if (((params.codeChallenge == Option_CodeChallenge_None) and pkceRequired(settings, registration.authentication))) { request: { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, nonce: params.nonce, clientState: params.clientState, expiresAt: requestExpiryAt(now), state: RequestState_Failed(startFailureOf(params.client, Failure_Redirected(RedirectError_InvalidRequest))) }, code: Option_Code_None } else {
                      val base = { binding: binding, client: params.client, source: registrationSourceOf(params.client), redirectUri: params.redirectUri, scopes: granted, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, nonce: params.nonce, clientState: params.clientState, expiresAt: requestExpiryAt(now), state: RequestState_Pending(initialPending) }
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
  pure def eventsOf(request: RequestId, presented: Option_RequestBindingId, before: AuthRequest, after: AuthRequest, session: (AccountId -> int), now: int): Set[Event] = match after.state {
    | RequestState_Pending(pending) => match pending.selected {
        | Option_AccountId_Some(account) => pending.done.exclude(doneOf(before.state)).map(operation => { kind: operation, request: request, presented: presented, account: account, replacedExpired: ((operation == Operation_Login) and expiredAuth(account, session, before.maxAge, now)) })
        | Option_AccountId_None => Set()
      }
    | RequestState_Issued(_) => Set()
    | RequestState_Failed(_) => Set()
  }
  
  // コードの発行を検査用の履歴として記録する。発行時点のログインの認証時刻と、リクエスト内の認証の時刻も記録する
  pure def issuanceOf(request: RequestId, actor: BrowserId, presented: Option_RequestBindingId, code: Code, codeId: CodeId, session: (AccountId -> int), now: int, authenticated: Option_Authentication): Issuance = { request: request, browser: actor, presented: presented, account: code.account, code: codeId, authTime: code.authTime, at: now, sessionAt: if (session.keys().contains(code.account)) Option_Int_Some(session.get(code.account)) else Option_Int_None, authenticatedAt: match authenticationFor(authenticated, code.account) {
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
  pure def exchangeCode(code: Code, input: ExchangeInput, now: int, tokenId: TokenId, codeId: CodeId): Result_Granted_ExchangeError = if (clientAuthenticated(input.client, input.credentials)) if ((clientMatches(code, input.client) and codeSourceMatches(code))) if (replayDetected(code)) Result_Granted_ExchangeError_Err(ExchangeError_CodeReplayed) else if (((redirectMatches(code, input.redirectUri) and verifierMatches(code, input.verifier)) and notExpired(code, now))) Result_Granted_ExchangeError_Ok({ code: code.with("state", CodeState_Used(tokenId)), token: { code: codeId, account: code.account, client: code.client, scopes: code.scopes, expiresAt: (now + accessTokenLifetime), idToken: idTokenClaimsOf(code, now), state: TokenState_Active } }) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidClient)
  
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
    | CodeState_Used(tokenId) => if (tokens.keys().contains(tokenId)) tokens.put(tokenId, tokens.get(tokenId).with("state", TokenState_Revoked)) else tokens
  }
  
  // コードの交換の成功を検査用の履歴として記録する
  pure def grantOf(codeId: CodeId, input: ExchangeInput, tokenId: TokenId, now: int): Grant = { code: codeId, token: tokenId, client: input.client, credentials: input.credentials, redirectUri: input.redirectUri, verifier: input.verifier, at: now }
  
  // 設定で渡すエンドポイントが、互いに異なる https の URL で、クエリもフラグメントも userinfo も含まないか判定する
  // 制約 session/config/endpoints: エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない
  //   出典: oidc-discovery/metadata/authorization-endpoint-https OpenID Connect Discovery 1.0 3 (MUST)
  //   出典: oidc-discovery/metadata/token-endpoint-https OpenID Connect Discovery 1.0 3 (MUST)
  //   出典: oidc-discovery/metadata/userinfo-endpoint-https OpenID Connect Discovery 1.0 3 (MUST)
  //   出典: oidc-discovery/metadata/jwks-uri-https OpenID Connect Discovery 1.0 3 (MUST)
  //   出典: saniwa/config/server-uris 設計判断
  //   出典: saniwa/discovery/distinct-endpoints 設計判断
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def endpointsAllowed(given: Endpoints): bool = (((((((((plainHttpsUri(given.authorization) and plainHttpsUri(given.token)) and plainHttpsUri(given.userInfo)) and plainHttpsUri(given.jwks)) and (given.authorization != given.token)) and (given.authorization != given.userInfo)) and (given.authorization != given.jwks)) and (given.token != given.userInfo)) and (given.token != given.jwks)) and (given.userInfo != given.jwks))
  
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
  
  // 認可リクエストの state を、変えずに応答の state とする
  // 制約 session/http/state-echo: 認可リクエストに state があれば、同じ値を応答に含める
  //   出典: rfc6749/authorization-response/state RFC 6749 4.1.2 (REQUIRED)
  pure def echoedState(req: AuthRequest): Option_ClientState = match req.clientState {
    | Option_ClientState_Some(value) => Option_ClientState_Some(value)
    | Option_ClientState_None => Option_ClientState_None
  }
  
  // 認可の結果を、検証した宛先へのリダイレクトにする
  pure def redirectOf(req: AuthRequest, result: AuthorizationResult): AuthorizationRedirect = { status: redirectStatus, destination: req.redirectUri, result: result, clientState: echoedState(req), issuer: issuer }
  
  // 宛先を信頼できない認可リクエストへの、リダイレクトを伴わない応答を作る
  pure def errorPage(reason: PageReason): ErrorPage = { status: badRequestStatus, reason: reason }
  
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
  
  // 認可リクエストの client_id と redirect_uri を、宛先の候補として読み取る。この規則は、候補を登録値と照合しない。外側の層は、開始の操作が応答に含めた宛先だけにリダイレクトし、候補にはリダイレクトしない。外側の層は、値の無いパラメーターを先に除いてから、同じ名前のパラメーターの数を数える。外側の層は、値が無いか、2つ以上あるか、形式に合わなければ、None を渡す
  // 制約 session/destination/unreadable-client: client_id を1つの値として読み取れなければ、UnknownClient の画面にする
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: rfc6749/authorization-endpoint/parameter-once RFC 6749 3.1 (MUST NOT)
  //   出典: rfc6749/authorization-endpoint/empty-as-omitted RFC 6749 3.1 (MUST)
  //   出典: saniwa/response/error-page 設計判断
  // 制約 session/destination/unreadable-redirect-uri: client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: rfc6749/authorization-endpoint/parameter-once RFC 6749 3.1 (MUST NOT)
  //   出典: rfc6749/authorization-endpoint/empty-as-omitted RFC 6749 3.1 (MUST)
  //   出典: saniwa/response/error-page 設計判断
  pure def readDestination(client: Option_ClientId, redirectUri: Option_RedirectUri): Result_UnverifiedDestination_PageReason = match client {
    | Option_ClientId_Some(clientId) => match redirectUri {
        | Option_RedirectUri_Some(uri) => Result_UnverifiedDestination_PageReason_Ok({ client: clientId, redirectUri: uri })
        | Option_RedirectUri_None => Result_UnverifiedDestination_PageReason_Err(PageReason_MismatchedRedirectUri)
      }
    | Option_ClientId_None => Result_UnverifiedDestination_PageReason_Err(PageReason_UnknownClient)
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
  
  // OP のメタデータを、設定と、検証に使う定数から作る。組み込むアプリケーションは、このメタデータを返す discovery の成功の応答と、JWK Set の成功の応答に、状態コードとして successStatus を使う
  // 制約 session/discovery/acr-claim: 認証の水準を設定した場合だけ、claims_supported に acr を加える
  //   出典: saniwa/id-token/acr 設計判断
  // 制約 session/discovery/acr-values: 認証の水準を設定した場合だけ、その値を acr_values_supported で公開する
  //   出典: oidc-discovery/metadata/acr-values-supported OpenID Connect Discovery 1.0 3 (OPTIONAL)
  //   出典: saniwa/id-token/acr 設計判断
  pure val providerMetadata: ProviderMetadata = { issuer: issuer, authorizationEndpoint: endpoints.authorization, tokenEndpoint: endpoints.token, userinfoEndpoint: endpoints.userInfo, jwksUri: endpoints.jwks, scopesSupported: supportedScopes.map(scope => scopeToken(scope)), claimsSupported: subjectClaims.union(idTokenClaimNames).union(profileClaims).union(emailClaims).union(addressClaims).union(phoneClaims).union(match authenticationContext {
    | Option_AuthenticationContext_Some(_) => Set("claim_acr")
    | Option_AuthenticationContext_None => Set()
  }), responseTypesSupported: supportedResponseTypes, responseModesSupported: Set("metadata_query"), grantTypesSupported: supportedGrantTypes, subjectTypesSupported: Set("metadata_public"), idTokenSigningAlgValuesSupported: signingAlgorithms, tokenEndpointAuthMethodsSupported: Set("metadata_client_secret_basic", "metadata_client_secret_post", "metadata_none"), codeChallengeMethodsSupported: supportedChallengeMethods, promptValuesSupported: Set("metadata_none", "metadata_login", "metadata_consent", "metadata_select_account", "metadata_create"), requestParameterSupported: requestObjectSupported, requestUriParameterSupported: requestObjectSupported, authorizationResponseIssParameterSupported: issInResponseSupported, clientIdMetadataDocumentSupported: clientDocumentsEnabled, acrValuesSupported: match authenticationContext {
    | Option_AuthenticationContext_Some(context) => Option_Set_AcrValue_Some(Set(context.value))
    | Option_AuthenticationContext_None => Option_Set_AcrValue_None
  } }
  
  // 値がある住所のメンバーを加える
  // 制約 session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
  //   出典: oidc-core/userinfo/omit-missing OpenID Connect Core 1.0 5.3.2 (SHOULD)
  //   出典: saniwa/userinfo/values-from-host 設計判断
  pure def withAddressMember(members: (AddressMember -> AddressText), member: AddressMember, text: Option_AddressText): (AddressMember -> AddressText) = match text {
    | Option_AddressText_Some(held) => members.put(member, held)
    | Option_AddressText_None => members
  }
  
  // 住所の属性から address のクレームの値を作る。値のあるメンバーが無ければ作らない
  // 制約 session/user-info/omit-empty-address: 住所のメンバーがすべて無ければ、address ごと省く
  //   出典: oidc-core/userinfo/omit-missing OpenID Connect Core 1.0 5.3.2 (SHOULD)
  //   出典: saniwa/userinfo/values-from-host 設計判断
  pure def addressValueOf(postal: PostalAddress): Option_ClaimValue = {
    val members = {
      val members1 = withAddressMember(Map(), "member_formatted", postal.formatted)
      {
        val members2 = withAddressMember(members1, "member_street_address", postal.streetAddress)
        {
          val members3 = withAddressMember(members2, "member_locality", postal.locality)
          {
            val members4 = withAddressMember(members3, "member_region", postal.region)
            {
              val members5 = withAddressMember(members4, "member_postal_code", postal.postalCode)
              {
                val members6 = withAddressMember(members5, "member_country", postal.country)
                members6
              }
            }
          }
        }
      }
    }
    if ((members.keys().size() > 0)) Option_ClaimValue_Some(ClaimValue_Address(members)) else Option_ClaimValue_None
  }
  
  // 値があるクレームを加える
  // 制約 session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
  //   出典: oidc-core/userinfo/omit-missing OpenID Connect Core 1.0 5.3.2 (SHOULD)
  //   出典: saniwa/userinfo/values-from-host 設計判断
  pure def withClaim(claims: (ClaimName -> ClaimValue), claimName: ClaimName, value: Option_ClaimValue): (ClaimName -> ClaimValue) = match value {
    | Option_ClaimValue_Some(held) => claims.put(claimName, held)
    | Option_ClaimValue_None => claims
  }
  
  // 利用者の属性から、値があるクレームをすべて作る。返してよいかは判定しない
  // 制約 session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
  //   出典: oidc-core/userinfo/omit-missing OpenID Connect Core 1.0 5.3.2 (SHOULD)
  //   出典: saniwa/userinfo/values-from-host 設計判断
  pure def claimValues(attributes: AccountClaims): (ClaimName -> ClaimValue) = {
    val claims1 = withClaim(Map(), "claim_name", match attributes.name {
      | Option_DisplayText_Some(held) => Option_ClaimValue_Some(ClaimValue_Text(held))
      | Option_DisplayText_None => Option_ClaimValue_None
    })
    {
      val claims2 = withClaim(claims1, "claim_family_name", match attributes.familyName {
        | Option_DisplayText_Some(held) => Option_ClaimValue_Some(ClaimValue_Text(held))
        | Option_DisplayText_None => Option_ClaimValue_None
      })
      {
        val claims3 = withClaim(claims2, "claim_given_name", match attributes.givenName {
          | Option_DisplayText_Some(held) => Option_ClaimValue_Some(ClaimValue_Text(held))
          | Option_DisplayText_None => Option_ClaimValue_None
        })
        {
          val claims4 = withClaim(claims3, "claim_middle_name", match attributes.middleName {
            | Option_DisplayText_Some(held) => Option_ClaimValue_Some(ClaimValue_Text(held))
            | Option_DisplayText_None => Option_ClaimValue_None
          })
          {
            val claims5 = withClaim(claims4, "claim_nickname", match attributes.nickname {
              | Option_DisplayText_Some(held) => Option_ClaimValue_Some(ClaimValue_Text(held))
              | Option_DisplayText_None => Option_ClaimValue_None
            })
            {
              val claims6 = withClaim(claims5, "claim_preferred_username", match attributes.preferredUsername {
                | Option_DisplayText_Some(held) => Option_ClaimValue_Some(ClaimValue_Text(held))
                | Option_DisplayText_None => Option_ClaimValue_None
              })
              {
                val claims7 = withClaim(claims6, "claim_profile", match attributes.profile {
                  | Option_WebUri_Some(held) => Option_ClaimValue_Some(ClaimValue_Link(held))
                  | Option_WebUri_None => Option_ClaimValue_None
                })
                {
                  val claims8 = withClaim(claims7, "claim_picture", match attributes.picture {
                    | Option_WebUri_Some(held) => Option_ClaimValue_Some(ClaimValue_Link(held))
                    | Option_WebUri_None => Option_ClaimValue_None
                  })
                  {
                    val claims9 = withClaim(claims8, "claim_website", match attributes.website {
                      | Option_WebUri_Some(held) => Option_ClaimValue_Some(ClaimValue_Link(held))
                      | Option_WebUri_None => Option_ClaimValue_None
                    })
                    {
                      val claims10 = withClaim(claims9, "claim_gender", match attributes.gender {
                        | Option_DisplayText_Some(held) => Option_ClaimValue_Some(ClaimValue_Text(held))
                        | Option_DisplayText_None => Option_ClaimValue_None
                      })
                      {
                        val claims11 = withClaim(claims10, "claim_birthdate", match attributes.birthdate {
                          | Option_Birthdate_Some(held) => Option_ClaimValue_Some(ClaimValue_Date(held))
                          | Option_Birthdate_None => Option_ClaimValue_None
                        })
                        {
                          val claims12 = withClaim(claims11, "claim_zoneinfo", match attributes.zoneinfo {
                            | Option_TimeZoneName_Some(held) => Option_ClaimValue_Some(ClaimValue_Zone(held))
                            | Option_TimeZoneName_None => Option_ClaimValue_None
                          })
                          {
                            val claims13 = withClaim(claims12, "claim_locale", match attributes.locale {
                              | Option_LanguageTag_Some(held) => Option_ClaimValue_Some(ClaimValue_Language(held))
                              | Option_LanguageTag_None => Option_ClaimValue_None
                            })
                            {
                              val claims14 = withClaim(claims13, "claim_updated_at", match attributes.updatedAt {
                                | Option_Int_Some(held) => Option_ClaimValue_Some(ClaimValue_Timestamp(held))
                                | Option_Int_None => Option_ClaimValue_None
                              })
                              {
                                val claims15 = withClaim(claims14, "claim_email", match attributes.email {
                                  | Option_AccountEmail_Some(held) => Option_ClaimValue_Some(ClaimValue_Email(held.address))
                                  | Option_AccountEmail_None => Option_ClaimValue_None
                                })
                                {
                                  val claims16 = withClaim(claims15, "claim_email_verified", match attributes.email {
                                    | Option_AccountEmail_Some(held) => Option_ClaimValue_Some(ClaimValue_Verified(held.verified))
                                    | Option_AccountEmail_None => Option_ClaimValue_None
                                  })
                                  {
                                    val claims17 = withClaim(claims16, "claim_address", match attributes.address {
                                      | Option_PostalAddress_Some(held) => addressValueOf(held)
                                      | Option_PostalAddress_None => Option_ClaimValue_None
                                    })
                                    {
                                      val claims18 = withClaim(claims17, "claim_phone_number", match attributes.phone {
                                        | Option_AccountPhone_Some(held) => Option_ClaimValue_Some(ClaimValue_Phone(held.number))
                                        | Option_AccountPhone_None => Option_ClaimValue_None
                                      })
                                      {
                                        val claims19 = withClaim(claims18, "claim_phone_number_verified", match attributes.phone {
                                          | Option_AccountPhone_Some(held) => Option_ClaimValue_Some(ClaimValue_Verified(held.verified))
                                          | Option_AccountPhone_None => Option_ClaimValue_None
                                        })
                                        claims19
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  
  // アクセストークンが失効していないか判定する
  // 制約 session/access-token/not-revoked: 失効したアクセストークンは使えない
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  pure def tokenActive(token: Token): bool = match token.state {
    | TokenState_Active => true
    | TokenState_Revoked => false
  }
  
  // アクセストークンが有効期限内か判定する
  // 制約 session/access-token/not-expired: 有効期限を過ぎたアクセストークンは使えない
  //   出典: rfc6750/token/lifetime-limited RFC 6750 5.2 (MUST)
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  //   出典: saniwa/access-token/lifetime 設計判断
  pure def tokenFresh(token: Token, now: int): bool = (now < token.expiresAt)
  
  // 同意した scope から、UserInfo で返してよいクレームの名前を決める。sub は含めない
  // 制約 session/user-info/released-by-profile: profile の scope があるときだけ、対応するクレームを返す
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: saniwa/scope/standard 設計判断
  // 制約 session/user-info/released-by-email: email の scope があるときだけ、対応するクレームを返す
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: saniwa/scope/standard 設計判断
  // 制約 session/user-info/released-by-address: address の scope があるときだけ、対応するクレームを返す
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: saniwa/scope/standard 設計判断
  // 制約 session/user-info/released-by-phone: phone の scope があるときだけ、対応するクレームを返す
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: saniwa/scope/standard 設計判断
  pure def releasedClaims(scopes: Set[Scope]): Set[ClaimName] = (if (scopes.contains(Scope_Profile)) profileClaims else Set()).union(if (scopes.contains(Scope_Email)) emailClaims else Set()).union(if (scopes.contains(Scope_Address)) addressClaims else Set()).union(if (scopes.contains(Scope_Phone)) phoneClaims else Set())
  
  // 同意した scope と利用者の属性から、UserInfo で返すクレームの名前と値を決める。sub は含めない
  // 制約 session/user-info/released-with-value: 返してよいクレームのうち、値があるものだけを返す
  //   出典: oidc-core/userinfo/omit-missing OpenID Connect Core 1.0 5.3.2 (SHOULD)
  //   出典: saniwa/userinfo/values-from-host 設計判断
  pure def releasedValues(scopes: Set[Scope], attributes: AccountClaims): (ClaimName -> ClaimValue) = {
    val available = claimValues(attributes)
    releasedClaims(scopes).filter(claim => available.keys().contains(claim)).mapBy(claim => available.get(claim))
  }
  
  // UserInfo のリクエストから、アクセストークンの識別子を求める
  // 制約 session/bearer/malformed: 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする
  //   出典: rfc6750/request/one-method RFC 6750 2 (MUST NOT)
  //   出典: rfc6750/error/invalid-request RFC 6750 3.1 (SHOULD)
  //   出典: rfc6750/token/no-url RFC 6750 5.3 (SHOULD NOT)
  //   出典: saniwa/userinfo/no-query-token 設計判断
  // 制約 session/bearer/missing: アクセストークンが無ければ、認証されていないリクエストとして扱う
  //   出典: rfc6750/error/no-information RFC 6750 3.1 (SHOULD NOT)
  // 制約 session/bearer/unreadable: 形式に合わないアクセストークンは、invalid_token の失敗にする
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  // 制約 session/bearer/digest: アクセストークンは、ダイジェストで探す
  //   出典: saniwa/storage/digest-only 設計判断
  pure def checkBearerRequest(params: BearerParams): Result_TokenId_BearerError = if (params.malformed) Result_TokenId_BearerError_Err(BearerError_InvalidRequest) else match params.token {
    | PresentedToken_NoToken => Result_TokenId_BearerError_Err(BearerError_Unauthenticated)
    | PresentedToken_UnreadableToken => Result_TokenId_BearerError_Err(BearerError_InvalidToken)
    | PresentedToken_ReadableToken(value) => Result_TokenId_BearerError_Ok(tokenIdOf(value))
  }
  
  // アクセストークンが使えるか確かめ、返すクレームを決める。該当するトークンが無ければ found に None を、トークンの利用者がいなければ attributes に None を渡す
  // 制約 session/user-info/unknown-token: 発行していないアクセストークンは、使えないトークンと同じ invalid_token とする
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  // 制約 session/user-info/unknown-account: 利用者がいなくなったアクセストークンは、使えないトークンと同じ invalid_token とする
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  //   出典: saniwa/userinfo/values-from-host 設計判断
  // 制約 session/user-info/account-mismatch: アクセストークンの利用者と異なる利用者の属性は返さず、組み込む側の不具合として失敗にする
  //   出典: saniwa/userinfo/account-mismatch 設計判断
  pure def userInfo(found: Option_Token, now: int, attributes: Option_AccountClaims): Result_UserInfo_UserInfoError = match found {
    | Option_Token_Some(token) => if ((tokenActive(token) and tokenFresh(token, now))) match attributes {
        | Option_AccountClaims_Some(known) => if ((known.account == token.account)) Result_UserInfo_UserInfoError_Ok({ status: successStatus, subject: token.account, claims: releasedValues(token.scopes, known), cacheControl: noStore }) else Result_UserInfo_UserInfoError_Err(UserInfoError_AccountMismatch)
        | Option_AccountClaims_None => Result_UserInfo_UserInfoError_Err(UserInfoError_Rejected(BearerError_InvalidToken))
      } else Result_UserInfo_UserInfoError_Err(UserInfoError_Rejected(BearerError_InvalidToken))
    | Option_Token_None => Result_UserInfo_UserInfoError_Err(UserInfoError_Rejected(BearerError_InvalidToken))
  }
  
  // UserInfo のエラーを、状態コードと WWW-Authenticate を持つ応答にする
  // 制約 session/bearer/error-response: 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない
  //   出典: oidc-core/userinfo/error OpenID Connect Core 1.0 5.3.3 (語なし)
  //   出典: rfc6750/challenge/include RFC 6750 3 (MUST)
  //   出典: rfc6750/challenge/scheme RFC 6750 3 (MUST)
  //   出典: rfc6750/challenge/error RFC 6750 3 (SHOULD)
  //   出典: rfc6750/error/invalid-request RFC 6750 3.1 (SHOULD)
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  //   出典: rfc6750/error/no-information RFC 6750 3.1 (SHOULD NOT)
  pure def bearerErrorResponse(error: BearerError): BearerErrorResponse = match error {
    | BearerError_Unauthenticated => { status: unauthorizedStatus, challenge: "header_bearer_realm", cacheControl: noStore }
    | BearerError_InvalidRequest => { status: badRequestStatus, challenge: "header_bearer_invalid_request", cacheControl: noStore }
    | BearerError_InvalidToken => { status: unauthorizedStatus, challenge: "header_bearer_invalid_token", cacheControl: noStore }
  }
  
  // UserInfo の失敗を、状態コードと、付ける場合は WWW-Authenticate を持つ応答にする
  // 制約 session/user-info/error-response: Bearer の認証の失敗は Bearer のエラー応答で返し、別の利用者の属性を渡された失敗は WWW-Authenticate を付けずに HTTP 500 で返す
  //   出典: oidc-core/userinfo/error OpenID Connect Core 1.0 5.3.3 (語なし)
  //   出典: saniwa/userinfo/account-mismatch 設計判断
  pure def userInfoErrorResponse(error: UserInfoError): UserInfoErrorResponse = match error {
    | UserInfoError_Rejected(failure) => {
        val rejected = bearerErrorResponse(failure)
        { status: rejected.status, challenge: Option_HeaderValue_Some(rejected.challenge), cacheControl: rejected.cacheControl }
      }
    | UserInfoError_AccountMismatch => { status: serverErrorStatus, challenge: Option_HeaderValue_None, cacheControl: noStore }
  }
  
  // 設定で渡すアクセストークンの有効期間が、許す範囲にあるか判定する
  // 制約 session/config/access-token-lifetime: アクセストークンの有効期間は、1秒以上1時間以下とする
  //   出典: rfc6750/token/lifetime-limited RFC 6750 5.2 (MUST)
  //   出典: rfc6750/token/short-lived RFC 6750 5.3 (SHOULD)
  //   出典: oidc-core/access-token/short-lifetime OpenID Connect Core 1.0 16.18 (SHOULD)
  //   出典: saniwa/access-token/lifetime 設計判断
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def accessTokenLifetimeAllowed(lifetime: Duration): bool = ((lifetime > 0) and (lifetime <= 3600))
  
  // 設定で渡す認可コードの有効期間が、許す範囲にあるか判定する
  // 制約 session/config/code-lifetime: 認可コードの有効期間は、1秒以上10分以下とする
  //   出典: rfc6749/code/expire-shortly RFC 6749 4.1.2 (MUST)
  //   出典: rfc6749/code/max-lifetime RFC 6749 4.1.2 (RECOMMENDED)
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def codeLifetimeAllowed(lifetime: Duration): bool = ((lifetime > 0) and (lifetime <= 600))
  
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
              | Decision_Ready(_) => AuthorizationResponse_Complete({ discovered: clientPresentation(req.client, req.redirectUri) })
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
      }) and originMatches(Option_RequestBindingId_Some(requestBindingOf(secret)), req))) Option_RequestCookie_Some({ secret: secret, maxAge: (req.expiresAt - now) }) else Option_RequestCookie_None
    | Option_AuthRequest_None => Option_RequestCookie_None
  }
  
  // 設定で渡すリクエストの Cookie の本数の上限が、許す範囲にあるか判定する
  // 制約 session/config/request-cookie-limit: リクエストの Cookie の本数の上限は、2以上49以下とする
  //   出典: saniwa/request/cookie-limit 設計判断
  //   出典: saniwa/config/checked-at-start 設計判断
  pure def requestCookieLimitAllowed(limit: int): bool = ((limit >= 2) and (limit <= 49))
  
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
  
  // 認可リクエストの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない。アプリケーションは、リクエストの期限を越えて、開始を呼び直さない。記録を消した後に同じ識別子で開始を呼び直すと、saniwa は新しいリクエストを開始する
  // 制約 session/discard/expired-request: 認可リクエストの記録は、リクエストの状態によらず、期限を過ぎた後だけ消してよい
  //   出典: saniwa/storage/discardable-records 設計判断
  //   出典: saniwa/response/expired-request 設計判断
  pure def requestDiscardable(req: AuthRequest, now: int): bool = not(requestFresh(req, now))
  
  // アクセストークンの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない
  // 制約 session/discard/expired-token: アクセストークンの記録は、失効したかによらず、期限を過ぎた後だけ消してよい
  //   出典: saniwa/storage/discardable-records 設計判断
  pure def tokenDiscardable(token: Token, now: int): bool = not(tokenFresh(token, now))
  
  // 認可コードの記録を消してよいか判定する。tokens には、アクセストークンの記録の Map を渡す。規則は、使用済みのコードに記録した識別子で、発行したトークンの記録を tokens から探す。記録が無ければ、規則はコードの記録を消してよいと判定する。このため、アプリケーションは、すべてのトークンの記録を持つ Map か、規則が参照した記録を保存先から読み込む Map を渡す。一部のトークンの記録だけを、すべての記録を持つ Map として渡してはならない。規則が参照した記録を読み込めなかった場合、アプリケーションは、判定の結果を使わず、コードの記録を消さない。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない
  // 制約 session/discard/expired-code: 未使用の認可コードの記録は、コードの期限を過ぎた後だけ消してよい
  //   出典: saniwa/storage/discardable-records 設計判断
  // 制約 session/discard/used-code-without-token: 使用済みの認可コードの記録は、発行したアクセストークンの記録が無ければ消してよい
  //   出典: saniwa/storage/used-code 設計判断
  // 制約 session/discard/used-code-with-expired-token: 使用済みの認可コードの記録は、コードの期限によらず、発行したアクセストークンが期限を過ぎた後だけ消してよい
  //   出典: saniwa/storage/used-code 設計判断
  pure def codeDiscardable(code: Code, tokens: (TokenId -> Token), now: int): bool = match code.state {
    | CodeState_Issued => not(notExpired(code, now))
    | CodeState_Used(tokenId) => if (tokens.keys().contains(tokenId)) tokenDiscardable(tokens.get(tokenId), now) else true
  }
  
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
  var replayed: Set[Replay]
  var settings: OpSettings
  var submissions: (RequestId -> StartParams)
  var knownCodes: Set[AuthorizationCode]
  var knownTokens: Set[AccessToken]
  var attackerGrants: Set[TokenId]
  var clientLogins: Set[ClientLogin]
  var failedOperations: Set[FailedOperation]
  var renewedCookies: Set[RenewedCookie]
  var emptiedCookies: Set[BrowserId]
  var browserJar: Option_BrowserId
  var browserRequestJar: (RequestId -> RequestBindingId)
  var browserTabs: (TabId -> TabState)
  var attackerKnownCookies: Set[BrowserId]
  var attackerCompletedCookies: Set[BrowserId]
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
      tokens' = Map(),
      clock' = 0,
      events' = Set(),
      cancellations' = Set(),
      issuances' = Set(),
      grants' = Set(),
      replayed' = Set(),
      settings' = { pkce: pkce },
      submissions' = Map(),
      knownCodes' = Set(),
      knownTokens' = Set(),
      attackerGrants' = Set(),
      clientLogins' = Set(),
      failedOperations' = Set(),
      renewedCookies' = Set(),
      emptiedCookies' = Set(),
      browserJar' = initialCookie,
      browserRequestJar' = Map(),
      browserTabs' = tabIds.mapBy(tab => TabState_Unopened),
      attackerKnownCookies' = Set(),
      attackerCompletedCookies' = Set(),
      attackerKnownRequestCookies' = Map(),
      attackerKnownAccounts' = attackerAccounts,
      attackerReceivedPages' = Map(),
      attackerCodeReceivedRequests' = Set(),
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
      settings' = settings,
      submissions' = submissions,
      knownCodes' = knownCodes,
      knownTokens' = knownTokens,
      attackerGrants' = attackerGrants,
      clientLogins' = clientLogins,
      failedOperations' = failedOperations,
      renewedCookies' = renewedCookies,
      emptiedCookies' = emptiedCookies,
      browserJar' = browserJar,
      browserRequestJar' = browserRequestJar,
      browserTabs' = browserTabs,
      attackerKnownCookies' = attackerKnownCookies,
      attackerCompletedCookies' = attackerCompletedCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
    }
  }
  
  // 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む。requestCookies には、ブラウザが送ったリクエストの Cookie の識別子と値のダイジェストを渡す。値を読み取れない Cookie には None を渡す。組み込むアプリケーションは、応答の removedCookies の識別子に対応する Cookie を、ブラウザから削除する。document には、usesMetadataDocument が client について真を返すときだけ、client の URL から取得した応答を渡す。真を返さないときと、応答を受け取れなかったときは None を渡す
  action startRequestAction = {
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    nondet browser = browserIds.oneOf()
    nondet requestCookies = requestCookieChoices.oneOf()
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet raw = promptChoices.oneOf()
    nondet maxAge = maxAgeChoices.oneOf()
    nondet hint = hintChoices.oneOf()
    nondet challenge = verifierChoices.map(verifier => match verifier {
      | Option_CodeVerifier_Some(value) => Option_CodeChallenge_Some(s256Challenge(value))
      | Option_CodeVerifier_None => Option_CodeChallenge_None
    }).oneOf()
    nondet nonce = nonceChoices.oneOf()
    nondet clientState = clientStateChoices.oneOf()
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
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browser)) sessions.get(browser) else Map(), consents: consents }
    val submitted = { browser: browser, client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, nonce: nonce, clientState: clientState, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed, document: document }
    val started = startRequest(submitted, ctx, clock, codeId, requestBinding, settings)
    all {
      submissions' = submissions.put(rid, submitted),
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          issuances' = issuances.union(Set(issuanceOf(rid, submitted.browser, Option_RequestBindingId_Some(started.request.binding), code, codeId, if (sessions.keys().contains(submitted.browser)) sessions.get(submitted.browser) else Map(), clock, Option_Authentication_None))),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          events' = events.union(eventsOf(rid, presented, req, advance.request, if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: rid, browser: actor, presented: presented }))
          },
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          events' = events.union(eventsOf(rid, presented, req, advance.request, if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: rid, browser: renewed, presented: presented }))
          },
          renewedCookies' = renewedCookies.union(Set({ previous: actor, renewed: renewed })),
          emptiedCookies' = emptiedCookies.union(Set(actor)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          events' = events.union(eventsOf(rid, presented, req, advance.request, if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: rid, browser: actor, presented: presented }))
          },
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // ブラウザがアカウントを新規登録し、ログイン状態の Cookie の値を替える
  action registerAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet presented = presentedChoices.oneOf()
    nondet account = accountIds.oneOf()
    nondet browserSecret = browserSecrets.oneOf()
    val renewed = browserIdOf(browserSecret)
    val req = requests.get(rid)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }
    all {
      match registerAccount(req, presented, account, ctx, clock) {
        | Result_Advance_Refusal_Ok(advance) => all {
          renewable(actor, renewed, sessions),
          requests' = requests.put(rid, advance.request),
          sessions' = renewSessions(sessions, actor, renewed, advance.context.session),
          consents' = advance.context.consents,
          accounts' = advance.context.accounts,
          events' = events.union(eventsOf(rid, presented, req, advance.request, if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: rid, browser: renewed, presented: presented }))
          },
          renewedCookies' = renewedCookies.union(Set({ previous: actor, renewed: renewed })),
          emptiedCookies' = emptiedCookies.union(Set(actor)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
      },
    }
  }
  
  // ブラウザが操作を取り消す
  action cancelAction = {
    nondet rid = requests.keys().oneOf()
    nondet actor = browserIds.oneOf()
    nondet presented = presentedChoices.oneOf()
    val req = requests.get(rid)
    all {
      match cancelRequest(req, presented, clock) {
        | Result_AuthRequest_Refusal_Ok(cancelled) => all {
          requests' = requests.put(rid, cancelled),
          cancellations' = cancellations.union(Set({ request: rid, browser: actor, presented: presented })),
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
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              grants' = grants,
              replayed' = replayed,
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
      emptiedCookies' = if ((logoutAccount(sessions.get(browser), account).keys().size() == 0)) emptiedCookies.union(Set(browser)) else emptiedCookies,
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
      settings' = settings,
      submissions' = submissions,
      knownCodes' = knownCodes,
      knownTokens' = knownTokens,
      attackerGrants' = attackerGrants,
      clientLogins' = clientLogins,
      failedOperations' = failedOperations,
      renewedCookies' = renewedCookies,
      browserJar' = browserJar,
      browserRequestJar' = browserRequestJar,
      browserTabs' = browserTabs,
      attackerKnownCookies' = attackerKnownCookies,
      attackerCompletedCookies' = attackerCompletedCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
      replayed' = if ((isUsed(code) and clientAuthenticated(input.client, input.credentials))) replayed.union(Set({ code: codeId, client: input.client })) else replayed,
      match exchangeCode(code, input, clock, tokenId, codeId) {
        | Result_Granted_ExchangeError_Ok(granted) => all {
          not(tokens.keys().contains(tokenId)),
          codes' = codes.put(codeId, granted.code),
          tokens' = tokens.put(tokenId, granted.token),
          grants' = grants.union(Set(grantOf(codeId, input, tokenId, clock))),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | Result_Granted_ExchangeError_Err(failure) => all {
          match failure {
            | ExchangeError_InvalidClient => all {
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
            | ExchangeError_CodeReplayed => all {
              tokens' = revokeTokensOf(tokens, code),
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
          },
        }
      },
    }
  }
  
  // 攻撃者が認可応答を読み、認可コードを知る。自分のブラウザへの応答と、漏れた応答を含む
  action leakResponseAction = {
    nondet authorizationCode = codeValues.oneOf()
    all {
      codes.keys().contains(codeIdOf(authorizationCode)),
      not(knownCodes.contains(authorizationCode)),
      knownCodes' = knownCodes.union(Set(authorizationCode)),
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
      settings' = settings,
      submissions' = submissions,
      knownTokens' = knownTokens,
      attackerGrants' = attackerGrants,
      clientLogins' = clientLogins,
      failedOperations' = failedOperations,
      renewedCookies' = renewedCookies,
      emptiedCookies' = emptiedCookies,
      browserJar' = browserJar,
      browserRequestJar' = browserRequestJar,
      browserTabs' = browserTabs,
      attackerKnownCookies' = attackerKnownCookies,
      attackerCompletedCookies' = attackerCompletedCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
    }
  }
  
  // 攻撃者が、発行されたアクセストークンを入手する
  action leakTokenAction = {
    nondet accessToken = tokenValues.oneOf()
    all {
      tokens.keys().contains(tokenIdOf(accessToken)),
      not(knownTokens.contains(accessToken)),
      knownTokens' = knownTokens.union(Set(accessToken)),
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
      settings' = settings,
      submissions' = submissions,
      knownCodes' = knownCodes,
      attackerGrants' = attackerGrants,
      clientLogins' = clientLogins,
      failedOperations' = failedOperations,
      renewedCookies' = renewedCookies,
      emptiedCookies' = emptiedCookies,
      browserJar' = browserJar,
      browserRequestJar' = browserRequestJar,
      browserTabs' = browserTabs,
      attackerKnownCookies' = attackerKnownCookies,
      attackerCompletedCookies' = attackerCompletedCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
    }
  }
  
  // 攻撃者が、知っている認可コードを、自分の code_verifier と自分の認証情報で交換する
  action attackerExchangeAction = {
    nondet authorizationCode = knownCodes.oneOf()
    nondet client = clientCandidates.oneOf()
    nondet credentials = attackerCredentials.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet verifier = attackerVerifiers.oneOf()
    nondet accessToken = tokenValues.oneOf()
    val codeId = codeIdOf(authorizationCode)
    val input = { client: client, credentials: credentials, redirectUri: uri, verifier: verifier }
    val tokenId = tokenIdOf(accessToken)
    val code = codes.get(codeId)
    all {
      replayed' = if ((isUsed(code) and clientAuthenticated(input.client, input.credentials))) replayed.union(Set({ code: codeId, client: input.client })) else replayed,
      match exchangeCode(code, input, clock, tokenId, codeId) {
        | Result_Granted_ExchangeError_Ok(granted) => all {
          not(tokens.keys().contains(tokenId)),
          codes' = codes.put(codeId, granted.code),
          tokens' = tokens.put(tokenId, granted.token),
          grants' = grants.union(Set(grantOf(codeId, input, tokenId, clock))),
          knownTokens' = knownTokens.union(Set(accessToken)),
          attackerGrants' = attackerGrants.union(Set(tokenId)),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | Result_Granted_ExchangeError_Err(failure) => all {
          match failure {
            | ExchangeError_InvalidClient => all {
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
            | ExchangeError_CodeReplayed => all {
              tokens' = revokeTokensOf(tokens, code),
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
          },
        }
      },
    }
  }
  
  // 攻撃者が、知っている認可コードを、クライアントが応答を待つセッションに送り込む。クライアントは、自分の認証情報と、そのセッションの code_verifier で交換する。自分のセッションへの注入と、被害者のセッションへの注入を含む
  action injectCodeAction = {
    nondet authorizationCode = knownCodes.oneOf()
    nondet session = requests.keys().oneOf()
    nondet credentials = credentialChoices.oneOf()
    nondet verifier = verifierChoices.oneOf()
    nondet accessToken = tokenValues.oneOf()
    val codeId = codeIdOf(authorizationCode)
    val waiting = submissions.get(session)
    val input = { client: waiting.client, credentials: credentials, redirectUri: waiting.redirectUri, verifier: verifier }
    val tokenId = tokenIdOf(accessToken)
    val code = codes.get(codeId)
    all {
      clientAuthenticated(waiting.client, credentials),
      ((match verifier {
        | Option_CodeVerifier_Some(value) => Option_CodeChallenge_Some(s256Challenge(value))
        | Option_CodeVerifier_None => Option_CodeChallenge_None
      }) == waiting.codeChallenge),
      replayed' = if ((isUsed(code) and clientAuthenticated(input.client, input.credentials))) replayed.union(Set({ code: codeId, client: input.client })) else replayed,
      match exchangeCode(code, input, clock, tokenId, codeId) {
        | Result_Granted_ExchangeError_Ok(granted) => all {
          not(tokens.keys().contains(tokenId)),
          codes' = codes.put(codeId, granted.code),
          tokens' = tokens.put(tokenId, granted.token),
          grants' = grants.union(Set(grantOf(codeId, input, tokenId, clock))),
          clientLogins' = clientLogins.union(Set({ session: session, code: codeId, account: codes.get(codeId).account })),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
          attackerKnownRequestCookies' = attackerKnownRequestCookies,
          attackerKnownAccounts' = attackerKnownAccounts,
          attackerReceivedPages' = attackerReceivedPages,
          attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
        }
        | Result_Granted_ExchangeError_Err(failure) => all {
          match failure {
            | ExchangeError_InvalidClient => all {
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
            | ExchangeError_CodeReplayed => all {
              tokens' = revokeTokensOf(tokens, code),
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
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
              attackerKnownRequestCookies' = attackerKnownRequestCookies,
              attackerKnownAccounts' = attackerKnownAccounts,
              attackerReceivedPages' = attackerReceivedPages,
              attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
            }
          },
        }
      },
    }
  }
  
  // 攻撃者が、発行先と異なるクライアントとして認証し、使用済みの認可コードを提示する。提示した事実だけを記録する
  action presentForeignCodeAction = {
    nondet codeId = codes.keys().oneOf()
    nondet client = clientCandidates.oneOf()
    nondet credentials = credentialChoices.oneOf()
    val code = codes.get(codeId)
    all {
      isUsed(code),
      clientAuthenticated(client, credentials),
      (client != code.client),
      replayed' = replayed.union(Set({ code: codeId, client: client })),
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
      settings' = settings,
      submissions' = submissions,
      knownCodes' = knownCodes,
      knownTokens' = knownTokens,
      attackerGrants' = attackerGrants,
      clientLogins' = clientLogins,
      failedOperations' = failedOperations,
      renewedCookies' = renewedCookies,
      emptiedCookies' = emptiedCookies,
      browserJar' = browserJar,
      browserRequestJar' = browserRequestJar,
      browserTabs' = browserTabs,
      attackerKnownCookies' = attackerKnownCookies,
      attackerCompletedCookies' = attackerCompletedCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
    nondet nonce = nonceChoices.oneOf()
    nondet clientState = clientStateChoices.oneOf()
    nondet challengeMethod = challengeMethodChoices.oneOf()
    nondet responseType = responseTypeChoices.oneOf()
    nondet scope = scopeChoices.oneOf()
    nondet requestObject = requestObjectChoices.oneOf()
    nondet malformed = malformedChoices.oneOf()
    val request = { cookie: browserJar, requestCookies: browserRequestJar.keys().mapBy(sent => Option_RequestBindingId_Some(browserRequestJar.get(sent))), query: { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, nonce: nonce, clientState: clientState, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed } }
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    val browserId = match request.cookie {
      | Option_BrowserId_Some(held) => held
      | Option_BrowserId_None => startBrowsersOfTabs.get(rid)
    }
    nondet authorizationCode = codeValues.oneOf()
    val requestSecret = requestSecretsOfTabs.get(rid)
    val codeId = codeIdOf(authorizationCode)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browserId)) sessions.get(browserId) else Map(), consents: consents }
    val submitted = { browser: browserId, client: request.query.client, redirectUri: request.query.redirectUri, prompt: request.query.prompt, maxAge: request.query.maxAge, idTokenHint: request.query.idTokenHint, codeChallenge: request.query.codeChallenge, challengeMethod: request.query.challengeMethod, nonce: request.query.nonce, clientState: request.query.clientState, responseType: request.query.responseType, scope: request.query.scope, requestObject: request.query.requestObject, malformed: request.query.malformed, document: Option_DocumentResponse_None }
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          events' = events.union(eventsOf(request.request, request.requestCookie, req, advance.request, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: request.request, browser: renewed, presented: request.requestCookie }))
          },
          renewedCookies' = renewedCookies.union(Set({ previous: request.cookie, renewed: renewed })),
          emptiedCookies' = emptiedCookies.union(Set(request.cookie)),
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          events' = events.union(eventsOf(request.request, request.requestCookie, req, advance.request, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: request.request, browser: request.cookie, presented: request.requestCookie }))
          },
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          events' = events.union(eventsOf(request.request, request.requestCookie, req, advance.request, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: request.request, browser: request.cookie, presented: request.requestCookie }))
          },
          browserTabs' = browserTabs.put(tab, TabState_Awaiting(response)),
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              grants' = grants,
              replayed' = replayed,
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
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
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              issuances' = issuances,
              grants' = grants,
              replayed' = replayed,
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
    nondet nonce = nonceChoices.oneOf()
    nondet clientState = clientStateChoices.oneOf()
    nondet challengeMethod = challengeMethodChoices.oneOf()
    nondet responseType = responseTypeChoices.oneOf()
    nondet scope = scopeChoices.oneOf()
    nondet requestObject = requestObjectChoices.oneOf()
    nondet malformed = malformedChoices.oneOf()
    val request = { cookie: Option_BrowserId_None, requestCookies: Map(), query: { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, nonce: nonce, clientState: clientState, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed } }
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    val browserId = match request.cookie {
      | Option_BrowserId_Some(held) => held
      | Option_BrowserId_None => startBrowsersOfTabs.get(rid)
    }
    nondet authorizationCode = codeValues.oneOf()
    val requestSecret = requestSecretsOfTabs.get(rid)
    val codeId = codeIdOf(authorizationCode)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browserId)) sessions.get(browserId) else Map(), consents: consents }
    val submitted = { browser: browserId, client: request.query.client, redirectUri: request.query.redirectUri, prompt: request.query.prompt, maxAge: request.query.maxAge, idTokenHint: request.query.idTokenHint, codeChallenge: request.query.codeChallenge, challengeMethod: request.query.challengeMethod, nonce: request.query.nonce, clientState: request.query.clientState, responseType: request.query.responseType, scope: request.query.scope, requestObject: request.query.requestObject, malformed: request.query.malformed, document: Option_DocumentResponse_None }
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerCompletedCookies' = attackerCompletedCookies,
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
    nondet nonce = nonceChoices.oneOf()
    nondet clientState = clientStateChoices.oneOf()
    nondet challengeMethod = challengeMethodChoices.oneOf()
    nondet responseType = responseTypeChoices.oneOf()
    nondet scope = scopeChoices.oneOf()
    nondet requestObject = requestObjectChoices.oneOf()
    nondet malformed = malformedChoices.oneOf()
    val request = { cookie: Option_BrowserId_Some(cookie), requestCookies: Map(), query: { client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge, challengeMethod: challengeMethod, nonce: nonce, clientState: clientState, responseType: responseType, scope: scope, requestObject: requestObject, malformed: malformed } }
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    val browserId = match request.cookie {
      | Option_BrowserId_Some(held) => held
      | Option_BrowserId_None => startBrowsersOfTabs.get(rid)
    }
    nondet authorizationCode = codeValues.oneOf()
    val requestSecret = requestSecretsOfTabs.get(rid)
    val codeId = codeIdOf(authorizationCode)
    val ctx = { accounts: accounts, session: if (sessions.keys().contains(browserId)) sessions.get(browserId) else Map(), consents: consents }
    val submitted = { browser: browserId, client: request.query.client, redirectUri: request.query.redirectUri, prompt: request.query.prompt, maxAge: request.query.maxAge, idTokenHint: request.query.idTokenHint, codeChallenge: request.query.codeChallenge, challengeMethod: request.query.challengeMethod, nonce: request.query.nonce, clientState: request.query.clientState, responseType: request.query.responseType, scope: request.query.scope, requestObject: request.query.requestObject, malformed: request.query.malformed, document: Option_DocumentResponse_None }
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
          attackerCompletedCookies' = match response.display {
            | Display_Prompted(_) => attackerCompletedCookies
            | Display_CompletionAsked => attackerCompletedCookies
            | Display_CodeDelivered => attackerCompletedCookies.union(Set(cookie))
            | Display_ErrorDelivered => attackerCompletedCookies
            | Display_ErrorShown(_) => attackerCompletedCookies
          },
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
        }
        | Option_Code_None => all {
          attackerRequestIds.contains(response.request),
          attackerCompletedCookies' = match response.display {
            | Display_Prompted(_) => attackerCompletedCookies
            | Display_CompletionAsked => attackerCompletedCookies
            | Display_CodeDelivered => attackerCompletedCookies.union(Set(cookie))
            | Display_ErrorDelivered => attackerCompletedCookies
            | Display_ErrorShown(_) => attackerCompletedCookies
          },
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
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
          events' = events.union(eventsOf(request.request, request.requestCookie, req, advance.request, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: request.request, browser: renewed, presented: request.requestCookie }))
          },
          renewedCookies' = renewedCookies.union(Set({ previous: request.cookie, renewed: renewed })),
          emptiedCookies' = emptiedCookies.union(Set(request.cookie)),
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
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          events' = events.union(eventsOf(request.request, request.requestCookie, req, advance.request, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: request.request, browser: request.cookie, presented: request.requestCookie }))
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
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          events' = events.union(eventsOf(request.request, request.requestCookie, req, advance.request, if (sessions.keys().contains(request.cookie)) sessions.get(request.cookie) else Map(), clock)),
          failedOperations' = match advance.request.state {
            | RequestState_Pending(_) => failedOperations
            | RequestState_Issued(_) => failedOperations
            | RequestState_Failed(_) => failedOperations.union(Set({ request: request.request, browser: request.cookie, presented: request.requestCookie }))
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
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              grants' = grants,
              replayed' = replayed,
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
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
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              issuances' = issuances,
              grants' = grants,
              replayed' = replayed,
              settings' = settings,
              submissions' = submissions,
              knownCodes' = knownCodes,
              knownTokens' = knownTokens,
              attackerGrants' = attackerGrants,
              clientLogins' = clientLogins,
              failedOperations' = failedOperations,
              renewedCookies' = renewedCookies,
              emptiedCookies' = emptiedCookies,
              browserJar' = browserJar,
              browserRequestJar' = browserRequestJar,
              browserTabs' = browserTabs,
              attackerKnownCookies' = attackerKnownCookies,
              attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          cancellations' = cancellations.union(Set({ request: request.request, browser: request.cookie, presented: request.requestCookie })),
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
          settings' = settings,
          submissions' = submissions,
          knownCodes' = knownCodes,
          knownTokens' = knownTokens,
          attackerGrants' = attackerGrants,
          clientLogins' = clientLogins,
          failedOperations' = failedOperations,
          renewedCookies' = renewedCookies,
          emptiedCookies' = emptiedCookies,
          browserJar' = browserJar,
          browserRequestJar' = browserRequestJar,
          browserTabs' = browserTabs,
          attackerKnownCookies' = attackerKnownCookies,
          attackerCompletedCookies' = attackerCompletedCookies,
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
      tokens' = tokens,
      clock' = clock,
      events' = events,
      cancellations' = cancellations,
      issuances' = issuances,
      grants' = grants,
      replayed' = replayed,
      settings' = settings,
      submissions' = submissions,
      knownCodes' = knownCodes,
      knownTokens' = knownTokens,
      attackerGrants' = attackerGrants,
      clientLogins' = clientLogins,
      failedOperations' = failedOperations,
      renewedCookies' = renewedCookies,
      emptiedCookies' = emptiedCookies,
      browserRequestJar' = browserRequestJar,
      browserTabs' = browserTabs,
      attackerKnownCookies' = attackerKnownCookies,
      attackerCompletedCookies' = attackerCompletedCookies,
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
      tokens' = tokens,
      clock' = clock,
      events' = events,
      cancellations' = cancellations,
      issuances' = issuances,
      grants' = grants,
      replayed' = replayed,
      settings' = settings,
      submissions' = submissions,
      knownCodes' = knownCodes,
      knownTokens' = knownTokens,
      attackerGrants' = attackerGrants,
      clientLogins' = clientLogins,
      failedOperations' = failedOperations,
      renewedCookies' = renewedCookies,
      emptiedCookies' = emptiedCookies,
      browserJar' = browserJar,
      attackerKnownCookies' = attackerKnownCookies,
      attackerCompletedCookies' = attackerCompletedCookies,
      attackerKnownRequestCookies' = attackerKnownRequestCookies,
      attackerKnownAccounts' = attackerKnownAccounts,
      attackerReceivedPages' = attackerReceivedPages,
      attackerCodeReceivedRequests' = attackerCodeReceivedRequests,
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
    leakResponseAction,
    leakTokenAction,
    attackerExchangeAction,
    injectCodeAction,
    presentForeignCodeAction,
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
  
  action stepWithoutActors = any {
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
    leakResponseAction,
    leakTokenAction,
    attackerExchangeAction,
    injectCodeAction,
    presentForeignCodeAction,
  }
  
  // 制約 session/invariant/consent-required: 必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウント、クライアント、登録内容の出どころの組の同意が記録されている
  //   出典: oauth-cimd/prior-decision/scope OAuth Client ID Metadata Document 10.12 (MUST)
  //   出典: rfc6749/client-impersonation/repeated-requests RFC 6749 10.2 (SHOULD NOT)
  //   出典: saniwa/consent/required-without-record 設計判断
  //   出典: saniwa/client-document/registration-source 設計判断
  val consentRequired = issuances.forall(issuance => requests.get(issuance.request).scopes.forall(scope => consents.contains({ account: issuance.account, client: requests.get(issuance.request).client, source: if (registeredClients.keys().contains(requests.get(issuance.request).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: scope })))
  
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
  
  // 制約 session/invariant/session-at-issuance: 発行時点で、対象アカウントが操作したブラウザにログインしていて、その認証時刻がコードの認証時刻と等しい
  //   出典: oidc-core/authenticate/attempt-cases OpenID Connect Core 1.0 3.1.2.3 (MUST)
  //   出典: saniwa/request/logout-midway 設計判断
  //   出典: saniwa/request/login-state-of-acting-browser 設計判断
  val sessionAtIssuance = issuances.forall(issuance => (issuance.sessionAt == Option_Int_Some(issuance.authTime)))
  
  // 制約 session/invariant/auth-time-covers-request-login: そのリクエスト内で認証していれば、コードの認証時刻は、その認証の時刻以上である
  //   出典: saniwa/request/login-not-older-than-request 設計判断
  val authTimeCoversRequestLogin = issuances.forall(issuance => match issuance.authenticatedAt {
    | Option_Int_Some(login) => (issuance.authTime >= login)
    | Option_Int_None => true
  })
  
  // 制約 session/invariant/foreign-browser-denied: 開始時に発行した Cookie の値を示さない操作で、リクエストが進まず、コードも発行しない
  //   出典: saniwa/request/same-browser 設計判断
  //   出典: saniwa/request/cookie 設計判断
  val foreignBrowserDenied = (((events.forall(event => (event.presented == Option_RequestBindingId_Some(requests.get(event.request).binding))) and cancellations.forall(cancellation => (cancellation.presented == Option_RequestBindingId_Some(requests.get(cancellation.request).binding)))) and failedOperations.forall(failedOperation => (failedOperation.presented == Option_RequestBindingId_Some(requests.get(failedOperation.request).binding)))) and issuances.forall(issuance => (issuance.presented == Option_RequestBindingId_Some(requests.get(issuance.request).binding))))
  
  // 制約 session/invariant/foreign-response-fixed: 開始時に発行した Cookie の値を示さないブラウザと、存在しないリクエストの識別子には、リクエストの状態を含まない同じ固定の画面を返す
  //   出典: saniwa/request/same-browser 設計判断
  //   出典: saniwa/response/other-browser 設計判断
  val foreignResponseFixed = (requests.keys().forall(request => Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => ((presented != Option_RequestBindingId_Some(requests.get(request).binding)) implies browserIds.forall(actor => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).forall(issuedCode => Set(Option_Refusal_None, Option_Refusal_Some(Refusal_WrongBrowser), Option_Refusal_Some(Refusal_NotPending), Option_Refusal_Some(Refusal_NotNextOperation), Option_Refusal_Some(Refusal_NotLoggedIn), Option_Refusal_Some(Refusal_UnknownAccount), Option_Refusal_Some(Refusal_AlreadyRegistered), Option_Refusal_Some(Refusal_AccountMismatch)).forall(refused => (authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: presented, context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: refused }) == AuthorizationResponse_ShowError({ status: 400, reason: PageReason_UnknownRequest })))))))) and Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => browserIds.forall(actor => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).forall(issuedCode => (authorizationResponse({ request: Option_AuthRequest_None, presented: presented, context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: Option_Refusal_None }) == AuthorizationResponse_ShowError({ status: 400, reason: PageReason_UnknownRequest }))))))
  
  // 制約 session/invariant/request-cookie-matches-request: 開始の応答は、開始が状態に反映されたかによらず、リクエストが期限内の操作待ちで、値のダイジェストが一致するときだけ、リクエストの Cookie の値を返す
  //   出典: saniwa/request/cookie 設計判断
  val requestCookieMatchesRequest = browserIds.forall(actor => Set("request_1", "request_2", "request_3").forall(secret => (requests.keys().forall(request => ((match startResponse(requests, request, secret, Map(), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None).requestCookie {
    | Option_RequestCookie_Some(cookie) => Option_RequestSecret_Some(cookie.secret)
    | Option_RequestCookie_None => Option_RequestSecret_None
  }) == (if ((((match requests.get(request).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  }) and (clock < requests.get(request).expiresAt)) and (Option_RequestBindingId_Some(requestBindingOf(secret)) == Option_RequestBindingId_Some(requests.get(request).binding)))) Option_RequestSecret_Some(secret) else Option_RequestSecret_None))) and requestIds.forall(request => ((match startResponse(Map(), request, secret, Map(), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None).requestCookie {
    | Option_RequestCookie_Some(cookie) => Option_RequestSecret_Some(cookie.secret)
    | Option_RequestCookie_None => Option_RequestSecret_None
  }) == Option_RequestSecret_None)))))
  
  // 制約 session/invariant/request-cookie-expires-with-request: 開始の応答がリクエストの Cookie の値を返すとき、Max-Age は、リクエストの期限までの残り秒数と等しく、1以上である
  //   出典: saniwa/request/cookie-max-age 設計判断
  val requestCookieExpiresWithRequest = browserIds.forall(actor => Set("request_1", "request_2", "request_3").forall(secret => requests.keys().forall(request => match startResponse(requests, request, secret, Map(), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None).requestCookie {
    | Option_RequestCookie_Some(cookie) => (((clock + cookie.maxAge) == requests.get(request).expiresAt) and (cookie.maxAge >= 1))
    | Option_RequestCookie_None => true
  })))
  
  // 制約 session/invariant/issued-before-request-expiry: コードを発行した時刻は、リクエストの期限より前である
  //   出典: saniwa/request/lifetime 設計判断
  val issuedBeforeRequestExpiry = issuances.forall(issuance => (issuance.at < requests.get(issuance.request).expiresAt))
  
  // 制約 session/invariant/request-cookies-within-limit: ブラウザが開始の応答に従って Cookie を保存し削除すると、続行に使えるリクエストの Cookie は、上限以下になる。開始の呼び直しに、最初の開始と異なる秘密の値を渡す場合は除く
  //   出典: saniwa/request/cookie-limit 設計判断
  //   出典: saniwa/request/cookie-limit-limits 設計判断
  val requestCookiesWithinLimit = browserIds.forall(actor => Set("request_1", "request_2", "request_3").forall(secret => requestCookieChoices.forall(sentCookies => requests.keys().forall(request => {
    val answered = startResponse(requests, request, secret, sentCookies, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None)
    ((Option_RequestBindingId_Some(requestBindingOf(secret)) == Option_RequestBindingId_Some(requests.get(request).binding)) implies ((requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).exclude(answered.removedCookies).exclude(Set(request)).size() + (if ((((match answered.requestCookie {
      | Option_RequestCookie_Some(_) => 1
      | Option_RequestCookie_None => 0
    }) == 1) or requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).contains(request))) 1 else 0)) <= requestCookieLimit))
  }))))
  
  // 制約 session/invariant/request-cookies-kept-within-limit: ほかのリクエストの続行に使える Cookie と、今回発行する Cookie の合計が上限以下なら、開始の応答は、続行に使える Cookie の削除を指示しない
  //   出典: saniwa/request/cookie-limit 設計判断
  //   出典: saniwa/browser/multiple-tabs 設計判断
  val requestCookiesKeptWithinLimit = browserIds.forall(actor => Set("request_1", "request_2", "request_3").forall(secret => requestCookieChoices.forall(sentCookies => requests.keys().forall(request => {
    val answered = startResponse(requests, request, secret, sentCookies, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None)
    (((requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).exclude(Set(request)).size() + (match answered.requestCookie {
      | Option_RequestCookie_Some(_) => 1
      | Option_RequestCookie_None => 0
    })) <= requestCookieLimit) implies requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).forall(usable => not(answered.removedCookies.contains(usable))))
  }))))
  
  // 制約 session/invariant/older-request-cookies-removed-first: 開始の応答が削除を指示する、続行に使える Cookie の期限は、残すどの Cookie の期限よりも早い。削除を指示するのは、期限が同じか遅い Cookie と今回発行する Cookie の合計が上限を超えるときだけである
  //   出典: saniwa/request/cookie-limit 設計判断
  val olderRequestCookiesRemovedFirst = browserIds.forall(actor => Set("request_1", "request_2", "request_3").forall(secret => requestCookieChoices.forall(sentCookies => requests.keys().forall(request => {
    val answered = startResponse(requests, request, secret, sentCookies, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None)
    requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).exclude(Set(request)).forall(older => (answered.removedCookies.contains(older) implies (requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).exclude(Set(request)).forall(newer => (answered.removedCookies.contains(newer) or (requests.get(older).expiresAt < requests.get(newer).expiresAt))) and ((requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).exclude(Set(request)).filter(later => (requests.get(later).expiresAt >= requests.get(older).expiresAt)).size() + (match answered.requestCookie {
      | Option_RequestCookie_Some(_) => 1
      | Option_RequestCookie_None => 0
    })) > requestCookieLimit))))
  }))))
  
  // 制約 session/invariant/retained-request-cookies-match-limit: 残せる本数が1本でも2本でも、残すリクエストの Cookie は、続行に使える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものと一致する
  //   出典: saniwa/request/cookie-limit 設計判断
  val retainedRequestCookiesMatchLimit = requestCookieChoices.forall(sentCookies => Set(1, 2).forall(capacity => (retainedRequestCookies(requests, sentCookies, "unsent", clock, capacity) == requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  }))).filter(kept => (requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  }))).filter(later => (requests.get(later).expiresAt >= requests.get(kept).expiresAt)).size() <= capacity)))))
  
  // 制約 session/invariant/unusable-request-cookies-removed: 開始の応答は、ブラウザが送った Cookie のうち、記録が無いもの、期限を過ぎたもの、値が一致しないもの、操作待ちでないものの削除を、必ず指示する。今回の開始のリクエストの Cookie と、ブラウザが送っていない Cookie の削除は、指示しない
  //   出典: saniwa/request/unusable-cookies 設計判断
  val unusableRequestCookiesRemoved = browserIds.forall(actor => Set("request_1", "request_2", "request_3").forall(secret => requestCookieChoices.forall(sentCookies => requests.keys().forall(request => {
    val answered = startResponse(requests, request, secret, sentCookies, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None)
    (sentCookies.keys().forall(presentedCookie => (((presentedCookie != request) and not(requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).contains(presentedCookie))) implies answered.removedCookies.contains(presentedCookie))) and answered.removedCookies.forall(removedCookie => ((removedCookie != request) and sentCookies.keys().contains(removedCookie))))
  }))))
  
  // 制約 session/invariant/planted-request-cookies-harmless: 続行に使えない値の Cookie をブラウザに植え付けても、開始の応答が削除を指示する、続行に使える Cookie は変わらない。正規の手続きの Cookie を上書きする場合は除く
  //   出典: saniwa/request/unusable-cookies 設計判断
  //   出典: saniwa/request/cookie-limit-limits 設計判断
  val plantedRequestCookiesHarmless = browserIds.forall(actor => Set("request_1", "request_2", "request_3").forall(secret => requestCookieChoices.forall(sentCookies => requests.keys().forall(request => {
    val answered = startResponse(requests, request, secret, sentCookies, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None)
    requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).forall(usable => (answered.removedCookies.contains(usable) == startResponse(requests, request, secret, requests.keys().filter(valid => (((sentCookies.keys().contains(valid) and (sentCookies.get(valid) == Option_RequestBindingId_Some(requests.get(valid).binding))) and (clock < requests.get(valid).expiresAt)) and (match requests.get(valid).state {
      | RequestState_Pending(_) => true
      | RequestState_Issued(_) => false
      | RequestState_Failed(_) => false
    }))).mapBy(genuine => sentCookies.get(genuine)), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None).removedCookies.contains(usable)))
  }))))
  
  // 制約 session/invariant/expired-request-unavailable: 期限を過ぎたリクエストは、どの状態でも、選択、ログイン、同意、新規登録、取り消し、発行の完了を拒否する。応答は、存在しないリクエストに返す固定の画面と同じで、リクエストの Cookie の値も、ログイン状態の Cookie の新しい値も含まない
  //   出典: saniwa/request/lifetime 設計判断
  //   出典: saniwa/response/expired-request 設計判断
  val expiredRequestUnavailable = requests.keys().forall(request => ((clock >= requests.get(request).expiresAt) implies browserIds.forall(actor => (((((accountIds.forall(account => Set(Operation_Create, Operation_SelectAccount, Operation_Login, Operation_Consent).forall(operation => match (if ((operation == Operation_Create)) registerAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((operation == Operation_SelectAccount)) selectAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else if ((operation == Operation_Login)) loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) else giveConsent(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock)) {
    | Result_Advance_Refusal_Ok(_) => false
    | Result_Advance_Refusal_Err(operationRefusal) => (operationRefusal == Refusal_NotPending)
  })) and (match cancelRequest(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), clock) {
    | Result_AuthRequest_Refusal_Ok(_) => false
    | Result_AuthRequest_Refusal_Err(cancelRefusal) => (cancelRefusal == Refusal_NotPending)
  })) and (match completeRequest(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, "completion") {
    | Result_Started_Refusal_Ok(_) => false
    | Result_Started_Refusal_Err(completionRefusal) => (completionRefusal == Refusal_NotPending)
  })) and Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).forall(issuedCode => Set(Option_Refusal_None, Option_Refusal_Some(Refusal_WrongBrowser), Option_Refusal_Some(Refusal_NotPending), Option_Refusal_Some(Refusal_NotNextOperation), Option_Refusal_Some(Refusal_NotLoggedIn), Option_Refusal_Some(Refusal_UnknownAccount), Option_Refusal_Some(Refusal_AlreadyRegistered), Option_Refusal_Some(Refusal_AccountMismatch)).forall(refused => (authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: presented, context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: refused }) == AuthorizationResponse_ShowError({ status: 400, reason: PageReason_UnknownRequest })))))) and Set("request_1", "request_2", "request_3").forall(secret => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).forall(issuedCode => (startResponse(requests, request, secret, Map(), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, issuedCode, Option_Refusal_None) == { page: AuthorizationResponse_ShowError({ status: 400, reason: PageReason_UnknownRequest }), requestCookie: Option_RequestCookie_None, removedCookies: Set() })))) and Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => accountIds.forall(account => Set("browser_1", "browser_2", "browser_3", "browser_4", "browser_5", "browser_6").forall(browserSecret => (signInResponse(Option_AuthRequest_Some(requests.get(request)), presented, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, { accounts: accounts, session: if (sessions.keys().contains(browserIdOf(browserSecret))) sessions.get(browserIdOf(browserSecret)) else Map(), consents: consents }.session, account, browserSecret, clock, Option_Refusal_None) == { page: AuthorizationResponse_ShowError({ status: 400, reason: PageReason_UnknownRequest }), loginCookie: Option_BrowserSecret_None }))))))))
  
  // 制約 session/invariant/discarded-request-unobservable: 消してよいと判定した認可リクエストの記録は、消しても応答が変わらない。画面の応答と、ログインと新規登録の応答は、記録がある場合と無い場合で同じである。ブラウザがそのリクエストの Cookie を送って別のリクエストを開始したときに、削除する Cookie も同じである
  //   出典: saniwa/storage/discardable-records 設計判断
  val discardedRequestUnobservable = requests.keys().forall(request => (requestDiscardable(requests.get(request), clock) implies browserIds.forall(actor => ((Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).forall(issuedCode => Set(Option_Refusal_None, Option_Refusal_Some(Refusal_WrongBrowser), Option_Refusal_Some(Refusal_NotPending), Option_Refusal_Some(Refusal_NotNextOperation), Option_Refusal_Some(Refusal_NotLoggedIn), Option_Refusal_Some(Refusal_UnknownAccount), Option_Refusal_Some(Refusal_AlreadyRegistered), Option_Refusal_Some(Refusal_AccountMismatch)).forall(refused => (authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: presented, context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: refused }) == authorizationResponse({ request: Option_AuthRequest_None, presented: presented, context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }))))) and Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => accountIds.forall(account => Set("browser_1", "browser_2", "browser_3", "browser_4", "browser_5", "browser_6").forall(browserSecret => Set(Option_Refusal_None, Option_Refusal_Some(Refusal_WrongBrowser), Option_Refusal_Some(Refusal_NotPending), Option_Refusal_Some(Refusal_NotNextOperation), Option_Refusal_Some(Refusal_NotLoggedIn), Option_Refusal_Some(Refusal_UnknownAccount), Option_Refusal_Some(Refusal_AlreadyRegistered), Option_Refusal_Some(Refusal_AccountMismatch)).forall(refused => (signInResponse(Option_AuthRequest_Some(requests.get(request)), presented, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, { accounts: accounts, session: if (sessions.keys().contains(browserIdOf(browserSecret))) sessions.get(browserIdOf(browserSecret)) else Map(), consents: consents }.session, account, browserSecret, clock, refused) == signInResponse(Option_AuthRequest_None, presented, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, { accounts: accounts, session: if (sessions.keys().contains(browserIdOf(browserSecret))) sessions.get(browserIdOf(browserSecret)) else Map(), consents: consents }.session, account, browserSecret, clock, Option_Refusal_None))))))) and Set("request_1", "request_2", "request_3").forall(secret => Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => (startResponse(requests, "another", secret, Map((request, presented)), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None) == startResponse(requests.keys().exclude(Set(request)).mapBy(kept => requests.get(kept)), "another", secret, Map((request, presented)), { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock, Option_AuthorizationCode_None, Option_Refusal_None))))))))
  
  // 制約 session/invariant/discarded-token-unobservable: 消してよいと判定したアクセストークンの記録は、消しても UserInfo の結果が変わらない
  //   出典: saniwa/storage/discardable-records 設計判断
  val discardedTokenUnobservable = tokens.keys().forall(tokenId => (tokenDiscardable(tokens.get(tokenId), clock) implies (userInfo(Option_Token_Some(tokens.get(tokenId)), clock, Option_AccountClaims_Some({ account: tokens.get(tokenId).account, name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) })) == userInfo(Option_Token_None, clock, Option_AccountClaims_Some({ account: tokens.get(tokenId).account, name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) })))))
  
  // 制約 session/invariant/discarded-code-has-no-usable-token: 消してよいと判定した認可コードから発行した、有効なアクセストークンは無い。このコードの再提示で失効させる必要のあるトークンは、残っていない
  //   出典: saniwa/storage/used-code 設計判断
  val discardedCodeHasNoUsableToken = codes.keys().forall(codeId => (codeDiscardable(codes.get(codeId), tokens, clock) implies tokens.keys().forall(tokenId => ((tokens.get(tokenId).code == codeId) implies ((tokens.get(tokenId).state == TokenState_Revoked) or (clock >= tokens.get(tokenId).expiresAt))))))
  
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
  
  // 制約 session/invariant/emptied-cookie-stays-empty: ログイン、新規登録、ログアウトで一度空になった Cookie の値は、その後ログインを持たない
  //   出典: saniwa/request/renew-login-cookie 設計判断
  val emptiedCookieStaysEmpty = emptiedCookies.forall(emptied => ((if (sessions.keys().contains(emptied)) sessions.get(emptied) else Map()).keys().size() == 0))
  
  // 制約 session/invariant/login-cookie-matches-session: ログインと新規登録の応答は、操作が適用されたかによらず、リクエストが期限内で、リクエストの Cookie の値が一致し、その値のログイン状態に対象のアカウントがあるときだけ、ログイン状態の Cookie の値を返す
  //   出典: saniwa/response/login-cookie 設計判断
  val loginCookieMatchesSession = browserIds.forall(actor => accountIds.forall(account => Set("browser_1", "browser_2", "browser_3", "browser_4", "browser_5", "browser_6").forall(secret => Set(Option_RequestBindingId_None, Option_RequestBindingId_Some("h1"), Option_RequestBindingId_Some("h2")).forall(presented => (requests.keys().forall(request => (signInResponse(Option_AuthRequest_Some(requests.get(request)), presented, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, { accounts: accounts, session: if (sessions.keys().contains(browserIdOf(secret))) sessions.get(browserIdOf(secret)) else Map(), consents: consents }.session, account, secret, clock, Option_Refusal_None).loginCookie == (if ((((clock < requests.get(request).expiresAt) and (presented == Option_RequestBindingId_Some(requests.get(request).binding))) and { accounts: accounts, session: if (sessions.keys().contains(browserIdOf(secret))) sessions.get(browserIdOf(secret)) else Map(), consents: consents }.session.keys().contains(account))) Option_BrowserSecret_Some(secret) else Option_BrowserSecret_None))) and (signInResponse(Option_AuthRequest_None, presented, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, { accounts: accounts, session: if (sessions.keys().contains(browserIdOf(secret))) sessions.get(browserIdOf(secret)) else Map(), consents: consents }.session, account, secret, clock, Option_Refusal_None).loginCookie == Option_BrowserSecret_None))))))
  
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
  
  // 制約 session/invariant/single-exchange: 1つのコードの交換は最大1回成功する
  //   出典: rfc6749/code/reuse-denied RFC 6749 4.1.2 (MUST)
  //   出典: oidc-core/token-request/code-unused OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-request/code-valid RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-valid OpenID Connect Core 1.0 3.1.3.2 (語なし)
  val singleExchange = grants.forall(first => grants.forall(second => ((first.code == second.code) implies (first.token == second.token))))
  
  // 制約 session/invariant/replay-revokes-tokens: 認証に成功した発行先のクライアントが再提示したコードのトークンは有効でない
  //   出典: rfc6749/code/revoke-tokens-on-reuse RFC 6749 4.1.2 (SHOULD)
  //   出典: saniwa/exchange/authenticate-before-code 設計判断
  //   出典: saniwa/exchange/issued-client-before-replay 設計判断
  val replayRevokesTokens = tokens.keys().forall(tokenId => replayed.forall(replay => (((replay.code == tokens.get(tokenId).code) and (replay.client == tokens.get(tokenId).client)) implies (tokens.get(tokenId).state == TokenState_Revoked))))
  
  // 制約 session/invariant/exchange-bound: 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する
  //   出典: rfc6749/token-request/client-id-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-issued-to-client OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/token-request/redirect-uri-match RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/redirect-uri OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc7636/verify/invalid-grant RFC 7636 4.6 (MUST)
  //   出典: rfc9700/pkce/enforce-verifier RFC 9700 2.1.1 (MUST)
  //   出典: rfc9700/pkce/downgrade RFC 9700 2.1.1 (MUST)
  //   出典: rfc7636/code-challenge/bind-to-code RFC 7636 4.4 (MUST)
  //   出典: rfc6749/code/expire-shortly RFC 6749 4.1.2 (MUST)
  //   出典: rfc6749/token-request/code-valid RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/code-valid OpenID Connect Core 1.0 3.1.3.2 (語なし)
  val exchangeBound = grants.forall(grant => ((((grant.client == codes.get(grant.code).client) and (grant.redirectUri == codes.get(grant.code).redirectUri)) and (match grant.verifier {
    | Option_CodeVerifier_Some(presented) => (codes.get(grant.code).codeChallenge == Option_CodeChallenge_Some(s256Challenge(presented)))
    | Option_CodeVerifier_None => (codes.get(grant.code).codeChallenge == Option_CodeChallenge_None)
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
  
  // 制約 session/invariant/invalid-destination-not-redirected: client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: rfc9700/redirect-uri/exact-match RFC 9700 2.1 (MUST)
  //   出典: rfc9700/redirect-uri/exact-equal RFC 9700 4.1.3 (MUST)
  //   出典: oidc-core/redirect-uri/exact-match OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: rfc6749/redirect-endpoint/registration-required RFC 6749 3.1.2.2 (MUST)
  //   出典: oidc-core/auth-request/validate OpenID Connect Core 1.0 3.1.2.2 (MUST)
  val invalidDestinationNotRedirected = requests.keys().forall(request => (not(((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(requests.get(request).client))) and Set("client_document", "attacker_document").contains(requests.get(request).client)) or (registeredClients.keys().contains(requests.get(request).client) and registeredClients.get(requests.get(request).client).redirectUris.exists(registered => match parseRedirectUri(registered) {
    | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(requests.get(request).redirectUri) {
        | Result_UriParts_UriError_Ok(requestedParts) => ((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and ((registeredParts.port == requestedParts.port) or (((registeredClients.keys().contains(requests.get(request).client) and (effectiveApplicationType(registeredClients.get(requests.get(request).client).applicationType) == ApplicationType_Native)) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host)))))
        | Result_UriParts_UriError_Err(_) => false
      }
    | Result_UriParts_UriError_Err(_) => false
  })))) implies (match requests.get(request).state {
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
        | Result_UriParts_UriError_Ok(requestedParts) => ((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and ((registeredParts.port == requestedParts.port) or (((registeredClients.keys().contains(codes.get(codeId).client) and (effectiveApplicationType(registeredClients.get(codes.get(codeId).client).applicationType) == ApplicationType_Native)) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host)))))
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
        | Result_UriParts_UriError_Ok(requestedParts) => (((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and (registeredParts.port != requestedParts.port)) implies (((registeredClients.keys().contains(codes.get(codeId).client) and (effectiveApplicationType(registeredClients.get(codes.get(codeId).client).applicationType) == ApplicationType_Native)) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))))
        | Result_UriParts_UriError_Err(_) => true
      }
    | Result_UriParts_UriError_Err(_) => true
  })))
  
  // 制約 session/invariant/grant-authenticated: 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う
  //   出典: oauth-cimd/client-auth/reject-credentials OAuth Client ID Metadata Document 5 (MUST)
  //   出典: rfc6749/token-request/require-client-auth RFC 6749 4.1.3 (語なし)
  //   出典: rfc6749/token-request/authenticate-client RFC 6749 4.1.3 (語なし)
  //   出典: oidc-core/token-request/client-auth OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc6749/client-id/not-alone RFC 6749 2.2 (MUST NOT)
  //   出典: rfc6749/client-auth/public-not-relied RFC 6749 2.3 (MUST NOT)
  //   出典: saniwa/client-auth/registered-method-only 設計判断
  //   出典: saniwa/client-auth/public-without-credentials 設計判断
  val grantAuthenticated = grants.forall(grant => ((registeredClients.keys().contains(grant.client) and (match registeredClients.get(grant.client).authentication {
    | ClientAuthentication_NoAuthentication => (grant.credentials == ClientCredentials_NoCredentials)
    | ClientAuthentication_SecretBasic(basicDigest) => match grant.credentials {
        | ClientCredentials_NoCredentials => false
        | ClientCredentials_BasicCredentials(basic) => (secretDigestOf(basic) == basicDigest)
        | ClientCredentials_PostCredentials(_) => false
      }
    | ClientAuthentication_SecretPost(postDigest) => match grant.credentials {
        | ClientCredentials_NoCredentials => false
        | ClientCredentials_BasicCredentials(_) => false
        | ClientCredentials_PostCredentials(post) => (secretDigestOf(post) == postDigest)
      }
  })) or ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(grant.client))) and Set("client_document", "attacker_document").contains(grant.client)) and (grant.credentials == ClientCredentials_NoCredentials))))
  
  // 制約 session/invariant/revoked-only-by-authenticated: トークンが失効しているなら、そのコードを、トークンの発行先のクライアントが認証に成功して再提示した事実がある。認証に失敗した再提示では失効させない
  //   出典: saniwa/exchange/authenticate-before-code 設計判断
  val revokedOnlyByAuthenticated = tokens.keys().forall(tokenId => ((tokens.get(tokenId).state == TokenState_Revoked) implies replayed.exists(replay => ((replay.code == tokens.get(tokenId).code) and (replay.client == tokens.get(tokenId).client)))))
  
  // 制約 session/invariant/revoked-only-by-issued-client: トークンが失効しているなら、そのコードを、コードの発行先のクライアントが認証に成功して再提示した事実がある。ほかのクライアントの提示では失効させない
  //   出典: saniwa/exchange/issued-client-before-replay 設計判断
  val revokedOnlyByIssuedClient = tokens.keys().forall(tokenId => ((tokens.get(tokenId).state == TokenState_Revoked) implies (codes.keys().contains(tokens.get(tokenId).code) and replayed.exists(replay => ((replay.code == tokens.get(tokenId).code) and (replay.client == codes.get(replay.code).client))))))
  
  // 制約 session/invariant/pkce-enforced: PKCE が必須のクライアントに、code_challenge なしで操作を求めず、コードも発行しない
  //   出典: rfc7636/code-challenge/missing-error RFC 7636 4.4.1 (MUST)
  //   出典: rfc9700/pkce/public-clients RFC 9700 2.1.1 (MUST)
  //   出典: saniwa/settings/pkce-requirement 設計判断
  val pkceEnforced = requests.keys().forall(request => ((requests.get(request).codeChallenge == Option_CodeChallenge_None) implies (match requests.get(request).state {
    | RequestState_Pending(_) => ((registeredClients.keys().contains(requests.get(request).client) and (registeredClients.get(requests.get(request).client).authentication != ClientAuthentication_NoAuthentication)) and (settings.pkce == PkceRequirement_PublicClients))
    | RequestState_Issued(_) => ((registeredClients.keys().contains(requests.get(request).client) and (registeredClients.get(requests.get(request).client).authentication != ClientAuthentication_NoAuthentication)) and (settings.pkce == PkceRequirement_PublicClients))
    | RequestState_Failed(_) => true
  })))
  
  // 制約 session/invariant/id-token-bound: ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である
  //   出典: oidc-core/id-token/iss OpenID Connect Core 1.0 2 (REQUIRED)
  //   出典: oidc-core/id-token/sub OpenID Connect Core 1.0 2 (REQUIRED)
  //   出典: oidc-core/id-token/aud OpenID Connect Core 1.0 2 (MUST)
  //   出典: oidc-core/id-token/exp OpenID Connect Core 1.0 2 (REQUIRED)
  //   出典: oidc-core/id-token/iat OpenID Connect Core 1.0 2 (REQUIRED)
  //   出典: oidc-core/id-token/auth-time OpenID Connect Core 1.0 2 (REQUIRED)
  //   出典: oidc-core/id-token/nonce OpenID Connect Core 1.0 2 (MUST)
  //   出典: oidc-core/id-token/nonce-untouched OpenID Connect Core 1.0 2 (SHOULD)
  //   出典: oidc-core/max-age/auth-time-claim OpenID Connect Core 1.0 3.1.2.1 (MUST)
  //   出典: saniwa/id-token/kept-with-token 設計判断
  //   出典: saniwa/id-token/auth-time-always 設計判断
  val idTokenBound = grants.forall(grant => issuances.exists(issuance => ((((((((issuance.code == grant.code) and (tokens.get(grant.token).idToken.issuer == issuer)) and (tokens.get(grant.token).idToken.subject == issuance.account)) and (tokens.get(grant.token).idToken.audience == grant.client)) and (tokens.get(grant.token).idToken.authTime == issuance.authTime)) and (tokens.get(grant.token).idToken.nonce == requests.get(issuance.request).nonce)) and (tokens.get(grant.token).idToken.issuedAt == grant.at)) and (tokens.get(grant.token).idToken.expiresAt == (grant.at + idTokenLifetime)))))
  
  // 制約 session/invariant/acr-matches-login: 交換で作るすべての ID Token の acr は、認証の時刻が設定の時刻より後なら設定の値で、そうでなければ省く。認証の水準を設定していなければ省く
  //   出典: oidc-core/id-token/acr OpenID Connect Core 1.0 2 (OPTIONAL)
  //   出典: saniwa/id-token/acr 設計判断
  val acrMatchesLogin = grants.forall(grant => match authenticationContext {
    | Option_AuthenticationContext_Some(context) => if ((tokens.get(grant.token).idToken.authTime > context.satisfiedByLoginsAfter)) (tokens.get(grant.token).idToken.acr == Option_AcrValue_Some(context.value)) else (tokens.get(grant.token).idToken.acr == Option_AcrValue_None)
    | Option_AuthenticationContext_None => (tokens.get(grant.token).idToken.acr == Option_AcrValue_None)
  })
  
  // 制約 session/invariant/acr-announced: 交換で作る ID Token の acr は、メタデータの acr_values_supported に含まれ、その場合の claims_supported は acr を含む。認証の水準を設定していなければ、acr_values_supported は省き、claims_supported は acr を含まない
  //   出典: oidc-core/id-token/acr OpenID Connect Core 1.0 2 (OPTIONAL)
  //   出典: oidc-discovery/metadata/acr-values-supported OpenID Connect Discovery 1.0 3 (OPTIONAL)
  //   出典: oidc-discovery/metadata/claims-supported OpenID Connect Discovery 1.0 3 (RECOMMENDED)
  //   出典: saniwa/id-token/acr 設計判断
  val acrAnnounced = ((match authenticationContext {
    | Option_AuthenticationContext_Some(_) => true
    | Option_AuthenticationContext_None => ((providerMetadata.acrValuesSupported == Option_Set_AcrValue_None) and not(providerMetadata.claimsSupported.contains("claim_acr")))
  }) and grants.forall(grant => match tokens.get(grant.token).idToken.acr {
    | Option_AcrValue_Some(acr) => match providerMetadata.acrValuesSupported {
        | Option_Set_AcrValue_Some(supported) => (supported.contains(acr) and providerMetadata.claimsSupported.contains("claim_acr"))
        | Option_Set_AcrValue_None => false
      }
    | Option_AcrValue_None => true
  }))
  
  // 制約 session/invariant/unsupported-parameters-rejected: 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する
  //   出典: rfc6749/authorization-endpoint/parameter-once RFC 6749 3.1 (MUST NOT)
  //   出典: oidc-core/request-object/request-not-supported OpenID Connect Core 1.0 6.1 (MUST)
  //   出典: oidc-core/request-object/request-uri-not-supported OpenID Connect Core 1.0 6.2 (MUST)
  //   出典: rfc6749/response-type/missing-or-unknown RFC 6749 3.1.1 (MUST)
  //   出典: rfc6749/error-response/unsupported-response-type RFC 6749 4.1.2.1 (語なし)
  //   出典: rfc6749/error-response/invalid-scope RFC 6749 4.1.2.1 (語なし)
  //   出典: oidc-core/token-request/oidc-request OpenID Connect Core 1.0 3.1.3.2 (語なし)
  //   出典: rfc7636/code-challenge-method/unsupported-error RFC 7636 4.4.1 (MUST)
  //   出典: saniwa/scope/openid-required 設計判断
  //   出典: saniwa/pkce/s256-only 設計判断
  //   出典: saniwa/parameter/malformed 設計判断
  //   出典: saniwa/parameter/check-order 設計判断
  val unsupportedParametersRejected = requests.keys().forall(request => match requests.get(request).state {
    | RequestState_Pending(_) => ((((not(submissions.get(request).malformed) and (submissions.get(request).requestObject == RequestObjectUse_Absent)) and (submissions.get(request).responseType == "response_type_code")) and not(not(Set("scope_openid", "scope_openid_profile", "scope_openid_email", "scope_openid_contact").contains(submissions.get(request).scope)))) and not(((submissions.get(request).codeChallenge != Option_CodeChallenge_None) and (submissions.get(request).challengeMethod != "method_s256"))))
    | RequestState_Issued(_) => ((((not(submissions.get(request).malformed) and (submissions.get(request).requestObject == RequestObjectUse_Absent)) and (submissions.get(request).responseType == "response_type_code")) and not(not(Set("scope_openid", "scope_openid_profile", "scope_openid_email", "scope_openid_contact").contains(submissions.get(request).scope)))) and not(((submissions.get(request).codeChallenge != Option_CodeChallenge_None) and (submissions.get(request).challengeMethod != "method_s256"))))
    | RequestState_Failed(failure) => match failure {
        | Failure_NotRedirected(_) => true
        | Failure_Redirected(error) => ((((((error == RedirectError_RequestNotSupported) == (not(submissions.get(request).malformed) and (submissions.get(request).requestObject == RequestObjectUse_Request))) and ((error == RedirectError_RequestUriNotSupported) == (not(submissions.get(request).malformed) and (submissions.get(request).requestObject == RequestObjectUse_RequestUri)))) and ((error == RedirectError_UnsupportedResponseType) implies (submissions.get(request).responseType == "response_type_token"))) and ((error == RedirectError_InvalidScope) implies not(Set("scope_openid", "scope_openid_profile", "scope_openid_email", "scope_openid_contact").contains(submissions.get(request).scope)))) and ((submissions.get(request).malformed or (((((submissions.get(request).codeChallenge != Option_CodeChallenge_None) and (submissions.get(request).challengeMethod != "method_s256")) and (submissions.get(request).requestObject == RequestObjectUse_Absent)) and not(not(Set("scope_openid", "scope_openid_profile", "scope_openid_email", "scope_openid_contact").contains(submissions.get(request).scope)))) and (submissions.get(request).responseType == "response_type_code"))) implies (error == RedirectError_InvalidRequest)))
      }
  })
  
  // 制約 session/invariant/authorization-response: 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない
  //   出典: rfc6749/authorization-response/state RFC 6749 4.1.2 (REQUIRED)
  //   出典: rfc6749/error-response/error-code RFC 6749 4.1.2.1 (REQUIRED)
  //   出典: rfc6749/redirect-error/no-automatic-redirect RFC 6749 4.1.2.1 (MUST NOT)
  //   出典: rfc9207/iss/included RFC 9207 2 (MUST)
  //   出典: oauth-cimd/authorization-response/iss OAuth Client ID Metadata Document 7 (MUST)
  //   出典: rfc9700/redirect/no-307 RFC 9700 4.12 (MUST NOT)
  //   出典: rfc9700/redirect/use-303 RFC 9700 4.12 (SHOULD)
  //   出典: saniwa/response/iss 設計判断
  //   出典: saniwa/response/error-page 設計判断
  //   出典: saniwa/response/interaction-page 設計判断
  //   出典: saniwa/response/as-data 設計判断
  //   出典: saniwa/response/code-once 設計判断
  //   出典: saniwa/response/next-step 設計判断
  val authorizationResponseBound = requests.keys().forall(request => ((clock < requests.get(request).expiresAt) implies browserIds.forall(actor => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).forall(issuedCode => Set(Option_Refusal_None, Option_Refusal_Some(Refusal_WrongBrowser), Option_Refusal_Some(Refusal_NotPending), Option_Refusal_Some(Refusal_NotNextOperation), Option_Refusal_Some(Refusal_NotLoggedIn), Option_Refusal_Some(Refusal_UnknownAccount), Option_Refusal_Some(Refusal_AlreadyRegistered), Option_Refusal_Some(Refusal_AccountMismatch)).forall(refused => match authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: Option_RequestBindingId_Some(requests.get(request).binding), context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: refused }) {
    | AuthorizationResponse_Interact(page) => ((((page.status == 200) and (page.client == submissions.get(request).client)) and (page.refusal == refused)) and (match requests.get(request).state {
        | RequestState_Pending(waiting) => match page.screen {
            | Screen_Create => (nextOperation(requests.get(request), waiting, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) == Decision_NeedsOperation(Operation_Create))
            | Screen_SelectAccount(offered) => ((((nextOperation(requests.get(request), waiting, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) == Decision_NeedsOperation(Operation_SelectAccount)) and (offered.size() > 0)) and offered.forall(account => match selectAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                    | RequestState_Pending(_) => true
                    | RequestState_Issued(_) => true
                    | RequestState_Failed(_) => false
                  }
                | Result_Advance_Refusal_Err(_) => false
              })) and accountIds.forall(account => ((match selectAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                    | RequestState_Pending(_) => true
                    | RequestState_Issued(_) => true
                    | RequestState_Failed(_) => false
                  }
                | Result_Advance_Refusal_Err(_) => false
              }) implies offered.contains(account))))
            | Screen_Login(target) => ((nextOperation(requests.get(request), waiting, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) == Decision_NeedsOperation(Operation_Login)) and (match target {
                | LoginTarget_AnyAccount => accountIds.forall(account => (accounts.contains(account) implies (match loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                    | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                        | RequestState_Pending(_) => true
                        | RequestState_Issued(_) => true
                        | RequestState_Failed(_) => false
                      }
                    | Result_Advance_Refusal_Err(_) => false
                  })))
                | LoginTarget_Suggested(_) => accountIds.forall(account => (accounts.contains(account) implies (match loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                    | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                        | RequestState_Pending(_) => true
                        | RequestState_Issued(_) => true
                        | RequestState_Failed(_) => false
                      }
                    | Result_Advance_Refusal_Err(_) => false
                  })))
                | LoginTarget_Required(required) => ((accounts.contains(required) implies (match loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), required, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                    | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                        | RequestState_Pending(_) => true
                        | RequestState_Issued(_) => true
                        | RequestState_Failed(_) => false
                      }
                    | Result_Advance_Refusal_Err(_) => false
                  })) and accountIds.forall(account => ((account != required) implies not(match loginAccount(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                    | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                        | RequestState_Pending(_) => true
                        | RequestState_Issued(_) => true
                        | RequestState_Failed(_) => false
                      }
                    | Result_Advance_Refusal_Err(_) => false
                  }))))
              }))
            | Screen_Consent(asked) => (((nextOperation(requests.get(request), waiting, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) == Decision_NeedsOperation(Operation_Consent)) and (asked.scopes == requests.get(request).scopes)) and (match asked.account {
                | Option_AccountId_Some(shownAccount) => ((match giveConsent(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), shownAccount, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                    | Result_Advance_Refusal_Ok(advance) => match advance.request.state {
                        | RequestState_Pending(_) => true
                        | RequestState_Issued(_) => true
                        | RequestState_Failed(_) => false
                      }
                    | Result_Advance_Refusal_Err(_) => false
                  }) and accountIds.forall(account => ((account != shownAccount) implies (match giveConsent(requests.get(request), Option_RequestBindingId_Some(requests.get(request).binding), account, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
                    | Result_Advance_Refusal_Ok(_) => false
                    | Result_Advance_Refusal_Err(_) => true
                  }))))
                | Option_AccountId_None => false
              }))
          }
        | RequestState_Issued(_) => false
        | RequestState_Failed(_) => false
      }))
    | AuthorizationResponse_Complete(_) => match requests.get(request).state {
        | RequestState_Pending(waiting) => match nextOperation(requests.get(request), waiting, { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, clock) {
            | Decision_NeedsOperation(_) => false
            | Decision_Ready(_) => true
          }
        | RequestState_Issued(_) => false
        | RequestState_Failed(_) => false
      }
    | AuthorizationResponse_Redirect(redirect) => (((((redirect.destination == submissions.get(request).redirectUri) and (redirect.status == 303)) and (redirect.clientState == submissions.get(request).clientState)) and (redirect.issuer == issuer)) and (match redirect.result {
        | AuthorizationResult_CodeIssued(issued) => (issuances.exists(issuance => ((issuance.request == request) and (issuance.code == codeIdOf(issued)))) and (issuedCode == Option_AuthorizationCode_Some(issued)))
        | AuthorizationResult_ErrorReturned(returned) => ((((((((((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest))) and (returned == "error_invalid_request")) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_LoginRequired))) and (returned == "error_login_required"))) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_AccountSelectionRequired))) and (returned == "error_account_selection_required"))) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_ConsentRequired))) and (returned == "error_consent_required"))) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_AccessDenied))) and (returned == "error_access_denied"))) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_UnsupportedResponseType))) and (returned == "error_unsupported_response_type"))) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_InvalidScope))) and (returned == "error_invalid_scope"))) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_RequestNotSupported))) and (returned == "error_request_not_supported"))) or ((requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_RequestUriNotSupported))) and (returned == "error_request_uri_not_supported")))
      }))
    | AuthorizationResponse_ShowError(page) => ((page.status == 400) and (match requests.get(request).state {
        | RequestState_Pending(_) => false
        | RequestState_Issued(codeId) => ((page.reason == PageReason_AlreadyCompleted) and (match issuedCode {
            | Option_AuthorizationCode_Some(other) => (codeIdOf(other) != codeId)
            | Option_AuthorizationCode_None => true
          }))
        | RequestState_Failed(failure) => match failure {
            | Failure_Redirected(_) => false
            | Failure_NotRedirected(reason) => (((page.reason == PageReason_UnknownClient) == (reason == NoRedirectReason_UnknownClient)) and (page.reason != PageReason_AlreadyCompleted))
          }
      }))
  })))))
  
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
  
  // 制約 session/invariant/metadata-consistent: メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある
  //   出典: oidc-discovery/metadata/issuer-identical OpenID Connect Discovery 1.0 3 (MUST)
  //   出典: oidc-discovery/metadata/scope-openid OpenID Connect Discovery 1.0 3 (MUST)
  //   出典: oidc-discovery/metadata/rs256 OpenID Connect Discovery 1.0 3 (MUST)
  //   出典: rfc9207/metadata/issuer-identical RFC 9207 2.3 (MUST)
  //   出典: rfc9207/metadata/iss-supported RFC 9207 2.3 (MUST)
  //   出典: rfc9700/pkce/detect-support RFC 9700 2.1.1 (MUST)
  //   出典: rfc8414/metadata/code-challenge-methods RFC 8414 2 (OPTIONAL)
  //   出典: saniwa/discovery/by-rule 設計判断
  val metadataConsistent = (grants.forall(grant => (tokens.get(grant.token).idToken.issuer == providerMetadata.issuer)) and requests.keys().forall(request => browserIds.forall(actor => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).forall(issuedCode => match authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: Option_RequestBindingId_Some(requests.get(request).binding), context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: Option_Refusal_None }) {
    | AuthorizationResponse_Interact(_) => (((providerMetadata.responseTypesSupported.contains(submissions.get(request).responseType) and ((submissions.get(request).codeChallenge == Option_CodeChallenge_None) or providerMetadata.codeChallengeMethodsSupported.contains(submissions.get(request).challengeMethod))) and providerMetadata.scopesSupported.contains("scope_token_openid")) and providerMetadata.idTokenSigningAlgValuesSupported.contains("metadata_rs256"))
    | AuthorizationResponse_Complete(_) => (((providerMetadata.responseTypesSupported.contains(submissions.get(request).responseType) and ((submissions.get(request).codeChallenge == Option_CodeChallenge_None) or providerMetadata.codeChallengeMethodsSupported.contains(submissions.get(request).challengeMethod))) and providerMetadata.scopesSupported.contains("scope_token_openid")) and providerMetadata.idTokenSigningAlgValuesSupported.contains("metadata_rs256"))
    | AuthorizationResponse_Redirect(redirect) => (((redirect.issuer == providerMetadata.issuer) and providerMetadata.authorizationResponseIssParameterSupported) and (match redirect.result {
        | AuthorizationResult_CodeIssued(_) => (((providerMetadata.responseTypesSupported.contains(submissions.get(request).responseType) and ((submissions.get(request).codeChallenge == Option_CodeChallenge_None) or providerMetadata.codeChallengeMethodsSupported.contains(submissions.get(request).challengeMethod))) and providerMetadata.scopesSupported.contains("scope_token_openid")) and providerMetadata.idTokenSigningAlgValuesSupported.contains("metadata_rs256"))
        | AuthorizationResult_ErrorReturned(_) => true
      }))
    | AuthorizationResponse_ShowError(_) => true
  }))))
  
  // 制約 session/invariant/scopes-within-registration: 認可リクエスト、認可コード、アクセストークンの scope は、クライアントの登録内容に含まれる
  //   出典: rfc6749/scope/may-ignore RFC 6749 3.3 (MAY)
  //   出典: rfc6749/scope/client-identity RFC 6749 10.3 (SHOULD)
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: saniwa/scope/limited-by-registration 設計判断
  val scopesWithinRegistration = ((requests.keys().forall(request => requests.get(request).scopes.forall(scope => (registeredClients.keys().contains(requests.get(request).client) and registeredClients.get(requests.get(request).client).scopes.contains(scope)))) and codes.keys().forall(code => codes.get(code).scopes.forall(scope => (registeredClients.keys().contains(codes.get(code).client) and registeredClients.get(codes.get(code).client).scopes.contains(scope))))) and tokens.keys().forall(token => tokens.get(token).scopes.forall(scope => (registeredClients.keys().contains(tokens.get(token).client) and registeredClients.get(tokens.get(token).client).scopes.contains(scope)))))
  
  // 制約 session/invariant/disclosure-limited: UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない
  //   出典: rfc6750/token/lifetime-limited RFC 6750 5.2 (MUST)
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  //   出典: rfc9700/attacker/access-token RFC 9700 3 (語なし)
  //   出典: rfc9700/access-token/minimum-privilege RFC 9700 2.3 (SHOULD)
  //   出典: oidc-core/userinfo/sub OpenID Connect Core 1.0 5.3.2 (MUST)
  //   出典: oidc-core/scope/profile OpenID Connect Core 1.0 5.4 (OPTIONAL)
  //   出典: oidc-core/scope/email OpenID Connect Core 1.0 5.4 (OPTIONAL)
  //   出典: oidc-core/scope/address OpenID Connect Core 1.0 5.4 (OPTIONAL)
  //   出典: oidc-core/scope/phone OpenID Connect Core 1.0 5.4 (OPTIONAL)
  //   出典: saniwa/access-token/lifetime 設計判断
  //   出典: saniwa/consent/required-without-record 設計判断
  //   出典: saniwa/attacker/model 設計判断
  val disclosureLimited = tokenValues.forall(accessToken => match userInfo(if (tokens.keys().contains(tokenIdOf(accessToken))) Option_Token_Some(tokens.get(tokenIdOf(accessToken))) else Option_Token_None, clock, if (tokens.keys().contains(tokenIdOf(accessToken))) Option_AccountClaims_Some({ account: tokens.get(tokenIdOf(accessToken)).account, name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) }) else Option_AccountClaims_None) {
    | Result_UserInfo_UserInfoError_Ok(info) => (((((tokens.keys().contains(tokenIdOf(accessToken)) and (tokens.get(tokenIdOf(accessToken)).state == TokenState_Active)) and (clock < tokens.get(tokenIdOf(accessToken)).expiresAt)) and (info.status == 200)) and (info.cacheControl == "header_no_store")) and grants.exists(grant => (((grant.token == tokenIdOf(accessToken)) and (clock < (grant.at + accessTokenLifetime))) and issuances.exists(issuance => (((issuance.code == grant.code) and (info.subject == issuance.account)) and ((((info.claims.keys().exists(claim => profileClaims.contains(claim)) implies (requestedScopes(submissions.get(issuance.request).scope).contains(Scope_Profile) and consents.contains({ account: issuance.account, client: submissions.get(issuance.request).client, source: if (registeredClients.keys().contains(submissions.get(issuance.request).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: Scope_Profile }))) and (info.claims.keys().exists(claim => emailClaims.contains(claim)) implies (requestedScopes(submissions.get(issuance.request).scope).contains(Scope_Email) and consents.contains({ account: issuance.account, client: submissions.get(issuance.request).client, source: if (registeredClients.keys().contains(submissions.get(issuance.request).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: Scope_Email })))) and (info.claims.keys().exists(claim => addressClaims.contains(claim)) implies (requestedScopes(submissions.get(issuance.request).scope).contains(Scope_Address) and consents.contains({ account: issuance.account, client: submissions.get(issuance.request).client, source: if (registeredClients.keys().contains(submissions.get(issuance.request).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: Scope_Address })))) and (info.claims.keys().exists(claim => phoneClaims.contains(claim)) implies (requestedScopes(submissions.get(issuance.request).scope).contains(Scope_Phone) and consents.contains({ account: issuance.account, client: submissions.get(issuance.request).client, source: if (registeredClients.keys().contains(submissions.get(issuance.request).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: Scope_Phone })))))))))
    | Result_UserInfo_UserInfoError_Err(failure) => (not(((tokens.keys().contains(tokenIdOf(accessToken)) and (tokens.get(tokenIdOf(accessToken)).state == TokenState_Active)) and (clock < tokens.get(tokenIdOf(accessToken)).expiresAt))) and (failure == UserInfoError_Rejected(BearerError_InvalidToken)))
  })
  
  // 制約 session/invariant/user-info-claims-published: UserInfo で返すクレームと sub の名前は、メタデータの claims_supported に含まれる。値の無い属性からは、sub のほかにクレームを返さない
  //   出典: oidc-discovery/metadata/claims-supported OpenID Connect Discovery 1.0 3 (RECOMMENDED)
  //   出典: oidc-core/userinfo/omit-missing OpenID Connect Core 1.0 5.3.2 (SHOULD)
  //   出典: saniwa/userinfo/claims-supported-matches-response 設計判断
  val userInfoClaimsPublished = tokenValues.forall(accessToken => ((match userInfo(if (tokens.keys().contains(tokenIdOf(accessToken))) Option_Token_Some(tokens.get(tokenIdOf(accessToken))) else Option_Token_None, clock, if (tokens.keys().contains(tokenIdOf(accessToken))) Option_AccountClaims_Some({ account: tokens.get(tokenIdOf(accessToken)).account, name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) }) else Option_AccountClaims_None) {
    | Result_UserInfo_UserInfoError_Ok(info) => (providerMetadata.claimsSupported.contains("claim_sub") and info.claims.keys().forall(claim => providerMetadata.claimsSupported.contains(claim)))
    | Result_UserInfo_UserInfoError_Err(_) => true
  }) and (match userInfo(if (tokens.keys().contains(tokenIdOf(accessToken))) Option_Token_Some(tokens.get(tokenIdOf(accessToken))) else Option_Token_None, clock, if (tokens.keys().contains(tokenIdOf(accessToken))) Option_AccountClaims_Some({ account: tokens.get(tokenIdOf(accessToken)).account, name: Option_DisplayText_None, givenName: Option_DisplayText_None, familyName: Option_DisplayText_None, middleName: Option_DisplayText_None, nickname: Option_DisplayText_None, preferredUsername: Option_DisplayText_None, profile: Option_WebUri_None, picture: Option_WebUri_None, website: Option_WebUri_None, gender: Option_DisplayText_None, birthdate: Option_Birthdate_None, zoneinfo: Option_TimeZoneName_None, locale: Option_LanguageTag_None, updatedAt: Option_Int_None, email: Option_AccountEmail_None, phone: Option_AccountPhone_None, address: Option_PostalAddress_None }) else Option_AccountClaims_None) {
    | Result_UserInfo_UserInfoError_Ok(info) => (info.claims.keys().size() == 0)
    | Result_UserInfo_UserInfoError_Err(_) => true
  })))
  
  // 制約 session/invariant/foreign-attributes-withheld: アクセストークンの利用者と異なる利用者の属性を渡されると、UserInfo は何も返さない。使えるトークンでは、invalid_token と区別できる失敗にする
  //   出典: saniwa/userinfo/account-mismatch 設計判断
  val foreignAttributesWithheld = tokenValues.forall(accessToken => match userInfo(if (tokens.keys().contains(tokenIdOf(accessToken))) Option_Token_Some(tokens.get(tokenIdOf(accessToken))) else Option_Token_None, clock, if (tokens.keys().contains(tokenIdOf(accessToken))) Option_AccountClaims_Some({ account: if ((tokens.get(tokenIdOf(accessToken)).account == "a1")) "a2" else "a1", name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) }) else Option_AccountClaims_None) {
    | Result_UserInfo_UserInfoError_Ok(_) => false
    | Result_UserInfo_UserInfoError_Err(failure) => match failure {
        | UserInfoError_Rejected(reason) => (not(((tokens.keys().contains(tokenIdOf(accessToken)) and (tokens.get(tokenIdOf(accessToken)).state == TokenState_Active)) and (clock < tokens.get(tokenIdOf(accessToken)).expiresAt))) and (reason == BearerError_InvalidToken))
        | UserInfoError_AccountMismatch => ((tokens.keys().contains(tokenIdOf(accessToken)) and (tokens.get(tokenIdOf(accessToken)).state == TokenState_Active)) and (clock < tokens.get(tokenIdOf(accessToken)).expiresAt))
      }
  })
  
  // 制約 session/invariant/bearer-request-checked: UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す
  //   出典: oidc-core/userinfo/error OpenID Connect Core 1.0 5.3.3 (語なし)
  //   出典: rfc6750/challenge/include RFC 6750 3 (MUST)
  //   出典: rfc6750/challenge/scheme RFC 6750 3 (MUST)
  //   出典: rfc6750/challenge/error RFC 6750 3 (SHOULD)
  //   出典: rfc6750/error/invalid-request RFC 6750 3.1 (SHOULD)
  //   出典: rfc6750/error/invalid-token RFC 6750 3.1 (SHOULD)
  //   出典: rfc6750/error/no-information RFC 6750 3.1 (SHOULD NOT)
  //   出典: saniwa/userinfo/no-query-token 設計判断
  val bearerRequestChecked = Set(false, true).forall(malformed => if (malformed) (((match checkBearerRequest({ malformed: malformed, token: PresentedToken_NoToken }) {
    | Result_TokenId_BearerError_Ok(_) => false
    | Result_TokenId_BearerError_Err(failure) => (((bearerErrorResponse(failure).status == 400) and (bearerErrorResponse(failure).challenge == "header_bearer_invalid_request")) and (bearerErrorResponse(failure).cacheControl == "header_no_store"))
  }) and (match checkBearerRequest({ malformed: malformed, token: PresentedToken_UnreadableToken }) {
    | Result_TokenId_BearerError_Ok(_) => false
    | Result_TokenId_BearerError_Err(failure) => (((bearerErrorResponse(failure).status == 400) and (bearerErrorResponse(failure).challenge == "header_bearer_invalid_request")) and (bearerErrorResponse(failure).cacheControl == "header_no_store"))
  })) and tokenValues.filter(issuedToken => tokens.keys().contains(tokenIdOf(issuedToken))).forall(accessToken => match checkBearerRequest({ malformed: malformed, token: PresentedToken_ReadableToken(accessToken) }) {
    | Result_TokenId_BearerError_Ok(_) => false
    | Result_TokenId_BearerError_Err(failure) => (((bearerErrorResponse(failure).status == 400) and (bearerErrorResponse(failure).challenge == "header_bearer_invalid_request")) and (bearerErrorResponse(failure).cacheControl == "header_no_store"))
  })) else (((match checkBearerRequest({ malformed: malformed, token: PresentedToken_NoToken }) {
    | Result_TokenId_BearerError_Ok(_) => false
    | Result_TokenId_BearerError_Err(failure) => (((bearerErrorResponse(failure).status == 401) and (bearerErrorResponse(failure).challenge == "header_bearer_realm")) and (bearerErrorResponse(failure).cacheControl == "header_no_store"))
  }) and (match checkBearerRequest({ malformed: malformed, token: PresentedToken_UnreadableToken }) {
    | Result_TokenId_BearerError_Ok(_) => false
    | Result_TokenId_BearerError_Err(failure) => (((bearerErrorResponse(failure).status == 401) and (bearerErrorResponse(failure).challenge == "header_bearer_invalid_token")) and (bearerErrorResponse(failure).cacheControl == "header_no_store"))
  })) and tokenValues.filter(issuedToken => tokens.keys().contains(tokenIdOf(issuedToken))).forall(accessToken => match checkBearerRequest({ malformed: malformed, token: PresentedToken_ReadableToken(accessToken) }) {
    | Result_TokenId_BearerError_Ok(tokenId) => (tokenId == tokenIdOf(accessToken))
    | Result_TokenId_BearerError_Err(_) => false
  })))
  
  // 制約 session/invariant/stolen-code-useless: 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う
  //   出典: rfc9700/attacker/web RFC 9700 3 (語なし)
  //   出典: rfc9700/attacker/authorization-response RFC 9700 3 (語なし)
  //   出典: rfc9700/code-injection/stolen-code RFC 9700 4.5.3.1 (語なし)
  //   出典: rfc9700/pkce/enforce-verifier RFC 9700 2.1.1 (MUST)
  //   出典: rfc6749/code/bound-to-client-and-redirect RFC 6749 4.1.2 (語なし)
  //   出典: rfc9700/attacker/all-types RFC 9700 3 (MUST)
  //   出典: saniwa/attacker/model 設計判断
  //   出典: saniwa/attacker/lured-public-client 設計判断
  val stolenCodeUseless = attackerGrants.forall(stolen => issuances.exists(issuance => ((((issuance.code == tokens.get(stolen).code) and attackerVerifiers.exists(own => ((match own {
    | Option_CodeVerifier_Some(value) => Option_CodeChallenge_Some(s256Challenge(value))
    | Option_CodeVerifier_None => Option_CodeChallenge_None
  }) == submissions.get(issuance.request).codeChallenge))) and (submissions.get(issuance.request).client == tokens.get(stolen).client)) and (((tokens.get(stolen).client == "c2") or (((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(tokens.get(stolen).client))) and Set("client_document", "attacker_document").contains(tokens.get(stolen).client))) or (registeredClients.keys().contains(tokens.get(stolen).client) and (registeredClients.get(tokens.get(stolen).client).authentication == ClientAuthentication_NoAuthentication))))))
  
  // 制約 session/invariant/injection-prevented: クライアントが、ほかのブラウザに発行されたコードで利用者をログインさせるのは、2つのブラウザの認可リクエストの code_challenge が同じか、どちらにも無いときだけである。リクエストごとに code_verifier を作るクライアントには、コードを注入できない
  //   出典: rfc9700/code-injection/verifier-mismatch RFC 9700 4.5.3.1 (語なし)
  //   出典: rfc9700/code-injection/limitation RFC 9700 4.5.4 (語なし)
  //   出典: rfc9700/pkce/support RFC 9700 2.1.1 (MUST)
  //   出典: saniwa/attacker/model 設計判断
  //   出典: saniwa/settings/pkce-all-clients 設計判断
  val injectionPrevented = clientLogins.forall(login => issuances.exists(issuance => ((((issuance.code == login.code) and (login.account == issuance.account)) and (submissions.get(login.session).client == submissions.get(issuance.request).client)) and ((submissions.get(login.session).browser == issuance.browser) or (submissions.get(login.session).codeChallenge == submissions.get(issuance.request).codeChallenge)))))
  
  // 制約 session/invariant/document-client-admitted: 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない
  //   出典: oauth-cimd/url/simple-comparison OAuth Client ID Metadata Document 3 (MUST)
  //   出典: oauth-cimd/document/client-id OAuth Client ID Metadata Document 4 (MUST)
  //   出典: oauth-cimd/document/status-ok OAuth Client ID Metadata Document 4 (MUST)
  //   出典: oauth-cimd/discovery/other-status OAuth Client ID Metadata Document 6 (MUST)
  //   出典: oauth-cimd/restrictions/no-client-secret OAuth Client ID Metadata Document 4.1 (MUST NOT)
  //   出典: oauth-cimd/restrictions/shared-secret-methods OAuth Client ID Metadata Document 4.1 (語なし)
  //   出典: oauth-cimd/restrictions/no-private-key OAuth Client ID Metadata Document 4.1 (MUST NOT)
  //   出典: oauth-cimd/restrictions/one-key-source OAuth Client ID Metadata Document 4.1 (MUST NOT)
  //   出典: oauth-cimd/redirect/registration-required OAuth Client ID Metadata Document 4.2 (MUST)
  //   出典: oauth-cimd/redirect/exact-match OAuth Client ID Metadata Document 4.2 (MUST)
  //   出典: oauth-cimd/redirect/loopback-exception OAuth Client ID Metadata Document 4.2 (語なし)
  //   出典: oauth-cimd/client-auth/none-assumed OAuth Client ID Metadata Document 5 (MUST)
  //   出典: oauth-cimd/client-auth/no-registration-default OAuth Client ID Metadata Document 5 (MUST NOT)
  //   出典: oauth-cimd/client-auth/recognize-list OAuth Client ID Metadata Document 5 (MUST)
  //   出典: oauth-cimd/client-auth/method-listed OAuth Client ID Metadata Document 5 (MUST)
  //   出典: oauth-cimd/client-auth/abort-unsupported OAuth Client ID Metadata Document 5 (MUST)
  //   出典: oauth-cimd/discovery/intersection OAuth Client ID Metadata Document 6 (MUST)
  //   出典: oauth-cimd/discovery/empty-intersection OAuth Client ID Metadata Document 6 (MUST)
  //   出典: oauth-cimd/discovery-error/abort OAuth Client ID Metadata Document 6.1 (SHOULD)
  //   出典: oauth-cimd/discovery-error/no-redirect OAuth Client ID Metadata Document 6.1 (MUST NOT)
  //   出典: saniwa/client-document/public-client-only 設計判断
  //   出典: saniwa/client-document/application-type-inferred 設計判断
  //   出典: saniwa/model/document-publishers 設計判断
  //   出典: saniwa/client-document/redirect-address-notation 設計判断
  val documentClientAdmitted = requests.keys().forall(request => ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) implies (((match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => true
  }) or ((match submissions.get(request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => (((((((published.clientId == Option_ClientId_Some(submissions.get(request).client)) and not((((published.credentials.contains(DocumentCredential_ClientSecret) or published.credentials.contains(DocumentCredential_ClientSecretExpiresAt)) or published.credentials.contains(DocumentCredential_PrivateKey)) or (published.credentials.contains(DocumentCredential_Jwks) and published.credentials.contains(DocumentCredential_JwksUri))))) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => (listed.contains("none") and (match published.authMethod {
                | Option_DocumentAuthMethod_Some(chosen) => listed.contains(chosen)
                | Option_DocumentAuthMethod_None => true
              }))
            | Option_Set_DocumentAuthMethod_None => ((published.authMethod == Option_DocumentAuthMethod_None) or (published.authMethod == Option_DocumentAuthMethod_Some("none")))
          })) and ((((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_basic")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_basic"))
            | Option_Set_DocumentAuthMethod_None => true
          })) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_post")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_post"))
            | Option_Set_DocumentAuthMethod_None => true
          }))) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_jwt")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_jwt"))
            | Option_Set_DocumentAuthMethod_None => true
          })))) and ((match published.grantTypes {
            | Option_Set_DocumentGrantType_Some(grantTypes) => grantTypes.contains("authorization_code")
            | Option_Set_DocumentGrantType_None => true
          }) and (match published.responseTypes {
            | Option_Set_DocumentResponseType_Some(responseTypes) => responseTypes.contains("code")
            | Option_Set_DocumentResponseType_None => true
          }))) and ((published.redirectUris.size() > 0) and published.redirectUris.forall(listedUri => match parseRedirectUri(listedUri) {
            | Result_UriParts_UriError_Ok(listedParts) => ((listedParts.scheme == "scheme_https") or (((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                | Result_UriParts_UriError_Err(_) => false
              }))) and (((listedParts.scheme == "scheme_http") and loopbackHosts.contains(listedParts.host)) or (listedParts.scheme == "scheme_custom"))))
            | Result_UriParts_UriError_Err(_) => false
          }))) and published.redirectUris.forall(addressedUri => match parseRedirectUri(addressedUri) {
            | Result_UriParts_UriError_Ok(addressedParts) => not((((addressedParts.scheme == "scheme_https") and isAddressHost(addressedParts.host)) and not(loopbackHosts.contains(addressedParts.host))))
            | Result_UriParts_UriError_Err(_) => true
          }))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  }) and (match submissions.get(request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => published.redirectUris.exists(candidate => ((candidate == submissions.get(request).redirectUri) or (match parseRedirectUri(candidate) {
            | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(submissions.get(request).redirectUri) {
                | Result_UriParts_UriError_Ok(requestedParts) => (((((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                    | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                    | Result_UriParts_UriError_Err(_) => false
                  }))) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))) and (((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)))
                | Result_UriParts_UriError_Err(_) => false
              }
            | Result_UriParts_UriError_Err(_) => false
          })))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  }))) and (not(match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => true
  }) or not((((match submissions.get(request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => (((((((published.clientId == Option_ClientId_Some(submissions.get(request).client)) and not((((published.credentials.contains(DocumentCredential_ClientSecret) or published.credentials.contains(DocumentCredential_ClientSecretExpiresAt)) or published.credentials.contains(DocumentCredential_PrivateKey)) or (published.credentials.contains(DocumentCredential_Jwks) and published.credentials.contains(DocumentCredential_JwksUri))))) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => (listed.contains("none") and (match published.authMethod {
                | Option_DocumentAuthMethod_Some(chosen) => listed.contains(chosen)
                | Option_DocumentAuthMethod_None => true
              }))
            | Option_Set_DocumentAuthMethod_None => ((published.authMethod == Option_DocumentAuthMethod_None) or (published.authMethod == Option_DocumentAuthMethod_Some("none")))
          })) and ((((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_basic")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_basic"))
            | Option_Set_DocumentAuthMethod_None => true
          })) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_post")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_post"))
            | Option_Set_DocumentAuthMethod_None => true
          }))) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_jwt")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_jwt"))
            | Option_Set_DocumentAuthMethod_None => true
          })))) and ((match published.grantTypes {
            | Option_Set_DocumentGrantType_Some(grantTypes) => grantTypes.contains("authorization_code")
            | Option_Set_DocumentGrantType_None => true
          }) and (match published.responseTypes {
            | Option_Set_DocumentResponseType_Some(responseTypes) => responseTypes.contains("code")
            | Option_Set_DocumentResponseType_None => true
          }))) and ((published.redirectUris.size() > 0) and published.redirectUris.forall(listedUri => match parseRedirectUri(listedUri) {
            | Result_UriParts_UriError_Ok(listedParts) => ((listedParts.scheme == "scheme_https") or (((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                | Result_UriParts_UriError_Err(_) => false
              }))) and (((listedParts.scheme == "scheme_http") and loopbackHosts.contains(listedParts.host)) or (listedParts.scheme == "scheme_custom"))))
            | Result_UriParts_UriError_Err(_) => false
          }))) and published.redirectUris.forall(addressedUri => match parseRedirectUri(addressedUri) {
            | Result_UriParts_UriError_Ok(addressedParts) => not((((addressedParts.scheme == "scheme_https") and isAddressHost(addressedParts.host)) and not(loopbackHosts.contains(addressedParts.host))))
            | Result_UriParts_UriError_Err(_) => true
          }))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  }) and (match submissions.get(request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => published.redirectUris.exists(candidate => ((candidate == submissions.get(request).redirectUri) or (match parseRedirectUri(candidate) {
            | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(submissions.get(request).redirectUri) {
                | Result_UriParts_UriError_Ok(requestedParts) => (((((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                    | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                    | Result_UriParts_UriError_Err(_) => false
                  }))) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))) and (((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)))
                | Result_UriParts_UriError_Err(_) => false
              }
            | Result_UriParts_UriError_Err(_) => false
          })))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  })) and ((((((not(submissions.get(request).malformed) and (submissions.get(request).requestObject == RequestObjectUse_Absent)) and (submissions.get(request).responseType == "response_type_code")) and (submissions.get(request).scope == "scope_openid")) and (submissions.get(request).codeChallenge != Option_CodeChallenge_None)) and (submissions.get(request).challengeMethod == "method_s256")) and ((((submissions.get(request).prompt == "prompt_empty") or (submissions.get(request).prompt == "prompt_create")) or (submissions.get(request).prompt == "prompt_select_account")) or ((submissions.get(request).prompt == "prompt_none") and (if (sessions.keys().contains(submissions.get(request).browser)) sessions.get(submissions.get(request).browser) else Map()).keys().exists(account => consents.contains({ account: account, client: submissions.get(request).client, source: if (registeredClients.keys().contains(submissions.get(request).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: Scope_Openid })))))))))))
  
  // 制約 session/invariant/untrusted-failure-not-redirected: 文書で登録するクライアントのリクエストが、利用者の操作なしに失敗したとき、応答はリダイレクトしない
  //   出典: rfc9700/open-redirector/precautions RFC 9700 4.11.2 (MUST)
  //   出典: rfc9700/open-redirector/authenticate-first RFC 9700 4.11.2 (MUST)
  //   出典: rfc9700/open-redirector/trusted-only RFC 9700 4.11.2 (SHOULD)
  //   出典: saniwa/client-document/untrusted-destination 設計判断
  val untrustedFailureNotRedirected = requests.keys().forall(request => ((((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => true
  })) and not((cancellations.exists(cancellation => (cancellation.request == request)) or failedOperations.exists(failedOperation => (failedOperation.request == request))))) implies browserIds.forall(actor => match authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: Option_RequestBindingId_Some(requests.get(request).binding), context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
    | AuthorizationResponse_Interact(_) => false
    | AuthorizationResponse_Complete(_) => false
    | AuthorizationResponse_Redirect(_) => false
    | AuthorizationResponse_ShowError(_) => true
  })))
  
  // 制約 session/invariant/registered-destination-kept: 登録済みのクライアントのリクエストは、渡された文書の内容によらず、redirect_uri が登録内容と一致しないときだけ、リダイレクトを伴わない失敗になる
  //   出典: saniwa/client-document/registered-first 設計判断
  val registeredDestinationKept = requests.keys().forall(request => (registeredClients.keys().contains(submissions.get(request).client) implies ((match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(_) => false
        | Failure_NotRedirected(_) => true
      }
  }) == not((registeredClients.keys().contains(submissions.get(request).client) and registeredClients.get(submissions.get(request).client).redirectUris.exists(registered => match parseRedirectUri(registered) {
    | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(submissions.get(request).redirectUri) {
        | Result_UriParts_UriError_Ok(requestedParts) => ((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and ((registeredParts.port == requestedParts.port) or (((registeredClients.keys().contains(submissions.get(request).client) and (effectiveApplicationType(registeredClients.get(submissions.get(request).client).applicationType) == ApplicationType_Native)) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host)))))
        | Result_UriParts_UriError_Err(_) => false
      }
    | Result_UriParts_UriError_Err(_) => false
  }))))))
  
  // 制約 session/invariant/document-failure-screen: リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無いか取得が一時的に失敗した場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、信頼しない宛先への失敗をリダイレクトで返さない場合、どちらの方法でも登録できない client_id の場合で異なる
  //   出典: oauth-cimd/discovery-error/no-redirect OAuth Client ID Metadata Document 6.1 (MUST NOT)
  //   出典: rfc9700/open-redirector/inform-user RFC 9700 4.11.2 (MAY)
  //   出典: saniwa/client-document/screens 設計判断
  //   出典: saniwa/client-document/untrusted-destination 設計判断
  //   出典: saniwa/response/error-page 設計判断
  val documentFailureScreen = requests.keys().forall(request => ((match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(_) => false
        | Failure_NotRedirected(_) => true
      }
  }) implies browserIds.forall(actor => match authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: Option_RequestBindingId_Some(requests.get(request).binding), context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
    | AuthorizationResponse_Interact(_) => false
    | AuthorizationResponse_Complete(_) => false
    | AuthorizationResponse_Redirect(_) => false
    | AuthorizationResponse_ShowError(page) => ((page.status == 400) and ((((((page.reason == PageReason_UnknownClient) == not((registeredClients.keys().contains(submissions.get(request).client) or (((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client))))) and ((page.reason == PageReason_ClientDocumentUnavailable) == ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) and ((match submissions.get(request).document {
        | Option_DocumentResponse_Some(_) => false
        | Option_DocumentResponse_None => true
      }) or (match submissions.get(request).document {
        | Option_DocumentResponse_Some(received) => (((received.status == 408) or (received.status == 429)) or ((received.status >= 500) and (received.status <= 599)))
        | Option_DocumentResponse_None => false
      }))))) and ((page.reason == PageReason_ClientDocumentRejected) == ((((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) and not(match submissions.get(request).document {
        | Option_DocumentResponse_Some(_) => false
        | Option_DocumentResponse_None => true
      })) and not(match submissions.get(request).document {
        | Option_DocumentResponse_Some(received) => (((received.status == 408) or (received.status == 429)) or ((received.status >= 500) and (received.status <= 599)))
        | Option_DocumentResponse_None => false
      })) and not(match submissions.get(request).document {
        | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
            | Option_ClientDocument_Some(published) => (((((((published.clientId == Option_ClientId_Some(submissions.get(request).client)) and not((((published.credentials.contains(DocumentCredential_ClientSecret) or published.credentials.contains(DocumentCredential_ClientSecretExpiresAt)) or published.credentials.contains(DocumentCredential_PrivateKey)) or (published.credentials.contains(DocumentCredential_Jwks) and published.credentials.contains(DocumentCredential_JwksUri))))) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => (listed.contains("none") and (match published.authMethod {
                    | Option_DocumentAuthMethod_Some(chosen) => listed.contains(chosen)
                    | Option_DocumentAuthMethod_None => true
                  }))
                | Option_Set_DocumentAuthMethod_None => ((published.authMethod == Option_DocumentAuthMethod_None) or (published.authMethod == Option_DocumentAuthMethod_Some("none")))
              })) and ((((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_basic")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_basic"))
                | Option_Set_DocumentAuthMethod_None => true
              })) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_post")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_post"))
                | Option_Set_DocumentAuthMethod_None => true
              }))) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_jwt")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_jwt"))
                | Option_Set_DocumentAuthMethod_None => true
              })))) and ((match published.grantTypes {
                | Option_Set_DocumentGrantType_Some(grantTypes) => grantTypes.contains("authorization_code")
                | Option_Set_DocumentGrantType_None => true
              }) and (match published.responseTypes {
                | Option_Set_DocumentResponseType_Some(responseTypes) => responseTypes.contains("code")
                | Option_Set_DocumentResponseType_None => true
              }))) and ((published.redirectUris.size() > 0) and published.redirectUris.forall(listedUri => match parseRedirectUri(listedUri) {
                | Result_UriParts_UriError_Ok(listedParts) => ((listedParts.scheme == "scheme_https") or (((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                    | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                    | Result_UriParts_UriError_Err(_) => false
                  }))) and (((listedParts.scheme == "scheme_http") and loopbackHosts.contains(listedParts.host)) or (listedParts.scheme == "scheme_custom"))))
                | Result_UriParts_UriError_Err(_) => false
              }))) and published.redirectUris.forall(addressedUri => match parseRedirectUri(addressedUri) {
                | Result_UriParts_UriError_Ok(addressedParts) => not((((addressedParts.scheme == "scheme_https") and isAddressHost(addressedParts.host)) and not(loopbackHosts.contains(addressedParts.host))))
                | Result_UriParts_UriError_Err(_) => true
              }))
            | Option_ClientDocument_None => false
          }))
        | Option_DocumentResponse_None => false
      })))) and ((page.reason == PageReason_UntrustedDestination) == ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) and ((match submissions.get(request).document {
        | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
            | Option_ClientDocument_Some(published) => (((((((published.clientId == Option_ClientId_Some(submissions.get(request).client)) and not((((published.credentials.contains(DocumentCredential_ClientSecret) or published.credentials.contains(DocumentCredential_ClientSecretExpiresAt)) or published.credentials.contains(DocumentCredential_PrivateKey)) or (published.credentials.contains(DocumentCredential_Jwks) and published.credentials.contains(DocumentCredential_JwksUri))))) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => (listed.contains("none") and (match published.authMethod {
                    | Option_DocumentAuthMethod_Some(chosen) => listed.contains(chosen)
                    | Option_DocumentAuthMethod_None => true
                  }))
                | Option_Set_DocumentAuthMethod_None => ((published.authMethod == Option_DocumentAuthMethod_None) or (published.authMethod == Option_DocumentAuthMethod_Some("none")))
              })) and ((((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_basic")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_basic"))
                | Option_Set_DocumentAuthMethod_None => true
              })) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_post")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_post"))
                | Option_Set_DocumentAuthMethod_None => true
              }))) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_jwt")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_jwt"))
                | Option_Set_DocumentAuthMethod_None => true
              })))) and ((match published.grantTypes {
                | Option_Set_DocumentGrantType_Some(grantTypes) => grantTypes.contains("authorization_code")
                | Option_Set_DocumentGrantType_None => true
              }) and (match published.responseTypes {
                | Option_Set_DocumentResponseType_Some(responseTypes) => responseTypes.contains("code")
                | Option_Set_DocumentResponseType_None => true
              }))) and ((published.redirectUris.size() > 0) and published.redirectUris.forall(listedUri => match parseRedirectUri(listedUri) {
                | Result_UriParts_UriError_Ok(listedParts) => ((listedParts.scheme == "scheme_https") or (((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                    | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                    | Result_UriParts_UriError_Err(_) => false
                  }))) and (((listedParts.scheme == "scheme_http") and loopbackHosts.contains(listedParts.host)) or (listedParts.scheme == "scheme_custom"))))
                | Result_UriParts_UriError_Err(_) => false
              }))) and published.redirectUris.forall(addressedUri => match parseRedirectUri(addressedUri) {
                | Result_UriParts_UriError_Ok(addressedParts) => not((((addressedParts.scheme == "scheme_https") and isAddressHost(addressedParts.host)) and not(loopbackHosts.contains(addressedParts.host))))
                | Result_UriParts_UriError_Err(_) => true
              }))
            | Option_ClientDocument_None => false
          }))
        | Option_DocumentResponse_None => false
      }) and (match submissions.get(request).document {
        | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
            | Option_ClientDocument_Some(published) => published.redirectUris.exists(candidate => ((candidate == submissions.get(request).redirectUri) or (match parseRedirectUri(candidate) {
                | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(submissions.get(request).redirectUri) {
                    | Result_UriParts_UriError_Ok(requestedParts) => (((((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                        | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                        | Result_UriParts_UriError_Err(_) => false
                      }))) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))) and (((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)))
                    | Result_UriParts_UriError_Err(_) => false
                  }
                | Result_UriParts_UriError_Err(_) => false
              })))
            | Option_ClientDocument_None => false
          }))
        | Option_DocumentResponse_None => false
      }))))) and ((page.reason == PageReason_MismatchedRedirectUri) == (registeredClients.keys().contains(submissions.get(request).client) or (((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) and (match submissions.get(request).document {
        | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
            | Option_ClientDocument_Some(published) => (((((((published.clientId == Option_ClientId_Some(submissions.get(request).client)) and not((((published.credentials.contains(DocumentCredential_ClientSecret) or published.credentials.contains(DocumentCredential_ClientSecretExpiresAt)) or published.credentials.contains(DocumentCredential_PrivateKey)) or (published.credentials.contains(DocumentCredential_Jwks) and published.credentials.contains(DocumentCredential_JwksUri))))) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => (listed.contains("none") and (match published.authMethod {
                    | Option_DocumentAuthMethod_Some(chosen) => listed.contains(chosen)
                    | Option_DocumentAuthMethod_None => true
                  }))
                | Option_Set_DocumentAuthMethod_None => ((published.authMethod == Option_DocumentAuthMethod_None) or (published.authMethod == Option_DocumentAuthMethod_Some("none")))
              })) and ((((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_basic")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_basic"))
                | Option_Set_DocumentAuthMethod_None => true
              })) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_post")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_post"))
                | Option_Set_DocumentAuthMethod_None => true
              }))) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_jwt")) and (match published.authMethods {
                | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_jwt"))
                | Option_Set_DocumentAuthMethod_None => true
              })))) and ((match published.grantTypes {
                | Option_Set_DocumentGrantType_Some(grantTypes) => grantTypes.contains("authorization_code")
                | Option_Set_DocumentGrantType_None => true
              }) and (match published.responseTypes {
                | Option_Set_DocumentResponseType_Some(responseTypes) => responseTypes.contains("code")
                | Option_Set_DocumentResponseType_None => true
              }))) and ((published.redirectUris.size() > 0) and published.redirectUris.forall(listedUri => match parseRedirectUri(listedUri) {
                | Result_UriParts_UriError_Ok(listedParts) => ((listedParts.scheme == "scheme_https") or (((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                    | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                    | Result_UriParts_UriError_Err(_) => false
                  }))) and (((listedParts.scheme == "scheme_http") and loopbackHosts.contains(listedParts.host)) or (listedParts.scheme == "scheme_custom"))))
                | Result_UriParts_UriError_Err(_) => false
              }))) and published.redirectUris.forall(addressedUri => match parseRedirectUri(addressedUri) {
                | Result_UriParts_UriError_Ok(addressedParts) => not((((addressedParts.scheme == "scheme_https") and isAddressHost(addressedParts.host)) and not(loopbackHosts.contains(addressedParts.host))))
                | Result_UriParts_UriError_Err(_) => true
              }))
            | Option_ClientDocument_None => false
          }))
        | Option_DocumentResponse_None => false
      })) and not(match submissions.get(request).document {
        | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
            | Option_ClientDocument_Some(published) => published.redirectUris.exists(candidate => ((candidate == submissions.get(request).redirectUri) or (match parseRedirectUri(candidate) {
                | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(submissions.get(request).redirectUri) {
                    | Result_UriParts_UriError_Ok(requestedParts) => (((((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                        | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                        | Result_UriParts_UriError_Err(_) => false
                      }))) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))) and (((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)))
                    | Result_UriParts_UriError_Err(_) => false
                  }
                | Result_UriParts_UriError_Err(_) => false
              })))
            | Option_ClientDocument_None => false
          }))
        | Option_DocumentResponse_None => false
      }))))))
  })))
  
  // 制約 session/invariant/discovered-client-presented: 文書で登録するクライアントのリクエストのすべての操作の画面と発行の完了の要求は、client_id のホスト名とポート、redirect_uri のホスト名、ポート、スキーム、利用者の端末のアプリに届く可能性を含む。登録済みのクライアントの画面と発行の完了の要求は、これらを含まない
  //   出典: oauth-cimd/display/hostname OAuth Client ID Metadata Document 10.6 (SHOULD)
  //   出典: saniwa/client-document/presentation 設計判断
  val discoveredClientPresented = requests.keys().forall(request => browserIds.forall(actor => match authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: Option_RequestBindingId_Some(requests.get(request).binding), context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: Option_AuthorizationCode_None, refusal: Option_Refusal_None }) {
    | AuthorizationResponse_Interact(page) => match page.discovered {
        | Option_ClientPresentation_Some(shown) => ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) and (((((submissions.get(request).client == "client_document") implies (shown.host == "host_client")) and ((submissions.get(request).client == "attacker_document") implies (shown.host == "host_attacker"))) and (match parseClientIdentifier(submissions.get(request).client) {
            | Result_UriParts_UriError_Ok(identifier) => (shown.port == identifier.port)
            | Result_UriParts_UriError_Err(_) => false
          })) and (match parseRedirectUri(submissions.get(request).redirectUri) {
            | Result_UriParts_UriError_Ok(destination) => ((((shown.redirectHost == destination.host) and (shown.redirectPort == destination.port)) and (shown.redirectScheme == destination.scheme)) and (shown.mayReachLocalApp == ((destination.scheme != "scheme_https") or loopbackHosts.contains(destination.host))))
            | Result_UriParts_UriError_Err(_) => false
          })))
        | Option_ClientPresentation_None => registeredClients.keys().contains(submissions.get(request).client)
      }
    | AuthorizationResponse_Complete(completion) => match completion.discovered {
        | Option_ClientPresentation_Some(shown) => ((((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(request).client))) and Set("client_document", "attacker_document").contains(submissions.get(request).client)) and (((((submissions.get(request).client == "client_document") implies (shown.host == "host_client")) and ((submissions.get(request).client == "attacker_document") implies (shown.host == "host_attacker"))) and (match parseClientIdentifier(submissions.get(request).client) {
            | Result_UriParts_UriError_Ok(identifier) => (shown.port == identifier.port)
            | Result_UriParts_UriError_Err(_) => false
          })) and (match parseRedirectUri(submissions.get(request).redirectUri) {
            | Result_UriParts_UriError_Ok(destination) => ((((shown.redirectHost == destination.host) and (shown.redirectPort == destination.port)) and (shown.redirectScheme == destination.scheme)) and (shown.mayReachLocalApp == ((destination.scheme != "scheme_https") or loopbackHosts.contains(destination.host))))
            | Result_UriParts_UriError_Err(_) => false
          })))
        | Option_ClientPresentation_None => registeredClients.keys().contains(submissions.get(request).client)
      }
    | AuthorizationResponse_Redirect(_) => true
    | AuthorizationResponse_ShowError(_) => true
  }))
  
  // 制約 session/invariant/document-support-announced: 登録済みでないクライアントに、操作を求めるか、コードを発行するなら、メタデータは文書による登録への対応を示す
  //   出典: oauth-cimd/server-metadata/support OAuth Client ID Metadata Document 8 (MUST)
  //   出典: saniwa/client-document/setting 設計判断
  val documentSupportAnnounced = requests.keys().forall(request => ((registeredClients.keys().contains(submissions.get(request).client) or (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(_) => false
        | Failure_NotRedirected(_) => true
      }
  })) or providerMetadata.clientIdMetadataDocumentSupported))
  
  // 制約 session/invariant/document-client-code-bound: 認可コードの出どころは、登録済みの client_id では事前の登録であり、ほかの client_id では文書である。文書で登録するクライアントの認可コードは、開始で文書を受け入れたリクエストに発行したものだけである。この認可コードは、そのリクエストの client_id、redirect_uri、code_challenge に束縛され、code_challenge を必ず持つ
  //   出典: saniwa/client-document/at-start 設計判断
  //   出典: saniwa/client-document/public-client-only 設計判断
  //   出典: saniwa/client-document/deregistered-client-codes 設計判断
  val documentClientCodeBound = codes.keys().forall(codeId => ((codes.get(codeId).source == (if (registeredClients.keys().contains(codes.get(codeId).client)) RegistrationSource_Preregistered else RegistrationSource_Document)) and (registeredClients.keys().contains(codes.get(codeId).client) or issuances.exists(issuance => (((((((issuance.code == codeId) and (submissions.get(issuance.request).client == codes.get(codeId).client)) and (submissions.get(issuance.request).redirectUri == codes.get(codeId).redirectUri)) and (submissions.get(issuance.request).codeChallenge == codes.get(codeId).codeChallenge)) and (codes.get(codeId).codeChallenge != Option_CodeChallenge_None)) and (((clientIdMetadataDocuments == ClientIdMetadataDocuments_Enabled) and not(registeredClients.keys().contains(submissions.get(issuance.request).client))) and Set("client_document", "attacker_document").contains(submissions.get(issuance.request).client))) and ((match submissions.get(issuance.request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => (((((((published.clientId == Option_ClientId_Some(submissions.get(issuance.request).client)) and not((((published.credentials.contains(DocumentCredential_ClientSecret) or published.credentials.contains(DocumentCredential_ClientSecretExpiresAt)) or published.credentials.contains(DocumentCredential_PrivateKey)) or (published.credentials.contains(DocumentCredential_Jwks) and published.credentials.contains(DocumentCredential_JwksUri))))) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => (listed.contains("none") and (match published.authMethod {
                | Option_DocumentAuthMethod_Some(chosen) => listed.contains(chosen)
                | Option_DocumentAuthMethod_None => true
              }))
            | Option_Set_DocumentAuthMethod_None => ((published.authMethod == Option_DocumentAuthMethod_None) or (published.authMethod == Option_DocumentAuthMethod_Some("none")))
          })) and ((((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_basic")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_basic"))
            | Option_Set_DocumentAuthMethod_None => true
          })) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_post")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_post"))
            | Option_Set_DocumentAuthMethod_None => true
          }))) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_jwt")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_jwt"))
            | Option_Set_DocumentAuthMethod_None => true
          })))) and ((match published.grantTypes {
            | Option_Set_DocumentGrantType_Some(grantTypes) => grantTypes.contains("authorization_code")
            | Option_Set_DocumentGrantType_None => true
          }) and (match published.responseTypes {
            | Option_Set_DocumentResponseType_Some(responseTypes) => responseTypes.contains("code")
            | Option_Set_DocumentResponseType_None => true
          }))) and ((published.redirectUris.size() > 0) and published.redirectUris.forall(listedUri => match parseRedirectUri(listedUri) {
            | Result_UriParts_UriError_Ok(listedParts) => ((listedParts.scheme == "scheme_https") or (((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                | Result_UriParts_UriError_Err(_) => false
              }))) and (((listedParts.scheme == "scheme_http") and loopbackHosts.contains(listedParts.host)) or (listedParts.scheme == "scheme_custom"))))
            | Result_UriParts_UriError_Err(_) => false
          }))) and published.redirectUris.forall(addressedUri => match parseRedirectUri(addressedUri) {
            | Result_UriParts_UriError_Ok(addressedParts) => not((((addressedParts.scheme == "scheme_https") and isAddressHost(addressedParts.host)) and not(loopbackHosts.contains(addressedParts.host))))
            | Result_UriParts_UriError_Err(_) => true
          }))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  }) and (match submissions.get(issuance.request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => published.redirectUris.exists(candidate => ((candidate == submissions.get(issuance.request).redirectUri) or (match parseRedirectUri(candidate) {
            | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(submissions.get(issuance.request).redirectUri) {
                | Result_UriParts_UriError_Ok(requestedParts) => (((((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                    | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                    | Result_UriParts_UriError_Err(_) => false
                  }))) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))) and (((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)))
                | Result_UriParts_UriError_Err(_) => false
              }
            | Result_UriParts_UriError_Err(_) => false
          })))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  })))))))
  
  // 制約 session/invariant/no-stuck-tab: 利用者が複数のタブで認可を進めても、どのタブも、操作を拒否されて次の行動が無い状態にならない
  //   出典: saniwa/browser/multiple-tabs 設計判断
  val noStuckTab = tabIds.forall(tab => match browserTabs.get(tab) {
    | TabState_Unopened => true
    | TabState_Awaiting(_) => true
    | TabState_Showing(_) => true
    | TabState_Completing(_) => true
    | TabState_Completed => true
    | TabState_Stuck(_) => false
  })
  
  // 制約 session/invariant/attacker-cookie-without-victim-login: 攻撃者が知っているどの Cookie も、被害者がログインしたセッションを指さない。攻撃者自身のアカウントでのログインは数えない
  //   出典: rfc6265/session/fixation RFC 6265 8.4 (SHOULD)
  //   出典: saniwa/attacker/planted-cookie 設計判断
  //   出典: saniwa/request/renew-login-cookie 設計判断
  val attackerCookieNeverSignsInVictim = attackerKnownCookies.forall(cookie => not((if (sessions.keys().contains(cookie)) sessions.get(cookie) else Map()).keys().contains("a1")))
  
  // 制約 session/invariant/attacker-without-victim-code: 攻撃者への応答で認可コードを渡したどのリクエストも、発行先のアカウントは被害者ではない
  //   出典: saniwa/attacker/model 設計判断
  //   出典: saniwa/attacker/planted-cookie 設計判断
  val attackerNeverReceivesVictimCode = attackerCodeReceivedRequests.forall(received => issuances.forall(issuance => ((issuance.request != received) or (issuance.account != "a1"))))
  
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
    authTimeCoversRequestLogin,
    foreignBrowserDenied,
    foreignResponseFixed,
    requestCookieMatchesRequest,
    requestCookieExpiresWithRequest,
    issuedBeforeRequestExpiry,
    requestCookiesWithinLimit,
    requestCookiesKeptWithinLimit,
    olderRequestCookiesRemovedFirst,
    retainedRequestCookiesMatchLimit,
    unusableRequestCookiesRemoved,
    plantedRequestCookiesHarmless,
    expiredRequestUnavailable,
    discardedRequestUnobservable,
    discardedTokenUnobservable,
    discardedCodeHasNoUsableToken,
    renewalKeepsAccounts,
    emptiedCookieStaysEmpty,
    loginCookieMatchesSession,
    operationProgresses,
    singleExchange,
    replayRevokesTokens,
    exchangeBound,
    maxAgeZeroAuthenticated,
    conflictRejected,
    invalidDestinationNotRedirected,
    redirectUriAllowed,
    webSecureScheme,
    portVariesOnlyForNativeLoopback,
    grantAuthenticated,
    revokedOnlyByAuthenticated,
    revokedOnlyByIssuedClient,
    pkceEnforced,
    idTokenBound,
    acrMatchesLogin,
    acrAnnounced,
    unsupportedParametersRejected,
    authorizationResponseBound,
    tokenEndpointResponses,
    tokenRequestChecked,
    tokenClientRead,
    metadataConsistent,
    scopesWithinRegistration,
    disclosureLimited,
    userInfoClaimsPublished,
    foreignAttributesWithheld,
    bearerRequestChecked,
    stolenCodeUseless,
    injectionPrevented,
    documentClientAdmitted,
    untrustedFailureNotRedirected,
    registeredDestinationKept,
    documentFailureScreen,
    discoveredClientPresented,
    documentSupportAnnounced,
    documentClientCodeBound,
    noStuckTab,
    attackerCookieNeverSignsInVictim,
    attackerNeverReceivesVictimCode,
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
  
  // code_verifier が一致し、コードの交換が成功する
  val reachPkceExchange = grants.exists(grant => (grant.verifier != Option_CodeVerifier_None))
  
  // 発行先のクライアントがコードを再提示して、トークンが失効する
  val reachReplayRevoked = tokens.keys().exists(tokenId => ((tokens.get(tokenId).state == TokenState_Revoked) and replayed.exists(replay => ((replay.code == tokens.get(tokenId).code) and (replay.client == tokens.get(tokenId).client)))))
  
  // 発行先と異なるクライアントがコードを再提示しても、トークンが有効なまま残る
  val reachForeignReplayKept = tokens.keys().exists(tokenId => ((tokens.get(tokenId).state == TokenState_Active) and replayed.exists(replay => ((replay.code == tokens.get(tokenId).code) and (replay.client != tokens.get(tokenId).client)))))
  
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
        | Option_Int_Some(secondLogin) => ((((((((((first.request != second.request) and (first.account == second.account)) and (first.browser == second.browser)) and (requests.get(first.request).maxAge == Option_Duration_Some(0))) and (requests.get(second.request).maxAge == Option_Duration_Some(0))) and (firstLogin < first.authTime)) and (first.authTime == secondLogin)) and (second.authTime == secondLogin)) and (first.at > first.authTime)) and (second.at > second.authTime))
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
    | Option_AccountId_Some(hinted) => ((not(requests.get(request).prompts.contains(Prompt_None)) and failedOperations.exists(failedOperation => ((failedOperation.request == request) and (if (sessions.keys().contains(failedOperation.browser)) sessions.get(failedOperation.browser) else Map()).keys().exists(account => (account != hinted))))) and (match requests.get(request).state {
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
  
  // 操作待ちのリクエストで選択済みのアカウントが、どのブラウザの識別子にもログインしていない
  val reachLogoutMidway = requests.keys().exists(request => match requests.get(request).state {
    | RequestState_Pending(pending) => match pending.selected {
        | Option_AccountId_Some(account) => browserIds.forall(browser => not((if (sessions.keys().contains(browser)) sessions.get(browser) else Map()).keys().contains(account)))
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
  val reachLoopbackPortExchange = grants.exists(grant => (registeredClients.keys().contains(grant.client) and registeredClients.get(grant.client).redirectUris.exists(registered => match parseRedirectUri(registered) {
    | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(grant.redirectUri) {
        | Result_UriParts_UriError_Ok(requestedParts) => ((((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)) and (registeredParts.port != requestedParts.port))
        | Result_UriParts_UriError_Err(_) => false
      }
    | Result_UriParts_UriError_Err(_) => false
  })))
  
  // 公開クライアントが認証情報なしでコードを交換できる
  val reachPublicExchange = grants.exists(grant => match grant.credentials {
    | ClientCredentials_NoCredentials => true
    | ClientCredentials_BasicCredentials(_) => false
    | ClientCredentials_PostCredentials(_) => false
  })
  
  // client_secret_basic で認証したクライアントがコードを交換できる
  val reachBasicExchange = grants.exists(grant => match grant.credentials {
    | ClientCredentials_NoCredentials => false
    | ClientCredentials_BasicCredentials(_) => true
    | ClientCredentials_PostCredentials(_) => false
  })
  
  // client_secret_post で認証したクライアントがコードを交換できる
  val reachPostExchange = grants.exists(grant => match grant.credentials {
    | ClientCredentials_NoCredentials => false
    | ClientCredentials_BasicCredentials(_) => false
    | ClientCredentials_PostCredentials(_) => true
  })
  
  // 機密クライアントが、設定で許されたときに、PKCE なしでコードを交換できる
  val reachExchangeWithoutPkce = grants.exists(grant => (grant.verifier == Option_CodeVerifier_None))
  
  // code_challenge が無いリクエストが invalid_request で失敗する
  val reachPkceMissing = requests.keys().exists(request => ((requests.get(request).codeChallenge == Option_CodeChallenge_None) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(failure) => match failure {
        | Failure_Redirected(error) => (error == RedirectError_InvalidRequest)
        | Failure_NotRedirected(_) => false
      }
  })))
  
  // 認証より後の時刻に、nonce を含む ID Token を発行できる
  val reachIdTokenNonce = grants.exists(grant => ((tokens.get(grant.token).idToken.nonce != Option_Nonce_None) and (tokens.get(grant.token).idToken.authTime < tokens.get(grant.token).idToken.issuedAt)))
  
  // acr を含む ID Token を発行できる
  val reachAcrReturned = grants.exists(grant => (tokens.get(grant.token).idToken.acr != Option_AcrValue_None))
  
  // ログインが設定の時刻より古いため、acr を省いた ID Token を発行できる
  val reachAcrOmitted = grants.exists(grant => match authenticationContext {
    | Option_AuthenticationContext_Some(context) => ((tokens.get(grant.token).idToken.acr == Option_AcrValue_None) and (tokens.get(grant.token).idToken.authTime <= context.satisfiedByLoginsAfter))
    | Option_AuthenticationContext_None => false
  })
  
  // code_challenge_method を省略したことだけを理由に、リクエストが invalid_request で失敗する
  val reachPlainRejected = requests.keys().exists(request => (((((submissions.get(request).challengeMethod == "method_empty") and (submissions.get(request).codeChallenge != Option_CodeChallenge_None)) and not(submissions.get(request).malformed)) and (submissions.get(request).responseType == "response_type_code")) and (requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)))))
  
  // openid の無いリクエストが invalid_scope で失敗する
  val reachNonOidcRejected = requests.keys().exists(request => (requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_InvalidScope))))
  
  // state を含む応答で、認可コードを返せる
  val reachStateReturned = requests.keys().exists(request => browserIds.exists(actor => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).exists(issuedCode => match authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: Option_RequestBindingId_Some(requests.get(request).binding), context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: Option_Refusal_None }) {
    | AuthorizationResponse_Interact(_) => false
    | AuthorizationResponse_Complete(_) => false
    | AuthorizationResponse_Redirect(redirect) => ((redirect.clientState == Option_ClientState_Some("client_state_1")) and (match redirect.result {
        | AuthorizationResult_CodeIssued(_) => true
        | AuthorizationResult_ErrorReturned(_) => false
      }))
    | AuthorizationResponse_ShowError(_) => false
  })))
  
  // state を含む応答で、エラーを返せる
  val reachErrorWithState = requests.keys().exists(request => browserIds.exists(actor => codeValues.map(issuedValue => Option_AuthorizationCode_Some(issuedValue)).union(Set(Option_AuthorizationCode_None)).exists(issuedCode => match authorizationResponse({ request: Option_AuthRequest_Some(requests.get(request)), presented: Option_RequestBindingId_Some(requests.get(request).binding), context: { accounts: accounts, session: if (sessions.keys().contains(actor)) sessions.get(actor) else Map(), consents: consents }, now: clock, issued: issuedCode, refusal: Option_Refusal_None }) {
    | AuthorizationResponse_Interact(_) => false
    | AuthorizationResponse_Complete(_) => false
    | AuthorizationResponse_Redirect(redirect) => ((redirect.clientState == Option_ClientState_Some("client_state_1")) and (match redirect.result {
        | AuthorizationResult_CodeIssued(_) => false
        | AuthorizationResult_ErrorReturned(_) => true
      }))
    | AuthorizationResponse_ShowError(_) => false
  })))
  
  // リクエスト内でログインか新規登録をした利用者に、コードを発行できる
  val reachSignedInIssuance = issuances.exists(issuance => (issuance.authenticatedAt != Option_Int_None))
  
  // 操作待ちのリクエストが期限を過ぎる
  val reachPendingExpired = requests.keys().exists(request => ((clock >= requests.get(request).expiresAt) and (match requests.get(request).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  })))
  
  // コードを発行したリクエストが期限を過ぎる
  val reachIssuedExpired = requests.keys().exists(request => ((clock >= requests.get(request).expiresAt) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => true
    | RequestState_Failed(_) => false
  })))
  
  // 失敗したリクエストが期限を過ぎる
  val reachFailedExpired = requests.keys().exists(request => ((clock >= requests.get(request).expiresAt) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => true
  })))
  
  // 上限より多いリクエストが、期限内の操作待ちになる。最も早い期限は、ほかの期限と異なる
  val reachRequestCookiesOverLimit = (((requests.keys().size() == 3) and requests.keys().forall(request => ((clock < requests.get(request).expiresAt) and (match requests.get(request).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  })))) and requests.keys().exists(oldest => requests.keys().forall(other => ((other == oldest) or (requests.get(oldest).expiresAt < requests.get(other).expiresAt)))))
  
  // 期限を過ぎたリクエストと、発行済みか失敗のリクエストがあるときに、操作待ちのリクエストが始まる
  val reachUnusableRequestCookies = ((requests.keys().exists(expired => (clock >= requests.get(expired).expiresAt)) and requests.keys().exists(finished => ((clock < requests.get(finished).expiresAt) and not(match requests.get(finished).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  })))) and requests.keys().exists(waiting => ((clock < requests.get(waiting).expiresAt) and (match requests.get(waiting).state {
    | RequestState_Pending(_) => true
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  }))))
  
  // 登録内容に無い scope を含むリクエストが、その scope を除いてコードの発行まで進む
  val reachUnregisteredScopeDropped = requests.keys().exists(request => (requestedScopes(submissions.get(request).scope).exists(scope => not(requests.get(request).scopes.contains(scope))) and (match requests.get(request).state {
    | RequestState_Pending(_) => false
    | RequestState_Issued(_) => true
    | RequestState_Failed(_) => false
  })))
  
  // 登録内容に含まれる値が残っても、openid が残らないリクエストは invalid_scope で失敗する
  val reachScopeWithoutOpenidRejected = requests.keys().exists(request => (((requests.get(request).scopes.size() > 0) and not(requests.get(request).scopes.contains(Scope_Openid))) and (requests.get(request).state == RequestState_Failed(Failure_Redirected(RedirectError_InvalidScope)))))
  
  // 同意した scope のクレームを UserInfo で返せる
  val reachUserInfoClaims = tokenValues.exists(accessToken => match userInfo(if (tokens.keys().contains(tokenIdOf(accessToken))) Option_Token_Some(tokens.get(tokenIdOf(accessToken))) else Option_Token_None, clock, if (tokens.keys().contains(tokenIdOf(accessToken))) Option_AccountClaims_Some({ account: tokens.get(tokenIdOf(accessToken)).account, name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) }) else Option_AccountClaims_None) {
    | Result_UserInfo_UserInfoError_Ok(info) => info.claims.keys().contains("claim_email")
    | Result_UserInfo_UserInfoError_Err(_) => false
  })
  
  // 使えるアクセストークンに、別の利用者の属性を渡した失敗が起きる
  val reachAccountMismatch = tokenValues.exists(accessToken => match userInfo(if (tokens.keys().contains(tokenIdOf(accessToken))) Option_Token_Some(tokens.get(tokenIdOf(accessToken))) else Option_Token_None, clock, if (tokens.keys().contains(tokenIdOf(accessToken))) Option_AccountClaims_Some({ account: if ((tokens.get(tokenIdOf(accessToken)).account == "a1")) "a2" else "a1", name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) }) else Option_AccountClaims_None) {
    | Result_UserInfo_UserInfoError_Ok(_) => false
    | Result_UserInfo_UserInfoError_Err(failure) => (failure == UserInfoError_AccountMismatch)
  })
  
  // 失効していないアクセストークンが、有効期限を過ぎて使えなくなる
  val reachTokenExpired = tokens.keys().exists(tokenId => ((tokens.get(tokenId).state == TokenState_Active) and (clock >= tokens.get(tokenId).expiresAt)))
  
  // 同じ利用者とクライアントが、求める scope を変えた2つのリクエストの両方でコードを発行できる
  val reachScopeUpgrade = issuances.exists(first => issuances.exists(second => (((first.account == second.account) and (submissions.get(first.request).client == submissions.get(second.request).client)) and (requestedScopes(submissions.get(first.request).scope) != requestedScopes(submissions.get(second.request).scope)))))
  
  // 攻撃者が、入手したアクセストークンで、期限までの間に利用者の情報を得る。漏れたトークンを使う者は区別できないため、残る危険である
  val reachStolenToken = knownTokens.exists(accessToken => match userInfo(if (tokens.keys().contains(tokenIdOf(accessToken))) Option_Token_Some(tokens.get(tokenIdOf(accessToken))) else Option_Token_None, clock, if (tokens.keys().contains(tokenIdOf(accessToken))) Option_AccountClaims_Some({ account: tokens.get(tokenIdOf(accessToken)).account, name: Option_DisplayText_Some("display_1"), givenName: Option_DisplayText_Some("display_1"), familyName: Option_DisplayText_Some("display_1"), middleName: Option_DisplayText_Some("display_1"), nickname: Option_DisplayText_Some("display_1"), preferredUsername: Option_DisplayText_Some("display_1"), profile: Option_WebUri_Some("web_1"), picture: Option_WebUri_Some("web_1"), website: Option_WebUri_Some("web_1"), gender: Option_DisplayText_Some("display_1"), birthdate: Option_Birthdate_Some("birthdate_1"), zoneinfo: Option_TimeZoneName_Some("zone_1"), locale: Option_LanguageTag_Some("language_1"), updatedAt: Option_Int_Some(0), email: Option_AccountEmail_Some({ address: "email_1", verified: true }), phone: Option_AccountPhone_Some({ number: "phone_1", verified: false }), address: Option_PostalAddress_Some({ formatted: Option_AddressText_Some("address_1"), streetAddress: Option_AddressText_Some("address_1"), locality: Option_AddressText_Some("address_1"), region: Option_AddressText_Some("address_1"), postalCode: Option_AddressText_Some("address_1"), country: Option_AddressText_Some("address_1") }) }) else Option_AccountClaims_None) {
    | Result_UserInfo_UserInfoError_Ok(info) => info.claims.keys().contains("claim_email")
    | Result_UserInfo_UserInfoError_Err(_) => false
  })
  
  // 攻撃者が選んだ code_challenge の認可リクエストを被害者のブラウザで開始し、認可応答も読むと、公開クライアントのコードを交換できる。残る危険である
  val reachAttackerExchange = attackerGrants.exists(stolen => ((tokens.get(stolen).client == "c4") and issuances.exists(issuance => ((issuance.code == tokens.get(stolen).code) and (issuance.browser == "b1")))))
  
  // PKCE を使わない機密クライアントには、盗んだコードを攻撃者のセッションに注入できる。PKCE を公開クライアントだけに求める設定で残る危険である
  val reachInjectionWithoutPkce = clientLogins.exists(login => (((submissions.get(login.session).browser == "b2") and issuances.exists(issuance => ((issuance.code == login.code) and (issuance.browser == "b1")))) and ((submissions.get(login.session).codeChallenge == Option_CodeChallenge_None) == true)))
  
  // 攻撃者が、自分のセッションの code_challenge を被害者の認可リクエストに使わせると、盗んだコードを自分のセッションに注入できる。RFC 9700 が PKCE の限界とする危険である
  val reachInjectionWithChosenChallenge = clientLogins.exists(login => (((submissions.get(login.session).browser == "b2") and issuances.exists(issuance => ((issuance.code == login.code) and (issuance.browser == "b1")))) and ((submissions.get(login.session).codeChallenge == Option_CodeChallenge_None) == false)))
  
  // 文書の検証に失敗したリクエストが、リダイレクトを伴わない失敗になる
  val reachDocumentRejected = requests.keys().exists(request => (requests.get(request).state == RequestState_Failed(Failure_NotRedirected(NoRedirectReason_ClientDocumentRejected))))
  
  // 文書で登録したクライアントが、認証情報なしでコードを交換できる
  val reachDocumentExchange = grants.exists(grant => (grant.client == "client_document"))
  
  // 同じクライアントの2つのリクエストが異なる redirect_uri の文書で始まり、片方のコードを交換できる
  val reachDocumentChangedExchange = grants.exists(grant => ((grant.client == "client_document") and requests.keys().exists(request => (((submissions.get(request).client == "client_document") and ((match submissions.get(request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => (((((((published.clientId == Option_ClientId_Some(submissions.get(request).client)) and not((((published.credentials.contains(DocumentCredential_ClientSecret) or published.credentials.contains(DocumentCredential_ClientSecretExpiresAt)) or published.credentials.contains(DocumentCredential_PrivateKey)) or (published.credentials.contains(DocumentCredential_Jwks) and published.credentials.contains(DocumentCredential_JwksUri))))) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => (listed.contains("none") and (match published.authMethod {
                | Option_DocumentAuthMethod_Some(chosen) => listed.contains(chosen)
                | Option_DocumentAuthMethod_None => true
              }))
            | Option_Set_DocumentAuthMethod_None => ((published.authMethod == Option_DocumentAuthMethod_None) or (published.authMethod == Option_DocumentAuthMethod_Some("none")))
          })) and ((((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_basic")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_basic"))
            | Option_Set_DocumentAuthMethod_None => true
          })) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_post")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_post"))
            | Option_Set_DocumentAuthMethod_None => true
          }))) and ((published.authMethod != Option_DocumentAuthMethod_Some("client_secret_jwt")) and (match published.authMethods {
            | Option_Set_DocumentAuthMethod_Some(listed) => not(listed.contains("client_secret_jwt"))
            | Option_Set_DocumentAuthMethod_None => true
          })))) and ((match published.grantTypes {
            | Option_Set_DocumentGrantType_Some(grantTypes) => grantTypes.contains("authorization_code")
            | Option_Set_DocumentGrantType_None => true
          }) and (match published.responseTypes {
            | Option_Set_DocumentResponseType_Some(responseTypes) => responseTypes.contains("code")
            | Option_Set_DocumentResponseType_None => true
          }))) and ((published.redirectUris.size() > 0) and published.redirectUris.forall(listedUri => match parseRedirectUri(listedUri) {
            | Result_UriParts_UriError_Ok(listedParts) => ((listedParts.scheme == "scheme_https") or (((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                | Result_UriParts_UriError_Err(_) => false
              }))) and (((listedParts.scheme == "scheme_http") and loopbackHosts.contains(listedParts.host)) or (listedParts.scheme == "scheme_custom"))))
            | Result_UriParts_UriError_Err(_) => false
          }))) and published.redirectUris.forall(addressedUri => match parseRedirectUri(addressedUri) {
            | Result_UriParts_UriError_Ok(addressedParts) => not((((addressedParts.scheme == "scheme_https") and isAddressHost(addressedParts.host)) and not(loopbackHosts.contains(addressedParts.host))))
            | Result_UriParts_UriError_Err(_) => true
          }))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  }) and (match submissions.get(request).document {
    | Option_DocumentResponse_Some(fetched) => ((fetched.status == 200) and (match fetched.document {
        | Option_ClientDocument_Some(published) => published.redirectUris.exists(candidate => ((candidate == submissions.get(request).redirectUri) or (match parseRedirectUri(candidate) {
            | Result_UriParts_UriError_Ok(registeredParts) => match parseRedirectUri(submissions.get(request).redirectUri) {
                | Result_UriParts_UriError_Ok(requestedParts) => (((((published.applicationType == Option_ApplicationType_Some(ApplicationType_Native)) or ((published.applicationType == Option_ApplicationType_None) and published.redirectUris.exists(loopbackUri => match parseRedirectUri(loopbackUri) {
                    | Result_UriParts_UriError_Ok(loopbackParts) => ((loopbackParts.scheme == "scheme_http") and loopbackHosts.contains(loopbackParts.host))
                    | Result_UriParts_UriError_Err(_) => false
                  }))) and ((registeredParts.scheme == "scheme_http") and loopbackHosts.contains(registeredParts.host))) and ((requestedParts.scheme == "scheme_http") and loopbackHosts.contains(requestedParts.host))) and (((((registeredParts.scheme == requestedParts.scheme) and (registeredParts.hasAuthority == requestedParts.hasAuthority)) and (registeredParts.host == requestedParts.host)) and (registeredParts.path == requestedParts.path)) and (registeredParts.query == requestedParts.query)))
                | Result_UriParts_UriError_Err(_) => false
              }
            | Result_UriParts_UriError_Err(_) => false
          })))
        | Option_ClientDocument_None => false
      }))
    | Option_DocumentResponse_None => false
  }))) and (submissions.get(request).redirectUri != grant.redirectUri)))))
  
  // 攻撃者が自分の URL に公開した文書で登録したクライアントが、自分に発行されたコードを交換できる
  val reachAttackerDocumentExchange = attackerGrants.exists(taken => (tokens.get(taken).client == "attacker_document"))
  
  // 1つのタブの認可が完了する
  val reachTabCompleted = tabIds.exists(tab => (browserTabs.get(tab) == TabState_Completed))
  
  // 2つのタブの認可がどちらも完了する
  val reachTwoTabsCompleted = tabIds.exists(first => ((browserTabs.get(first) == TabState_Completed) and tabIds.exists(second => ((second != first) and (browserTabs.get(second) == TabState_Completed)))))
  
  // 操作を拒否されたタブに、次の画面を表示する
  val reachRefusedScreen = tabIds.exists(tab => match browserTabs.get(tab) {
    | TabState_Unopened => false
    | TabState_Awaiting(_) => false
    | TabState_Showing(shown) => (shown.page.refusal != Option_Refusal_None)
    | TabState_Completing(_) => false
    | TabState_Completed => false
    | TabState_Stuck(_) => false
  })
  
  // 被害者が、攻撃者の知る Cookie の値を持ったままログインし、値が替わる
  val reachVictimSignsInWithPlantedCookie = renewedCookies.exists(renewal => (attackerKnownCookies.contains(renewal.previous) and (if (sessions.keys().contains(renewal.renewed)) sessions.get(renewal.renewed) else Map()).keys().contains("a1")))
  
  // 攻撃者が Cookie を知っている状態で、被害者がログインする
  val reachVictimLoginBesideAttacker = ((attackerKnownCookies.size() > 0) and browserIds.exists(browser => (if (sessions.keys().contains(browser)) sessions.get(browser) else Map()).keys().contains("a1")))
  
  // 攻撃者が、自分のアカウントの認可コードを応答で受け取る
  val reachAttackerReceivesOwnCode = attackerCodeReceivedRequests.exists(received => issuances.exists(issuance => ((issuance.request == received) and attackerAccounts.contains(issuance.account))))
  
  // 残る危険。攻撃者が、自分が始めたリクエストへの応答から、被害者のアカウント識別子を知る
  val reachAttackerLearnsVictimAccount = attackerKnownAccounts.contains("a1")
  
  // 残る危険。攻撃者が始めたリクエストのクライアントと scope に、被害者の同意が記録される
  val reachVictimConsentsToAttackerRequest = attackerKnownRequestCookies.keys().exists(started => match requests.get(started).state {
    | RequestState_Pending(waiting) => (((waiting.selected == Option_AccountId_Some("a1")) and waiting.done.contains(Operation_Consent)) and requests.get(started).scopes.forall(scope => consents.contains({ account: "a1", client: requests.get(started).client, source: if (registeredClients.keys().contains(requests.get(started).client)) RegistrationSource_Preregistered else RegistrationSource_Document, scope: scope })))
    | RequestState_Issued(_) => false
    | RequestState_Failed(_) => false
  })
}
