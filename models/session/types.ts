import {
  boolT,
  defineBytes,
  defineDuration,
  defineEnum,
  defineId,
  defineRecord,
  defineString,
  defineSum,
  defineUri,
  intT,
  mapOf,
  optionOf,
  setOf,
  unitT,
} from "../../src/dsl/core.ts";
import { designRedirectHttps, pkceVerifierFormat, rfcRedirectFragment, rfcRedirectTls } from "./sources.ts";

export const AccountId = defineId("AccountId");
export const BrowserId = defineId("BrowserId");
export const ClientId = defineId("ClientId");
export const RequestId = defineId("RequestId");
export const CodeId = defineId("CodeId");
export const TokenId = defineId("TokenId");

export const RedirectUri = defineUri("RedirectUri", { schemes: ["https"], sources: [rfcRedirectFragment, rfcRedirectTls, designRedirectHttps] });
export const CodeVerifier = defineString("CodeVerifier", {
  charset: "unreserved",
  minLength: 43,
  maxLength: 128,
  sources: [pkceVerifierFormat],
});
export const CodeChallenge = defineString("CodeChallenge", { charset: "base64url", minLength: 43, maxLength: 43 });
export const PromptParam = defineString("PromptParam", { charset: "ascii", maxLength: 64 });
export const PromptToken = defineString("PromptToken", { charset: "ascii", maxLength: 16 });
export const AsciiBytes = defineBytes("AsciiBytes", {});
export const Digest = defineBytes("Digest", { length: 32 });
export const Duration = defineDuration("Duration", { min: 0, max: 86400 });

export const Prompt = defineEnum("Prompt", ["None", "Login", "Consent", "SelectAccount", "Create"]);
export const Operation = defineEnum("Operation", ["Create", "SelectAccount", "Login", "Consent"]);
export const RedirectError = defineEnum("RedirectError", [
  "InvalidRequest",
  "LoginRequired",
  "AccountSelectionRequired",
  "ConsentRequired",
  "AccessDenied",
]);
export const NoRedirectReason = defineEnum("NoRedirectReason", ["UnknownClient", "MismatchedRedirectUri"]);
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

export const Authentication = defineRecord("Authentication", { account: AccountId, at: intT });

export const PendingState = defineRecord("PendingState", {
  selected: optionOf(AccountId),
  done: setOf(Operation),
  authenticated: optionOf(Authentication),
});

export const RequestState = defineSum("RequestState", { Pending: PendingState, Issued: CodeId, Failed: Failure });

export const Consent = defineRecord("Consent", { account: AccountId, client: ClientId });

export const AuthRequest = defineRecord("AuthRequest", {
  browser: BrowserId,
  client: ClientId,
  redirectUri: RedirectUri,
  prompts: setOf(Prompt),
  maxAge: optionOf(Duration),
  idTokenHint: optionOf(AccountId),
  codeChallenge: CodeChallenge,
  state: RequestState,
});

export const StartParams = defineRecord("StartParams", {
  browser: BrowserId,
  client: ClientId,
  redirectUri: RedirectUri,
  prompt: PromptParam,
  maxAge: optionOf(Duration),
  idTokenHint: optionOf(AccountId),
  codeChallenge: CodeChallenge,
});

export const Code = defineRecord("Code", {
  account: AccountId,
  client: ClientId,
  redirectUri: RedirectUri,
  codeChallenge: CodeChallenge,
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
  client: ClientId,
  redirectUri: RedirectUri,
  verifier: CodeVerifier,
});

export const Decision = defineSum("Decision", { NeedsOperation: Operation, Ready: AccountId });
export const Authorization = defineSum("Authorization", { Waiting: PendingState, Granted: Code, Rejected: Failure });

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
  verifier: CodeVerifier,
  at: intT,
});

export const allTypes = [
  AccountId, BrowserId, ClientId, RequestId, CodeId, TokenId,
  RedirectUri, CodeVerifier, CodeChallenge, PromptParam, PromptToken, AsciiBytes, Digest, Duration,
  Prompt, Operation, RedirectError, NoRedirectReason, PromptError, Refusal,
  Failure, ExchangeError, CodeState, TokenState,
  Authentication, PendingState, RequestState, Consent, AuthRequest, StartParams, Code, Token, Context, Advance, Started, Granted,
  ExchangeInput, Decision, Authorization, Event, Cancellation, Issuance, Grant,
] as const;
