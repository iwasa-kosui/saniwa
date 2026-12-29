import {
  applies,
  arm,
  bool,
  byDecision,
  durationSeconds,
  int,
  invariant,
  matchOption,
  matchSum,
  partial,
  reach,
  setLit,
  some,
  stricter,
} from "../../src/dsl/core.ts";
import type { ConstraintSpec } from "../../src/dsl/core.ts";
import * as dc from "./decisions.ts";
import * as rq from "./requirements.ts";
import { registeredRedirects, s256Challenge } from "./rules.ts";
import { Consent, Duration, Operation, Prompt, RedirectError, TokenState } from "./types.ts";
import {
  cancellations,
  clock,
  codes,
  consents,
  events,
  grants,
  issuances,
  replayed,
  requests,
  sessions,
  tokens,
} from "./world.ts";

const promptHonored = (name: string, spec: ConstraintSpec, prompt: "Login" | "SelectAccount" | "Consent" | "Create") =>
  invariant(
    name,
    spec,
    issuances.forall("issuance", (issuance) =>
      requests.at(issuance.get("request")).get("prompts").contains(Prompt.of(prompt)).implies(
        events.exists("event", (event) =>
          event.get("kind").eq(Operation.of(prompt))
            .and(event.get("request").eq(issuance.get("request")))
            .and(event.get("account").eq(issuance.get("account")))),
      )),
  );

export const consentRequired = invariant(
  "consentRequired",
  {
    id: "session/invariant/consent-required",
    title: "必要な同意なしにコードを発行しない。発行したアカウントとクライアントの組の同意が記録されている",
    basis: [byDecision(dc.consentRequiredDecision)],
  },
  issuances.forall("issuance", (issuance) =>
    consents.contains(Consent.make({
      account: issuance.get("account"),
      client: requests.at(issuance.get("request")).get("client"),
    }))),
);

export const loginPromptHonored = promptHonored(
  "loginPromptHonored",
  {
    id: "session/invariant/login-prompt-honored",
    title: "prompt=login のとき、そのリクエスト内の認証なしにコードを発行しない",
    basis: [applies(rq.corePromptLogin), stricter(rq.corePromptDisplayLogin, "SHOULD を必ず適用する。")],
  },
  "Login",
);
export const selectPromptHonored = promptHonored(
  "selectPromptHonored",
  {
    id: "session/invariant/select-prompt-honored",
    title: "prompt=select_account のとき、そのリクエスト内の選択なしにコードを発行しない",
    basis: [stricter(rq.corePromptDisplaySelectAccount, "SHOULD を必ず適用する。")],
  },
  "SelectAccount",
);
export const consentPromptHonored = promptHonored(
  "consentPromptHonored",
  {
    id: "session/invariant/consent-prompt-honored",
    title: "prompt=consent のとき、そのリクエスト内の同意なしにコードを発行しない",
    basis: [stricter(rq.corePromptDisplayConsent, "SHOULD を必ず適用する。")],
  },
  "Consent",
);
export const createPromptHonored = promptHonored(
  "createPromptHonored",
  {
    id: "session/invariant/create-prompt-honored",
    title: "prompt=create のとき、そのリクエスト内で登録したアカウント以外にコードを発行しない",
    basis: [
      stricter(rq.registrationCreate, "クライアントが要求してよいというだけの記述に対して、prompt=create を受けたら登録を必ず求める。"),
      byDecision(dc.createAuthenticates),
    ],
  },
  "Create",
);

export const nonePendingNever = invariant(
  "nonePendingNever",
  {
    id: "session/invariant/none-never-pending",
    title: "prompt=none のリクエストは操作待ちにならず、失敗するときは操作の取り消しではなくエラーコードを返す",
    basis: [
      applies(rq.corePromptNone),
      partial(
        rq.corePromptNoneError,
        "失敗するときに、利用者の取り消しの access_denied ではなくエラーコードを返すことまでを確認する。操作が必要だったリクエストが失敗になることは、確認しない。",
      ),
      applies(rq.corePromptNoneNoInteraction),
    ],
  },
  requests.keys().forall("request", (rid) =>
    requests.at(rid).get("prompts").contains(Prompt.of("None")).implies(
      matchSum(requests.at(rid).get("state"), {
        Pending: () => bool(false),
        Issued: () => bool(true),
        Failed: arm("failure", (failure) =>
          matchSum(failure, {
            Redirected: arm("error", (error) => error.neq(RedirectError.of("AccessDenied"))),
            NotRedirected: () => bool(true),
          })),
      }),
    )),
);

