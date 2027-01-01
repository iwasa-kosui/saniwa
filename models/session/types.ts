import {
  boolT,
  byDecision,
  defineBytes,
  defineDuration,
  defineEnum,
  defineId,
  defineRecord,
  defineRuleKit,
  defineString,
  defineSum,
  defineUri,
  intT,
  mapOf,
  optionOf,
  partial,
  setOf,
  unitT,
  applies,
  stricter,
} from "../../src/dsl/core.ts";
import { acrDecision, claimValueBounds, clientSecretBounds, durationRange, grantedScope, parameterBounds, promptBounds, serverUris, uriParts,
  metadataByRule,
  responseAsData,
  storedDigests,
  unguessableSecrets,
} from "./decisions.ts";
import { coreIdTokenAcrRegisteredName, pkceS256, pkceVerifierFormat, rfc6749RedirectAbsolute,
  rfcCredentialGuessing,
  rfcErrorCodes,
  rfcPasswordBruteForce,
} from "./requirements.ts";

export const AccountId = defineId("AccountId");
export const BrowserId = defineId("BrowserId");
export const ClientId = defineId("ClientId");
export const RequestId = defineId("RequestId");
export const CodeId = defineId("CodeId");
export const TokenId = defineId("TokenId");
export const RequestBindingId = defineId("RequestBindingId");

