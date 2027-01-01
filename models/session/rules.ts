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
  fn7,
  fn8,
  ifElse,
  int,
  intT,
  letIn,
  mapLit,
  mapOf,
  matchEnum,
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
  CodeChallenge,
  ClientId,
  ClientRegistration,
  Code,
  CodeId,
  CodeState,
  CodeVerifier,
  Consent,
  Context,
  Decision,
  Digest,
  DocumentResponse,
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
  OpSettings,
  PendingState,
  Prompt,
  PromptError,
  PromptParam,
  PromptToken,
  RedirectError,
  RedirectUri,
  Refusal,
  RegistrationSource,
  RequestBindingId,
  RequestId,
  RequestState,
  Scope,
  StartParams,
  Started,
  Token,
  TokenId,
  TokenState,
} from "./types.ts";
import { clientAuthenticated, clientAuthFns, pkceRequired } from "./client-auth.ts";
import { clientDocumentFns, documentRegistration, isTemporaryDocumentStatus, usesMetadataDocument } from "./client-document.ts";
import * as dec from "./decisions.ts";
import { effectiveApplicationType, interpretUri, redirectUriFns, redirectUriMatches, registeredClients, uriExactMatch } from "./redirect-uri.ts";
import { idTokenClaimsOf, idTokenFns, interpretServerUri } from "./id-token.ts";
import { requestedScopes, scopeFns } from "./oauth-scope.ts";
import { errorToRegisteredClient, parameterError, parameterFns } from "./parameters.ts";
import { secretExterns, secretFns } from "./confidential-values.ts";
import { claimFns } from "./claims.ts";
import { userInfoFns } from "./user-info.ts";
import { httpFns } from "./http.ts";
import * as rq from "./requirements.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });
const exceptional = (name: string, summary: string, exception: string): FnSpec => ({ name, summary, exception });

export const codeLifetime = constant("codeLifetime", Duration, Duration.seconds(2), {
  id: "session/code/lifetime",
  title: "認可コードの有効期間を、最長10分以下の2秒とする",
  basis: [applies(rq.rfcCodeExpire), applies(rq.rfcCodeLifetime), byDecision(dec.codeLifetimeDecision)],
});
export const codeLifetimeAllowed = fn1(
  spec("codeLifetimeAllowed", "設定で渡す認可コードの有効期間が、許す範囲にあるか判定する"),
  param("lifetime", Duration),
  boolT,
  (lifetime) =>
    constraint(
      {
        id: "session/config/code-lifetime",
        title: "認可コードの有効期間は、1秒以上10分以下とする",
        basis: [
          applies(rq.rfcCodeExpire),
          stricter(rq.rfcCodeLifetime, "RECOMMENDED の上限を、超えれば起動しない上限とする。"),
          byDecision(dec.configChecked),
        ],
      },
      durationSeconds(lifetime).gt(int(0)).and(durationSeconds(lifetime).le(int(600))),
    ),
);
export const accessTokenLifetime = constant("accessTokenLifetime", Duration, Duration.seconds(1), {
  id: "session/access-token/lifetime",
  title: "アクセストークンの有効期間を、1時間以下の1秒とする",
  basis: [applies(rq.bearerLifetimeLimited), applies(rq.bearerShortLived), byDecision(dec.accessTokenLifetimeDecision)],
});
export const requestLifetime = constant("requestLifetime", Duration, Duration.seconds(4), {
  id: "session/request/lifetime",
  title: "認可リクエストの有効期間を、86400秒以下の4秒とする",
  basis: [byDecision(dec.requestLifetimeDecision)],
});
export const requestLifetimeAllowed = fn1(
  spec("requestLifetimeAllowed", "設定で渡す認可リクエストの有効期間が、許す範囲にあるか判定する"),
  param("lifetime", Duration),
  boolT,
  (lifetime) =>
    constraint(
      {
        id: "session/config/request-lifetime",
        title: "認可リクエストの有効期間は、1秒以上86400秒以下とする",
        basis: [byDecision(dec.requestLifetimeDecision), byDecision(dec.configChecked)],
      },
      durationSeconds(lifetime).gt(int(0)).and(durationSeconds(lifetime).le(int(86400))),
    ),
);
export const requestExpiryAt = fn1(
  spec("requestExpiryAt", "認可リクエストの期限を、開始時刻に設定の有効期間を足して求める"),
  param("startedAt", intT),
  intT,
  (startedAt) => startedAt.add(durationSeconds(requestLifetime)),
);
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
  "client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、重複と、形式が不正な場合は、readDestination が扱う。";

export const discoveredRegistrationOf = fn2(
  spec("discoveredRegistrationOf", "登録済みでない client_id の登録内容を、外側の層が取得した文書から求める。文書を使わない client_id、文書が無い場合、文書の検証に失敗した場合は、リダイレクトしない失敗の理由を返す。文書の応答の状態コードが一時的な失敗を示す場合の理由は、文書が無い場合と同じである"),
  param("client", ClientId),
  param("document", optionOf(DocumentResponse)),
  resultOf(ClientRegistration, NoRedirectReason),
  (client, document) =>
    ifElse(
      constraint(
        {
          id: "session/destination/known-client",
          title: "client_id が登録済みでなく、文書でも登録できなければ、リダイレクトしない",
          basis: [
            partial(rq.rfcRedirectErrorNoRedirect, noRedirectPartial),
            partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。"),
          ],
        },
        usesMetadataDocument.call(client).not(),
      ),
      err(ClientRegistration, NoRedirectReason.of("UnknownClient")),
      matchOption(document, {
        Some: arm("response", (response) =>
          matchResult(documentRegistration.call(client, response), {
            Ok: arm("registration", (registration) => ok(registration, NoRedirectReason)),
            Err: because(
              {
                id: "session/destination/document-rejected",
                title: "文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない",
                basis: [applies(rq.cimdAbortOnFailure), applies(rq.cimdNoRedirectOnFailure), partial(rq.cimdAuthUnsupported, "認可リクエストの中止だけを扱う。"), byDecision(dec.clientDocumentScreens)],
              },
              () =>
                err(
                  ClientRegistration,
                  ifElse(
                    isTemporaryDocumentStatus.call(response.get("status")),
                    NoRedirectReason.of("ClientDocumentUnavailable"),
                    NoRedirectReason.of("ClientDocumentRejected"),
                  ),
                ),
            ),
          })),
        None: because(
          {
            id: "session/destination/document-unavailable",
            title: "文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない",
            basis: [applies(rq.cimdAbortOnFailure), applies(rq.cimdNoRedirectOnFailure), byDecision(dec.clientDocumentScreens)],
          },
          () => err(ClientRegistration, NoRedirectReason.of("ClientDocumentUnavailable")),
        ),
      }),
    ),
);

