import {
  applies,
  boolT,
  byDecision,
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
  partial,
  setOf,
  stricter,
  unitT,
} from "../../src/dsl/core.ts";
import { durationRange, noCustomScheme, promptBounds } from "./decisions.ts";
import {
  coreRedirectUriHttps,
  pkceS256,
  pkceVerifierFormat,
  rfc9700NoHttpRedirect,
  rfc9700NoUnencrypted,
  rfcRedirectFragment,
  rfcRedirectTls,
} from "./requirements.ts";

export const AccountId = defineId("AccountId");
export const BrowserId = defineId("BrowserId");
export const ClientId = defineId("ClientId");
export const RequestId = defineId("RequestId");
export const CodeId = defineId("CodeId");
export const TokenId = defineId("TokenId");

const clientTypeUnimplemented = "クライアントの種別 (ウェブとネイティブ) が未実装のため、ループバックを使うネイティブクライアントの例外を設けず、例外なく拒否する。";

export const RedirectUri = defineUri("RedirectUri", {
  schemes: ["https"],
  constraint: {
    id: "session/redirect-uri/scheme-and-fragment",
    title: "redirect_uri は https のスキームで、フラグメントを含まない",
    basis: [
      applies(rfcRedirectFragment),
      stricter(rfc9700NoHttpRedirect, clientTypeUnimplemented),
      stricter(rfcRedirectTls, "SHOULD を例外なく適用し、https 以外のスキームを許さない。"),
      stricter(coreRedirectUriHttps, "SHOULD を例外なく適用し、https 以外のスキームを許さない。"),
      partial(rfc9700NoUnencrypted, "認可レスポンスの宛先が https であることだけを保証する。応答の送信はモデルに無い。"),
      byDecision(noCustomScheme),
    ],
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
  max: 86400,
  constraint: {
    id: "session/duration/range",
    title: "期間は0秒以上86400秒以下である",
    basis: [byDecision(durationRange)],
  },
});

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

export const Authentication = defineRecord("Authentication", { account: AccountId, at: intT });

export const PendingState = defineRecord("PendingState", {
  selected: optionOf(AccountId),
  done: setOf(Operation),
  authenticated: optionOf(Authentication),
});

export const RequestState = defineSum("RequestState", { Pending: PendingState, Issued: CodeId, Failed: Failure }, { failures: ["Failed"] });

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