export const RedirectUri = defineUri("RedirectUri", {
  constraint: {
    id: "session/redirect-uri/absolute",
    title: "redirect_uri は、絶対 URI として解釈できる文字列である",
    basis: [partial(rfc6749RedirectAbsolute, "スキームを持つ URI の構文だけを扱う。フラグメントを含まない点は、登録時の規則が扱う。")],
  },
});
export const CodeVerifier = defineString("CodeVerifier", {
  charset: "unreserved",
  minLength: 43,
  maxLength: 128,
  constraint: {
    id: "session/code-verifier/format",
    title: "code_verifier は43から128文字の unreserved 文字である",
    basis: [applies(pkceVerifierFormat)],
  },
});
export const CodeChallenge = defineString("CodeChallenge", {
  charset: "base64url",
  minLength: 43,
  maxLength: 43,
  constraint: {
    id: "session/code-challenge/format",
    title: "code_challenge は SHA-256 の base64url で43文字である",
    basis: [partial(pkceS256, "計算結果の形式 (長さと文字集合) だけを扱う。計算そのものは外部関数が扱う。")],
  },
});
export const PromptParam = defineString("PromptParam", {
  charset: "ascii",
  maxLength: 64,
  constraint: {
    id: "session/prompt-param/format",
    title: "prompt の文字列は ASCII で64文字以下である",
    basis: [byDecision(promptBounds)],
  },
});
export const PromptToken = defineString("PromptToken", {
  charset: "ascii",
  maxLength: 16,
  constraint: {
    id: "session/prompt-token/format",
    title: "prompt の1つの値は ASCII で16文字以下である",
    basis: [byDecision(promptBounds)],
  },
});
export const ClientSecret = defineString("ClientSecret", {
  secret: true,
  charset: "base64url",
  minLength: 43,
  maxLength: 256,
  constraint: {
    id: "session/client-secret/format",
    title: "client_secret は43文字以上256文字以下の base64url の文字列である",
    basis: [
      partial(rfcPasswordBruteForce, "256ビットの乱数から作れる長さを求める。乱数で作る処理は純粋関数の外側に置く。この外側の層は未実装で、DSL から設計し直す。"),
      byDecision(clientSecretBounds),
      byDecision(unguessableSecrets),
    ],
  },
});
const issuedSecret = (id: string, title: string) => ({
  secret: true as const,
  charset: "base64url" as const,
  minLength: 43,
  maxLength: 43,
  constraint: {
    id,
    title,
    basis: [
      partial(rfcCredentialGuessing, "256ビットの乱数を表せる長さと文字集合だけを扱う。乱数で作る処理は純粋関数の外側に置く。この外側の層は未実装で、DSL から設計し直す。"),
      byDecision(unguessableSecrets),
    ] as const,
  },
});
export const AuthorizationCode = defineString("AuthorizationCode", issuedSecret("session/authorization-code/format", "認可コードは、256ビットの値を base64url で表した43文字である"));
export const AccessToken = defineString("AccessToken", issuedSecret("session/access-token/format", "アクセストークンは、256ビットの値を base64url で表した43文字である"));
export const BrowserSecret = defineString("BrowserSecret", issuedSecret("session/browser-secret/format", "ブラウザを識別する Cookie の値は、256ビットの値を base64url で表した43文字である"));
export const RequestSecret = defineString("RequestSecret", issuedSecret("session/request-secret/format", "認可リクエストごとの Cookie の値は、256ビットの値を base64url で表した43文字である"));
export const SecretDigest = defineString("SecretDigest", {
  charset: "base64url",
  minLength: 43,
  maxLength: 43,
  constraint: {
    id: "session/secret-digest/format",
    title: "client_secret のダイジェストは、SHA-256 の base64url で43文字である",
    basis: [byDecision(storedDigests)],
  },
});
export const ClaimName = defineString("ClaimName", {
  charset: "ascii",
  minLength: 1,
  maxLength: 64,
  constraint: {
    id: "session/claim-name/format",
    title: "クレームの名前は1文字以上64文字以下の ASCII の文字列である",
    basis: [byDecision(metadataByRule)],
  },
});
const claimText = (id: string, title: string, maxLength: number) => ({
  charset: "ascii" as const,
  minLength: 1,
  maxLength,
  constraint: { id, title, basis: [byDecision(claimValueBounds)] as const },
});
export const DisplayText = defineString("DisplayText", claimText("session/claim-value/display-text", "表示用のクレームの値は1文字以上256文字以下の ASCII の文字列である", 256));
export const EmailAddress = defineString("EmailAddress", claimText("session/claim-value/email-address", "メールアドレスは1文字以上254文字以下の ASCII の文字列である", 254));
export const PhoneNumber = defineString("PhoneNumber", claimText("session/claim-value/phone-number", "電話番号は1文字以上32文字以下の ASCII の文字列である", 32));
export const Birthdate = defineString("Birthdate", claimText("session/claim-value/birthdate", "生年月日は1文字以上10文字以下の ASCII の文字列である", 10));
export const TimeZoneName = defineString("TimeZoneName", claimText("session/claim-value/time-zone", "タイムゾーンは1文字以上64文字以下の ASCII の文字列である", 64));
export const LanguageTag = defineString("LanguageTag", claimText("session/claim-value/language-tag", "言語は1文字以上64文字以下の ASCII の文字列である", 64));
export const AddressText = defineString("AddressText", claimText("session/claim-value/address-text", "住所の文字列は1文字以上1024文字以下の ASCII の文字列である", 1024));
export const AddressMember = defineString("AddressMember", claimText("session/claim-value/address-member-name", "住所のメンバーの名前は1文字以上64文字以下の ASCII の文字列である", 64));
export const WebUri = defineUri("WebUri", {
  schemes: ["http", "https"],
  constraint: {
    id: "session/claim-value/web-uri",
    title: "profile、picture、website のクレームの値は、スキームが http か https の絶対 URI である",
    basis: [byDecision(claimValueBounds)],
  },
});
export const Nonce = defineString("Nonce", {
  charset: "ascii",
  minLength: 1,
  maxLength: 512,
  constraint: {
    id: "session/nonce/format",
    title: "nonce は1文字以上512文字以下の ASCII の文字列である",
    basis: [byDecision(parameterBounds)],
  },
});
export const ScopeParam = defineString("ScopeParam", {
  charset: "ascii",
  maxLength: 1024,
  constraint: {
    id: "session/scope-param/format",
    title: "scope は1024文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す",
    basis: [byDecision(parameterBounds)],
  },
});
export const ScopeToken = defineString("ScopeToken", {
  charset: "ascii",
  maxLength: 1024,
  constraint: {
    id: "session/scope-token/format",
    title: "scope の1つの値は1024文字以下の ASCII の文字列である",
    basis: [byDecision(parameterBounds)],
  },
});
export const GrantedScope = defineString("GrantedScope", {
  charset: "ascii",
  constraint: {
    id: "session/granted-scope/format",
    title: "トークン応答の scope は ASCII の文字列である",
    basis: [byDecision(grantedScope)],
  },
});
export const ResponseTypeParam = defineString("ResponseTypeParam", {
  charset: "ascii",
  maxLength: 64,
  constraint: {
    id: "session/response-type/format",
    title: "response_type は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す",
    basis: [byDecision(parameterBounds)],
  },
});
export const ChallengeMethodParam = defineString("ChallengeMethodParam", {
  charset: "ascii",
  maxLength: 64,
  constraint: {
    id: "session/challenge-method/format",
    title: "code_challenge_method は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す",
    basis: [byDecision(parameterBounds)],
  },
});
export const RequestObjectUse = defineEnum("RequestObjectUse", ["Absent", "Request", "RequestUri"]);
export const ServerUri = defineUri("ServerUri", {
  constraint: {
    id: "session/server-uri/absolute",
    title: "発行者の識別子とエンドポイントは、絶対 URI として解釈できる文字列である",
    basis: [byDecision(serverUris)],
  },
});
export const AcrValue = defineUri("AcrValue", {
  constraint: {
    id: "session/acr-value/format",
    title: "認証の水準を表す値は、スキームを持つ URI である",
    basis: [stricter(coreIdTokenAcrRegisteredName, "登録名を受け付けず、スキームを持つ URI だけを受け付ける。"), byDecision(acrDecision)],
  },
});
export const AuthenticationContext = defineRecord("AuthenticationContext", {
  value: AcrValue,
  satisfiedByLoginsAfter: intT,
});
export const AsciiBytes = defineBytes("AsciiBytes", {});
export const Digest = defineBytes("Digest", {
  length: 32,
  constraint: {
    id: "session/digest/length",
    title: "ダイジェストは SHA-256 の32バイトである",
    basis: [partial(pkceS256, "ダイジェストの長さだけを扱う。計算そのものは外部関数が扱う。")],
  },
});
export const Duration = defineDuration("Duration", {
  min: 0,
  constraint: {
    id: "session/duration/range",
    title: "期間は、0秒以上 2^53−1 秒以下の整数である",
    basis: [byDecision(durationRange)],
  },
});

