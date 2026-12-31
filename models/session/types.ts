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
} from "../../src/dsl/core.ts";
import { challengeMethodBounds, durationRange, promptBounds, uriParts } from "./decisions.ts";
import { pkceS256, pkceVerifierFormat, rfc6749RedirectAbsolute } from "./requirements.ts";

export const AccountId = defineId("AccountId");
export const BrowserId = defineId("BrowserId");
export const ClientId = defineId("ClientId");
export const RequestId = defineId("RequestId");
export const CodeId = defineId("CodeId");
export const TokenId = defineId("TokenId");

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
export const ChallengeMethodParam = defineString("ChallengeMethodParam", {
  charset: "ascii",
  maxLength: 16,
  constraint: {
    id: "session/challenge-method-param/format",
    title: "code_challenge_method の文字列は ASCII で16文字以下である",
    basis: [byDecision(challengeMethodBounds)],
  },
});
export const AsciiBytes = defineBytes("AsciiBytes", {});
export const PresentedSecret = defineBytes("PresentedSecret", {});
export const ClientAssertion = defineBytes("ClientAssertion", {});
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
  max: 86400,
  constraint: {
    id: "session/duration/range",
    title: "期間は0秒以上86400秒以下である",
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
export const SchemeLabel = defineString("SchemeLabel", uriPart("session/uri-parts/scheme-label", "スキームを区切った要素は ASCII の文字列である"));

export const Prompt = defineEnum("Prompt", ["None", "Login", "Consent", "SelectAccount", "Create"]);
export const Operation = defineEnum("Operation", ["Create", "SelectAccount", "Login", "Consent"]);
export const RedirectError = defineEnum("RedirectError", [
  "InvalidRequest",
  "LoginRequired",
  "AccountSelectionRequired",
  "ConsentRequired",
  "AccessDenied",
]);
export const NoRedirectReason = defineEnum("NoRedirectReason", ["UnknownClient", "MismatchedRedirectUri"], { failureReason: true });
export const PromptError = defineEnum("PromptError", ["UnknownValue"]);
export const Refusal = defineEnum("Refusal", [
  "WrongBrowser",
  "NotPending",
  "NotNextOperation",
  "NotLoggedIn",
  "UnknownAccount",
  "AlreadyRegistered",
  "AccountMismatch",
]);

export const Failure = defineSum("Failure", { Redirected: RedirectError, NotRedirected: NoRedirectReason });
export const ExchangeError = defineSum("ExchangeError", { InvalidGrant: unitT, CodeReplayed: unitT });
export const CodeState = defineSum("CodeState", { Issued: unitT, Used: TokenId });
export const TokenState = defineSum("TokenState", { Active: unitT, Revoked: unitT });

export const ApplicationType = defineEnum("ApplicationType", ["Web", "Native"]);
export const ClientType = defineEnum("ClientType", ["Confidential", "Public"]);
export const ClientAuthMethod = defineEnum("ClientAuthMethod", [
  "ClientSecretBasic",
  "ClientSecretPost",
  "ClientSecretJwt",
  "PrivateKeyJwt",
  "None",
]);
export const PresentedMethod = defineEnum("PresentedMethod", ["ClientSecretBasic", "ClientSecretPost", "ClientSecretJwt", "PrivateKeyJwt"]);
export const CredentialCheck = defineEnum("CredentialCheck", ["Verified", "Rejected"]);
export const ClientAuthError = defineEnum(
  "ClientAuthError",
  ["UnknownClient", "CredentialsMissing", "MultipleMethods", "MethodMismatch", "CredentialRejected"],
  { failureReason: true },
);
export const ChallengeMethod = defineEnum("ChallengeMethod", ["S256"]);
export const PkceError = defineEnum("PkceError", ["UnsupportedMethod", "MethodWithoutChallenge", "ChallengeRequired"], {
  failureReason: true,
});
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

export const ClientRegistration = defineRecord("ClientRegistration", {
  applicationType: optionOf(ApplicationType),
  clientType: ClientType,
  tokenEndpointAuthMethod: optionOf(ClientAuthMethod),
  redirectUris: setOf(RedirectUri),
});

export const registrationKit = defineRuleKit(
  "RegistrationRule",
  [
    "RedirectUrisPresent",
    "UriInterpretable",
    "NoFragment",
    "NoUserinfo",
    "WebNoHttp",
    "WebNoCustomScheme",
    "NativeHttpLoopbackOnly",
    "NativeSchemeHasPeriod",
    "NativeLocalhostWarned",
    "PublicClientNoAuthentication",
    "ConfidentialClientAuthenticates",
    "NativeClientIsPublic",
    "ClientSecretPostWarned",
    "SymmetricSecretWarned",
  ] as const,
  "RegistrationFindings",
);

export const Authentication = defineRecord("Authentication", { account: AccountId, at: intT });

export const PendingState = defineRecord("PendingState", {
  selected: optionOf(AccountId),
  done: setOf(Operation),
  authenticated: optionOf(Authentication),
});

export const Pkce = defineRecord("Pkce", { challenge: CodeChallenge, method: ChallengeMethod });

export const RequestState = defineSum("RequestState", { Pending: PendingState, Issued: CodeId, Failed: Failure }, { failures: ["Failed"] });

export const Consent = defineRecord("Consent", { account: AccountId, client: ClientId });

export const AuthRequest = defineRecord("AuthRequest", {
  browser: BrowserId,
  client: ClientId,
  redirectUri: RedirectUri,
  prompts: setOf(Prompt),
  maxAge: optionOf(Duration),
  idTokenHint: optionOf(AccountId),
  codeChallenge: optionOf(CodeChallenge),
  codeChallengeMethod: optionOf(ChallengeMethodParam),
  pkce: optionOf(Pkce),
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
  codeChallengeMethod: optionOf(ChallengeMethodParam),
});

export const Code = defineRecord("Code", {
  account: AccountId,
  client: ClientId,
  redirectUri: RedirectUri,
  pkce: optionOf(Pkce),
  authTime: intT,
  expiresAt: intT,
  state: CodeState,
});

export const Token = defineRecord("Token", {
  code: CodeId,
  account: AccountId,
  client: ClientId,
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
  redirectUri: RedirectUri,
  verifier: optionOf(CodeVerifier),
});

export const Presented = defineRecord("Presented", { method: PresentedMethod, check: CredentialCheck });
export const Presentation = defineSum("Presentation", { Absent: unitT, Single: Presented, Multiple: unitT });
export const AuthenticatedClient = defineRecord("AuthenticatedClient", { client: ClientId, method: PresentedMethod });
export const ClientIdentity = defineSum("ClientIdentity", { Authenticated: AuthenticatedClient, Identified: ClientId });

export const Decision = defineSum("Decision", { NeedsOperation: Operation, Ready: AccountId });
export const Authorization = defineSum(
  "Authorization",
  { Waiting: PendingState, Granted: Code, Rejected: Failure },
  { failures: ["Rejected"] },
);

export const Event = defineRecord("Event", {
  kind: Operation,
  request: RequestId,
  browser: BrowserId,
  account: AccountId,
  replacedExpired: boolT,
});
export const Cancellation = defineRecord("Cancellation", { request: RequestId, browser: BrowserId });
export const Issuance = defineRecord("Issuance", {
  request: RequestId,
  account: AccountId,
  code: CodeId,
  authTime: intT,
  at: intT,
  hadSession: boolT,
  authenticatedAt: optionOf(intT),
});
export const Grant = defineRecord("Grant", {
  code: CodeId,
  token: TokenId,
  client: ClientId,
  redirectUri: RedirectUri,
  verifier: optionOf(CodeVerifier),
  presentation: Presentation,
  at: intT,
});
export const Rejection = defineRecord("Rejection", {
  code: CodeId,
  client: ClientId,
  codeState: CodeState,
});

export const allTypes = [
  AccountId, BrowserId, ClientId, RequestId, CodeId, TokenId,
  RedirectUri, CodeVerifier, CodeChallenge, ChallengeMethodParam, PromptParam, PromptToken, AsciiBytes, PresentedSecret, ClientAssertion, Digest, Duration,
  Prompt, Operation, RedirectError, NoRedirectReason, PromptError, Refusal,
  Failure, ExchangeError, CodeState, TokenState,
  Authentication, PendingState, RequestState, Consent, AuthRequest, StartParams, Code, Token, Context, Advance, Started, Granted,
  ExchangeInput, Decision, Authorization, Event, Cancellation, Issuance, Grant,
  ClientType, ClientAuthMethod, PresentedMethod, CredentialCheck, ClientAuthError, ChallengeMethod, PkceError,
  Pkce, Presented, Presentation, AuthenticatedClient, ClientIdentity, Rejection,
  ApplicationType, UriError, UriScheme, UriHost, UriPath, UriQuery, UriUserinfo, UriPort, UriFragment, SchemeLabel, HostLabel, UriParts, ClientRegistration,
  ...registrationKit.types,
] as const;