export const registrationOf = fn2(
  spec("registrationOf", "認可の開始で、client_id からクライアントの登録内容を求める。登録済みの client_id では、渡された文書を見ない。登録内容が無ければ、リダイレクトしない失敗の理由を返す"),
  param("client", ClientId),
  param("document", optionOf(DocumentResponse)),
  resultOf(ClientRegistration, NoRedirectReason),
  (client, document) =>
    ifElse(
      constraint(
        {
          id: "session/destination/registered-first",
          title: "client_id が登録済みなら、渡された文書によらず、登録内容を使う",
          basis: [byDecision(dec.registeredClientFirst)],
        },
        registeredClients.keys().contains(client),
      ),
      ok(registeredClients.at(client), NoRedirectReason),
      discoveredRegistrationOf.call(client, document),
    ),
);

export const checkDestination = fn2(
  spec("checkDestination", "redirect_uri がクライアントの登録内容と一致するか検証し、一致しなければリダイレクトしない失敗の理由を返す"),
  param("registeredClient", ClientRegistration),
  param("uri", RedirectUri),
  optionOf(NoRedirectReason),
  (registeredClient, uri) =>
    ifElse(
      constraint(
        {
          id: "session/destination/registered-uri",
          title: "redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない",
          basis: [
            partial(rq.rfcRedirectErrorNoRedirect, noRedirectPartial),
            applies(rq.coreRedirectUriExact),
            applies(rq.cimdRedirectExact),
            applies(rq.cimdRedirectLoopback),
            partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。"),
          ],
        },
        registeredClient.get("redirectUris").exists("registered", (registered) =>
          redirectUriMatches.call(effectiveApplicationType.call(registeredClient.get("applicationType")), registered, uri)),
      ),
      none(NoRedirectReason),
      some(NoRedirectReason.of("MismatchedRedirectUri")),
    ),
);

export const registrationSourceOf = fn1(
  spec("registrationSourceOf", "client_id の今の登録内容の出どころを決める。登録済みの client_id は事前の登録とし、ほかは文書とする"),
  param("client", ClientId),
  RegistrationSource,
  (client) =>
    ifElse(
      constraint(
        {
          id: "session/registration-source/preregistered",
          title: "登録済みの client_id の出どころは事前の登録とし、登録済みでない client_id の出どころは文書とする",
          basis: [byDecision(dec.registrationSourceRecorded), byDecision(dec.registeredClientFirst)],
        },
        registeredClients.keys().contains(client),
      ),
      RegistrationSource.of("Preregistered"),
      RegistrationSource.of("Document"),
    ),
);