const uriPart = (id: string, title: string) => ({ charset: "ascii" as const, constraint: { id, title, basis: [byDecision(uriParts)] as const } });

export const UriScheme = defineString("UriScheme", uriPart("session/uri-parts/scheme", "URI のスキームは ASCII の文字列である"));
export const UriHost = defineString("UriHost", uriPart("session/uri-parts/host", "URI のホストは ASCII の文字列である"));
export const UriPath = defineString("UriPath", uriPart("session/uri-parts/path", "URI のパスは ASCII の文字列である"));
export const UriQuery = defineString("UriQuery", uriPart("session/uri-parts/query", "URI のクエリは ASCII の文字列である"));
export const UriUserinfo = defineString("UriUserinfo", uriPart("session/uri-parts/userinfo", "URI の userinfo は ASCII の文字列である"));
export const UriPort = defineString("UriPort", uriPart("session/uri-parts/port", "URI のポートは ASCII の文字列である"));
export const UriFragment = defineString("UriFragment", uriPart("session/uri-parts/fragment", "URI のフラグメントは ASCII の文字列である"));
export const HostLabel = defineString("HostLabel", uriPart("session/uri-parts/host-label", "ホストを区切った要素は ASCII の文字列である"));
export const PathSegment = defineString("PathSegment", uriPart("session/uri-parts/path-segment", "パスを区切った要素は ASCII の文字列である"));
export const SchemeLabel = defineString("SchemeLabel", uriPart("session/uri-parts/scheme-label", "スキームを区切った要素は ASCII の文字列である"));

export const Prompt = defineEnum("Prompt", ["None", "Login", "Consent", "SelectAccount", "Create"]);
export const scopeMembers = ["Openid", "Profile", "Email", "Address", "Phone"] as const;
export const Scope = defineEnum("Scope", scopeMembers);
export const Operation = defineEnum("Operation", ["Create", "SelectAccount", "Login", "Consent"]);
export const RedirectError = defineEnum("RedirectError", [
  "InvalidRequest",
  "LoginRequired",
  "AccountSelectionRequired",
  "ConsentRequired",
  "AccessDenied",
  "UnsupportedResponseType",
  "InvalidScope",
  "RequestNotSupported",
  "RequestUriNotSupported",
]);
export const NoRedirectReason = defineEnum(
  "NoRedirectReason",
  ["UnknownClient", "MismatchedRedirectUri", "ClientDocumentUnavailable", "ClientDocumentRejected", "UntrustedDestination"],
  { failureReason: true },
);
export const PromptError = defineEnum("PromptError", ["UnknownValue"]);
export const RegisteredScopeError = defineEnum("RegisteredScopeError", ["UnknownValue"]);
export const refusalReasons = [
  "WrongBrowser",
  "NotPending",
  "NotNextOperation",
  "NotLoggedIn",
  "UnknownAccount",
  "AlreadyRegistered",
  "AccountMismatch",
] as const;
export const Refusal = defineEnum("Refusal", refusalReasons);

