import {
  applies,
  arm,
  because,
  bool,
  boolT,
  byDecision,
  constant,
  constraint,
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
  mapOf,
  matchOption,
  matchResult,
  matchSum,
  none,
  ok,
  err,
  optionOf,
  partial,
  resultOf,
  setLit,
  setOf,
  some,
  split,
  stricter,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import {
  AccountId,
  Advance,
  AsciiBytes,
  AuthRequest,
  Authentication,
  Authorization,
  BrowserId,
  ChallengeMethod,
  ChallengeMethodParam,
  CodeChallenge,
  ClientId,
  ClientIdentity,
  ClientType,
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
  Pkce,
  PkceError,
  Presentation,
  Prompt,
  PromptError,
  PromptParam,
  PromptToken,
  RedirectError,
  RedirectUri,
  Refusal,
  RequestId,
  RequestState,
  Rejection,
  StartParams,
  Started,
  Token,
  TokenId,
  TokenState,
} from "./types.ts";
import * as dec from "./decisions.ts";
import { clientAuthFns, externs as clientAuthExterns } from "./client-auth.ts";
import { effectiveApplicationType, interpretUri, redirectUriFns, redirectUriMatches, registeredClients, uriExactMatch } from "./redirect-uri.ts";
import * as rq from "./requirements.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });
const exceptional = (name: string, summary: string, exception: string): FnSpec => ({ name, summary, exception });

export const codeLifetime = constant("codeLifetime", Duration, Duration.seconds(2), {
  id: "session/code/lifetime",
  title: "認可コードの有効期間を、最長10分以下の2秒とする",
  basis: [applies(rq.rfcCodeExpire), applies(rq.rfcCodeLifetime), byDecision(dec.codeLifetimeDecision)],
});
export const initialPending = constant(
  "initialPending",
  PendingState,
  PendingState.make({ selected: none(AccountId), done: setLit(Operation), authenticated: none(Authentication) }),
  {
    id: "session/request/initial-state",
    title: "リクエストの開始時は操作も選択も無い状態とする",
    basis: [byDecision(dec.initialRequestState)],
  },
);

export const asciiBytes = extern1(
  {
    name: "asciiBytes",
    summary: "文字列を ASCII のバイト列に変換する",
    runtime: "std.ascii",
    constraint: { id: "session/s256/ascii", title: "code_verifier を ASCII のバイト列にする", basis: [applies(rq.pkceS256)] },
  },
  param("text", CodeVerifier),
  AsciiBytes,
);
export const sha256 = extern1(
  {
    name: "sha256",
    summary: "SHA-256 のダイジェストを計算する",
    runtime: "std.sha256",
    constraint: { id: "session/s256/sha256", title: "バイト列の SHA-256 を計算する", basis: [applies(rq.pkceS256)] },
  },
  param("input", AsciiBytes),
  Digest,
);
export const base64url = extern1(
  {
    name: "base64url",
    summary: "パディングなしの base64url に符号化する",
    runtime: "std.base64url",
    constraint: { id: "session/s256/base64url", title: "ダイジェストをパディングなしの base64url にする", basis: [applies(rq.pkceS256)] },
  },
  param("digest", Digest),
  CodeChallenge,
);

export const s256Challenge = fn1(
  spec("s256Challenge", "S256 の code_challenge を code_verifier から計算する"),
  param("verifier", CodeVerifier),
  CodeChallenge,
  (verifier) => base64url.call(sha256.call(asciiBytes.call(verifier))),
);

const noRedirectPartial =
  "client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。";

export const checkDestination = fn2(
  spec("checkDestination", "client_id と redirect_uri が登録済みか検証し、不正ならリダイレクトしない失敗の理由を返す"),
  param("client", ClientId),
  param("uri", RedirectUri),
  optionOf(NoRedirectReason),
  (client, uri) =>
    ifElse(
      constraint(
        {
          id: "session/destination/known-client",
          title: "client_id が登録済みでなければ、リダイレクトしない",
          basis: [
            partial(rq.rfcRedirectErrorNoRedirect, noRedirectPartial),
            partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。"),
          ],
        },
        registeredClients.keys().contains(client).not(),
      ),
      some(NoRedirectReason.of("UnknownClient")),
      ifElse(
        constraint(
          {
            id: "session/destination/registered-uri",
            title: "redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない",
            basis: [
              partial(rq.rfcRedirectErrorNoRedirect, noRedirectPartial),
              applies(rq.coreRedirectUriExact),
              partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。"),
            ],
          },
          registeredClients.at(client).get("redirectUris").exists("registered", (registered) =>
            redirectUriMatches.call(effectiveApplicationType.call(registeredClients.at(client).get("applicationType")), registered, uri)),
        ),
        none(NoRedirectReason),
        some(NoRedirectReason.of("MismatchedRedirectUri")),
      ),
    ),
);

export const pkceRequiredFor = fn2(
  spec("pkceRequiredFor", "クライアントの種別と方針から、認可リクエストに PKCE を必須とするか判定する"),
  param("clientType", ClientType),
  param("confidentialRequired", boolT),
  boolT,
  (clientType, confidentialRequired) =>
    ifElse(
      constraint(
        {
          id: "session/pkce/public-required",
          title: "公開クライアントの認可リクエストには PKCE を必須とする",
          basis: [
            partial(rq.rfc9700PkcePublicMust, "公開クライアントが PKCE を使う義務を、認可サーバーが PKCE の無いリクエストを拒否することで強制する。"),
          ],
        },
        clientType.eq(ClientType.of("Public")),
      ),
      bool(true),
      constraint(
        {
          id: "session/pkce/confidential-policy",
          title: "機密クライアントの認可リクエストに PKCE を必須とするかは、方針の定数が決める",
          basis: [
            stricter(rq.rfc9700PkceConfidentialRecommended, "RECOMMENDED を、方針の定数が真のときは必須として適用する。"),
            partial(rq.pkceServerMayAcceptNonPkce, "方針の定数が偽のときに、PKCE を使わないクライアントを受け付けることだけを扱う。"),
            byDecision(dec.confidentialPkceDefault),
          ],
        },
        confidentialRequired,
      ),
    ),
);

export const validatePkce = fn4(
  spec(
    "validatePkce",
    "認可リクエストの code_challenge と code_challenge_method を検証し、保持する PKCE の値を返す。S256 だけを受け付ける",
  ),
  param("clientType", ClientType),
  param("challenge", optionOf(CodeChallenge)),
  param("method", optionOf(ChallengeMethodParam)),
  param("confidentialRequired", boolT),
  resultOf(optionOf(Pkce), PkceError),
  (clientType, challenge, method, confidentialRequired) =>
    matchOption(challenge, {
      Some: arm("given", (given) =>
        matchOption(method, {
          Some: arm("named", (named) =>
            ifElse(
              constraint(
                {
                  id: "session/pkce/method-s256",
                  title: "code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する",
                  basis: [
                    partial(rq.rfc9700PkceServerSupport, "PKCE に対応する範囲のうち、S256 を受け付けることだけを扱う。"),
                    applies(rq.pkceMtiS256),
                    stricter(
                      rq.pkcePlainShouldNot,
                      "SHOULD NOT を、S256 に対応できないクライアントのための例外を設けずに、必ず拒否する。",
                    ),
                    stricter(
                      rq.pkcePlainPermitted,
                      "S256 に対応できないときに plain を許す扱いを設けず、plain を拒否する。",
                    ),
                    partial(rq.pkceUnsupportedTransform, "対応しない変換方法かの判定だけを扱う。invalid_request の応答は session/start/pkce-rejected が扱う。"),
                    byDecision(dec.pkceS256Only),
                  ],
                },
                named.eq(ChallengeMethodParam.lit("S256")),
              ),
              ok(some(Pkce.make({ challenge: given, method: ChallengeMethod.of("S256") })), PkceError),
              err(optionOf(Pkce), PkceError.of("UnsupportedMethod")),
            )),
          None: because(
            {
              id: "session/pkce/method-omitted",
              title: "code_challenge_method が省略されたリクエストは、既定の plain として拒否する",
              basis: [
                partial(rq.pkceMethodDefault, "省略したときの既定が plain であることだけを扱う。"),
                partial(rq.pkceUnsupportedTransform, "対応しない変換方法かの判定だけを扱う。invalid_request の応答は session/start/pkce-rejected が扱う。"),
                byDecision(dec.pkceS256Only),
              ],
            },
            () => err(optionOf(Pkce), PkceError.of("UnsupportedMethod")),
          ),
        })),
      None: () =>
        matchOption(method, {
          Some: because(
            {
              id: "session/pkce/method-without-challenge",
              title: "code_challenge が無いのに code_challenge_method があるリクエストを拒否する",
              basis: [
                partial(rq.pkceChallengeRequired, "PKCE を使うなら code_challenge が必須であることを、code_challenge が無いリクエストの拒否に使う。"),
                byDecision(dec.pkceMethodNeedsChallenge),
              ],
            },
            () => err(optionOf(Pkce), PkceError.of("MethodWithoutChallenge")),
          ),
          None: because(
            {
              id: "session/pkce/challenge-required",
              title: "PKCE を必須とするクライアントのリクエストに code_challenge が無ければ拒否し、必須でなければ PKCE なしで受け付ける",
              basis: [
                partial(rq.pkceMissingChallenge, "PKCE を必須とするクライアントに code_challenge が無いかの判定だけを扱う。invalid_request の応答は session/start/pkce-rejected が扱う。"),
                partial(rq.rfc9700PkcePublicMust, "公開クライアントが PKCE を使う義務を、認可サーバーが PKCE の無いリクエストを拒否することで強制する。"),
                partial(rq.pkceServerMayAcceptNonPkce, "PKCE を必須としない場合に、PKCE を使わないクライアントを受け付けることだけを扱う。"),
              ],
            },
            () =>
              ifElse(
                pkceRequiredFor.call(clientType, confidentialRequired),
                err(optionOf(Pkce), PkceError.of("ChallengeRequired")),
                ok(none(Pkce), PkceError),
              ),
          ),
        }),
    }),
);

const valueOnly = "prompt の値の文字列を列挙値に変換するだけで、その値に対する動作は別の制約が扱う。";

export const promptOfToken = fn1(
  spec("promptOfToken", "prompt の値の文字列を列挙値へ変換する。大文字小文字を区別する"),
  param("token", PromptToken),
  optionOf(Prompt),
  (token) =>
    ifElse(
      constraint(
        {
          id: "session/prompt/value-none",
          title: "none を prompt=none として解釈する",
          basis: [partial(rq.corePromptNone, valueOnly)],
        },
        token.eq(PromptToken.lit("none")),
      ),
      some(Prompt.of("None")),
    ifElse(
      constraint(
        {
          id: "session/prompt/value-login",
          title: "login を prompt=login として解釈する",
          basis: [partial(rq.corePromptDisplayLogin, valueOnly)],
        },
        token.eq(PromptToken.lit("login")),
      ),
      some(Prompt.of("Login")),
    ifElse(
      constraint(
        {
          id: "session/prompt/value-consent",
          title: "consent を prompt=consent として解釈する",
          basis: [partial(rq.corePromptDisplayConsent, valueOnly)],
        },
        token.eq(PromptToken.lit("consent")),
      ),
      some(Prompt.of("Consent")),
    ifElse(
      constraint(
        {
          id: "session/prompt/value-select-account",
          title: "select_account を prompt=select_account として解釈する",
          basis: [partial(rq.corePromptDisplaySelectAccount, valueOnly)],
        },
        token.eq(PromptToken.lit("select_account")),
      ),
      some(Prompt.of("SelectAccount")),
    ifElse(
      constraint(
        {
          id: "session/prompt/value-create",
          title: "create を prompt=create として解釈する",
          basis: [partial(rq.registrationCreate, valueOnly)],
        },
        token.eq(PromptToken.lit("create")),
      ),
      some(Prompt.of("Create")),
      none(Prompt),
    ))))),
);

export const parsePrompt = fn1(
  spec("parsePrompt", "prompt を空白区切りで分解し、未知の値があれば拒否する"),
  param("raw", PromptParam),
  resultOf(setOf(Prompt), PromptError),
  (raw) =>
    split(raw, " ", PromptToken).listFold(ok(setLit(Prompt), PromptError), "acc", "token", (acc, token) =>
      matchResult(acc, {
        Ok: arm("found", (found) =>
          matchOption(
            promptOfToken.call(token),
            {
              Some: arm("value", (value) => ok(found.union(setLit(Prompt, value)), PromptError)),
              None: () => err(setOf(Prompt), PromptError.of("UnknownValue")),
            },
            {
              id: "session/prompt/unknown-value-rejected",
              title: "理解できない prompt の値は、無視せずエラーにする",
              basis: [applies(rq.corePromptUnknownValue), byDecision(dec.rejectUnknownPrompt)],
            },
          )),
        Err: arm("failure", (failure) => err(setOf(Prompt), failure)),
      })),
);

const conflictOnly = "検証で見つけるエラーのうち、prompt の値の併用だけを扱う。";

export const hasPromptConflict = fn1(
  spec("hasPromptConflict", "none または create を他の値と併用していないか判定する"),
  param("prompts", setOf(Prompt)),
  boolT,
  (prompts) =>
    constraint(
      {
        id: "session/prompt/none-alone",
        title: "none を他の値と併用したらエラーにする",
        basis: [applies(rq.coreNoneCombination), partial(rq.coreRequestValidationError, conflictOnly)],
      },
      prompts.contains(Prompt.of("None")).and(prompts.size().gt(int(1))),
    ).or(
      constraint(
        {
          id: "session/prompt/create-alone",
          title: "create を他の値と併用したらエラーにする",
          basis: [
            stricter(
              rq.registrationCreateCombination,
              "併用しないことが推奨されるにとどまる要求を必須として扱い、併用を invalid_request で拒否する。",
            ),
            partial(rq.coreRequestValidationError, conflictOnly),
          ],
        },
        prompts.contains(Prompt.of("Create")).and(prompts.size().gt(int(1))),
      ),
    ),
);

export const effectivePrompts = fn2(
  spec("effectivePrompts", "max_age=0 を prompt=login と同じ扱いにした prompt の集合を返す"),
  param("prompts", setOf(Prompt)),
  param("maxAge", optionOf(Duration)),
  setOf(Prompt),
  (prompts, maxAge) =>
    matchOption(maxAge, {
      Some: arm("limit", (limit) =>
        ifElse(
          constraint(
            {
              id: "session/max-age/zero-is-login",
              title: "max_age=0 を prompt=login と同じ扱いにする",
              basis: [applies(rq.coreMaxAgeZero)],
            },
            durationSeconds(limit).eq(int(0)),
          ),
          prompts.union(setLit(Prompt, Prompt.of("Login"))),
          prompts,
        )),
      None: because(
        { id: "session/max-age/absent-keeps-prompts", title: "max_age が無ければ、prompt を変えない", basis: [byDecision(dec.absentParameter)] },
        () => prompts,
      ),
    }),
);

const hintAsSub = "sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。";

export const hintMismatch = fn2(
  spec("hintMismatch", "id_token_hint のアカウントと異なるか判定する"),
  param("hint", optionOf(AccountId)),
  param("account", AccountId),
  boolT,
  (hint, account) =>
    matchOption(hint, {
      Some: arm("hinted", (hinted) =>
        constraint(
          {
            id: "session/hint/subject-mismatch",
            title: "id_token_hint の利用者と異なるアカウントには肯定応答を返さない",
            basis: [
              applies(rq.coreHint),
              partial(rq.coreSubOtherUser, hintAsSub),
              partial(rq.coreSubPositiveOnly, hintAsSub),
              partial(
                rq.corePromptLoginCannot,
                "id_token_hint の利用者でログインできず、別のアカウントでログインした場合だけを扱う。利用者が操作を取り消した場合は、取り消しの処理が扱う。",
              ),
            ],
          },
          hinted.neq(account),
        )),
      None: because(
        { id: "session/hint/absent-no-mismatch", title: "id_token_hint が無ければ、不一致としない", basis: [byDecision(dec.absentParameter)] },
        () => bool(false),
      ),
    }),
);

export const candidates = fn3(
  spec("candidates", "対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める"),
  param("hint", optionOf(AccountId)),
  param("selected", optionOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  setOf(AccountId),
  (hint, selected, loggedIn) =>
    matchOption(
      selected,
      {
        Some: arm("chosen", (chosen) => setLit(AccountId, chosen)),
        None: () =>
          matchOption(
            hint,
            {
              Some: arm("hinted", (hinted) => setLit(AccountId, hinted)),
              None: () => loggedIn,
            },
            {
              id: "session/target/candidates-hint-before-logged-in",
              title: "選択済みが無ければ、id_token_hint のアカウントをログイン済みのアカウントより先に候補にする",
              basis: [byDecision(dec.candidatePriority)],
            },
          ),
      },
      {
        id: "session/target/candidates-selected-first",
        title: "選択済みのアカウントがあれば、それだけを候補にする",
        basis: [byDecision(dec.candidatePriority)],
      },
    ),
);

export const soleCandidate = fn1(
  spec("soleCandidate", "候補がちょうど1つのときだけ、そのアカウントを返す"),
  param("pool", setOf(AccountId)),
  optionOf(AccountId),
  (pool) =>
    ifElse(
      constraint(
        {
          id: "session/target/sole-candidate",
          title: "対象アカウントは、候補がちょうど1つのときだけ決まる",
          basis: [byDecision(dec.selectRequired)],
        },
        pool.size().eq(int(1)),
      ),
      pool.fold(none(AccountId), "found", "account", (_found, account) => some(account)),
      none(AccountId),
    ),
);

export const needsCreate = fn2(
  spec("needsCreate", "prompt=create が未実施か判定する"),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  boolT,
  (prompts, done) =>
    constraint(
      {
        id: "session/prompt-create/pending",
        title: "prompt=create のリクエスト内の登録が未実施なら、登録を求める",
        basis: [
          stricter(
            rq.registrationCreate,
            "クライアントが要求してよいというだけの記述に対して、prompt=create を受けたら登録の操作を必ず求める。",
          ),
        ],
      },
      prompts.contains(Prompt.of("Create")).and(done.contains(Operation.of("Create")).not()),
    ),
);

export const needsSelect = fn4(
  spec("needsSelect", "アカウントの選択が必要か判定する"),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  param("pool", setOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  boolT,
  (prompts, done, pool, loggedIn) =>
    constraint(
      {
        id: "session/prompt-select-account/pending",
        title: "prompt=select_account のリクエスト内の選択が未実施で、ログイン済みのアカウントがあるなら、選択を求める",
        basis: [stricter(rq.corePromptDisplaySelectAccount, "SHOULD を必ず適用する。")],
      },
      prompts.contains(Prompt.of("SelectAccount"))
        .and(done.contains(Operation.of("SelectAccount")).not())
        .and(loggedIn.size().gt(int(0))),
    ).or(
      constraint(
        {
          id: "session/prompt-select-account/ambiguous-target",
          title: "候補が複数で対象が決まらないなら、prompt が無くても選択を求める",
          basis: [
            byDecision(dec.selectRequired),
            applies(rq.coreErrorsAccountSelectionRequired),
            applies(rq.coreErrorsAccountSelectionMay),
          ],
        },
        pool.size().gt(int(1)),
      ),
    ),
);

export const promptedLogin = fn2(
  spec("promptedLogin", "prompt=login のリクエスト内の認証が未実施か判定する"),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  boolT,
  (prompts, done) =>
    constraint(
      {
        id: "session/prompt-login/pending",
        title: "prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める",
        basis: [applies(rq.corePromptLogin), stricter(rq.corePromptDisplayLogin, "SHOULD を必ず適用する。")],
      },
      prompts.contains(Prompt.of("Login")).and(done.contains(Operation.of("Login")).not()),
    ),
);

export const sessionMissing = fn2(
  spec("sessionMissing", "対象アカウントが開始元のブラウザにログインしていないか判定する"),
  param("target", optionOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  boolT,
  (target, loggedIn) =>
    matchOption(target, {
      Some: arm("account", (account) =>
        constraint(
          {
            id: "session/authentication/target-not-logged-in",
            title: "対象アカウントがログインしていなければ、認証を試みる",
            basis: [partial(rq.coreAuthenticateCases, "利用者が未認証の場合だけを扱う。prompt=login の場合は別の制約が扱う。")],
          },
          loggedIn.contains(account).not(),
        )),
      None: because(
        { id: "session/authentication/undetermined-needs-login", title: "対象アカウントが決まらなければ、認証が必要とする", basis: [byDecision(dec.undeterminedTarget)] },
        () => bool(true),
      ),
    }),
);

export const expiredAuth = fn4(
  spec("expiredAuth", "アカウントの最後の認証からの経過時間が max_age を超えているか判定する"),
  param("account", AccountId),
  param("session", mapOf(AccountId, intT)),
  param("maxAge", optionOf(Duration)),
  param("now", intT),
  boolT,
  (account, session, maxAge, now) =>
    matchOption(maxAge, {
      Some: arm("limit", (limit) =>
        ifElse(
          constraint(
            {
              id: "session/max-age/has-authentication",
              title: "アカウントの最後の認証の記録がある",
              basis: [partial(rq.coreMaxAge, "経過時間を測れる認証の記録があるときだけを扱う。")],
            },
            session.has(account),
          ),
          constraint(
            {
              id: "session/max-age/expired",
              title: "最後の認証からの経過時間が max_age を超えたら、再認証を試みる",
              basis: [applies(rq.coreMaxAge)],
            },
            now.sub(session.at(account)).gt(durationSeconds(limit)),
          ),
          bool(false),
        )),
      None: because(
        { id: "session/max-age/absent-not-expired", title: "max_age が無ければ、期限切れとしない", basis: [byDecision(dec.absentParameter)] },
        () => bool(false),
      ),
    }),
);

export const authenticatedInRequest = fn3(
  spec("authenticatedInRequest", "アカウントがこのリクエスト内で認証し、ブラウザのログインの認証時刻がその記録の時刻以上か判定する"),
  param("authenticated", optionOf(Authentication)),
  param("account", AccountId),
  param("session", mapOf(AccountId, intT)),
  boolT,
  (authenticated, account, session) =>
    matchOption(authenticated, {
      Some: arm("record", (record) =>
        ifElse(
          constraint(
            {
              id: "session/max-age/request-login-recorded",
              title: "このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている",
              basis: [byDecision(dec.maxAgeReauth)],
            },
            record.get("account").eq(account).and(session.has(account)),
          ),
          constraint(
            {
              id: "session/max-age/login-not-older",
              title: "ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である",
              basis: [byDecision(dec.maxAgeReauth)],
            },
            session.at(account).ge(record.get("at")),
          ),
          bool(false),
        )),
      None: because(
        { id: "session/max-age/no-request-authentication", title: "リクエスト内の認証の記録が無ければ、認証していないとする", basis: [byDecision(dec.maxAgeReauth)] },
        () => bool(false),
      ),
    }),
);

export const authStale = fn5(
  spec("authStale", "最後の認証からの経過時間が max_age を超え、かつこのリクエスト内で認証していないか判定する"),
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
      None: because(
        { id: "session/max-age/no-target-not-stale", title: "対象アカウントが決まらなければ、期限切れの判定をしない", basis: [byDecision(dec.undeterminedTarget)] },
        () => bool(false),
      ),
    }),
);

export const needsLogin = fn6(
  spec("needsLogin", "認証が必要か判定する"),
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
  spec("consentPrompted", "prompt=consent のリクエスト内の同意が未実施か判定する"),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  boolT,
  (prompts, done) =>
    constraint(
      {
        id: "session/prompt-consent/pending",
        title: "prompt=consent のリクエスト内の同意が未実施なら、同意を求める",
        basis: [stricter(rq.corePromptDisplayConsent, "SHOULD を必ず適用する。")],
      },
      prompts.contains(Prompt.of("Consent")).and(done.contains(Operation.of("Consent")).not()),
    ),
);

export const consentMissing = fn3(
  spec("consentMissing", "対象アカウントとクライアントの組に既存の同意が無いか判定する"),
  param("consents", setOf(Consent)),
  param("target", optionOf(AccountId)),
  param("client", ClientId),
  boolT,
  (consents, target, client) =>
    matchOption(target, {
      Some: arm("account", (account) =>
        constraint(
          {
            id: "session/consent/missing",
            title: "対象アカウントとクライアントの組の同意が無ければ、prompt が無くても同意を求める",
            basis: [byDecision(dec.consentRequiredDecision)],
          },
          consents.contains(Consent.make({ account, client })).not(),
        )),
      None: because(
        { id: "session/consent/undetermined-needs-consent", title: "対象アカウントが決まらなければ、同意が必要とする", basis: [byDecision(dec.undeterminedTarget)] },
        () => bool(true),
      ),
    }),
);

export const needsConsent = fn5(
  spec("needsConsent", "同意が必要か判定する"),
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
  spec("nextOperation", "次に必要な操作を、状態から導出する。順序は create、select_account、login、consent"),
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
      ifElse(
        constraint(
          { id: "session/operation-order/create", title: "create を最初に判定する", basis: [byDecision(dec.operationOrder)] },
          needsCreate.call(prompts, done),
        ),
        Decision.of("NeedsOperation", Operation.of("Create")),
      ifElse(
        constraint(
          { id: "session/operation-order/select-account", title: "create の次に select_account を判定する", basis: [byDecision(dec.operationOrder)] },
          needsSelect.call(prompts, done, pool, loggedIn),
        ),
        Decision.of("NeedsOperation", Operation.of("SelectAccount")),
      ifElse(
        constraint(
          { id: "session/operation-order/login", title: "select_account の次に login を判定する", basis: [byDecision(dec.operationOrder)] },
          needsLogin.call(prompts, pending, target, ctx.get("session"), req.get("maxAge"), now),
        ),
        Decision.of("NeedsOperation", Operation.of("Login")),
      ifElse(
        constraint(
          { id: "session/operation-order/consent", title: "login の次に consent を判定する", basis: [byDecision(dec.operationOrder)] },
          needsConsent.call(prompts, done, ctx.get("consents"), target, req.get("client")),
        ),
        Decision.of("NeedsOperation", Operation.of("Consent")),
        matchOption(
          target,
          {
            Some: arm("account", (account) => Decision.of("Ready", account)),
            None: () => Decision.of("NeedsOperation", Operation.of("Login")),
          },
          {
            id: "session/target/ready-or-login",
            title: "必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める",
            basis: [byDecision(dec.operationOrder), byDecision(dec.undeterminedTarget)],
          },
        ),
      ))))))))),
);

