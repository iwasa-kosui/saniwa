// session: DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。
// 検査用の履歴だけに使う関数は含まない: doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf
// 環境が起こすので含まないアクション: tick
import * as $ from "./runtime.ts";

export type AccountId = $.Brand<string, "AccountId">;
export const AccountId = $.idType<AccountId>("AccountId");

export type BrowserId = $.Brand<string, "BrowserId">;
export const BrowserId = $.idType<BrowserId>("BrowserId");

export type ClientId = $.Brand<string, "ClientId">;
export const ClientId = $.idType<ClientId>("ClientId");

export type RequestId = $.Brand<string, "RequestId">;
export const RequestId = $.idType<RequestId>("RequestId");

export type CodeId = $.Brand<string, "CodeId">;
export const CodeId = $.idType<CodeId>("CodeId");

export type TokenId = $.Brand<string, "TokenId">;
export const TokenId = $.idType<TokenId>("TokenId");

export type RequestBindingId = $.Brand<string, "RequestBindingId">;
export const RequestBindingId = $.idType<RequestBindingId>("RequestBindingId");

/** session/redirect-uri/absolute: redirect_uri は、絶対 URI として解釈できる文字列である */
export type RedirectUri = $.Brand<string, "RedirectUri">;
export const RedirectUri = $.uriType<RedirectUri>("RedirectUri", {});

/** session/code-verifier/format: code_verifier は43から128文字の unreserved 文字である */
export type CodeVerifier = $.Brand<string, "CodeVerifier">;
export const CodeVerifier = $.stringType<CodeVerifier>("CodeVerifier", { charset: "unreserved", minLength: 43, maxLength: 128 });

/** session/code-challenge/format: code_challenge は SHA-256 の base64url で43文字である */
export type CodeChallenge = $.Brand<string, "CodeChallenge">;
export const CodeChallenge = $.stringType<CodeChallenge>("CodeChallenge", { charset: "base64url", minLength: 43, maxLength: 43 });

/** session/prompt-param/format: prompt の文字列は ASCII で64文字以下である */
export type PromptParam = $.Brand<string, "PromptParam">;
export const PromptParam = $.stringType<PromptParam>("PromptParam", { charset: "ascii", maxLength: 64 });

/** session/prompt-token/format: prompt の1つの値は ASCII で16文字以下である */
export type PromptToken = $.Brand<string, "PromptToken">;
export const PromptToken = $.stringType<PromptToken>("PromptToken", { charset: "ascii", maxLength: 16 });

export type AsciiBytes = $.Brand<Uint8Array, "AsciiBytes">;
export const AsciiBytes = $.bytesType<AsciiBytes>("AsciiBytes", {});

/** session/digest/length: ダイジェストは SHA-256 の32バイトである */
export type Digest = $.Brand<Uint8Array, "Digest">;
export const Digest = $.bytesType<Digest>("Digest", { length: 32 });

/** session/duration/range: 期間は、0秒以上 2^53−1 秒以下の整数である */
export type Duration = $.Brand<number, "Duration">;
export const Duration = $.durationType<Duration>("Duration", { min: 0 });

export type Prompt = "None" | "Login" | "Consent" | "SelectAccount" | "Create";
export const Prompt = {
  None: "None",
  Login: "Login",
  Consent: "Consent",
  SelectAccount: "SelectAccount",
  Create: "Create"
} as const;

export type Scope = "Openid" | "Profile" | "Email" | "Address" | "Phone";
export const Scope = {
  Openid: "Openid",
  Profile: "Profile",
  Email: "Email",
  Address: "Address",
  Phone: "Phone"
} as const;

export type Operation = "Create" | "SelectAccount" | "Login" | "Consent";
export const Operation = {
  Create: "Create",
  SelectAccount: "SelectAccount",
  Login: "Login",
  Consent: "Consent"
} as const;

export type RedirectError =
  "InvalidRequest"
  | "LoginRequired"
  | "AccountSelectionRequired"
  | "ConsentRequired"
  | "AccessDenied"
  | "UnsupportedResponseType"
  | "InvalidScope"
  | "RequestNotSupported"
  | "RequestUriNotSupported";
export const RedirectError = {
  InvalidRequest: "InvalidRequest",
  LoginRequired: "LoginRequired",
  AccountSelectionRequired: "AccountSelectionRequired",
  ConsentRequired: "ConsentRequired",
  AccessDenied: "AccessDenied",
  UnsupportedResponseType: "UnsupportedResponseType",
  InvalidScope: "InvalidScope",
  RequestNotSupported: "RequestNotSupported",
  RequestUriNotSupported: "RequestUriNotSupported"
} as const;

export type NoRedirectReason =
  "UnknownClient"
  | "MismatchedRedirectUri"
  | "ClientDocumentUnavailable"
  | "ClientDocumentRejected"
  | "UntrustedDestination";
export const NoRedirectReason = {
  UnknownClient: "UnknownClient",
  MismatchedRedirectUri: "MismatchedRedirectUri",
  ClientDocumentUnavailable: "ClientDocumentUnavailable",
  ClientDocumentRejected: "ClientDocumentRejected",
  UntrustedDestination: "UntrustedDestination"
} as const;

export type PromptError = "UnknownValue";
export const PromptError = { UnknownValue: "UnknownValue" } as const;

export type RegisteredScopeError = "UnknownValue";
export const RegisteredScopeError = { UnknownValue: "UnknownValue" } as const;

export type Refusal =
  "WrongBrowser"
  | "NotPending"
  | "NotNextOperation"
  | "NotLoggedIn"
  | "UnknownAccount"
  | "AlreadyRegistered"
  | "AccountMismatch";
export const Refusal = {
  WrongBrowser: "WrongBrowser",
  NotPending: "NotPending",
  NotNextOperation: "NotNextOperation",
  NotLoggedIn: "NotLoggedIn",
  UnknownAccount: "UnknownAccount",
  AlreadyRegistered: "AlreadyRegistered",
  AccountMismatch: "AccountMismatch"
} as const;

export type Failure =
  | { readonly kind: "Redirected"; readonly value: RedirectError }
  | { readonly kind: "NotRedirected"; readonly value: NoRedirectReason };
export const Failure = {
  Redirected: (value: RedirectError): Failure => ({ kind: "Redirected", value }),
  NotRedirected: (value: NoRedirectReason): Failure => ({ kind: "NotRedirected", value }),
};

export type ExchangeError =
  | { readonly kind: "InvalidClient" }
  | { readonly kind: "InvalidGrant" }
  | { readonly kind: "CodeReplayed" };
export const ExchangeError = {
  InvalidClient: { kind: "InvalidClient" } as ExchangeError,
  InvalidGrant: { kind: "InvalidGrant" } as ExchangeError,
  CodeReplayed: { kind: "CodeReplayed" } as ExchangeError,
};

export type CodeState =
  | { readonly kind: "Issued" }
  | { readonly kind: "Used"; readonly value: TokenId };
export const CodeState = {
  Issued: { kind: "Issued" } as CodeState,
  Used: (value: TokenId): CodeState => ({ kind: "Used", value }),
};

export type TokenState =
  | { readonly kind: "Active" }
  | { readonly kind: "Revoked" };
export const TokenState = {
  Active: { kind: "Active" } as TokenState,
  Revoked: { kind: "Revoked" } as TokenState,
};

export type Authentication = $.Brand<{
  readonly account: AccountId;
  readonly at: $.Int;
}, "Authentication">;
export const Authentication = {
  of: (fields: $.Fields<Authentication>): Authentication =>
    ({ account: fields.account, at: fields.at } as Authentication),
};

export type PendingState = $.Brand<{
  readonly selected: $.Option<AccountId>;
  readonly done: $.ValueSet<Operation>;
  readonly authenticated: $.Option<Authentication>;
}, "PendingState">;
export const PendingState = {
  of: (fields: $.Fields<PendingState>): PendingState =>
    ({ selected: fields.selected, done: fields.done, authenticated: fields.authenticated } as PendingState),
};

export type RequestState =
  | { readonly kind: "Pending"; readonly value: PendingState }
  | { readonly kind: "Issued"; readonly value: CodeId }
  | { readonly kind: "Failed"; readonly value: Failure };
export const RequestState = {
  Pending: (value: PendingState): RequestState => ({ kind: "Pending", value }),
  Issued: (value: CodeId): RequestState => ({ kind: "Issued", value }),
  Failed: (value: Failure): RequestState => ({ kind: "Failed", value }),
};

export type RegistrationSource = "Preregistered" | "Document";
export const RegistrationSource = { Preregistered: "Preregistered", Document: "Document" } as const;

export type Consent = $.Brand<{
  readonly account: AccountId;
  readonly client: ClientId;
  readonly source: RegistrationSource;
  readonly scope: Scope;
}, "Consent">;
export const Consent = {
  of: (fields: $.Fields<Consent>): Consent =>
    ({ account: fields.account, client: fields.client, source: fields.source, scope: fields.scope } as Consent),
};

export type AuthRequest = $.Brand<{
  readonly binding: RequestBindingId;
  readonly client: ClientId;
  readonly source: RegistrationSource;
  readonly redirectUri: RedirectUri;
  readonly scopes: $.ValueSet<Scope>;
  readonly prompts: $.ValueSet<Prompt>;
  readonly maxAge: $.Option<Duration>;
  readonly idTokenHint: $.Option<AccountId>;
  readonly codeChallenge: $.Option<CodeChallenge>;
  readonly nonce: $.Option<Nonce>;
  readonly clientState: $.Option<ClientState>;
  readonly expiresAt: $.Int;
  readonly state: RequestState;
}, "AuthRequest">;
export const AuthRequest = {
  of: (fields: $.Fields<AuthRequest>): AuthRequest =>
    ({
      binding: fields.binding,
      client: fields.client,
      source: fields.source,
      redirectUri: fields.redirectUri,
      scopes: fields.scopes,
      prompts: fields.prompts,
      maxAge: fields.maxAge,
      idTokenHint: fields.idTokenHint,
      codeChallenge: fields.codeChallenge,
      nonce: fields.nonce,
      clientState: fields.clientState,
      expiresAt: fields.expiresAt,
      state: fields.state
    } as AuthRequest),
};

export type StartParams = $.Brand<{
  readonly browser: BrowserId;
  readonly client: ClientId;
  readonly redirectUri: RedirectUri;
  readonly prompt: PromptParam;
  readonly maxAge: $.Option<Duration>;
  readonly idTokenHint: $.Option<AccountId>;
  readonly codeChallenge: $.Option<CodeChallenge>;
  readonly challengeMethod: ChallengeMethodParam;
  readonly nonce: $.Option<Nonce>;
  readonly clientState: $.Option<ClientState>;
  readonly responseType: ResponseTypeParam;
  readonly scope: ScopeParam;
  readonly requestObject: RequestObjectUse;
  readonly malformed: boolean;
  readonly document: $.Option<DocumentResponse>;
}, "StartParams">;
export const StartParams = {
  of: (fields: $.Fields<StartParams>): StartParams =>
    ({
      browser: fields.browser,
      client: fields.client,
      redirectUri: fields.redirectUri,
      prompt: fields.prompt,
      maxAge: fields.maxAge,
      idTokenHint: fields.idTokenHint,
      codeChallenge: fields.codeChallenge,
      challengeMethod: fields.challengeMethod,
      nonce: fields.nonce,
      clientState: fields.clientState,
      responseType: fields.responseType,
      scope: fields.scope,
      requestObject: fields.requestObject,
      malformed: fields.malformed,
      document: fields.document
    } as StartParams),
};

export type Code = $.Brand<{
  readonly account: AccountId;
  readonly client: ClientId;
  readonly source: RegistrationSource;
  readonly redirectUri: RedirectUri;
  readonly codeChallenge: $.Option<CodeChallenge>;
  readonly nonce: $.Option<Nonce>;
  readonly scopes: $.ValueSet<Scope>;
  readonly authTime: $.Int;
  readonly expiresAt: $.Int;
  readonly state: CodeState;
}, "Code">;
export const Code = {
  of: (fields: $.Fields<Code>): Code =>
    ({
      account: fields.account,
      client: fields.client,
      source: fields.source,
      redirectUri: fields.redirectUri,
      codeChallenge: fields.codeChallenge,
      nonce: fields.nonce,
      scopes: fields.scopes,
      authTime: fields.authTime,
      expiresAt: fields.expiresAt,
      state: fields.state
    } as Code),
};

export type Token = $.Brand<{
  readonly code: CodeId;
  readonly account: AccountId;
  readonly client: ClientId;
  readonly scopes: $.ValueSet<Scope>;
  readonly expiresAt: $.Int;
  readonly idToken: IdTokenClaims;
  readonly state: TokenState;
}, "Token">;
export const Token = {
  of: (fields: $.Fields<Token>): Token =>
    ({
      code: fields.code,
      account: fields.account,
      client: fields.client,
      scopes: fields.scopes,
      expiresAt: fields.expiresAt,
      idToken: fields.idToken,
      state: fields.state
    } as Token),
};

export type Context = $.Brand<{
  readonly accounts: $.ValueSet<AccountId>;
  readonly session: $.ValueMap<AccountId, $.Int>;
  readonly consents: $.ValueSet<Consent>;
}, "Context">;
export const Context = {
  of: (fields: $.Fields<Context>): Context =>
    ({ accounts: fields.accounts, session: fields.session, consents: fields.consents } as Context),
};

export type Advance = $.Brand<{
  readonly context: Context;
  readonly request: AuthRequest;
}, "Advance">;
export const Advance = {
  of: (fields: $.Fields<Advance>): Advance =>
    ({ context: fields.context, request: fields.request } as Advance),
};

export type Started = $.Brand<{
  readonly request: AuthRequest;
  readonly code: $.Option<Code>;
}, "Started">;
export const Started = {
  of: (fields: $.Fields<Started>): Started =>
    ({ request: fields.request, code: fields.code } as Started),
};

export type Granted = $.Brand<{
  readonly code: Code;
  readonly token: Token;
}, "Granted">;
export const Granted = {
  of: (fields: $.Fields<Granted>): Granted =>
    ({ code: fields.code, token: fields.token } as Granted),
};

export type ExchangeInput = $.Brand<{
  readonly client: ClientId;
  readonly credentials: ClientCredentials;
  readonly redirectUri: RedirectUri;
  readonly verifier: $.Option<CodeVerifier>;
}, "ExchangeInput">;
export const ExchangeInput = {
  of: (fields: $.Fields<ExchangeInput>): ExchangeInput =>
    ({
      client: fields.client,
      credentials: fields.credentials,
      redirectUri: fields.redirectUri,
      verifier: fields.verifier
    } as ExchangeInput),
};

export type Decision =
  | { readonly kind: "NeedsOperation"; readonly value: Operation }
  | { readonly kind: "Ready"; readonly value: AccountId };
export const Decision = {
  NeedsOperation: (value: Operation): Decision => ({ kind: "NeedsOperation", value }),
  Ready: (value: AccountId): Decision => ({ kind: "Ready", value }),
};

export type Authorization =
  | { readonly kind: "Waiting"; readonly value: PendingState }
  | { readonly kind: "Granted"; readonly value: Code }
  | { readonly kind: "Rejected"; readonly value: Failure };
export const Authorization = {
  Waiting: (value: PendingState): Authorization => ({ kind: "Waiting", value }),
  Granted: (value: Code): Authorization => ({ kind: "Granted", value }),
  Rejected: (value: Failure): Authorization => ({ kind: "Rejected", value }),
};

export type ApplicationType = "Web" | "Native";
export const ApplicationType = { Web: "Web", Native: "Native" } as const;

export type UriError = "Unparseable" | "PercentEncodedHost" | "NotLowercase" | "TrailingDotHost" | "MissingHost";
export const UriError = {
  Unparseable: "Unparseable",
  PercentEncodedHost: "PercentEncodedHost",
  NotLowercase: "NotLowercase",
  TrailingDotHost: "TrailingDotHost",
  MissingHost: "MissingHost"
} as const;

/** session/uri-parts/scheme: URI のスキームは ASCII の文字列である */
export type UriScheme = $.Brand<string, "UriScheme">;
export const UriScheme = $.stringType<UriScheme>("UriScheme", { charset: "ascii" });

/** session/uri-parts/host: URI のホストは ASCII の文字列である */
export type UriHost = $.Brand<string, "UriHost">;
export const UriHost = $.stringType<UriHost>("UriHost", { charset: "ascii" });

/** session/uri-parts/path: URI のパスは ASCII の文字列である */
export type UriPath = $.Brand<string, "UriPath">;
export const UriPath = $.stringType<UriPath>("UriPath", { charset: "ascii" });

/** session/uri-parts/query: URI のクエリは ASCII の文字列である */
export type UriQuery = $.Brand<string, "UriQuery">;
export const UriQuery = $.stringType<UriQuery>("UriQuery", { charset: "ascii" });

/** session/uri-parts/userinfo: URI の userinfo は ASCII の文字列である */
export type UriUserinfo = $.Brand<string, "UriUserinfo">;
export const UriUserinfo = $.stringType<UriUserinfo>("UriUserinfo", { charset: "ascii" });

/** session/uri-parts/port: URI のポートは ASCII の文字列である */
export type UriPort = $.Brand<string, "UriPort">;
export const UriPort = $.stringType<UriPort>("UriPort", { charset: "ascii" });

/** session/uri-parts/fragment: URI のフラグメントは ASCII の文字列である */
export type UriFragment = $.Brand<string, "UriFragment">;
export const UriFragment = $.stringType<UriFragment>("UriFragment", { charset: "ascii" });

/** session/uri-parts/scheme-label: スキームを区切った要素は ASCII の文字列である */
export type SchemeLabel = $.Brand<string, "SchemeLabel">;
export const SchemeLabel = $.stringType<SchemeLabel>("SchemeLabel", { charset: "ascii" });

/** session/uri-parts/host-label: ホストを区切った要素は ASCII の文字列である */
export type HostLabel = $.Brand<string, "HostLabel">;
export const HostLabel = $.stringType<HostLabel>("HostLabel", { charset: "ascii" });

export type UriParts = $.Brand<{
  readonly scheme: UriScheme;
  readonly hasAuthority: boolean;
  readonly userinfo: $.Option<UriUserinfo>;
  readonly host: UriHost;
  readonly port: $.Option<UriPort>;
  readonly path: UriPath;
  readonly query: $.Option<UriQuery>;
  readonly fragment: $.Option<UriFragment>;
}, "UriParts">;
export const UriParts = {
  of: (fields: $.Fields<UriParts>): UriParts =>
    ({
      scheme: fields.scheme,
      hasAuthority: fields.hasAuthority,
      userinfo: fields.userinfo,
      host: fields.host,
      port: fields.port,
      path: fields.path,
      query: fields.query,
      fragment: fields.fragment
    } as UriParts),
};

export type PkceRequirement = "PublicClients" | "AllClients";
export const PkceRequirement = { PublicClients: "PublicClients", AllClients: "AllClients" } as const;

export type OpSettings = $.Brand<{
  readonly pkce: PkceRequirement;
}, "OpSettings">;
export const OpSettings = {
  of: (fields: $.Fields<OpSettings>): OpSettings =>
    ({ pkce: fields.pkce } as OpSettings),
};

/** session/client-secret/format: client_secret は43文字以上256文字以下の base64url の文字列である */
export type ClientSecret = $.Brand<$.Secret, "ClientSecret">;
export const ClientSecret = $.secretType<ClientSecret>("ClientSecret", { charset: "base64url", minLength: 43, maxLength: 256 });

export type ClientAuthentication =
  | { readonly kind: "NoAuthentication" }
  | { readonly kind: "SecretBasic"; readonly value: SecretDigest }
  | { readonly kind: "SecretPost"; readonly value: SecretDigest };
export const ClientAuthentication = {
  NoAuthentication: { kind: "NoAuthentication" } as ClientAuthentication,
  SecretBasic: (value: SecretDigest): ClientAuthentication => ({ kind: "SecretBasic", value }),
  SecretPost: (value: SecretDigest): ClientAuthentication => ({ kind: "SecretPost", value }),
};

export type ClientCredentials =
  | { readonly kind: "NoCredentials" }
  | { readonly kind: "BasicCredentials"; readonly value: ClientSecret }
  | { readonly kind: "PostCredentials"; readonly value: ClientSecret };
export const ClientCredentials = {
  NoCredentials: { kind: "NoCredentials" } as ClientCredentials,
  BasicCredentials: (value: ClientSecret): ClientCredentials => ({ kind: "BasicCredentials", value }),
  PostCredentials: (value: ClientSecret): ClientCredentials => ({ kind: "PostCredentials", value }),
};

export type BasicCredential = $.Brand<{
  readonly client: ClientId;
  readonly secret: ClientSecret;
}, "BasicCredential">;
export const BasicCredential = {
  of: (fields: $.Fields<BasicCredential>): BasicCredential =>
    ({ client: fields.client, secret: fields.secret } as BasicCredential),
};

export type HeaderCredentials =
  | { readonly kind: "NoHeader" }
  | { readonly kind: "UnusableHeader" }
  | { readonly kind: "BasicHeader"; readonly value: BasicCredential };
export const HeaderCredentials = {
  NoHeader: { kind: "NoHeader" } as HeaderCredentials,
  UnusableHeader: { kind: "UnusableHeader" } as HeaderCredentials,
  BasicHeader: (value: BasicCredential): HeaderCredentials => ({ kind: "BasicHeader", value }),
};

export type BodySecret =
  | { readonly kind: "NoSecret" }
  | { readonly kind: "UnreadableSecret" }
  | { readonly kind: "ReadableSecret"; readonly value: ClientSecret }
  | { readonly kind: "UnsupportedCredentials" }
  | { readonly kind: "CombinedCredentials" };
export const BodySecret = {
  NoSecret: { kind: "NoSecret" } as BodySecret,
  UnreadableSecret: { kind: "UnreadableSecret" } as BodySecret,
  ReadableSecret: (value: ClientSecret): BodySecret => ({ kind: "ReadableSecret", value }),
  UnsupportedCredentials: { kind: "UnsupportedCredentials" } as BodySecret,
  CombinedCredentials: { kind: "CombinedCredentials" } as BodySecret,
};

export type PresentedClient = $.Brand<{
  readonly client: ClientId;
  readonly credentials: ClientCredentials;
}, "PresentedClient">;
export const PresentedClient = {
  of: (fields: $.Fields<PresentedClient>): PresentedClient =>
    ({ client: fields.client, credentials: fields.credentials } as PresentedClient),
};

export type ClientRegistration = $.Brand<{
  readonly applicationType: $.Option<ApplicationType>;
  readonly redirectUris: $.ValueSet<RedirectUri>;
  readonly authentication: ClientAuthentication;
  readonly scopes: $.ValueSet<Scope>;
}, "ClientRegistration">;
export const ClientRegistration = {
  of: (fields: $.Fields<ClientRegistration>): ClientRegistration =>
    ({
      applicationType: fields.applicationType,
      redirectUris: fields.redirectUris,
      authentication: fields.authentication,
      scopes: fields.scopes
    } as ClientRegistration),
};

/** session/nonce/format: nonce は1文字以上512文字以下の ASCII の文字列である */
export type Nonce = $.Brand<string, "Nonce">;
export const Nonce = $.stringType<Nonce>("Nonce", { charset: "ascii", minLength: 1, maxLength: 512 });

/** session/server-uri/absolute: 発行者の識別子とエンドポイントは、絶対 URI として解釈できる文字列である */
export type ServerUri = $.Brand<string, "ServerUri">;
export const ServerUri = $.uriType<ServerUri>("ServerUri", {});

export type IdTokenClaims = $.Brand<{
  readonly issuer: ServerUri;
  readonly subject: AccountId;
  readonly audience: ClientId;
  readonly expiresAt: $.Int;
  readonly issuedAt: $.Int;
  readonly authTime: $.Int;
  readonly nonce: $.Option<Nonce>;
  readonly acr: $.Option<AcrValue>;
}, "IdTokenClaims">;
export const IdTokenClaims = {
  of: (fields: $.Fields<IdTokenClaims>): IdTokenClaims =>
    ({
      issuer: fields.issuer,
      subject: fields.subject,
      audience: fields.audience,
      expiresAt: fields.expiresAt,
      issuedAt: fields.issuedAt,
      authTime: fields.authTime,
      nonce: fields.nonce,
      acr: fields.acr
    } as IdTokenClaims),
};

/** session/scope-param/format: scope は1024文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
export type ScopeParam = $.Brand<string, "ScopeParam">;
export const ScopeParam = $.stringType<ScopeParam>("ScopeParam", { charset: "ascii", maxLength: 1024 });

/** session/scope-token/format: scope の1つの値は1024文字以下の ASCII の文字列である */
export type ScopeToken = $.Brand<string, "ScopeToken">;
export const ScopeToken = $.stringType<ScopeToken>("ScopeToken", { charset: "ascii", maxLength: 1024 });

/** session/granted-scope/format: トークン応答の scope は ASCII の文字列である */
export type GrantedScope = $.Brand<string, "GrantedScope">;
export const GrantedScope = $.stringType<GrantedScope>("GrantedScope", { charset: "ascii" });

/** session/response-type/format: response_type は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
export type ResponseTypeParam = $.Brand<string, "ResponseTypeParam">;
export const ResponseTypeParam = $.stringType<ResponseTypeParam>("ResponseTypeParam", { charset: "ascii", maxLength: 64 });

/** session/challenge-method/format: code_challenge_method は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
export type ChallengeMethodParam = $.Brand<string, "ChallengeMethodParam">;
export const ChallengeMethodParam = $.stringType<ChallengeMethodParam>("ChallengeMethodParam", { charset: "ascii", maxLength: 64 });

export type RequestObjectUse = "Absent" | "Request" | "RequestUri";
export const RequestObjectUse = { Absent: "Absent", Request: "Request", RequestUri: "RequestUri" } as const;

/** session/client-state/format: 認可リクエストの state は1文字以上2048文字以下の ASCII の文字列である */
export type ClientState = $.Brand<string, "ClientState">;
export const ClientState = $.stringType<ClientState>("ClientState", { charset: "ascii", minLength: 1, maxLength: 2048 });

/** session/error-code/format: エラーコードは1文字以上64文字以下の ASCII の文字列である */
export type ErrorCode = $.Brand<string, "ErrorCode">;
export const ErrorCode = $.stringType<ErrorCode>("ErrorCode", { charset: "ascii", minLength: 1, maxLength: 64 });

/** session/header-value/format: 応答のヘッダーの値は1文字以上256文字以下の ASCII の文字列である */
export type HeaderValue = $.Brand<string, "HeaderValue">;
export const HeaderValue = $.stringType<HeaderValue>("HeaderValue", { charset: "ascii", minLength: 1, maxLength: 256 });

/** session/grant-type/format: grant_type は256文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
export type GrantTypeParam = $.Brand<string, "GrantTypeParam">;
export const GrantTypeParam = $.stringType<GrantTypeParam>("GrantTypeParam", { charset: "ascii", maxLength: 256 });

/** session/metadata-value/format: メタデータの値は1文字以上64文字以下の ASCII の文字列である */
export type MetadataValue = $.Brand<string, "MetadataValue">;
export const MetadataValue = $.stringType<MetadataValue>("MetadataValue", { charset: "ascii", minLength: 1, maxLength: 64 });

export type TokenError = "InvalidRequest" | "InvalidClient" | "InvalidGrant" | "UnsupportedGrantType";
export const TokenError = {
  InvalidRequest: "InvalidRequest",
  InvalidClient: "InvalidClient",
  InvalidGrant: "InvalidGrant",
  UnsupportedGrantType: "UnsupportedGrantType"
} as const;

export type AuthorizationResult =
  | { readonly kind: "CodeIssued"; readonly value: AuthorizationCode }
  | { readonly kind: "ErrorReturned"; readonly value: ErrorCode };
export const AuthorizationResult = {
  CodeIssued: (value: AuthorizationCode): AuthorizationResult => ({ kind: "CodeIssued", value }),
  ErrorReturned: (value: ErrorCode): AuthorizationResult => ({ kind: "ErrorReturned", value }),
};

export type AuthorizationRedirect = $.Brand<{
  readonly status: $.Int;
  readonly destination: RedirectUri;
  readonly result: AuthorizationResult;
  readonly clientState: $.Option<ClientState>;
  readonly issuer: ServerUri;
}, "AuthorizationRedirect">;
export const AuthorizationRedirect = {
  of: (fields: $.Fields<AuthorizationRedirect>): AuthorizationRedirect =>
    ({
      status: fields.status,
      destination: fields.destination,
      result: fields.result,
      clientState: fields.clientState,
      issuer: fields.issuer
    } as AuthorizationRedirect),
};

export type ErrorPage = $.Brand<{
  readonly status: $.Int;
  readonly reason: PageReason;
}, "ErrorPage">;
export const ErrorPage = {
  of: (fields: $.Fields<ErrorPage>): ErrorPage =>
    ({ status: fields.status, reason: fields.reason } as ErrorPage),
};

export type UnverifiedDestination = $.Brand<{
  readonly client: ClientId;
  readonly redirectUri: RedirectUri;
}, "UnverifiedDestination">;
export const UnverifiedDestination = {
  of: (fields: $.Fields<UnverifiedDestination>): UnverifiedDestination =>
    ({ client: fields.client, redirectUri: fields.redirectUri } as UnverifiedDestination),
};

export type TokenParams = $.Brand<{
  readonly malformed: boolean;
  readonly grantType: GrantTypeParam;
  readonly code: $.Option<AuthorizationCode>;
  readonly redirectUri: $.Option<RedirectUri>;
  readonly verifier: $.Option<CodeVerifier>;
  readonly client: $.Option<ClientId>;
  readonly header: HeaderCredentials;
  readonly bodySecret: BodySecret;
}, "TokenParams">;
export const TokenParams = {
  of: (fields: $.Fields<TokenParams>): TokenParams =>
    ({
      malformed: fields.malformed,
      grantType: fields.grantType,
      code: fields.code,
      redirectUri: fields.redirectUri,
      verifier: fields.verifier,
      client: fields.client,
      header: fields.header,
      bodySecret: fields.bodySecret
    } as TokenParams),
};

export type TokenRequest = $.Brand<{
  readonly code: CodeId;
  readonly input: ExchangeInput;
}, "TokenRequest">;
export const TokenRequest = {
  of: (fields: $.Fields<TokenRequest>): TokenRequest =>
    ({ code: fields.code, input: fields.input } as TokenRequest),
};

export type TokenResponse = $.Brand<{
  readonly status: $.Int;
  readonly accessToken: AccessToken;
  readonly tokenType: HeaderValue;
  readonly expiresIn: $.Int;
  readonly scope: GrantedScope;
  readonly cacheControl: HeaderValue;
  readonly pragma: HeaderValue;
}, "TokenResponse">;
export const TokenResponse = {
  of: (fields: $.Fields<TokenResponse>): TokenResponse =>
    ({
      status: fields.status,
      accessToken: fields.accessToken,
      tokenType: fields.tokenType,
      expiresIn: fields.expiresIn,
      scope: fields.scope,
      cacheControl: fields.cacheControl,
      pragma: fields.pragma
    } as TokenResponse),
};

export type TokenErrorResponse = $.Brand<{
  readonly status: $.Int;
  readonly error: ErrorCode;
  readonly challenge: $.Option<HeaderValue>;
  readonly cacheControl: HeaderValue;
  readonly pragma: HeaderValue;
}, "TokenErrorResponse">;
export const TokenErrorResponse = {
  of: (fields: $.Fields<TokenErrorResponse>): TokenErrorResponse =>
    ({
      status: fields.status,
      error: fields.error,
      challenge: fields.challenge,
      cacheControl: fields.cacheControl,
      pragma: fields.pragma
    } as TokenErrorResponse),
};

export type Endpoints = $.Brand<{
  readonly authorization: ServerUri;
  readonly token: ServerUri;
  readonly userInfo: ServerUri;
  readonly jwks: ServerUri;
}, "Endpoints">;
export const Endpoints = {
  of: (fields: $.Fields<Endpoints>): Endpoints =>
    ({
      authorization: fields.authorization,
      token: fields.token,
      userInfo: fields.userInfo,
      jwks: fields.jwks
    } as Endpoints),
};

export type ProviderMetadata = $.Brand<{
  readonly issuer: ServerUri;
  readonly authorizationEndpoint: ServerUri;
  readonly tokenEndpoint: ServerUri;
  readonly userinfoEndpoint: ServerUri;
  readonly jwksUri: ServerUri;
  readonly scopesSupported: $.ValueSet<ScopeToken>;
  readonly claimsSupported: $.ValueSet<ClaimName>;
  readonly responseTypesSupported: $.ValueSet<ResponseTypeParam>;
  readonly responseModesSupported: $.ValueSet<MetadataValue>;
  readonly grantTypesSupported: $.ValueSet<GrantTypeParam>;
  readonly subjectTypesSupported: $.ValueSet<MetadataValue>;
  readonly idTokenSigningAlgValuesSupported: $.ValueSet<MetadataValue>;
  readonly tokenEndpointAuthMethodsSupported: $.ValueSet<MetadataValue>;
  readonly codeChallengeMethodsSupported: $.ValueSet<ChallengeMethodParam>;
  readonly promptValuesSupported: $.ValueSet<MetadataValue>;
  readonly requestParameterSupported: boolean;
  readonly requestUriParameterSupported: boolean;
  readonly authorizationResponseIssParameterSupported: boolean;
  readonly clientIdMetadataDocumentSupported: boolean;
  readonly acrValuesSupported: $.Option<$.ValueSet<AcrValue>>;
}, "ProviderMetadata">;
export const ProviderMetadata = {
  of: (fields: $.Fields<ProviderMetadata>): ProviderMetadata =>
    ({
      issuer: fields.issuer,
      authorizationEndpoint: fields.authorizationEndpoint,
      tokenEndpoint: fields.tokenEndpoint,
      userinfoEndpoint: fields.userinfoEndpoint,
      jwksUri: fields.jwksUri,
      scopesSupported: fields.scopesSupported,
      claimsSupported: fields.claimsSupported,
      responseTypesSupported: fields.responseTypesSupported,
      responseModesSupported: fields.responseModesSupported,
      grantTypesSupported: fields.grantTypesSupported,
      subjectTypesSupported: fields.subjectTypesSupported,
      idTokenSigningAlgValuesSupported: fields.idTokenSigningAlgValuesSupported,
      tokenEndpointAuthMethodsSupported: fields.tokenEndpointAuthMethodsSupported,
      codeChallengeMethodsSupported: fields.codeChallengeMethodsSupported,
      promptValuesSupported: fields.promptValuesSupported,
      requestParameterSupported: fields.requestParameterSupported,
      requestUriParameterSupported: fields.requestUriParameterSupported,
      authorizationResponseIssParameterSupported: fields.authorizationResponseIssParameterSupported,
      clientIdMetadataDocumentSupported: fields.clientIdMetadataDocumentSupported,
      acrValuesSupported: fields.acrValuesSupported
    } as ProviderMetadata),
};