export const ClientState = defineString("ClientState", {
  charset: "ascii",
  minLength: 1,
  maxLength: 2048,
  constraint: {
    id: "session/client-state/format",
    title: "認可リクエストの state は1文字以上2048文字以下の ASCII の文字列である",
    basis: [byDecision(parameterBounds)],
  },
});
export const ErrorCode = defineString("ErrorCode", {
  charset: "ascii",
  minLength: 1,
  maxLength: 64,
  constraint: {
    id: "session/error-code/format",
    title: "エラーコードは1文字以上64文字以下の ASCII の文字列である",
    basis: [applies(rfcErrorCodes)],
  },
});
export const HeaderValue = defineString("HeaderValue", {
  charset: "ascii",
  minLength: 1,
  maxLength: 256,
  constraint: {
    id: "session/header-value/format",
    title: "応答のヘッダーの値は1文字以上256文字以下の ASCII の文字列である",
    basis: [byDecision(responseAsData)],
  },
});
export const GrantTypeParam = defineString("GrantTypeParam", {
  charset: "ascii",
  maxLength: 256,
  constraint: {
    id: "session/grant-type/format",
    title: "grant_type は256文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す",
    basis: [byDecision(parameterBounds)],
  },
});
export const MetadataValue = defineString("MetadataValue", {
  charset: "ascii",
  minLength: 1,
  maxLength: 64,
  constraint: {
    id: "session/metadata-value/format",
    title: "メタデータの値は1文字以上64文字以下の ASCII の文字列である",
    basis: [byDecision(metadataByRule)],
  },
});
export const TokenError = defineEnum("TokenError", ["InvalidRequest", "InvalidClient", "InvalidGrant", "UnsupportedGrantType"]);

export const Failure = defineSum("Failure", { Redirected: RedirectError, NotRedirected: NoRedirectReason });
export const ExchangeError = defineSum("ExchangeError", { InvalidClient: unitT, InvalidGrant: unitT, CodeReplayed: unitT });
export const CodeState = defineSum("CodeState", { Issued: unitT, Used: TokenId });
export const TokenState = defineSum("TokenState", { Active: unitT, Revoked: unitT });

export const ApplicationType = defineEnum("ApplicationType", ["Web", "Native"]);
export const UriError = defineEnum("UriError", ["Unparseable", "PercentEncodedHost", "NotLowercase", "TrailingDotHost", "MissingHost"]);

export const UriParts = defineRecord("UriParts", {
  scheme: UriScheme,
  hasAuthority: boolT,
  userinfo: optionOf(UriUserinfo),
  host: UriHost,
  port: optionOf(UriPort),
  path: UriPath,
  query: optionOf(UriQuery),
  fragment: optionOf(UriFragment),
});

export const ClientAuthentication = defineSum("ClientAuthentication", {
  NoAuthentication: unitT,
  SecretBasic: SecretDigest,
  SecretPost: SecretDigest,
});
export const ClientCredentials = defineSum("ClientCredentials", {
  NoCredentials: unitT,
  BasicCredentials: ClientSecret,
  PostCredentials: ClientSecret,
});

export const BasicCredential = defineRecord("BasicCredential", { client: ClientId, secret: ClientSecret });
export const HeaderCredentials = defineSum("HeaderCredentials", { NoHeader: unitT, UnusableHeader: unitT, BasicHeader: BasicCredential });
export const BodySecret = defineSum("BodySecret", {
  NoSecret: unitT,
  UnreadableSecret: unitT,
  ReadableSecret: ClientSecret,
  UnsupportedCredentials: unitT,
  CombinedCredentials: unitT,
});
export const PresentedClient = defineRecord("PresentedClient", { client: ClientId, credentials: ClientCredentials });

export const ClientRegistration = defineRecord("ClientRegistration", {
  applicationType: optionOf(ApplicationType),
  redirectUris: setOf(RedirectUri),
  authentication: ClientAuthentication,
  scopes: setOf(Scope),
});

export const registrationKit = defineRuleKit(
  "RegistrationRule",
  [
    "RedirectUrisPresent",
    "NativePublicClient",
    "UriInterpretable",
    "NoFragment",
    "NoUserinfo",
    "WebNoHttp",
    "WebNoCustomScheme",
    "NativeHttpLoopbackOnly",
    "NativeSchemeHasPeriod",
    "NativeLocalhostWarned",
    "ScopesIncludeOpenid",
  ] as const,
  "RegistrationFindings",
);