export const registrationStillValid = fn1(
  spec("registrationStillValid", "認可リクエストのクライアントが、開始時の出どころのまま、今も有効か判定する"),
  param("req", AuthRequest),
  boolT,
  (req) =>
    matchEnum(
      req.get("source"),
      {
        Preregistered: () =>
          ifElse(
            constraint(
              {
                id: "session/request/still-registered",
                title: "事前の登録で始めたリクエストは、client_id が今も登録済みの間だけ有効である",
                basis: [byDecision(dec.registrationSourceRecorded)],
              },
              registeredClients.keys().contains(req.get("client")),
            ),
            matchOption(
              checkDestination.call(registeredClients.at(req.get("client")), req.get("redirectUri")),
              { Some: () => bool(false), None: () => bool(true) },
              {
                id: "session/request/registered-destination-kept",
                title: "事前の登録で始めたリクエストは、redirect_uri が今の登録内容と一致する間だけ有効である",
                basis: [byDecision(dec.registrationSourceRecorded)],
              },
            ),
            bool(false),
          ),
        Document: () =>
          constraint(
            {
              id: "session/request/still-document",
              title: "文書で始めたリクエストは、client_id に文書を使う間だけ有効である",
              basis: [byDecision(dec.registrationSourceRecorded), byDecision(dec.clientDocumentSetting)],
            },
            usesMetadataDocument.call(req.get("client")),
          ),
      },
      {
        id: "session/request/validity-by-source",
        title: "リクエストが今も有効かは、開始時の出どころごとに判定する",
        basis: [byDecision(dec.registrationSourceRecorded)],
      },
    ),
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

const conflictOnly = `検証で見つけるエラーのうち、prompt の値の併用だけを扱う。${errorToRegisteredClient}`;

export const hasPromptConflict = fn1(
  spec("hasPromptConflict", "none または create を他の値と併用していないか判定する"),
  param("prompts", setOf(Prompt)),
  boolT,
  (prompts) =>
    constraint(
      {
        id: "session/prompt/none-alone",
        title: "none を他の値と併用したらエラーにする",
        basis: [partial(rq.coreNoneCombination, errorToRegisteredClient), partial(rq.coreRequestValidationError, conflictOnly)],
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
              partial(rq.coreHint, errorToRegisteredClient),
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

export const selectableAccounts = fn2(
  spec("selectableAccounts", "ログイン済みのアカウントのうち、選んでも id_token_hint と矛盾しないものを返す"),
  param("hint", optionOf(AccountId)),
  param("loggedIn", setOf(AccountId)),
  setOf(AccountId),
  (hint, loggedIn) =>
    matchOption(hint, {
      Some: arm("hinted", (hinted) =>
        ifElse(
          constraint(
            {
              id: "session/target/selectable-hinted",
              title: "id_token_hint があれば、そのアカウントがログイン済みのときに限り、それだけを選択できる",
              basis: [partial(rq.coreSubPositiveOnly, hintAsSub), byDecision(dec.candidatePriority)],
            },
            loggedIn.contains(hinted),
          ),
          setLit(AccountId, hinted),
          setLit(AccountId),
        )),
      None: because(
        { id: "session/target/selectable-without-hint", title: "id_token_hint が無ければ、ログイン済みのすべてのアカウントを選択できる", basis: [byDecision(dec.absentParameter)] },
        () => loggedIn,
      ),
    }),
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
  param("selectable", setOf(AccountId)),
  boolT,
  (prompts, done, pool, selectable) =>
    constraint(
      {
        id: "session/prompt-select-account/pending",
        title: "prompt=select_account のリクエスト内の選択が未実施で、選択できるアカウントがあるなら、選択を求める",
        basis: [stricter(rq.corePromptDisplaySelectAccount, "SHOULD を必ず適用する。")],
      },
      prompts.contains(Prompt.of("SelectAccount"))
        .and(done.contains(Operation.of("SelectAccount")).not())
        .and(selectable.size().gt(int(0))),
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
  spec("sessionMissing", "対象アカウントが操作したブラウザにログインしていないか判定する"),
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

export const requestLoginOutdated = fn3(
  spec("requestLoginOutdated", "ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前か判定する"),
  param("authenticated", optionOf(Authentication)),
  param("target", optionOf(AccountId)),
  param("session", mapOf(AccountId, intT)),
  boolT,
  (authenticated, target, session) =>
    matchOption(authenticated, {
      Some: arm("record", (record) =>
        ifElse(
          constraint(
            {
              id: "session/login/request-record-of-target",
              title: "このリクエスト内の認証の記録が対象アカウントのもので、ブラウザがそのアカウントにログインしている",
              basis: [byDecision(dec.loginNotOlderThanRequest)],
            },
            target.eq(some(record.get("account"))).and(session.has(record.get("account"))),
          ),
          constraint(
            {
              id: "session/login/older-than-request",
              title: "ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前なら、認証を求める",
              basis: [byDecision(dec.loginNotOlderThanRequest)],
            },
            session.at(record.get("account")).lt(record.get("at")),
          ),
          bool(false),
        )),
      None: because(
        { id: "session/login/no-request-record-not-outdated", title: "リクエスト内の認証の記録が無ければ、ログインが古いとしない", basis: [byDecision(dec.loginNotOlderThanRequest)] },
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
      .or(authStale.call(target, session, maxAge, now, pending.get("authenticated")))
      .or(requestLoginOutdated.call(pending.get("authenticated"), target, session)),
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

export const consentMissing = fn5(
  spec("consentMissing", "求められた scope のうち、対象アカウントが、同じ出どころのクライアントに同意していないものがあるか判定する"),
  param("consents", setOf(Consent)),
  param("target", optionOf(AccountId)),
  param("client", ClientId),
  param("source", RegistrationSource),
  param("scopes", setOf(Scope)),
  boolT,
  (consents, target, client, source, scopes) =>
    matchOption(target, {
      Some: arm("account", (account) =>
        constraint(
          {
            id: "session/consent/missing",
            title: "求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める",
            basis: [
              partial(rq.cimdDecisionScope, "同意をクライアントごとに記録することだけを扱う。resource パラメーターには対応していない。"),
              partial(rq.rfcRepeatedAuthorization, "登録に対する同意を、文書で登録するクライアントのリクエストに使わない。文書で登録するクライアントと、登録済みの公開クライアントは認証しないが、同じ出どころの以前の同意があれば、画面を出さずに認可コードを返す。"),
              byDecision(dec.consentRequiredDecision),
              byDecision(dec.registrationSourceRecorded),
            ],
          },
          scopes.forall("scope", (scope) => consents.contains(Consent.make({ account, client, source, scope }))).not(),
        )),
      None: because(
        { id: "session/consent/undetermined-needs-consent", title: "対象アカウントが決まらなければ、同意が必要とする", basis: [byDecision(dec.undeterminedTarget)] },
        () => bool(true),
      ),
    }),
);

export const needsConsent = fn7(
  spec("needsConsent", "同意が必要か判定する"),
  param("prompts", setOf(Prompt)),
  param("done", setOf(Operation)),
  param("consents", setOf(Consent)),
  param("target", optionOf(AccountId)),
  param("client", ClientId),
  param("source", RegistrationSource),
  param("scopes", setOf(Scope)),
  boolT,
  (prompts, done, consents, target, client, source, scopes) =>
    consentPrompted.call(prompts, done).or(consentMissing.call(consents, target, client, source, scopes)),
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
          needsSelect.call(prompts, done, pool, selectableAccounts.call(req.get("idTokenHint"), loggedIn)),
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
          needsConsent.call(prompts, done, ctx.get("consents"), target, req.get("client"), req.get("source"), req.get("scopes")),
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
          basis: [partial(rq.corePromptNoneError, errorToRegisteredClient), applies(rq.coreErrorsMay)],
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
            partial(rq.coreMaxAgeAuthTime, "認可コードに記録する認証時刻だけを扱う。ID Token へ写すのは idTokenClaimsOf である。"),
            partial(rq.coreIdTokenAuthTime, "認可コードに記録する認証時刻だけを扱う。ID Token へ写すのは idTokenClaimsOf である。"),
            byDecision(dec.authTimeAlways),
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
              source: req.get("source"),
              redirectUri: req.get("redirectUri"),
              codeChallenge: req.get("codeChallenge"),
              nonce: req.get("nonce"),
              scopes: req.get("scopes"),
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
                partial(rq.corePromptNoneError, errorToRegisteredClient),
                applies(rq.corePromptNoneNoInteraction),
                partial(
                  rq.corePromptNoneErrorSentence,
                  `利用者が未認証の場合と、同意が無い場合にエラーを返す。クライアントに事前設定された同意が無い場合と、その他の処理の条件は扱わない。${errorToRegisteredClient}`,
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

const exampleScopes = setLit(Scope);
type ScopesX = typeof exampleScopes;
const registeredBeforeAuthentication =
  "文書で登録するクライアントの開始の失敗だけを扱う。登録済みのクライアントでは、prompt=none の失敗を含む開始の失敗を、利用者の認証の前にリダイレクトする。ログインの前の取り消しでは、登録済みのクライアントと文書で登録するクライアントのどちらでも、認証の前にリダイレクトする。";

const examplePrompts = setLit(Prompt);
type PromptsX = typeof examplePrompts;
const exampleFailure = Failure.of("Redirected", RedirectError.of("InvalidRequest"));
type FailureX = typeof exampleFailure;
const exampleState = RequestState.of("Failed", exampleFailure);
type RequestStateX = typeof exampleState;
const exampleReason = NoRedirectReason.of("UnknownClient");
type ReasonX = typeof exampleReason;

export const startFailureOf = fn2(
  spec("startFailureOf", "認可の開始の失敗を、利用者の操作なしにリダイレクトで返してよいか判定し、返してはならなければ、リダイレクトを伴わない失敗に変える。登録済みのクライアントの redirect_uri だけを、信頼する宛先とする"),
  param("client", ClientId),
  param("failure", Failure),
  Failure,
  (client, failure) =>
    matchSum(failure, {
      Redirected: arm("error", (error) =>
        ifElse(
          constraint(
            {
              id: "session/start/trusted-destination",
              title: "開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである",
              basis: [
                partial(rq.rfc9700RedirectTrustedOnly, "利用者が操作する前の失敗にだけ適用する。ログイン済みで同意済みの利用者には、信頼しない宛先にも、操作なしで認可コードをリダイレクトで返す。"),
                partial(rq.rfc9700RedirectPrecautions, "文書で登録するクライアントの開始の失敗だけを扱う。"),
                partial(rq.rfc9700AuthenticateBeforeRedirect, registeredBeforeAuthentication),
                partial(rq.rfc9700InformUntrusted, "失敗したことを画面で知らせることだけを扱う。画面から redirect_uri へ進む選択は設けない。"),
                byDecision(dec.untrustedDestination),
                byDecision(dec.trustedRegisteredDestination),
              ],
            },
            registeredClients.keys().contains(client),
          ),
          Failure.of("Redirected", error),
          Failure.of("NotRedirected", NoRedirectReason.of("UntrustedDestination")),
        )),
      NotRedirected: arm("reason", (reason) => Failure.of("NotRedirected", reason)),
    }, {
      id: "session/start/failure-kept",
      title: "リダイレクトを伴わない失敗は、理由を変えない",
      basis: [byDecision(dec.untrustedDestination)],
    }),
);

export const startRequest = fn6(
  spec("startRequest", "認可リクエストを検証して開始する。宛先の誤りと、文書が無いか検証に失敗した場合は、リダイレクトを伴わない失敗にする。文書で登録するクライアントのリクエストは、ほかの理由の失敗でも、リダイレクトを伴わない失敗にする"),
  param("params", StartParams),
  param("ctx", Context),
  param("now", intT),
  param("codeId", CodeId),
  param("binding", RequestBindingId),
  param("settings", OpSettings),
  Started,
  (params, ctx, now, codeId, binding, settings) => {
    const requestOf = (scopes: ScopesX, prompts: PromptsX, state: RequestStateX) =>
      AuthRequest.make({
        binding,
        client: params.get("client"),
        source: registrationSourceOf.call(params.get("client")),
        redirectUri: params.get("redirectUri"),
        scopes,
        prompts,
        maxAge: params.get("maxAge"),
        idTokenHint: params.get("idTokenHint"),
        codeChallenge: params.get("codeChallenge"),
        clientState: params.get("clientState"),
        nonce: params.get("nonce"),
        expiresAt: requestExpiryAt.call(now),
        state,
      });
    const failed = (scopes: ScopesX, prompts: PromptsX, failure: FailureX) =>
      Started.make({ request: requestOf(scopes, prompts, RequestState.of("Failed", startFailureOf.call(params.get("client"), failure))), code: none(Code) });
    const destinationRejected = because(
      {
        id: "session/start/destination-rejected",
        title: "宛先が不正なリクエストは、リダイレクトを伴わない失敗にする",
        basis: [
          partial(rq.rfcRedirectErrorNoRedirect, noRedirectPartial),
          partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。"),
        ],
      },
      arm("reason", (reason: ReasonX) => failed(setLit(Scope), setLit(Prompt), Failure.of("NotRedirected", reason))),
    );
    return matchResult(registrationOf.call(params.get("client"), params.get("document")), {
      Err: destinationRejected,
      Ok: arm("registration", (registration) =>
      matchOption(checkDestination.call(registration, params.get("redirectUri")), {
      Some: destinationRejected,
      None: () =>
        letIn("granted", requestedScopes.call(params.get("scope")).filter("requested", (requested) =>
          constraint(
            {
              id: "session/start/registered-scope",
              title: "認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く",
              basis: [
                applies(rq.rfcScopeMayIgnore),
                applies(rq.rfcScopeByClient),
                applies(rq.rfc9700MinimumPrivilege),
                byDecision(dec.scopeLimitedByRegistration),
                byDecision(dec.registrationChangeNotRetroactive),
              ],
            },
            registration.get("scopes").contains(requested),
          )), (granted) =>
        matchOption(parameterError.call(params, granted), {
        Some: because(
          {
            id: "session/start/parameter-rejected",
            title: "宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーの失敗にする",
            basis: [
              partial(rq.coreRequestValidationError, `検証で見つけるエラーのうち、形式、response_type、scope、request、request_uri、code_challenge_method の誤りだけを扱う。${errorToRegisteredClient}`),
              byDecision(dec.parameterOrder),
            ],
          },
          arm("error", (error) => failed(granted, setLit(Prompt), Failure.of("Redirected", error))),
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
                partial(rq.coreRequestValidationError, `検証で見つけるエラーのうち、理解できない prompt の値だけを扱う。${errorToRegisteredClient}`),
                byDecision(dec.rejectUnknownPrompt),
              ],
            },
            () => failed(granted, setLit(Prompt), Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
          ),
          Ok: arm("prompts", (prompts) =>
            ifElse(
              hasPromptConflict.call(prompts),
              failed(granted, prompts, Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
              ifElse(
                constraint(
                  {
                    id: "session/start/pkce-missing",
                    title: "PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする",
                    basis: [
                      partial(rq.pkceMissingChallenge, errorToRegisteredClient),
                      partial(rq.rfcInvalidRequest, "invalid_request の定義のうち、必須のパラメーターの欠落だけを扱う。"),
                      byDecision(dec.pkceSetting),
                    ],
                  },
                  params.get("codeChallenge").eq(none(CodeChallenge))
                    .and(pkceRequired.call(settings, registration.get("authentication"))),
                ),
                failed(granted, prompts, Failure.of("Redirected", RedirectError.of("InvalidRequest"))),
                letIn("base", requestOf(granted, prompts, RequestState.of("Pending", initialPending)), (base) =>
                  matchSum(
                    authorize.call(base, initialPending, ctx, now),
                    {
                      Waiting: arm("pending", (pending) =>
                        Started.make({ request: base.with({ state: RequestState.of("Pending", pending) }), code: none(Code) })),
                      Granted: arm("code", (code) =>
                        Started.make({ request: base.with({ state: RequestState.of("Issued", codeId) }), code: some(code) })),
                      Rejected: arm("failure", (failure) =>
                        Started.make({ request: base.with({ state: RequestState.of("Failed", startFailureOf.call(params.get("client"), failure)) }), code: none(Code) })),
                    },
                    {
                      id: "session/start/authorization-outcome",
                      title: "認可の結果を、リクエストの状態に対応づける",
                      basis: [byDecision(dec.authorizationOutcome)],
                    },
                  )),
              ),
            )),
        }),
        })),
      })),
    });
  },
);

export const originMatches = fn2(
  spec("originMatches", "提示した値が、リクエストの開始時に発行した Cookie のダイジェストと一致するか判定する"),
  param("presented", optionOf(RequestBindingId)),
  param("req", AuthRequest),
  boolT,
  (presented, req) =>
    constraint(
      {
        id: "session/request/same-browser",
        title: "操作は、リクエストの開始時に発行した Cookie の値を示すブラウザからだけ受け付ける",
        basis: [byDecision(dec.sameBrowser), byDecision(dec.requestCookie)],
      },
      presented.eq(some(req.get("binding"))),
    ),
);

export const requestFresh = fn2(
  spec("requestFresh", "認可リクエストが期限内か判定する"),
  param("req", AuthRequest),
  param("now", intT),
  boolT,
  (req, now) =>
    constraint(
      {
        id: "session/request/not-expired",
        title: "認可リクエストは、現在時刻が期限より前の間だけ続けられる",
        basis: [byDecision(dec.requestLifetimeDecision), byDecision(dec.expiredRequestScreen)],
      },
      now.lt(req.get("expiresAt")),
    ),
);

export const acceptOperation = fn5(
  spec("acceptOperation", "操作を受け付けられるか判定する。リクエストの Cookie の値が一致し、期限内の操作待ちで、クライアントが開始時の出どころのまま有効で、次に必要な操作と一致するときだけ受け付ける"),
  param("req", AuthRequest),
  param("presented", optionOf(RequestBindingId)),
  param("ctx", Context),
  param("now", intT),
  param("operation", Operation),
  resultOf(PendingState, Refusal),
  (req, presented, ctx, now, operation) =>
    ifElse(
      originMatches.call(presented, req).not(),
      err(PendingState, Refusal.of("WrongBrowser")),
    ifElse(
      requestFresh.call(req, now).not(),
      err(PendingState, Refusal.of("NotPending")),
    ifElse(
      registrationStillValid.call(req).not(),
      err(PendingState, Refusal.of("NotPending")),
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
      )))),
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
  param("presented", optionOf(RequestBindingId)),
  param("account", AccountId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, presented, account, ctx, now) =>
    matchResult(acceptOperation.call(req, presented, ctx, now, Operation.of("SelectAccount")), {
      Err: arm("refusal", (refusal) => err(Advance, refusal)),
      Ok: arm("pending", (pending) =>
        ifElse(
          constraint(
            {
              id: "session/select-account/logged-in",
              title: "選択できるのは、操作したブラウザにログイン済みのアカウントだけである",
              basis: [
                stricter(
                  rq.corePromptDisplaySelectAccount,
                  "SHOULD を必ず適用し、選択できるアカウントを操作したブラウザにログイン済みのものに限る。",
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
  param("presented", optionOf(RequestBindingId)),
  param("account", AccountId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, presented, account, ctx, now) =>
    matchResult(acceptOperation.call(req, presented, ctx, now, Operation.of("Login")), {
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

export const giveConsent = fn5(
  spec("giveConsent", "対象アカウントが、クライアントが求めた scope のすべてに、このリクエスト内で同意する。account には、同意画面に表示したアカウントを渡す"),
  param("req", AuthRequest),
  param("presented", optionOf(RequestBindingId)),
  param("account", AccountId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, presented, account, ctx, now) =>
    matchResult(acceptOperation.call(req, presented, ctx, now, Operation.of("Consent")), {
      Err: arm("refusal", (refusal) => err(Advance, refusal)),
      Ok: arm("pending", (pending) =>
        matchOption(
          soleCandidate.call(candidates.call(req.get("idTokenHint"), pending.get("selected"), ctx.get("session").keys())),
          {
            Some: arm("target", (target) =>
              ifElse(
                constraint(
                  {
                    id: "session/consent/displayed-account",
                    title: "同意画面に表示したアカウントが、現在の対象アカウントと異なれば、同意を受け付けない",
                    basis: [byDecision(dec.displayedAccountConsent)],
                  },
                  target.neq(account),
                ),
                err(Advance, Refusal.of("AccountMismatch")),
                ok(
                  settle.call(
                    req,
                    ctx.with({
                      consents: ctx.get("consents").union(req.get("scopes").map("scope", (scope) => Consent.make({ account: target, client: req.get("client"), source: req.get("source"), scope }))),
                    }),
                    target,
                    pending.get("done").union(setLit(Operation, Operation.of("Consent"))),
                    pending.get("authenticated"),
                  ),
                  Refusal,
                ),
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
  param("presented", optionOf(RequestBindingId)),
  param("account", AccountId),
  param("ctx", Context),
  param("now", intT),
  resultOf(Advance, Refusal),
  (req, presented, account, ctx, now) =>
    matchResult(acceptOperation.call(req, presented, ctx, now, Operation.of("Create")), {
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

export const cancelRequest = fn3(
  spec("cancelRequest", "利用者が期限内のリクエストの操作を取り消す。access_denied で失敗にする"),
  param("req", AuthRequest),
  param("presented", optionOf(RequestBindingId)),
  param("now", intT),
  resultOf(AuthRequest, Refusal),
  (req, presented, now) =>
    ifElse(
      originMatches.call(presented, req).not(),
      err(AuthRequest, Refusal.of("WrongBrowser")),
    ifElse(
      requestFresh.call(req, now).not(),
      err(AuthRequest, Refusal.of("NotPending")),
    ifElse(
      registrationStillValid.call(req).not(),
      err(AuthRequest, Refusal.of("NotPending")),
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
      )))),
);

export const completeRequest = fn5(
  spec("completeRequest", "必要な操作が済んだ期限内のリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない"),
  param("req", AuthRequest),
  param("presented", optionOf(RequestBindingId)),
  param("ctx", Context),
  param("now", intT),
  param("codeId", CodeId),
  resultOf(Started, Refusal),
  (req, presented, ctx, now, codeId) =>
    ifElse(
      originMatches.call(presented, req).not(),
      err(Started, Refusal.of("WrongBrowser")),
    ifElse(
      requestFresh.call(req, now).not(),
      err(Started, Refusal.of("NotPending")),
    ifElse(
      registrationStillValid.call(req).not(),
      err(Started, Refusal.of("NotPending")),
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
      )))),
);

export const logoutAccount = fn2(
  spec("logoutAccount", "ブラウザのログインセッションからアカウントを外す"),
  param("session", mapOf(AccountId, intT)),
  param("account", AccountId),
  mapOf(AccountId, intT),
  (session, account) => session.keys().exclude(setLit(AccountId, account)).mapBy("kept", (kept) => session.at(kept)),
);

export const renewable = fn3(
  spec("renewable", "ログインと新規登録で、ログイン状態の Cookie の値を替えられるか判定する。移し先が今の値と異なり、sessions に移し先のキーが無いときだけ替えられる。空になった値はキーが残るため、移し先にできない"),
  param("current", BrowserId),
  param("renewed", BrowserId),
  param("sessions", mapOf(BrowserId, mapOf(AccountId, intT))),
  boolT,
  (current, renewed, sessions) =>
    constraint(
      { id: "session/login-cookie/renewed-value", title: "替えた後の値は、今の値と異なる", basis: [partial(rq.asvsRenewSessionToken, "ログインと新規登録で新しい値を使うことだけを扱う。値の作り方は、組み込むアプリケーションが担う。"), byDecision(dec.renewedLoginCookie)] },
      renewed.neq(current),
    ).and(
      constraint(
        { id: "session/login-cookie/unused-value", title: "替えた後の値は、ログイン状態のキーが無い値である", basis: [byDecision(dec.renewedLoginCookie)] },
        sessions.has(renewed).not(),
      ),
    ),
);

export const renewSessions = fn4(
  spec("renewSessions", "ログイン状態を、今の値から新しい値に移す。新しい値は session を持ち、今の値は空になる。今の値のキーは、使用済みの値と分かるように残す"),
  param("sessions", mapOf(BrowserId, mapOf(AccountId, intT))),
  param("current", BrowserId),
  param("renewed", BrowserId),
  param("session", mapOf(AccountId, intT)),
  mapOf(BrowserId, mapOf(AccountId, intT)),
  (sessions, current, renewed, session) => sessions.put(current, mapLit(AccountId, intT, [])).put(renewed, session),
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
  param("presented", optionOf(RequestBindingId)),
  param("before", AuthRequest),
  param("after", AuthRequest),
  param("session", mapOf(AccountId, intT)),
  param("now", intT),
  setOf(Event),
  (request, presented, before, after, session, now) =>
    matchSum(after.get("state"), {
      Pending: arm("pending", (pending) =>
        matchOption(pending.get("selected"), {
          Some: arm("account", (account) =>
            pending.get("done").exclude(doneOf.call(before.get("state"))).map("operation", (operation) =>
              Event.make({
                kind: operation,
                request,
                presented,
                account,
                replacedExpired: operation.eq(Operation.of("Login")).and(expiredAuth.call(account, session, before.get("maxAge"), now)),
              }))),
          None: () => setLit(Event),
        })),
      Issued: () => setLit(Event),
      Failed: () => setLit(Event),
    }),
);

export const issuanceOf = fn8(
  exceptional(
    "issuanceOf",
    "コードの発行を検査用の履歴として記録する。発行時点のログインの認証時刻と、リクエスト内の認証の時刻も記録する",
    "検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、発行の可否は決めない。",
  ),
  param("request", RequestId),
  param("actor", BrowserId),
  param("presented", optionOf(RequestBindingId)),
  param("code", Code),
  param("codeId", CodeId),
  param("session", mapOf(AccountId, intT)),
  param("now", intT),
  param("authenticated", optionOf(Authentication)),
  Issuance,
  (request, actor, presented, code, codeId, session, now, authenticated) =>
    Issuance.make({
      request,
      browser: actor,
      presented,
      account: code.get("account"),
      code: codeId,
      authTime: code.get("authTime"),
      at: now,
      sessionAt: ifElse(session.has(code.get("account")), some(session.at(code.get("account"))), none(intT)),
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

const clientIdOnly = "コードが発行された client_id との一致だけを扱う。その client_id のクライアントを認証することは clientAuthenticated が扱う。";
const invalidGrantPartial =
  "invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。";

export const clientMatches = fn2(
  spec("clientMatches", "交換の client_id がコードに束縛した値と一致するか判定する"),
  param("code", Code),
  param("client", ClientId),
  boolT,
  (code, client) =>
    constraint(
      {
        id: "session/exchange/client-id-match",
        title: "交換の client_id は、コードの発行先の値と一致する",
        basis: [
          partial(rq.rfcExchangeClientId, clientIdOnly),
          partial(rq.coreTokenValidationCodeIssuedToClient, clientIdOnly),
          partial(rq.rfcCodeBound, "クライアント識別子への束縛だけを扱う。リダイレクト URI への束縛は redirectMatches が扱う。"),
          partial(rq.rfcInvalidGrant, invalidGrantPartial),
        ],
      },
      code.get("client").eq(client),
    ),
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
          partial(rq.rfcExchangeRedirectUri, "値の一致だけを扱う。欠落は checkTokenRequest が扱う。"),
          applies(rq.coreTokenValidationRedirectUri),
          partial(rq.rfcCodeBound, "リダイレクト URI への束縛だけを扱う。クライアント識別子への束縛は clientMatches が扱う。"),
          partial(rq.rfcInvalidGrant, invalidGrantPartial),
        ],
      },
      uriExactMatch.call(code.get("redirectUri"), uri),
    ),
);

export const verifierMatches = fn2(
  spec("verifierMatches", "code_verifier の有無と、計算した S256 の code_challenge が、コードに束縛した値と一致するか判定する"),
  param("code", Code),
  param("verifier", optionOf(CodeVerifier)),
  boolT,
  (code, verifier) =>
    matchOption(code.get("codeChallenge"), {
      Some: arm("challenge", (challenge) =>
        constraint(
          {
            id: "session/exchange/verifier-match",
            title: "code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す",
            basis: [applies(rq.pkceVerify), applies(rq.pkceVerifyContinue), applies(rq.pkceS256), applies(rq.rfc9700PkceEnforce), applies(rq.rfc9700PkceSupport)],
          },
          matchOption(verifier, {
            Some: arm("presented", (presented) => s256Challenge.call(presented).eq(challenge)),
            None: () => bool(false),
          }),
        )),
      None: () =>
        constraint(
          {
            id: "session/exchange/no-pkce-downgrade",
            title: "code_challenge の無い認可リクエストで発行したコードは、code_verifier を付けた交換を拒否する",
            basis: [applies(rq.rfc9700PkceDowngrade)],
          },
          verifier.eq(none(CodeVerifier)),
        ),
    }),
);

export const codeSourceMatches = fn1(
  spec("codeSourceMatches", "認可コードの出どころが、発行先のクライアントの今の出どころと一致するか判定する"),
  param("code", Code),
  boolT,
  (code) =>
    constraint(
      {
        id: "session/exchange/registration-source",
        title: "認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する",
        basis: [partial(rq.rfcInvalidGrant, invalidGrantPartial), byDecision(dec.deregisteredClientCodes)],
      },
      code.get("source").eq(registrationSourceOf.call(code.get("client"))),
    ),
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

export const exchangeCode = fn5(
  spec("exchangeCode", "クライアントを認証し、コードの発行先と照合してから、コードを交換する。束縛した値がすべて一致したときだけ成功し、発行先のクライアントによる使用済みコードの再提示は拒否する"),
  param("code", Code),
  param("input", ExchangeInput),
  param("now", intT),
  param("tokenId", TokenId),
  param("codeId", CodeId),
  resultOf(Granted, ExchangeError),
  (code, input, now, tokenId, codeId) =>
    ifElse(
      constraint(
        {
          id: "session/exchange/client-authenticated",
          title: "認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す",
          basis: [
            applies(rq.rfcExchangeRequireClientAuth),
            applies(rq.rfcExchangeAuthenticateClient),
            applies(rq.coreTokenValidationClientAuth),
            applies(rq.rfcClientIdNotAlone),
            applies(rq.rfcInvalidClient),
            stricter(rq.rfc9700ClientAuth, "SHOULD を例外なく適用し、認証情報を登録したクライアントすべてに認証を求める。"),
            byDecision(dec.authenticateBeforeCode),
          ],
        },
        clientAuthenticated.call(input.get("client"), input.get("credentials")),
      ),
      ifElse(
        constraint(
          {
            id: "session/exchange/issued-client-before-replay",
            title: "使用済みかを調べる前に、コードの発行先のクライアントと出どころを確認し、どちらかが異なれば invalid_grant を返してコードもトークンも変えない",
            basis: [byDecision(dec.issuedClientBeforeReplay), byDecision(dec.deregisteredClientCodes)],
          },
          clientMatches.call(code, input.get("client")).and(codeSourceMatches.call(code)),
        ),
        ifElse(
          replayDetected.call(code),
          err(Granted, ExchangeError.of("CodeReplayed")),
          ifElse(
            redirectMatches.call(code, input.get("redirectUri"))
              .and(verifierMatches.call(code, input.get("verifier")))
              .and(notExpired.call(code, now)),
            ok(
              Granted.make({
                code: code.with({ state: CodeState.of("Used", tokenId) }),
                token: Token.make({
                  code: codeId,
                  account: code.get("account"),
                  client: code.get("client"),
                  scopes: code.get("scopes"),
                  expiresAt: now.add(durationSeconds(accessTokenLifetime)),
                  idToken: idTokenClaimsOf.call(code, now),
                  state: TokenState.of("Active"),
                }),
              }),
              ExchangeError,
            ),
            err(Granted, ExchangeError.of("InvalidGrant")),
          ),
        ),
        err(Granted, ExchangeError.of("InvalidGrant")),
      ),
      err(Granted, ExchangeError.of("InvalidClient")),
    ),
);

export const revokeTokensOf = fn2(
  spec("revokeTokensOf", "コードから発行したトークンを失効させる"),
  param("tokens", mapOf(TokenId, Token)),
  param("code", Code),
  mapOf(TokenId, Token),
  (tokens, code) =>
    matchSum(code.get("state"), {
      Issued: because(
        { id: "session/code/no-token-before-use", title: "使用済みでないコードから発行したトークンは無い", basis: [byDecision(dec.tokenOfCode)] },
        () => tokens,
      ),
      Used: arm("tokenId", (tokenId) =>
        ifElse(
          constraint(
            {
              id: "session/code/revoke-tokens",
              title: "再提示されたコードから発行したトークンを失効させる",
              basis: [
                partial(rq.rfcCodeRevoke, "SHOULD のうち、発行先のクライアントが、出どころの変わらないコードを再提示したときだけ失効させる。発行先と異なるクライアントの提示で失効させると、攻撃者が別のクライアントのトークンを失効させられるため、適用しない。出どころが変わったコードの提示で失効させると、認証情報を持たない第三者が正規のトークンを失効させられるため、適用しない。"),
                byDecision(dec.issuedClientBeforeReplay),
                byDecision(dec.deregisteredClientCodes),
                byDecision(dec.tokenOfCode),
              ],
            },
            tokens.has(tokenId),
          ),
          tokens.put(tokenId, tokens.at(tokenId).with({ state: TokenState.of("Revoked") })),
          tokens,
        )),
    }),
);

export const grantOf = fn4(
  spec("grantOf", "コードの交換の成功を検査用の履歴として記録する"),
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
      credentials: input.get("credentials"),
      redirectUri: input.get("redirectUri"),
      verifier: input.get("verifier"),
      at: now,
    }),
);

export const ruleFns = [
  s256Challenge, requestLifetimeAllowed, requestExpiryAt, ...secretFns, ...redirectUriFns, ...idTokenFns, ...clientDocumentFns, discoveredRegistrationOf, registrationOf, ...clientAuthFns, ...scopeFns, ...parameterFns, checkDestination, registrationSourceOf, registrationStillValid, promptOfToken, parsePrompt, hasPromptConflict, effectivePrompts,
  hintMismatch, candidates, soleCandidate, selectableAccounts, needsCreate, needsSelect, promptedLogin, sessionMissing, expiredAuth,
  authenticatedInRequest, authStale, requestLoginOutdated, needsLogin, consentPrompted, consentMissing, needsConsent, nextOperation, errorFor, authTimeOf, authorize,
  startFailureOf, startRequest, originMatches, requestFresh, acceptOperation, settle, authenticationFor, selectAccount, loginAccount, giveConsent, registerAccount,
  cancelRequest, completeRequest, logoutAccount, renewable, renewSessions, doneOf, authenticatedOf, eventsOf, issuanceOf, isUsed, replayDetected, clientMatches,
  redirectMatches, verifierMatches, codeSourceMatches, notExpired, exchangeCode, revokeTokensOf, grantOf, ...httpFns, ...claimFns, ...userInfoFns, codeLifetimeAllowed,
] as const;

export const externs = [asciiBytes, sha256, base64url, interpretUri, interpretServerUri, ...secretExterns] as const;