export const maxAgeHonored = invariant(
  "maxAgeHonored",
  {
    id: "session/invariant/max-age-honored",
    title: "発行時点の認証からの経過時間が max_age を超えないか、そのリクエスト内で対象アカウントが認証した",
    basis: [applies(rq.coreMaxAge), byDecision(dc.maxAgeReauth)],
  },
  issuances.forall("issuance", (issuance) =>
    matchOption(requests.at(issuance.get("request")).get("maxAge"), {
      Some: arm("limit", (limit) =>
        issuance.get("at").sub(issuance.get("authTime")).le(durationSeconds(limit)).or(
          events.exists("event", (event) =>
            event.get("kind").eq(Operation.of("Login"))
              .and(event.get("request").eq(issuance.get("request")))
              .and(event.get("account").eq(issuance.get("account")))),
        )),
      None: () => bool(true),
    })),
);

export const hintHonored = invariant(
  "hintHonored",
  {
    id: "session/invariant/hint-honored",
    title: "id_token_hint と異なるアカウントにコードを発行しない",
    basis: [
      applies(rq.coreHint),
      partial(rq.coreSubOtherUser, "sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。"),
      partial(rq.coreSubPositiveOnly, "sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。"),
    ],
  },
  issuances.forall("issuance", (issuance) =>
    matchOption(requests.at(issuance.get("request")).get("idTokenHint"), {
      Some: arm("hinted", (hinted) => issuance.get("account").eq(hinted)),
      None: () => bool(true),
    })),
);

export const sessionAtIssuance = invariant(
  "sessionAtIssuance",
  {
    id: "session/invariant/session-at-issuance",
    title: "発行時点で、対象アカウントが開始元のブラウザにログインしている",
    basis: [
      partial(rq.coreAuthenticateCases, "利用者が未認証の場合だけを扱う。prompt=login の場合は別の不変条件が扱う。"),
      byDecision(dc.logoutMidway),
    ],
  },
  issuances.forall("issuance", (issuance) => issuance.get("hadSession")),
);

export const foreignBrowserDenied = invariant(
  "foreignBrowserDenied",
  {
    id: "session/invariant/foreign-browser-denied",
    title: "開始元と異なるブラウザの操作で、リクエストが進まない",
    basis: [byDecision(dc.sameBrowser)],
  },
  events.forall("event", (event) => event.get("browser").eq(requests.at(event.get("request")).get("browser")))
    .and(cancellations.forall("cancellation", (c) => c.get("browser").eq(requests.at(c.get("request")).get("browser")))),
);

export const singleExchange = invariant(
  "singleExchange",
  {
    id: "session/invariant/single-exchange",
    title: "1つのコードの交換は最大1回成功する",
    basis: [
      applies(rq.rfcCodeReuse),
      applies(rq.coreTokenValidationCodeUnused),
      partial(rq.rfcExchangeCodeValid, "有効性のうち、使用済みでないことだけを扱う。"),
      partial(rq.coreTokenValidationCodeValid, "有効性のうち、使用済みでないことだけを扱う。"),
    ],
  },
  grants.forall("first", (first) =>
    grants.forall("second", (second) => first.get("code").eq(second.get("code")).implies(first.get("token").eq(second.get("token"))))),
);