export const DocumentCredential = defineEnum("DocumentCredential", ["ClientSecret", "ClientSecretExpiresAt", "PrivateKey", "Jwks", "JwksUri"]);
export const DocumentAuthMethod = defineId("DocumentAuthMethod");
export const DocumentGrantType = defineId("DocumentGrantType");
export const DocumentResponseType = defineId("DocumentResponseType");
export const ClientDocument = defineRecord("ClientDocument", {
  clientId: optionOf(ClientId),
  redirectUris: setOf(RedirectUri),
  applicationType: optionOf(ApplicationType),
  authMethods: optionOf(setOf(DocumentAuthMethod)),
  authMethod: optionOf(DocumentAuthMethod),
  grantTypes: optionOf(setOf(DocumentGrantType)),
  responseTypes: optionOf(setOf(DocumentResponseType)),
  credentials: setOf(DocumentCredential),
});
export const DocumentResponse = defineRecord("DocumentResponse", { status: intT, document: optionOf(ClientDocument) });
export const DocumentFailure = defineSum(
  "DocumentFailure",
  {
    InvalidClientIdentifier: unitT,
    UnexpectedStatus: unitT,
    UnreadableDocument: unitT,
    ClientIdMismatch: unitT,
    SharedSecretIncluded: unitT,
    PrivateKeyIncluded: unitT,
    BothKeySourcesIncluded: unitT,
    SharedSecretMethod: unitT,
    MethodNotListed: unitT,
    NoSupportedMethod: unitT,
    NoSupportedGrantType: unitT,
    NoSupportedResponseType: unitT,
    AmbiguousRedirectAddress: unitT,
    RegistrationRejected: setOf(registrationKit.ids),
  },
  { failureReason: true },
);

export const ClientIdMetadataDocuments = defineEnum("ClientIdMetadataDocuments", ["Disabled", "Enabled"]);
export const PkceRequirement = defineEnum("PkceRequirement", ["PublicClients", "AllClients"]);
export const OpSettings = defineRecord("OpSettings", { pkce: PkceRequirement });

export const Authentication = defineRecord("Authentication", { account: AccountId, at: intT });

export const PendingState = defineRecord("PendingState", {
  selected: optionOf(AccountId),
  done: setOf(Operation),
  authenticated: optionOf(Authentication),
});

export const RequestState = defineSum("RequestState", { Pending: PendingState, Issued: CodeId, Failed: Failure }, { failures: ["Failed"] });

export const RegistrationSource = defineEnum("RegistrationSource", ["Preregistered", "Document"]);

export const Consent = defineRecord("Consent", { account: AccountId, client: ClientId, source: RegistrationSource, scope: Scope });

export const AuthRequest = defineRecord("AuthRequest", {
  binding: RequestBindingId,
  client: ClientId,
  source: RegistrationSource,
  redirectUri: RedirectUri,
  scopes: setOf(Scope),
  prompts: setOf(Prompt),
  maxAge: optionOf(Duration),
  idTokenHint: optionOf(AccountId),
  codeChallenge: optionOf(CodeChallenge),
  nonce: optionOf(Nonce),
  clientState: optionOf(ClientState),
  expiresAt: intT,
  state: RequestState,
});

export const StartParams = defineRecord("StartParams", {
  browser: BrowserId,
  client: ClientId,
  redirectUri: RedirectUri,
  prompt: PromptParam,
  maxAge: optionOf(Duration),
  idTokenHint: optionOf(AccountId),
  codeChallenge: optionOf(CodeChallenge),
  challengeMethod: ChallengeMethodParam,
  nonce: optionOf(Nonce),
  clientState: optionOf(ClientState),
  responseType: ResponseTypeParam,
  scope: ScopeParam,
  requestObject: RequestObjectUse,
  malformed: boolT,
  document: optionOf(DocumentResponse),
});

export const Code = defineRecord("Code", {
  account: AccountId,
  client: ClientId,
  source: RegistrationSource,
  redirectUri: RedirectUri,
  codeChallenge: optionOf(CodeChallenge),
  nonce: optionOf(Nonce),
  scopes: setOf(Scope),
  authTime: intT,
  expiresAt: intT,
  state: CodeState,
});

export const IdTokenClaims = defineRecord("IdTokenClaims", {
  issuer: ServerUri,
  subject: AccountId,
  audience: ClientId,
  expiresAt: intT,
  issuedAt: intT,
  authTime: intT,
  nonce: optionOf(Nonce),
  acr: optionOf(AcrValue),
});