export const errorFor = fn1(
  spec("errorFor", "prompt=none のときに、画面なしでは実行できない操作に対応するエラーコードを返す"),
  param("operation", Operation),
  RedirectError,
  (operation) =>
    ifElse(
      constraint(
        {
          id: "session/error-code/account-selection-required",
          title: "prompt=none で選択が必要なときは account_selection_required を返す",
          basis: [applies(rq.coreErrorsMay), applies(rq.coreErrorsAccountSelectionRequired)],
        },
        operation.eq(Operation.of("SelectAccount")),
      ),
      RedirectError.of("AccountSelectionRequired"),
    ifElse(
      constraint(
        {
          id: "session/error-code/login-required",
          title: "prompt=none で認証が必要なときは login_required を返す",
          basis: [applies(rq.corePromptNoneError), applies(rq.coreErrorsMay)],
        },
        operation.eq(Operation.of("Login")),
      ),
      RedirectError.of("LoginRequired"),
    ifElse(
      constraint(
        {
          id: "session/error-code/consent-required",
          title: "prompt=none で同意が必要なときは consent_required を返す",
          basis: [applies(rq.coreErrorsMay)],
        },
        operation.eq(Operation.of("Consent")),
      ),
      RedirectError.of("ConsentRequired"),
    RedirectError.of("InvalidRequest")))),
);