/** session/authorization-code/format: 認可コードは、256ビットの値を base64url で表した43文字である */
export type AuthorizationCode = $.Brand<$.Secret, "AuthorizationCode">;
export const AuthorizationCode = $.secretType<AuthorizationCode>("AuthorizationCode", { charset: "base64url", minLength: 43, maxLength: 43 });

/** session/access-token/format: アクセストークンは、256ビットの値を base64url で表した43文字である */
export type AccessToken = $.Brand<$.Secret, "AccessToken">;
export const AccessToken = $.secretType<AccessToken>("AccessToken", { charset: "base64url", minLength: 43, maxLength: 43 });

/** session/browser-secret/format: ブラウザを識別する Cookie の値は、256ビットの値を base64url で表した43文字である */
export type BrowserSecret = $.Brand<$.Secret, "BrowserSecret">;
export const BrowserSecret = $.secretType<BrowserSecret>("BrowserSecret", { charset: "base64url", minLength: 43, maxLength: 43 });

/** session/request-secret/format: 認可リクエストごとの Cookie の値は、256ビットの値を base64url で表した43文字である */
export type RequestSecret = $.Brand<$.Secret, "RequestSecret">;
export const RequestSecret = $.secretType<RequestSecret>("RequestSecret", { charset: "base64url", minLength: 43, maxLength: 43 });

/** session/secret-digest/format: client_secret のダイジェストは、SHA-256 の base64url で43文字である */
export type SecretDigest = $.Brand<string, "SecretDigest">;
export const SecretDigest = $.stringType<SecretDigest>("SecretDigest", { charset: "base64url", minLength: 43, maxLength: 43 });

/** session/claim-name/format: クレームの名前は1文字以上64文字以下の ASCII の文字列である */
export type ClaimName = $.Brand<string, "ClaimName">;
export const ClaimName = $.stringType<ClaimName>("ClaimName", { charset: "ascii", minLength: 1, maxLength: 64 });

export type PageReason =
  "UnknownClient"
  | "MismatchedRedirectUri"
  | "ClientDocumentUnavailable"
  | "ClientDocumentRejected"
  | "UntrustedDestination"
  | "AlreadyCompleted"
  | "UnknownRequest";
export const PageReason = {
  UnknownClient: "UnknownClient",
  MismatchedRedirectUri: "MismatchedRedirectUri",
  ClientDocumentUnavailable: "ClientDocumentUnavailable",
  ClientDocumentRejected: "ClientDocumentRejected",
  UntrustedDestination: "UntrustedDestination",
  AlreadyCompleted: "AlreadyCompleted",
  UnknownRequest: "UnknownRequest"
} as const;

export type ConsentScreen = $.Brand<{
  readonly account: $.Option<AccountId>;
  readonly scopes: $.ValueSet<Scope>;
}, "ConsentScreen">;
export const ConsentScreen = {
  of: (fields: $.Fields<ConsentScreen>): ConsentScreen =>
    ({ account: fields.account, scopes: fields.scopes } as ConsentScreen),
};

export type LoginTarget =
  | { readonly kind: "AnyAccount" }
  | { readonly kind: "Suggested"; readonly value: AccountId }
  | { readonly kind: "Required"; readonly value: AccountId };
export const LoginTarget = {
  AnyAccount: { kind: "AnyAccount" } as LoginTarget,
  Suggested: (value: AccountId): LoginTarget => ({ kind: "Suggested", value }),
  Required: (value: AccountId): LoginTarget => ({ kind: "Required", value }),
};

export type Screen =
  | { readonly kind: "Create" }
  | { readonly kind: "SelectAccount"; readonly value: $.ValueSet<AccountId> }
  | { readonly kind: "Login"; readonly value: LoginTarget }
  | { readonly kind: "Consent"; readonly value: ConsentScreen };
export const Screen = {
  Create: { kind: "Create" } as Screen,
  SelectAccount: (value: $.ValueSet<AccountId>): Screen => ({ kind: "SelectAccount", value }),
  Login: (value: LoginTarget): Screen => ({ kind: "Login", value }),
  Consent: (value: ConsentScreen): Screen => ({ kind: "Consent", value }),
};

export type InteractionPage = $.Brand<{
  readonly status: $.Int;
  readonly client: ClientId;
  readonly discovered: $.Option<ClientPresentation>;
  readonly screen: Screen;
  readonly refusal: $.Option<Refusal>;
}, "InteractionPage">;
export const InteractionPage = {
  of: (fields: $.Fields<InteractionPage>): InteractionPage =>
    ({
      status: fields.status,
      client: fields.client,
      discovered: fields.discovered,
      screen: fields.screen,
      refusal: fields.refusal
    } as InteractionPage),
};

export type CompletionPage = $.Brand<{
  readonly discovered: $.Option<ClientPresentation>;
}, "CompletionPage">;
export const CompletionPage = {
  of: (fields: $.Fields<CompletionPage>): CompletionPage =>
    ({ discovered: fields.discovered } as CompletionPage),
};

export type AuthorizationResponse =
  | { readonly kind: "Interact"; readonly value: InteractionPage }
  | { readonly kind: "Complete"; readonly value: CompletionPage }
  | { readonly kind: "Redirect"; readonly value: AuthorizationRedirect }
  | { readonly kind: "ShowError"; readonly value: ErrorPage };
export const AuthorizationResponse = {
  Interact: (value: InteractionPage): AuthorizationResponse => ({ kind: "Interact", value }),
  Complete: (value: CompletionPage): AuthorizationResponse => ({ kind: "Complete", value }),
  Redirect: (value: AuthorizationRedirect): AuthorizationResponse => ({ kind: "Redirect", value }),
  ShowError: (value: ErrorPage): AuthorizationResponse => ({ kind: "ShowError", value }),
};

export type RequestCookie = $.Brand<{
  readonly secret: RequestSecret;
  readonly maxAge: $.Int;
}, "RequestCookie">;
export const RequestCookie = {
  of: (fields: $.Fields<RequestCookie>): RequestCookie =>
    ({ secret: fields.secret, maxAge: fields.maxAge } as RequestCookie),
};

export type RequestCookieRetention = $.Brand<{
  readonly candidates: $.ValueSet<RequestId>;
  readonly droppedUntil: $.Option<$.Int>;
}, "RequestCookieRetention">;
export const RequestCookieRetention = {
  of: (fields: $.Fields<RequestCookieRetention>): RequestCookieRetention =>
    ({ candidates: fields.candidates, droppedUntil: fields.droppedUntil } as RequestCookieRetention),
};

export type StartResponse = $.Brand<{
  readonly page: AuthorizationResponse;
  readonly requestCookie: $.Option<RequestCookie>;
  readonly removedCookies: $.ValueSet<RequestId>;
}, "StartResponse">;
export const StartResponse = {
  of: (fields: $.Fields<StartResponse>): StartResponse =>
    ({
      page: fields.page,
      requestCookie: fields.requestCookie,
      removedCookies: fields.removedCookies
    } as StartResponse),
};

export type SignInResponse = $.Brand<{
  readonly page: AuthorizationResponse;
  readonly loginCookie: $.Option<BrowserSecret>;
}, "SignInResponse">;
export const SignInResponse = {
  of: (fields: $.Fields<SignInResponse>): SignInResponse =>
    ({ page: fields.page, loginCookie: fields.loginCookie } as SignInResponse),
};

export type AuthorizationResponseInput = $.Brand<{
  readonly request: $.Option<AuthRequest>;
  readonly presented: $.Option<RequestBindingId>;
  readonly context: Context;
  readonly now: $.Int;
  readonly issued: $.Option<AuthorizationCode>;
  readonly refusal: $.Option<Refusal>;
}, "AuthorizationResponseInput">;
export const AuthorizationResponseInput = {
  of: (fields: $.Fields<AuthorizationResponseInput>): AuthorizationResponseInput =>
    ({
      request: fields.request,
      presented: fields.presented,
      context: fields.context,
      now: fields.now,
      issued: fields.issued,
      refusal: fields.refusal
    } as AuthorizationResponseInput),
};

export type BearerError = "Unauthenticated" | "InvalidRequest" | "InvalidToken";
export const BearerError = {
  Unauthenticated: "Unauthenticated",
  InvalidRequest: "InvalidRequest",
  InvalidToken: "InvalidToken"
} as const;

export type PresentedToken =
  | { readonly kind: "NoToken" }
  | { readonly kind: "UnreadableToken" }
  | { readonly kind: "ReadableToken"; readonly value: AccessToken };
export const PresentedToken = {
  NoToken: { kind: "NoToken" } as PresentedToken,
  UnreadableToken: { kind: "UnreadableToken" } as PresentedToken,
  ReadableToken: (value: AccessToken): PresentedToken => ({ kind: "ReadableToken", value }),
};

export type BearerParams = $.Brand<{
  readonly malformed: boolean;
  readonly token: PresentedToken;
}, "BearerParams">;
export const BearerParams = {
  of: (fields: $.Fields<BearerParams>): BearerParams =>
    ({ malformed: fields.malformed, token: fields.token } as BearerParams),
};

/** session/claim-value/display-text: 表示用のクレームの値は1文字以上256文字以下の ASCII の文字列である */
export type DisplayText = $.Brand<string, "DisplayText">;
export const DisplayText = $.stringType<DisplayText>("DisplayText", { charset: "ascii", minLength: 1, maxLength: 256 });

/** session/claim-value/email-address: メールアドレスは1文字以上254文字以下の ASCII の文字列である */
export type EmailAddress = $.Brand<string, "EmailAddress">;
export const EmailAddress = $.stringType<EmailAddress>("EmailAddress", { charset: "ascii", minLength: 1, maxLength: 254 });

/** session/claim-value/phone-number: 電話番号は1文字以上32文字以下の ASCII の文字列である */
export type PhoneNumber = $.Brand<string, "PhoneNumber">;
export const PhoneNumber = $.stringType<PhoneNumber>("PhoneNumber", { charset: "ascii", minLength: 1, maxLength: 32 });

/** session/claim-value/birthdate: 生年月日は1文字以上10文字以下の ASCII の文字列である */
export type Birthdate = $.Brand<string, "Birthdate">;
export const Birthdate = $.stringType<Birthdate>("Birthdate", { charset: "ascii", minLength: 1, maxLength: 10 });

/** session/claim-value/time-zone: タイムゾーンは1文字以上64文字以下の ASCII の文字列である */
export type TimeZoneName = $.Brand<string, "TimeZoneName">;
export const TimeZoneName = $.stringType<TimeZoneName>("TimeZoneName", { charset: "ascii", minLength: 1, maxLength: 64 });

/** session/claim-value/language-tag: 言語は1文字以上64文字以下の ASCII の文字列である */
export type LanguageTag = $.Brand<string, "LanguageTag">;
export const LanguageTag = $.stringType<LanguageTag>("LanguageTag", { charset: "ascii", minLength: 1, maxLength: 64 });

/** session/claim-value/address-text: 住所の文字列は1文字以上1024文字以下の ASCII の文字列である */
export type AddressText = $.Brand<string, "AddressText">;
export const AddressText = $.stringType<AddressText>("AddressText", { charset: "ascii", minLength: 1, maxLength: 1024 });

/** session/claim-value/address-member-name: 住所のメンバーの名前は1文字以上64文字以下の ASCII の文字列である */
export type AddressMember = $.Brand<string, "AddressMember">;
export const AddressMember = $.stringType<AddressMember>("AddressMember", { charset: "ascii", minLength: 1, maxLength: 64 });

/** session/claim-value/web-uri: profile、picture、website のクレームの値は、スキームが http か https の絶対 URI である */
export type WebUri = $.Brand<string, "WebUri">;
export const WebUri = $.uriType<WebUri>("WebUri", { schemes: ["http","https"] });

export type ClaimValue =
  | { readonly kind: "Text"; readonly value: DisplayText }
  | { readonly kind: "Email"; readonly value: EmailAddress }
  | { readonly kind: "Phone"; readonly value: PhoneNumber }
  | { readonly kind: "Date"; readonly value: Birthdate }
  | { readonly kind: "Zone"; readonly value: TimeZoneName }
  | { readonly kind: "Language"; readonly value: LanguageTag }
  | { readonly kind: "Link"; readonly value: WebUri }
  | { readonly kind: "Verified"; readonly value: boolean }
  | { readonly kind: "Timestamp"; readonly value: $.Int }
  | { readonly kind: "Address"; readonly value: $.ValueMap<AddressMember, AddressText> };
export const ClaimValue = {
  Text: (value: DisplayText): ClaimValue => ({ kind: "Text", value }),
  Email: (value: EmailAddress): ClaimValue => ({ kind: "Email", value }),
  Phone: (value: PhoneNumber): ClaimValue => ({ kind: "Phone", value }),
  Date: (value: Birthdate): ClaimValue => ({ kind: "Date", value }),
  Zone: (value: TimeZoneName): ClaimValue => ({ kind: "Zone", value }),
  Language: (value: LanguageTag): ClaimValue => ({ kind: "Language", value }),
  Link: (value: WebUri): ClaimValue => ({ kind: "Link", value }),
  Verified: (value: boolean): ClaimValue => ({ kind: "Verified", value }),
  Timestamp: (value: $.Int): ClaimValue => ({ kind: "Timestamp", value }),
  Address: (value: $.ValueMap<AddressMember, AddressText>): ClaimValue => ({ kind: "Address", value }),
};

export type AccountEmail = $.Brand<{
  readonly address: EmailAddress;
  readonly verified: boolean;
}, "AccountEmail">;
export const AccountEmail = {
  of: (fields: $.Fields<AccountEmail>): AccountEmail =>
    ({ address: fields.address, verified: fields.verified } as AccountEmail),
};

export type AccountPhone = $.Brand<{
  readonly number: PhoneNumber;
  readonly verified: boolean;
}, "AccountPhone">;
export const AccountPhone = {
  of: (fields: $.Fields<AccountPhone>): AccountPhone =>
    ({ number: fields.number, verified: fields.verified } as AccountPhone),
};

export type PostalAddress = $.Brand<{
  readonly formatted: $.Option<AddressText>;
  readonly streetAddress: $.Option<AddressText>;
  readonly locality: $.Option<AddressText>;
  readonly region: $.Option<AddressText>;
  readonly postalCode: $.Option<AddressText>;
  readonly country: $.Option<AddressText>;
}, "PostalAddress">;
export const PostalAddress = {
  of: (fields: $.Fields<PostalAddress>): PostalAddress =>
    ({
      formatted: fields.formatted,
      streetAddress: fields.streetAddress,
      locality: fields.locality,
      region: fields.region,
      postalCode: fields.postalCode,
      country: fields.country
    } as PostalAddress),
};

export type AccountClaims = $.Brand<{
  readonly account: AccountId;
  readonly name: $.Option<DisplayText>;
  readonly givenName: $.Option<DisplayText>;
  readonly familyName: $.Option<DisplayText>;
  readonly middleName: $.Option<DisplayText>;
  readonly nickname: $.Option<DisplayText>;
  readonly preferredUsername: $.Option<DisplayText>;
  readonly profile: $.Option<WebUri>;
  readonly picture: $.Option<WebUri>;
  readonly website: $.Option<WebUri>;
  readonly gender: $.Option<DisplayText>;
  readonly birthdate: $.Option<Birthdate>;
  readonly zoneinfo: $.Option<TimeZoneName>;
  readonly locale: $.Option<LanguageTag>;
  readonly updatedAt: $.Option<$.Int>;
  readonly email: $.Option<AccountEmail>;
  readonly phone: $.Option<AccountPhone>;
  readonly address: $.Option<PostalAddress>;
}, "AccountClaims">;
export const AccountClaims = {
  of: (fields: $.Fields<AccountClaims>): AccountClaims =>
    ({
      account: fields.account,
      name: fields.name,
      givenName: fields.givenName,
      familyName: fields.familyName,
      middleName: fields.middleName,
      nickname: fields.nickname,
      preferredUsername: fields.preferredUsername,
      profile: fields.profile,
      picture: fields.picture,
      website: fields.website,
      gender: fields.gender,
      birthdate: fields.birthdate,
      zoneinfo: fields.zoneinfo,
      locale: fields.locale,
      updatedAt: fields.updatedAt,
      email: fields.email,
      phone: fields.phone,
      address: fields.address
    } as AccountClaims),
};

export type UserInfo = $.Brand<{
  readonly status: $.Int;
  readonly subject: AccountId;
  readonly claims: $.ValueMap<ClaimName, ClaimValue>;
  readonly cacheControl: HeaderValue;
}, "UserInfo">;
export const UserInfo = {
  of: (fields: $.Fields<UserInfo>): UserInfo =>
    ({
      status: fields.status,
      subject: fields.subject,
      claims: fields.claims,
      cacheControl: fields.cacheControl
    } as UserInfo),
};

export type UserInfoError =
  | { readonly kind: "Rejected"; readonly value: BearerError }
  | { readonly kind: "AccountMismatch" };
export const UserInfoError = {
  Rejected: (value: BearerError): UserInfoError => ({ kind: "Rejected", value }),
  AccountMismatch: { kind: "AccountMismatch" } as UserInfoError,
};

export type UserInfoErrorResponse = $.Brand<{
  readonly status: $.Int;
  readonly challenge: $.Option<HeaderValue>;
  readonly cacheControl: HeaderValue;
}, "UserInfoErrorResponse">;
export const UserInfoErrorResponse = {
  of: (fields: $.Fields<UserInfoErrorResponse>): UserInfoErrorResponse =>
    ({
      status: fields.status,
      challenge: fields.challenge,
      cacheControl: fields.cacheControl
    } as UserInfoErrorResponse),
};

export type BearerErrorResponse = $.Brand<{
  readonly status: $.Int;
  readonly challenge: HeaderValue;
  readonly cacheControl: HeaderValue;
}, "BearerErrorResponse">;
export const BearerErrorResponse = {
  of: (fields: $.Fields<BearerErrorResponse>): BearerErrorResponse =>
    ({ status: fields.status, challenge: fields.challenge, cacheControl: fields.cacheControl } as BearerErrorResponse),
};

export type RegistrationRule =
  "RedirectUrisPresent"
  | "NativePublicClient"
  | "UriInterpretable"
  | "NoFragment"
  | "NoUserinfo"
  | "WebNoHttp"
  | "WebNoCustomScheme"
  | "NativeHttpLoopbackOnly"
  | "NativeSchemeHasPeriod"
  | "NativeLocalhostWarned"
  | "ScopesIncludeOpenid";
export const RegistrationRule = {
  RedirectUrisPresent: "RedirectUrisPresent",
  NativePublicClient: "NativePublicClient",
  UriInterpretable: "UriInterpretable",
  NoFragment: "NoFragment",
  NoUserinfo: "NoUserinfo",
  WebNoHttp: "WebNoHttp",
  WebNoCustomScheme: "WebNoCustomScheme",
  NativeHttpLoopbackOnly: "NativeHttpLoopbackOnly",
  NativeSchemeHasPeriod: "NativeSchemeHasPeriod",
  NativeLocalhostWarned: "NativeLocalhostWarned",
  ScopesIncludeOpenid: "ScopesIncludeOpenid"
} as const;

export type RegistrationFindings = $.Brand<{
  readonly violations: $.ValueSet<RegistrationRule>;
  readonly warnings: $.ValueSet<RegistrationRule>;
  readonly unevaluated: $.ValueSet<RegistrationRule>;
}, "RegistrationFindings">;
export const RegistrationFindings = {
  of: (fields: $.Fields<RegistrationFindings>): RegistrationFindings =>
    ({
      violations: fields.violations,
      warnings: fields.warnings,
      unevaluated: fields.unevaluated
    } as RegistrationFindings),
};

/** session/acr-value/format: 認証の水準を表す値は、スキームを持つ URI である */
export type AcrValue = $.Brand<string, "AcrValue">;
export const AcrValue = $.uriType<AcrValue>("AcrValue", {});

export type AuthenticationContext = $.Brand<{
  readonly value: AcrValue;
  readonly satisfiedByLoginsAfter: $.Int;
}, "AuthenticationContext">;
export const AuthenticationContext = {
  of: (fields: $.Fields<AuthenticationContext>): AuthenticationContext =>
    ({ value: fields.value, satisfiedByLoginsAfter: fields.satisfiedByLoginsAfter } as AuthenticationContext),
};

/** session/uri-parts/path-segment: パスを区切った要素は ASCII の文字列である */
export type PathSegment = $.Brand<string, "PathSegment">;
export const PathSegment = $.stringType<PathSegment>("PathSegment", { charset: "ascii" });

export type DocumentCredential = "ClientSecret" | "ClientSecretExpiresAt" | "PrivateKey" | "Jwks" | "JwksUri";
export const DocumentCredential = {
  ClientSecret: "ClientSecret",
  ClientSecretExpiresAt: "ClientSecretExpiresAt",
  PrivateKey: "PrivateKey",
  Jwks: "Jwks",
  JwksUri: "JwksUri"
} as const;

export type DocumentAuthMethod = $.Brand<string, "DocumentAuthMethod">;
export const DocumentAuthMethod = $.idType<DocumentAuthMethod>("DocumentAuthMethod");

export type DocumentGrantType = $.Brand<string, "DocumentGrantType">;
export const DocumentGrantType = $.idType<DocumentGrantType>("DocumentGrantType");

export type DocumentResponseType = $.Brand<string, "DocumentResponseType">;
export const DocumentResponseType = $.idType<DocumentResponseType>("DocumentResponseType");

export type ClientDocument = $.Brand<{
  readonly clientId: $.Option<ClientId>;
  readonly redirectUris: $.ValueSet<RedirectUri>;
  readonly applicationType: $.Option<ApplicationType>;
  readonly authMethods: $.Option<$.ValueSet<DocumentAuthMethod>>;
  readonly authMethod: $.Option<DocumentAuthMethod>;
  readonly grantTypes: $.Option<$.ValueSet<DocumentGrantType>>;
  readonly responseTypes: $.Option<$.ValueSet<DocumentResponseType>>;
  readonly credentials: $.ValueSet<DocumentCredential>;
}, "ClientDocument">;
export const ClientDocument = {
  of: (fields: $.Fields<ClientDocument>): ClientDocument =>
    ({
      clientId: fields.clientId,
      redirectUris: fields.redirectUris,
      applicationType: fields.applicationType,
      authMethods: fields.authMethods,
      authMethod: fields.authMethod,
      grantTypes: fields.grantTypes,
      responseTypes: fields.responseTypes,
      credentials: fields.credentials
    } as ClientDocument),
};

export type DocumentResponse = $.Brand<{
  readonly status: $.Int;
  readonly document: $.Option<ClientDocument>;
}, "DocumentResponse">;
export const DocumentResponse = {
  of: (fields: $.Fields<DocumentResponse>): DocumentResponse =>
    ({ status: fields.status, document: fields.document } as DocumentResponse),
};

export type DocumentFailure =
  | { readonly kind: "InvalidClientIdentifier" }
  | { readonly kind: "UnexpectedStatus" }
  | { readonly kind: "UnreadableDocument" }
  | { readonly kind: "ClientIdMismatch" }
  | { readonly kind: "SharedSecretIncluded" }
  | { readonly kind: "PrivateKeyIncluded" }
  | { readonly kind: "BothKeySourcesIncluded" }
  | { readonly kind: "SharedSecretMethod" }
  | { readonly kind: "MethodNotListed" }
  | { readonly kind: "NoSupportedMethod" }
  | { readonly kind: "NoSupportedGrantType" }
  | { readonly kind: "NoSupportedResponseType" }
  | { readonly kind: "AmbiguousRedirectAddress" }
  | { readonly kind: "RegistrationRejected"; readonly value: $.ValueSet<RegistrationRule> };
export const DocumentFailure = {
  InvalidClientIdentifier: { kind: "InvalidClientIdentifier" } as DocumentFailure,
  UnexpectedStatus: { kind: "UnexpectedStatus" } as DocumentFailure,
  UnreadableDocument: { kind: "UnreadableDocument" } as DocumentFailure,
  ClientIdMismatch: { kind: "ClientIdMismatch" } as DocumentFailure,
  SharedSecretIncluded: { kind: "SharedSecretIncluded" } as DocumentFailure,
  PrivateKeyIncluded: { kind: "PrivateKeyIncluded" } as DocumentFailure,
  BothKeySourcesIncluded: { kind: "BothKeySourcesIncluded" } as DocumentFailure,
  SharedSecretMethod: { kind: "SharedSecretMethod" } as DocumentFailure,
  MethodNotListed: { kind: "MethodNotListed" } as DocumentFailure,
  NoSupportedMethod: { kind: "NoSupportedMethod" } as DocumentFailure,
  NoSupportedGrantType: { kind: "NoSupportedGrantType" } as DocumentFailure,
  NoSupportedResponseType: { kind: "NoSupportedResponseType" } as DocumentFailure,
  AmbiguousRedirectAddress: { kind: "AmbiguousRedirectAddress" } as DocumentFailure,
  RegistrationRejected: (value: $.ValueSet<RegistrationRule>): DocumentFailure => ({ kind: "RegistrationRejected", value }),
};

export type ClientIdMetadataDocuments = "Disabled" | "Enabled";
export const ClientIdMetadataDocuments = { Disabled: "Disabled", Enabled: "Enabled" } as const;

export type ClientPresentation = $.Brand<{
  readonly host: UriHost;
  readonly port: $.Option<UriPort>;
  readonly redirectHost: UriHost;
  readonly redirectPort: $.Option<UriPort>;
  readonly redirectScheme: UriScheme;
  readonly mayReachLocalApp: boolean;
}, "ClientPresentation">;
export const ClientPresentation = {
  of: (fields: $.Fields<ClientPresentation>): ClientPresentation =>
    ({
      host: fields.host,
      port: fields.port,
      redirectHost: fields.redirectHost,
      redirectPort: fields.redirectPort,
      redirectScheme: fields.redirectScheme,
      mayReachLocalApp: fields.mayReachLocalApp
    } as ClientPresentation),
};

export type SessionState = $.Brand<{
  readonly accounts: $.ValueSet<AccountId>;
  readonly sessions: $.ValueMap<BrowserId, $.ValueMap<AccountId, $.Int>>;
  readonly consents: $.ValueSet<Consent>;
  readonly requests: $.ValueMap<RequestId, AuthRequest>;
  readonly codes: $.ValueMap<CodeId, Code>;
  readonly tokens: $.ValueMap<TokenId, Token>;
  readonly clock: $.Int;
  readonly settings: OpSettings;
}, "SessionState">;
export const SessionState = {
  of: (fields: $.Fields<SessionState>): SessionState =>
    ({
      accounts: fields.accounts,
      sessions: fields.sessions,
      consents: fields.consents,
      requests: fields.requests,
      codes: fields.codes,
      tokens: fields.tokens,
      clock: fields.clock,
      settings: fields.settings
    } as SessionState),
};

export type StartRequestActionInput = $.Brand<{
  readonly rid: RequestId;
  readonly browser: BrowserId;
  readonly requestCookies: $.ValueMap<RequestId, $.Option<RequestBindingId>>;
  readonly client: ClientId;
  readonly uri: RedirectUri;
  readonly raw: PromptParam;
  readonly maxAge: $.Option<Duration>;
  readonly hint: $.Option<AccountId>;
  readonly challenge: $.Option<CodeChallenge>;
  readonly nonce: $.Option<Nonce>;
  readonly clientState: $.Option<ClientState>;
  readonly challengeMethod: ChallengeMethodParam;
  readonly responseType: ResponseTypeParam;
  readonly scope: ScopeParam;
  readonly requestObject: RequestObjectUse;
  readonly malformed: boolean;
  readonly document: $.Option<DocumentResponse>;
  readonly authorizationCode: AuthorizationCode;
  readonly requestSecret: RequestSecret;
}, "StartRequestActionInput">;
export const StartRequestActionInput = {
  of: (fields: $.Fields<StartRequestActionInput>): StartRequestActionInput =>
    ({
      rid: fields.rid,
      browser: fields.browser,
      requestCookies: fields.requestCookies,
      client: fields.client,
      uri: fields.uri,
      raw: fields.raw,
      maxAge: fields.maxAge,
      hint: fields.hint,
      challenge: fields.challenge,
      nonce: fields.nonce,
      clientState: fields.clientState,
      challengeMethod: fields.challengeMethod,
      responseType: fields.responseType,
      scope: fields.scope,
      requestObject: fields.requestObject,
      malformed: fields.malformed,
      document: fields.document,
      authorizationCode: fields.authorizationCode,
      requestSecret: fields.requestSecret
    } as StartRequestActionInput),
};

export type StartRequestActionApplied = $.Brand<{
  readonly state: SessionState;
  readonly response: StartResponse;
}, "StartRequestActionApplied">;
export const StartRequestActionApplied = {
  of: (fields: $.Fields<StartRequestActionApplied>): StartRequestActionApplied =>
    ({ state: fields.state, response: fields.response } as StartRequestActionApplied),
};

export type StartRequestActionOutcome =
  | { readonly kind: "Applied"; readonly value: StartRequestActionApplied }
  | { readonly kind: "NotApplicable"; readonly value: StartResponse };
export const StartRequestActionOutcome = {
  Applied: (value: StartRequestActionApplied): StartRequestActionOutcome => ({ kind: "Applied", value }),
  NotApplicable: (value: StartResponse): StartRequestActionOutcome => ({ kind: "NotApplicable", value }),
};

export type SelectAccountActionInput = $.Brand<{
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: $.Option<RequestBindingId>;
  readonly account: AccountId;
}, "SelectAccountActionInput">;
export const SelectAccountActionInput = {
  of: (fields: $.Fields<SelectAccountActionInput>): SelectAccountActionInput =>
    ({
      rid: fields.rid,
      actor: fields.actor,
      presented: fields.presented,
      account: fields.account
    } as SelectAccountActionInput),
};

export type SelectAccountActionApplied = $.Brand<{
  readonly state: SessionState;
  readonly response: AuthorizationResponse;
}, "SelectAccountActionApplied">;
export const SelectAccountActionApplied = {
  of: (fields: $.Fields<SelectAccountActionApplied>): SelectAccountActionApplied =>
    ({ state: fields.state, response: fields.response } as SelectAccountActionApplied),
};

export type SelectAccountActionRefused = $.Brand<{
  readonly error: Refusal;
  readonly response: AuthorizationResponse;
}, "SelectAccountActionRefused">;
export const SelectAccountActionRefused = {
  of: (fields: $.Fields<SelectAccountActionRefused>): SelectAccountActionRefused =>
    ({ error: fields.error, response: fields.response } as SelectAccountActionRefused),
};

export type SelectAccountActionOutcome =
  | { readonly kind: "Applied"; readonly value: SelectAccountActionApplied }
  | { readonly kind: "Refused"; readonly value: SelectAccountActionRefused }
  | { readonly kind: "NotApplicable"; readonly value: AuthorizationResponse };
export const SelectAccountActionOutcome = {
  Applied: (value: SelectAccountActionApplied): SelectAccountActionOutcome => ({ kind: "Applied", value }),
  Refused: (value: SelectAccountActionRefused): SelectAccountActionOutcome => ({ kind: "Refused", value }),
  NotApplicable: (value: AuthorizationResponse): SelectAccountActionOutcome => ({ kind: "NotApplicable", value }),
};

export type LoginActionInput = $.Brand<{
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: $.Option<RequestBindingId>;
  readonly account: AccountId;
  readonly browserSecret: BrowserSecret;
}, "LoginActionInput">;
export const LoginActionInput = {
  of: (fields: $.Fields<LoginActionInput>): LoginActionInput =>
    ({
      rid: fields.rid,
      actor: fields.actor,
      presented: fields.presented,
      account: fields.account,
      browserSecret: fields.browserSecret
    } as LoginActionInput),
};

export type LoginActionApplied = $.Brand<{
  readonly state: SessionState;
  readonly response: SignInResponse;
}, "LoginActionApplied">;
export const LoginActionApplied = {
  of: (fields: $.Fields<LoginActionApplied>): LoginActionApplied =>
    ({ state: fields.state, response: fields.response } as LoginActionApplied),
};

export type LoginActionRefused = $.Brand<{
  readonly error: Refusal;
  readonly response: SignInResponse;
}, "LoginActionRefused">;
export const LoginActionRefused = {
  of: (fields: $.Fields<LoginActionRefused>): LoginActionRefused =>
    ({ error: fields.error, response: fields.response } as LoginActionRefused),
};

export type LoginActionOutcome =
  | { readonly kind: "Applied"; readonly value: LoginActionApplied }
  | { readonly kind: "Refused"; readonly value: LoginActionRefused }
  | { readonly kind: "NotApplicable"; readonly value: SignInResponse };
export const LoginActionOutcome = {
  Applied: (value: LoginActionApplied): LoginActionOutcome => ({ kind: "Applied", value }),
  Refused: (value: LoginActionRefused): LoginActionOutcome => ({ kind: "Refused", value }),
  NotApplicable: (value: SignInResponse): LoginActionOutcome => ({ kind: "NotApplicable", value }),
};