export const Token = defineRecord("Token", {
  code: CodeId,
  account: AccountId,
  client: ClientId,
  scopes: setOf(Scope),
  expiresAt: intT,
  idToken: IdTokenClaims,
  state: TokenState,
});

export const Context = defineRecord("Context", {
  accounts: setOf(AccountId),
  session: mapOf(AccountId, intT),
  consents: setOf(Consent),
});

export const Advance = defineRecord("Advance", { context: Context, request: AuthRequest });
export const Started = defineRecord("Started", { request: AuthRequest, code: optionOf(Code) });
export const Granted = defineRecord("Granted", { code: Code, token: Token });
export const ExchangeInput = defineRecord("ExchangeInput", {
  client: ClientId,
  credentials: ClientCredentials,
  redirectUri: RedirectUri,
  verifier: optionOf(CodeVerifier),
});

export const Decision = defineSum("Decision", { NeedsOperation: Operation, Ready: AccountId });
export const Authorization = defineSum(
  "Authorization",
  { Waiting: PendingState, Granted: Code, Rejected: Failure },
  { failures: ["Rejected"] },
);

export const Event = defineRecord("Event", {
  kind: Operation,
  request: RequestId,
  presented: optionOf(RequestBindingId),
  account: AccountId,
  replacedExpired: boolT,
});
export const Cancellation = defineRecord("Cancellation", { request: RequestId, browser: BrowserId, presented: optionOf(RequestBindingId) });
export const FailedOperation = defineRecord("FailedOperation", { request: RequestId, browser: BrowserId, presented: optionOf(RequestBindingId) });
export const Issuance = defineRecord("Issuance", {
  request: RequestId,
  browser: BrowserId,
  presented: optionOf(RequestBindingId),
  account: AccountId,
  code: CodeId,
  authTime: intT,
  at: intT,
  sessionAt: optionOf(intT),
  authenticatedAt: optionOf(intT),
});
export const Grant = defineRecord("Grant", {
  code: CodeId,
  token: TokenId,
  client: ClientId,
  credentials: ClientCredentials,
  redirectUri: RedirectUri,
  verifier: optionOf(CodeVerifier),
  at: intT,
});
export const Replay = defineRecord("Replay", { code: CodeId, client: ClientId });
export const RenewedCookie = defineRecord("RenewedCookie", { previous: BrowserId, renewed: BrowserId });

/** 注入を含めて、クライアントがコードを交換し、利用者をログインさせた記録。session は、クライアントが応答を待っていた認可リクエスト */
export const ClientLogin = defineRecord("ClientLogin", { session: RequestId, code: CodeId, account: AccountId });

export const AuthorizationResult = defineSum("AuthorizationResult", { CodeIssued: AuthorizationCode, ErrorReturned: ErrorCode });
export const AuthorizationRedirect = defineRecord("AuthorizationRedirect", {
  status: intT,
  destination: RedirectUri,
  result: AuthorizationResult,
  clientState: optionOf(ClientState),
  issuer: ServerUri,
});
export const PageReason = defineEnum("PageReason", [
  "UnknownClient", "MismatchedRedirectUri", "ClientDocumentUnavailable", "ClientDocumentRejected", "UntrustedDestination", "AlreadyCompleted", "UnknownRequest",
]);
export const ErrorPage = defineRecord("ErrorPage", { status: intT, reason: PageReason });
export const UnverifiedDestination = defineRecord("UnverifiedDestination", { client: ClientId, redirectUri: RedirectUri });
export const ConsentScreen = defineRecord("ConsentScreen", { account: optionOf(AccountId), scopes: setOf(Scope) });
export const LoginTarget = defineSum("LoginTarget", { AnyAccount: unitT, Suggested: AccountId, Required: AccountId });
export const Screen = defineSum("Screen", {
  Create: unitT,
  SelectAccount: setOf(AccountId),
  Login: LoginTarget,
  Consent: ConsentScreen,
});
export const ClientPresentation = defineRecord("ClientPresentation", {
  host: UriHost, port: optionOf(UriPort), redirectHost: UriHost, redirectPort: optionOf(UriPort), redirectScheme: UriScheme, mayReachLocalApp: boolT,
});
export const InteractionPage = defineRecord("InteractionPage", {
  status: intT,
  client: ClientId,
  discovered: optionOf(ClientPresentation),
  screen: Screen,
  refusal: optionOf(Refusal),
});
export const CompletionPage = defineRecord("CompletionPage", { discovered: optionOf(ClientPresentation) });
export const AuthorizationResponse = defineSum("AuthorizationResponse", {
  Interact: InteractionPage,
  Complete: CompletionPage,
  Redirect: AuthorizationRedirect,
  ShowError: ErrorPage,
});
export const RequestCookie = defineRecord("RequestCookie", { secret: RequestSecret, maxAge: intT });
export const RequestCookieRetention = defineRecord("RequestCookieRetention", { candidates: setOf(RequestId), droppedUntil: optionOf(intT) });
export const StartResponse = defineRecord("StartResponse", {
  page: AuthorizationResponse,
  requestCookie: optionOf(RequestCookie),
  removedCookies: setOf(RequestId),
});
export const SignInResponse = defineRecord("SignInResponse", { page: AuthorizationResponse, loginCookie: optionOf(BrowserSecret) });
export const AuthorizationResponseInput = defineRecord("AuthorizationResponseInput", {
  request: optionOf(AuthRequest),
  presented: optionOf(RequestBindingId),
  context: Context,
  now: intT,
  issued: optionOf(AuthorizationCode),
  refusal: optionOf(Refusal),
});

