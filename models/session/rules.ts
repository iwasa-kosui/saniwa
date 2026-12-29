import {
  arm,
  bool,
  boolT,
  constant,
  durationSeconds,
  extern1,
  fn1,
  fn2,
  fn3,
  fn4,
  fn5,
  fn6,
  ifElse,
  int,
  intT,
  letIn,
  mapLit,
  mapOf,
  matchOption,
  matchResult,
  matchSum,
  none,
  ok,
  err,
  optionOf,
  resultOf,
  setLit,
  setOf,
  some,
  split,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import type { Source } from "../../src/ir/ir.ts";
import {
  AccountId,
  Advance,
  AsciiBytes,
  AuthRequest,
  Authentication,
  Authorization,
  BrowserId,
  CodeChallenge,
  ClientId,
  Code,
  CodeId,
  CodeState,
  CodeVerifier,
  Consent,
  Context,
  Decision,
  Digest,
  Duration,
  Event,
  ExchangeError,
  ExchangeInput,
  Failure,
  Grant,
  Granted,
  Issuance,
  NoRedirectReason,
  Operation,
  PendingState,
  Prompt,
  PromptError,
  PromptParam,
  PromptToken,
  RedirectError,
  RedirectUri,
  Refusal,
  RequestId,
  RequestState,
  StartParams,
  Started,
  Token,
  TokenId,
  TokenState,
} from "./types.ts";
import {
  coreRequestValidation,
  corePromptDisplay,
  corePromptNone,
  coreNoneCombination,
  coreErrors,
  coreMaxAge,
  coreHint,
  coreHintSubject,
  corePromptLogin,
  corePromptNoneError,
  coreTokenValidation,
  registrationCreate,
  rfcRedirectError,
  rfcErrorCodes,
  rfcCodeReuse,
  rfcCodeRevoke,
  rfcExchange,
  pkceBinding,
  pkceVerify,
  pkceS256,
  designOrder,
  designCreateConflict,
  designBrowser,
  rfc9700RedirectExact,
  coreMaxAgeZero,
  designCreateAuth,
  designSelectRequired,
  designConsentRequired,
  designMaxAgeReauth,
} from "./sources.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const rule = (name: string, summary: string, sources: readonly Source[]): FnSpec => ({ name, role: "rule", summary, sources });
const helper = (name: string, summary: string): FnSpec => ({ name, role: "helper", summary, sources: [] });

export const codeLifetime = constant("codeLifetime", Duration, Duration.seconds(2));
export const registeredRedirects = constant(
  "registeredRedirects",
  mapOf(ClientId, setOf(RedirectUri)),
  mapLit(ClientId, setOf(RedirectUri), [
    [ClientId.lit("c1"), setLit(RedirectUri, RedirectUri.lit("https://client.example/callback"))],
    [ClientId.lit("c2"), setLit(RedirectUri, RedirectUri.lit("https://client.example/callback/"))],
  ]),
);
export const initialPending = constant(
  "initialPending",
  PendingState,
  PendingState.make({ selected: none(AccountId), done: setLit(Operation), authenticated: none(Authentication) }),
);

export const asciiBytes = extern1(
  { name: "asciiBytes", summary: "文字列を ASCII のバイト列に変換する", runtime: "std.ascii", sources: [pkceS256] },
  param("text", CodeVerifier),
  AsciiBytes,
);
export const sha256 = extern1(
  { name: "sha256", summary: "SHA-256 のダイジェストを計算する", runtime: "std.sha256", sources: [pkceS256] },
  param("input", AsciiBytes),
  Digest,
);
export const base64url = extern1(
  { name: "base64url", summary: "パディングなしの base64url に符号化する", runtime: "std.base64url", sources: [pkceS256] },
  param("digest", Digest),
  CodeChallenge,
);

export const s256Challenge = fn1(
  rule("s256Challenge", "S256 の code_challenge を code_verifier から計算する", [pkceS256, pkceVerify]),
  param("verifier", CodeVerifier),
  CodeChallenge,
  (verifier) => base64url.call(sha256.call(asciiBytes.call(verifier))),
);

export const uriExactMatch = fn2(
  rule("uriExactMatch", "redirect_uri が文字列として完全一致するか判定する", [rfc9700RedirectExact, rfcExchange]),
  param("left", RedirectUri),
  param("right", RedirectUri),
  boolT,
  (left, right) => left.eq(right),
);


export const checkDestination = fn2(
  rule("checkDestination", "client_id と redirect_uri が登録済みか検証し、不正ならリダイレクトしない失敗の理由を返す", [rfcRedirectError, coreRequestValidation]),
  param("client", ClientId),
  param("uri", RedirectUri),
  optionOf(NoRedirectReason),
  (client, uri) =>
    ifElse(
      registeredRedirects.keys().contains(client).not(),
      some(NoRedirectReason.of("UnknownClient")),
      ifElse(
        registeredRedirects.at(client).exists("registered", (registered) => uriExactMatch.call(registered, uri)),
        none(NoRedirectReason),
        some(NoRedirectReason.of("MismatchedRedirectUri")),
      ),
    ),
);

export const promptOfToken = fn1(
  helper("promptOfToken", "prompt の値の文字列を列挙値へ変換する。大文字小文字を区別する"),
  param("token", PromptToken),
  optionOf(Prompt),
  (token) =>
    ifElse(token.eq(PromptToken.lit("none")), some(Prompt.of("None")),
    ifElse(token.eq(PromptToken.lit("login")), some(Prompt.of("Login")),
    ifElse(token.eq(PromptToken.lit("consent")), some(Prompt.of("Consent")),
    ifElse(token.eq(PromptToken.lit("select_account")), some(Prompt.of("SelectAccount")),
    ifElse(token.eq(PromptToken.lit("create")), some(Prompt.of("Create")), none(Prompt)))))),
);

export const parsePrompt = fn1(
  rule("parsePrompt", "prompt を空白区切りで分解し、未知の値があれば拒否する", [corePromptDisplay, coreRequestValidation]),
  param("raw", PromptParam),
  resultOf(setOf(Prompt), PromptError),
  (raw) =>
    split(raw, " ", PromptToken).listFold(ok(setLit(Prompt), PromptError), "acc", "token", (acc, token) =>
      matchResult(acc, {
        Ok: arm("found", (found) =>
          matchOption(promptOfToken.call(token), {
            Some: arm("value", (value) => ok(found.union(setLit(Prompt, value)), PromptError)),
            None: () => err(setOf(Prompt), PromptError.of("UnknownValue")),
          })),
        Err: arm("failure", (failure) => err(setOf(Prompt), failure)),
      })),
);

export const hasPromptConflict = fn1(
  rule("hasPromptConflict", "none または create を他の値と併用していないか判定する", [coreNoneCombination, designCreateConflict]),
  param("prompts", setOf(Prompt)),
  boolT,
  (prompts) =>
    prompts.contains(Prompt.of("None")).and(prompts.size().gt(int(1)))
      .or(prompts.contains(Prompt.of("Create")).and(prompts.size().gt(int(1)))),
);

export const effectivePrompts = fn2(
  rule("effectivePrompts", "max_age=0 を prompt=login と同じ扱いにした prompt の集合を返す", [coreMaxAgeZero]),
  param("prompts", setOf(Prompt)),
  param("maxAge", optionOf(Duration)),
  setOf(Prompt),
  (prompts, maxAge) =>
    matchOption(maxAge, {
      Some: arm("limit", (limit) =>
        ifElse(durationSeconds(limit).eq(int(0)), prompts.union(setLit(Prompt, Prompt.of("Login"))), prompts)),
      None: () => prompts,
    }),
);

export const hintMismatch = fn2(
  rule("hintMismatch", "id_token_hint のアカウントと異なるか判定する", [coreHint, coreHintSubject]),
  param("hint", optionOf(AccountId)),
  param("account", AccountId),
  boolT,
  (hint, account) =>
    matchOption(hint, {
      Some: arm("hinted", (hinted) => hinted.neq(account)),
      None: () => bool(false),
    }),
);

export const candidates = fn3(
  helper("candidates", "対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める"),
  param("hint", optionOf(AccountId)),
  param("selected", optionOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  setOf(AccountId),
  (hint, selected, loggedIn) =>
    matchOption(selected, {
      Some: arm("chosen", (chosen) => setLit(AccountId, chosen)),
      None: () =>
        matchOption(hint, {
          Some: arm("hinted", (hinted) => setLit(AccountId, hinted)),
          None: () => loggedIn,
        }),
    }),
);

export const soleCandidate = fn1(
  helper("soleCandidate", "候補がちょうど1つのときだけ、そのアカウントを返す"),
  param("pool", setOf(AccountId)),
  optionOf(AccountId),
  (pool) =>
    ifElse(
      pool.size().eq(int(1)),
      pool.fold(none(AccountId), "found", "account", (_found, account) => some(account)),
      none(AccountId),
    ),
);

export const needsCreate = fn2(
  rule("needsCreate", "prompt=create が未実施か判定する", [registrationCreate]),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  boolT,
  (prompts, done) => prompts.contains(Prompt.of("Create")).and(done.contains(Operation.of("Create")).not()),
);

export const needsSelect = fn4(
  rule("needsSelect", "アカウントの選択が必要か判定する", [corePromptDisplay, coreErrors, designSelectRequired]),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  param("pool", setOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  boolT,
  (prompts, done, pool, loggedIn) =>
    prompts.contains(Prompt.of("SelectAccount"))
      .and(done.contains(Operation.of("SelectAccount")).not())
      .and(loggedIn.size().gt(int(0)))
      .or(pool.size().gt(int(1))),
);

export const promptedLogin = fn2(
  rule("promptedLogin", "prompt=login のリクエスト内の認証が未実施か判定する", [corePromptDisplay, corePromptLogin]),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  boolT,
  (prompts, done) => prompts.contains(Prompt.of("Login")).and(done.contains(Operation.of("Login")).not()),
);

export const sessionMissing = fn2(
  rule("sessionMissing", "対象アカウントが開始元のブラウザにログインしていないか判定する", [coreErrors, designOrder]),
  param("target", optionOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  boolT,
  (target, loggedIn) =>
    matchOption(target, {
      Some: arm("account", (account) => loggedIn.contains(account).not()),
      None: () => bool(true),
    }),
);

export const expiredAuth = fn4(
  rule("expiredAuth", "アカウントの最後の認証からの経過時間が max_age を超えているか判定する", [coreMaxAge]),
  param("account", AccountId),
  param("session", mapOf(AccountId, intT)),
  param("maxAge", optionOf(Duration)),
  param("now", intT),
  boolT,
  (account, session, maxAge, now) =>
    matchOption(maxAge, {
      Some: arm("limit", (limit) =>
        ifElse(
          session.has(account),
          now.sub(session.at(account)).gt(durationSeconds(limit)),
          bool(false),
        )),
      None: () => bool(false),
    }),
);

export const authenticatedInRequest = fn3(
  rule("authenticatedInRequest", "アカウントがこのリクエスト内で認証し、ブラウザのログインの認証時刻がその記録の時刻以上か判定する", [designMaxAgeReauth]),
  param("authenticated", optionOf(Authentication)),
  param("account", AccountId),
  param("session", mapOf(AccountId, intT)),
  boolT,
  (authenticated, account, session) =>
    matchOption(authenticated, {
      Some: arm("record", (record) =>
        ifElse(
          record.get("account").eq(account).and(session.has(account)),
          session.at(account).ge(record.get("at")),
          bool(false),
        )),
      None: () => bool(false),
    }),
);

export const authStale = fn5(
  rule("authStale", "最後の認証からの経過時間が max_age を超え、かつこのリクエスト内で認証していないか判定する", [coreMaxAge, designMaxAgeReauth]),
  param("target", optionOf(AccountId)),
  param("session", mapOf(AccountId, intT)),
  param("maxAge", optionOf(Duration)),
  param("now", intT),
  param("authenticated", optionOf(Authentication)),
  boolT,
  (target, session, maxAge, now, authenticated) =>
    matchOption(target, {
      Some: arm("account", (account) =>
        expiredAuth.call(account, session, maxAge, now)
          .and(authenticatedInRequest.call(authenticated, account, session).not())),
      None: () => bool(false),
    }),
);

export const needsLogin = fn6(
  rule("needsLogin", "認証が必要か判定する", [corePromptDisplay, coreMaxAge, coreErrors, designMaxAgeReauth]),
  param("prompts", setOf(Prompt)),
  param("pending", PendingState),
  param("target", optionOf(AccountId)),
  param("session", mapOf(AccountId, intT)),
  param("maxAge", optionOf(Duration)),
  param("now", intT),
  boolT,
  (prompts, pending, target, session, maxAge, now) =>
    promptedLogin.call(prompts, pending.get("done"))
      .or(sessionMissing.call(target, session.keys()))
      .or(authStale.call(target, session, maxAge, now, pending.get("authenticated"))),
);

export const consentPrompted = fn2(
  rule("consentPrompted", "prompt=consent のリクエスト内の同意が未実施か判定する", [corePromptDisplay]),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  boolT,
  (prompts, done) => prompts.contains(Prompt.of("Consent")).and(done.contains(Operation.of("Consent")).not()),
);

export const consentMissing = fn3(
  rule("consentMissing", "対象アカウントとクライアントの組に既存の同意が無いか判定する", [coreErrors, designConsentRequired]),
  param("consents", setOf(Consent)),
  param("target", optionOf(AccountId)),
  param("client", ClientId),
  boolT,
  (consents, target, client) =>
    matchOption(target, {
      Some: arm("account", (account) => consents.contains(Consent.make({ account, client })).not()),
      None: () => bool(true),
    }),
);

export const needsConsent = fn5(
  rule("needsConsent", "同意が必要か判定する", [corePromptDisplay, coreErrors]),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  param("consents", setOf(Consent)),
  param("target", optionOf(AccountId)),
  param("client", ClientId),
  boolT,
  (prompts, done, consents, target, client) =>
    consentPrompted.call(prompts, done).or(consentMissing.call(consents, target, client)),
);

export const nextOperation = fn4(
  rule("nextOperation", "次に必要な操作を、状態から導出する。順序は create、select_account、login、consent", [designOrder]),
  param("req", AuthRequest),
  param("pending", PendingState),
  param("ctx", Context),
  param("now", intT),
  Decision,
  (req, pending, ctx, now) =>
    letIn("prompts", effectivePrompts.call(req.get("prompts"), req.get("maxAge")), (prompts) =>
    letIn("done", pending.get("done"), (done) =>
    letIn("loggedIn", ctx.get("session").keys(), (loggedIn) =>
    letIn("pool", candidates.call(req.get("idTokenHint"), pending.get("selected"), loggedIn), (pool) =>
    letIn("target", soleCandidate.call(pool), (target) =>
      ifElse(needsCreate.call(prompts, done), Decision.of("NeedsOperation", Operation.of("Create")),
      ifElse(needsSelect.call(prompts, done, pool, loggedIn), Decision.of("NeedsOperation", Operation.of("SelectAccount")),
      ifElse(needsLogin.call(prompts, pending, target, ctx.get("session"), req.get("maxAge"), now), Decision.of("NeedsOperation", Operation.of("Login")),
      ifElse(
        needsConsent.call(prompts, done, ctx.get("consents"), target, req.get("client")),
        Decision.of("NeedsOperation", Operation.of("Consent")),
        matchOption(target, {
          Some: arm("account", (account) => Decision.of("Ready", account)),
          None: () => Decision.of("NeedsOperation", Operation.of("Login")),
        }),
      ))))))))),
);

export const errorFor = fn1(
  rule("errorFor", "実行できない操作に対応するエラーコードを返す", [coreErrors, corePromptNone, corePromptNoneError]),
  param("operation", Operation),
  RedirectError,
  (operation) =>
    ifElse(operation.eq(Operation.of("SelectAccount")), RedirectError.of("AccountSelectionRequired"),
    ifElse(operation.eq(Operation.of("Login")), RedirectError.of("LoginRequired"),
    ifElse(operation.eq(Operation.of("Consent")), RedirectError.of("ConsentRequired"),
    RedirectError.of("InvalidRequest")))),
);

export const authTimeOf = fn3(
  helper("authTimeOf", "アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す"),
  param("session", mapOf(AccountId, intT)),
  param("account", AccountId),
  param("now", intT),
  intT,
  (session, account, now) => ifElse(session.has(account), session.at(account), now),
);

export const authorize = fn4(
  rule("authorize", "必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする", [corePromptNone, corePromptNoneError, coreErrors, pkceBinding]),
  param("req", AuthRequest),
  param("pending", PendingState),
  param("ctx", Context),
  param("now", intT),
  Authorization,
  (req, pending, ctx, now) =>
    matchSum(nextOperation.call(req, pending, ctx, now), {
      Ready: arm("account", (account) =>
        Authorization.of(
          "Granted",
          Code.make({
            account,
            client: req.get("client"),
            redirectUri: req.get("redirectUri"),
            codeChallenge: req.get("codeChallenge"),
            authTime: authTimeOf.call(ctx.get("session"), account, now),
            expiresAt: now.add(durationSeconds(codeLifetime)),
            state: CodeState.of("Issued"),
          }),
        )),
      NeedsOperation: arm("operation", (operation) =>
        ifElse(
          req.get("prompts").contains(Prompt.of("None")),
          Authorization.of("Rejected", Failure.of("Redirected", errorFor.call(operation))),
          Authorization.of("Waiting", pending),
        )),
    }),
);

const examplePrompts = setLit(Prompt);
type PromptsX = typeof examplePrompts;
const exampleFailure = Failure.of("Redirected", RedirectError.of("InvalidRequest"));
type FailureX = typeof exampleFailure;
const exampleState = RequestState.of("Failed", exampleFailure);
type RequestStateX = typeof exampleState;

export const startRequest = fn4(
  rule("startRequest", "認可リクエストを検証して開始する。宛先の誤りはリダイレクトを伴わない失敗にする", [rfcRedirectError, rfcErrorCodes, coreRequestValidation, corePromptNone]),
  param("params", StartParams),
  param("ctx", Context),
  param("now", intT),
  param("codeId", CodeId),
  Started,
  (params, ctx, now, codeId) => {
    const requestOf = (prompts: PromptsX, state: RequestStateX) =>
      AuthRequest.make({
        browser: params.get("browser"),
        client: params.get("client"),
        redirectUri: params.get("redirectUri"),
        prompts,
        maxAge: params.get("maxAge"),
        idTokenHint: params.get("idTokenHint"),
        codeChallenge: params.get("codeChallenge"),
        state,
      });
    const failed = (prompts: PromptsX, failure: FailureX) =>
      Started.make({ request: requestOf(prompts, RequestState.of("Failed", failure)), code: none(Code) });
    return matchOption(checkDestination.call(params.get("client"), params.get("redirectUri")), {
      Some: arm("reason", (reason) => failed(setLit(Prompt), Failure.of("NotRedirected", reason))),
      None: () =>
        matchResult(parsePrompt.call(params.get("prompt")), {
          Err: () => failed(setLit(Prompt), Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
          Ok: arm("prompts", (prompts) =>
            ifElse(
              hasPromptConflict.call(prompts),
              failed(prompts, Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
              letIn("base", requestOf(prompts, RequestState.of("Pending", initialPending)), (base) =>
                matchSum(authorize.call(base, initialPending, ctx, now), {
                  Waiting: arm("pending", (pending) =>
                    Started.make({ request: base.with({ state: RequestState.of("Pending", pending) }), code: none(Code) })),
                  Granted: arm("code", (code) =>
                    Started.make({ request: base.with({ state: RequestState.of("Issued", codeId) }), code: some(code) })),
                  Rejected: arm("failure", (failure) =>
                    Started.make({ request: base.with({ state: RequestState.of("Failed", failure) }), code: none(Code) })),
                })),
            )),
        }),
    });
  },
);

export const originMatches = fn2(
  rule("originMatches", "操作したブラウザがリクエストを開始したブラウザか判定する", [designBrowser]),
  param("actor", BrowserId),
  param("req", AuthRequest),
  boolT,
  (actor, req) => actor.eq(req.get("browser")),
);

export const acceptOperation = fn5(
  rule("acceptOperation", "操作を受け付けられるか判定する。開始元のブラウザで、操作待ちで、次に必要な操作と一致するときだけ受け付ける", [designBrowser, designOrder]),
  param("req", AuthRequest),
  param("actor", BrowserId),
  param("ctx", Context),
  param("now", intT),
  param("operation", Operation),
  resultOf(PendingState, Refusal),
  (req, actor, ctx, now, operation) =>
    ifElse(
      originMatches.call(actor, req).not(),
      err(PendingState, Refusal.of("WrongBrowser")),
      matchSum(req.get("state"), {
        Pending: arm("pending", (pending) =>
          matchSum(nextOperation.call(req, pending, ctx, now), {
            NeedsOperation: arm("following", (following) =>
              ifElse(following.eq(operation), ok(pending, Refusal), err(PendingState, Refusal.of("NotNextOperation")))),
            Ready: () => err(PendingState, Refusal.of("NotNextOperation")),
          })),
        Issued: () => err(PendingState, Refusal.of("NotPending")),
        Failed: () => err(PendingState, Refusal.of("NotPending")),
      }),
    ),
);

export const settle = fn5(
  helper("settle", "操作の結果を反映する。id_token_hint と異なるアカウントなら login_required で失敗にする"),
  param("req", AuthRequest),
  param("ctx", Context),
  param("account", AccountId),
  param("done", setOf(Operation)),
  param("authenticated", optionOf(Authentication)),
  Advance,
  (req, ctx, account, done, authenticated) =>
    Advance.make({
      context: ctx,
      request: req.with({
        state: ifElse(
          hintMismatch.call(req.get("idTokenHint"), account),
          RequestState.of("Failed", Failure.of("Redirected", RedirectError.of("LoginRequired"))),
          RequestState.of("Pending", PendingState.make({ selected: some(account), done, authenticated })),
        ),
      }),
    }),
);

export const authenticationFor = fn2(
  helper("authenticationFor", "認証の記録のうち、指定したアカウントのものだけを残す"),
  param("authenticated", optionOf(Authentication)),
  param("account", AccountId),
  optionOf(Authentication),
  (authenticated, account) =>
    matchOption(authenticated, {
      Some: arm("record", (record) => ifElse(record.get("account").eq(account), some(record), none(Authentication))),
      None: () => none(Authentication),
    }),
);

export const selectAccount = fn5(
  rule("selectAccount", "ログイン済みのアカウントを選択する。別のアカウントを選び直したら、以前の認証の記録を残さない", [corePromptDisplay, designOrder, designMaxAgeReauth]),
  param("req", AuthRequest),
  param("actor", BrowserId),
  param("account", AccountId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, actor, account, ctx, now) =>
    matchResult(acceptOperation.call(req, actor, ctx, now, Operation.of("SelectAccount")), {
      Err: arm("refusal", (refusal) => err(Advance, refusal)),
      Ok: arm("pending", (pending) =>
        ifElse(
          ctx.get("session").has(account),
          ok(
            settle.call(
              req,
              ctx,
              account,
              pending.get("done").union(setLit(Operation, Operation.of("SelectAccount"))),
              authenticationFor.call(pending.get("authenticated"), account),
            ),
            Refusal,
          ),
          err(Advance, Refusal.of("NotLoggedIn")),
        )),
    }),
);

export const loginAccount = fn5(
  rule("loginAccount", "リクエスト内で再認証する。選択済みのアカウントがあればそのアカウントだけが認証できる。認証したアカウントと時刻を記録する", [corePromptDisplay, coreMaxAge, designMaxAgeReauth]),
  param("req", AuthRequest),
  param("actor", BrowserId),
  param("account", AccountId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, actor, account, ctx, now) =>
    matchResult(acceptOperation.call(req, actor, ctx, now, Operation.of("Login")), {
      Err: arm("refusal", (refusal) => err(Advance, refusal)),
      Ok: arm("pending", (pending) => {
        const reauthenticated = settle.call(
          req,
          ctx.with({ session: ctx.get("session").put(account, now) }),
          account,
          pending.get("done").union(setLit(Operation, Operation.of("Login"))).union(
            matchOption(pending.get("selected"), {
              Some: () => setLit(Operation),
              None: () => setLit(Operation, Operation.of("SelectAccount")),
            }),
          ),
          some(Authentication.make({ account, at: now })),
        );
        return ifElse(
          ctx.get("accounts").contains(account).not(),
          err(Advance, Refusal.of("UnknownAccount")),
          matchOption(pending.get("selected"), {
            Some: arm("chosen", (chosen) =>
              ifElse(chosen.neq(account), err(Advance, Refusal.of("AccountMismatch")), ok(reauthenticated, Refusal))),
            None: () => ok(reauthenticated, Refusal),
          }),
        );
      }),
    }),
);

export const giveConsent = fn4(
  rule("giveConsent", "対象アカウントとクライアントの組の同意を、このリクエスト内で与える", [corePromptDisplay, designConsentRequired]),
  param("req", AuthRequest),
  param("actor", BrowserId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, actor, ctx, now) =>
    matchResult(acceptOperation.call(req, actor, ctx, now, Operation.of("Consent")), {
      Err: arm("refusal", (refusal) => err(Advance, refusal)),
      Ok: arm("pending", (pending) =>
        matchOption(
          soleCandidate.call(candidates.call(req.get("idTokenHint"), pending.get("selected"), ctx.get("session").keys())),
          {
            Some: arm("account", (account) =>
              ok(
                settle.call(
                  req,
                  ctx.with({
                    consents: ctx.get("consents").union(setLit(Consent, Consent.make({ account, client: req.get("client") }))),
                  }),
                  account,
                  pending.get("done").union(setLit(Operation, Operation.of("Consent"))),
                  pending.get("authenticated"),
                ),
                Refusal,
              )),
            None: () => err(Advance, Refusal.of("NotNextOperation")),
          },
        )),
    }),
);

export const registerAccount = fn5(
  rule("registerAccount", "アカウントを新規登録し、そのアカウントでログインした状態にする。登録は認証を兼ね、ログインと同じ認証の記録を残す", [registrationCreate, designCreateAuth, designMaxAgeReauth]),
  param("req", AuthRequest),
  param("actor", BrowserId),
  param("account", AccountId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, actor, account, ctx, now) =>
    matchResult(acceptOperation.call(req, actor, ctx, now, Operation.of("Create")), {
      Err: arm("refusal", (refusal) => err(Advance, refusal)),
      Ok: arm("pending", (pending) =>
        ifElse(
          ctx.get("accounts").contains(account),
          err(Advance, Refusal.of("AlreadyRegistered")),
          ok(
            settle.call(
              req,
              ctx.with({
                accounts: ctx.get("accounts").union(setLit(AccountId, account)),
                session: ctx.get("session").put(account, now),
              }),
              account,
              pending.get("done").union(setLit(Operation, Operation.of("Create"), Operation.of("Login"))),
              some(Authentication.make({ account, at: now })),
            ),
            Refusal,
          ),
        )),
    }),
);

export const cancelRequest = fn2(
  rule("cancelRequest", "利用者が操作を取り消す。access_denied で失敗にする", [rfcErrorCodes, designBrowser]),
  param("req", AuthRequest),
  param("actor", BrowserId),
  resultOf(AuthRequest, Refusal),
  (req, actor) =>
    ifElse(
      originMatches.call(actor, req).not(),
      err(AuthRequest, Refusal.of("WrongBrowser")),
      matchSum(req.get("state"), {
        Pending: () =>
          ok(req.with({ state: RequestState.of("Failed", Failure.of("Redirected", RedirectError.of("AccessDenied"))) }), Refusal),
        Issued: () => err(AuthRequest, Refusal.of("NotPending")),
        Failed: () => err(AuthRequest, Refusal.of("NotPending")),
      }),
    ),
);

export const completeRequest = fn4(
  rule("completeRequest", "必要な操作が済んだリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない", [corePromptNone, coreMaxAge, pkceBinding]),
  param("req", AuthRequest),
  param("ctx", Context),
  param("now", intT),
  param("codeId", CodeId),
  resultOf(Started, Refusal),
  (req, ctx, now, codeId) =>
    matchSum(req.get("state"), {
      Pending: arm("pending", (pending) =>
        matchSum(authorize.call(req, pending, ctx, now), {
          Granted: arm("code", (code) =>
            ok(Started.make({ request: req.with({ state: RequestState.of("Issued", codeId) }), code: some(code) }), Refusal)),
          Waiting: () => err(Started, Refusal.of("NotNextOperation")),
          Rejected: () => err(Started, Refusal.of("NotNextOperation")),
        })),
      Issued: () => err(Started, Refusal.of("NotPending")),
      Failed: () => err(Started, Refusal.of("NotPending")),
    }),
);

export const logoutAccount = fn2(
  rule("logoutAccount", "ブラウザのログインセッションからアカウントを外す", [designOrder]),
  param("session", mapOf(AccountId, intT)),
  param("account", AccountId),
  mapOf(AccountId, intT),
  (session, account) => session.keys().exclude(setLit(AccountId, account)).mapBy("kept", (kept) => session.at(kept)),
);

export const doneOf = fn1(
  helper("doneOf", "リクエストの状態から完了した操作の集合を取り出す"),
  param("state", RequestState),
  setOf(Operation),
  (state) =>
    matchSum(state, {
      Pending: arm("pending", (pending) => pending.get("done")),
      Issued: () => setLit(Operation),
      Failed: () => setLit(Operation),
    }),
);

export const authenticatedOf = fn1(
  helper("authenticatedOf", "リクエストの状態から、リクエスト内の認証の記録を取り出す"),
  param("state", RequestState),
  optionOf(Authentication),
  (state) =>
    matchSum(state, {
      Pending: arm("pending", (pending) => pending.get("authenticated")),
      Issued: () => none(Authentication),
      Failed: () => none(Authentication),
    }),
);

export const eventsOf = fn6(
  helper("eventsOf", "操作の前後の差から、起きた操作の事実を検査用の履歴として作る。ログインの事実には、操作の前に max_age を超えた認証があったかも記録する"),
  param("request", RequestId),
  param("actor", BrowserId),
  param("before", AuthRequest),
  param("after", AuthRequest),
  param("session", mapOf(AccountId, intT)),
  param("now", intT),
  setOf(Event),
  (request, actor, before, after, session, now) =>
    matchSum(after.get("state"), {
      Pending: arm("pending", (pending) =>
        matchOption(pending.get("selected"), {
          Some: arm("account", (account) =>
            pending.get("done").exclude(doneOf.call(before.get("state"))).map("operation", (operation) =>
              Event.make({
                kind: operation,
                request,
                browser: actor,
                account,
                replacedExpired: operation.eq(Operation.of("Login")).and(expiredAuth.call(account, session, before.get("maxAge"), now)),
              }))),
          None: () => setLit(Event),
        })),
      Issued: () => setLit(Event),
      Failed: () => setLit(Event),
    }),
);

export const issuanceOf = fn6(
  helper("issuanceOf", "コードの発行を検査用の履歴として記録する。発行時点でログインしていたかと、リクエスト内の認証の時刻も記録する"),
  param("request", RequestId),
  param("code", Code),
  param("codeId", CodeId),
  param("session", mapOf(AccountId, intT)),
  param("now", intT),
  param("authenticated", optionOf(Authentication)),
  Issuance,
  (request, code, codeId, session, now, authenticated) =>
    Issuance.make({
      request,
      account: code.get("account"),
      code: codeId,
      authTime: code.get("authTime"),
      at: now,
      hadSession: session.has(code.get("account")),
      authenticatedAt: matchOption(authenticationFor.call(authenticated, code.get("account")), {
        Some: arm("record", (record) => some(record.get("at"))),
        None: () => none(intT),
      }),
    }),
);

export const isUsed = fn1(
  helper("isUsed", "コードが使用済みか、状態から読み取る"),
  param("code", Code),
  boolT,
  (code) =>
    matchSum(code.get("state"), {
      Issued: () => bool(false),
      Used: () => bool(true),
    }),
);

export const replayDetected = fn1(
  rule("replayDetected", "使用済みコードの再提示か判定する", [rfcCodeReuse]),
  param("code", Code),
  boolT,
  (code) => isUsed.call(code),
);

export const clientMatches = fn2(
  rule("clientMatches", "交換の client_id がコードに束縛した値と一致するか判定する", [rfcExchange, coreTokenValidation]),
  param("code", Code),
  param("client", ClientId),
  boolT,
  (code, client) => code.get("client").eq(client),
);

export const redirectMatches = fn2(
  rule("redirectMatches", "交換の redirect_uri がコードに束縛した値と完全一致するか判定する", [rfcExchange, coreTokenValidation]),
  param("code", Code),
  param("uri", RedirectUri),
  boolT,
  (code, uri) => uriExactMatch.call(code.get("redirectUri"), uri),
);

export const verifierMatches = fn2(
  rule("verifierMatches", "code_verifier から計算した S256 の code_challenge が、コードに束縛した値と一致するか判定する", [pkceVerify, pkceS256]),
  param("code", Code),
  param("verifier", CodeVerifier),
  boolT,
  (code, verifier) => s256Challenge.call(verifier).eq(code.get("codeChallenge")),
);

export const notExpired = fn2(
  rule("notExpired", "コードが有効期限内か判定する", [rfcCodeReuse, coreTokenValidation]),
  param("code", Code),
  param("now", intT),
  boolT,
  (code, now) => now.lt(code.get("expiresAt")),
);

export const exchangeCode = fn5(
  rule("exchangeCode", "コードを交換する。束縛した値がすべて一致したときだけ成功し、使用済みコードの再提示は拒否する", [rfcCodeReuse, rfcExchange, pkceVerify, coreTokenValidation]),
  param("code", Code),
  param("input", ExchangeInput),
  param("now", intT),
  param("tokenId", TokenId),
  param("codeId", CodeId),
  resultOf(Granted, ExchangeError),
  (code, input, now, tokenId, codeId) =>
    ifElse(
      replayDetected.call(code),
      err(Granted, ExchangeError.of("CodeReplayed")),
      ifElse(
        clientMatches.call(code, input.get("client"))
          .and(redirectMatches.call(code, input.get("redirectUri")))
          .and(verifierMatches.call(code, input.get("verifier")))
          .and(notExpired.call(code, now)),
        ok(
          Granted.make({
            code: code.with({ state: CodeState.of("Used", tokenId) }),
            token: Token.make({
              code: codeId,
              account: code.get("account"),
              client: code.get("client"),
              state: TokenState.of("Active"),
            }),
          }),
          ExchangeError,
        ),
        err(Granted, ExchangeError.of("InvalidGrant")),
      ),
    ),
);

export const revokeTokensOf = fn2(
  rule("revokeTokensOf", "コードから発行したトークンをすべて失効させる", [rfcCodeRevoke]),
  param("tokens", mapOf(TokenId, Token)),
  param("codeId", CodeId),
  mapOf(TokenId, Token),
  (tokens, codeId) =>
    tokens.keys().mapBy("tokenId", (tokenId) =>
      ifElse(
        tokens.at(tokenId).get("code").eq(codeId),
        tokens.at(tokenId).with({ state: TokenState.of("Revoked") }),
        tokens.at(tokenId),
      )),
);

export const grantOf = fn4(
  helper("grantOf", "コードの交換の成功を検査用の履歴として記録する"),
  param("codeId", CodeId),
  param("input", ExchangeInput),
  param("tokenId", TokenId),
  param("now", intT),
  Grant,
  (codeId, input, tokenId, now) =>
    Grant.make({
      code: codeId,
      token: tokenId,
      client: input.get("client"),
      redirectUri: input.get("redirectUri"),
      verifier: input.get("verifier"),
      at: now,
    }),
);

export const ruleFns = [
  s256Challenge, uriExactMatch, checkDestination, promptOfToken, parsePrompt, hasPromptConflict, effectivePrompts,
  hintMismatch, candidates, soleCandidate, needsCreate, needsSelect, promptedLogin, sessionMissing, expiredAuth,
  authenticatedInRequest, authStale, needsLogin, consentPrompted, consentMissing, needsConsent, nextOperation, errorFor, authTimeOf, authorize,
  startRequest, originMatches, acceptOperation, settle, authenticationFor, selectAccount, loginAccount, giveConsent, registerAccount,
  cancelRequest, completeRequest, logoutAccount, doneOf, authenticatedOf, eventsOf, issuanceOf, isUsed, replayDetected, clientMatches,
  redirectMatches, verifierMatches, notExpired, exchangeCode, revokeTokensOf, grantOf,
] as const;

export const externs = [asciiBytes, sha256, base64url] as const;