export const authTimeOf = fn3(
  spec("authTimeOf", "アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す"),
  param("session", mapOf(AccountId, intT)),
  param("account", AccountId),
  param("now", intT),
  intT,
  (session, account, now) =>
    ifElse(
      constraint(
        {
          id: "session/auth-time/recorded",
          title: "最後の認証の時刻を認可コードに記録する",
          basis: [
            partial(rq.coreMaxAgeAuthTime, "認可コードに認証時刻を記録するだけで、ID Token の auth_time は生成しない。"),
          ],
        },
        session.has(account),
      ),
      session.at(account),
      now,
    ),
);

export const authorize = fn4(
  spec("authorize", "必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする"),
  param("req", AuthRequest),
  param("pending", PendingState),
  param("ctx", Context),
  param("now", intT),
  Authorization,
  (req, pending, ctx, now) =>
    matchSum(nextOperation.call(req, pending, ctx, now), {
      Ready: because(
        { id: "session/authorize/grant-when-ready", title: "必要な操作が残っていなければ、コードを発行する", basis: [byDecision(dec.grantWhenReady)] },
        arm("account", (account) =>
          Authorization.of(
            "Granted",
            Code.make({
              account,
              client: req.get("client"),
              redirectUri: req.get("redirectUri"),
              pkce: req.get("pkce"),
              authTime: authTimeOf.call(ctx.get("session"), account, now),
              expiresAt: now.add(durationSeconds(codeLifetime)),
              state: CodeState.of("Issued"),
            }),
          )),
      ),
      NeedsOperation: arm("operation", (operation) =>
        ifElse(
          constraint(
            {
              id: "session/prompt-none/no-waiting",
              title: "prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する",
              basis: [
                applies(rq.corePromptNone),
                applies(rq.corePromptNoneError),
                applies(rq.corePromptNoneNoInteraction),
                partial(
                  rq.corePromptNoneErrorSentence,
                  "利用者が未認証の場合と、同意が無い場合にエラーを返す。クライアントに事前設定された同意が無い場合と、その他の処理の条件は扱わない。",
                ),
              ],
            },
            req.get("prompts").contains(Prompt.of("None")),
          ),
          Authorization.of("Rejected", Failure.of("Redirected", errorFor.call(operation))),
          Authorization.of("Waiting", pending),
        )),
    }),
);