export const TokenParams = defineRecord("TokenParams", {
  malformed: boolT,
  grantType: GrantTypeParam,
  code: optionOf(AuthorizationCode),
  redirectUri: optionOf(RedirectUri),
  verifier: optionOf(CodeVerifier),
  client: optionOf(ClientId),
  header: HeaderCredentials,
  bodySecret: BodySecret,
});
export const TokenRequest = defineRecord("TokenRequest", { code: CodeId, input: ExchangeInput });
export const TokenResponse = defineRecord("TokenResponse", {
  status: intT,
  accessToken: AccessToken,
  tokenType: HeaderValue,
  expiresIn: intT,
  scope: GrantedScope,
  cacheControl: HeaderValue,
  pragma: HeaderValue,
});
export const TokenErrorResponse = defineRecord("TokenErrorResponse", {
  status: intT,
  error: ErrorCode,
  challenge: optionOf(HeaderValue),
  cacheControl: HeaderValue,
  pragma: HeaderValue,
});

export const BearerError = defineEnum("BearerError", ["Unauthenticated", "InvalidRequest", "InvalidToken"]);
export const PresentedToken = defineSum("PresentedToken", { NoToken: unitT, UnreadableToken: unitT, ReadableToken: AccessToken });
export const BearerParams = defineRecord("BearerParams", { malformed: boolT, token: PresentedToken });
export const ClaimValue = defineSum("ClaimValue", {
  Text: DisplayText,
  Email: EmailAddress,
  Phone: PhoneNumber,
  Date: Birthdate,
  Zone: TimeZoneName,
  Language: LanguageTag,
  Link: WebUri,
  Verified: boolT,
  Timestamp: intT,
  Address: mapOf(AddressMember, AddressText),
});
export const AccountEmail = defineRecord("AccountEmail", { address: EmailAddress, verified: boolT });
export const AccountPhone = defineRecord("AccountPhone", { number: PhoneNumber, verified: boolT });
export const PostalAddress = defineRecord("PostalAddress", {
  formatted: optionOf(AddressText),
  streetAddress: optionOf(AddressText),
  locality: optionOf(AddressText),
  region: optionOf(AddressText),
  postalCode: optionOf(AddressText),
  country: optionOf(AddressText),
});
export const AccountClaims = defineRecord("AccountClaims", {
  account: AccountId,
  name: optionOf(DisplayText),
  givenName: optionOf(DisplayText),
  familyName: optionOf(DisplayText),
  middleName: optionOf(DisplayText),
  nickname: optionOf(DisplayText),
  preferredUsername: optionOf(DisplayText),
  profile: optionOf(WebUri),
  picture: optionOf(WebUri),
  website: optionOf(WebUri),
  gender: optionOf(DisplayText),
  birthdate: optionOf(Birthdate),
  zoneinfo: optionOf(TimeZoneName),
  locale: optionOf(LanguageTag),
  updatedAt: optionOf(intT),
  email: optionOf(AccountEmail),
  phone: optionOf(AccountPhone),
  address: optionOf(PostalAddress),
});
export const UserInfo = defineRecord("UserInfo", {
  status: intT,
  subject: AccountId,
  claims: mapOf(ClaimName, ClaimValue),
  cacheControl: HeaderValue,
});
export const UserInfoError = defineSum("UserInfoError", { Rejected: BearerError, AccountMismatch: unitT });
export const UserInfoErrorResponse = defineRecord("UserInfoErrorResponse", {
  status: intT,
  challenge: optionOf(HeaderValue),
  cacheControl: HeaderValue,
});
export const BearerErrorResponse = defineRecord("BearerErrorResponse", {
  status: intT,
  challenge: HeaderValue,
  cacheControl: HeaderValue,
});