export type ConsentActionInput = $.Brand<{
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: $.Option<RequestBindingId>;
  readonly account: AccountId;
}, "ConsentActionInput">;
export const ConsentActionInput = {
  of: (fields: $.Fields<ConsentActionInput>): ConsentActionInput =>
    ({
      rid: fields.rid,
      actor: fields.actor,
      presented: fields.presented,
      account: fields.account
    } as ConsentActionInput),
};

export type ConsentActionApplied = $.Brand<{
  readonly state: SessionState;
  readonly response: AuthorizationResponse;
}, "ConsentActionApplied">;
export const ConsentActionApplied = {
  of: (fields: $.Fields<ConsentActionApplied>): ConsentActionApplied =>
    ({ state: fields.state, response: fields.response } as ConsentActionApplied),
};

export type ConsentActionRefused = $.Brand<{
  readonly error: Refusal;
  readonly response: AuthorizationResponse;
}, "ConsentActionRefused">;
export const ConsentActionRefused = {
  of: (fields: $.Fields<ConsentActionRefused>): ConsentActionRefused =>
    ({ error: fields.error, response: fields.response } as ConsentActionRefused),
};

export type ConsentActionOutcome =
  | { readonly kind: "Applied"; readonly value: ConsentActionApplied }
  | { readonly kind: "Refused"; readonly value: ConsentActionRefused }
  | { readonly kind: "NotApplicable"; readonly value: AuthorizationResponse };
export const ConsentActionOutcome = {
  Applied: (value: ConsentActionApplied): ConsentActionOutcome => ({ kind: "Applied", value }),
  Refused: (value: ConsentActionRefused): ConsentActionOutcome => ({ kind: "Refused", value }),
  NotApplicable: (value: AuthorizationResponse): ConsentActionOutcome => ({ kind: "NotApplicable", value }),
};

export type RegisterActionInput = $.Brand<{
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: $.Option<RequestBindingId>;
  readonly account: AccountId;
  readonly browserSecret: BrowserSecret;
}, "RegisterActionInput">;
export const RegisterActionInput = {
  of: (fields: $.Fields<RegisterActionInput>): RegisterActionInput =>
    ({
      rid: fields.rid,
      actor: fields.actor,
      presented: fields.presented,
      account: fields.account,
      browserSecret: fields.browserSecret
    } as RegisterActionInput),
};

export type RegisterActionApplied = $.Brand<{
  readonly state: SessionState;
  readonly response: SignInResponse;
}, "RegisterActionApplied">;
export const RegisterActionApplied = {
  of: (fields: $.Fields<RegisterActionApplied>): RegisterActionApplied =>
    ({ state: fields.state, response: fields.response } as RegisterActionApplied),
};

export type RegisterActionRefused = $.Brand<{
  readonly error: Refusal;
  readonly response: SignInResponse;
}, "RegisterActionRefused">;
export const RegisterActionRefused = {
  of: (fields: $.Fields<RegisterActionRefused>): RegisterActionRefused =>
    ({ error: fields.error, response: fields.response } as RegisterActionRefused),
};

export type RegisterActionOutcome =
  | { readonly kind: "Applied"; readonly value: RegisterActionApplied }
  | { readonly kind: "Refused"; readonly value: RegisterActionRefused }
  | { readonly kind: "NotApplicable"; readonly value: SignInResponse };
export const RegisterActionOutcome = {
  Applied: (value: RegisterActionApplied): RegisterActionOutcome => ({ kind: "Applied", value }),
  Refused: (value: RegisterActionRefused): RegisterActionOutcome => ({ kind: "Refused", value }),
  NotApplicable: (value: SignInResponse): RegisterActionOutcome => ({ kind: "NotApplicable", value }),
};

export type CancelActionInput = $.Brand<{
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: $.Option<RequestBindingId>;
}, "CancelActionInput">;
export const CancelActionInput = {
  of: (fields: $.Fields<CancelActionInput>): CancelActionInput =>
    ({ rid: fields.rid, actor: fields.actor, presented: fields.presented } as CancelActionInput),
};

export type CancelActionApplied = $.Brand<{
  readonly state: SessionState;
  readonly response: AuthorizationResponse;
}, "CancelActionApplied">;
export const CancelActionApplied = {
  of: (fields: $.Fields<CancelActionApplied>): CancelActionApplied =>
    ({ state: fields.state, response: fields.response } as CancelActionApplied),
};

export type CancelActionRefused = $.Brand<{
  readonly error: Refusal;
  readonly response: AuthorizationResponse;
}, "CancelActionRefused">;
export const CancelActionRefused = {
  of: (fields: $.Fields<CancelActionRefused>): CancelActionRefused =>
    ({ error: fields.error, response: fields.response } as CancelActionRefused),
};

export type CancelActionOutcome =
  | { readonly kind: "Applied"; readonly value: CancelActionApplied }
  | { readonly kind: "Refused"; readonly value: CancelActionRefused }
  | { readonly kind: "NotApplicable"; readonly value: AuthorizationResponse };
export const CancelActionOutcome = {
  Applied: (value: CancelActionApplied): CancelActionOutcome => ({ kind: "Applied", value }),
  Refused: (value: CancelActionRefused): CancelActionOutcome => ({ kind: "Refused", value }),
  NotApplicable: (value: AuthorizationResponse): CancelActionOutcome => ({ kind: "NotApplicable", value }),
};

export type CompleteActionInput = $.Brand<{
  readonly rid: RequestId;
  readonly actor: BrowserId;
  readonly presented: $.Option<RequestBindingId>;
  readonly authorizationCode: AuthorizationCode;
}, "CompleteActionInput">;
export const CompleteActionInput = {
  of: (fields: $.Fields<CompleteActionInput>): CompleteActionInput =>
    ({
      rid: fields.rid,
      actor: fields.actor,
      presented: fields.presented,
      authorizationCode: fields.authorizationCode
    } as CompleteActionInput),
};

export type CompleteActionApplied = $.Brand<{
  readonly state: SessionState;
  readonly response: AuthorizationResponse;
}, "CompleteActionApplied">;
export const CompleteActionApplied = {
  of: (fields: $.Fields<CompleteActionApplied>): CompleteActionApplied =>
    ({ state: fields.state, response: fields.response } as CompleteActionApplied),
};

export type CompleteActionRefused = $.Brand<{
  readonly error: Refusal;
  readonly response: AuthorizationResponse;
}, "CompleteActionRefused">;
export const CompleteActionRefused = {
  of: (fields: $.Fields<CompleteActionRefused>): CompleteActionRefused =>
    ({ error: fields.error, response: fields.response } as CompleteActionRefused),
};

export type CompleteActionOutcome =
  | { readonly kind: "Applied"; readonly value: CompleteActionApplied }
  | { readonly kind: "Refused"; readonly value: CompleteActionRefused }
  | { readonly kind: "NotApplicable"; readonly value: AuthorizationResponse };
export const CompleteActionOutcome = {
  Applied: (value: CompleteActionApplied): CompleteActionOutcome => ({ kind: "Applied", value }),
  Refused: (value: CompleteActionRefused): CompleteActionOutcome => ({ kind: "Refused", value }),
  NotApplicable: (value: AuthorizationResponse): CompleteActionOutcome => ({ kind: "NotApplicable", value }),
};

export type LogoutActionInput = $.Brand<{
  readonly browser: BrowserId;
  readonly account: AccountId;
}, "LogoutActionInput">;
export const LogoutActionInput = {
  of: (fields: $.Fields<LogoutActionInput>): LogoutActionInput =>
    ({ browser: fields.browser, account: fields.account } as LogoutActionInput),
};

export type LogoutActionOutcome =
  | { readonly kind: "Applied"; readonly value: SessionState }
  | { readonly kind: "NotApplicable" };
export const LogoutActionOutcome = {
  Applied: (value: SessionState): LogoutActionOutcome => ({ kind: "Applied", value }),
  NotApplicable: { kind: "NotApplicable" } as LogoutActionOutcome,
};

export type ExchangeActionInput = $.Brand<{
  readonly codeId: CodeId;
  readonly client: ClientId;
  readonly credentials: ClientCredentials;
  readonly uri: RedirectUri;
  readonly verifier: $.Option<CodeVerifier>;
  readonly accessToken: AccessToken;
}, "ExchangeActionInput">;
export const ExchangeActionInput = {
  of: (fields: $.Fields<ExchangeActionInput>): ExchangeActionInput =>
    ({
      codeId: fields.codeId,
      client: fields.client,
      credentials: fields.credentials,
      uri: fields.uri,
      verifier: fields.verifier,
      accessToken: fields.accessToken
    } as ExchangeActionInput),
};

export type ExchangeActionFailure = $.Brand<{
  readonly state: SessionState;
  readonly error: ExchangeError;
}, "ExchangeActionFailure">;
export const ExchangeActionFailure = {
  of: (fields: $.Fields<ExchangeActionFailure>): ExchangeActionFailure =>
    ({ state: fields.state, error: fields.error } as ExchangeActionFailure),
};

export type ExchangeActionOutcome =
  | { readonly kind: "Applied"; readonly value: SessionState }
  | { readonly kind: "AppliedWithError"; readonly value: ExchangeActionFailure }
  | { readonly kind: "Refused"; readonly value: ExchangeError }
  | { readonly kind: "NotApplicable" };
export const ExchangeActionOutcome = {
  Applied: (value: SessionState): ExchangeActionOutcome => ({ kind: "Applied", value }),
  AppliedWithError: (value: ExchangeActionFailure): ExchangeActionOutcome => ({ kind: "AppliedWithError", value }),
  Refused: (value: ExchangeError): ExchangeActionOutcome => ({ kind: "Refused", value }),
  NotApplicable: { kind: "NotApplicable" } as ExchangeActionOutcome,
};

export type RuleDefinition = { readonly constraint: string; readonly title: string; readonly field: string; readonly severity: "violation" | "warning" };

export const RegistrationRuleDefinitions: Readonly<Record<RegistrationRule, RuleDefinition>> = {
  RedirectUrisPresent: {
    constraint: "session/registration/redirect-uris-present",
    title: "redirect_uri を1つ以上登録する",
    field: "redirectUris",
    severity: "violation"
  },
  NativePublicClient: {
    constraint: "session/registration/native-public-client",
    title: "ネイティブクライアントは、認証情報を登録しない",
    field: "authentication",
    severity: "violation"
  },
  UriInterpretable: {
    constraint: "session/registration/uri-interpretable",
    title: "redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ",
    field: "redirectUris",
    severity: "violation"
  },
  NoFragment: {
    constraint: "session/registration/no-fragment",
    title: "redirect_uri はフラグメントを含まない",
    field: "redirectUris",
    severity: "violation"
  },
  NoUserinfo: {
    constraint: "session/registration/no-userinfo",
    title: "redirect_uri は userinfo を含まない",
    field: "redirectUris",
    severity: "violation"
  },
  WebNoHttp: {
    constraint: "session/registration/web-no-http",
    title: "web クライアントは http の redirect_uri を登録しない",
    field: "redirectUris",
    severity: "violation"
  },
  WebNoCustomScheme: {
    constraint: "session/registration/web-no-custom-scheme",
    title: "web クライアントは独自スキームの redirect_uri を登録しない",
    field: "redirectUris",
    severity: "violation"
  },
  NativeHttpLoopbackOnly: {
    constraint: "session/registration/native-http-loopback-only",
    title: "ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る",
    field: "redirectUris",
    severity: "violation"
  },
  NativeSchemeHasPeriod: {
    constraint: "session/registration/native-scheme-has-period",
    title: "ネイティブクライアントの独自スキームは、ピリオドを含む",
    field: "redirectUris",
    severity: "violation"
  },
  NativeLocalhostWarned: {
    constraint: "session/registration/native-localhost-warned",
    title: "ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す",
    field: "redirectUris",
    severity: "warning"
  },
  ScopesIncludeOpenid: {
    constraint: "session/registration/scopes-openid",
    title: "登録する scope は openid を含む",
    field: "scopes",
    severity: "violation"
  },
};

/** session/redirect-uri/loopback-hosts: ループバックのホストは 127.0.0.1、[::1]、localhost とする */
export const loopbackHosts: $.ValueSet<UriHost> = $.ValueSet.of<UriHost>(
  "127.0.0.1" as UriHost,
  "[::1]" as UriHost,
  "localhost" as UriHost
);

/** session/request/initial-state: リクエストの開始時は操作も選択も無い状態とする */
export const initialPending: PendingState = PendingState.of({
  selected: $.none<AccountId>(),
  done: $.ValueSet.of<Operation>(),
  authenticated: $.none<Authentication>()
});

/** session/support/response-types: 対応する response_type を code だけとする */
export const supportedResponseTypes: $.ValueSet<ResponseTypeParam> = $.ValueSet.of<ResponseTypeParam>(
  "code" as ResponseTypeParam
);

/** session/support/challenge-methods: 対応する code_challenge_method を S256 だけとし、メタデータで公開する */
export const supportedChallengeMethods: $.ValueSet<ChallengeMethodParam> = $.ValueSet.of<ChallengeMethodParam>(
  "S256" as ChallengeMethodParam
);

/** session/support/scopes: 対応する scope を openid、profile、email、address、phone とし、メタデータで公開する */
export const supportedScopes: $.ValueSet<Scope> = $.ValueSet.of<Scope>(
  Scope.Openid,
  Scope.Profile,
  Scope.Email,
  Scope.Address,
  Scope.Phone
);

/** session/user-info/profile-claims: profile の scope で返してよいクレームを、Core が定める14個とする */
export const profileClaims: $.ValueSet<ClaimName> = $.ValueSet.of<ClaimName>(
  "name" as ClaimName,
  "family_name" as ClaimName,
  "given_name" as ClaimName,
  "middle_name" as ClaimName,
  "nickname" as ClaimName,
  "preferred_username" as ClaimName,
  "profile" as ClaimName,
  "picture" as ClaimName,
  "website" as ClaimName,
  "gender" as ClaimName,
  "birthdate" as ClaimName,
  "zoneinfo" as ClaimName,
  "locale" as ClaimName,
  "updated_at" as ClaimName
);

/** session/user-info/email-claims: email の scope で返してよいクレームを、email と email_verified とする */
export const emailClaims: $.ValueSet<ClaimName> = $.ValueSet.of<ClaimName>(
  "email" as ClaimName,
  "email_verified" as ClaimName
);

/** session/user-info/address-claims: address の scope で返してよいクレームを、address とする */
export const addressClaims: $.ValueSet<ClaimName> = $.ValueSet.of<ClaimName>("address" as ClaimName);

/** session/user-info/phone-claims: phone の scope で返してよいクレームを、phone_number と phone_number_verified とする */
export const phoneClaims: $.ValueSet<ClaimName> = $.ValueSet.of<ClaimName>(
  "phone_number" as ClaimName,
  "phone_number_verified" as ClaimName
);

/** session/user-info/subject-claim: scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する */
export const subjectClaims: $.ValueSet<ClaimName> = $.ValueSet.of<ClaimName>("sub" as ClaimName);

/** session/user-info/id-token-claims: ID Token に含めるクレームの名前を、メタデータで公開する */
export const idTokenClaimNames: $.ValueSet<ClaimName> = $.ValueSet.of<ClaimName>(
  "iss" as ClaimName,
  "sub" as ClaimName,
  "aud" as ClaimName,
  "exp" as ClaimName,
  "iat" as ClaimName,
  "auth_time" as ClaimName,
  "nonce" as ClaimName
);

/** session/http/redirect-status: 認可応答のリダイレクトには HTTP 303 を使う */
export const redirectStatus: $.Int = $.int(303);

/** session/http/success-status: 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う */
export const successStatus: $.Int = $.int(200);

/** session/http/bad-request-status: リダイレクトできない認可リクエストと、トークンエンドポイントのエラーには HTTP 400 を使う */
export const badRequestStatus: $.Int = $.int(400);

/** session/http/unauthorized-status: クライアントの認証の失敗には HTTP 401 を使う */
export const unauthorizedStatus: $.Int = $.int(401);

/** session/http/server-error-status: 組み込む側の不具合で応答を作れない UserInfo のリクエストには HTTP 500 を使う */
export const serverErrorStatus: $.Int = $.int(500);

/** session/http/client-challenge: 401 の応答に、Basic の WWW-Authenticate を付ける */
export const clientChallenge: HeaderValue = "Basic realm=\"op\", charset=\"UTF-8\"" as HeaderValue;

/** session/http/no-store: トークンエンドポイントの応答をキャッシュさせない */
export const noStore: HeaderValue = "no-store" as HeaderValue;

/** session/http/no-cache: トークンエンドポイントの応答に、HTTP/1.0 のためのキャッシュの禁止も付ける */
export const noCache: HeaderValue = "no-cache" as HeaderValue;

/** session/http/token-type: アクセストークンの種類を Bearer とする */
export const bearer: HeaderValue = "Bearer" as HeaderValue;

/** session/support/grant-types: 対応する grant_type を authorization_code だけとする */
export const supportedGrantTypes: $.ValueSet<GrantTypeParam> = $.ValueSet.of<GrantTypeParam>(
  "authorization_code" as GrantTypeParam
);

/** session/support/signing-algorithms: ID Token の署名のアルゴリズムを RS256 だけとする */
export const signingAlgorithms: $.ValueSet<MetadataValue> = $.ValueSet.of<MetadataValue>("RS256" as MetadataValue);

/** session/support/iss-parameter: 認可応答の iss への対応を、メタデータで示す */
export const issInResponseSupported: boolean = true;

/** session/support/request-object: request と request_uri に対応しないことを、メタデータで明示する */
export const requestObjectSupported: boolean = false;

/** session/client-document/maximum-bytes: クライアントのメタデータ文書として読み取る上限を5120バイトとする */
export const maxDocumentBytes: $.Int = $.int(5120);

/** session/client-document/shared-secret-methods: 共有の秘密を使う認証の方式は、client_secret_basic、client_secret_post、client_secret_jwt とする */
export const sharedSecretMethods: $.ValueSet<DocumentAuthMethod> = $.ValueSet.of<DocumentAuthMethod>(
  "client_secret_basic" as DocumentAuthMethod,
  "client_secret_post" as DocumentAuthMethod,
  "client_secret_jwt" as DocumentAuthMethod
);

/** session/client-document/supported-grant-types: 文書の grant_types のうち対応する値は、トークンエンドポイントが対応する grant_type と同じとする */
export const documentGrantTypes: $.ValueSet<DocumentGrantType> = $.ValueSet.of<DocumentGrantType>(
  "authorization_code" as DocumentGrantType
);

/** session/client-document/supported-response-types: 文書の response_types のうち対応する値は、認可リクエストで対応する response_type と同じとする */
export const documentResponseTypes: $.ValueSet<DocumentResponseType> = $.ValueSet.of<DocumentResponseType>(
  "code" as DocumentResponseType
);

/** 配備ごとに実装を渡す外部関数 */
export type Externs = {
  /** 文字列を ASCII のバイト列に変換する (std.ascii) */
  readonly asciiBytes: (text: CodeVerifier) => AsciiBytes;
  /** SHA-256 のダイジェストを計算する (std.sha256) */
  readonly sha256: (input: AsciiBytes) => Digest;
  /** パディングなしの base64url に符号化する (std.base64url) */
  readonly base64url: (digest: Digest) => CodeChallenge;
  /** redirect_uri を、スキーム、権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメントに分ける。構文に合わないか、ホストがパーセントエンコードを含むか、スキームかホストに大文字を含むか、ホストが末尾のドットで終わるか、http と https でホストが無ければ、失敗を返す (std.uri.parse)。契約のテストベクター: tests/vectors/uri-interpretation.json */
  readonly interpretUri: (uri: RedirectUri) => $.Result<UriParts, UriError>;
  /** 発行者の識別子とエンドポイントの URI を部品に分ける。契約は redirect_uri の解釈と同じである (std.uri.parse) */
  readonly interpretServerUri: (uri: ServerUri) => $.Result<UriParts, UriError>;
  /** 認可コードのダイジェストを計算する (std.digest) */
  readonly digestCode: (text: AuthorizationCode) => CodeId;
  /** アクセストークンのダイジェストを計算する (std.digest) */
  readonly digestToken: (text: AccessToken) => TokenId;
  /** ブラウザを識別する Cookie の値のダイジェストを計算する (std.digest) */
  readonly digestBrowser: (text: BrowserSecret) => BrowserId;
  /** 認可リクエストごとの Cookie の値のダイジェストを計算する (std.digest) */
  readonly digestRequest: (text: RequestSecret) => RequestBindingId;
  /** client_secret のダイジェストを計算する (std.digest) */
  readonly digestClientSecret: (text: ClientSecret) => SecretDigest;
  /** client_id を URL として部品に分ける。契約は redirect_uri の解釈と同じである (std.uri.parse) */
  readonly interpretClientIdentifier: (client: ClientId) => $.Result<UriParts, UriError>;
};

/** 配備ごとに値を渡す設定 */
export type Config = {
  /** session/code/lifetime: 認可コードの有効期間を、最長10分以下の2秒とする */
  readonly codeLifetime: Duration;
  /** session/access-token/lifetime: アクセストークンの有効期間を、1時間以下の1秒とする */
  readonly accessTokenLifetime: Duration;
  /** session/request/lifetime: 認可リクエストの有効期間を、86400秒以下の4秒とする */
  readonly requestLifetime: Duration;
  /** session/request/cookie-limit: 1つのブラウザに残すリクエストの Cookie の本数の上限を、2本とする */
  readonly requestCookieLimit: $.Int;
  /** session/config/issuer-value: 発行者の識別子を、配備ごとに1つ決める */
  readonly issuer: ServerUri;
  /** session/id-token/lifetime: ID Token の有効期間を1時間とする */
  readonly idTokenLifetime: Duration;
  /** session/config/authentication-context: 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める */
  readonly authenticationContext: $.Option<AuthenticationContext>;
  /** session/registration/clients: クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する */
  readonly registeredClients: $.ValueMap<ClientId, ClientRegistration>;
  /** session/config/endpoints-value: エンドポイントの URL を、配備ごとに決める */
  readonly endpoints: Endpoints;
  /** session/config/client-id-metadata-documents: クライアントのメタデータ文書による登録を使うかを、配備ごとに決める */
  readonly clientIdMetadataDocuments: ClientIdMetadataDocuments;
  /** session/client-document/scopes: 文書で登録するクライアントに許可する scope は openid だけとし、文書の scope の値は使わない */
  readonly documentClientScopes: $.ValueSet<Scope>;
};

/** モデル検査で使う設定。本番では使わない */
export const modelConfig: Config = {
  codeLifetime: 2 as Duration,
  accessTokenLifetime: 1 as Duration,
  requestLifetime: 4 as Duration,
  requestCookieLimit: $.int(2),
  issuer: "https://op.example" as ServerUri,
  idTokenLifetime: 3600 as Duration,
  authenticationContext: $.some<AuthenticationContext>(
    AuthenticationContext.of({ value: "https://op.example/acr/password" as AcrValue, satisfiedByLoginsAfter: $.int(1) })
  ),
  registeredClients: $.ValueMap.of<ClientId, ClientRegistration>(
    [
      "c1" as ClientId,
      ClientRegistration.of({
        applicationType: $.none<ApplicationType>(),
        redirectUris: $.ValueSet.of<RedirectUri>("https://client.example/callback" as RedirectUri),
        authentication: ClientAuthentication.SecretBasic("SEo5Oba9s6cF06CdL5Qqorx0wpXIDpia33J-AUzdFwQ" as SecretDigest),
        scopes: $.ValueSet.of<Scope>(Scope.Openid, Scope.Profile, Scope.Email, Scope.Address, Scope.Phone)
      })
    ],
    [
      "c2" as ClientId,
      ClientRegistration.of({
        applicationType: $.some<ApplicationType>(ApplicationType.Web),
        redirectUris: $.ValueSet.of<RedirectUri>("https://client.example/callback/" as RedirectUri),
        authentication: ClientAuthentication.SecretPost("vkQFZd9v6QSgA2ovLfLpPJgAY_JFGmmFAZzWD5ZosZ4" as SecretDigest),
        scopes: $.ValueSet.of<Scope>(Scope.Openid, Scope.Profile)
      })
    ],
    [
      "c3" as ClientId,
      ClientRegistration.of({
        applicationType: $.some<ApplicationType>(ApplicationType.Native),
        redirectUris: $.ValueSet.of<RedirectUri>(
          "com.example.app:/callback" as RedirectUri,
          "http://127.0.0.1:8080/callback" as RedirectUri,
          "https://127.0.0.1:8443/callback" as RedirectUri
        ),
        authentication: ClientAuthentication.NoAuthentication,
        scopes: $.ValueSet.of<Scope>(Scope.Openid, Scope.Profile, Scope.Email, Scope.Address, Scope.Phone)
      })
    ],
    [
      "c4" as ClientId,
      ClientRegistration.of({
        applicationType: $.some<ApplicationType>(ApplicationType.Web),
        redirectUris: $.ValueSet.of<RedirectUri>("https://127.0.0.1:8443/callback" as RedirectUri),
        authentication: ClientAuthentication.NoAuthentication,
        scopes: $.ValueSet.of<Scope>(Scope.Openid, Scope.Profile, Scope.Email, Scope.Address, Scope.Phone)
      })
    ]
  ),
  endpoints: Endpoints.of({
    authorization: "https://op.example/authorize" as ServerUri,
    token: "https://op.example/token" as ServerUri,
    userInfo: "https://op.example/userinfo" as ServerUri,
    jwks: "https://op.example/jwks" as ServerUri
  }),
  clientIdMetadataDocuments: ClientIdMetadataDocuments.Enabled,
  documentClientScopes: $.ValueSet.of<Scope>(Scope.Openid),
};