export const replayRevokesTokens = invariant(
  "replayRevokesTokens",
  {
    id: "session/invariant/replay-revokes-tokens",
    title: "再提示されたコードのトークンは有効でない",
    basis: [stricter(rq.rfcCodeRevoke, "SHOULD を必ず適用する。可能な場合に限る条件を設けない。")],
  },
  tokens.keys().forall("tokenId", (tokenId) =>
    replayed.contains(tokens.at(tokenId).get("code")).implies(
      tokens.at(tokenId).get("state").eq(TokenState.of("Revoked")),
    )),
);

export const exchangeBound = invariant(
  "exchangeBound",
  {
    id: "session/invariant/exchange-bound",
    title: "束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する",
    basis: [
      partial(rq.rfcExchangeClientId, "コードが発行された client_id との一致だけを扱う。クライアント認証がモデルに無いため、認証されたクライアントへの発行かは確認しない。"),
      partial(rq.coreTokenValidationCodeIssuedToClient, "コードが発行された client_id との一致だけを扱う。クライアント認証がモデルに無いため、認証されたクライアントへの発行かは確認しない。"),
      partial(rq.rfcExchangeRedirectUri, "値の一致だけを扱う。モデルの交換は redirect_uri を必ず持つため、欠落の検査は無い。"),
      applies(rq.coreTokenValidationRedirectUri),
      applies(rq.rfcCodeBound),
      applies(rq.pkceVerify),
      partial(rq.pkceBinding, "code_challenge の保持と照合だけを扱う。code_challenge_method を保持せず、S256 だけを扱う。"),
      applies(rq.rfcCodeExpire),
      partial(rq.rfcExchangeCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
      partial(rq.coreTokenValidationCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
    ],
  },
  grants.forall("grant", (grant) =>
    grant.get("client").eq(codes.at(grant.get("code")).get("client"))
      .and(grant.get("redirectUri").eq(codes.at(grant.get("code")).get("redirectUri")))
      .and(s256Challenge.call(grant.get("verifier")).eq(codes.at(grant.get("code")).get("codeChallenge")))
      .and(grant.get("at").lt(codes.at(grant.get("code")).get("expiresAt")))),
);

export const maxAgeZeroAuthenticated = invariant(
  "maxAgeZeroAuthenticated",
  {
    id: "session/invariant/max-age-zero-authenticated",
    title: "max_age=0 のとき、そのリクエスト内の認証なしにコードを発行しない",
    basis: [applies(rq.coreMaxAgeZero)],
  },
  issuances.forall("issuance", (issuance) =>
    matchOption(requests.at(issuance.get("request")).get("maxAge"), {
      Some: arm("limit", (limit) =>
        durationSeconds(limit).eq(int(0)).implies(
          events.exists("event", (event) =>
            event.get("kind").eq(Operation.of("Login"))
              .and(event.get("request").eq(issuance.get("request")))
              .and(event.get("account").eq(issuance.get("account")))),
        )),
      None: () => bool(true),
    })),
);

export const conflictRejected = invariant(
  "conflictRejected",
  {
    id: "session/invariant/conflict-rejected",
    title: "none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない",
    basis: [
      applies(rq.coreNoneCombination),
      partial(rq.coreRequestValidationError, "検証で見つけるエラーのうち、prompt の値の併用だけを扱う。"),
      stricter(rq.registrationCreateCombination, "併用しないことが推奨されるにとどまる要求を必須として扱い、併用を拒否する。"),
    ],
  },
  requests.keys().forall("request", (rid) =>
    requests.at(rid).get("prompts").contains(Prompt.of("None"))
      .or(requests.at(rid).get("prompts").contains(Prompt.of("Create")))
      .and(requests.at(rid).get("prompts").size().gt(int(1)))
      .implies(
        matchSum(requests.at(rid).get("state"), {
          Pending: () => bool(false),
          Issued: () => bool(false),
          Failed: () => bool(true),
        }),
      )),
);

export const invalidDestinationNotRedirected = invariant(
  "invalidDestinationNotRedirected",
  {
    id: "session/invariant/invalid-destination-not-redirected",
    title: "client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる",
    basis: [
      partial(rq.rfcRedirectErrorNoRedirect, "client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。"),
      stricter(rq.rfc9700RedirectExact, "ネイティブアプリの localhost の redirect_uri の例外を設けず、例外なく完全一致にする。"),
      applies(rq.rfc9700ExactEqual),
      applies(rq.coreRedirectUriExact),
      stricter(rq.rfcRegistrationRequired, "登録を求める対象をすべてのクライアントにする。クライアントの種別が未実装のため。"),
      partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。"),
    ],
  },
  requests.keys().forall("request", (rid) =>
    registeredRedirects.keys().contains(requests.at(rid).get("client")).not()
      .or(registeredRedirects.at(requests.at(rid).get("client")).contains(requests.at(rid).get("redirectUri")).not())
      .implies(
        matchSum(requests.at(rid).get("state"), {
          Pending: () => bool(false),
          Issued: () => bool(false),
          Failed: arm("failure", (failure) =>
            matchSum(failure, {
              Redirected: () => bool(false),
              NotRedirected: () => bool(true),
            })),
        }),
      )),
);

const issuedWith = (name: string, summary: string, prompts: readonly ("None" | "Login" | "Consent" | "SelectAccount" | "Create")[]) =>
  reach(
    name,
    summary,
    issuances.exists("issuance", (issuance) =>
      requests.at(issuance.get("request")).get("prompts").eq(setLit(Prompt, ...prompts.map((p) => Prompt.of(p))))),
  );

export const reachNone = issuedWith("reachNone", "prompt=none でコードを発行できる", ["None"]);
export const reachLogin = issuedWith("reachLogin", "prompt=login でコードを発行できる", ["Login"]);
export const reachConsent = issuedWith("reachConsent", "prompt=consent でコードを発行できる", ["Consent"]);
export const reachSelectAccount = issuedWith("reachSelectAccount", "prompt=select_account でコードを発行できる", ["SelectAccount"]);
export const reachCreate = issuedWith("reachCreate", "prompt=create でコードを発行できる", ["Create"]);
export const reachNoPrompt = issuedWith("reachNoPrompt", "prompt が無くてコードを発行できる", []);
export const reachExchange = reach("reachExchange", "コードの交換が成功する", grants.size().gt(int(0)));
export const reachReplayRevoked = reach(
  "reachReplayRevoked",
  "コードの再提示でトークンが失効する",
  tokens.keys().exists("tokenId", (tokenId) =>
    tokens.at(tokenId).get("state").eq(TokenState.of("Revoked"))
      .and(replayed.contains(tokens.at(tokenId).get("code")))),
);
export const reachNoRedirect = reach(
  "reachNoRedirect",
  "リダイレクトを伴わない失敗に到達する",
  requests.keys().exists("request", (rid) =>
    matchSum(requests.at(rid).get("state"), {
      Pending: () => bool(false),
      Issued: () => bool(false),
      Failed: arm("failure", (failure) =>
        matchSum(failure, { Redirected: () => bool(false), NotRedirected: () => bool(true) })),
    })),
);

export const reachLoginConsent = issuedWith("reachLoginConsent", "prompt=login consent でコードを発行できる", ["Login", "Consent"]);
export const reachSelectLogin = issuedWith("reachSelectLogin", "prompt=select_account login でコードを発行できる", ["SelectAccount", "Login"]);
export const reachMaxAge = reach(
  "reachMaxAge",
  "max_age を指定したリクエストでコードを発行できる",
  issuances.exists("issuance", (issuance) =>
    matchOption(requests.at(issuance.get("request")).get("maxAge"), {
      Some: () => bool(true),
      None: () => bool(false),
    })),
);
export const reachMaxAgeStale = reach(
  "reachMaxAgeStale",
  "max_age を超えた以前の認証があるとき、再認証でそれを置き換えてコードを発行できる",
  issuances.exists("issuance", (issuance) =>
    requests.at(issuance.get("request")).get("maxAge").eq(some(Duration.seconds(1))).and(
      events.exists("event", (event) =>
        event.get("kind").eq(Operation.of("Login"))
          .and(event.get("request").eq(issuance.get("request")))
          .and(event.get("account").eq(issuance.get("account")))
          .and(event.get("replacedExpired"))),
    )),
);
export const reachMaxAgeZero = reach(
  "reachMaxAgeZero",
  "max_age=0 のリクエストでコードを発行できる",
  issuances.exists("issuance", (issuance) =>
    requests.at(issuance.get("request")).get("maxAge").eq(some(Duration.seconds(0)))),
);
export const reachMaxAgeZeroConsent = reach(
  "reachMaxAgeZeroConsent",
  "max_age=0 のリクエストで、ログインの後に時刻が進み、同意して、コードを発行できる",
  issuances.exists("issuance", (issuance) =>
    requests.at(issuance.get("request")).get("maxAge").eq(some(Duration.seconds(0)))
      .and(issuance.get("at").gt(issuance.get("authTime")))
      .and(
        events.exists("event", (event) =>
          event.get("kind").eq(Operation.of("Login"))
            .and(event.get("request").eq(issuance.get("request")))
            .and(event.get("account").eq(issuance.get("account")))),
      )
      .and(
        events.exists("event", (event) =>
          event.get("kind").eq(Operation.of("Consent"))
            .and(event.get("request").eq(issuance.get("request")))
            .and(event.get("account").eq(issuance.get("account")))),
      )),
);
export const reachMaxAgeZeroTabs = reach(
  "reachMaxAgeZeroTabs",
  "同じブラウザの2つのリクエストが max_age=0 で、同じアカウントが時刻を変えて両方でログインし、別のタブのログインが認証時刻を進めた後、時刻が進んでも、再ログインなしで両方がコードを発行できる",
  issuances.exists("first", (first) =>
    issuances.exists("second", (second) =>
      matchOption(first.get("authenticatedAt"), {
        Some: arm("firstLogin", (firstLogin) =>
          matchOption(second.get("authenticatedAt"), {
            Some: arm("secondLogin", (secondLogin) =>
              first.get("request").neq(second.get("request"))
                .and(first.get("account").eq(second.get("account")))
                .and(requests.at(first.get("request")).get("browser").eq(requests.at(second.get("request")).get("browser")))
                .and(requests.at(first.get("request")).get("maxAge").eq(some(Duration.seconds(0))))
                .and(requests.at(second.get("request")).get("maxAge").eq(some(Duration.seconds(0))))
                .and(firstLogin.lt(first.get("authTime")))
                .and(first.get("authTime").eq(secondLogin))
                .and(second.get("authTime").eq(secondLogin))
                .and(first.get("at").gt(first.get("authTime")))
                .and(second.get("at").gt(second.get("authTime")))),
            None: () => bool(false),
          })),
        None: () => bool(false),
      }))),
);
export const reachHint = reach(
  "reachHint",
  "id_token_hint を指定したリクエストでコードを発行できる",
  issuances.exists("issuance", (issuance) =>
    matchOption(requests.at(issuance.get("request")).get("idTokenHint"), {
      Some: () => bool(true),
      None: () => bool(false),
    })),
);
export const reachHintMismatch = reach(
  "reachHintMismatch",
  "id_token_hint と異なるアカウントがログインし、prompt=none ではないリクエストが login_required で失敗する",
  requests.keys().exists("request", (rid) =>
    matchOption(requests.at(rid).get("idTokenHint"), {
      Some: arm("hinted", (hinted) =>
        requests.at(rid).get("prompts").contains(Prompt.of("None")).not()
          .and(sessions.at(requests.at(rid).get("browser")).keys().exists("account", (account) => account.neq(hinted)))
          .and(
            matchSum(requests.at(rid).get("state"), {
              Pending: () => bool(false),
              Issued: () => bool(false),
              Failed: arm("failure", (failure) =>
                matchSum(failure, {
                  Redirected: arm("error", (error) => error.eq(RedirectError.of("LoginRequired"))),
                  NotRedirected: () => bool(false),
                })),
            }),
          )),
      None: () => bool(false),
    })),
);
export const reachSelectLoginConsent = issuedWith(
  "reachSelectLoginConsent",
  "prompt=select_account login consent でコードを発行できる",
  ["SelectAccount", "Login", "Consent"],
);
export const reachMaxAgeHint = reach(
  "reachMaxAgeHint",
  "max_age と id_token_hint を同時に指定したリクエストでコードを発行できる",
  issuances.exists("issuance", (issuance) =>
    matchOption(requests.at(issuance.get("request")).get("maxAge"), {
      Some: () =>
        matchOption(requests.at(issuance.get("request")).get("idTokenHint"), {
          Some: () => bool(true),
          None: () => bool(false),
        }),
      None: () => bool(false),
    })),
);
export const reachLoginHint = reach(
  "reachLoginHint",
  "prompt=login と id_token_hint を同時に指定したリクエストでコードを発行できる",
  issuances.exists("issuance", (issuance) =>
    requests.at(issuance.get("request")).get("prompts").eq(setLit(Prompt, Prompt.of("Login"))).and(
      matchOption(requests.at(issuance.get("request")).get("idTokenHint"), {
        Some: () => bool(true),
        None: () => bool(false),
      }),
    )),
);
export const reachTwoRequests = reach(
  "reachTwoRequests",
  "2つのリクエストがそれぞれコードを発行する",
  issuances.exists("first", (first) =>
    issuances.exists("second", (second) => first.get("request").neq(second.get("request")))),
);
export const reachCancelled = reach("reachCancelled", "操作の取り消しでリクエストが失敗する", cancellations.size().gt(int(0)));
export const reachLogoutMidway = reach(
  "reachLogoutMidway",
  "操作の途中のログアウトで、選択済みのアカウントがログインしていない操作待ちになる",
  requests.keys().exists("request", (rid) =>
    matchSum(requests.at(rid).get("state"), {
      Pending: arm("pending", (pending) =>
        matchOption(pending.get("selected"), {
          Some: arm("account", (account) => sessions.at(requests.at(rid).get("browser")).has(account).not()),
          None: () => bool(false),
        })),
      Issued: () => bool(false),
      Failed: () => bool(false),
    })),
);
export const reachCodeExpired = reach(
  "reachCodeExpired",
  "未使用のコードが有効期限を過ぎる",
  codes.keys().exists("codeId", (codeId) =>
    matchSum(codes.at(codeId).get("state"), {
      Issued: () => clock.ge(codes.at(codeId).get("expiresAt")),
      Used: () => bool(false),
    })),
);
export const reachConflictRejected = reach(
  "reachConflictRejected",
  "併用できない prompt のリクエストが失敗する",
  requests.keys().exists("request", (rid) =>
    requests.at(rid).get("prompts").size().gt(int(1)).and(
      matchSum(requests.at(rid).get("state"), {
        Pending: () => bool(false),
        Issued: () => bool(false),
        Failed: arm("failure", (failure) =>
          matchSum(failure, {
            Redirected: arm("error", (error) => error.eq(RedirectError.of("InvalidRequest"))),
            NotRedirected: () => bool(false),
          })),
      }),
    )),
);

export const invariants = [
  consentRequired, loginPromptHonored, selectPromptHonored, consentPromptHonored, createPromptHonored,
  nonePendingNever, maxAgeHonored, hintHonored, sessionAtIssuance, foreignBrowserDenied, singleExchange,
  replayRevokesTokens, exchangeBound, maxAgeZeroAuthenticated, conflictRejected, invalidDestinationNotRedirected,
] as const;

export const reaches = [
  reachNone, reachLogin, reachConsent, reachSelectAccount, reachCreate, reachNoPrompt, reachExchange,
  reachReplayRevoked, reachNoRedirect, reachLoginConsent, reachSelectLogin, reachMaxAge, reachMaxAgeStale,
  reachMaxAgeZero, reachMaxAgeZeroConsent, reachMaxAgeZeroTabs, reachHint, reachHintMismatch, reachTwoRequests, reachCancelled, reachLogoutMidway, reachCodeExpired,
  reachConflictRejected, reachSelectLoginConsent, reachMaxAgeHint, reachLoginHint,
] as const;