export const Endpoints = defineRecord("Endpoints", { authorization: ServerUri, token: ServerUri, userInfo: ServerUri, jwks: ServerUri });
export const ProviderMetadata = defineRecord("ProviderMetadata", {
  issuer: ServerUri,
  authorizationEndpoint: ServerUri,
  tokenEndpoint: ServerUri,
  userinfoEndpoint: ServerUri,
  jwksUri: ServerUri,
  scopesSupported: setOf(ScopeToken),
  claimsSupported: setOf(ClaimName),
  responseTypesSupported: setOf(ResponseTypeParam),
  responseModesSupported: setOf(MetadataValue),
  grantTypesSupported: setOf(GrantTypeParam),
  subjectTypesSupported: setOf(MetadataValue),
  idTokenSigningAlgValuesSupported: setOf(MetadataValue),
  tokenEndpointAuthMethodsSupported: setOf(MetadataValue),
  codeChallengeMethodsSupported: setOf(ChallengeMethodParam),
  promptValuesSupported: setOf(MetadataValue),
  requestParameterSupported: boolT,
  requestUriParameterSupported: boolT,
  authorizationResponseIssParameterSupported: boolT,
  clientIdMetadataDocumentSupported: boolT,
  acrValuesSupported: optionOf(setOf(AcrValue)),
});

export const allTypes = [
  AccountId, BrowserId, ClientId, RequestId, CodeId, TokenId, RequestBindingId,
  RedirectUri, CodeVerifier, CodeChallenge, PromptParam, PromptToken, AsciiBytes, Digest, Duration,
  Prompt, Scope, Operation, RedirectError, NoRedirectReason, PromptError, RegisteredScopeError, Refusal,
  Failure, ExchangeError, CodeState, TokenState,
  Authentication, PendingState, RequestState, RegistrationSource, Consent, AuthRequest, StartParams, Code, Token, Context, Advance, Started, Granted,
  ExchangeInput, Decision, Authorization, Event, Cancellation, FailedOperation, Issuance, Grant, Replay, RenewedCookie,
  ApplicationType, UriError, UriScheme, UriHost, UriPath, UriQuery, UriUserinfo, UriPort, UriFragment, SchemeLabel, HostLabel, UriParts,
  PkceRequirement, OpSettings, ClientSecret, ClientAuthentication, ClientCredentials, BasicCredential, HeaderCredentials, BodySecret, PresentedClient, ClientRegistration,
  Nonce, ServerUri, IdTokenClaims, ScopeParam, ScopeToken, GrantedScope, ResponseTypeParam, ChallengeMethodParam, RequestObjectUse,
  ClientState, ErrorCode, HeaderValue, GrantTypeParam, MetadataValue, TokenError, AuthorizationResult, AuthorizationRedirect, ErrorPage, UnverifiedDestination,
  TokenParams, TokenRequest, TokenResponse, TokenErrorResponse, Endpoints, ProviderMetadata,
  AuthorizationCode, AccessToken, BrowserSecret, RequestSecret, SecretDigest, ClaimName, PageReason, ConsentScreen, LoginTarget, Screen, InteractionPage, CompletionPage, AuthorizationResponse, RequestCookie, RequestCookieRetention, StartResponse, SignInResponse, AuthorizationResponseInput, BearerError, PresentedToken, BearerParams,
  DisplayText, EmailAddress, PhoneNumber, Birthdate, TimeZoneName, LanguageTag, AddressText, AddressMember, WebUri, ClaimValue, AccountEmail, AccountPhone, PostalAddress, AccountClaims,
  UserInfo, UserInfoError, UserInfoErrorResponse, BearerErrorResponse, ClientLogin,
  ...registrationKit.types,
  AcrValue,
  AuthenticationContext,
  PathSegment, DocumentCredential, DocumentAuthMethod, DocumentGrantType, DocumentResponseType, ClientDocument, DocumentResponse, DocumentFailure,
  ClientIdMetadataDocuments, ClientPresentation,
] as const;