const examplePrompts = setLit(Prompt);
type PromptsX = typeof examplePrompts;
const examplePkce = none(Pkce);
type PkceX = typeof examplePkce;
const exampleFailure = Failure.of("Redirected", RedirectError.of("InvalidRequest"));
type FailureX = typeof exampleFailure;
const exampleState = RequestState.of("Failed", exampleFailure);
type RequestStateX = typeof exampleState;

export const startRequest = fn5(
  spec("startRequest", "認可リクエストを検証して開始する。宛先の誤りはリダイレクトを伴わない失敗にする"),
  param("params", StartParams),
  param("ctx", Context),
  param("now", intT),
  param("codeId", CodeId),
  param("confidentialPkceRequired", boolT),
  Started,
  (params, ctx, now, codeId, confidentialPkceRequired) => {
    const requestOf = (prompts: PromptsX, pkce: PkceX, state: RequestStateX) =>
      AuthRequest.make({
        browser: params.get("browser"),
        client: params.get("client"),
        redirectUri: params.get("redirectUri"),
        prompts,
        maxAge: params.get("maxAge"),
        idTokenHint: params.get("idTokenHint"),
        codeChallenge: params.get("codeChallenge"),
        codeChallengeMethod: params.get("codeChallengeMethod"),
        pkce,
        state,
      });
    const failed = (prompts: PromptsX, failure: FailureX) =>
      Started.make({ request: requestOf(prompts, none(Pkce), RequestState.of("Failed", failure)), code: none(Code) });
    return matchOption(checkDestination.call(params.get("client"), params.get("redirectUri")), {
      Some: because(
        {
          id: "session/start/destination-rejected",
          title: "宛先が不正なリクエストは、リダイレクトを伴わない失敗にする",
          basis: [
            partial(rq.rfcRedirectErrorNoRedirect, noRedirectPartial),
            partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。"),
          ],
        },
        arm("reason", (reason) => failed(setLit(Prompt), Failure.of("NotRedirected", reason))),
      ),
      None: () =>
        matchResult(parsePrompt.call(params.get("prompt")), {
          Err: because(
            {
              id: "session/start/prompt-rejected",
              title: "prompt を分解できなければ、invalid_request の失敗にする",
              basis: [
                applies(rq.corePromptUnknownValue),
                partial(rq.rfcInvalidRequest, "invalid_request の定義のうち、不正なパラメーターの値だけを扱う。"),
                partial(rq.coreRequestValidationError, "検証で見つけるエラーのうち、理解できない prompt の値だけを扱う。"),
                byDecision(dec.rejectUnknownPrompt),
              ],
            },
            () => failed(setLit(Prompt), Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
          ),
          Ok: arm("prompts", (prompts) =>
            ifElse(
              hasPromptConflict.call(prompts),
              failed(prompts, Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
              matchResult(
                validatePkce.call(
                  registeredClients.at(params.get("client")).get("clientType"),
                  params.get("codeChallenge"),
                  params.get("codeChallengeMethod"),
                  confidentialPkceRequired,
                ),
                {
                  Err: because(
                    {
                      id: "session/start/pkce-rejected",
                      title: "PKCE のパラメーターが不正なら、invalid_request の失敗にする",
                      basis: [
                        applies(rq.pkceMissingChallenge),
                        applies(rq.pkceUnsupportedTransform),
                        partial(rq.rfcInvalidRequest, "invalid_request の定義のうち、必須のパラメーターの欠落と、不正なパラメーターの値だけを扱う。"),
                      ],
                    },
                    () => failed(prompts, Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
                  ),
                  Ok: arm("pkce", (pkce) =>
                    letIn("base", requestOf(prompts, pkce, RequestState.of("Pending", initialPending)), (base) =>
                      matchSum(
                        authorize.call(base, initialPending, ctx, now),
                        {
                          Waiting: arm("pending", (pending) =>
                            Started.make({ request: base.with({ state: RequestState.of("Pending", pending) }), code: none(Code) })),
                          Granted: arm("code", (code) =>
                            Started.make({ request: base.with({ state: RequestState.of("Issued", codeId) }), code: some(code) })),
                          Rejected: arm("failure", (failure) =>
                            Started.make({ request: base.with({ state: RequestState.of("Failed", failure) }), code: none(Code) })),
                        },
                        {
                          id: "session/start/authorization-outcome",
                          title: "認可の結果を、リクエストの状態に対応づける",
                          basis: [byDecision(dec.authorizationOutcome)],
                        },
                      ))),
                },
              ),
            )),
        }),
    });
  },
);

export const originMatches = fn2(
  spec("originMatches", "操作したブラウザがリクエストを開始したブラウザか判定する"),
  param("actor", BrowserId),
  param("req", AuthRequest),
  boolT,
  (actor, req) =>
    constraint(
      {
        id: "session/request/same-browser",
        title: "操作は、リクエストを開始したブラウザからだけ受け付ける",
        basis: [byDecision(dec.sameBrowser)],
      },
      actor.eq(req.get("browser")),
    ),
);

export const acceptOperation = fn5(
  spec("acceptOperation", "操作を受け付けられるか判定する。開始元のブラウザで、操作待ちで、次に必要な操作と一致するときだけ受け付ける"),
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
      matchSum(
        req.get("state"),
        {
          Pending: arm("pending", (pending) =>
            matchSum(nextOperation.call(req, pending, ctx, now), {
              NeedsOperation: arm("following", (following) =>
                ifElse(
                  constraint(
                    {
                      id: "session/operation/next-only",
                      title: "次に必要な操作と一致する操作だけを受け付ける",
                      basis: [byDecision(dec.operationOrder)],
                    },
                    following.eq(operation),
                  ),
                  ok(pending, Refusal),
                  err(PendingState, Refusal.of("NotNextOperation")),
                )),
              Ready: because(
                { id: "session/operation/none-when-ready", title: "必要な操作が残っていなければ、操作を受け付けない", basis: [byDecision(dec.operationOrder)] },
                () => err(PendingState, Refusal.of("NotNextOperation")),
              ),
            })),
          Issued: () => err(PendingState, Refusal.of("NotPending")),
          Failed: () => err(PendingState, Refusal.of("NotPending")),
        },
        {
          id: "session/operation/pending-only",
          title: "操作は、操作待ちのリクエストだけが受け付ける",
          basis: [byDecision(dec.pendingOnly)],
        },
      ),
    ),
);

export const settle = fn5(
  spec("settle", "操作の結果を反映する。id_token_hint と異なるアカウントなら login_required で失敗にする"),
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
  spec("authenticationFor", "認証の記録のうち、指定したアカウントのものだけを残す"),
  param("authenticated", optionOf(Authentication)),
  param("account", AccountId),
  optionOf(Authentication),
  (authenticated, account) =>
    matchOption(authenticated, {
      Some: arm("record", (record) =>
        ifElse(
          constraint(
            {
              id: "session/max-age/record-of-account",
              title: "リクエスト内の認証の記録は、対象アカウントのものだけを残す",
              basis: [byDecision(dec.maxAgeReauth)],
            },
            record.get("account").eq(account),
          ),
          some(record),
          none(Authentication),
        )),
      None: () => none(Authentication),
    }),
);

export const selectAccount = fn5(
  spec("selectAccount", "ログイン済みのアカウントを選択する。別のアカウントを選び直したら、以前の認証の記録を残さない"),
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
          constraint(
            {
              id: "session/select-account/logged-in",
              title: "選択できるのは、開始元のブラウザにログイン済みのアカウントだけである",
              basis: [
                stricter(
                  rq.corePromptDisplaySelectAccount,
                  "SHOULD を必ず適用し、選択できるアカウントを開始元のブラウザにログイン済みのものに限る。",
                ),
              ],
            },
            ctx.get("session").has(account),
          ),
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
  spec("loginAccount", "リクエスト内で再認証する。選択済みのアカウントがあればそのアカウントだけが認証できる。認証したアカウントと時刻を記録する"),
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
              None: because(
                {
                  id: "session/login/selects-account",
                  title: "選択済みのアカウントが無いままログインしたら、選択も済んだものとする",
                  basis: [byDecision(dec.loginSelectsAccount)],
                },
                () => setLit(Operation, Operation.of("SelectAccount")),
              ),
            }),
          ),
          some(Authentication.make({ account, at: now })),
        );
        return ifElse(
          constraint(
            {
              id: "session/login/known-account",
              title: "登録済みのアカウントだけが認証できる",
              basis: [byDecision(dec.knownAccountOnly)],
            },
            ctx.get("accounts").contains(account).not(),
          ),
          err(Advance, Refusal.of("UnknownAccount")),
          matchOption(pending.get("selected"), {
            Some: arm("chosen", (chosen) =>
              ifElse(
                constraint(
                  {
                    id: "session/login/selected-account",
                    title: "選択済みのアカウントがあれば、そのアカウントだけが認証できる",
                    basis: [byDecision(dec.selectedAccountOnly)],
                  },
                  chosen.neq(account),
                ),
                err(Advance, Refusal.of("AccountMismatch")),
                ok(reauthenticated, Refusal),
              )),
            None: because(
              {
                id: "session/login/no-selection-any-account",
                title: "選択済みのアカウントが無ければ、登録済みのどのアカウントも認証できる",
                basis: [byDecision(dec.selectedAccountOnly)],
              },
              () => ok(reauthenticated, Refusal),
            ),
          }),
        );
      }),
    }),
);