export const create = (externs: Externs, config: Config) => {
  const {
    codeLifetime,
    accessTokenLifetime,
    requestLifetime,
    requestCookieLimit,
    issuer,
    idTokenLifetime,
    authenticationContext,
    registeredClients,
    endpoints,
    clientIdMetadataDocuments,
    documentClientScopes
  } = config;

  /** S256 の code_challenge を code_verifier から計算する */
  const s256Challenge = (verifier: CodeVerifier): CodeChallenge => {
    return externs.base64url(externs.sha256(externs.asciiBytes(verifier)));
  };

  /** 設定で渡す認可リクエストの有効期間が、許す範囲にあるか判定する */
  const requestLifetimeAllowed = (lifetime: Duration): boolean => {
    // session/config/request-lifetime: 認可リクエストの有効期間は、1秒以上86400秒以下とする
    return ($.seconds(lifetime) > $.int(0)) && ($.seconds(lifetime) <= $.int(86400));
  };

  /** 認可リクエストの期限を、開始時刻に設定の有効期間を足して求める */
  const requestExpiryAt = (startedAt: $.Int): $.Int => {
    return $.add(startedAt, $.seconds(requestLifetime));
  };

  /** 認可コードから、保存に使う識別子を求める */
  const codeIdOf = (code: AuthorizationCode): CodeId => {
    return externs.digestCode(code);
  };

  /** アクセストークンから、保存に使う識別子を求める */
  const tokenIdOf = (token: AccessToken): TokenId => {
    return externs.digestToken(token);
  };

  /** Cookie の値から、ブラウザの識別子を求める */
  const browserIdOf = (secret: BrowserSecret): BrowserId => {
    return externs.digestBrowser(secret);
  };

  /** 認可リクエストごとの Cookie の値から、照合に使う識別子を求める */
  const requestBindingOf = (secret: RequestSecret): RequestBindingId => {
    return externs.digestRequest(secret);
  };

  /** client_secret から、登録に使うダイジェストを求める */
  const secretDigestOf = (secret: ClientSecret): SecretDigest => {
    return externs.digestClientSecret(secret);
  };

  /** redirect_uri が文字列として完全一致するか判定する */
  const uriExactMatch = (left: RedirectUri, right: RedirectUri): boolean => {
    // session/redirect-uri/exact-match: redirect_uri は文字列として完全に一致する
    return left === right;
  };

  /** redirect_uri を部品に分ける。解釈できなければ失敗を返す */
  const parseRedirectUri = (uri: RedirectUri): $.Result<UriParts, UriError> => {
    // session/redirect-uri/interpretation: 解釈できない redirect_uri は、失敗として返す
    const $1 = externs.interpretUri(uri);
    switch ($1.kind) {
      case "Ok": {
        const parts = $1.value;
        return $.ok<UriParts, UriError>(parts);
      }
      case "Err": {
        const failure = $1.value;
        return $.err<UriParts, UriError>(failure);
      }
    }
  };

  /** スキームをピリオドで区切った要素の数を返す */
  const schemeLabelCount = (scheme: UriScheme): $.Int => {
    return $.foldList<$.Int, SchemeLabel>(
      $.split<SchemeLabel>(scheme, "."),
      $.int(0),
      (count, _label) => $.add(count, $.int(1))
    );
  };

  /** ホストをピリオドで区切った最後の要素が localhost か判定する */
  const isLocalhostName = (host: UriHost): boolean => {
    return $.foldList<boolean, HostLabel>(
      $.split<HostLabel>(host, "."),
      false,
      (_found, label) => /* session/redirect-uri/localhost-name */ (label === ("localhost" as HostLabel))
    );
  };

  /** ホストの1つの要素が、0 から 9 の数字を含むか判定する */
  const hasDigit = (label: HostLabel): boolean => {
    // session/redirect-uri/digit-in-label: 要素を 0 から 9 のどれかで区切ると、2つ以上に分かれる
    return ((((((((($.foldList<$.Int, HostLabel>(
      $.split<HostLabel>(label, "0"),
      $.int(0),
      (count, _piece) => $.add(count, $.int(1))
    ) >
      $.int(1)) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "1"),
        $.int(0),
        (count_2, _piece_2) => $.add(count_2, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "2"),
        $.int(0),
        (count_3, _piece_3) => $.add(count_3, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "3"),
        $.int(0),
        (count_4, _piece_4) => $.add(count_4, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "4"),
        $.int(0),
        (count_5, _piece_5) => $.add(count_5, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "5"),
        $.int(0),
        (count_6, _piece_6) => $.add(count_6, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "6"),
        $.int(0),
        (count_7, _piece_7) => $.add(count_7, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "7"),
        $.int(0),
        (count_8, _piece_8) => $.add(count_8, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "8"),
        $.int(0),
        (count_9, _piece_9) => $.add(count_9, $.int(1))
      ) >
        $.int(1))) ||
      ($.foldList<$.Int, HostLabel>(
        $.split<HostLabel>(label, "9"),
        $.int(0),
        (count_10, _piece_10) => $.add(count_10, $.int(1))
      ) >
        $.int(1));
  };

  /** ホストが IP アドレスを表すか判定する。コロンを含むホストは IPv6 の表記、最後の要素が数字を含み xn-- を含まないホストは IPv4 の表記とみなす。0x7f.1 や 2130706433 のような別表記も含む */
  const isAddressHost = (host: UriHost): boolean => {
    // session/redirect-uri/address-host: ホストがコロンを含むか、最後の要素が数字を含み xn-- を含まなければ、IP アドレスとみなす
    return ($.foldList<$.Int, HostLabel>(
      $.split<HostLabel>(host, ":"),
      $.int(0),
      (count, _part) => $.add(count, $.int(1))
    ) >
      $.int(1)) ||
      $.foldList<boolean, HostLabel>(
        $.split<HostLabel>(host, "."),
        false,
        (_found, label) => hasDigit(label) &&
          ($.foldList<$.Int, HostLabel>(
            $.split<HostLabel>(label, "xn--"),
            $.int(0),
            (count_2, _piece) => $.add(count_2, $.int(1))
          ) ===
            $.int(1))
      );
  };

  /** 登録内容の application_type を返す。省略されていれば web とする */
  const effectiveApplicationType = (declared: $.Option<ApplicationType>): ApplicationType => {
    switch (declared.kind) {
      case "Some": {
        const declaredType = declared.value;
        return declaredType;
      }
      case "None": {
        // session/registration/application-type-default: application_type が省略されていれば web とする
        return ApplicationType.Web;
      }
    }
  };

  /** redirect_uri のスキームが http で、ホストがループバックのホストか判定する */
  const isHttpLoopbackUri = (uri: RedirectUri): boolean => {
    const $1 = parseRedirectUri(uri);
    switch ($1.kind) {
      case "Ok": {
        const parts = $1.value;
        // session/redirect-uri/http-loopback: redirect_uri のスキームが http で、ホストが、ループバックのホストである
        return (parts.scheme === ("http" as UriScheme)) && loopbackHosts.has(parts.host);
      }
      case "Err": {
        // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
        return false;
      }
    }
  };

  /** 2つの URI の部品が、ポート以外すべて一致し、どちらも userinfo とフラグメントを含まないか判定する */
  const uriPartsEqualExceptPort = (left: UriParts, right: UriParts): boolean => {
    // session/redirect-uri/equal-except-port: ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない
    return ((((((((left.scheme === right.scheme) && (left.hasAuthority === right.hasAuthority)) &&
      (left.host === right.host)) &&
      (left.path === right.path)) &&
      ($.equals(left.query, right.query))) &&
      ($.equals(left.userinfo, $.none<UriUserinfo>()))) &&
      ($.equals(right.userinfo, $.none<UriUserinfo>()))) &&
      ($.equals(left.fragment, $.none<UriFragment>()))) &&
      ($.equals(right.fragment, $.none<UriFragment>()));
  };

  /** 2つの redirect_uri が、ポート以外の元の文字列として一致するか判定する。どちらかが解釈できなければ一致としない */
  const redirectUriEqualExceptPort = (left: RedirectUri, right: RedirectUri): boolean => {
    const $1 = parseRedirectUri(left);
    switch ($1.kind) {
      case "Ok": {
        const leftParts = $1.value;
        const $2 = parseRedirectUri(right);
        switch ($2.kind) {
          case "Ok": {
            const rightParts = $2.value;
            return uriPartsEqualExceptPort(leftParts, rightParts);
          }
          case "Err": {
            // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
            return false;
          }
        }
      }
      case "Err": {
        // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
        return false;
      }
    }
  };

  /** 認可リクエストの redirect_uri が、登録済みの redirect_uri に一致するか判定する。登録済みの値との完全一致か、ネイティブクライアントの http のループバックでポートだけが異なる場合に一致とする */
  const redirectUriMatches = (
    applicationType: ApplicationType,
    registered: RedirectUri,
    requested: RedirectUri
  ): boolean => {
    return uriExactMatch(registered, requested) ||
      (/* session/redirect-uri/loopback-port-exception */ ((((applicationType === ApplicationType.Native) &&
        isHttpLoopbackUri(registered)) &&
        isHttpLoopbackUri(requested)) &&
        redirectUriEqualExceptPort(registered, requested)));
  };

  /** 違反、警告、評価できない規則の3つの集合を、それぞれ和集合にする */
  const mergeFindings = (left: RegistrationFindings, right: RegistrationFindings): RegistrationFindings => {
    return RegistrationFindings.of({
      violations: left.violations.union(right.violations),
      warnings: left.warnings.union(right.warnings),
      unevaluated: left.unevaluated.union(right.unevaluated)
    });
  };

  /** クライアントの種別を踏まえ、登録する1つの redirect_uri が反する規則を、違反と警告と評価できない規則に分けて集める */
  const redirectUriFindings = (applicationType: ApplicationType, uri: RedirectUri): RegistrationFindings => {
    // session/registration/uri-interpretable: redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
    const $1 = parseRedirectUri(uri);
    switch ($1.kind) {
      case "Ok": {
        const parts = $1.value;
        return RegistrationFindings.of({
          violations: ((/* session/registration/no-fragment */ ($.equals(parts.fragment, $.none<UriFragment>())))
            ? $.ValueSet.of<RegistrationRule>()
            : $.ValueSet.of<RegistrationRule>(RegistrationRule.NoFragment)).union(
            (/* session/registration/no-userinfo */ ($.equals(parts.userinfo, $.none<UriUserinfo>())))
              ? $.ValueSet.of<RegistrationRule>()
              : $.ValueSet.of<RegistrationRule>(RegistrationRule.NoUserinfo)
          ).union(
            (/* session/registration/web-no-http */ (!(applicationType === ApplicationType.Web) ||
              (parts.scheme !== ("http" as UriScheme))))
              ? $.ValueSet.of<RegistrationRule>()
              : $.ValueSet.of<RegistrationRule>(RegistrationRule.WebNoHttp)
          ).union(
            (/* session/registration/web-no-custom-scheme */ (!(applicationType === ApplicationType.Web) ||
              ((parts.scheme === ("https" as UriScheme)) || (parts.scheme === ("http" as UriScheme)))))
              ? $.ValueSet.of<RegistrationRule>()
              : $.ValueSet.of<RegistrationRule>(RegistrationRule.WebNoCustomScheme)
          ).union(
            (/* session/registration/native-http-loopback-only */ (!(applicationType === ApplicationType.Native) ||
              ((parts.scheme !== ("http" as UriScheme)) || loopbackHosts.has(parts.host))))
              ? $.ValueSet.of<RegistrationRule>()
              : $.ValueSet.of<RegistrationRule>(RegistrationRule.NativeHttpLoopbackOnly)
          ).union(
            (/* session/registration/native-scheme-has-period */ (!(applicationType === ApplicationType.Native) ||
              (((parts.scheme === ("https" as UriScheme)) || (parts.scheme === ("http" as UriScheme))) ||
                (schemeLabelCount(parts.scheme) > $.int(1)))))
              ? $.ValueSet.of<RegistrationRule>()
              : $.ValueSet.of<RegistrationRule>(RegistrationRule.NativeSchemeHasPeriod)
          ),
          warnings: (/* session/registration/native-localhost-warned */ (!(applicationType ===
            ApplicationType.Native) ||
            !isLocalhostName(parts.host)))
            ? $.ValueSet.of<RegistrationRule>()
            : $.ValueSet.of<RegistrationRule>(RegistrationRule.NativeLocalhostWarned),
          unevaluated: $.ValueSet.of<RegistrationRule>()
        });
      }
      case "Err": {
        return RegistrationFindings.of({
          violations: $.ValueSet.of<RegistrationRule>(RegistrationRule.UriInterpretable),
          warnings: $.ValueSet.of<RegistrationRule>(),
          unevaluated: $.ValueSet.of<RegistrationRule>(RegistrationRule.NoFragment).union(
            $.ValueSet.of<RegistrationRule>(RegistrationRule.NoUserinfo)
          ).union(
            (/* session/registration/web-no-http */ (applicationType === ApplicationType.Web))
              ? $.ValueSet.of<RegistrationRule>(RegistrationRule.WebNoHttp)
              : $.ValueSet.of<RegistrationRule>()
          ).union(
            (/* session/registration/web-no-custom-scheme */ (applicationType === ApplicationType.Web))
              ? $.ValueSet.of<RegistrationRule>(RegistrationRule.WebNoCustomScheme)
              : $.ValueSet.of<RegistrationRule>()
          ).union(
            (/* session/registration/native-http-loopback-only */ (applicationType === ApplicationType.Native))
              ? $.ValueSet.of<RegistrationRule>(RegistrationRule.NativeHttpLoopbackOnly)
              : $.ValueSet.of<RegistrationRule>()
          ).union(
            (/* session/registration/native-scheme-has-period */ (applicationType === ApplicationType.Native))
              ? $.ValueSet.of<RegistrationRule>(RegistrationRule.NativeSchemeHasPeriod)
              : $.ValueSet.of<RegistrationRule>()
          ).union(
            (/* session/registration/native-localhost-warned */ (applicationType === ApplicationType.Native))
              ? $.ValueSet.of<RegistrationRule>(RegistrationRule.NativeLocalhostWarned)
              : $.ValueSet.of<RegistrationRule>()
          )
        });
      }
    }
  };

  /** クライアントの登録内容から、反する規則を、違反と警告と評価できない規則に分けて集める。違反が空なら適合とする */
  const registrationFindings = (registration: ClientRegistration): RegistrationFindings => {
    return mergeFindings(
      RegistrationFindings.of({
        violations: ((/* session/registration/scopes-openid */ registration.scopes.has(Scope.Openid))
          ? $.ValueSet.of<RegistrationRule>()
          : $.ValueSet.of<RegistrationRule>(RegistrationRule.ScopesIncludeOpenid)).union(
          (/* session/registration/redirect-uris-present */ (registration.redirectUris.size > $.int(0)))
            ? $.ValueSet.of<RegistrationRule>()
            : $.ValueSet.of<RegistrationRule>(RegistrationRule.RedirectUrisPresent)
        ).union(
          (/* session/registration/native-public-client */ (!(effectiveApplicationType(registration.applicationType) ===
            ApplicationType.Native) ||
            ($.isKind(registration.authentication, "NoAuthentication"))))
            ? $.ValueSet.of<RegistrationRule>()
            : $.ValueSet.of<RegistrationRule>(RegistrationRule.NativePublicClient)
        ),
        warnings: $.ValueSet.of<RegistrationRule>(),
        unevaluated: $.ValueSet.of<RegistrationRule>()
      }),
      registration.redirectUris.fold<RegistrationFindings>(
        RegistrationFindings.of({
          violations: $.ValueSet.of<RegistrationRule>(),
          warnings: $.ValueSet.of<RegistrationRule>(),
          unevaluated: $.ValueSet.of<RegistrationRule>()
        }),
        (found, uri) => mergeFindings(
          found,
          redirectUriFindings(effectiveApplicationType(registration.applicationType), uri)
        )
      )
    );
  };

  /** 設定で渡すすべてのクライアントが、登録時の規則に適合するか判定する */
  const registeredClientsAllowed = (clients: $.ValueMap<ClientId, ClientRegistration>): boolean => {
    // session/config/registered-clients: 登録時の規則に反するクライアントを、設定で受け付けない
    return clients.keys().every((id) => registrationFindings(clients.get(id)).violations.size === $.int(0));
  };

  /** 発行者の識別子かエンドポイントの URI を部品に分ける。解釈できなければ失敗を返す */
  const parseServerUri = (uri: ServerUri): $.Result<UriParts, UriError> => {
    // session/server-uri/interpretation: 解釈できない発行者の識別子とエンドポイントは、失敗として返す
    const $1 = externs.interpretServerUri(uri);
    switch ($1.kind) {
      case "Ok": {
        const parts = $1.value;
        return $.ok<UriParts, UriError>(parts);
      }
      case "Err": {
        const failure = $1.value;
        return $.err<UriParts, UriError>(failure);
      }
    }
  };

  /** https の URL で、クエリもフラグメントも userinfo も含まないか判定する */
  const plainHttpsUri = (uri: ServerUri): boolean => {
    // session/server-uri/plain-https: 発行者の識別子とエンドポイントは https の URL で、クエリもフラグメントも userinfo も含まない
    const $1 = parseServerUri(uri);
    switch ($1.kind) {
      case "Ok": {
        const parts = $1.value;
        return (((parts.scheme === ("https" as UriScheme)) && ($.equals(parts.query, $.none<UriQuery>()))) &&
          ($.equals(parts.fragment, $.none<UriFragment>()))) &&
          ($.equals(parts.userinfo, $.none<UriUserinfo>()));
      }
      case "Err": {
        return false;
      }
    }
  };

  /** 設定で渡す発行者の識別子が、https の URL で、クエリもフラグメントも userinfo も含まないか判定する */
  const issuerAllowed = (uri: ServerUri): boolean => {
    // session/config/issuer: 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない
    return plainHttpsUri(uri);
  };

  /** 設定で渡す ID Token の有効期間が、許す範囲にあるか判定する */
  const idTokenLifetimeAllowed = (lifetime: Duration): boolean => {
    // session/config/id-token-lifetime: ID Token の有効期間は、1秒以上86400秒以下とする
    return ($.seconds(lifetime) > $.int(0)) && ($.seconds(lifetime) <= $.int(86400));
  };

  /** 認証リクエストの nonce を、変えずに ID Token の nonce とする */
  const nonceClaimOf = (code: Code): $.Option<Nonce> => {
    const $1 = code.nonce;
    switch ($1.kind) {
      case "Some": {
        // session/id-token/nonce: 認証リクエストに nonce があれば、同じ値を ID Token に含める
        const value = $1.value;
        return $.some<Nonce>(value);
      }
      case "None": {
        return $.none<Nonce>();
      }
    }
  };

  /** 認証の時刻から、ID Token の acr を決める。設定の時刻より後の認証にだけ、設定の値を返す */
  const acrOf = (authTime: $.Int): $.Option<AcrValue> => {
    const $1 = authenticationContext;
    switch ($1.kind) {
      case "Some": {
        const context = $1.value;
        // session/id-token/acr-after-switch: 認証の時刻が設定の時刻より後の場合だけ、設定の値を acr にする
        if (authTime > context.satisfiedByLoginsAfter) {
          return $.some<AcrValue>(context.value);
        }
        return $.none<AcrValue>();
      }
      case "None": {
        // session/id-token/acr-unconfigured: 認証の水準を設定していなければ、acr を返さない
        return $.none<AcrValue>();
      }
    }
  };

  /** 交換するコードと現在時刻から、ID Token の内容を作る */
  const idTokenClaimsOf = (code: Code, now: $.Int): IdTokenClaims => {
    return IdTokenClaims.of({
      issuer: issuer,
      subject: code.account,
      audience: code.client,
      expiresAt: $.add(now, $.seconds(idTokenLifetime)),
      issuedAt: now,
      authTime: code.authTime,
      nonce: nonceClaimOf(code),
      acr: acrOf(code.authTime)
    });
  };

  /** client_id を URL として部品に分ける。解釈できなければ失敗を返す */
  const parseClientIdentifier = (client: ClientId): $.Result<UriParts, UriError> => {
    // session/client-identifier/interpretation: URL として解釈できない client_id は、失敗として返す
    const $1 = externs.interpretClientIdentifier(client);
    switch ($1.kind) {
      case "Ok": {
        const parts = $1.value;
        return $.ok<UriParts, UriError>(parts);
      }
      case "Err": {
        const failure = $1.value;
        return $.err<UriParts, UriError>(failure);
      }
    }
  };

  /** パスを / で区切った要素に、. か .. を表すものがあるか判定する。ドットを %2e か %2E で書いた要素も対象にする */
  const hasDotSegment = (path: UriPath): boolean => {
    return $.foldList<boolean, PathSegment>(
      $.split<PathSegment>(path, "/"),
      false,
      (found, segment) => found ||
        (/* session/client-identifier/dot-segment */ $.ValueSet.of<PathSegment>(
          "." as PathSegment,
          "%2e" as PathSegment,
          "%2E" as PathSegment,
          ".." as PathSegment,
          ".%2e" as PathSegment,
          ".%2E" as PathSegment,
          "%2e." as PathSegment,
          "%2e%2e" as PathSegment,
          "%2e%2E" as PathSegment,
          "%2E." as PathSegment,
          "%2E%2e" as PathSegment,
          "%2E%2E" as PathSegment
        ).has(segment))
    );
  };

  /** client_id の部品が、発行者の識別子の部品と異なるか判定する。部品は元の文字列の部分文字列なので、部品がすべて等しければ文字列も等しい */
  const differsFromIssuer = (parts: UriParts): boolean => {
    // session/client-identifier/not-issuer: client_id は、自分の発行者の識別子と異なる
    const $1 = parseServerUri(issuer);
    switch ($1.kind) {
      case "Ok": {
        const issuerParts = $1.value;
        return !$.equals(parts, issuerParts);
      }
      case "Err": {
        return false;
      }
    }
  };

  /** client_id の URL の部品が、クライアントのメタデータ文書の URL の条件をすべて満たすか判定する */
  const clientIdentifierPartsAllowed = (parts: UriParts): boolean => {
    return ((((((/* session/client-identifier/https */ (parts.scheme === ("https" as UriScheme))) &&
      (/* session/client-identifier/no-userinfo */ ($.equals(parts.userinfo, $.none<UriUserinfo>())))) &&
      (/* session/client-identifier/path */ !$.ValueSet.of<UriPath>("" as UriPath, "/" as UriPath).has(parts.path))) &&
      !hasDotSegment(parts.path)) &&
      (/* session/client-identifier/no-query */ ($.equals(parts.query, $.none<UriQuery>())))) &&
      (/* session/client-identifier/no-fragment */ ($.equals(parts.fragment, $.none<UriFragment>())))) &&
      differsFromIssuer(parts);
  };

  /** client_id が、クライアントのメタデータ文書の URL として正しいか判定する。外側の層は、リクエストの client_id を正規化せずに渡す。この規則は、client_id が登録済みかどうかと、文書による登録を使う設定かどうかを判定しない。このため、外側の層は、この規則の結果だけで文書を取得せず、usesMetadataDocument の結果で決める。この規則は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレス (RFC 6890) には接続しない。ホストが IP アドレスの client_id でも、同じ確認を行う。この規則は、client_id を saniwa 自身の発行者の識別子とだけ比べる。外側の層は、信頼するほかの認可サーバーかリソースサーバーの識別子と、文字列として等しい client_id の文書を使わない */
  const isClientIdentifierUrl = (client: ClientId): boolean => {
    const $1 = parseClientIdentifier(client);
    switch ($1.kind) {
      case "Ok": {
        // session/client-identifier/parts: 解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない
        const parts = $1.value;
        return clientIdentifierPartsAllowed(parts);
      }
      case "Err": {
        // session/client-identifier/uninterpretable: URL として解釈できない client_id は、クライアントのメタデータ文書の URL ではない
        return false;
      }
    }
  };

  /** クライアントのメタデータ文書による登録を使う設定か判定する */
  const clientDocumentsEnabled = (): boolean => {
    // session/client-document/enabled: 設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す
    return clientIdMetadataDocuments === ClientIdMetadataDocuments.Enabled;
  };

  /** クライアントのメタデータ文書で登録内容を決める client_id か判定する。設定 clientIdMetadataDocuments が Enabled で、client_id が登録済みでなく、client_id が文書の URL として正しいときだけ、真を返す。外側の層は、認可リクエストの client_id でこの規則を呼び、真のときだけ、client_id の文字列を変えずに取得先の URL として、文書を取得する。外側の層は、受け取った応答を、認可の開始の操作の document に渡す。この規則が偽のときと、応答を受け取れなかったときは、document に None を渡す。外側の層は、コードの交換では文書を取得しない。取得するときに外側の層が守る条件は、isClientIdentifierUrl、documentReadLimit、documentRegistration の説明に従う */
  const usesMetadataDocument = (client: ClientId): boolean => {
    return (clientDocumentsEnabled() &&
      (/* session/client-document/not-registered */ !registeredClients.has(client))) &&
      isClientIdentifierUrl(client);
  };

  /** client_id と redirect_uri の部品から、文書で登録したクライアントの画面に表示する値を作る */
  const presentationOf = (clientParts: UriParts, redirectParts: UriParts): ClientPresentation => {
    return ClientPresentation.of({
      host: clientParts.host,
      port: clientParts.port,
      redirectHost: redirectParts.host,
      redirectPort: redirectParts.port,
      redirectScheme: redirectParts.scheme,
      mayReachLocalApp: (/* session/client-document/non-https-destination */ (redirectParts.scheme !==
        ("https" as UriScheme))) ||
        (/* session/client-document/loopback-destination */ (loopbackHosts.has(redirectParts.host) ||
          isLocalhostName(redirectParts.host)))
    });
  };

  /** 文書で登録するクライアントについて、画面に表示する値を返す。host と port は client_id のホスト名とポートである。redirectHost、redirectPort、redirectScheme は redirect_uri のホスト名、ポート、スキームである。port と redirectPort は、URL に書かれたポートを持ち、URL にポートが書かれていなければ None になる。mayReachLocalApp は、redirect_uri が利用者の端末のアプリに届く可能性があるときに真になる。https 以外のスキームと、ループバックのホストが該当する。名前を解決した結果は調べない。登録済みのクライアントには None を返す。redirect_uri には、受け付けた認可リクエストの値を渡す。組み込むアプリケーションは host を表示する。port が Some なら、組み込むアプリケーションはポートも表示する。redirectPort が Some なら、組み込むアプリケーションは redirect_uri のポートも表示する。mayReachLocalApp が真なら、組み込むアプリケーションは、利用者の端末のアプリに認可コードを送る可能性があることを警告する。組み込むアプリケーションは、発行の完了の要求で確認の画面を表示する場合も、同じように表示する */
  const clientPresentation = (client: ClientId, redirectUri: RedirectUri): $.Option<ClientPresentation> => {
    // session/client-document/presented: 文書で登録するクライアントには、client_id のホスト名とポートと、redirect_uri のホスト名、ポート、スキームを、画面に渡す
    if (usesMetadataDocument(client)) {
      // session/client-document/presented-parts: 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
      const $1 = parseClientIdentifier(client);
      switch ($1.kind) {
        case "Ok": {
          const clientParts = $1.value;
          // session/client-document/presented-parts: 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
          const $2 = parseRedirectUri(redirectUri);
          switch ($2.kind) {
            case "Ok": {
              const redirectParts = $2.value;
              return $.some<ClientPresentation>(presentationOf(clientParts, redirectParts));
            }
            case "Err": {
              return $.none<ClientPresentation>();
            }
          }
        }
        case "Err": {
          return $.none<ClientPresentation>();
        }
      }
    }
    return $.none<ClientPresentation>();
  };

  /** クライアントのメタデータ文書として読み取る上限のバイト数を返す。外側の層は、本文がこの大きさを超えたら読み取りを打ち切り、documentRegistration の document に None を渡す */
  const documentReadLimit = (): $.Int => {
    return maxDocumentBytes;
  };

  /** 取得した応答から、検証する文書を取り出す。状態コードが 200 でないか、外側の層が文書を読み取れなかったら、失敗を返す */
  const readDocument = (response: DocumentResponse): $.Result<ClientDocument, DocumentFailure> => {
    // session/client-document/status: 文書の応答の状態コードは 200 である
    if (response.status === $.int(200)) {
      const $1 = response.document;
      switch ($1.kind) {
        case "Some": {
          const document = $1.value;
          return $.ok<ClientDocument, DocumentFailure>(document);
        }
        case "None": {
          // session/client-document/readable: 外側の層が読み取れなかった文書は、受け入れない
          return $.err<ClientDocument, DocumentFailure>(DocumentFailure.UnreadableDocument);
        }
      }
    }
    return $.err<ClientDocument, DocumentFailure>(DocumentFailure.UnexpectedStatus);
  };

  /** 文書の応答の状態コードが、再試行で成功する場合がある一時的な失敗を示すか判定する */
  const isTemporaryDocumentStatus = (status: $.Int): boolean => {
    // session/client-document/temporary-status: 文書の応答の状態コードが 408、429、500から599のいずれかなら、一時的な失敗とする
    return ((status === $.int(408)) || (status === $.int(429))) || ((status >= $.int(500)) && (status <= $.int(599)));
  };

  /** 文書の client_id が、リクエストの client_id と文字列として一致しなければ、失敗の理由を返す */
  const documentIdentityFailure = (client: ClientId, document: ClientDocument): $.Option<DocumentFailure> => {
    // session/client-document/client-id: 文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する
    if ($.equals(document.clientId, $.some<ClientId>(client))) {
      return $.none<DocumentFailure>();
    }
    return $.some<DocumentFailure>(DocumentFailure.ClientIdMismatch);
  };

  /** 文書が共有の秘密か秘密鍵を含むか、jwks と jwks_uri をどちらも含めば、失敗の理由を返す */
  const documentCredentialFailure = (credentials: $.ValueSet<DocumentCredential>): $.Option<DocumentFailure> => {
    // session/client-document/no-client-secret: 文書に client_secret か client_secret_expires_at があれば、受け入れない
    if (credentials.has(DocumentCredential.ClientSecret) || credentials.has(DocumentCredential.ClientSecretExpiresAt)) {
      return $.some<DocumentFailure>(DocumentFailure.SharedSecretIncluded);
    }
    // session/client-document/no-private-key: 文書に秘密鍵があれば、受け入れない
    if (credentials.has(DocumentCredential.PrivateKey)) {
      return $.some<DocumentFailure>(DocumentFailure.PrivateKeyIncluded);
    }
    // session/client-document/one-key-source: 文書に jwks と jwks_uri がどちらもあれば、受け入れない
    if (credentials.has(DocumentCredential.Jwks) && credentials.has(DocumentCredential.JwksUri)) {
      return $.some<DocumentFailure>(DocumentFailure.BothKeySourcesIncluded);
    }
    return $.none<DocumentFailure>();
  };

  /** 文書の token_endpoint_auth_method の値を集合にする。項目が無ければ空集合を返す */
  const singleAuthMethod = (document: ClientDocument): $.ValueSet<DocumentAuthMethod> => {
    const $1 = document.authMethod;
    switch ($1.kind) {
      case "Some": {
        // session/client-document/single-auth-method: token_endpoint_auth_method があれば、その値を、宣言した認証の方式として扱う
        const method = $1.value;
        return $.ValueSet.of<DocumentAuthMethod>(method);
      }
      case "None": {
        return $.ValueSet.of<DocumentAuthMethod>();
      }
    }
  };

  /** 認証の方式を選ぶ候補を返す。token_endpoint_auth_methods_supported があればその値、無ければ token_endpoint_auth_method の値、どちらも無ければ none とする */
  const declaredAuthMethods = (document: ClientDocument): $.ValueSet<DocumentAuthMethod> => {
    const $1 = document.authMethods;
    switch ($1.kind) {
      case "Some": {
        // session/client-document/auth-methods-listed: token_endpoint_auth_methods_supported があれば、その値を候補とする
        const methods = $1.value;
        return methods;
      }
      case "None": {
        // session/client-document/auth-method-absent: 認証の方式を示す項目がどちらも無ければ、none だけを候補とする
        if ($.equals(document.authMethod, $.none<DocumentAuthMethod>())) {
          return $.ValueSet.of<DocumentAuthMethod>("none" as DocumentAuthMethod);
        }
        return singleAuthMethod(document);
      }
    }
  };

  /** 認証の方式を示す項目が2つともあるとき、token_endpoint_auth_method の値が token_endpoint_auth_methods_supported に含まれるか判定する */
  const singleAuthMethodListed = (document: ClientDocument): boolean => {
    // session/client-document/auth-method-listed: 認証の方式を示す項目が2つともあれば、token_endpoint_auth_method の値は token_endpoint_auth_methods_supported に含まれる
    const $1 = document.authMethods;
    switch ($1.kind) {
      case "Some": {
        const methods = $1.value;
        return singleAuthMethod(document).every((method) => methods.has(method));
      }
      case "None": {
        return true;
      }
    }
  };

  /** 文書が共有の秘密を使う認証の方式を宣言するか、2つの項目が食い違うか、none を選べなければ、失敗の理由を返す */
  const documentAuthenticationFailure = (document: ClientDocument): $.Option<DocumentFailure> => {
    // session/client-document/no-shared-secret-method: 文書が共有の秘密を使う認証の方式を1つでも宣言すれば、受け入れない
    if (sharedSecretMethods.some(
      (method) => declaredAuthMethods(document).union(singleAuthMethod(document)).has(method)
    )) {
      return $.some<DocumentFailure>(DocumentFailure.SharedSecretMethod);
    }
    if (singleAuthMethodListed(document)) {
      // session/client-document/none-selectable: 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない
      if (declaredAuthMethods(document).has("none" as DocumentAuthMethod)) {
        return $.none<DocumentFailure>();
      }
      return $.some<DocumentFailure>(DocumentFailure.NoSupportedMethod);
    }
    return $.some<DocumentFailure>(DocumentFailure.MethodNotListed);
  };

  /** 文書の grant_types を返す。項目が無ければ authorization_code だけとする */
  const declaredGrantTypes = (document: ClientDocument): $.ValueSet<DocumentGrantType> => {
    const $1 = document.grantTypes;
    switch ($1.kind) {
      case "Some": {
        const declared = $1.value;
        return declared;
      }
      case "None": {
        // session/client-document/grant-types-default: 文書に grant_types が無ければ、authorization_code だけを使うものとする
        return $.ValueSet.of<DocumentGrantType>("authorization_code" as DocumentGrantType);
      }
    }
  };

  /** 文書の response_types を返す。項目が無ければ code だけとする */
  const declaredResponseTypes = (document: ClientDocument): $.ValueSet<DocumentResponseType> => {
    const $1 = document.responseTypes;
    switch ($1.kind) {
      case "Some": {
        const declared = $1.value;
        return declared;
      }
      case "None": {
        // session/client-document/response-types-default: 文書に response_types が無ければ、code だけを使うものとする
        return $.ValueSet.of<DocumentResponseType>("code" as DocumentResponseType);
      }
    }
  };

  /** 文書の grant_types に、OP が対応する値があるか判定する */
  const supportsDeclaredGrantType = (document: ClientDocument): boolean => {
    // session/client-document/grant-types: 文書の grant_types は、OP が対応する値を1つ以上含む
    return declaredGrantTypes(document).some((grantType) => documentGrantTypes.has(grantType));
  };

  /** 文書の response_types に、OP が対応する値があるか判定する */
  const supportsDeclaredResponseType = (document: ClientDocument): boolean => {
    // session/client-document/response-types: 文書の response_types は、OP が対応する値を1つ以上含む
    return declaredResponseTypes(document).some((responseType) => documentResponseTypes.has(responseType));
  };

  /** 文書の grant_types か response_types に、OP が対応する値が1つも無ければ、失敗の理由を返す */
  const documentFlowFailure = (document: ClientDocument): $.Option<DocumentFailure> => {
    if (supportsDeclaredGrantType(document)) {
      if (supportsDeclaredResponseType(document)) {
        return $.none<DocumentFailure>();
      }
      return $.some<DocumentFailure>(DocumentFailure.NoSupportedResponseType);
    }
    return $.some<DocumentFailure>(DocumentFailure.NoSupportedGrantType);
  };

  /** redirect_uri が https で、ホストが 127.0.0.1 と [::1] 以外の IP アドレスの表記か判定する */
  const isAmbiguousAddressUri = (uri: RedirectUri): boolean => {
    // session/client-document/redirect-address-uninterpretable: 解釈できない redirect_uri は、登録時の規則が拒否する
    const $1 = parseRedirectUri(uri);
    switch ($1.kind) {
      case "Ok": {
        const parts = $1.value;
        // session/client-document/redirect-address: 文書の https の redirect_uri のホストは、127.0.0.1 と [::1] を除き、IP アドレスの表記でない
        return ((parts.scheme === ("https" as UriScheme)) && isAddressHost(parts.host)) &&
          !loopbackHosts.has(parts.host);
      }
      case "Err": {
        return false;
      }
    }
  };

  /** 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記があれば、失敗の理由を返す */
  const documentAddressFailure = (document: ClientDocument): $.Option<DocumentFailure> => {
    // session/client-document/redirect-addresses: 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記が1つでもあれば、受け入れない
    if (document.redirectUris.some((uri) => isAmbiguousAddressUri(uri))) {
      return $.some<DocumentFailure>(DocumentFailure.AmbiguousRedirectAddress);
    }
    return $.none<DocumentFailure>();
  };

  /** 文書の client_id、秘密と鍵、認証の方式、グラントと応答の種類、redirect_uri の IP アドレスの表記を順に調べ、最初に見つけた失敗の理由を返す */
  const documentFailureOf = (client: ClientId, document: ClientDocument): $.Option<DocumentFailure> => {
    // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
    const $1 = documentIdentityFailure(client, document);
    switch ($1.kind) {
      case "Some": {
        const identity = $1.value;
        return $.some<DocumentFailure>(identity);
      }
      case "None": {
        // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
        const $2 = documentCredentialFailure(document.credentials);
        switch ($2.kind) {
          case "Some": {
            const credential = $2.value;
            return $.some<DocumentFailure>(credential);
          }
          case "None": {
            // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
            const $3 = documentAuthenticationFailure(document);
            switch ($3.kind) {
              case "Some": {
                const authentication = $3.value;
                return $.some<DocumentFailure>(authentication);
              }
              case "None": {
                // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
                const $4 = documentFlowFailure(document);
                switch ($4.kind) {
                  case "Some": {
                    const flow = $4.value;
                    return $.some<DocumentFailure>(flow);
                  }
                  case "None": {
                    return documentAddressFailure(document);
                  }
                }
              }
            }
          }
        }
      }
    }
  };

  /** 文書で登録するクライアントの種別を決める。application_type があればその値、無ければ redirect_uri から決める */
  const documentApplicationType = (document: ClientDocument): ApplicationType => {
    const $1 = document.applicationType;
    switch ($1.kind) {
      case "Some": {
        const declared = $1.value;
        return declared;
      }
      case "None": {
        // session/client-document/application-type: 文書に application_type が無く、http のループバックの redirect_uri があれば、ネイティブクライアントとする
        if (document.redirectUris.some((uri) => isHttpLoopbackUri(uri))) {
          return ApplicationType.Native;
        }
        return ApplicationType.Web;
      }
    }
  };

  /** 設定で渡す、文書で登録するクライアントの scope が、openid を含むか判定する */
  const documentClientScopesAllowed = (scopes: $.ValueSet<Scope>): boolean => {
    // session/config/document-client-scopes: 文書で登録するクライアントに許可する scope は openid を含む
    return scopes.has(Scope.Openid);
  };

  /** 文書から、公開クライアントの登録内容を作る。scope には、文書の値を使わず documentClientScopes を入れる */
  const registrationOfDocument = (document: ClientDocument): ClientRegistration => {
    return ClientRegistration.of({
      applicationType: $.some<ApplicationType>(documentApplicationType(document)),
      redirectUris: document.redirectUris,
      authentication: ClientAuthentication.NoAuthentication,
      scopes: documentClientScopes
    });
  };

  /** 登録内容が登録時の規則に適合すれば返す。反する規則があれば、その規則を失敗の理由に含めて返す */
  const acceptedRegistration = (registration: ClientRegistration): $.Result<ClientRegistration, DocumentFailure> => {
    // session/client-document/registration: 文書から作った登録内容は、登録時の規則に適合する
    if (registrationFindings(registration).violations.size === $.int(0)) {
      return $.ok<ClientRegistration, DocumentFailure>(registration);
    }
    return $.err<ClientRegistration, DocumentFailure>(
      DocumentFailure.RegistrationRejected(registrationFindings(registration).violations)
    );
  };

  /** 取得したクライアントのメタデータ文書を検証し、登録内容を返す。client には、リクエストの client_id を渡す。client が isClientIdentifierUrl の条件を満たさなければ、文書の内容によらず失敗を返す。外側の層は、client_id の文字列を変えずに取得先の URL とし、リダイレクトを追従せず、受け取った状態コードを status に渡す。外側の層は、本文を JSON のオブジェクトとして読めないか、本文が documentReadLimit を超えるか、ClientDocument に写す項目の型か形式が合わなければ、document に None を渡す。形式に合わない項目を、項目が無いものとして渡してはならない。認証の方式、grant_types、response_types の値は、OP が対応しない値、長い値、ASCII でない値も、除かずにそのまま渡す。空の文字列は値の名前にならないため、形式に合わない値とする。文書に無い項目は、None か空集合で渡す。credentials には、文書にある client_secret、client_secret_expires_at、jwks、jwks_uri を、値によらずすべて入れ、jwks の鍵が秘密鍵か共通鍵の成分を含めば PrivateKey も入れる。応答を受け取れなかったときは、この規則を呼ばない。失敗の理由は、ログと調査に使い、利用者の画面に表示しない */
  const documentRegistration = (
    client: ClientId,
    response: DocumentResponse
  ): $.Result<ClientRegistration, DocumentFailure> => {
    if (isClientIdentifierUrl(client)) {
      const $1 = readDocument(response);
      switch ($1.kind) {
        case "Ok": {
          const document = $1.value;
          const $2 = documentFailureOf(client, document);
          switch ($2.kind) {
            case "Some": {
              const failure = $2.value;
              return $.err<ClientRegistration, DocumentFailure>(failure);
            }
            case "None": {
              return acceptedRegistration(registrationOfDocument(document));
            }
          }
        }
        case "Err": {
          const unusable = $1.value;
          return $.err<ClientRegistration, DocumentFailure>(unusable);
        }
      }
    }
    return $.err<ClientRegistration, DocumentFailure>(DocumentFailure.InvalidClientIdentifier);
  };

  /** 登録済みでない client_id の登録内容を、外側の層が取得した文書から求める。文書を使わない client_id、文書が無い場合、文書の検証に失敗した場合は、リダイレクトしない失敗の理由を返す。文書の応答の状態コードが一時的な失敗を示す場合の理由は、文書が無い場合と同じである */
  const discoveredRegistrationOf = (
    client: ClientId,
    document: $.Option<DocumentResponse>
  ): $.Result<ClientRegistration, NoRedirectReason> => {
    // session/destination/known-client: client_id が登録済みでなく、文書でも登録できなければ、リダイレクトしない
    if (!usesMetadataDocument(client)) {
      return $.err<ClientRegistration, NoRedirectReason>(NoRedirectReason.UnknownClient);
    }
    switch (document.kind) {
      case "Some": {
        const response = document.value;
        const $1 = documentRegistration(client, response);
        switch ($1.kind) {
          case "Ok": {
            const registration = $1.value;
            return $.ok<ClientRegistration, NoRedirectReason>(registration);
          }
          case "Err": {
            // session/destination/document-rejected: 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない
            return $.err<ClientRegistration, NoRedirectReason>(
              isTemporaryDocumentStatus(response.status)
                ? NoRedirectReason.ClientDocumentUnavailable
                : NoRedirectReason.ClientDocumentRejected
            );
          }
        }
      }
      case "None": {
        // session/destination/document-unavailable: 文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない
        return $.err<ClientRegistration, NoRedirectReason>(NoRedirectReason.ClientDocumentUnavailable);
      }
    }
  };

  /** 認可の開始で、client_id からクライアントの登録内容を求める。登録済みの client_id では、渡された文書を見ない。登録内容が無ければ、リダイレクトしない失敗の理由を返す */
  const registrationOf = (
    client: ClientId,
    document: $.Option<DocumentResponse>
  ): $.Result<ClientRegistration, NoRedirectReason> => {
    // session/destination/registered-first: client_id が登録済みなら、渡された文書によらず、登録内容を使う
    if (registeredClients.has(client)) {
      return $.ok<ClientRegistration, NoRedirectReason>(registeredClients.get(client));
    }
    return discoveredRegistrationOf(client, document);
  };

  /** 提示された認証情報が、登録した認証の方法と client_secret に一致するか判定する */
  const credentialsMatch = (registered: ClientAuthentication, presented: ClientCredentials): boolean => {
    switch (registered.kind) {
      case "NoAuthentication": {
        // session/client-auth/public: 公開クライアントは、認証情報を付けない場合だけ受け付ける
        return $.isKind(presented, "NoCredentials");
      }
      case "SecretBasic": {
        const basicDigest = registered.value;
        // session/client-auth/basic: client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける
        switch (presented.kind) {
          case "NoCredentials": {
            return false;
          }
          case "BasicCredentials": {
            const basic = presented.value;
            return secretDigestOf(basic) === basicDigest;
          }
          case "PostCredentials": {
            return false;
          }
        }
      }
      case "SecretPost": {
        const postDigest = registered.value;
        // session/client-auth/post: client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける
        switch (presented.kind) {
          case "NoCredentials": {
            return false;
          }
          case "BasicCredentials": {
            return false;
          }
          case "PostCredentials": {
            const post = presented.value;
            return secretDigestOf(post) === postDigest;
          }
        }
      }
    }
  };

  /** 登録済みでないクライアントを認証する。文書で登録するクライアントは、認証情報が無いときだけ受け付け、ほかの client_id は、認証に失敗とする */
  const discoveredClientAuthenticated = (client: ClientId, credentials: ClientCredentials): boolean => {
    // session/client-auth/document-client: 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする
    if (usesMetadataDocument(client)) {
      return credentialsMatch(ClientAuthentication.NoAuthentication, credentials);
    }
    return false;
  };

  /** トークンエンドポイントのクライアントを認証する。登録済みのクライアントは、認証情報が登録内容に一致するか判定する。文書で登録するクライアントは、公開クライアントとして、認証情報が無いことを確認する。ほかの client_id は、認証に失敗とする */
  const clientAuthenticated = (client: ClientId, credentials: ClientCredentials): boolean => {
    // session/client-auth/known-client: 登録済みのクライアントは、文書で登録できる client_id でも、登録内容で認証する
    if (registeredClients.has(client)) {
      return credentialsMatch(registeredClients.get(client).authentication, credentials);
    }
    return discoveredClientAuthenticated(client, credentials);
  };

  /** OP の設定とクライアントの種別から、認可リクエストに code_challenge を必須とするか判定する */
  const pkceRequired = (settings: OpSettings, authentication: ClientAuthentication): boolean => {
    return (/* session/pkce/public-required */ ($.isKind(authentication, "NoAuthentication"))) ||
      (/* session/pkce/all-required */ (settings.pkce === PkceRequirement.AllClients));
  };

  /** scope の値を、リクエストとメタデータと応答で使う文字列にする */
  const scopeToken = (scope: Scope): ScopeToken => {
    // session/scope/token: scope の値の文字列は openid、profile、email、address、phone とする
    switch (scope) {
      case "Openid": {
        return "openid" as ScopeToken;
      }
      case "Profile": {
        return "profile" as ScopeToken;
      }
      case "Email": {
        return "email" as ScopeToken;
      }
      case "Address": {
        return "address" as ScopeToken;
      }
      case "Phone": {
        return "phone" as ScopeToken;
      }
    }
  };

  /** scope の空白で区切った値のうち、対応するものを集める。大文字小文字を区別し、ほかの値は無視する */
  const requestedScopes = (scope: ScopeParam): $.ValueSet<Scope> => {
    const requested = $.split<ScopeToken>(scope, " ");
    return supportedScopes.fold<$.ValueSet<Scope>>(
      $.ValueSet.of<Scope>(),
      (found, supported) => (/* session/scope/understood */ $.foldList<boolean, ScopeToken>(
        requested,
        false,
        (seen, token) => seen || (token === scopeToken(supported))
      ))
        ? found.union($.ValueSet.of<Scope>(supported))
        : found
    );
  };

  /** scope の空白で区切った値に、対応しない値があるか判定する。空の要素は数えない */
  const hasUnsupportedScope = (raw: ScopeParam): boolean => {
    const known = supportedScopes.map((supported) => scopeToken(supported));
    // session/registration/scope-unknown-rejected: 登録する scope に対応しない値があれば、無視せず失敗にする
    return $.foldList<boolean, ScopeToken>(
      $.split<ScopeToken>(raw, " "),
      false,
      (seen, token) => seen || ((token !== ("" as ScopeToken)) && !known.has(token))
    );
  };

  /** クライアントに登録する scope の空白で区切った値を、集合にする。大文字小文字を区別し、対応しない値があれば失敗を返す */
  const parseRegisteredScopes = (raw: ScopeParam): $.Result<$.ValueSet<Scope>, RegisteredScopeError> => {
    if (hasUnsupportedScope(raw)) {
      return $.err<$.ValueSet<Scope>, RegisteredScopeError>(RegisteredScopeError.UnknownValue);
    }
    return $.ok<$.ValueSet<Scope>, RegisteredScopeError>(requestedScopes(raw));
  };

  /** 与えた scope を、openid、profile、email、address、phone の順に空白で区切った文字列にする */
  const grantedScope = (scopes: $.ValueSet<Scope>): GrantedScope => {
    const given = scopes.map((scope) => scopeToken(scope));
    return $.join<GrantedScope>(
      $.filterList<ScopeToken>(
        [
          scopeToken(Scope.Openid),
          scopeToken(Scope.Profile),
          scopeToken(Scope.Email),
          scopeToken(Scope.Address),
          scopeToken(Scope.Phone)
        ],
        (token) => /* session/token-response/scope */ given.has(token)
      ),
      " "
    );
  };

  /** 求められた scope に openid があるか判定する */
  const includesOpenid = (scopes: $.ValueSet<Scope>): boolean => {
    // session/scope/openid: 認可リクエストの scope は openid を含む
    return scopes.has(Scope.Openid);
  };

  /** code_challenge があるとき、変換の方法が S256 か判定する。方法が無ければ plain を意味するため、対応しない */
  const challengeMethodSupported = (params: StartParams): boolean => {
    // session/pkce/method-supported: code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない
    return ($.equals(params.codeChallenge, $.none<CodeChallenge>())) ||
      supportedChallengeMethods.has(params.challengeMethod);
  };

  /** 宛先と prompt 以外のパラメーターを検証し、受け付けられなければ、エラーを返す。scopes には、理解する scope のうち、クライアントの登録内容に含まれる値を渡す。エラーをリダイレクトで返すかは startFailureOf が決める */
  const parameterError = (params: StartParams, scopes: $.ValueSet<Scope>): $.Option<RedirectError> => {
    // session/parameter/malformed: 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする
    if (params.malformed) {
      return $.some<RedirectError>(RedirectError.InvalidRequest);
    }
    // session/parameter/request-object: request パラメーターがあれば、request_not_supported の失敗にする
    if (params.requestObject === RequestObjectUse.Request) {
      return $.some<RedirectError>(RedirectError.RequestNotSupported);
    }
    // session/parameter/request-uri: request_uri パラメーターがあれば、request_uri_not_supported の失敗にする
    if (params.requestObject === RequestObjectUse.RequestUri) {
      return $.some<RedirectError>(RedirectError.RequestUriNotSupported);
    }
    // session/parameter/response-type-missing: response_type が無ければ、invalid_request の失敗にする
    if (params.responseType === ("" as ResponseTypeParam)) {
      return $.some<RedirectError>(RedirectError.InvalidRequest);
    }
    // session/parameter/response-type-code: response_type が code でなければ、unsupported_response_type の失敗にする
    if (!supportedResponseTypes.has(params.responseType)) {
      return $.some<RedirectError>(RedirectError.UnsupportedResponseType);
    }
    // session/parameter/scope-openid: scope に openid が無ければ、invalid_scope の失敗にする
    if (!includesOpenid(scopes)) {
      return $.some<RedirectError>(RedirectError.InvalidScope);
    }
    if (challengeMethodSupported(params)) {
      return $.none<RedirectError>();
    }
    return $.some<RedirectError>(RedirectError.InvalidRequest);
  };

  /** redirect_uri がクライアントの登録内容と一致するか検証し、一致しなければリダイレクトしない失敗の理由を返す */
  const checkDestination = (registeredClient: ClientRegistration, uri: RedirectUri): $.Option<NoRedirectReason> => {
    // session/destination/registered-uri: redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない
    if (registeredClient.redirectUris.some(
      (registered) => redirectUriMatches(effectiveApplicationType(registeredClient.applicationType), registered, uri)
    )) {
      return $.none<NoRedirectReason>();
    }
    return $.some<NoRedirectReason>(NoRedirectReason.MismatchedRedirectUri);
  };

  /** client_id の今の登録内容の出どころを決める。登録済みの client_id は事前の登録とし、ほかは文書とする */
  const registrationSourceOf = (client: ClientId): RegistrationSource => {
    // session/registration-source/preregistered: 登録済みの client_id の出どころは事前の登録とし、登録済みでない client_id の出どころは文書とする
    if (registeredClients.has(client)) {
      return RegistrationSource.Preregistered;
    }
    return RegistrationSource.Document;
  };

  /** 認可リクエストのクライアントが、開始時の出どころのまま、今も有効か判定する */
  const registrationStillValid = (req: AuthRequest): boolean => {
    // session/request/validity-by-source: リクエストが今も有効かは、開始時の出どころごとに判定する
    const $1 = req.source;
    switch ($1) {
      case "Preregistered": {
        // session/request/still-registered: 事前の登録で始めたリクエストは、client_id が今も登録済みの間だけ有効である
        if (registeredClients.has(req.client)) {
          // session/request/registered-destination-kept: 事前の登録で始めたリクエストは、redirect_uri が今の登録内容と一致する間だけ有効である
          const $2 = checkDestination(registeredClients.get(req.client), req.redirectUri);
          switch ($2.kind) {
            case "Some": {
              return false;
            }
            case "None": {
              return true;
            }
          }
        }
        return false;
      }
      case "Document": {
        // session/request/still-document: 文書で始めたリクエストは、client_id に文書を使う間だけ有効である
        return usesMetadataDocument(req.client);
      }
    }
  };

  /** prompt の値の文字列を列挙値へ変換する。大文字小文字を区別する */
  const promptOfToken = (token: PromptToken): $.Option<Prompt> => {
    // session/prompt/value-none: none を prompt=none として解釈する
    if (token === ("none" as PromptToken)) {
      return $.some<Prompt>(Prompt.None);
    }
    // session/prompt/value-login: login を prompt=login として解釈する
    if (token === ("login" as PromptToken)) {
      return $.some<Prompt>(Prompt.Login);
    }
    // session/prompt/value-consent: consent を prompt=consent として解釈する
    if (token === ("consent" as PromptToken)) {
      return $.some<Prompt>(Prompt.Consent);
    }
    // session/prompt/value-select-account: select_account を prompt=select_account として解釈する
    if (token === ("select_account" as PromptToken)) {
      return $.some<Prompt>(Prompt.SelectAccount);
    }
    // session/prompt/value-create: create を prompt=create として解釈する
    if (token === ("create" as PromptToken)) {
      return $.some<Prompt>(Prompt.Create);
    }
    return $.none<Prompt>();
  };

  /** prompt を空白区切りで分解し、未知の値があれば拒否する */
  const parsePrompt = (raw: PromptParam): $.Result<$.ValueSet<Prompt>, PromptError> => {
    return $.foldList<$.Result<$.ValueSet<Prompt>, PromptError>, PromptToken>(
      $.split<PromptToken>(raw, " "),
      $.ok<$.ValueSet<Prompt>, PromptError>($.ValueSet.of<Prompt>()),
      (acc, token) => {
        switch (acc.kind) {
          case "Ok": {
            const found = acc.value;
            // session/prompt/unknown-value-rejected: 理解できない prompt の値は、無視せずエラーにする
            const $1 = promptOfToken(token);
            switch ($1.kind) {
              case "Some": {
                const value = $1.value;
                return $.ok<$.ValueSet<Prompt>, PromptError>(found.union($.ValueSet.of<Prompt>(value)));
              }
              case "None": {
                return $.err<$.ValueSet<Prompt>, PromptError>(PromptError.UnknownValue);
              }
            }
          }
          case "Err": {
            const failure = acc.value;
            return $.err<$.ValueSet<Prompt>, PromptError>(failure);
          }
        }
      }
    );
  };

  /** none または create を他の値と併用していないか判定する */
  const hasPromptConflict = (prompts: $.ValueSet<Prompt>): boolean => {
    return (/* session/prompt/none-alone */ (prompts.has(Prompt.None) && (prompts.size > $.int(1)))) ||
      (/* session/prompt/create-alone */ (prompts.has(Prompt.Create) && (prompts.size > $.int(1))));
  };

  /** max_age=0 を prompt=login と同じ扱いにした prompt の集合を返す */
  const effectivePrompts = (prompts: $.ValueSet<Prompt>, maxAge: $.Option<Duration>): $.ValueSet<Prompt> => {
    switch (maxAge.kind) {
      case "Some": {
        const limit = maxAge.value;
        // session/max-age/zero-is-login: max_age=0 を prompt=login と同じ扱いにする
        if ($.seconds(limit) === $.int(0)) {
          return prompts.union($.ValueSet.of<Prompt>(Prompt.Login));
        }
        return prompts;
      }
      case "None": {
        // session/max-age/absent-keeps-prompts: max_age が無ければ、prompt を変えない
        return prompts;
      }
    }
  };

  /** id_token_hint のアカウントと異なるか判定する */
  const hintMismatch = (hint: $.Option<AccountId>, account: AccountId): boolean => {
    switch (hint.kind) {
      case "Some": {
        const hinted = hint.value;
        // session/hint/subject-mismatch: id_token_hint の利用者と異なるアカウントには肯定応答を返さない
        return hinted !== account;
      }
      case "None": {
        // session/hint/absent-no-mismatch: id_token_hint が無ければ、不一致としない
        return false;
      }
    }
  };

  /** 対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める */
  const candidates = (
    hint: $.Option<AccountId>,
    selected: $.Option<AccountId>,
    loggedIn: $.ValueSet<AccountId>
  ): $.ValueSet<AccountId> => {
    // session/target/candidates-selected-first: 選択済みのアカウントがあれば、それだけを候補にする
    switch (selected.kind) {
      case "Some": {
        const chosen = selected.value;
        return $.ValueSet.of<AccountId>(chosen);
      }
      case "None": {
        // session/target/candidates-hint-before-logged-in: 選択済みが無ければ、id_token_hint のアカウントをログイン済みのアカウントより先に候補にする
        switch (hint.kind) {
          case "Some": {
            const hinted = hint.value;
            return $.ValueSet.of<AccountId>(hinted);
          }
          case "None": {
            return loggedIn;
          }
        }
      }
    }
  };

  /** 候補がちょうど1つのときだけ、そのアカウントを返す */
  const soleCandidate = (pool: $.ValueSet<AccountId>): $.Option<AccountId> => {
    // session/target/sole-candidate: 対象アカウントは、候補がちょうど1つのときだけ決まる
    if (pool.size === $.int(1)) {
      return pool.fold<$.Option<AccountId>>($.none<AccountId>(), (_found, account) => $.some<AccountId>(account));
    }
    return $.none<AccountId>();
  };

  /** ログイン済みのアカウントのうち、選んでも id_token_hint と矛盾しないものを返す */
  const selectableAccounts = (hint: $.Option<AccountId>, loggedIn: $.ValueSet<AccountId>): $.ValueSet<AccountId> => {
    switch (hint.kind) {
      case "Some": {
        const hinted = hint.value;
        // session/target/selectable-hinted: id_token_hint があれば、そのアカウントがログイン済みのときに限り、それだけを選択できる
        if (loggedIn.has(hinted)) {
          return $.ValueSet.of<AccountId>(hinted);
        }
        return $.ValueSet.of<AccountId>();
      }
      case "None": {
        // session/target/selectable-without-hint: id_token_hint が無ければ、ログイン済みのすべてのアカウントを選択できる
        return loggedIn;
      }
    }
  };

  /** prompt=create が未実施か判定する */
  const needsCreate = (prompts: $.ValueSet<Prompt>, done: $.ValueSet<Operation>): boolean => {
    // session/prompt-create/pending: prompt=create のリクエスト内の登録が未実施なら、登録を求める
    return prompts.has(Prompt.Create) && !done.has(Operation.Create);
  };

  /** アカウントの選択が必要か判定する */
  const needsSelect = (
    prompts: $.ValueSet<Prompt>,
    done: $.ValueSet<Operation>,
    pool: $.ValueSet<AccountId>,
    selectable: $.ValueSet<AccountId>
  ): boolean => {
    return (/* session/prompt-select-account/pending */ ((prompts.has(Prompt.SelectAccount) &&
      !done.has(Operation.SelectAccount)) &&
      (selectable.size > $.int(0)))) ||
      (/* session/prompt-select-account/ambiguous-target */ (pool.size > $.int(1)));
  };

  /** prompt=login のリクエスト内の認証が未実施か判定する */
  const promptedLogin = (prompts: $.ValueSet<Prompt>, done: $.ValueSet<Operation>): boolean => {
    // session/prompt-login/pending: prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める
    return prompts.has(Prompt.Login) && !done.has(Operation.Login);
  };

  /** 対象アカウントが操作したブラウザにログインしていないか判定する */
  const sessionMissing = (target: $.Option<AccountId>, loggedIn: $.ValueSet<AccountId>): boolean => {
    switch (target.kind) {
      case "Some": {
        const account = target.value;
        // session/authentication/target-not-logged-in: 対象アカウントがログインしていなければ、認証を試みる
        return !loggedIn.has(account);
      }
      case "None": {
        // session/authentication/undetermined-needs-login: 対象アカウントが決まらなければ、認証が必要とする
        return true;
      }
    }
  };

  /** アカウントの最後の認証からの経過時間が max_age を超えているか判定する */
  const expiredAuth = (
    account: AccountId,
    session: $.ValueMap<AccountId, $.Int>,
    maxAge: $.Option<Duration>,
    now: $.Int
  ): boolean => {
    switch (maxAge.kind) {
      case "Some": {
        const limit = maxAge.value;
        // session/max-age/has-authentication: アカウントの最後の認証の記録がある
        if (session.has(account)) {
          // session/max-age/expired: 最後の認証からの経過時間が max_age を超えたら、再認証を試みる
          return ($.sub(now, session.get(account))) > $.seconds(limit);
        }
        return false;
      }
      case "None": {
        // session/max-age/absent-not-expired: max_age が無ければ、期限切れとしない
        return false;
      }
    }
  };

  /** アカウントがこのリクエスト内で認証し、ブラウザのログインの認証時刻がその記録の時刻以上か判定する */
  const authenticatedInRequest = (
    authenticated: $.Option<Authentication>,
    account: AccountId,
    session: $.ValueMap<AccountId, $.Int>
  ): boolean => {
    switch (authenticated.kind) {
      case "Some": {
        const record = authenticated.value;
        // session/max-age/request-login-recorded: このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている
        if ((record.account === account) && session.has(account)) {
          // session/max-age/login-not-older: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である
          return session.get(account) >= record.at;
        }
        return false;
      }
      case "None": {
        // session/max-age/no-request-authentication: リクエスト内の認証の記録が無ければ、認証していないとする
        return false;
      }
    }
  };

  /** 最後の認証からの経過時間が max_age を超え、かつこのリクエスト内で認証していないか判定する */
  const authStale = (
    target: $.Option<AccountId>,
    session: $.ValueMap<AccountId, $.Int>,
    maxAge: $.Option<Duration>,
    now: $.Int,
    authenticated: $.Option<Authentication>
  ): boolean => {
    switch (target.kind) {
      case "Some": {
        const account = target.value;
        return expiredAuth(account, session, maxAge, now) && !authenticatedInRequest(authenticated, account, session);
      }
      case "None": {
        // session/max-age/no-target-not-stale: 対象アカウントが決まらなければ、期限切れの判定をしない
        return false;
      }
    }
  };

  /** ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前か判定する */
  const requestLoginOutdated = (
    authenticated: $.Option<Authentication>,
    target: $.Option<AccountId>,
    session: $.ValueMap<AccountId, $.Int>
  ): boolean => {
    switch (authenticated.kind) {
      case "Some": {
        const record = authenticated.value;
        // session/login/request-record-of-target: このリクエスト内の認証の記録が対象アカウントのもので、ブラウザがそのアカウントにログインしている
        if (($.equals(target, $.some<AccountId>(record.account))) && session.has(record.account)) {
          // session/login/older-than-request: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前なら、認証を求める
          return session.get(record.account) < record.at;
        }
        return false;
      }
      case "None": {
        // session/login/no-request-record-not-outdated: リクエスト内の認証の記録が無ければ、ログインが古いとしない
        return false;
      }
    }
  };

  /** 認証が必要か判定する */
  const needsLogin = (
    prompts: $.ValueSet<Prompt>,
    pending: PendingState,
    target: $.Option<AccountId>,
    session: $.ValueMap<AccountId, $.Int>,
    maxAge: $.Option<Duration>,
    now: $.Int
  ): boolean => {
    return ((promptedLogin(prompts, pending.done) || sessionMissing(target, session.keys())) ||
      authStale(target, session, maxAge, now, pending.authenticated)) ||
      requestLoginOutdated(pending.authenticated, target, session);
  };

  /** prompt=consent のリクエスト内の同意が未実施か判定する */
  const consentPrompted = (prompts: $.ValueSet<Prompt>, done: $.ValueSet<Operation>): boolean => {
    // session/prompt-consent/pending: prompt=consent のリクエスト内の同意が未実施なら、同意を求める
    return prompts.has(Prompt.Consent) && !done.has(Operation.Consent);
  };

  /** 求められた scope のうち、対象アカウントが、同じ出どころのクライアントに同意していないものがあるか判定する */
  const consentMissing = (
    consents: $.ValueSet<Consent>,
    target: $.Option<AccountId>,
    client: ClientId,
    source: RegistrationSource,
    scopes: $.ValueSet<Scope>
  ): boolean => {
    switch (target.kind) {
      case "Some": {
        const account = target.value;
        // session/consent/missing: 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める
        return !scopes.every(
          (scope) => consents.has(Consent.of({ account: account, client: client, source: source, scope: scope }))
        );
      }
      case "None": {
        // session/consent/undetermined-needs-consent: 対象アカウントが決まらなければ、同意が必要とする
        return true;
      }
    }
  };

  /** 同意が必要か判定する */
  const needsConsent = (
    prompts: $.ValueSet<Prompt>,
    done: $.ValueSet<Operation>,
    consents: $.ValueSet<Consent>,
    target: $.Option<AccountId>,
    client: ClientId,
    source: RegistrationSource,
    scopes: $.ValueSet<Scope>
  ): boolean => {
    return consentPrompted(prompts, done) || consentMissing(consents, target, client, source, scopes);
  };

  /** 次に必要な操作を、状態から導出する。順序は create、select_account、login、consent */
  const nextOperation = (req: AuthRequest, pending: PendingState, ctx: Context, now: $.Int): Decision => {
    const prompts = effectivePrompts(req.prompts, req.maxAge);
    const done = pending.done;
    const loggedIn = ctx.session.keys();
    const pool = candidates(req.idTokenHint, pending.selected, loggedIn);
    const target = soleCandidate(pool);
    // session/operation-order/create: create を最初に判定する
    if (needsCreate(prompts, done)) {
      return Decision.NeedsOperation(Operation.Create);
    }
    // session/operation-order/select-account: create の次に select_account を判定する
    if (needsSelect(prompts, done, pool, selectableAccounts(req.idTokenHint, loggedIn))) {
      return Decision.NeedsOperation(Operation.SelectAccount);
    }
    // session/operation-order/login: select_account の次に login を判定する
    if (needsLogin(prompts, pending, target, ctx.session, req.maxAge, now)) {
      return Decision.NeedsOperation(Operation.Login);
    }
    // session/operation-order/consent: login の次に consent を判定する
    if (needsConsent(prompts, done, ctx.consents, target, req.client, req.source, req.scopes)) {
      return Decision.NeedsOperation(Operation.Consent);
    }
    // session/target/ready-or-login: 必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める
    switch (target.kind) {
      case "Some": {
        const account = target.value;
        return Decision.Ready(account);
      }
      case "None": {
        return Decision.NeedsOperation(Operation.Login);
      }
    }
  };

  /** prompt=none のときに、画面なしでは実行できない操作に対応するエラーコードを返す */
  const errorFor = (operation: Operation): RedirectError => {
    // session/error-code/account-selection-required: prompt=none で選択が必要なときは account_selection_required を返す
    if (operation === Operation.SelectAccount) {
      return RedirectError.AccountSelectionRequired;
    }
    // session/error-code/login-required: prompt=none で認証が必要なときは login_required を返す
    if (operation === Operation.Login) {
      return RedirectError.LoginRequired;
    }
    // session/error-code/consent-required: prompt=none で同意が必要なときは consent_required を返す
    if (operation === Operation.Consent) {
      return RedirectError.ConsentRequired;
    }
    return RedirectError.InvalidRequest;
  };

  /** アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す */
  const authTimeOf = (session: $.ValueMap<AccountId, $.Int>, account: AccountId, now: $.Int): $.Int => {
    // session/auth-time/recorded: 最後の認証の時刻を認可コードに記録する
    if (session.has(account)) {
      return session.get(account);
    }
    return now;
  };

  /** 必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする */
  const authorize = (req: AuthRequest, pending: PendingState, ctx: Context, now: $.Int): Authorization => {
    const $1 = nextOperation(req, pending, ctx, now);
    switch ($1.kind) {
      case "Ready": {
        // session/authorize/grant-when-ready: 必要な操作が残っていなければ、コードを発行する
        const account = $1.value;
        return Authorization.Granted(
          Code.of({
            account: account,
            client: req.client,
            source: req.source,
            redirectUri: req.redirectUri,
            codeChallenge: req.codeChallenge,
            nonce: req.nonce,
            scopes: req.scopes,
            authTime: authTimeOf(ctx.session, account, now),
            expiresAt: $.add(now, $.seconds(codeLifetime)),
            state: CodeState.Issued
          })
        );
      }
      case "NeedsOperation": {
        const operation = $1.value;
        // session/prompt-none/no-waiting: prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する
        if (req.prompts.has(Prompt.None)) {
          return Authorization.Rejected(Failure.Redirected(errorFor(operation)));
        }
        return Authorization.Waiting(pending);
      }
    }
  };

  /** 認可の開始の失敗を、利用者の操作なしにリダイレクトで返してよいか判定し、返してはならなければ、リダイレクトを伴わない失敗に変える。登録済みのクライアントの redirect_uri だけを、信頼する宛先とする */
  const startFailureOf = (client: ClientId, failure: Failure): Failure => {
    // session/start/failure-kept: リダイレクトを伴わない失敗は、理由を変えない
    switch (failure.kind) {
      case "Redirected": {
        const error = failure.value;
        // session/start/trusted-destination: 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである
        if (registeredClients.has(client)) {
          return Failure.Redirected(error);
        }
        return Failure.NotRedirected(NoRedirectReason.UntrustedDestination);
      }
      case "NotRedirected": {
        const reason = failure.value;
        return Failure.NotRedirected(reason);
      }
    }
  };

  /** 認可リクエストを検証して開始する。宛先の誤りと、文書が無いか検証に失敗した場合は、リダイレクトを伴わない失敗にする。文書で登録するクライアントのリクエストは、ほかの理由の失敗でも、リダイレクトを伴わない失敗にする */
  const startRequest = (
    params: StartParams,
    ctx: Context,
    now: $.Int,
    codeId: CodeId,
    binding: RequestBindingId,
    settings: OpSettings
  ): Started => {
    const $1 = registrationOf(params.client, params.document);
    switch ($1.kind) {
      case "Err": {
        // session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
        const reason = $1.value;
        return Started.of({
          request: AuthRequest.of({
            binding: binding,
            client: params.client,
            source: registrationSourceOf(params.client),
            redirectUri: params.redirectUri,
            scopes: $.ValueSet.of<Scope>(),
            prompts: $.ValueSet.of<Prompt>(),
            maxAge: params.maxAge,
            idTokenHint: params.idTokenHint,
            codeChallenge: params.codeChallenge,
            nonce: params.nonce,
            clientState: params.clientState,
            expiresAt: requestExpiryAt(now),
            state: RequestState.Failed(startFailureOf(params.client, Failure.NotRedirected(reason)))
          }),
          code: $.none<Code>()
        });
      }
      case "Ok": {
        const registration = $1.value;
        const $2 = checkDestination(registration, params.redirectUri);
        switch ($2.kind) {
          case "Some": {
            // session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
            const reason_2 = $2.value;
            return Started.of({
              request: AuthRequest.of({
                binding: binding,
                client: params.client,
                source: registrationSourceOf(params.client),
                redirectUri: params.redirectUri,
                scopes: $.ValueSet.of<Scope>(),
                prompts: $.ValueSet.of<Prompt>(),
                maxAge: params.maxAge,
                idTokenHint: params.idTokenHint,
                codeChallenge: params.codeChallenge,
                nonce: params.nonce,
                clientState: params.clientState,
                expiresAt: requestExpiryAt(now),
                state: RequestState.Failed(startFailureOf(params.client, Failure.NotRedirected(reason_2)))
              }),
              code: $.none<Code>()
            });
          }
          case "None": {
            const granted = requestedScopes(params.scope).filter(
              (requested) => /* session/start/registered-scope */ registration.scopes.has(requested)
            );
            const $3 = parameterError(params, granted);
            switch ($3.kind) {
              case "Some": {
                // session/start/parameter-rejected: 宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーの失敗にする
                const error = $3.value;
                return Started.of({
                  request: AuthRequest.of({
                    binding: binding,
                    client: params.client,
                    source: registrationSourceOf(params.client),
                    redirectUri: params.redirectUri,
                    scopes: granted,
                    prompts: $.ValueSet.of<Prompt>(),
                    maxAge: params.maxAge,
                    idTokenHint: params.idTokenHint,
                    codeChallenge: params.codeChallenge,
                    nonce: params.nonce,
                    clientState: params.clientState,
                    expiresAt: requestExpiryAt(now),
                    state: RequestState.Failed(startFailureOf(params.client, Failure.Redirected(error)))
                  }),
                  code: $.none<Code>()
                });
              }
              case "None": {
                const $4 = parsePrompt(params.prompt);
                switch ($4.kind) {
                  case "Err": {
                    // session/start/prompt-rejected: prompt を分解できなければ、invalid_request の失敗にする
                    return Started.of({
                      request: AuthRequest.of({
                        binding: binding,
                        client: params.client,
                        source: registrationSourceOf(params.client),
                        redirectUri: params.redirectUri,
                        scopes: granted,
                        prompts: $.ValueSet.of<Prompt>(),
                        maxAge: params.maxAge,
                        idTokenHint: params.idTokenHint,
                        codeChallenge: params.codeChallenge,
                        nonce: params.nonce,
                        clientState: params.clientState,
                        expiresAt: requestExpiryAt(now),
                        state: RequestState.Failed(
                          startFailureOf(params.client, Failure.Redirected(RedirectError.InvalidRequest))
                        )
                      }),
                      code: $.none<Code>()
                    });
                  }
                  case "Ok": {
                    const prompts = $4.value;
                    if (hasPromptConflict(prompts)) {
                      return Started.of({
                        request: AuthRequest.of({
                          binding: binding,
                          client: params.client,
                          source: registrationSourceOf(params.client),
                          redirectUri: params.redirectUri,
                          scopes: granted,
                          prompts: prompts,
                          maxAge: params.maxAge,
                          idTokenHint: params.idTokenHint,
                          codeChallenge: params.codeChallenge,
                          nonce: params.nonce,
                          clientState: params.clientState,
                          expiresAt: requestExpiryAt(now),
                          state: RequestState.Failed(
                            startFailureOf(params.client, Failure.Redirected(RedirectError.InvalidRequest))
                          )
                        }),
                        code: $.none<Code>()
                      });
                    }
                    // session/start/pkce-missing: PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする
                    if (($.equals(params.codeChallenge, $.none<CodeChallenge>())) &&
                      pkceRequired(settings, registration.authentication)) {
                      return Started.of({
                        request: AuthRequest.of({
                          binding: binding,
                          client: params.client,
                          source: registrationSourceOf(params.client),
                          redirectUri: params.redirectUri,
                          scopes: granted,
                          prompts: prompts,
                          maxAge: params.maxAge,
                          idTokenHint: params.idTokenHint,
                          codeChallenge: params.codeChallenge,
                          nonce: params.nonce,
                          clientState: params.clientState,
                          expiresAt: requestExpiryAt(now),
                          state: RequestState.Failed(
                            startFailureOf(params.client, Failure.Redirected(RedirectError.InvalidRequest))
                          )
                        }),
                        code: $.none<Code>()
                      });
                    }
                    const base = AuthRequest.of({
                      binding: binding,
                      client: params.client,
                      source: registrationSourceOf(params.client),
                      redirectUri: params.redirectUri,
                      scopes: granted,
                      prompts: prompts,
                      maxAge: params.maxAge,
                      idTokenHint: params.idTokenHint,
                      codeChallenge: params.codeChallenge,
                      nonce: params.nonce,
                      clientState: params.clientState,
                      expiresAt: requestExpiryAt(now),
                      state: RequestState.Pending(initialPending)
                    });
                    // session/start/authorization-outcome: 認可の結果を、リクエストの状態に対応づける
                    const $5 = authorize(base, initialPending, ctx, now);
                    switch ($5.kind) {
                      case "Waiting": {
                        const pending = $5.value;
                        return Started.of({
                          request: AuthRequest.of({ ...base, state: RequestState.Pending(pending) }),
                          code: $.none<Code>()
                        });
                      }
                      case "Granted": {
                        const code = $5.value;
                        return Started.of({
                          request: AuthRequest.of({ ...base, state: RequestState.Issued(codeId) }),
                          code: $.some<Code>(code)
                        });
                      }
                      case "Rejected": {
                        const failure = $5.value;
                        return Started.of({
                          request: AuthRequest.of({
                            ...base,
                            state: RequestState.Failed(startFailureOf(params.client, failure))
                          }),
                          code: $.none<Code>()
                        });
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
  };

  /** 提示した値が、リクエストの開始時に発行した Cookie のダイジェストと一致するか判定する */
  const originMatches = (presented: $.Option<RequestBindingId>, req: AuthRequest): boolean => {
    // session/request/same-browser: 操作は、リクエストの開始時に発行した Cookie の値を示すブラウザからだけ受け付ける
    return $.equals(presented, $.some<RequestBindingId>(req.binding));
  };

  /** 認可リクエストが期限内か判定する */
  const requestFresh = (req: AuthRequest, now: $.Int): boolean => {
    // session/request/not-expired: 認可リクエストは、現在時刻が期限より前の間だけ続けられる
    return now < req.expiresAt;
  };

  /** 操作を受け付けられるか判定する。リクエストの Cookie の値が一致し、期限内の操作待ちで、クライアントが開始時の出どころのまま有効で、次に必要な操作と一致するときだけ受け付ける */
  const acceptOperation = (
    req: AuthRequest,
    presented: $.Option<RequestBindingId>,
    ctx: Context,
    now: $.Int,
    operation: Operation
  ): $.Result<PendingState, Refusal> => {
    if (!originMatches(presented, req)) {
      return $.err<PendingState, Refusal>(Refusal.WrongBrowser);
    }
    if (!requestFresh(req, now)) {
      return $.err<PendingState, Refusal>(Refusal.NotPending);
    }
    if (!registrationStillValid(req)) {
      return $.err<PendingState, Refusal>(Refusal.NotPending);
    }
    // session/operation/pending-only: 操作は、操作待ちのリクエストだけが受け付ける
    const $1 = req.state;
    switch ($1.kind) {
      case "Pending": {
        const pending = $1.value;
        const $2 = nextOperation(req, pending, ctx, now);
        switch ($2.kind) {
          case "NeedsOperation": {
            const following = $2.value;
            // session/operation/next-only: 次に必要な操作と一致する操作だけを受け付ける
            if (following === operation) {
              return $.ok<PendingState, Refusal>(pending);
            }
            return $.err<PendingState, Refusal>(Refusal.NotNextOperation);
          }
          case "Ready": {
            // session/operation/none-when-ready: 必要な操作が残っていなければ、操作を受け付けない
            return $.err<PendingState, Refusal>(Refusal.NotNextOperation);
          }
        }
      }
      case "Issued": {
        return $.err<PendingState, Refusal>(Refusal.NotPending);
      }
      case "Failed": {
        return $.err<PendingState, Refusal>(Refusal.NotPending);
      }
    }
  };

  /** 操作の結果を反映する。id_token_hint と異なるアカウントなら login_required で失敗にする */
  const settle = (
    req: AuthRequest,
    ctx: Context,
    account: AccountId,
    done: $.ValueSet<Operation>,
    authenticated: $.Option<Authentication>
  ): Advance => {
    return Advance.of({
      context: ctx,
      request: AuthRequest.of({
        ...req,
        state: hintMismatch(req.idTokenHint, account)
          ? RequestState.Failed(Failure.Redirected(RedirectError.LoginRequired))
          : RequestState.Pending(
            PendingState.of({ selected: $.some<AccountId>(account), done: done, authenticated: authenticated })
          )
      })
    });
  };

  /** 認証の記録のうち、指定したアカウントのものだけを残す */
  const authenticationFor = (authenticated: $.Option<Authentication>, account: AccountId): $.Option<Authentication> => {
    switch (authenticated.kind) {
      case "Some": {
        const record = authenticated.value;
        // session/max-age/record-of-account: リクエスト内の認証の記録は、対象アカウントのものだけを残す
        if (record.account === account) {
          return $.some<Authentication>(record);
        }
        return $.none<Authentication>();
      }
      case "None": {
        return $.none<Authentication>();
      }
    }
  };

  /** ログイン済みのアカウントを選択する。別のアカウントを選び直したら、以前の認証の記録を残さない */
  const selectAccount = (
    req: AuthRequest,
    presented: $.Option<RequestBindingId>,
    account: AccountId,
    ctx: Context,
    now: $.Int
  ): $.Result<Advance, Refusal> => {
    const $1 = acceptOperation(req, presented, ctx, now, Operation.SelectAccount);
    switch ($1.kind) {
      case "Err": {
        const refusal = $1.value;
        return $.err<Advance, Refusal>(refusal);
      }
      case "Ok": {
        const pending = $1.value;
        // session/select-account/logged-in: 選択できるのは、操作したブラウザにログイン済みのアカウントだけである
        if (ctx.session.has(account)) {
          return $.ok<Advance, Refusal>(
            settle(
              req,
              ctx,
              account,
              pending.done.union($.ValueSet.of<Operation>(Operation.SelectAccount)),
              authenticationFor(pending.authenticated, account)
            )
          );
        }
        return $.err<Advance, Refusal>(Refusal.NotLoggedIn);
      }
    }
  };

  /** リクエスト内で再認証する。選択済みのアカウントがあればそのアカウントだけが認証できる。認証したアカウントと時刻を記録する */
  const loginAccount = (
    req: AuthRequest,
    presented: $.Option<RequestBindingId>,
    account: AccountId,
    ctx: Context,
    now: $.Int
  ): $.Result<Advance, Refusal> => {
    const $1 = acceptOperation(req, presented, ctx, now, Operation.Login);
    switch ($1.kind) {
      case "Err": {
        const refusal = $1.value;
        return $.err<Advance, Refusal>(refusal);
      }
      case "Ok": {
        const pending = $1.value;
        // session/login/known-account: 登録済みのアカウントだけが認証できる
        if (!ctx.accounts.has(account)) {
          return $.err<Advance, Refusal>(Refusal.UnknownAccount);
        }
        const $2 = pending.selected;
        switch ($2.kind) {
          case "Some": {
            const chosen = $2.value;
            // session/login/selected-account: 選択済みのアカウントがあれば、そのアカウントだけが認証できる
            if (chosen !== account) {
              return $.err<Advance, Refusal>(Refusal.AccountMismatch);
            }
            return $.ok<Advance, Refusal>(
              settle(
                req,
                Context.of({ ...ctx, session: ctx.session.put(account, now) }),
                account,
                pending.done.union($.ValueSet.of<Operation>(Operation.Login)).union(
                  ((): $.ValueSet<Operation> => {
                    const $3 = pending.selected;
                    switch ($3.kind) {
                      case "Some": {
                        return $.ValueSet.of<Operation>();
                      }
                      case "None": {
                        // session/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
                        return $.ValueSet.of<Operation>(Operation.SelectAccount);
                      }
                    }
                  })()
                ),
                $.some<Authentication>(Authentication.of({ account: account, at: now }))
              )
            );
          }
          case "None": {
            // session/login/no-selection-any-account: 選択済みのアカウントが無ければ、登録済みのどのアカウントも認証できる
            return $.ok<Advance, Refusal>(
              settle(
                req,
                Context.of({ ...ctx, session: ctx.session.put(account, now) }),
                account,
                pending.done.union($.ValueSet.of<Operation>(Operation.Login)).union(
                  ((): $.ValueSet<Operation> => {
                    const $4 = pending.selected;
                    switch ($4.kind) {
                      case "Some": {
                        return $.ValueSet.of<Operation>();
                      }
                      case "None": {
                        // session/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
                        return $.ValueSet.of<Operation>(Operation.SelectAccount);
                      }
                    }
                  })()
                ),
                $.some<Authentication>(Authentication.of({ account: account, at: now }))
              )
            );
          }
        }
      }
    }
  };

  /** 対象アカウントが、クライアントが求めた scope のすべてに、このリクエスト内で同意する。account には、同意画面に表示したアカウントを渡す */
  const giveConsent = (
    req: AuthRequest,
    presented: $.Option<RequestBindingId>,
    account: AccountId,
    ctx: Context,
    now: $.Int
  ): $.Result<Advance, Refusal> => {
    const $1 = acceptOperation(req, presented, ctx, now, Operation.Consent);
    switch ($1.kind) {
      case "Err": {
        const refusal = $1.value;
        return $.err<Advance, Refusal>(refusal);
      }
      case "Ok": {
        const pending = $1.value;
        // session/consent/target-required: 対象アカウントが決まらないうちは、同意を受け付けない
        const $2 = soleCandidate(candidates(req.idTokenHint, pending.selected, ctx.session.keys()));
        switch ($2.kind) {
          case "Some": {
            const target = $2.value;
            // session/consent/displayed-account: 同意画面に表示したアカウントが、現在の対象アカウントと異なれば、同意を受け付けない
            if (target !== account) {
              return $.err<Advance, Refusal>(Refusal.AccountMismatch);
            }
            return $.ok<Advance, Refusal>(
              settle(
                req,
                Context.of({
                  ...ctx,
                  consents: ctx.consents.union(
                    req.scopes.map(
                      (scope) => Consent.of({ account: target, client: req.client, source: req.source, scope: scope })
                    )
                  )
                }),
                target,
                pending.done.union($.ValueSet.of<Operation>(Operation.Consent)),
                pending.authenticated
              )
            );
          }
          case "None": {
            return $.err<Advance, Refusal>(Refusal.NotNextOperation);
          }
        }
      }
    }
  };

  /** アカウントを新規登録し、そのアカウントでログインした状態にする。登録は認証を兼ね、ログインと同じ認証の記録を残す */
  const registerAccount = (
    req: AuthRequest,
    presented: $.Option<RequestBindingId>,
    account: AccountId,
    ctx: Context,
    now: $.Int
  ): $.Result<Advance, Refusal> => {
    const $1 = acceptOperation(req, presented, ctx, now, Operation.Create);
    switch ($1.kind) {
      case "Err": {
        const refusal = $1.value;
        return $.err<Advance, Refusal>(refusal);
      }
      case "Ok": {
        const pending = $1.value;
        // session/registration/new-account: 登録済みのアカウントは再登録しない
        if (ctx.accounts.has(account)) {
          return $.err<Advance, Refusal>(Refusal.AlreadyRegistered);
        }
        return $.ok<Advance, Refusal>(
          settle(
            req,
            Context.of({
              ...ctx,
              accounts: ctx.accounts.union($.ValueSet.of<AccountId>(account)),
              session: ctx.session.put(account, now)
            }),
            account,
            pending.done.union($.ValueSet.of<Operation>(Operation.Create, Operation.Login)),
            $.some<Authentication>(Authentication.of({ account: account, at: now }))
          )
        );
      }
    }
  };

  /** 利用者が期限内のリクエストの操作を取り消す。access_denied で失敗にする */
  const cancelRequest = (
    req: AuthRequest,
    presented: $.Option<RequestBindingId>,
    now: $.Int
  ): $.Result<AuthRequest, Refusal> => {
    if (!originMatches(presented, req)) {
      return $.err<AuthRequest, Refusal>(Refusal.WrongBrowser);
    }
    if (!requestFresh(req, now)) {
      return $.err<AuthRequest, Refusal>(Refusal.NotPending);
    }
    if (!registrationStillValid(req)) {
      return $.err<AuthRequest, Refusal>(Refusal.NotPending);
    }
    // session/cancel/pending-only: 取り消せるのは、操作待ちのリクエストだけである
    const $1 = req.state;
    switch ($1.kind) {
      case "Pending": {
        // session/cancel/access-denied: 利用者が取り消したら、access_denied で失敗にする
        return $.ok<AuthRequest, Refusal>(
          AuthRequest.of({ ...req, state: RequestState.Failed(Failure.Redirected(RedirectError.AccessDenied)) })
        );
      }
      case "Issued": {
        return $.err<AuthRequest, Refusal>(Refusal.NotPending);
      }
      case "Failed": {
        return $.err<AuthRequest, Refusal>(Refusal.NotPending);
      }
    }
  };

  /** 必要な操作が済んだ期限内のリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない */
  const completeRequest = (
    req: AuthRequest,
    presented: $.Option<RequestBindingId>,
    ctx: Context,
    now: $.Int,
    codeId: CodeId
  ): $.Result<Started, Refusal> => {
    if (!originMatches(presented, req)) {
      return $.err<Started, Refusal>(Refusal.WrongBrowser);
    }
    if (!requestFresh(req, now)) {
      return $.err<Started, Refusal>(Refusal.NotPending);
    }
    if (!registrationStillValid(req)) {
      return $.err<Started, Refusal>(Refusal.NotPending);
    }
    // session/complete/pending-only: 発行を完了できるのは、操作待ちのリクエストだけである
    const $1 = req.state;
    switch ($1.kind) {
      case "Pending": {
        const pending = $1.value;
        // session/complete/grant-only-when-ready: 必要な操作が残っていなければコードを発行し、残っていれば発行しない
        const $2 = authorize(req, pending, ctx, now);
        switch ($2.kind) {
          case "Granted": {
            const code = $2.value;
            return $.ok<Started, Refusal>(
              Started.of({
                request: AuthRequest.of({ ...req, state: RequestState.Issued(codeId) }),
                code: $.some<Code>(code)
              })
            );
          }
          case "Waiting": {
            return $.err<Started, Refusal>(Refusal.NotNextOperation);
          }
          case "Rejected": {
            return $.err<Started, Refusal>(Refusal.NotNextOperation);
          }
        }
      }
      case "Issued": {
        return $.err<Started, Refusal>(Refusal.NotPending);
      }
      case "Failed": {
        return $.err<Started, Refusal>(Refusal.NotPending);
      }
    }
  };

  /** ブラウザのログインセッションからアカウントを外す */
  const logoutAccount = (session: $.ValueMap<AccountId, $.Int>, account: AccountId): $.ValueMap<AccountId, $.Int> => {
    return session.keys().exclude($.ValueSet.of<AccountId>(account)).toMap((kept) => session.get(kept));
  };

  /** ログインと新規登録で、ログイン状態の Cookie の値を替えられるか判定する。移し先が今の値と異なり、sessions に移し先のキーが無いときだけ替えられる。空になった値はキーが残るため、移し先にできない */
  const renewable = (
    current: BrowserId,
    renewed: BrowserId,
    sessions: $.ValueMap<BrowserId, $.ValueMap<AccountId, $.Int>>
  ): boolean => {
    return (/* session/login-cookie/renewed-value */ (renewed !== current)) &&
      (/* session/login-cookie/unused-value */ !sessions.has(renewed));
  };

  /** ログイン状態を、今の値から新しい値に移す。新しい値は session を持ち、今の値は空になる。今の値のキーは、使用済みの値と分かるように残す */
  const renewSessions = (
    sessions: $.ValueMap<BrowserId, $.ValueMap<AccountId, $.Int>>,
    current: BrowserId,
    renewed: BrowserId,
    session: $.ValueMap<AccountId, $.Int>
  ): $.ValueMap<BrowserId, $.ValueMap<AccountId, $.Int>> => {
    return sessions.put(current, $.ValueMap.of<AccountId, $.Int>()).put(renewed, session);
  };

  /** コードが使用済みか、状態から読み取る */
  const isUsed = (code: Code): boolean => {
    // session/code/used-state: 認可コードの使用済みは、コードの状態から読み取る
    const $1 = code.state;
    switch ($1.kind) {
      case "Issued": {
        return false;
      }
      case "Used": {
        return true;
      }
    }
  };

  /** 使用済みコードの再提示か判定する */
  const replayDetected = (code: Code): boolean => {
    // session/code/replay-denied: 使用済みの認可コードの再提示を拒否する
    return isUsed(code);
  };

  /** 交換の client_id がコードに束縛した値と一致するか判定する */
  const clientMatches = (code: Code, client: ClientId): boolean => {
    // session/exchange/client-id-match: 交換の client_id は、コードの発行先の値と一致する
    return code.client === client;
  };

  /** 交換の redirect_uri がコードに束縛した値と完全一致するか判定する */
  const redirectMatches = (code: Code, uri: RedirectUri): boolean => {
    // session/exchange/redirect-uri-match: 交換の redirect_uri は、認可リクエストの値と一致する
    return uriExactMatch(code.redirectUri, uri);
  };

  /** code_verifier の有無と、計算した S256 の code_challenge が、コードに束縛した値と一致するか判定する */
  const verifierMatches = (code: Code, verifier: $.Option<CodeVerifier>): boolean => {
    const $1 = code.codeChallenge;
    switch ($1.kind) {
      case "Some": {
        const challenge = $1.value;
        // session/exchange/verifier-match: code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す
        switch (verifier.kind) {
          case "Some": {
            const presented = verifier.value;
            return s256Challenge(presented) === challenge;
          }
          case "None": {
            return false;
          }
        }
      }
      case "None": {
        // session/exchange/no-pkce-downgrade: code_challenge の無い認可リクエストで発行したコードは、code_verifier を付けた交換を拒否する
        return $.equals(verifier, $.none<CodeVerifier>());
      }
    }
  };

  /** 認可コードの出どころが、発行先のクライアントの今の出どころと一致するか判定する */
  const codeSourceMatches = (code: Code): boolean => {
    // session/exchange/registration-source: 認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する
    return code.source === registrationSourceOf(code.client);
  };

  /** コードが有効期限内か判定する */
  const notExpired = (code: Code, now: $.Int): boolean => {
    // session/exchange/not-expired: 有効期限を過ぎた認可コードは交換できない
    return now < code.expiresAt;
  };

  /** クライアントを認証し、コードの発行先と照合してから、コードを交換する。束縛した値がすべて一致したときだけ成功し、発行先のクライアントによる使用済みコードの再提示は拒否する */
  const exchangeCode = (
    code: Code,
    input: ExchangeInput,
    now: $.Int,
    tokenId: TokenId,
    codeId: CodeId
  ): $.Result<Granted, ExchangeError> => {
    // session/exchange/client-authenticated: 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す
    if (clientAuthenticated(input.client, input.credentials)) {
      // session/exchange/issued-client-before-replay: 使用済みかを調べる前に、コードの発行先のクライアントと出どころを確認し、どちらかが異なれば invalid_grant を返してコードもトークンも変えない
      if (clientMatches(code, input.client) && codeSourceMatches(code)) {
        if (replayDetected(code)) {
          return $.err<Granted, ExchangeError>(ExchangeError.CodeReplayed);
        }
        if ((redirectMatches(code, input.redirectUri) && verifierMatches(code, input.verifier)) &&
          notExpired(code, now)) {
          return $.ok<Granted, ExchangeError>(
            Granted.of({
              code: Code.of({ ...code, state: CodeState.Used(tokenId) }),
              token: Token.of({
                code: codeId,
                account: code.account,
                client: code.client,
                scopes: code.scopes,
                expiresAt: $.add(now, $.seconds(accessTokenLifetime)),
                idToken: idTokenClaimsOf(code, now),
                state: TokenState.Active
              })
            })
          );
        }
        return $.err<Granted, ExchangeError>(ExchangeError.InvalidGrant);
      }
      return $.err<Granted, ExchangeError>(ExchangeError.InvalidGrant);
    }
    return $.err<Granted, ExchangeError>(ExchangeError.InvalidClient);
  };

  /** コードから発行したトークンを失効させる */
  const revokeTokensOf = (tokens: $.ValueMap<TokenId, Token>, code: Code): $.ValueMap<TokenId, Token> => {
    const $1 = code.state;
    switch ($1.kind) {
      case "Issued": {
        // session/code/no-token-before-use: 使用済みでないコードから発行したトークンは無い
        return tokens;
      }
      case "Used": {
        const tokenId = $1.value;
        // session/code/revoke-tokens: 再提示されたコードから発行したトークンを失効させる
        if (tokens.has(tokenId)) {
          return tokens.put(tokenId, Token.of({ ...tokens.get(tokenId), state: TokenState.Revoked }));
        }
        return tokens;
      }
    }
  };

  /** 設定で渡すエンドポイントが、互いに異なる https の URL で、クエリもフラグメントも userinfo も含まないか判定する */
  const endpointsAllowed = (given: Endpoints): boolean => {
    // session/config/endpoints: エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない
    return ((((((((plainHttpsUri(given.authorization) && plainHttpsUri(given.token)) &&
      plainHttpsUri(given.userInfo)) &&
      plainHttpsUri(given.jwks)) &&
      (given.authorization !== given.token)) &&
      (given.authorization !== given.userInfo)) &&
      (given.authorization !== given.jwks)) &&
      (given.token !== given.userInfo)) &&
      (given.token !== given.jwks)) &&
      (given.userInfo !== given.jwks);
  };

  /** リダイレクトで返すエラーを、error パラメーターの値にする */
  const errorCodeOf = (error: RedirectError): ErrorCode => {
    // session/http/authorization-error-code: 認可応答の error は、規格が定める1つのコードとする
    switch (error) {
      case "InvalidRequest": {
        return "invalid_request" as ErrorCode;
      }
      case "LoginRequired": {
        return "login_required" as ErrorCode;
      }
      case "AccountSelectionRequired": {
        return "account_selection_required" as ErrorCode;
      }
      case "ConsentRequired": {
        return "consent_required" as ErrorCode;
      }
      case "AccessDenied": {
        return "access_denied" as ErrorCode;
      }
      case "UnsupportedResponseType": {
        return "unsupported_response_type" as ErrorCode;
      }
      case "InvalidScope": {
        return "invalid_scope" as ErrorCode;
      }
      case "RequestNotSupported": {
        return "request_not_supported" as ErrorCode;
      }
      case "RequestUriNotSupported": {
        return "request_uri_not_supported" as ErrorCode;
      }
    }
  };

  /** 認可リクエストの state を、変えずに応答の state とする */
  const echoedState = (req: AuthRequest): $.Option<ClientState> => {
    const $1 = req.clientState;
    switch ($1.kind) {
      case "Some": {
        // session/http/state-echo: 認可リクエストに state があれば、同じ値を応答に含める
        const value = $1.value;
        return $.some<ClientState>(value);
      }
      case "None": {
        return $.none<ClientState>();
      }
    }
  };

  /** 認可の結果を、検証した宛先へのリダイレクトにする */
  const redirectOf = (req: AuthRequest, result: AuthorizationResult): AuthorizationRedirect => {
    return AuthorizationRedirect.of({
      status: redirectStatus,
      destination: req.redirectUri,
      result: result,
      clientState: echoedState(req),
      issuer: issuer
    });
  };

  /** 宛先を信頼できない認可リクエストへの、リダイレクトを伴わない応答を作る */
  const errorPage = (reason: PageReason): ErrorPage => {
    return ErrorPage.of({ status: badRequestStatus, reason: reason });
  };

  /** リダイレクトできない失敗の理由を、画面に示す理由にする */
  const pageReasonOf = (reason: NoRedirectReason): PageReason => {
    // session/http/page-reason: リダイレクトできない失敗の理由を、そのまま画面に示す
    switch (reason) {
      case "UnknownClient": {
        return PageReason.UnknownClient;
      }
      case "MismatchedRedirectUri": {
        return PageReason.MismatchedRedirectUri;
      }
      case "ClientDocumentUnavailable": {
        return PageReason.ClientDocumentUnavailable;
      }
      case "ClientDocumentRejected": {
        return PageReason.ClientDocumentRejected;
      }
      case "UntrustedDestination": {
        return PageReason.UntrustedDestination;
      }
    }
  };

  /** 認可リクエストの client_id と redirect_uri を、宛先の候補として読み取る。この規則は、候補を登録値と照合しない。外側の層は、開始の操作が応答に含めた宛先だけにリダイレクトし、候補にはリダイレクトしない。外側の層は、値の無いパラメーターを先に除いてから、同じ名前のパラメーターの数を数える。外側の層は、値が無いか、2つ以上あるか、形式に合わなければ、None を渡す */
  const readDestination = (
    client: $.Option<ClientId>,
    redirectUri: $.Option<RedirectUri>
  ): $.Result<UnverifiedDestination, PageReason> => {
    // session/destination/unreadable-client: client_id を1つの値として読み取れなければ、UnknownClient の画面にする
    switch (client.kind) {
      case "Some": {
        const clientId = client.value;
        // session/destination/unreadable-redirect-uri: client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする
        switch (redirectUri.kind) {
          case "Some": {
            const uri = redirectUri.value;
            return $.ok<UnverifiedDestination, PageReason>(
              UnverifiedDestination.of({ client: clientId, redirectUri: uri })
            );
          }
          case "None": {
            return $.err<UnverifiedDestination, PageReason>(PageReason.MismatchedRedirectUri);
          }
        }
      }
      case "None": {
        return $.err<UnverifiedDestination, PageReason>(PageReason.UnknownClient);
      }
    }
  };

  /** トークンリクエストが、Authorization ヘッダーと本文の認証情報の両方か、本文の2つの方法で認証を試みたか判定する。読み取れない値と、対応しない方法の認証情報も、認証の試みに数える */
  const usesTwoMethods = (params: TokenParams): boolean => {
    // session/token-request/two-methods: Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする
    const $1 = params.header;
    switch ($1.kind) {
      case "NoHeader": {
        return $.isKind(params.bodySecret, "CombinedCredentials");
      }
      case "UnusableHeader": {
        const $2 = params.bodySecret;
        switch ($2.kind) {
          case "NoSecret": {
            return false;
          }
          case "UnreadableSecret": {
            return true;
          }
          case "ReadableSecret": {
            return true;
          }
          case "UnsupportedCredentials": {
            return true;
          }
          case "CombinedCredentials": {
            return true;
          }
        }
      }
      case "BasicHeader": {
        const $3 = params.bodySecret;
        switch ($3.kind) {
          case "NoSecret": {
            return false;
          }
          case "UnreadableSecret": {
            return true;
          }
          case "ReadableSecret": {
            return true;
          }
          case "UnsupportedCredentials": {
            return true;
          }
          case "CombinedCredentials": {
            return true;
          }
        }
      }
    }
  };

  /** Authorization ヘッダーの Basic の client_id と、本文の client_id が、両方あって異なるか判定する */
  const clientIdsDiffer = (params: TokenParams): boolean => {
    // session/token-request/client-id-mismatch: Authorization ヘッダーの Basic の client_id と本文の client_id が両方あって異なれば、食い違いとする
    const $1 = params.header;
    switch ($1.kind) {
      case "NoHeader": {
        return false;
      }
      case "UnusableHeader": {
        return false;
      }
      case "BasicHeader": {
        const basic = $1.value;
        const $2 = params.client;
        switch ($2.kind) {
          case "Some": {
            const named = $2.value;
            return named !== basic.client;
          }
          case "None": {
            return false;
          }
        }
      }
    }
  };

  /** トークンリクエストから、認証するクライアントと認証情報を1組にして取り出す。Authorization ヘッダーか本文の client_secret を読み取れない場合、対応しない方法の認証情報がある場合、2つの方法を併用した場合、client_id が無い場合は、None を渡す */
  const presentedClientOf = (params: TokenParams): $.Option<PresentedClient> => {
    // session/token-request/presented-header: Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない
    const $1 = params.header;
    switch ($1.kind) {
      case "NoHeader": {
        const $2 = params.client;
        switch ($2.kind) {
          case "Some": {
            const named = $2.value;
            // session/token-request/presented-body: Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない
            const $3 = params.bodySecret;
            switch ($3.kind) {
              case "NoSecret": {
                return $.some<PresentedClient>(
                  PresentedClient.of({ client: named, credentials: ClientCredentials.NoCredentials })
                );
              }
              case "UnreadableSecret": {
                return $.none<PresentedClient>();
              }
              case "ReadableSecret": {
                const sent = $3.value;
                return $.some<PresentedClient>(
                  PresentedClient.of({ client: named, credentials: ClientCredentials.PostCredentials(sent) })
                );
              }
              case "UnsupportedCredentials": {
                return $.none<PresentedClient>();
              }
              case "CombinedCredentials": {
                return $.none<PresentedClient>();
              }
            }
          }
          case "None": {
            return $.none<PresentedClient>();
          }
        }
      }
      case "UnusableHeader": {
        return $.none<PresentedClient>();
      }
      case "BasicHeader": {
        const basic = $1.value;
        // session/token-request/presented-basic: Basic の client_id と client_secret は、本文に認証情報が無い場合だけ認証に使う
        const $4 = params.bodySecret;
        switch ($4.kind) {
          case "NoSecret": {
            return $.some<PresentedClient>(
              PresentedClient.of({
                client: basic.client,
                credentials: ClientCredentials.BasicCredentials(basic.secret)
              })
            );
          }
          case "UnreadableSecret": {
            return $.none<PresentedClient>();
          }
          case "ReadableSecret": {
            return $.none<PresentedClient>();
          }
          case "UnsupportedCredentials": {
            return $.none<PresentedClient>();
          }
          case "CombinedCredentials": {
            return $.none<PresentedClient>();
          }
        }
      }
    }
  };

  /** トークンリクエストのパラメーターとクライアントの認証を確かめ、コードの交換の入力にする。外側の層は、値の無いパラメーターを先に除き、client には本文の client_id だけを渡す。外側の層は、header には、Authorization ヘッダーが無ければ NoHeader を、Basic の client_id と client_secret を読み取れれば BasicHeader を渡し、値が無いか、Basic 以外の方式か、復号できないか、client_id か client_secret が形式に合わなければ UnusableHeader を渡す。外側の層は、方式の名前の大文字と小文字を区別しない。外側の層は、bodySecret には、本文の client_secret が無ければ NoSecret を、形式に合えば ReadableSecret を、形式に合わなければ UnreadableSecret を渡す。外側の層は、本文に client_assertion か client_assertion_type があれば、値を検証せずに UnsupportedCredentials を渡し、client_secret もあれば CombinedCredentials を渡す。外側の層は、対応しない方法の認証情報を、認証情報が無いものとして渡さない。外側の層は、Authorization ヘッダーが2つ以上あるか、同じ名前のパラメーターが2つ以上あるか、本文の client_id、grant_type、code、redirect_uri、code_verifier のどれかが形式に合わなければ、malformed を true にする。外側の層は、形式に合わない値を、値が無いものとして渡さない */
  const checkTokenRequest = (params: TokenParams): $.Result<TokenRequest, TokenError> => {
    // session/token-request/malformed: 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする
    if (((params.malformed || (params.grantType === ("" as GrantTypeParam))) || usesTwoMethods(params)) ||
      clientIdsDiffer(params)) {
      return $.err<TokenRequest, TokenError>(TokenError.InvalidRequest);
    }
    // session/token-request/grant-type: 対応しない grant_type は、unsupported_grant_type の失敗にする
    if (supportedGrantTypes.has(params.grantType)) {
      const $1 = presentedClientOf(params);
      switch ($1.kind) {
        case "Some": {
          const presented = $1.value;
          // session/token-request/client-authenticated: クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする
          if (clientAuthenticated(presented.client, presented.credentials)) {
            // session/token-request/code-missing: code が無ければ、invalid_request の失敗にする
            const $2 = params.code;
            switch ($2.kind) {
              case "Some": {
                const code = $2.value;
                // session/token-request/redirect-uri-missing: redirect_uri が無ければ、invalid_request の失敗にする
                const $3 = params.redirectUri;
                switch ($3.kind) {
                  case "Some": {
                    const uri = $3.value;
                    return $.ok<TokenRequest, TokenError>(
                      TokenRequest.of({
                        code: codeIdOf(code),
                        input: ExchangeInput.of({
                          client: presented.client,
                          credentials: presented.credentials,
                          redirectUri: uri,
                          verifier: params.verifier
                        })
                      })
                    );
                  }
                  case "None": {
                    return $.err<TokenRequest, TokenError>(TokenError.InvalidRequest);
                  }
                }
              }
              case "None": {
                return $.err<TokenRequest, TokenError>(TokenError.InvalidRequest);
              }
            }
          }
          return $.err<TokenRequest, TokenError>(TokenError.InvalidClient);
        }
        case "None": {
          // session/token-request/client-missing: 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする
          return $.err<TokenRequest, TokenError>(TokenError.InvalidClient);
        }
      }
    }
    return $.err<TokenRequest, TokenError>(TokenError.UnsupportedGrantType);
  };

  /** コードの交換の失敗を、トークンエンドポイントのエラーにする。該当するコードが無ければ None を渡す */
  const tokenErrorOf = (failure: $.Option<ExchangeError>): TokenError => {
    switch (failure.kind) {
      case "Some": {
        const reason = failure.value;
        // session/http/exchange-error: 認証の失敗は invalid_client とし、無効なコードと使用済みのコードは区別せず invalid_grant とする
        switch (reason.kind) {
          case "InvalidClient": {
            return TokenError.InvalidClient;
          }
          case "InvalidGrant": {
            return TokenError.InvalidGrant;
          }
          case "CodeReplayed": {
            return TokenError.InvalidGrant;
          }
        }
      }
      case "None": {
        // session/http/unknown-code: 存在しないコードは、無効なコードと同じ invalid_grant とする
        return TokenError.InvalidGrant;
      }
    }
  };

  /** トークンエンドポイントのエラーを、状態コードとヘッダーを持つ応答にする */
  const tokenErrorResponse = (error: TokenError): TokenErrorResponse => {
    // session/http/token-error: トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す
    switch (error) {
      case "InvalidRequest": {
        return TokenErrorResponse.of({
          status: badRequestStatus,
          error: "invalid_request" as ErrorCode,
          challenge: $.none<HeaderValue>(),
          cacheControl: noStore,
          pragma: noCache
        });
      }
      case "InvalidClient": {
        return TokenErrorResponse.of({
          status: unauthorizedStatus,
          error: "invalid_client" as ErrorCode,
          challenge: $.some<HeaderValue>(clientChallenge),
          cacheControl: noStore,
          pragma: noCache
        });
      }
      case "InvalidGrant": {
        return TokenErrorResponse.of({
          status: badRequestStatus,
          error: "invalid_grant" as ErrorCode,
          challenge: $.none<HeaderValue>(),
          cacheControl: noStore,
          pragma: noCache
        });
      }
      case "UnsupportedGrantType": {
        return TokenErrorResponse.of({
          status: badRequestStatus,
          error: "unsupported_grant_type" as ErrorCode,
          challenge: $.none<HeaderValue>(),
          cacheControl: noStore,
          pragma: noCache
        });
      }
    }
  };

  /** 成功したトークン応答のうち、ID Token の署名を除く部分を作る */
  const tokenResponse = (accessToken: AccessToken, token: Token, now: $.Int): TokenResponse => {
    return TokenResponse.of({
      status: successStatus,
      accessToken: accessToken,
      tokenType: bearer,
      expiresIn: $.sub(token.expiresAt, now),
      scope: grantedScope(token.scopes),
      cacheControl: noStore,
      pragma: noCache
    });
  };

  /** OP のメタデータを、設定と、検証に使う定数から作る。組み込むアプリケーションは、このメタデータを返す discovery の成功の応答と、JWK Set の成功の応答に、状態コードとして successStatus を使う */
  const providerMetadata = (): ProviderMetadata => {
    return ProviderMetadata.of({
      issuer: issuer,
      authorizationEndpoint: endpoints.authorization,
      tokenEndpoint: endpoints.token,
      userinfoEndpoint: endpoints.userInfo,
      jwksUri: endpoints.jwks,
      scopesSupported: supportedScopes.map((scope) => scopeToken(scope)),
      claimsSupported: subjectClaims.union(idTokenClaimNames).union(profileClaims).union(emailClaims).union(
        addressClaims
      ).union(phoneClaims).union(
        ((): $.ValueSet<ClaimName> => {
          // session/discovery/acr-claim: 認証の水準を設定した場合だけ、claims_supported に acr を加える
          const $1 = authenticationContext;
          switch ($1.kind) {
            case "Some": {
              return $.ValueSet.of<ClaimName>("acr" as ClaimName);
            }
            case "None": {
              return $.ValueSet.of<ClaimName>();
            }
          }
        })()
      ),
      responseTypesSupported: supportedResponseTypes,
      responseModesSupported: $.ValueSet.of<MetadataValue>("query" as MetadataValue),
      grantTypesSupported: supportedGrantTypes,
      subjectTypesSupported: $.ValueSet.of<MetadataValue>("public" as MetadataValue),
      idTokenSigningAlgValuesSupported: signingAlgorithms,
      tokenEndpointAuthMethodsSupported: $.ValueSet.of<MetadataValue>(
        "client_secret_basic" as MetadataValue,
        "client_secret_post" as MetadataValue,
        "none" as MetadataValue
      ),
      codeChallengeMethodsSupported: supportedChallengeMethods,
      promptValuesSupported: $.ValueSet.of<MetadataValue>(
        "none" as MetadataValue,
        "login" as MetadataValue,
        "consent" as MetadataValue,
        "select_account" as MetadataValue,
        "create" as MetadataValue
      ),
      requestParameterSupported: requestObjectSupported,
      requestUriParameterSupported: requestObjectSupported,
      authorizationResponseIssParameterSupported: issInResponseSupported,
      clientIdMetadataDocumentSupported: clientDocumentsEnabled(),
      acrValuesSupported: ((): $.Option<$.ValueSet<AcrValue>> => {
        // session/discovery/acr-values: 認証の水準を設定した場合だけ、その値を acr_values_supported で公開する
        const $2 = authenticationContext;
        switch ($2.kind) {
          case "Some": {
            const context = $2.value;
            return $.some<$.ValueSet<AcrValue>>($.ValueSet.of<AcrValue>(context.value));
          }
          case "None": {
            return $.none<$.ValueSet<AcrValue>>();
          }
        }
      })()
    });
  };

  /** 値がある住所のメンバーを加える */
  const withAddressMember = (
    members: $.ValueMap<AddressMember, AddressText>,
    member: AddressMember,
    text: $.Option<AddressText>
  ): $.ValueMap<AddressMember, AddressText> => {
    // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
    switch (text.kind) {
      case "Some": {
        const held = text.value;
        return members.put(member, held);
      }
      case "None": {
        return members;
      }
    }
  };

  /** 住所の属性から address のクレームの値を作る。値のあるメンバーが無ければ作らない */
  const addressValueOf = (postal: PostalAddress): $.Option<ClaimValue> => {
    const members = ((): $.ValueMap<AddressMember, AddressText> => {
      const members1 = withAddressMember(
        $.ValueMap.of<AddressMember, AddressText>(),
        "formatted" as AddressMember,
        postal.formatted
      );
      const members2 = withAddressMember(members1, "street_address" as AddressMember, postal.streetAddress);
      const members3 = withAddressMember(members2, "locality" as AddressMember, postal.locality);
      const members4 = withAddressMember(members3, "region" as AddressMember, postal.region);
      const members5 = withAddressMember(members4, "postal_code" as AddressMember, postal.postalCode);
      const members6 = withAddressMember(members5, "country" as AddressMember, postal.country);
      return members6;
    })();
    // session/user-info/omit-empty-address: 住所のメンバーがすべて無ければ、address ごと省く
    if (members.keys().size > $.int(0)) {
      return $.some<ClaimValue>(ClaimValue.Address(members));
    }
    return $.none<ClaimValue>();
  };

  /** 値があるクレームを加える */
  const withClaim = (
    claims: $.ValueMap<ClaimName, ClaimValue>,
    claimName: ClaimName,
    value: $.Option<ClaimValue>
  ): $.ValueMap<ClaimName, ClaimValue> => {
    // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
    switch (value.kind) {
      case "Some": {
        const held = value.value;
        return claims.put(claimName, held);
      }
      case "None": {
        return claims;
      }
    }
  };

  /** 利用者の属性から、値があるクレームをすべて作る。返してよいかは判定しない */
  const claimValues = (attributes: AccountClaims): $.ValueMap<ClaimName, ClaimValue> => {
    const claims1 = withClaim(
      $.ValueMap.of<ClaimName, ClaimValue>(),
      "name" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $1 = attributes.name;
        switch ($1.kind) {
          case "Some": {
            const held = $1.value;
            return $.some<ClaimValue>(ClaimValue.Text(held));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims2 = withClaim(
      claims1,
      "family_name" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $2 = attributes.familyName;
        switch ($2.kind) {
          case "Some": {
            const held_2 = $2.value;
            return $.some<ClaimValue>(ClaimValue.Text(held_2));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims3 = withClaim(
      claims2,
      "given_name" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $3 = attributes.givenName;
        switch ($3.kind) {
          case "Some": {
            const held_3 = $3.value;
            return $.some<ClaimValue>(ClaimValue.Text(held_3));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims4 = withClaim(
      claims3,
      "middle_name" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $4 = attributes.middleName;
        switch ($4.kind) {
          case "Some": {
            const held_4 = $4.value;
            return $.some<ClaimValue>(ClaimValue.Text(held_4));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims5 = withClaim(
      claims4,
      "nickname" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $5 = attributes.nickname;
        switch ($5.kind) {
          case "Some": {
            const held_5 = $5.value;
            return $.some<ClaimValue>(ClaimValue.Text(held_5));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims6 = withClaim(
      claims5,
      "preferred_username" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $6 = attributes.preferredUsername;
        switch ($6.kind) {
          case "Some": {
            const held_6 = $6.value;
            return $.some<ClaimValue>(ClaimValue.Text(held_6));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims7 = withClaim(
      claims6,
      "profile" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $7 = attributes.profile;
        switch ($7.kind) {
          case "Some": {
            const held_7 = $7.value;
            return $.some<ClaimValue>(ClaimValue.Link(held_7));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims8 = withClaim(
      claims7,
      "picture" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $8 = attributes.picture;
        switch ($8.kind) {
          case "Some": {
            const held_8 = $8.value;
            return $.some<ClaimValue>(ClaimValue.Link(held_8));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims9 = withClaim(
      claims8,
      "website" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $9 = attributes.website;
        switch ($9.kind) {
          case "Some": {
            const held_9 = $9.value;
            return $.some<ClaimValue>(ClaimValue.Link(held_9));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims10 = withClaim(
      claims9,
      "gender" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $10 = attributes.gender;
        switch ($10.kind) {
          case "Some": {
            const held_10 = $10.value;
            return $.some<ClaimValue>(ClaimValue.Text(held_10));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims11 = withClaim(
      claims10,
      "birthdate" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $11 = attributes.birthdate;
        switch ($11.kind) {
          case "Some": {
            const held_11 = $11.value;
            return $.some<ClaimValue>(ClaimValue.Date(held_11));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims12 = withClaim(
      claims11,
      "zoneinfo" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $12 = attributes.zoneinfo;
        switch ($12.kind) {
          case "Some": {
            const held_12 = $12.value;
            return $.some<ClaimValue>(ClaimValue.Zone(held_12));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims13 = withClaim(
      claims12,
      "locale" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $13 = attributes.locale;
        switch ($13.kind) {
          case "Some": {
            const held_13 = $13.value;
            return $.some<ClaimValue>(ClaimValue.Language(held_13));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims14 = withClaim(
      claims13,
      "updated_at" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $14 = attributes.updatedAt;
        switch ($14.kind) {
          case "Some": {
            const held_14 = $14.value;
            return $.some<ClaimValue>(ClaimValue.Timestamp(held_14));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims15 = withClaim(
      claims14,
      "email" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $15 = attributes.email;
        switch ($15.kind) {
          case "Some": {
            const held_15 = $15.value;
            return $.some<ClaimValue>(ClaimValue.Email(held_15.address));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims16 = withClaim(
      claims15,
      "email_verified" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $16 = attributes.email;
        switch ($16.kind) {
          case "Some": {
            const held_16 = $16.value;
            return $.some<ClaimValue>(ClaimValue.Verified(held_16.verified));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims17 = withClaim(
      claims16,
      "address" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $17 = attributes.address;
        switch ($17.kind) {
          case "Some": {
            const held_17 = $17.value;
            return addressValueOf(held_17);
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims18 = withClaim(
      claims17,
      "phone_number" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $18 = attributes.phone;
        switch ($18.kind) {
          case "Some": {
            const held_18 = $18.value;
            return $.some<ClaimValue>(ClaimValue.Phone(held_18.number));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    const claims19 = withClaim(
      claims18,
      "phone_number_verified" as ClaimName,
      ((): $.Option<ClaimValue> => {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        const $19 = attributes.phone;
        switch ($19.kind) {
          case "Some": {
            const held_19 = $19.value;
            return $.some<ClaimValue>(ClaimValue.Verified(held_19.verified));
          }
          case "None": {
            return $.none<ClaimValue>();
          }
        }
      })()
    );
    return claims19;
  };

  /** アクセストークンが失効していないか判定する */
  const tokenActive = (token: Token): boolean => {
    // session/access-token/not-revoked: 失効したアクセストークンは使えない
    const $1 = token.state;
    switch ($1.kind) {
      case "Active": {
        return true;
      }
      case "Revoked": {
        return false;
      }
    }
  };

  /** アクセストークンが有効期限内か判定する */
  const tokenFresh = (token: Token, now: $.Int): boolean => {
    // session/access-token/not-expired: 有効期限を過ぎたアクセストークンは使えない
    return now < token.expiresAt;
  };

  /** 同意した scope から、UserInfo で返してよいクレームの名前を決める。sub は含めない */
  const releasedClaims = (scopes: $.ValueSet<Scope>): $.ValueSet<ClaimName> => {
    return ((/* session/user-info/released-by-profile */ scopes.has(Scope.Profile))
      ? profileClaims
      : $.ValueSet.of<ClaimName>()).union(
      (/* session/user-info/released-by-email */ scopes.has(Scope.Email)) ? emailClaims : $.ValueSet.of<ClaimName>()
    ).union(
      (/* session/user-info/released-by-address */ scopes.has(Scope.Address))
        ? addressClaims
        : $.ValueSet.of<ClaimName>()
    ).union(
      (/* session/user-info/released-by-phone */ scopes.has(Scope.Phone)) ? phoneClaims : $.ValueSet.of<ClaimName>()
    );
  };

  /** 同意した scope と利用者の属性から、UserInfo で返すクレームの名前と値を決める。sub は含めない */
  const releasedValues = (scopes: $.ValueSet<Scope>, attributes: AccountClaims): $.ValueMap<ClaimName, ClaimValue> => {
    const available = claimValues(attributes);
    return releasedClaims(scopes).filter(
      (claim) => /* session/user-info/released-with-value */ available.has(claim)
    ).toMap((claim_2) => available.get(claim_2));
  };

  /** UserInfo のリクエストから、アクセストークンの識別子を求める */
  const checkBearerRequest = (params: BearerParams): $.Result<TokenId, BearerError> => {
    // session/bearer/malformed: 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする
    if (params.malformed) {
      return $.err<TokenId, BearerError>(BearerError.InvalidRequest);
    }
    const $1 = params.token;
    switch ($1.kind) {
      case "NoToken": {
        // session/bearer/missing: アクセストークンが無ければ、認証されていないリクエストとして扱う
        return $.err<TokenId, BearerError>(BearerError.Unauthenticated);
      }
      case "UnreadableToken": {
        // session/bearer/unreadable: 形式に合わないアクセストークンは、invalid_token の失敗にする
        return $.err<TokenId, BearerError>(BearerError.InvalidToken);
      }
      case "ReadableToken": {
        // session/bearer/digest: アクセストークンは、ダイジェストで探す
        const value = $1.value;
        return $.ok<TokenId, BearerError>(tokenIdOf(value));
      }
    }
  };

  /** アクセストークンが使えるか確かめ、返すクレームを決める。該当するトークンが無ければ found に None を、トークンの利用者がいなければ attributes に None を渡す */
  const userInfo = (
    found: $.Option<Token>,
    now: $.Int,
    attributes: $.Option<AccountClaims>
  ): $.Result<UserInfo, UserInfoError> => {
    switch (found.kind) {
      case "Some": {
        const token = found.value;
        if (tokenActive(token) && tokenFresh(token, now)) {
          switch (attributes.kind) {
            case "Some": {
              const known = attributes.value;
              // session/user-info/account-mismatch: アクセストークンの利用者と異なる利用者の属性は返さず、組み込む側の不具合として失敗にする
              if (known.account === token.account) {
                return $.ok<UserInfo, UserInfoError>(
                  UserInfo.of({
                    status: successStatus,
                    subject: token.account,
                    claims: releasedValues(token.scopes, known),
                    cacheControl: noStore
                  })
                );
              }
              return $.err<UserInfo, UserInfoError>(UserInfoError.AccountMismatch);
            }
            case "None": {
              // session/user-info/unknown-account: 利用者がいなくなったアクセストークンは、使えないトークンと同じ invalid_token とする
              return $.err<UserInfo, UserInfoError>(UserInfoError.Rejected(BearerError.InvalidToken));
            }
          }
        }
        return $.err<UserInfo, UserInfoError>(UserInfoError.Rejected(BearerError.InvalidToken));
      }
      case "None": {
        // session/user-info/unknown-token: 発行していないアクセストークンは、使えないトークンと同じ invalid_token とする
        return $.err<UserInfo, UserInfoError>(UserInfoError.Rejected(BearerError.InvalidToken));
      }
    }
  };

  /** UserInfo のエラーを、状態コードと WWW-Authenticate を持つ応答にする */
  const bearerErrorResponse = (error: BearerError): BearerErrorResponse => {
    // session/bearer/error-response: 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない
    switch (error) {
      case "Unauthenticated": {
        return BearerErrorResponse.of({
          status: unauthorizedStatus,
          challenge: "Bearer realm=\"op\"" as HeaderValue,
          cacheControl: noStore
        });
      }
      case "InvalidRequest": {
        return BearerErrorResponse.of({
          status: badRequestStatus,
          challenge: "Bearer realm=\"op\", error=\"invalid_request\"" as HeaderValue,
          cacheControl: noStore
        });
      }
      case "InvalidToken": {
        return BearerErrorResponse.of({
          status: unauthorizedStatus,
          challenge: "Bearer realm=\"op\", error=\"invalid_token\"" as HeaderValue,
          cacheControl: noStore
        });
      }
    }
  };

  /** UserInfo の失敗を、状態コードと、付ける場合は WWW-Authenticate を持つ応答にする */
  const userInfoErrorResponse = (error: UserInfoError): UserInfoErrorResponse => {
    // session/user-info/error-response: Bearer の認証の失敗は Bearer のエラー応答で返し、別の利用者の属性を渡された失敗は WWW-Authenticate を付けずに HTTP 500 で返す
    switch (error.kind) {
      case "Rejected": {
        const failure = error.value;
        const rejected = bearerErrorResponse(failure);
        return UserInfoErrorResponse.of({
          status: rejected.status,
          challenge: $.some<HeaderValue>(rejected.challenge),
          cacheControl: rejected.cacheControl
        });
      }
      case "AccountMismatch": {
        return UserInfoErrorResponse.of({
          status: serverErrorStatus,
          challenge: $.none<HeaderValue>(),
          cacheControl: noStore
        });
      }
    }
  };

  /** 設定で渡すアクセストークンの有効期間が、許す範囲にあるか判定する */
  const accessTokenLifetimeAllowed = (lifetime: Duration): boolean => {
    // session/config/access-token-lifetime: アクセストークンの有効期間は、1秒以上1時間以下とする
    return ($.seconds(lifetime) > $.int(0)) && ($.seconds(lifetime) <= $.int(3600));
  };

  /** 設定で渡す認可コードの有効期間が、許す範囲にあるか判定する */
  const codeLifetimeAllowed = (lifetime: Duration): boolean => {
    // session/config/code-lifetime: 認可コードの有効期間は、1秒以上10分以下とする
    return ($.seconds(lifetime) > $.int(0)) && ($.seconds(lifetime) <= $.int(600));
  };

  /** ログインの画面に、認証できるアカウントが決まっていれば必須として、ログイン済みが1つなら候補として渡す */
  const loginTargetOf = (
    hint: $.Option<AccountId>,
    selected: $.Option<AccountId>,
    loggedIn: $.ValueSet<AccountId>
  ): LoginTarget => {
    // session/response/login-required-by-selection: 選択済みのアカウントがあれば、そのアカウントを必須とする
    switch (selected.kind) {
      case "Some": {
        const chosen = selected.value;
        return LoginTarget.Required(chosen);
      }
      case "None": {
        // session/response/login-required-by-hint: 選択済みが無く id_token_hint があれば、そのアカウントを必須とする
        switch (hint.kind) {
          case "Some": {
            const hinted = hint.value;
            return LoginTarget.Required(hinted);
          }
          case "None": {
            // session/response/login-suggested: 必須のアカウントが無ければ、ログイン済みが1つのときはそのアカウントを候補とし、ほかは指定しない
            const $1 = soleCandidate(loggedIn);
            switch ($1.kind) {
              case "Some": {
                const only = $1.value;
                return LoginTarget.Suggested(only);
              }
              case "None": {
                return LoginTarget.AnyAccount;
              }
            }
          }
        }
      }
    }
  };

  /** 次に必要な操作の画面に、表示に必要な値だけを渡す */
  const interactionScreen = (operation: Operation, req: AuthRequest, pending: PendingState, ctx: Context): Screen => {
    // session/response/screen-values: 画面には、操作の種類ごとに、表示に必要な値だけを渡す
    switch (operation) {
      case "Create": {
        return Screen.Create;
      }
      case "SelectAccount": {
        return Screen.SelectAccount(selectableAccounts(req.idTokenHint, ctx.session.keys()));
      }
      case "Login": {
        return Screen.Login(loginTargetOf(req.idTokenHint, pending.selected, ctx.session.keys()));
      }
      case "Consent": {
        return Screen.Consent(
          ConsentScreen.of({
            account: soleCandidate(candidates(req.idTokenHint, pending.selected, ctx.session.keys())),
            scopes: req.scopes
          })
        );
      }
    }
  };

  /** 失敗したリクエストの応答を決める */
  const failureResponse = (req: AuthRequest, failure: Failure): AuthorizationResponse => {
    switch (failure.kind) {
      case "Redirected": {
        // session/http/redirect-error: リダイレクトで返すと決めた失敗は、エラーを redirect_uri へ返す
        const error = failure.value;
        return AuthorizationResponse.Redirect(redirectOf(req, AuthorizationResult.ErrorReturned(errorCodeOf(error))));
      }
      case "NotRedirected": {
        // session/http/no-redirect: 宛先を信頼できない失敗は、リダイレクトせずに返す
        const reason = failure.value;
        return AuthorizationResponse.ShowError(errorPage(pageReasonOf(reason)));
      }
    }
  };

  /** 応答を決める対象のリクエストを返す。期限を過ぎたリクエストは、存在しないリクエストとして None にする */
  const availableRequest = (request: $.Option<AuthRequest>, now: $.Int): $.Option<AuthRequest> => {
    switch (request.kind) {
      case "Some": {
        const req = request.value;
        // session/response/expired-as-unknown: 期限を過ぎたリクエストへの応答は、リクエストの状態によらず、存在しないリクエストへの応答と同じにする
        if (requestFresh(req, now)) {
          return $.some<AuthRequest>(req);
        }
        return $.none<AuthRequest>();
      }
      case "None": {
        return $.none<AuthRequest>();
      }
    }
  };

  /** 操作待ちのリクエストか、失敗をリダイレクトで返すと決めたリクエストで、クライアントが開始時の出どころのまま有効でないか判定する */
  const registrationWithdrawn = (req: AuthRequest): boolean => {
    // session/response/withdrawn-by-state: 発行済みのリクエストの応答は、クライアントの有効性で変えない
    const $1 = req.state;
    switch ($1.kind) {
      case "Pending": {
        return !registrationStillValid(req);
      }
      case "Issued": {
        return false;
      }
      case "Failed": {
        const failure = $1.value;
        // session/response/withdrawn-redirect: 失敗のリクエストは、リダイレクトで返すと決めたものだけを、クライアントの有効性で判定する
        switch (failure.kind) {
          case "Redirected": {
            return !registrationStillValid(req);
          }
          case "NotRedirected": {
            return false;
          }
        }
      }
    }
  };

  /** 認可リクエストの状態と、操作したブラウザから、ブラウザに返す応答を決める。request には、識別子に対応するリクエストが無ければ None を渡す。期限を過ぎたリクエストには、存在しないリクエストと同じ応答を返す。操作待ちか、リダイレクトで返すと決めた失敗のリクエストで、クライアントが開始時の出どころのまま有効でなければ、リダイレクトせずに、理由を UnknownClient とする画面を返す。presented には、ブラウザが送ったリクエストの Cookie の値のダイジェストを渡し、Cookie が無ければ None を渡す。issued には、この操作で発行した認可コードを渡し、refusal には、この操作を拒否した理由を渡す。画面と発行の完了の要求の discovered は、文書で登録したクライアントのときだけ Some になる。discovered の値は clientPresentation が決める */
  const authorizationResponse = (input: AuthorizationResponseInput): AuthorizationResponse => {
    const $1 = availableRequest(input.request, input.now);
    switch ($1.kind) {
      case "Some": {
        const req = $1.value;
        // session/response/same-browser: リクエストの状態に応じた応答は、開始時に発行した Cookie の値を示すブラウザにだけ返し、ほかのブラウザには固定の画面を返す
        if (originMatches(input.presented, req)) {
          const answered = ((): AuthorizationResponse => {
            // session/http/authorization-response: 操作待ちなら次の手順を求め、コードを発行したか失敗したら、その結果をブラウザに返す
            const $2 = req.state;
            switch ($2.kind) {
              case "Pending": {
                const pending = $2.value;
                // session/response/next-step: 操作待ちなら、次に必要な操作の画面を返し、必要な操作が済んでいれば、発行の完了を求める
                const $3 = nextOperation(req, pending, input.context, input.now);
                switch ($3.kind) {
                  case "NeedsOperation": {
                    const needed = $3.value;
                    return AuthorizationResponse.Interact(
                      InteractionPage.of({
                        status: successStatus,
                        client: req.client,
                        discovered: clientPresentation(req.client, req.redirectUri),
                        screen: interactionScreen(needed, req, pending, input.context),
                        refusal: input.refusal
                      })
                    );
                  }
                  case "Ready": {
                    return AuthorizationResponse.Complete(
                      CompletionPage.of({ discovered: clientPresentation(req.client, req.redirectUri) })
                    );
                  }
                }
              }
              case "Issued": {
                const codeId = $2.value;
                const $4 = input.issued;
                switch ($4.kind) {
                  case "Some": {
                    const code = $4.value;
                    // session/http/issued-code: 返す認可コードは、このリクエストに発行したものに限る
                    if (codeIdOf(code) === codeId) {
                      return AuthorizationResponse.Redirect(redirectOf(req, AuthorizationResult.CodeIssued(code)));
                    }
                    return AuthorizationResponse.ShowError(errorPage(PageReason.AlreadyCompleted));
                  }
                  case "None": {
                    // session/http/already-completed: 発行した操作の応答でなければ、認可コードを返さず、完了したことを示す
                    return AuthorizationResponse.ShowError(errorPage(PageReason.AlreadyCompleted));
                  }
                }
              }
              case "Failed": {
                const failure = $2.value;
                return failureResponse(req, failure);
              }
            }
          })();
          // session/response/registration-withdrawn: 開始時の出どころでクライアントが有効でないリクエストには、操作の画面も失敗のリダイレクトも返さず、未知のクライアントの画面を返す
          if (registrationWithdrawn(req)) {
            return AuthorizationResponse.ShowError(errorPage(PageReason.UnknownClient));
          }
          return answered;
        }
        return AuthorizationResponse.ShowError(errorPage(PageReason.UnknownRequest));
      }
      case "None": {
        // session/response/unknown-request: 存在しないリクエストの識別子には、固定の画面を返す
        return AuthorizationResponse.ShowError(errorPage(PageReason.UnknownRequest));
      }
    }
  };

  /** 認可リクエストの開始の応答に含める、リクエストの Cookie の値と Max-Age を決める。リクエストが操作待ちで、値のダイジェストが記録した値と一致すれば、開始を呼び直したときも値を返す。Max-Age は、期限までの残り秒数である */
  const requestCookieOf = (
    request: $.Option<AuthRequest>,
    secret: RequestSecret,
    now: $.Int
  ): $.Option<RequestCookie> => {
    switch (request.kind) {
      case "Some": {
        // session/response/request-cookie-max-age: リクエストの Cookie の値を返すときは、期限までの残り秒数を Max-Age として含める
        const req = request.value;
        if ((/* session/response/request-cookie-pending */ ((): boolean => {
          const $1 = req.state;
          switch ($1.kind) {
            case "Pending": {
              return true;
            }
            case "Issued": {
              return false;
            }
            case "Failed": {
              return false;
            }
          }
        })()) &&
          (/* session/response/request-cookie-match */ originMatches(
            $.some<RequestBindingId>(requestBindingOf(secret)),
            req
          ))) {
          return $.some<RequestCookie>(RequestCookie.of({ secret: secret, maxAge: $.sub(req.expiresAt, now) }));
        }
        return $.none<RequestCookie>();
      }
      case "None": {
        // session/response/no-request-cookie-without-request: リクエストが無ければ、リクエストの Cookie の値を返さない
        return $.none<RequestCookie>();
      }
    }
  };

  /** 設定で渡すリクエストの Cookie の本数の上限が、許す範囲にあるか判定する */
  const requestCookieLimitAllowed = (limit: $.Int): boolean => {
    // session/config/request-cookie-limit: リクエストの Cookie の本数の上限は、2以上49以下とする
    return (limit >= $.int(2)) && (limit <= $.int(49));
  };

  /** 識別子に対応するリクエストの記録を返す。記録が無ければ None を返す */
  const recordedRequest = (requests: $.ValueMap<RequestId, AuthRequest>, rid: RequestId): $.Option<AuthRequest> => {
    // session/response/recorded-request: 識別子に対応する記録が無ければ、存在しないリクエストとして扱う
    if (requests.has(rid)) {
      return $.some<AuthRequest>(requests.get(rid));
    }
    return $.none<AuthRequest>();
  };

  /** ブラウザが送ったリクエストの Cookie を、本数に数えるか判定する。リクエストの続行に使える Cookie だけを数える */
  const requestCookieCounted = (
    request: $.Option<AuthRequest>,
    presented: $.Option<RequestBindingId>,
    now: $.Int
  ): boolean => {
    switch (request.kind) {
      case "Some": {
        const req = request.value;
        return ((/* session/response/count-fresh-request-cookie */ requestFresh(req, now)) &&
          (/* session/response/count-matching-request-cookie */ originMatches(presented, req))) &&
          (/* session/response/count-pending-request-cookie */ ((): boolean => {
            const $1 = req.state;
            switch ($1.kind) {
              case "Pending": {
                return true;
              }
              case "Issued": {
                return false;
              }
              case "Failed": {
                return false;
              }
            }
          })());
      }
      case "None": {
        // session/response/count-recorded-request-cookie: 記録の無いリクエストの Cookie は、本数に数えず、削除の対象にする
        return false;
      }
    }
  };

  /** ブラウザが送ったリクエストの Cookie のうち、残せる本数を決める。issued には、この開始で発行する Cookie を渡す */
  const requestCookieCapacity = (issued: $.Option<RequestCookie>): $.Int => {
    // session/response/count-issued-request-cookie: この開始で Cookie を発行するときは、発行する1本を含めて上限に収める
    switch (issued.kind) {
      case "Some": {
        return $.sub(requestCookieLimit, $.int(1));
      }
      case "None": {
        return requestCookieLimit;
      }
    }
  };

  /** リクエストの期限のうち、最も早いものを求める。first には、比較を始めるリクエストの識別子を渡す */
  const earliestRequestExpiry = (
    requests: $.ValueMap<RequestId, AuthRequest>,
    rids: $.ValueSet<RequestId>,
    first: RequestId
  ): $.Int => {
    return rids.fold<$.Int>(
      requests.get(first).expiresAt,
      (earliest, rid) => (/* session/response/earliest-request-expiry */ (requests.get(rid).expiresAt < earliest))
        ? requests.get(rid).expiresAt
        : earliest
    );
  };

  /** 残す候補のリクエストの Cookie から、期限が expiry のものをすべて落とし、落とした期限を記録する */
  const dropRequestCookiesAt = (
    requests: $.ValueMap<RequestId, AuthRequest>,
    held: $.ValueSet<RequestId>,
    expiry: $.Int
  ): RequestCookieRetention => {
    return RequestCookieRetention.of({
      candidates: held.fold<$.ValueSet<RequestId>>(
        held,
        (kept, rid) => (/* session/response/drop-request-cookies-of-same-expiry */ (requests.get(rid).expiresAt ===
          expiry))
          ? kept.exclude($.ValueSet.of<RequestId>(rid))
          : kept
      ),
      droppedUntil: $.some<$.Int>(expiry)
    });
  };

  /** 本数に数えるリクエストの Cookie を1本加えて、残す候補を決め直す。候補が残せる本数を超えたら、期限が最も早い候補を落とす。retention の droppedUntil は、それまでに落とした Cookie の最も遅い期限である */
  const retainRequestCookie = (
    requests: $.ValueMap<RequestId, AuthRequest>,
    retention: RequestCookieRetention,
    rid: RequestId,
    capacity: $.Int
  ): RequestCookieRetention => {
    const held = retention.candidates.union($.ValueSet.of<RequestId>(rid));
    // session/response/skip-older-request-cookie: 落とした Cookie と期限が同じか、それより早い Cookie は残さない
    if (((): boolean => {
      const $1 = retention.droppedUntil;
      switch ($1.kind) {
        case "Some": {
          const dropped = $1.value;
          return requests.get(rid).expiresAt <= dropped;
        }
        case "None": {
          return false;
        }
      }
    })()) {
      return retention;
    }
    // session/response/retain-newer-request-cookie: 候補の数が残せる本数以下なら、候補をすべて残す
    if (held.size <= capacity) {
      return RequestCookieRetention.of({ ...retention, candidates: held });
    }
    return dropRequestCookiesAt(requests, held, earliestRequestExpiry(requests, held, rid));
  };

  /** ブラウザが送ったリクエストの Cookie のうち、ブラウザに残すものの識別子を集める。excluded には、対象から除くリクエストの識別子を渡し、capacity には、残せる本数を渡す。残すのは、本数に数える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものである。結果は、Cookie を調べる順序によらない */
  const retainedRequestCookies = (
    requests: $.ValueMap<RequestId, AuthRequest>,
    requestCookies: $.ValueMap<RequestId, $.Option<RequestBindingId>>,
    excluded: RequestId,
    now: $.Int,
    capacity: $.Int
  ): $.ValueSet<RequestId> => {
    return requestCookies.keys().exclude($.ValueSet.of<RequestId>(excluded)).fold<RequestCookieRetention>(
      RequestCookieRetention.of({ candidates: $.ValueSet.of<RequestId>(), droppedUntil: $.none<$.Int>() }),
      (retention, rid) => requestCookieCounted(recordedRequest(requests, rid), requestCookies.get(rid), now)
        ? retainRequestCookie(requests, retention, rid, capacity)
        : retention
    ).candidates;
  };

  /** 認可リクエストの開始の応答で、ブラウザから削除するリクエストの Cookie の識別子を決める。rid には、この開始のリクエストの識別子を渡す。このリクエストの Cookie と、残す Cookie を除いて、ブラウザが送ったすべてのリクエストの Cookie を削除の対象にする */
  const removedRequestCookies = (
    requests: $.ValueMap<RequestId, AuthRequest>,
    requestCookies: $.ValueMap<RequestId, $.Option<RequestBindingId>>,
    rid: RequestId,
    now: $.Int,
    issued: $.Option<RequestCookie>
  ): $.ValueSet<RequestId> => {
    return requestCookies.keys().exclude($.ValueSet.of<RequestId>(rid)).exclude(
      retainedRequestCookies(requests, requestCookies, rid, now, requestCookieCapacity(issued))
    );
  };

  /** 認可リクエストの開始の応答を決める。requests には、この開始のリクエストと、requestCookies の識別子に対応するリクエストの記録を渡す。secret には、この開始のために作ったリクエストの Cookie の値を渡し、開始を呼び直すときは同じ値を渡す。requestCookies には、ブラウザが送ったリクエストの Cookie を、Cookie の名前から作った識別子と、値から作ったダイジェストの組で渡す。値を読み取れない Cookie には None を渡す。requestCookie が Some のときだけ、組み込むアプリケーションは、secret を Cookie の値とし、maxAge を Cookie の Max-Age とする。組み込むアプリケーションは、removedCookies の識別子に対応する Cookie を、ブラウザから削除する。名前から識別子を作れないリクエストの Cookie は、渡さずに削除する */
  const startResponse = (
    requests: $.ValueMap<RequestId, AuthRequest>,
    rid: RequestId,
    secret: RequestSecret,
    requestCookies: $.ValueMap<RequestId, $.Option<RequestBindingId>>,
    context: Context,
    now: $.Int,
    issued: $.Option<AuthorizationCode>,
    refusal: $.Option<Refusal>
  ): StartResponse => {
    const request = recordedRequest(requests, rid);
    const requestCookie = requestCookieOf(availableRequest(request, now), secret, now);
    return StartResponse.of({
      page: authorizationResponse(
        AuthorizationResponseInput.of({
          request: request,
          presented: $.some<RequestBindingId>(requestBindingOf(secret)),
          context: context,
          now: now,
          issued: issued,
          refusal: refusal
        })
      ),
      requestCookie: requestCookie,
      removedCookies: removedRequestCookies(requests, requestCookies, rid, now, requestCookie)
    });
  };

  /** ログインと新規登録の応答に含める、ログイン状態の Cookie の値を決める。リクエストの Cookie の値が一致し、新しい値のログイン状態に対象のアカウントがあれば、操作を適用しなかった呼び直しでも値を返す */
  const loginCookieOf = (
    request: $.Option<AuthRequest>,
    presented: $.Option<RequestBindingId>,
    renewedSession: $.ValueMap<AccountId, $.Int>,
    account: AccountId,
    secret: BrowserSecret
  ): $.Option<BrowserSecret> => {
    switch (request.kind) {
      case "Some": {
        const req = request.value;
        if ((/* session/response/login-cookie-request */ originMatches(presented, req)) &&
          (/* session/response/login-cookie-signed-in */ renewedSession.has(account))) {
          return $.some<BrowserSecret>(secret);
        }
        return $.none<BrowserSecret>();
      }
      case "None": {
        // session/response/no-login-cookie-without-request: リクエストが無ければ、ログイン状態の Cookie の値を返さない
        return $.none<BrowserSecret>();
      }
    }
  };

  /** ログインと新規登録の応答を決める。context には今の Cookie のログイン状態を渡し、secret には、この操作のために作ったログイン状態の Cookie の値を渡す。呼び直すときは同じ値を渡す。renewedSession には、その値のログイン状態を渡す。loginCookie が Some のときだけ、組み込むアプリケーションはその値を Cookie に保存させる。このとき画面は、新しい値のログイン状態で決める */
  const signInResponse = (
    request: $.Option<AuthRequest>,
    presented: $.Option<RequestBindingId>,
    context: Context,
    renewedSession: $.ValueMap<AccountId, $.Int>,
    account: AccountId,
    secret: BrowserSecret,
    now: $.Int,
    refusal: $.Option<Refusal>
  ): SignInResponse => {
    const loginCookie = loginCookieOf(availableRequest(request, now), presented, renewedSession, account, secret);
    return SignInResponse.of({
      page: authorizationResponse(
        AuthorizationResponseInput.of({
          request: request,
          presented: presented,
          context: ((): Context => {
            // session/response/login-cookie-screen: ログイン状態の Cookie の値を返すときは、新しい値のログイン状態で画面を決め、返さないときは、今の値のログイン状態で決める
            switch (loginCookie.kind) {
              case "Some": {
                return Context.of({ ...context, session: renewedSession });
              }
              case "None": {
                return context;
              }
            }
          })(),
          now: now,
          issued: $.none<AuthorizationCode>(),
          refusal: refusal
        })
      ),
      loginCookie: loginCookie
    });
  };

  /** 認可リクエストの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない。アプリケーションは、リクエストの期限を越えて、開始を呼び直さない。記録を消した後に同じ識別子で開始を呼び直すと、saniwa は新しいリクエストを開始する */
  const requestDiscardable = (req: AuthRequest, now: $.Int): boolean => {
    // session/discard/expired-request: 認可リクエストの記録は、リクエストの状態によらず、期限を過ぎた後だけ消してよい
    return !requestFresh(req, now);
  };

  /** アクセストークンの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない */
  const tokenDiscardable = (token: Token, now: $.Int): boolean => {
    // session/discard/expired-token: アクセストークンの記録は、失効したかによらず、期限を過ぎた後だけ消してよい
    return !tokenFresh(token, now);
  };

  /** 認可コードの記録を消してよいか判定する。tokens には、アクセストークンの記録の Map を渡す。規則は、使用済みのコードに記録した識別子で、発行したトークンの記録を tokens から探す。記録が無ければ、規則はコードの記録を消してよいと判定する。このため、アプリケーションは、すべてのトークンの記録を持つ Map か、規則が参照した記録を保存先から読み込む Map を渡す。一部のトークンの記録だけを、すべての記録を持つ Map として渡してはならない。規則が参照した記録を読み込めなかった場合、アプリケーションは、判定の結果を使わず、コードの記録を消さない。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない */
  const codeDiscardable = (code: Code, tokens: $.ValueMap<TokenId, Token>, now: $.Int): boolean => {
    const $1 = code.state;
    switch ($1.kind) {
      case "Issued": {
        // session/discard/expired-code: 未使用の認可コードの記録は、コードの期限を過ぎた後だけ消してよい
        return !notExpired(code, now);
      }
      case "Used": {
        const tokenId = $1.value;
        // session/discard/used-code-without-token: 使用済みの認可コードの記録は、発行したアクセストークンの記録が無ければ消してよい
        if (tokens.has(tokenId)) {
          // session/discard/used-code-with-expired-token: 使用済みの認可コードの記録は、コードの期限によらず、発行したアクセストークンが期限を過ぎた後だけ消してよい
          return tokenDiscardable(tokens.get(tokenId), now);
        }
        return true;
      }
    }
  };

  /** startRequestAction の後の状態で、ブラウザに返す応答を決める */
  const startRequestActionResponse = (
    state: SessionState,
    params: StartRequestActionInput,
    refusal: $.Option<Refusal>,
    applied: boolean
  ): StartResponse => {
    return startResponse(
      state.requests,
      params.rid,
      params.requestSecret,
      params.requestCookies,
      Context.of({
        accounts: state.accounts,
        session: state.sessions.has(params.browser)
          ? state.sessions.get(params.browser)
          : $.ValueMap.of<AccountId, $.Int>(),
        consents: state.consents
      }),
      state.clock,
      applied ? $.some<AuthorizationCode>(params.authorizationCode) : $.none<AuthorizationCode>(),
      refusal
    );
  };

  /** 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む。requestCookies には、ブラウザが送ったリクエストの Cookie の識別子と値のダイジェストを渡す。値を読み取れない Cookie には None を渡す。組み込むアプリケーションは、応答の removedCookies の識別子に対応する Cookie を、ブラウザから削除する。document には、usesMetadataDocument が client について真を返すときだけ、client の URL から取得した応答を渡す。真を返さないときと、応答を受け取れなかったときは None を渡す */
  const startRequestAction = (state: SessionState, params: StartRequestActionInput): StartRequestActionOutcome => {
    if (state.requests.has(params.rid)) {
      return StartRequestActionOutcome.NotApplicable(
        startRequestActionResponse(state, params, $.none<Refusal>(), false)
      );
    }
    const codeId = codeIdOf(params.authorizationCode);
    const requestBinding = requestBindingOf(params.requestSecret);
    const ctx = Context.of({
      accounts: state.accounts,
      session: state.sessions.has(params.browser)
        ? state.sessions.get(params.browser)
        : $.ValueMap.of<AccountId, $.Int>(),
      consents: state.consents
    });
    const submitted = StartParams.of({
      browser: params.browser,
      client: params.client,
      redirectUri: params.uri,
      prompt: params.raw,
      maxAge: params.maxAge,
      idTokenHint: params.hint,
      codeChallenge: params.challenge,
      challengeMethod: params.challengeMethod,
      nonce: params.nonce,
      clientState: params.clientState,
      responseType: params.responseType,
      scope: params.scope,
      requestObject: params.requestObject,
      malformed: params.malformed,
      document: params.document
    });
    const started = startRequest(submitted, ctx, state.clock, codeId, requestBinding, state.settings);
    const $1 = started.code;
    switch ($1.kind) {
      case "Some": {
        const code = $1.value;
        if (state.codes.has(codeId)) {
          return StartRequestActionOutcome.NotApplicable(
            startRequestActionResponse(state, params, $.none<Refusal>(), false)
          );
        }
        const nextState = SessionState.of({
          ...state,
          requests: state.requests.put(params.rid, started.request),
          codes: state.codes.put(codeId, code)
        });
        return StartRequestActionOutcome.Applied(
          StartRequestActionApplied.of({
            state: nextState,
            response: startRequestActionResponse(nextState, params, $.none<Refusal>(), true)
          })
        );
      }
      case "None": {
        const nextState_2 = SessionState.of({ ...state, requests: state.requests.put(params.rid, started.request) });
        return StartRequestActionOutcome.Applied(
          StartRequestActionApplied.of({
            state: nextState_2,
            response: startRequestActionResponse(nextState_2, params, $.none<Refusal>(), true)
          })
        );
      }
    }
  };

  /** selectAccountAction の後の状態で、ブラウザに返す応答を決める */
  const selectAccountActionResponse = (
    state: SessionState,
    params: SelectAccountActionInput,
    refusal: $.Option<Refusal>,
    _applied: boolean
  ): AuthorizationResponse => {
    return authorizationResponse(
      AuthorizationResponseInput.of({
        request: state.requests.has(params.rid)
          ? $.some<AuthRequest>(state.requests.get(params.rid))
          : $.none<AuthRequest>(),
        presented: params.presented,
        context: Context.of({
          accounts: state.accounts,
          session: state.sessions.has(params.actor)
            ? state.sessions.get(params.actor)
            : $.ValueMap.of<AccountId, $.Int>(),
          consents: state.consents
        }),
        now: state.clock,
        issued: $.none<AuthorizationCode>(),
        refusal: refusal
      })
    );
  };

  /** ブラウザがログイン済みのアカウントを選択する。開始時と異なるブラウザの操作を含む */
  const selectAccountAction = (state: SessionState, params: SelectAccountActionInput): SelectAccountActionOutcome => {
    if (!state.requests.has(params.rid)) {
      return SelectAccountActionOutcome.NotApplicable(
        selectAccountActionResponse(state, params, $.none<Refusal>(), false)
      );
    }
    const req = state.requests.get(params.rid);
    const ctx = Context.of({
      accounts: state.accounts,
      session: state.sessions.has(params.actor) ? state.sessions.get(params.actor) : $.ValueMap.of<AccountId, $.Int>(),
      consents: state.consents
    });
    const $1 = selectAccount(req, params.presented, params.account, ctx, state.clock);
    switch ($1.kind) {
      case "Ok": {
        const advance = $1.value;
        const nextState = SessionState.of({
          ...state,
          requests: state.requests.put(params.rid, advance.request),
          sessions: state.sessions.put(params.actor, advance.context.session),
          consents: advance.context.consents,
          accounts: advance.context.accounts
        });
        return SelectAccountActionOutcome.Applied(
          SelectAccountActionApplied.of({
            state: nextState,
            response: selectAccountActionResponse(nextState, params, $.none<Refusal>(), true)
          })
        );
      }
      case "Err": {
        const error = $1.value;
        return SelectAccountActionOutcome.Refused(
          SelectAccountActionRefused.of({
            error: error,
            response: selectAccountActionResponse(state, params, $.some<Refusal>(error), false)
          })
        );
      }
    }
  };

  /** loginAction の後の状態で、ブラウザに返す応答を決める */
  const loginActionResponse = (
    state: SessionState,
    params: LoginActionInput,
    refusal: $.Option<Refusal>,
    _applied: boolean
  ): SignInResponse => {
    return signInResponse(
      state.requests.has(params.rid) ? $.some<AuthRequest>(state.requests.get(params.rid)) : $.none<AuthRequest>(),
      params.presented,
      Context.of({
        accounts: state.accounts,
        session: state.sessions.has(params.actor)
          ? state.sessions.get(params.actor)
          : $.ValueMap.of<AccountId, $.Int>(),
        consents: state.consents
      }),
      state.sessions.has(browserIdOf(params.browserSecret))
        ? state.sessions.get(browserIdOf(params.browserSecret))
        : $.ValueMap.of<AccountId, $.Int>(),
      params.account,
      params.browserSecret,
      state.clock,
      refusal
    );
  };

  /** ブラウザがリクエスト内で認証し、ログイン状態の Cookie の値を替える */
  const loginAction = (state: SessionState, params: LoginActionInput): LoginActionOutcome => {
    if (!state.requests.has(params.rid)) {
      return LoginActionOutcome.NotApplicable(loginActionResponse(state, params, $.none<Refusal>(), false));
    }
    const renewed = browserIdOf(params.browserSecret);
    const req = state.requests.get(params.rid);
    const ctx = Context.of({
      accounts: state.accounts,
      session: state.sessions.has(params.actor) ? state.sessions.get(params.actor) : $.ValueMap.of<AccountId, $.Int>(),
      consents: state.consents
    });
    const $1 = loginAccount(req, params.presented, params.account, ctx, state.clock);
    switch ($1.kind) {
      case "Ok": {
        const advance = $1.value;
        if (!renewable(params.actor, renewed, state.sessions)) {
          return LoginActionOutcome.NotApplicable(loginActionResponse(state, params, $.none<Refusal>(), false));
        }
        const nextState = SessionState.of({
          ...state,
          requests: state.requests.put(params.rid, advance.request),
          sessions: renewSessions(state.sessions, params.actor, renewed, advance.context.session),
          consents: advance.context.consents,
          accounts: advance.context.accounts
        });
        return LoginActionOutcome.Applied(
          LoginActionApplied.of({
            state: nextState,
            response: loginActionResponse(nextState, params, $.none<Refusal>(), true)
          })
        );
      }
      case "Err": {
        const error = $1.value;
        return LoginActionOutcome.Refused(
          LoginActionRefused.of({
            error: error,
            response: loginActionResponse(state, params, $.some<Refusal>(error), false)
          })
        );
      }
    }
  };

  /** consentAction の後の状態で、ブラウザに返す応答を決める */
  const consentActionResponse = (
    state: SessionState,
    params: ConsentActionInput,
    refusal: $.Option<Refusal>,
    _applied: boolean
  ): AuthorizationResponse => {
    return authorizationResponse(
      AuthorizationResponseInput.of({
        request: state.requests.has(params.rid)
          ? $.some<AuthRequest>(state.requests.get(params.rid))
          : $.none<AuthRequest>(),
        presented: params.presented,
        context: Context.of({
          accounts: state.accounts,
          session: state.sessions.has(params.actor)
            ? state.sessions.get(params.actor)
            : $.ValueMap.of<AccountId, $.Int>(),
          consents: state.consents
        }),
        now: state.clock,
        issued: $.none<AuthorizationCode>(),
        refusal: refusal
      })
    );
  };

  /** ブラウザがリクエスト内で同意する */
  const consentAction = (state: SessionState, params: ConsentActionInput): ConsentActionOutcome => {
    if (!state.requests.has(params.rid)) {
      return ConsentActionOutcome.NotApplicable(consentActionResponse(state, params, $.none<Refusal>(), false));
    }
    const req = state.requests.get(params.rid);
    const ctx = Context.of({
      accounts: state.accounts,
      session: state.sessions.has(params.actor) ? state.sessions.get(params.actor) : $.ValueMap.of<AccountId, $.Int>(),
      consents: state.consents
    });
    const $1 = giveConsent(req, params.presented, params.account, ctx, state.clock);
    switch ($1.kind) {
      case "Ok": {
        const advance = $1.value;
        const nextState = SessionState.of({
          ...state,
          requests: state.requests.put(params.rid, advance.request),
          sessions: state.sessions.put(params.actor, advance.context.session),
          consents: advance.context.consents,
          accounts: advance.context.accounts
        });
        return ConsentActionOutcome.Applied(
          ConsentActionApplied.of({
            state: nextState,
            response: consentActionResponse(nextState, params, $.none<Refusal>(), true)
          })
        );
      }
      case "Err": {
        const error = $1.value;
        return ConsentActionOutcome.Refused(
          ConsentActionRefused.of({
            error: error,
            response: consentActionResponse(state, params, $.some<Refusal>(error), false)
          })
        );
      }
    }
  };

  /** registerAction の後の状態で、ブラウザに返す応答を決める */
  const registerActionResponse = (
    state: SessionState,
    params: RegisterActionInput,
    refusal: $.Option<Refusal>,
    _applied: boolean
  ): SignInResponse => {
    return signInResponse(
      state.requests.has(params.rid) ? $.some<AuthRequest>(state.requests.get(params.rid)) : $.none<AuthRequest>(),
      params.presented,
      Context.of({
        accounts: state.accounts,
        session: state.sessions.has(params.actor)
          ? state.sessions.get(params.actor)
          : $.ValueMap.of<AccountId, $.Int>(),
        consents: state.consents
      }),
      state.sessions.has(browserIdOf(params.browserSecret))
        ? state.sessions.get(browserIdOf(params.browserSecret))
        : $.ValueMap.of<AccountId, $.Int>(),
      params.account,
      params.browserSecret,
      state.clock,
      refusal
    );
  };

  /** ブラウザがアカウントを新規登録し、ログイン状態の Cookie の値を替える */
  const registerAction = (state: SessionState, params: RegisterActionInput): RegisterActionOutcome => {
    if (!state.requests.has(params.rid)) {
      return RegisterActionOutcome.NotApplicable(registerActionResponse(state, params, $.none<Refusal>(), false));
    }
    const renewed = browserIdOf(params.browserSecret);
    const req = state.requests.get(params.rid);
    const ctx = Context.of({
      accounts: state.accounts,
      session: state.sessions.has(params.actor) ? state.sessions.get(params.actor) : $.ValueMap.of<AccountId, $.Int>(),
      consents: state.consents
    });
    const $1 = registerAccount(req, params.presented, params.account, ctx, state.clock);
    switch ($1.kind) {
      case "Ok": {
        const advance = $1.value;
        if (!renewable(params.actor, renewed, state.sessions)) {
          return RegisterActionOutcome.NotApplicable(registerActionResponse(state, params, $.none<Refusal>(), false));
        }
        const nextState = SessionState.of({
          ...state,
          requests: state.requests.put(params.rid, advance.request),
          sessions: renewSessions(state.sessions, params.actor, renewed, advance.context.session),
          consents: advance.context.consents,
          accounts: advance.context.accounts
        });
        return RegisterActionOutcome.Applied(
          RegisterActionApplied.of({
            state: nextState,
            response: registerActionResponse(nextState, params, $.none<Refusal>(), true)
          })
        );
      }
      case "Err": {
        const error = $1.value;
        return RegisterActionOutcome.Refused(
          RegisterActionRefused.of({
            error: error,
            response: registerActionResponse(state, params, $.some<Refusal>(error), false)
          })
        );
      }
    }
  };

  /** cancelAction の後の状態で、ブラウザに返す応答を決める */
  const cancelActionResponse = (
    state: SessionState,
    params: CancelActionInput,
    refusal: $.Option<Refusal>,
    _applied: boolean
  ): AuthorizationResponse => {
    return authorizationResponse(
      AuthorizationResponseInput.of({
        request: state.requests.has(params.rid)
          ? $.some<AuthRequest>(state.requests.get(params.rid))
          : $.none<AuthRequest>(),
        presented: params.presented,
        context: Context.of({
          accounts: state.accounts,
          session: state.sessions.has(params.actor)
            ? state.sessions.get(params.actor)
            : $.ValueMap.of<AccountId, $.Int>(),
          consents: state.consents
        }),
        now: state.clock,
        issued: $.none<AuthorizationCode>(),
        refusal: refusal
      })
    );
  };

  /** ブラウザが操作を取り消す */
  const cancelAction = (state: SessionState, params: CancelActionInput): CancelActionOutcome => {
    if (!state.requests.has(params.rid)) {
      return CancelActionOutcome.NotApplicable(cancelActionResponse(state, params, $.none<Refusal>(), false));
    }
    const req = state.requests.get(params.rid);
    const $1 = cancelRequest(req, params.presented, state.clock);
    switch ($1.kind) {
      case "Ok": {
        const cancelled = $1.value;
        const nextState = SessionState.of({ ...state, requests: state.requests.put(params.rid, cancelled) });
        return CancelActionOutcome.Applied(
          CancelActionApplied.of({
            state: nextState,
            response: cancelActionResponse(nextState, params, $.none<Refusal>(), true)
          })
        );
      }
      case "Err": {
        const error = $1.value;
        return CancelActionOutcome.Refused(
          CancelActionRefused.of({
            error: error,
            response: cancelActionResponse(state, params, $.some<Refusal>(error), false)
          })
        );
      }
    }
  };

  /** completeAction の後の状態で、ブラウザに返す応答を決める */
  const completeActionResponse = (
    state: SessionState,
    params: CompleteActionInput,
    refusal: $.Option<Refusal>,
    applied: boolean
  ): AuthorizationResponse => {
    return authorizationResponse(
      AuthorizationResponseInput.of({
        request: state.requests.has(params.rid)
          ? $.some<AuthRequest>(state.requests.get(params.rid))
          : $.none<AuthRequest>(),
        presented: params.presented,
        context: Context.of({
          accounts: state.accounts,
          session: state.sessions.has(params.actor)
            ? state.sessions.get(params.actor)
            : $.ValueMap.of<AccountId, $.Int>(),
          consents: state.consents
        }),
        now: state.clock,
        issued: applied ? $.some<AuthorizationCode>(params.authorizationCode) : $.none<AuthorizationCode>(),
        refusal: refusal
      })
    );
  };

  /** ブラウザが、必要な操作が済んだリクエストのコードの発行を完了する。開始時と異なるブラウザの操作を含む */
  const completeAction = (state: SessionState, params: CompleteActionInput): CompleteActionOutcome => {
    if (!state.requests.has(params.rid)) {
      return CompleteActionOutcome.NotApplicable(completeActionResponse(state, params, $.none<Refusal>(), false));
    }
    const codeId = codeIdOf(params.authorizationCode);
    const req = state.requests.get(params.rid);
    const ctx = Context.of({
      accounts: state.accounts,
      session: state.sessions.has(params.actor) ? state.sessions.get(params.actor) : $.ValueMap.of<AccountId, $.Int>(),
      consents: state.consents
    });
    const $1 = completeRequest(req, params.presented, ctx, state.clock, codeId);
    switch ($1.kind) {
      case "Ok": {
        const completed = $1.value;
        const $2 = completed.code;
        switch ($2.kind) {
          case "Some": {
            const code = $2.value;
            if (state.codes.has(codeId)) {
              return CompleteActionOutcome.NotApplicable(
                completeActionResponse(state, params, $.none<Refusal>(), false)
              );
            }
            const nextState = SessionState.of({
              ...state,
              requests: state.requests.put(params.rid, completed.request),
              codes: state.codes.put(codeId, code)
            });
            return CompleteActionOutcome.Applied(
              CompleteActionApplied.of({
                state: nextState,
                response: completeActionResponse(nextState, params, $.none<Refusal>(), true)
              })
            );
          }
          case "None": {
            return CompleteActionOutcome.NotApplicable(completeActionResponse(state, params, $.none<Refusal>(), false));
          }
        }
      }
      case "Err": {
        const error = $1.value;
        return CompleteActionOutcome.Refused(
          CompleteActionRefused.of({
            error: error,
            response: completeActionResponse(state, params, $.some<Refusal>(error), false)
          })
        );
      }
    }
  };

  /** ブラウザのアカウントがログアウトする。操作の途中を含む。NotApplicable は、ログアウトが完了したことを意味しない */
  const logoutAction = (state: SessionState, params: LogoutActionInput): LogoutActionOutcome => {
    if (!state.sessions.has(params.browser)) {
      return LogoutActionOutcome.NotApplicable;
    }
    if (!state.sessions.get(params.browser).has(params.account)) {
      return LogoutActionOutcome.NotApplicable;
    }
    return LogoutActionOutcome.Applied(
      SessionState.of({
        ...state,
        sessions: state.sessions.put(params.browser, logoutAccount(state.sessions.get(params.browser), params.account))
      })
    );
  };

  /** クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む */
  const exchangeAction = (state: SessionState, params: ExchangeActionInput): ExchangeActionOutcome => {
    if (!state.codes.has(params.codeId)) {
      return ExchangeActionOutcome.NotApplicable;
    }
    const input = ExchangeInput.of({
      client: params.client,
      credentials: params.credentials,
      redirectUri: params.uri,
      verifier: params.verifier
    });
    const tokenId = tokenIdOf(params.accessToken);
    const code = state.codes.get(params.codeId);
    const $1 = exchangeCode(code, input, state.clock, tokenId, params.codeId);
    switch ($1.kind) {
      case "Ok": {
        const granted = $1.value;
        if (state.tokens.has(tokenId)) {
          return ExchangeActionOutcome.NotApplicable;
        }
        return ExchangeActionOutcome.Applied(
          SessionState.of({
            ...state,
            codes: state.codes.put(params.codeId, granted.code),
            tokens: state.tokens.put(tokenId, granted.token)
          })
        );
      }
      case "Err": {
        const failure = $1.value;
        switch (failure.kind) {
          case "InvalidClient": {
            return ExchangeActionOutcome.Refused(failure);
          }
          case "InvalidGrant": {
            return ExchangeActionOutcome.Refused(failure);
          }
          case "CodeReplayed": {
            return ExchangeActionOutcome.AppliedWithError(
              ExchangeActionFailure.of({
                state: SessionState.of({ ...state, tokens: revokeTokensOf(state.tokens, code) }),
                error: failure
              })
            );
          }
        }
      }
    }
  };

  $.requireConfig("codeLifetime", codeLifetimeAllowed(codeLifetime));
  $.requireConfig("accessTokenLifetime", accessTokenLifetimeAllowed(accessTokenLifetime));
  $.requireConfig("requestLifetime", requestLifetimeAllowed(requestLifetime));
  $.requireConfig("requestCookieLimit", requestCookieLimitAllowed(requestCookieLimit));
  $.requireConfig("registeredClients", registeredClientsAllowed(registeredClients));
  $.requireConfig("documentClientScopes", documentClientScopesAllowed(documentClientScopes));
  $.requireConfig("issuer", issuerAllowed(issuer));
  $.requireConfig("idTokenLifetime", idTokenLifetimeAllowed(idTokenLifetime));
  $.requireConfig("endpoints", endpointsAllowed(endpoints));
  return {
    s256Challenge,
    requestLifetimeAllowed,
    requestExpiryAt,
    codeIdOf,
    tokenIdOf,
    browserIdOf,
    requestBindingOf,
    secretDigestOf,
    uriExactMatch,
    parseRedirectUri,
    schemeLabelCount,
    isLocalhostName,
    hasDigit,
    isAddressHost,
    effectiveApplicationType,
    isHttpLoopbackUri,
    uriPartsEqualExceptPort,
    redirectUriEqualExceptPort,
    redirectUriMatches,
    mergeFindings,
    redirectUriFindings,
    registrationFindings,
    registeredClientsAllowed,
    parseServerUri,
    plainHttpsUri,
    issuerAllowed,
    idTokenLifetimeAllowed,
    nonceClaimOf,
    acrOf,
    idTokenClaimsOf,
    parseClientIdentifier,
    hasDotSegment,
    differsFromIssuer,
    clientIdentifierPartsAllowed,
    isClientIdentifierUrl,
    clientDocumentsEnabled,
    usesMetadataDocument,
    presentationOf,
    clientPresentation,
    documentReadLimit,
    readDocument,
    isTemporaryDocumentStatus,
    documentIdentityFailure,
    documentCredentialFailure,
    singleAuthMethod,
    declaredAuthMethods,
    singleAuthMethodListed,
    documentAuthenticationFailure,
    declaredGrantTypes,
    declaredResponseTypes,
    supportsDeclaredGrantType,
    supportsDeclaredResponseType,
    documentFlowFailure,
    isAmbiguousAddressUri,
    documentAddressFailure,
    documentFailureOf,
    documentApplicationType,
    documentClientScopesAllowed,
    registrationOfDocument,
    acceptedRegistration,
    documentRegistration,
    discoveredRegistrationOf,
    registrationOf,
    credentialsMatch,
    discoveredClientAuthenticated,
    clientAuthenticated,
    pkceRequired,
    scopeToken,
    requestedScopes,
    hasUnsupportedScope,
    parseRegisteredScopes,
    grantedScope,
    includesOpenid,
    challengeMethodSupported,
    parameterError,
    checkDestination,
    registrationSourceOf,
    registrationStillValid,
    promptOfToken,
    parsePrompt,
    hasPromptConflict,
    effectivePrompts,
    hintMismatch,
    candidates,
    soleCandidate,
    selectableAccounts,
    needsCreate,
    needsSelect,
    promptedLogin,
    sessionMissing,
    expiredAuth,
    authenticatedInRequest,
    authStale,
    requestLoginOutdated,
    needsLogin,
    consentPrompted,
    consentMissing,
    needsConsent,
    nextOperation,
    errorFor,
    authTimeOf,
    authorize,
    startFailureOf,
    startRequest,
    originMatches,
    requestFresh,
    acceptOperation,
    settle,
    authenticationFor,
    selectAccount,
    loginAccount,
    giveConsent,
    registerAccount,
    cancelRequest,
    completeRequest,
    logoutAccount,
    renewable,
    renewSessions,
    isUsed,
    replayDetected,
    clientMatches,
    redirectMatches,
    verifierMatches,
    codeSourceMatches,
    notExpired,
    exchangeCode,
    revokeTokensOf,
    endpointsAllowed,
    errorCodeOf,
    echoedState,
    redirectOf,
    errorPage,
    pageReasonOf,
    readDestination,
    usesTwoMethods,
    clientIdsDiffer,
    presentedClientOf,
    checkTokenRequest,
    tokenErrorOf,
    tokenErrorResponse,
    tokenResponse,
    providerMetadata,
    withAddressMember,
    addressValueOf,
    withClaim,
    claimValues,
    tokenActive,
    tokenFresh,
    releasedClaims,
    releasedValues,
    checkBearerRequest,
    userInfo,
    bearerErrorResponse,
    userInfoErrorResponse,
    accessTokenLifetimeAllowed,
    codeLifetimeAllowed,
    loginTargetOf,
    interactionScreen,
    failureResponse,
    availableRequest,
    registrationWithdrawn,
    authorizationResponse,
    requestCookieOf,
    requestCookieLimitAllowed,
    recordedRequest,
    requestCookieCounted,
    requestCookieCapacity,
    earliestRequestExpiry,
    dropRequestCookiesAt,
    retainRequestCookie,
    retainedRequestCookies,
    removedRequestCookies,
    startResponse,
    loginCookieOf,
    signInResponse,
    requestDiscardable,
    tokenDiscardable,
    codeDiscardable,
    startRequestActionResponse,
    startRequestAction,
    selectAccountActionResponse,
    selectAccountAction,
    loginActionResponse,
    loginAction,
    consentActionResponse,
    consentAction,
    registerActionResponse,
    registerAction,
    cancelActionResponse,
    cancelAction,
    completeActionResponse,
    completeAction,
    logoutAction,
    exchangeAction,
  };
};