export const giveConsent = fn4(
  spec("giveConsent", "対象アカウントとクライアントの組の同意を、このリクエスト内で与える"),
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
          {
            id: "session/consent/target-required",
            title: "対象アカウントが決まらないうちは、同意を受け付けない",
            basis: [byDecision(dec.operationOrder)],
          },
        )),
    }),
);

export const registerAccount = fn5(
  spec("registerAccount", "アカウントを新規登録し、そのアカウントでログインした状態にする。登録は認証を兼ね、ログインと同じ認証の記録を残す"),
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
          constraint(
            {
              id: "session/registration/new-account",
              title: "登録済みのアカウントは再登録しない",
              basis: [byDecision(dec.noDuplicateAccount)],
            },
            ctx.get("accounts").contains(account),
          ),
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

const cancelOnly =
  "利用者が操作を取り消した場合だけを扱う。規格は login_required などを typically と例示するだけで特定のコードを義務づけないため、取り消しには access_denied を返す。";

export const cancelRequest = fn2(
  spec("cancelRequest", "利用者が操作を取り消す。access_denied で失敗にする"),
  param("req", AuthRequest),
  param("actor", BrowserId),
  resultOf(AuthRequest, Refusal),
  (req, actor) =>
    ifElse(
      originMatches.call(actor, req).not(),
      err(AuthRequest, Refusal.of("WrongBrowser")),
      matchSum(
        req.get("state"),
        {
          Pending: because(
            {
              id: "session/cancel/access-denied",
              title: "利用者が取り消したら、access_denied で失敗にする",
              basis: [
                partial(rq.corePromptLoginCannot, cancelOnly),
                partial(rq.corePromptConsentCannot, cancelOnly),
                partial(rq.corePromptSelectAccountCannot, cancelOnly),
                applies(rq.rfcAccessDenied),
                byDecision(dec.cancelAccessDenied),
              ],
            },
            () =>
              ok(req.with({ state: RequestState.of("Failed", Failure.of("Redirected", RedirectError.of("AccessDenied"))) }), Refusal),
          ),
          Issued: () => err(AuthRequest, Refusal.of("NotPending")),
          Failed: () => err(AuthRequest, Refusal.of("NotPending")),
        },
        {
          id: "session/cancel/pending-only",
          title: "取り消せるのは、操作待ちのリクエストだけである",
          basis: [byDecision(dec.pendingOnly)],
        },
      ),
    ),
);

export const completeRequest = fn4(
  spec("completeRequest", "必要な操作が済んだリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない"),
  param("req", AuthRequest),
  param("ctx", Context),
  param("now", intT),
  param("codeId", CodeId),
  resultOf(Started, Refusal),
  (req, ctx, now, codeId) =>
    matchSum(
      req.get("state"),
      {
        Pending: arm("pending", (pending) =>
          matchSum(
            authorize.call(req, pending, ctx, now),
            {
              Granted: arm("code", (code) =>
                ok(Started.make({ request: req.with({ state: RequestState.of("Issued", codeId) }), code: some(code) }), Refusal)),
              Waiting: () => err(Started, Refusal.of("NotNextOperation")),
              Rejected: () => err(Started, Refusal.of("NotNextOperation")),
            },
            {
              id: "session/complete/grant-only-when-ready",
              title: "必要な操作が残っていなければコードを発行し、残っていれば発行しない",
              basis: [byDecision(dec.grantWhenReady)],
            },
          )),
        Issued: () => err(Started, Refusal.of("NotPending")),
        Failed: () => err(Started, Refusal.of("NotPending")),
      },
      {
        id: "session/complete/pending-only",
        title: "発行を完了できるのは、操作待ちのリクエストだけである",
        basis: [byDecision(dec.pendingOnly)],
      },
    ),
);

export const logoutAccount = fn2(
  spec("logoutAccount", "ブラウザのログインセッションからアカウントを外す"),
  param("session", mapOf(AccountId, intT)),
  param("account", AccountId),
  mapOf(AccountId, intT),
  (session, account) => session.keys().exclude(setLit(AccountId, account)).mapBy("kept", (kept) => session.at(kept)),
);

export const doneOf = fn1(
  spec("doneOf", "リクエストの状態から完了した操作の集合を取り出す"),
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
  spec("authenticatedOf", "リクエストの状態から、リクエスト内の認証の記録を取り出す"),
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
  exceptional(
    "eventsOf",
    "操作の前後の差から、起きた操作の事実を検査用の履歴として作る。ログインの事実には、操作の前に max_age を超えた認証があったかも記録する",
    "検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、操作の可否は決めない。",
  ),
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
  exceptional(
    "issuanceOf",
    "コードの発行を検査用の履歴として記録する。発行時点でログインしていたかと、リクエスト内の認証の時刻も記録する",
    "検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、発行の可否は決めない。",
  ),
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
  spec("isUsed", "コードが使用済みか、状態から読み取る"),
  param("code", Code),
  boolT,
  (code) =>
    constraint(
      {
        id: "session/code/used-state",
        title: "認可コードの使用済みは、コードの状態から読み取る",
        basis: [partial(rq.rfcCodeReuse, "使用済みかの判定だけを扱う。再提示の拒否は replayDetected と exchangeCode が扱う。")],
      },
      matchSum(code.get("state"), {
        Issued: () => bool(false),
        Used: () => bool(true),
      }),
    ),
);

export const replayDetected = fn1(
  spec("replayDetected", "使用済みコードの再提示か判定する"),
  param("code", Code),
  boolT,
  (code) =>
    constraint(
      {
        id: "session/code/replay-denied",
        title: "使用済みの認可コードの再提示を拒否する",
        basis: [
          applies(rq.rfcCodeReuse),
          applies(rq.coreTokenValidationCodeUnused),
          partial(rq.rfcExchangeCodeValid, "有効性のうち、使用済みでないことだけを扱う。"),
          partial(rq.coreTokenValidationCodeValid, "有効性のうち、使用済みでないことだけを扱う。"),
        ],
      },
      isUsed.call(code),
    ),
);

const invalidGrantPartial =
  "invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。";

export const clientMatches = fn2(
  spec("clientMatches", "交換したクライアントが、コードの発行先のクライアントと一致するか判定する"),
  param("code", Code),
  param("identity", ClientIdentity),
  boolT,
  (code, identity) =>
    matchSum(identity, {
      Authenticated: arm("authenticated", (authenticated) =>
        constraint(
          {
            id: "session/exchange/client-id-match",
            title: "コードは、認証済みのクライアントに発行されたものである",
            basis: [
              partial(rq.rfcExchangeClientId, "認証済みの機密クライアントへの発行だけを扱う。公開クライアントは public-client-id-match が扱う。"),
              applies(rq.coreTokenValidationCodeIssuedToClient),
              partial(rq.rfcCodeBound, "クライアント識別子への束縛だけを扱う。リダイレクト URI への束縛は redirectMatches が扱う。"),
              partial(rq.rfcInvalidGrant, invalidGrantPartial),
            ],
          },
          code.get("client").eq(authenticated.get("client")),
        )),
      Identified: arm("claimed", (claimed) =>
        constraint(
          {
            id: "session/exchange/public-client-id-match",
            title: "コードは、公開クライアントが提示した client_id に発行されたものである",
            basis: [
              partial(rq.rfcExchangeClientId, "公開クライアントの client_id への発行だけを扱う。認証済みのクライアントは client-id-match が扱う。"),
              partial(rq.rfcCodeBound, "クライアント識別子への束縛だけを扱う。リダイレクト URI への束縛は redirectMatches が扱う。"),
              partial(rq.rfcInvalidGrant, invalidGrantPartial),
            ],
          },
          code.get("client").eq(claimed),
        )),
    }),
);

export const redirectMatches = fn2(
  spec("redirectMatches", "交換の redirect_uri がコードに束縛した値と完全一致するか判定する"),
  param("code", Code),
  param("uri", RedirectUri),
  boolT,
  (code, uri) =>
    constraint(
      {
        id: "session/exchange/redirect-uri-match",
        title: "交換の redirect_uri は、認可リクエストの値と一致する",
        basis: [
          partial(rq.rfcExchangeRedirectUri, "値の一致だけを扱う。モデルの交換は redirect_uri を必ず持つため、欠落の検査は無い。"),
          applies(rq.coreTokenValidationRedirectUri),
          partial(rq.rfcCodeBound, "リダイレクト URI への束縛だけを扱う。クライアント識別子への束縛は clientMatches が扱う。"),
          partial(rq.rfcInvalidGrant, invalidGrantPartial),
        ],
      },
      uriExactMatch.call(code.get("redirectUri"), uri),
    ),
);

export const verifierMatches = fn2(
  spec(
    "verifierMatches",
    "コードが code_challenge を持つとき、code_verifier から計算した S256 の code_challenge が、保持した値と一致するか判定する。code_challenge を持たないコードは照合する値が無く、真を返す",
  ),
  param("code", Code),
  param("verifier", optionOf(CodeVerifier)),
  boolT,
  (code, verifier) =>
    matchOption(code.get("pkce"), {
      Some: arm("pkce", (pkce) =>
        matchOption(verifier, {
          Some: arm("presented", (presented) =>
            constraint(
              {
                id: "session/exchange/verifier-match",
                title: "code_verifier から計算した code_challenge が、保持した値と一致しなければ invalid_grant を返す",
                basis: [applies(rq.pkceVerify), applies(rq.pkceVerifyContinue), applies(rq.pkceS256)],
              },
              s256Challenge.call(presented).eq(pkce.get("challenge")),
            )),
          None: because(
            {
              id: "session/exchange/verifier-required",
              title: "code_challenge を持つコードの交換で code_verifier が無ければ、invalid_grant を返す",
              basis: [partial(rq.pkceVerify, "code_verifier を提示しない交換を、保持した値と一致しない場合として扱う。"), byDecision(dec.missingVerifierRejected)],
            },
            () => bool(false),
          ),
        })),
      None: because(
        {
          id: "session/exchange/no-challenge-nothing-to-verify",
          title: "code_challenge を持たないコードは、照合する値が無い。code_verifier の扱いは noDowngrade が決める",
          basis: [byDecision(dec.authorizationOutcome)],
        },
        () => bool(true),
      ),
    }),
);

export const noDowngrade = fn2(
  spec("noDowngrade", "code_challenge を持たないコードの交換に code_verifier が含まれていないか判定する。含まれていれば PKCE のダウングレード攻撃の疑いとして拒否する"),
  param("code", Code),
  param("verifier", optionOf(CodeVerifier)),
  boolT,
  (code, verifier) =>
    matchOption(code.get("pkce"), {
      Some: because(
        {
          id: "session/exchange/downgrade-challenge-present",
          title: "code_challenge を持つコードは、ダウングレードの検査の対象にならない。code_verifier の照合は verifierMatches が扱う",
          basis: [byDecision(dec.authorizationOutcome)],
        },
        () => bool(true),
      ),
      None: () =>
        constraint(
          {
            id: "session/exchange/no-verifier-without-challenge",
            title: "code_challenge を持たないコードの交換に code_verifier が含まれていれば、拒否する",
            basis: [applies(rq.rfc9700PkceDowngrade), applies(rq.rfc9700PkceDowngradeReject)],
          },
          verifier.eq(none(CodeVerifier)),
        ),
    }),
);

export const notExpired = fn2(
  spec("notExpired", "コードが有効期限内か判定する"),
  param("code", Code),
  param("now", intT),
  boolT,
  (code, now) =>
    constraint(
      {
        id: "session/exchange/not-expired",
        title: "有効期限を過ぎた認可コードは交換できない",
        basis: [
          applies(rq.rfcCodeExpire),
          partial(rq.rfcExchangeCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
          partial(rq.coreTokenValidationCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
          partial(rq.rfcInvalidGrant, invalidGrantPartial),
        ],
      },
      now.lt(code.get("expiresAt")),
    ),
);

export const exchangeCode = fn6(
  spec(
    "exchangeCode",
    "クライアント認証を済ませたクライアントのコードの交換を判定する。束縛した値がすべて一致したときだけ成功し、使用済みコードの再提示は拒否する",
  ),
  param("code", Code),
  param("input", ExchangeInput),
  param("identity", ClientIdentity),
  param("now", intT),
  param("tokenId", TokenId),
  param("codeId", CodeId),
  resultOf(Granted, ExchangeError),
  (code, input, identity, now, tokenId, codeId) =>
    ifElse(
      replayDetected.call(code),
      err(Granted, ExchangeError.of("CodeReplayed")),
      ifElse(
        clientMatches.call(code, identity)
          .and(redirectMatches.call(code, input.get("redirectUri")))
          .and(noDowngrade.call(code, input.get("verifier")))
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
  spec("revokeTokensOf", "コードから発行したトークンをすべて失効させる"),
  param("tokens", mapOf(TokenId, Token)),
  param("codeId", CodeId),
  mapOf(TokenId, Token),
  (tokens, codeId) =>
    tokens.keys().mapBy("tokenId", (tokenId) =>
      ifElse(
        constraint(
          {
            id: "session/code/revoke-tokens",
            title: "再提示されたコードから発行したトークンを失効させる",
            basis: [stricter(rq.rfcCodeRevoke, "SHOULD を必ず適用する。可能な場合に限る条件を設けず、すべて失効させる。")],
          },
          tokens.at(tokenId).get("code").eq(codeId),
        ),
        tokens.at(tokenId).with({ state: TokenState.of("Revoked") }),
        tokens.at(tokenId),
      )),
);

export const grantOf = fn6(
  spec("grantOf", "コードの交換の成功を検査用の履歴として記録する。提示された認証情報と照合の結果も、そのまま記録する"),
  param("codeId", CodeId),
  param("input", ExchangeInput),
  param("client", ClientId),
  param("presentation", Presentation),
  param("tokenId", TokenId),
  param("now", intT),
  Grant,
  (codeId, input, client, presentation, tokenId, now) =>
    Grant.make({
      code: codeId,
      token: tokenId,
      client,
      redirectUri: input.get("redirectUri"),
      verifier: input.get("verifier"),
      presentation,
      at: now,
    }),
);

export const rejectionOf = fn3(
  spec("rejectionOf", "クライアント認証の失敗を検査用の履歴として記録する。失敗したときのコードの状態も記録する"),
  param("codeId", CodeId),
  param("client", ClientId),
  param("code", Code),
  Rejection,
  (codeId, client, code) => Rejection.make({ code: codeId, client, codeState: code.get("state") }),
);

export const ruleFns = [
  s256Challenge, ...redirectUriFns, checkDestination, pkceRequiredFor, validatePkce, promptOfToken, parsePrompt, hasPromptConflict, effectivePrompts,
  hintMismatch, candidates, soleCandidate, needsCreate, needsSelect, promptedLogin, sessionMissing, expiredAuth,
  authenticatedInRequest, authStale, needsLogin, consentPrompted, consentMissing, needsConsent, nextOperation, errorFor, authTimeOf, authorize,
  startRequest, originMatches, acceptOperation, settle, authenticationFor, selectAccount, loginAccount, giveConsent, registerAccount,
  cancelRequest, completeRequest, logoutAccount, doneOf, authenticatedOf, eventsOf, issuanceOf, isUsed, replayDetected,
  ...clientAuthFns, clientMatches, redirectMatches, verifierMatches, noDowngrade, notExpired, exchangeCode, revokeTokensOf, grantOf, rejectionOf,
] as const;

export const externs = [asciiBytes, sha256, base64url, interpretUri, ...clientAuthExterns] as const;
