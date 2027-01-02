import {
  any,
  applies,
  arm,
  bool,
  boolT,
  byDecision,
  demonstrates,
  durationSeconds,
  ifElse,
  int,
  intT,
  invariant,
  letIn,
  mapLit,
  matchOption,
  matchResult,
  matchSum,
  none,
  optionOf,
  partial,
  reach,
  setLit,
  setOf,
  some,
  stricter,
} from "../../src/dsl/core.ts";
import type { ConstraintSpec } from "../../src/dsl/core.ts";
import * as dc from "./decisions.ts";
import { errorToRegisteredClient } from "./parameters.ts";
import * as rq from "./requirements.ts";
import { effectiveApplicationType, loopbackHosts, parseRedirectUri, registeredClients } from "./redirect-uri.ts";
import { requestedScopes } from "./oauth-scope.ts";
import { checkTokenRequest, providerMetadata, tokenErrorOf, tokenErrorResponse, tokenResponse } from "./http.ts";
import { authenticationContext, idTokenLifetime, issuer } from "./id-token.ts";
import { clientAuthenticated } from "./client-auth.ts";
import { discoverable } from "./client-document-samples.ts";
import { codeDiscardable, requestDiscardable, tokenDiscardable } from "./discardable-records.ts";
import { requestCookieLimit, retainedRequestCookies } from "./request-cookie-limit.ts";
import { authorizationResponse, signInResponse, startResponse } from "./response.ts";
import {
  accessTokenLifetime, cancelRequest, completeRequest, exchangeCode, giveConsent, loginAccount, nextOperation, registerAccount, renewable, renewSessions, s256Challenge, selectAccount,
} from "./rules.ts";
import { accessTokenRepresentatives, browserRepresentatives, grantedScopeTable, requestSecretRepresentatives, scopeTable, secretRepresentatives } from "./abstractions.ts";
import { browserIdOf, codeIdOf, requestBindingOf, secretDigestOf } from "./confidential-values.ts";
import { userInfo } from "./user-info.ts";
import { fullAccountClaims, securityInvariants, securityReaches } from "./security.ts";
import { AccessToken, AccountId, AcrValue, Advance, ApplicationType, AuthorizationCode, AuthorizationResponse, AuthorizationResponseInput, AuthRequest, BasicCredential, BodySecret, BrowserId, BrowserSecret, CodeId, Context, Decision, ErrorPage, InteractionPage, Refusal, refusalReasons, ChallengeMethodParam, ClientAuthentication, ClientCredentials, ClaimName, ClientId, ClientSecret, ClientState, CodeChallenge, CodeVerifier, Consent, Duration, ErrorCode, ExchangeInput, Failure, GrantTypeParam, HeaderCredentials, HeaderValue, MetadataValue, NoRedirectReason, Nonce, Operation, PageReason, PkceRequirement, Prompt, RedirectError, RedirectUri, RequestBindingId, RequestCookie, RequestId, RequestObjectUse, RequestSecret, RequestState, ResponseTypeParam, GrantedScope, Scope, ScopeParam, ScopeToken, SignInResponse, StartResponse, Token, TokenError, TokenId, TokenParams, TokenState, UriParts, UriScheme } from "./types.ts";
import {
  accountIds,
  accounts,
  browserIds,
  cancellations,
  clientCandidates,
  clock,
  codes,
  codeValues,
  consents,
  expectedSourceOf,
  contextOf,
  credentialChoices,
  events,
  failedOperations,
  grants,
  issuances,
  replayed,
  requestCookieChoices,
  requestIds,
  requests,
  sessions,
  sessionOf,
  emptiedCookies,
  settings,
  submissions,
  tokens,
  verifierChoices,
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
    title: "必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウント、クライアント、登録内容の出どころの組の同意が記録されている",
    basis: [
      partial(rq.cimdDecisionScope, "同意をクライアントごとに記録することだけを扱う。resource パラメーターには対応していない。"),
      partial(rq.rfcRepeatedAuthorization, "登録に対する同意を、文書で登録するクライアントのリクエストに使わない。文書で登録するクライアントと、登録済みの公開クライアントは認証しないが、同じ出どころの以前の同意があれば、画面を出さずに認可コードを返す。"),
      byDecision(dc.consentRequiredDecision),
      byDecision(dc.registrationSourceRecorded),
    ],
  },
  issuances.forall("issuance", (issuance) =>
    requests.at(issuance.get("request")).get("scopes").forall("scope", (scope) =>
      consents.contains(Consent.make({
        account: issuance.get("account"),
        client: requests.at(issuance.get("request")).get("client"),
        source: expectedSourceOf(requests.at(issuance.get("request")).get("client")),
        scope,
      })))),
);

const noScopes = setLit(Scope);

const withinRegistration = (client: ReturnType<typeof ClientId.lit>, scopes: typeof noScopes) =>
  scopes.forall("scope", (scope) => registeredClients.keys().contains(client).and(registeredClients.at(client).get("scopes").contains(scope)));

export const scopesWithinRegistration = invariant(
  "scopesWithinRegistration",
  {
    id: "session/invariant/scopes-within-registration",
    title: "認可リクエスト、認可コード、アクセストークンの scope は、クライアントの登録内容に含まれる",
    basis: [
      applies(rq.rfcScopeMayIgnore),
      applies(rq.rfcScopeByClient),
      applies(rq.rfc9700MinimumPrivilege),
      byDecision(dc.scopeLimitedByRegistration),
    ],
  },
  requests.keys().forall("request", (rid) => withinRegistration(requests.at(rid).get("client"), requests.at(rid).get("scopes")))
    .and(codes.keys().forall("code", (code) => withinRegistration(codes.at(code).get("client"), codes.at(code).get("scopes"))))
    .and(tokens.keys().forall("token", (token) => withinRegistration(tokens.at(token).get("client"), tokens.at(token).get("scopes")))),
);

export const reachUnregisteredScopeDropped = reach(
  "reachUnregisteredScopeDropped",
  "登録内容に無い scope を含むリクエストが、その scope を除いてコードの発行まで進む",
  requests.keys().exists("request", (rid) =>
    requestedScopes.call(submissions.at(rid).get("scope")).exists("scope", (scope) => requests.at(rid).get("scopes").contains(scope).not())
      .and(matchSum(requests.at(rid).get("state"), { Pending: () => bool(false), Issued: () => bool(true), Failed: () => bool(false) }))),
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
        "失敗するときに、利用者の取り消しの access_denied ではなくエラーコードを返すことまでを確認する。操作が必要だったリクエストが失敗になることは、確認しない。エラーコードを返すのは、登録済みのクライアントだけである。",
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
      partial(rq.coreHint, errorToRegisteredClient),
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
    title: "発行時点で、対象アカウントが操作したブラウザにログインしていて、その認証時刻がコードの認証時刻と等しい",
    basis: [
      partial(rq.coreAuthenticateCases, "利用者が未認証の場合だけを扱う。prompt=login の場合は別の不変条件が扱う。"),
      byDecision(dc.logoutMidway),
      byDecision(dc.actingBrowserLogin),
    ],
  },
  issuances.forall("issuance", (issuance) => issuance.get("sessionAt").eq(some(issuance.get("authTime")))),
);

export const authTimeCoversRequestLogin = invariant(
  "authTimeCoversRequestLogin",
  {
    id: "session/invariant/auth-time-covers-request-login",
    title: "そのリクエスト内で認証していれば、コードの認証時刻は、その認証の時刻以上である",
    basis: [byDecision(dc.loginNotOlderThanRequest)],
  },
  issuances.forall("issuance", (issuance) =>
    matchOption(issuance.get("authenticatedAt"), {
      Some: arm("login", (login) => issuance.get("authTime").ge(login)),
      None: () => bool(true),
    })),
);

const bindingOf = (rid: ReturnType<typeof RequestId.lit>) => some(requests.at(rid).get("binding"));
const expiryOf = (rid: ReturnType<typeof RequestId.lit>) => requests.at(rid).get("expiresAt");

export const foreignBrowserDenied = invariant(
  "foreignBrowserDenied",
  {
    id: "session/invariant/foreign-browser-denied",
    title: "開始時に発行した Cookie の値を示さない操作で、リクエストが進まず、コードも発行しない",
    basis: [byDecision(dc.sameBrowser), byDecision(dc.requestCookie)],
  },
  events.forall("event", (event) => event.get("presented").eq(bindingOf(event.get("request"))))
    .and(cancellations.forall("cancellation", (c) => c.get("presented").eq(bindingOf(c.get("request")))))
    .and(failedOperations.forall("failedOperation", (f) => f.get("presented").eq(bindingOf(f.get("request")))))
    .and(issuances.forall("issuance", (issuance) => issuance.get("presented").eq(bindingOf(issuance.get("request"))))),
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
    title: "認証に成功した発行先のクライアントが再提示したコードのトークンは有効でない",
    basis: [
      partial(rq.rfcCodeRevoke, "出どころの変わらないコードを、発行先のクライアントが認証に成功して再提示した場合だけを扱い、その場合は必ず失効させる。認証に失敗した再提示と、発行先と異なるクライアントの提示では失効させない。"),
      byDecision(dc.authenticateBeforeCode),
      byDecision(dc.issuedClientBeforeReplay),
    ],
  },
  tokens.keys().forall("tokenId", (tokenId) =>
    replayed.forall("replay", (replay) =>
      replay.get("code").eq(tokens.at(tokenId).get("code")).and(replay.get("client").eq(tokens.at(tokenId).get("client"))).implies(
        tokens.at(tokenId).get("state").eq(TokenState.of("Revoked")),
      ))),
);

export const exchangeBound = invariant(
  "exchangeBound",
  {
    id: "session/invariant/exchange-bound",
    title: "束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する",
    basis: [
      partial(rq.rfcExchangeClientId, "コードが発行された client_id との一致だけを扱う。クライアント認証は grantAuthenticated が確認する。"),
      partial(rq.coreTokenValidationCodeIssuedToClient, "コードが発行された client_id との一致だけを扱う。クライアント認証は grantAuthenticated が確認する。"),
      partial(rq.rfcExchangeRedirectUri, "値の一致だけを扱う。欠落は checkTokenRequest が扱う。"),
      applies(rq.coreTokenValidationRedirectUri),
      applies(rq.rfcCodeBound),
      applies(rq.pkceVerify),
      applies(rq.rfc9700PkceEnforce),
      applies(rq.rfc9700PkceDowngrade),
      partial(rq.pkceBinding, "code_challenge の保持と照合だけを扱う。code_challenge_method を保持せず、S256 だけを扱う。"),
      applies(rq.rfcCodeExpire),
      partial(rq.rfcExchangeCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
      partial(rq.coreTokenValidationCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
    ],
  },
  grants.forall("grant", (grant) =>
    grant.get("client").eq(codes.at(grant.get("code")).get("client"))
      .and(grant.get("redirectUri").eq(codes.at(grant.get("code")).get("redirectUri")))
      .and(
        matchOption(grant.get("verifier"), {
          Some: arm("presented", (presented) => codes.at(grant.get("code")).get("codeChallenge").eq(some(s256Challenge.call(presented)))),
          None: () => codes.at(grant.get("code")).get("codeChallenge").eq(none(CodeChallenge)),
        }),
      )
      .and(grant.get("at").lt(codes.at(grant.get("code")).get("expiresAt")))),
);

const acceptedByRegistration = (client: ReturnType<typeof ClientId.lit>, credentials: ReturnType<typeof ClientCredentials.of>) =>
  registeredClients.keys().contains(client).and(
    matchSum(registeredClients.at(client).get("authentication"), {
      NoAuthentication: () => credentials.eq(ClientCredentials.of("NoCredentials")),
      SecretBasic: arm("basicDigest", (digest) =>
        matchSum(credentials, {
          NoCredentials: () => bool(false),
          BasicCredentials: arm("basic", (secret) => secretDigestOf.call(secret).eq(digest)),
          PostCredentials: () => bool(false),
        })),
      SecretPost: arm("postDigest", (digest) =>
        matchSum(credentials, {
          NoCredentials: () => bool(false),
          BasicCredentials: () => bool(false),
          PostCredentials: arm("post", (secret) => secretDigestOf.call(secret).eq(digest)),
        })),
    }),
  ).or(discoverable(client).and(credentials.eq(ClientCredentials.of("NoCredentials"))));

export const grantAuthenticated = invariant(
  "grantAuthenticated",
  {
    id: "session/invariant/grant-authenticated",
    title: "登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う",
    basis: [
      applies(rq.cimdAuthRejectCredentials),
      applies(rq.rfcExchangeRequireClientAuth),
      applies(rq.rfcExchangeAuthenticateClient),
      applies(rq.coreTokenValidationClientAuth),
      applies(rq.rfcClientIdNotAlone),
      stricter(rq.rfcPublicAuthNotRelied, "公開クライアントには認証の方法を設けない。"),
      byDecision(dc.registeredMethodOnly),
      byDecision(dc.publicWithoutCredentials),
    ],
  },
  grants.forall("grant", (grant) => acceptedByRegistration(grant.get("client"), grant.get("credentials"))),
);

type RequestX = ReturnType<typeof RequestId.lit>;
const openidScopes = setLit(ScopeParam, ...scopeTable.filter(([, , understood]) => understood.some((scope) => scope === "Openid")).map(([, value]) => ScopeParam.lit(value)));
const lacksOpenid = (rid: RequestX) => openidScopes.contains(submissions.at(rid).get("scope")).not();
const lacksS256 = (rid: RequestX) =>
  submissions.at(rid).get("codeChallenge").neq(none(CodeChallenge)).and(submissions.at(rid).get("challengeMethod").neq(ChallengeMethodParam.lit("S256")));

export const unsupportedParametersRejected = invariant(
  "unsupportedParametersRejected",
  {
    id: "session/invariant/unsupported-parameters-rejected",
    title:
      "形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する",
    basis: [
      applies(rq.rfcParameterOnce),
      partial(rq.coreRequestNotSupported, errorToRegisteredClient),
      partial(rq.coreRequestUriNotSupported, errorToRegisteredClient),
      partial(rq.rfcResponseTypeError, errorToRegisteredClient),
      applies(rq.rfcUnsupportedResponseType),
      applies(rq.rfcInvalidScope),
      applies(rq.coreTokenValidationOidcRequest),
      partial(rq.pkceUnsupportedTransform, errorToRegisteredClient),
      byDecision(dc.openidOnly),
      byDecision(dc.s256Only),
      byDecision(dc.malformedParameters),
      byDecision(dc.parameterOrder),
    ],
  },
  requests.keys().forall("request", (rid) => {
    const given = submissions.at(rid);
    const wellFormed = given.get("malformed").not();
    const uses = (use: "Absent" | "Request" | "RequestUri") => given.get("requestObject").eq(RequestObjectUse.of(use));
    const accepted = wellFormed
      .and(uses("Absent"))
      .and(given.get("responseType").eq(ResponseTypeParam.lit("code")))
      .and(lacksOpenid(rid).not())
      .and(lacksS256(rid).not());
    return matchSum(requests.at(rid).get("state"), {
      Pending: () => accepted,
      Issued: () => accepted,
      Failed: arm("failure", (failure) =>
        matchSum(failure, {
          NotRedirected: () => bool(true),
          Redirected: arm("error", (error) =>
            error.eq(RedirectError.of("RequestNotSupported")).eq(wellFormed.and(uses("Request")))
              .and(error.eq(RedirectError.of("RequestUriNotSupported")).eq(wellFormed.and(uses("RequestUri"))))
              .and(error.eq(RedirectError.of("UnsupportedResponseType")).implies(given.get("responseType").eq(ResponseTypeParam.lit("token"))))
              .and(error.eq(RedirectError.of("InvalidScope")).implies(lacksOpenid(rid)))
              .and(
                given.get("malformed").or(lacksS256(rid).and(uses("Absent")).and(lacksOpenid(rid).not()).and(given.get("responseType").eq(ResponseTypeParam.lit("code"))))
                  .implies(error.eq(RedirectError.of("InvalidRequest"))),
              )),
        })),
    });
  }),
);

const redirectedWith = (rid: RequestX, error: "InvalidRequest" | "InvalidScope") =>
  requests.at(rid).get("state").eq(RequestState.of("Failed", Failure.of("Redirected", RedirectError.of(error))));

export const reachPlainRejected = reach(
  "reachPlainRejected",
  "code_challenge_method を省略したことだけを理由に、リクエストが invalid_request で失敗する",
  requests.keys().exists("request", (rid) =>
    submissions.at(rid).get("challengeMethod").eq(ChallengeMethodParam.lit(""))
      .and(submissions.at(rid).get("codeChallenge").neq(none(CodeChallenge)))
      .and(submissions.at(rid).get("malformed").not())
      .and(submissions.at(rid).get("responseType").eq(ResponseTypeParam.lit("code")))
      .and(redirectedWith(rid, "InvalidRequest"))),
);
export const reachNonOidcRejected = reach(
  "reachNonOidcRejected",
  "openid の無いリクエストが invalid_scope で失敗する",
  requests.keys().exists("request", (rid) => redirectedWith(rid, "InvalidScope")),
);

export const reachScopeWithoutOpenidRejected = reach(
  "reachScopeWithoutOpenidRejected",
  "登録内容に含まれる値が残っても、openid が残らないリクエストは invalid_scope で失敗する",
  requests.keys().exists("request", (rid) =>
    requests.at(rid).get("scopes").size().gt(int(0))
      .and(requests.at(rid).get("scopes").contains(Scope.of("Openid")).not())
      .and(redirectedWith(rid, "InvalidScope"))),
);

const errorCodes: readonly (readonly [Parameters<typeof RedirectError.of>[0], string])[] = [
  ["InvalidRequest", "invalid_request"],
  ["LoginRequired", "login_required"],
  ["AccountSelectionRequired", "account_selection_required"],
  ["ConsentRequired", "consent_required"],
  ["AccessDenied", "access_denied"],
  ["UnsupportedResponseType", "unsupported_response_type"],
  ["InvalidScope", "invalid_scope"],
  ["RequestNotSupported", "request_not_supported"],
  ["RequestUriNotSupported", "request_uri_not_supported"],
];
const failedWith = (rid: RequestX, code: ReturnType<typeof ErrorCode.lit>) =>
  errorCodes
    .map(([error, wire]) => requests.at(rid).get("state").eq(RequestState.of("Failed", Failure.of("Redirected", RedirectError.of(error)))).and(code.eq(ErrorCode.lit(wire))))
    .reduce((found, x) => found.or(x));

const fixedPage = AuthorizationResponse.of("ShowError", ErrorPage.make({ status: int(400), reason: PageReason.of("UnknownRequest") }));

// 応答を作る操作が、どの認可コードを発行していても、していなくても、同じ条件を満たすことを調べる
const issuedChoices = codeValues.map("issuedValue", (value) => some(value)).union(setLit(optionOf(AuthorizationCode), none(AuthorizationCode)));

type AuthRequestX = ReturnType<typeof AuthRequest.make>;
type ActorX = ReturnType<typeof BrowserId.lit>;
type IssuedX = Parameters<typeof AuthorizationResponseInput.make>[0]["issued"];
type RefusalX = Parameters<typeof AuthorizationResponseInput.make>[0]["refusal"];
type RequestOptionX = Parameters<typeof AuthorizationResponseInput.make>[0]["request"];
type ContextX = ReturnType<typeof Context.make>;

type PresentedX = Parameters<typeof AuthorizationResponseInput.make>[0]["presented"];

const respondedTo = (request: RequestOptionX, presented: PresentedX, context: ContextX, issued: IssuedX, refusal: RefusalX) =>
  authorizationResponse.call(AuthorizationResponseInput.make({ request, presented, context, now: clock, issued, refusal }));

const respondedWithCookie = (req: AuthRequestX, actor: ActorX, issued: IssuedX, refusal: RefusalX = none(Refusal)) =>
  respondedTo(some(req), some(req.get("binding")), contextOf(actor), issued, refusal);

const refusalChoices = setLit(optionOf(Refusal), none(Refusal), ...refusalReasons.map((r) => some(Refusal.of(r))));

type BoolX = ReturnType<typeof bool>;
type AccountX = ReturnType<typeof AccountId.lit>;

type AdvanceResultX = ReturnType<typeof selectAccount.call>;

const succeeds = (result: AdvanceResultX): BoolX =>
  matchResult(result, {
    Ok: arm("advance", (advance) =>
      matchSum(advance.get("request").get("state"), { Pending: () => bool(true), Issued: () => bool(true), Failed: () => bool(false) })),
    Err: () => bool(false),
  });

const refused = (result: AdvanceResultX): BoolX => matchResult(result, { Ok: () => bool(false), Err: () => bool(true) });

// 画面を作る規則の誤りを検出できるよう、画面の値は操作の結果で述べる
const screenMatches = (rid: ReturnType<typeof RequestId.lit>, page: ReturnType<typeof InteractionPage.make>, actor: ActorX): BoolX =>
  matchSum(requests.at(rid).get("state"), {
    Pending: arm("waiting", (waiting): BoolX => {
      const req = requests.at(rid);
      const presented = some(req.get("binding"));
      const asks = (operation: "Create" | "SelectAccount" | "Login" | "Consent") =>
        nextOperation.call(req, waiting, contextOf(actor), clock).eq(Decision.of("NeedsOperation", Operation.of(operation)));
      const selecting = (account: AccountX) => selectAccount.call(req, presented, account, contextOf(actor), clock);
      const loggingIn = (account: AccountX) => loginAccount.call(req, presented, account, contextOf(actor), clock);
      const consenting = (account: AccountX) => giveConsent.call(req, presented, account, contextOf(actor), clock);
      const anyRegisteredLogsIn = () => accountIds.forall("account", (account) => accounts.contains(account).implies(succeeds(loggingIn(account))));
      return matchSum(page.get("screen"), {
        Create: () => asks("Create"),
        SelectAccount: arm("offered", (offered) =>
          asks("SelectAccount")
            .and(offered.size().gt(int(0)))
            .and(offered.forall("account", (account) => succeeds(selecting(account))))
            .and(accountIds.forall("account", (account) => succeeds(selecting(account)).implies(offered.contains(account))))),
        Login: arm("target", (target) =>
          asks("Login").and(matchSum(target, {
            AnyAccount: () => anyRegisteredLogsIn(),
            Suggested: () => anyRegisteredLogsIn(),
            Required: arm("required", (required) =>
              accounts.contains(required).implies(succeeds(loggingIn(required)))
                .and(accountIds.forall("account", (account) => account.neq(required).implies(succeeds(loggingIn(account)).not())))),
          }))),
        Consent: arm("asked", (asked) =>
          asks("Consent")
            .and(asked.get("scopes").eq(req.get("scopes")))
            .and(matchOption(asked.get("account"), {
              Some: arm("shownAccount", (shownAccount) =>
                succeeds(consenting(shownAccount))
                  .and(accountIds.forall("account", (account) => account.neq(shownAccount).implies(refused(consenting(account)))))),
              None: () => bool(false),
            }))),
      });
    }),
    Issued: () => bool(false),
    Failed: () => bool(false),
  });

const readyToComplete = (rid: ReturnType<typeof RequestId.lit>, actor: ActorX): BoolX =>
  matchSum(requests.at(rid).get("state"), {
    Pending: arm("waiting", (waiting) =>
      matchSum(nextOperation.call(requests.at(rid), waiting, contextOf(actor), clock), {
        NeedsOperation: () => bool(false),
        Ready: () => bool(true),
      })),
    Issued: () => bool(false),
    Failed: () => bool(false),
  });

export const authorizationResponseBound = invariant(
  "authorizationResponseBound",
  {
    id: "session/invariant/authorization-response",
    title:
      "期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない",
    basis: [
      applies(rq.rfcResponseState),
      applies(rq.rfcErrorCodes),
      applies(rq.rfcRedirectErrorNoRedirect),
      applies(rq.rfc9207Iss),
      applies(rq.cimdResponseIss),
      applies(rq.rfc9700No307),
      applies(rq.rfc9700Use303),
      byDecision(dc.issuerInResponse),
      byDecision(dc.errorPageStatus),
      byDecision(dc.interactionPageStatus),
      byDecision(dc.responseAsData),
      byDecision(dc.codeShownOnce),
      byDecision(dc.nextStepAfterRefusal),
    ],
  },
  requests.keys().forall("request", (rid) => clock.lt(expiryOf(rid)).implies(browserIds.forall("actor", (actor) => issuedChoices.forall("issuedCode", (issuedCode) => refusalChoices.forall("refused", (refused) =>
    matchSum(respondedWithCookie(requests.at(rid), actor, issuedCode, refused), {
      Interact: arm("page", (page) =>
        page.get("status").eq(int(200))
          .and(page.get("client").eq(submissions.at(rid).get("client")))
          .and(page.get("refusal").eq(refused))
          .and(screenMatches(rid, page, actor))),
      Complete: () => readyToComplete(rid, actor),
      Redirect: arm("redirect", (redirect) =>
        redirect.get("destination").eq(submissions.at(rid).get("redirectUri"))
          .and(redirect.get("status").eq(int(303)))
          .and(redirect.get("clientState").eq(submissions.at(rid).get("clientState")))
          .and(redirect.get("issuer").eq(issuer))
          .and(matchSum(redirect.get("result"), {
            CodeIssued: arm("issued", (issued) =>
              issuances.exists("issuance", (issuance) => issuance.get("request").eq(rid).and(issuance.get("code").eq(codeIdOf.call(issued))))
                .and(issuedCode.eq(some(issued)))),
            ErrorReturned: arm("returned", (returned) => failedWith(rid, returned)),
          }))),
      ShowError: arm("page", (page) =>
        page.get("status").eq(int(400))
          .and(matchSum(requests.at(rid).get("state"), {
            Pending: () => bool(false),
            Issued: arm("codeId", (codeId) =>
              page.get("reason").eq(PageReason.of("AlreadyCompleted")).and(matchOption(issuedCode, {
                Some: arm("other", (other) => codeIdOf.call(other).neq(codeId)),
                None: () => bool(true),
              }))),
            Failed: arm("failure", (failure) =>
              matchSum(failure, {
                Redirected: () => bool(false),
                NotRedirected: arm("reason", (reason) =>
                  page.get("reason").eq(PageReason.of("UnknownClient")).eq(reason.eq(NoRedirectReason.of("UnknownClient")))
                    .and(page.get("reason").neq(PageReason.of("AlreadyCompleted")))),
              })),
          }))),
    })))))),
);

const presentedValues = setLit(
  optionOf(RequestBindingId),
  none(RequestBindingId),
  some(RequestBindingId.lit("h1")),
  some(RequestBindingId.lit("h2")),
);

export const foreignResponseFixed = invariant(
  "foreignResponseFixed",
  {
    id: "session/invariant/foreign-response-fixed",
    title: "開始時に発行した Cookie の値を示さないブラウザと、存在しないリクエストの識別子には、リクエストの状態を含まない同じ固定の画面を返す",
    basis: [byDecision(dc.sameBrowser), byDecision(dc.fixedScreenForOtherBrowser)],
  },
  requests.keys().forall("request", (rid) =>
    presentedValues.forall("presented", (presented) =>
      presented.neq(bindingOf(rid)).implies(
        browserIds.forall("actor", (actor) =>
          issuedChoices.forall("issuedCode", (issuedCode) =>
            refusalChoices.forall("refused", (refused) =>
              respondedTo(some(requests.at(rid)), presented, contextOf(actor), issuedCode, refused).eq(fixedPage)))),
      )))
    .and(presentedValues.forall("presented", (presented) =>
      browserIds.forall("actor", (actor) =>
        issuedChoices.forall("issuedCode", (issuedCode) =>
          respondedTo(none(AuthRequest), presented, contextOf(actor), issuedCode, none(Refusal)).eq(fixedPage))))),
);

const requestSecretValues = setLit(RequestSecret, ...requestSecretRepresentatives.map(([, value]) => RequestSecret.lit(value)));

type RequestIdX = ReturnType<typeof RequestId.lit>;
type RequestsX = Parameters<typeof startResponse.call>[0];
type RequestCookiesX = Parameters<typeof startResponse.call>[3];

const noRequestCookies = mapLit(RequestId, optionOf(RequestBindingId), []);

export const requestCookieMatchesRequest = invariant(
  "requestCookieMatchesRequest",
  {
    id: "session/invariant/request-cookie-matches-request",
    title: "開始の応答は、開始が状態に反映されたかによらず、リクエストが期限内の操作待ちで、値のダイジェストが一致するときだけ、リクエストの Cookie の値を返す",
    basis: [byDecision(dc.requestCookie)],
  },
  browserIds.forall("actor", (actor) =>
    requestSecretValues.forall("secret", (secret) => {
      const cookieFor = (recorded: RequestsX, rid: RequestIdX) =>
        matchOption(startResponse.call(recorded, rid, secret, noRequestCookies, contextOf(actor), clock, none(AuthorizationCode), none(Refusal)).get("requestCookie"), {
          Some: arm("cookie", (cookie) => some(cookie.get("secret"))),
          None: () => none(RequestSecret),
        });
      return requests.keys().forall("request", (rid) => {
        const awaiting: BoolX = matchSum(requests.at(rid).get("state"), { Pending: () => bool(true), Issued: () => bool(false), Failed: () => bool(false) });
        return cookieFor(requests, rid).eq(
          ifElse(
            awaiting.and(clock.lt(expiryOf(rid))).and(some(requestBindingOf.call(secret)).eq(bindingOf(rid))),
            some(secret),
            none(RequestSecret),
          ),
        );
      }).and(requestIds.forall("request", (rid) => cookieFor(mapLit(RequestId, AuthRequest, []), rid).eq(none(RequestSecret))));
    })),
);

export const requestCookieExpiresWithRequest = invariant(
  "requestCookieExpiresWithRequest",
  {
    id: "session/invariant/request-cookie-expires-with-request",
    title: "開始の応答がリクエストの Cookie の値を返すとき、Max-Age は、リクエストの期限までの残り秒数と等しく、1以上である",
    basis: [byDecision(dc.requestCookieLifetime)],
  },
  browserIds.forall("actor", (actor) =>
    requestSecretValues.forall("secret", (secret) =>
      requests.keys().forall("request", (rid) =>
        matchOption(startResponse.call(requests, rid, secret, noRequestCookies, contextOf(actor), clock, none(AuthorizationCode), none(Refusal)).get("requestCookie"), {
          Some: arm("cookie", (cookie) => clock.add(cookie.get("maxAge")).eq(expiryOf(rid)).and(cookie.get("maxAge").ge(int(1)))),
          None: () => bool(true),
        })))),
);

export const issuedBeforeRequestExpiry = invariant(
  "issuedBeforeRequestExpiry",
  {
    id: "session/invariant/issued-before-request-expiry",
    title: "コードを発行した時刻は、リクエストの期限より前である",
    basis: [byDecision(dc.requestLifetimeDecision)],
  },
  issuances.forall("issuance", (issuance) => issuance.get("at").lt(expiryOf(issuance.get("request")))),
);

const awaitingOperation = (rid: RequestIdX): BoolX =>
  matchSum(requests.at(rid).get("state"), { Pending: () => bool(true), Issued: () => bool(false), Failed: () => bool(false) });

const validRequestCookies = (sent: RequestCookiesX) =>
  requests.keys().filter("valid", (valid) =>
    sent.has(valid)
      .and(sent.at(valid).eq(bindingOf(valid)))
      .and(clock.lt(expiryOf(valid)))
      .and(awaitingOperation(valid)));

type Start = {
  readonly rid: RequestIdX;
  readonly secret: ReturnType<typeof RequestSecret.lit>;
  readonly sent: RequestCookiesX;
  readonly actor: ActorX;
};

const startedWith = ({ rid, secret, sent, actor }: Start) =>
  startResponse.call(requests, rid, secret, sent, contextOf(actor), clock, none(AuthorizationCode), none(Refusal));

const everyStart = (holds: (start: Start, started: ReturnType<typeof startedWith>) => BoolX): BoolX =>
  browserIds.forall("actor", (actor) =>
    requestSecretValues.forall("secret", (secret) =>
      requestCookieChoices.forall("sentCookies", (sent) =>
        requests.keys().forall("request", (rid) =>
          letIn("answered", startedWith({ rid, secret, sent, actor }), (answered) => holds({ rid, secret, sent, actor }, answered))))));

const issuedCount = (started: ReturnType<typeof startedWith>) =>
  matchOption(started.get("requestCookie"), { Some: () => int(1), None: () => int(0) });

export const requestCookiesWithinLimit = invariant(
  "requestCookiesWithinLimit",
  {
    id: "session/invariant/request-cookies-within-limit",
    title:
      "ブラウザが開始の応答に従って Cookie を保存し削除すると、続行に使えるリクエストの Cookie は、上限以下になる。開始の呼び直しに、最初の開始と異なる秘密の値を渡す場合は除く",
    basis: [byDecision(dc.requestCookieLimitDecision), byDecision(dc.requestCookieLimitRisks)],
  },
  everyStart(({ rid, secret, sent }, started) =>
    some(requestBindingOf.call(secret)).eq(bindingOf(rid)).implies(
      validRequestCookies(sent).exclude(started.get("removedCookies")).exclude(setLit(RequestId, rid)).size().add(
        ifElse(issuedCount(started).eq(int(1)).or(validRequestCookies(sent).contains(rid)), int(1), int(0)),
      ).le(requestCookieLimit),
    )),
);

export const requestCookiesKeptWithinLimit = invariant(
  "requestCookiesKeptWithinLimit",
  {
    id: "session/invariant/request-cookies-kept-within-limit",
    title: "ほかのリクエストの続行に使える Cookie と、今回発行する Cookie の合計が上限以下なら、開始の応答は、続行に使える Cookie の削除を指示しない",
    basis: [byDecision(dc.requestCookieLimitDecision), byDecision(dc.multipleTabs)],
  },
  everyStart(({ rid, sent }, started) =>
    validRequestCookies(sent).exclude(setLit(RequestId, rid)).size().add(issuedCount(started)).le(requestCookieLimit).implies(
      validRequestCookies(sent).forall("usable", (usable) => started.get("removedCookies").contains(usable).not()),
    )),
);

export const olderRequestCookiesRemovedFirst = invariant(
  "olderRequestCookiesRemovedFirst",
  {
    id: "session/invariant/older-request-cookies-removed-first",
    title:
      "開始の応答が削除を指示する、続行に使える Cookie の期限は、残すどの Cookie の期限よりも早い。削除を指示するのは、期限が同じか遅い Cookie と今回発行する Cookie の合計が上限を超えるときだけである",
    basis: [byDecision(dc.requestCookieLimitDecision)],
  },
  everyStart(({ rid, sent }, started) => {
    const others = validRequestCookies(sent).exclude(setLit(RequestId, rid));
    const removed = started.get("removedCookies");
    return others.forall("older", (older) => removed.contains(older).implies(
      others.forall("newer", (newer) => removed.contains(newer).or(expiryOf(older).lt(expiryOf(newer))))
        .and(others.filter("later", (later) => expiryOf(later).ge(expiryOf(older))).size().add(issuedCount(started)).gt(requestCookieLimit)),
    ));
  }),
);

export const retainedRequestCookiesMatchLimit = invariant(
  "retainedRequestCookiesMatchLimit",
  {
    id: "session/invariant/retained-request-cookies-match-limit",
    title:
      "残せる本数が1本でも2本でも、残すリクエストの Cookie は、続行に使える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものと一致する",
    basis: [byDecision(dc.requestCookieLimitDecision)],
  },
  requestCookieChoices.forall("sentCookies", (sent) =>
    setLit(intT, int(1), int(2)).forall("capacity", (capacity) => {
      const valid = validRequestCookies(sent);
      return retainedRequestCookies.call(requests, sent, RequestId.lit("unsent"), clock, capacity).eq(
        valid.filter("kept", (kept) => valid.filter("later", (later) => expiryOf(later).ge(expiryOf(kept))).size().le(capacity)),
      );
    })),
);

export const unusableRequestCookiesRemoved = invariant(
  "unusableRequestCookiesRemoved",
  {
    id: "session/invariant/unusable-request-cookies-removed",
    title:
      "開始の応答は、ブラウザが送った Cookie のうち、記録が無いもの、期限を過ぎたもの、値が一致しないもの、操作待ちでないものの削除を、必ず指示する。今回の開始のリクエストの Cookie と、ブラウザが送っていない Cookie の削除は、指示しない",
    basis: [byDecision(dc.unusableRequestCookies)],
  },
  everyStart(({ rid, sent }, started) => {
    const removed = started.get("removedCookies");
    return sent.keys().forall("presentedCookie", (presentedCookie) =>
      presentedCookie.neq(rid).and(validRequestCookies(sent).contains(presentedCookie).not()).implies(removed.contains(presentedCookie)))
      .and(removed.forall("removedCookie", (removedCookie) => removedCookie.neq(rid).and(sent.has(removedCookie))));
  }),
);

export const plantedRequestCookiesHarmless = invariant(
  "plantedRequestCookiesHarmless",
  {
    id: "session/invariant/planted-request-cookies-harmless",
    title:
      "続行に使えない値の Cookie をブラウザに植え付けても、開始の応答が削除を指示する、続行に使える Cookie は変わらない。正規の手続きの Cookie を上書きする場合は除く",
    basis: [byDecision(dc.unusableRequestCookies), byDecision(dc.requestCookieLimitRisks)],
  },
  everyStart((start, started) => {
    const valid = validRequestCookies(start.sent);
    const unplanted = startedWith({ ...start, sent: valid.mapBy("genuine", (genuine) => start.sent.at(genuine)) }).get("removedCookies");
    return valid.forall("usable", (usable) => started.get("removedCookies").contains(usable).eq(unplanted.contains(usable)));
  }),
);

type OperationX = ReturnType<typeof Operation.of>;
type AdvanceX = ReturnType<typeof Advance.make>;

const stageOf = (operation: OperationX) =>
  ifElse(
    operation.eq(Operation.of("Create")),
    int(0),
    ifElse(operation.eq(Operation.of("SelectAccount")), int(1), ifElse(operation.eq(Operation.of("Login")), int(2), int(3))),
  );

const movedBeyond = (operation: OperationX, advance: AdvanceX): BoolX =>
  matchSum(advance.get("request").get("state"), {
    Pending: arm("following", (following) =>
      matchSum(nextOperation.call(advance.get("request"), following, advance.get("context"), clock), {
        NeedsOperation: arm("subsequent", (subsequent) => stageOf(subsequent).gt(stageOf(operation))),
        Ready: () => bool(true),
      })),
    Issued: () => bool(true),
    Failed: () => bool(true),
  });

const operated = (rid: RequestIdX, operation: OperationX, account: AccountX, actor: ActorX) => {
  const req = requests.at(rid);
  const presented = some(req.get("binding"));
  return ifElse(
    operation.eq(Operation.of("Create")),
    registerAccount.call(req, presented, account, contextOf(actor), clock),
    ifElse(
      operation.eq(Operation.of("SelectAccount")),
      selectAccount.call(req, presented, account, contextOf(actor), clock),
      ifElse(
        operation.eq(Operation.of("Login")),
        loginAccount.call(req, presented, account, contextOf(actor), clock),
        giveConsent.call(req, presented, account, contextOf(actor), clock),
      ),
    ),
  );
};

const registrationExhausted = (operation: OperationX) =>
  operation.eq(Operation.of("Create")).and(accountIds.forall("registered", (registered) => accounts.contains(registered)));

export const operationProgresses = invariant(
  "operationProgresses",
  {
    id: "session/invariant/operation-progress",
    title:
      "期限内の操作待ちのリクエストで、次に必要な操作を受け付けられるアカウントで実行すると、必要な操作は後の段階に進むか、完了か失敗になる。必要な操作が済んでいれば、発行を完了できる。登録できるアカウントが残っていない prompt=create は除く",
    basis: [byDecision(dc.nextStepAfterRefusal), byDecision(dc.operationOrder)],
  },
  requests.keys().forall("request", (rid) =>
    matchSum(requests.at(rid).get("state"), {
      Pending: arm("waiting", (waiting): BoolX => {
        const req = requests.at(rid);
        return clock.lt(expiryOf(rid)).implies(browserIds.forall("actor", (actor) =>
          matchSum(nextOperation.call(req, waiting, contextOf(actor), clock), {
            NeedsOperation: arm("needed", (needed) =>
              accountIds.exists("account", (account) => matchResult(operated(rid, needed, account, actor), { Ok: () => bool(true), Err: () => bool(false) }))
                .or(registrationExhausted(needed))
                .and(accountIds.forall("account", (account) =>
                  matchResult(operated(rid, needed, account, actor), {
                    Ok: arm("advance", (advance) => movedBeyond(needed, advance)),
                    Err: () => bool(true),
                  })))),
            Ready: () =>
              // 完了の可否はコードの識別子の値に依存しないため、固定の値を渡す
              matchResult(completeRequest.call(req, some(req.get("binding")), contextOf(actor), clock, CodeId.lit("completion")), {
                Ok: () => bool(true),
                Err: () => bool(false),
              }),
          })));
      }),
      Issued: () => bool(true),
      Failed: () => bool(true),
    })),
);

const browserSecretValues = setLit(BrowserSecret, ...browserRepresentatives.map(([, value]) => BrowserSecret.lit(value)));

const refusedAsNotPending = (refusal: ReturnType<typeof Refusal.of>): BoolX => refusal.eq(Refusal.of("NotPending"));

export const expiredRequestUnavailable = invariant(
  "expiredRequestUnavailable",
  {
    id: "session/invariant/expired-request-unavailable",
    title:
      "期限を過ぎたリクエストは、どの状態でも、選択、ログイン、同意、新規登録、取り消し、発行の完了を拒否する。応答は、存在しないリクエストに返す固定の画面と同じで、リクエストの Cookie の値も、ログイン状態の Cookie の新しい値も含まない",
    basis: [byDecision(dc.requestLifetimeDecision), byDecision(dc.expiredRequestScreen)],
  },
  requests.keys().forall("request", (rid) => clock.ge(expiryOf(rid)).implies(
    browserIds.forall("actor", (actor) => {
      const expired = some(requests.at(rid));
      const presented = bindingOf(rid);
      const operationsRefused = accountIds.forall("account", (account) =>
        setLit(Operation, Operation.of("Create"), Operation.of("SelectAccount"), Operation.of("Login"), Operation.of("Consent")).forall("operation", (operation) =>
          matchResult(operated(rid, operation, account, actor), { Ok: () => bool(false), Err: arm("operationRefusal", refusedAsNotPending) })));
      const cancellationRefused = matchResult(cancelRequest.call(requests.at(rid), presented, clock), {
        Ok: () => bool(false),
        Err: arm("cancelRefusal", refusedAsNotPending),
      });
      const completionRefused = matchResult(completeRequest.call(requests.at(rid), presented, contextOf(actor), clock, CodeId.lit("completion")), {
        Ok: () => bool(false),
        Err: arm("completionRefusal", refusedAsNotPending),
      });
      const screenFixed = presentedValues.forall("presented", (shown) => issuedChoices.forall("issuedCode", (issuedCode) => refusalChoices.forall("refused", (refused) =>
        respondedTo(expired, shown, contextOf(actor), issuedCode, refused).eq(fixedPage))));
      const startFixed = requestSecretValues.forall("secret", (secret) => issuedChoices.forall("issuedCode", (issuedCode) =>
        startResponse.call(requests, rid, secret, noRequestCookies, contextOf(actor), clock, issuedCode, none(Refusal))
          .eq(StartResponse.make({ page: fixedPage, requestCookie: none(RequestCookie), removedCookies: setLit(RequestId) }))));
      const signInFixed = presentedValues.forall("presented", (shown) => accountIds.forall("account", (account) => browserSecretValues.forall("browserSecret", (secret) =>
        signInResponse.call(expired, shown, contextOf(actor), contextOf(browserIdOf.call(secret)).get("session"), account, secret, clock, none(Refusal))
          .eq(SignInResponse.make({ page: fixedPage, loginCookie: none(BrowserSecret) })))));
      return operationsRefused.and(cancellationRefused).and(completionRefused).and(screenFixed).and(startFixed).and(signInFixed);
    }))),
);

export const discardedRequestUnobservable = invariant(
  "discardedRequestUnobservable",
  {
    id: "session/invariant/discarded-request-unobservable",
    title:
      "消してよいと判定した認可リクエストの記録は、消しても応答が変わらない。画面の応答と、ログインと新規登録の応答は、記録がある場合と無い場合で同じである。ブラウザがそのリクエストの Cookie を送って別のリクエストを開始したときに、削除する Cookie も同じである",
    basis: [byDecision(dc.discardableRecords)],
  },
  requests.keys().forall("request", (rid) => requestDiscardable.call(requests.at(rid), clock).implies(
    browserIds.forall("actor", (actor) => {
      const recorded = some(requests.at(rid));
      const remaining = requests.keys().exclude(setLit(RequestId, rid)).mapBy("kept", (kept) => requests.at(kept));
      const screenUnchanged = presentedValues.forall("presented", (shown) => issuedChoices.forall("issuedCode", (issuedCode) => refusalChoices.forall("refused", (refused) =>
        respondedTo(recorded, shown, contextOf(actor), issuedCode, refused)
          .eq(respondedTo(none(AuthRequest), shown, contextOf(actor), none(AuthorizationCode), none(Refusal))))));
      const signInUnchanged = presentedValues.forall("presented", (shown) => accountIds.forall("account", (account) => browserSecretValues.forall("browserSecret", (secret) => {
        const signedIn = (request: RequestOptionX, refusal: RefusalX) =>
          signInResponse.call(request, shown, contextOf(actor), contextOf(browserIdOf.call(secret)).get("session"), account, secret, clock, refusal);
        return refusalChoices.forall("refused", (refused) => signedIn(recorded, refused).eq(signedIn(none(AuthRequest), none(Refusal))));
      })));
      const otherStartUnchanged = requestSecretValues.forall("secret", (secret) => presentedValues.forall("presented", (shown) => {
        const started = (records: RequestsX) =>
          startResponse.call(
            records, RequestId.lit("another"), secret, mapLit(RequestId, optionOf(RequestBindingId), [[rid, shown]]), contextOf(actor), clock, none(AuthorizationCode),
            none(Refusal),
          );
        return started(requests).eq(started(remaining));
      }));
      return screenUnchanged.and(signInUnchanged).and(otherStartUnchanged);
    }))),
);

export const discardedTokenUnobservable = invariant(
  "discardedTokenUnobservable",
  {
    id: "session/invariant/discarded-token-unobservable",
    title: "消してよいと判定したアクセストークンの記録は、消しても UserInfo の結果が変わらない",
    basis: [byDecision(dc.discardableRecords)],
  },
  tokens.keys().forall("tokenId", (tokenId) =>
    tokenDiscardable.call(tokens.at(tokenId), clock).implies(
      userInfo.call(some(tokens.at(tokenId)), clock, some(fullAccountClaims(tokens.at(tokenId).get("account"))))
        .eq(userInfo.call(none(Token), clock, some(fullAccountClaims(tokens.at(tokenId).get("account"))))))),
);

export const discardedCodeHasNoUsableToken = invariant(
  "discardedCodeHasNoUsableToken",
  {
    id: "session/invariant/discarded-code-has-no-usable-token",
    title: "消してよいと判定した認可コードから発行した、有効なアクセストークンは無い。このコードの再提示で失効させる必要のあるトークンは、残っていない",
    basis: [byDecision(dc.usedCodeKept)],
  },
  codes.keys().forall("codeId", (codeId) =>
    codeDiscardable.call(codes.at(codeId), tokens, clock).implies(
      tokens.keys().forall("tokenId", (tokenId) =>
        tokens.at(tokenId).get("code").eq(codeId).implies(
          tokens.at(tokenId).get("state").eq(TokenState.of("Revoked")).or(clock.ge(tokens.at(tokenId).get("expiresAt"))),
        )),
    )),
);

type BrowsersX = ReturnType<typeof BrowserId.lit>;

const carriesOver = (rid: RequestIdX, operation: OperationX, account: AccountX, actor: BrowsersX, renewed: BrowsersX): BoolX =>
  matchResult(operated(rid, operation, account, actor), {
    Ok: arm("advance", (advance): BoolX => {
      const previous = contextOf(actor).get("session");
      const next = renewSessions.call(sessions, actor, renewed, advance.get("context").get("session"));
      return next.at(actor).keys().size().eq(int(0))
        .and(next.at(renewed).has(account))
        .and(previous.keys().forall("kept", (kept) =>
          next.at(renewed).has(kept).and(kept.neq(account).implies(next.at(renewed).at(kept).eq(previous.at(kept))))))
        .and(browserIds.forall("other", (other) => other.neq(actor).and(other.neq(renewed)).implies(
          ifElse(sessions.has(other), next.has(other).and(next.at(other).eq(sessions.at(other))), next.has(other).not()))));
    }),
    Err: () => bool(true),
  });

export const renewalKeepsAccounts = invariant(
  "renewalKeepsAccounts",
  {
    id: "session/invariant/renewal-keeps-accounts",
    title:
      "ログインと新規登録で Cookie の値を替えると、新しい値は、認証したアカウントと、前の値でログイン済みだったすべてのアカウントを持つ。前の値は空になり、ほかの値は変わらない",
    basis: [
      partial(rq.asvsRenewSessionToken, "今の値からログイン状態を外すことを扱う。別のアカウントの引き継ぎと、新規登録を対象に含めることは、設計判断による。"),
      byDecision(dc.carriedAccounts),
    ],
  },
  browserIds.forall("actor", (actor) => browserIds.forall("renewed", (renewed) =>
    renewable.call(actor, renewed, sessions).implies(
      requests.keys().forall("request", (rid) => accountIds.forall("account", (account) =>
        carriesOver(rid, Operation.of("Login"), account, actor, renewed)
          .and(carriesOver(rid, Operation.of("Create"), account, actor, renewed))))))),
);

export const emptiedCookieStaysEmpty = invariant(
  "emptiedCookieStaysEmpty",
  {
    id: "session/invariant/emptied-cookie-stays-empty",
    title: "ログイン、新規登録、ログアウトで一度空になった Cookie の値は、その後ログインを持たない",
    basis: [byDecision(dc.renewedLoginCookie)],
  },
  emptiedCookies.forall("emptied", (emptied) => sessionOf(emptied).keys().size().eq(int(0))),
);

export const loginCookieMatchesSession = invariant(
  "loginCookieMatchesSession",
  {
    id: "session/invariant/login-cookie-matches-session",
    title:
      "ログインと新規登録の応答は、操作が適用されたかによらず、リクエストが期限内で、リクエストの Cookie の値が一致し、その値のログイン状態に対象のアカウントがあるときだけ、ログイン状態の Cookie の値を返す",
    basis: [byDecision(dc.loginCookieResponse)],
  },
  browserIds.forall("actor", (actor) => accountIds.forall("account", (account) =>
    browserSecretValues.forall("secret", (secret) => {
      const renewedSession = contextOf(browserIdOf.call(secret)).get("session");
      const cookieFor = (request: RequestOptionX, presented: PresentedX) =>
        signInResponse.call(request, presented, contextOf(actor), renewedSession, account, secret, clock, none(Refusal)).get("loginCookie");
      return presentedValues.forall("presented", (presented) =>
        requests.keys().forall("request", (rid) =>
          cookieFor(some(requests.at(rid)), presented).eq(
            ifElse(clock.lt(expiryOf(rid)).and(presented.eq(bindingOf(rid))).and(renewedSession.has(account)), some(secret), none(BrowserSecret)),
          ))
          .and(cookieFor(none(AuthRequest), presented).eq(none(BrowserSecret))));
    }))),
);

const uncached = (cacheControl: ReturnType<typeof HeaderValue.lit>, pragma: ReturnType<typeof HeaderValue.lit>) =>
  cacheControl.eq(HeaderValue.lit("no-store")).and(pragma.eq(HeaderValue.lit("no-cache")));

const firstToken = AccessToken.lit(accessTokenRepresentatives[0][1]);

export const tokenEndpointResponses = invariant(
  "tokenEndpointResponses",
  {
    id: "session/invariant/token-endpoint-responses",
    title:
      "コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない",
    basis: [
      applies(rq.rfcInvalidClient401Must),
      applies(rq.rfcInvalidClient401May),
      partial(rq.rfcInvalidClientChallenge, "クライアントが Basic で認証を試みた場合だけを満たす。ほかの方式で試みた場合も、saniwa が対応する Basic の WWW-Authenticate を返す。"),
      applies(rq.rfc9110Unauthorized),
      applies(rq.rfcTokenErrorStatus),
      applies(rq.rfcTokenNoStore),
      applies(rq.coreTokenResponseNoStore),
      applies(rq.coreTokenTypeBearer),
      applies(rq.rfcTokenScope),
      stricter(rq.rfcTokenExpiresIn, "RECOMMENDED を必ず適用する。"),
      byDecision(dc.invalidClientAlways401),
      byDecision(dc.grantedScope),
    ],
  },
  codes.keys().forall("code", (code) =>
    clientCandidates.forall("client", (client) =>
      credentialChoices.forall("credentials", (credentials) =>
        verifierChoices.forall("verifier", (verifier) =>
          matchResult(
            exchangeCode.call(
              codes.at(code),
              ExchangeInput.make({ client, credentials, redirectUri: codes.at(code).get("redirectUri"), verifier }),
              clock,
              TokenId.lit("t1"),
              code,
            ),
            {
              Ok: arm("granted", (granted) => {
                const response = tokenResponse.call(firstToken, granted.get("token"), clock);
                return response.get("status").eq(int(200))
                  .and(response.get("accessToken").eq(firstToken))
                  .and(response.get("tokenType").eq(HeaderValue.lit("Bearer")))
                  .and(response.get("expiresIn").eq(durationSeconds(accessTokenLifetime)))
                  .and(any(...grantedScopeTable.map(([members, value]) =>
                    codes.at(code).get("scopes").eq(setLit(Scope, ...members.map((m) => Scope.of(m)))).and(response.get("scope").eq(GrantedScope.lit(value))))))
                  .and(uncached(response.get("cacheControl"), response.get("pragma")));
              }),
              Err: arm("failure", (failure) => {
                const response = tokenErrorResponse.call(tokenErrorOf.call(some(failure)));
                return uncached(response.get("cacheControl"), response.get("pragma")).and(
                  ifElse(
                    clientAuthenticated.call(client, credentials),
                    response.get("status").eq(int(400)).and(response.get("error").eq(ErrorCode.lit("invalid_grant"))).and(response.get("challenge").eq(none(HeaderValue))),
                    response.get("status").eq(int(401)).and(response.get("error").eq(ErrorCode.lit("invalid_client")))
                      .and(response.get("challenge").eq(some(HeaderValue.lit('Basic realm="op", charset="UTF-8"')))),
                  ),
                );
              }),
            },
          ))))),
);

const headerCarrying = (client: ReturnType<typeof ClientId.lit>, credentials: ReturnType<typeof ClientCredentials.of>): ReturnType<typeof HeaderCredentials.of> =>
  matchSum(credentials, {
    NoCredentials: () => HeaderCredentials.of("NoHeader"),
    BasicCredentials: arm("basic", (secret) => HeaderCredentials.of("BasicHeader", BasicCredential.make({ client, secret }))),
    PostCredentials: () => HeaderCredentials.of("NoHeader"),
  });

const bodySecretCarrying = (credentials: ReturnType<typeof ClientCredentials.of>): ReturnType<typeof BodySecret.of> =>
  matchSum(credentials, {
    NoCredentials: () => BodySecret.of("NoSecret"),
    BasicCredentials: () => BodySecret.of("NoSecret"),
    PostCredentials: arm("post", (secret) => BodySecret.of("ReadableSecret", secret)),
  });

export const tokenRequestChecked = invariant(
  "tokenRequestChecked",
  {
    id: "session/invariant/token-request-checked",
    title:
      "コードを調べるのは、形式が正しく、grant_type が authorization_code で、クライアントを認証でき、code と redirect_uri があるトークンリクエストだけである。認証の失敗は、ほかの誤りが無ければ invalid_client になる",
    basis: [
      applies(rq.rfcTokenInvalidRequest),
      applies(rq.rfcUnsupportedGrantType),
      applies(rq.rfcExchangeRequireClientAuth),
      applies(rq.rfcInvalidClient),
      byDecision(dc.tokenRequestOrder),
    ],
  },
  codeValues.filter("issuedValue", (value) => codes.has(codeIdOf.call(value))).forall("code", (code) =>
    setLit(boolT, bool(false), bool(true)).forall("malformed", (malformed) =>
      setLit(GrantTypeParam, GrantTypeParam.lit("authorization_code"), GrantTypeParam.lit(""), GrantTypeParam.lit("refresh_token")).forall("grantType", (grantType) =>
        clientCandidates.forall("client", (client) =>
          credentialChoices.forall("credentials", (credentials) =>
            setLit(boolT, bool(false), bool(true)).forall("complete", (complete) => {
              const wellFormed = malformed.not().and(grantType.neq(GrantTypeParam.lit("")));
              const supported = grantType.eq(GrantTypeParam.lit("authorization_code"));
              const uri = codes.at(codeIdOf.call(code)).get("redirectUri");
              return matchResult(
                checkTokenRequest.call(TokenParams.make({
                  malformed, grantType, client: some(client), header: headerCarrying(client, credentials), bodySecret: bodySecretCarrying(credentials),
                  verifier: none(CodeVerifier), code: some(code), redirectUri: ifElse(complete, some(uri), none(RedirectUri)),
                })),
                {
                  Ok: arm("request", (request) =>
                    wellFormed.and(supported).and(complete).and(clientAuthenticated.call(client, credentials))
                      .and(request.get("code").eq(codeIdOf.call(code)))
                      .and(request.get("input").get("client").eq(client))
                      .and(request.get("input").get("redirectUri").eq(uri))),
                  Err: arm("failure", (failure) =>
                    failure.eq(TokenError.of("UnsupportedGrantType")).eq(wellFormed.and(supported.not()))
                      .and(failure.eq(TokenError.of("InvalidClient")).eq(wellFormed.and(supported).and(clientAuthenticated.call(client, credentials).not())))
                      .and(failure.neq(TokenError.of("InvalidGrant")))),
                },
              );
            })))))),
);

const otherClientThan = (client: ReturnType<typeof ClientId.lit>) =>
  ifElse(client.eq(ClientId.lit("c1")), ClientId.lit("c3"), ClientId.lit("c1"));

export const tokenClientRead = invariant(
  "tokenClientRead",
  {
    id: "session/invariant/token-client-read",
    title:
      "Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる",
    basis: [
      applies(rq.rfcTokenInvalidRequest),
      applies(rq.rfcInvalidClient),
      stricter(rq.rfcSingleAuthMethod, "クライアントの義務を、OP が2つの方法を使うリクエストを拒否することで強制する。"),
      byDecision(dc.clientIdMismatch),
      byDecision(dc.unreadableClientCredentials),
      byDecision(dc.unsupportedCredentials),
      byDecision(dc.publicWithoutCredentials),
      byDecision(dc.tokenRequestOrder),
    ],
  },
  codeValues.filter("issuedValue", (value) => codes.has(codeIdOf.call(value))).forall("code", (code) =>
    clientCandidates.forall("client", (client) =>
      setLit(
        HeaderCredentials,
        HeaderCredentials.of("NoHeader"),
        HeaderCredentials.of("UnusableHeader"),
        HeaderCredentials.of("BasicHeader", BasicCredential.make({ client, secret: ClientSecret.lit(secretRepresentatives[0][1]) })),
        HeaderCredentials.of("BasicHeader", BasicCredential.make({ client, secret: ClientSecret.lit(secretRepresentatives[1][1]) })),
      ).forall("header", (header) =>
        setLit(
          BodySecret,
          BodySecret.of("NoSecret"),
          BodySecret.of("UnreadableSecret"),
          BodySecret.of("ReadableSecret", ClientSecret.lit(secretRepresentatives[0][1])),
          BodySecret.of("UnsupportedCredentials"),
          BodySecret.of("CombinedCredentials"),
        ).forall("bodySecret", (bodySecret) =>
          setLit(optionOf(ClientId), none(ClientId), some(client), some(otherClientThan(client))).forall("bodyClient", (bodyClient) => {
            const basicHeader = header.neq(HeaderCredentials.of("NoHeader")).and(header.neq(HeaderCredentials.of("UnusableHeader")));
            const rejectedAsRequest = header.neq(HeaderCredentials.of("NoHeader")).and(bodySecret.neq(BodySecret.of("NoSecret")))
              .or(bodySecret.eq(BodySecret.of("CombinedCredentials")))
              .or(basicHeader.and(bodyClient.eq(some(otherClientThan(client)))));
            const authenticated: ReturnType<typeof bool> = matchSum(header, {
              NoHeader: () =>
                matchOption(bodyClient, {
                  Some: arm("named", (named) =>
                    matchSum(bodySecret, {
                      NoSecret: () => acceptedByRegistration(named, ClientCredentials.of("NoCredentials")),
                      UnreadableSecret: () => bool(false),
                      ReadableSecret: arm("sent", (sent) => acceptedByRegistration(named, ClientCredentials.of("PostCredentials", sent))),
                      UnsupportedCredentials: () => bool(false),
                      CombinedCredentials: () => bool(false),
                    })),
                  None: () => bool(false),
                }),
              UnusableHeader: () => bool(false),
              BasicHeader: arm("fromHeader", (fromHeader) =>
                bodySecret.eq(BodySecret.of("NoSecret"))
                  .and(acceptedByRegistration(fromHeader.get("client"), ClientCredentials.of("BasicCredentials", fromHeader.get("secret"))))),
            });
            return matchResult(
              checkTokenRequest.call(TokenParams.make({
                malformed: bool(false), grantType: GrantTypeParam.lit("authorization_code"), client: bodyClient, header, bodySecret,
                verifier: none(CodeVerifier), code: some(code), redirectUri: some(codes.at(codeIdOf.call(code)).get("redirectUri")),
              })),
              {
                Ok: arm("request", (request) =>
                  rejectedAsRequest.not().and(authenticated)
                    .and(ifElse(basicHeader, request.get("input").get("client").eq(client), some(request.get("input").get("client")).eq(bodyClient)))
                    .and(acceptedByRegistration(request.get("input").get("client"), request.get("input").get("credentials")))),
                Err: arm("failure", (failure) =>
                  ifElse(
                    rejectedAsRequest,
                    failure.eq(TokenError.of("InvalidRequest")),
                    failure.eq(TokenError.of("InvalidClient")).and(authenticated.not()),
                  )),
              },
            );
          })))))
);

export const metadataConsistent = invariant(
  "metadataConsistent",
  {
    id: "session/invariant/metadata-consistent",
    title:
      "メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある",
    basis: [
      applies(rq.discoveryIssuer),
      applies(rq.discoveryScopeOpenid),
      applies(rq.discoveryRs256),
      applies(rq.rfc9207MetadataIssuer),
      applies(rq.rfc9207MetadataSupport),
      applies(rq.rfc9700PkceDetect),
      applies(rq.rfc8414ChallengeMethods),
      byDecision(dc.metadataByRule),
    ],
  },
  grants.forall("grant", (grant) => tokens.at(grant.get("token")).get("idToken").get("issuer").eq(providerMetadata.call().get("issuer")))
    .and(requests.keys().forall("request", (rid) => {
      const announced = () =>
        providerMetadata.call().get("responseTypesSupported").contains(submissions.at(rid).get("responseType"))
          .and(submissions.at(rid).get("codeChallenge").eq(none(CodeChallenge))
            .or(providerMetadata.call().get("codeChallengeMethodsSupported").contains(submissions.at(rid).get("challengeMethod"))))
          .and(providerMetadata.call().get("scopesSupported").contains(ScopeToken.lit("openid")))
          .and(providerMetadata.call().get("idTokenSigningAlgValuesSupported").contains(MetadataValue.lit("RS256")));
      return browserIds.forall("actor", (actor) => issuedChoices.forall("issuedCode", (issuedCode) => matchSum(respondedWithCookie(requests.at(rid), actor, issuedCode), {
        Interact: announced,
        Complete: announced,
        Redirect: arm("redirect", (redirect) =>
          redirect.get("issuer").eq(providerMetadata.call().get("issuer"))
            .and(providerMetadata.call().get("authorizationResponseIssParameterSupported"))
            .and(matchSum(redirect.get("result"), { CodeIssued: announced, ErrorReturned: () => bool(true) }))),
        ShowError: () => bool(true),
      })));
    })),
);

const respondedWith = (state: ReturnType<typeof ClientState.lit>, result: "CodeIssued" | "ErrorReturned") =>
  requests.keys().exists("request", (rid) => browserIds.exists("actor", (actor) => issuedChoices.exists("issuedCode", (issuedCode) =>
    matchSum(respondedWithCookie(requests.at(rid), actor, issuedCode), {
      Interact: () => bool(false),
      Complete: () => bool(false),
      Redirect: arm("redirect", (redirect) =>
        redirect.get("clientState").eq(some(state)).and(matchSum(redirect.get("result"), {
          CodeIssued: () => bool(result === "CodeIssued"),
          ErrorReturned: () => bool(result === "ErrorReturned"),
        }))),
      ShowError: () => bool(false),
    }))));
export const reachStateReturned = reach("reachStateReturned", "state を含む応答で、認可コードを返せる", respondedWith(ClientState.lit("af0ifjsldkj"), "CodeIssued"));
export const reachErrorWithState = reach("reachErrorWithState", "state を含む応答で、エラーを返せる", respondedWith(ClientState.lit("af0ifjsldkj"), "ErrorReturned"));

export const idTokenBound = invariant(
  "idTokenBound",
  {
    id: "session/invariant/id-token-bound",
    title:
      "ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である",
    basis: [
      applies(rq.coreIdTokenIss),
      applies(rq.coreIdTokenSub),
      applies(rq.coreIdTokenAud),
      applies(rq.coreIdTokenExp),
      applies(rq.coreIdTokenIat),
      applies(rq.coreIdTokenAuthTime),
      applies(rq.coreIdTokenNonce),
      applies(rq.coreIdTokenNonceUntouched),
      applies(rq.coreMaxAgeAuthTime),
      byDecision(dc.idTokenWithToken),
      byDecision(dc.authTimeAlways),
    ],
  },
  grants.forall("grant", (grant) =>
    issuances.exists("issuance", (issuance) =>
      issuance.get("code").eq(grant.get("code"))
        .and(tokens.at(grant.get("token")).get("idToken").get("issuer").eq(issuer))
        .and(tokens.at(grant.get("token")).get("idToken").get("subject").eq(issuance.get("account")))
        .and(tokens.at(grant.get("token")).get("idToken").get("audience").eq(grant.get("client")))
        .and(tokens.at(grant.get("token")).get("idToken").get("authTime").eq(issuance.get("authTime")))
        .and(tokens.at(grant.get("token")).get("idToken").get("nonce").eq(requests.at(issuance.get("request")).get("nonce")))
        .and(tokens.at(grant.get("token")).get("idToken").get("issuedAt").eq(grant.get("at")))
        .and(tokens.at(grant.get("token")).get("idToken").get("expiresAt").eq(grant.get("at").add(durationSeconds(idTokenLifetime)))))),
);

export const acrMatchesLogin = invariant(
  "acrMatchesLogin",
  {
    id: "session/invariant/acr-matches-login",
    title:
      "交換で作るすべての ID Token の acr は、認証の時刻が設定の時刻より後なら設定の値で、そうでなければ省く。認証の水準を設定していなければ省く",
    basis: [applies(rq.coreIdTokenAcr), byDecision(dc.acrDecision)],
  },
  grants.forall("grant", (grant) =>
    matchOption(authenticationContext, {
      Some: arm("context", (context) =>
        ifElse(
          tokens.at(grant.get("token")).get("idToken").get("authTime").gt(context.get("satisfiedByLoginsAfter")),
          tokens.at(grant.get("token")).get("idToken").get("acr").eq(some(context.get("value"))),
          tokens.at(grant.get("token")).get("idToken").get("acr").eq(none(AcrValue)),
        )),
      None: () => tokens.at(grant.get("token")).get("idToken").get("acr").eq(none(AcrValue)),
    })),
);

export const acrAnnounced = invariant(
  "acrAnnounced",
  {
    id: "session/invariant/acr-announced",
    title:
      "交換で作る ID Token の acr は、メタデータの acr_values_supported に含まれ、その場合の claims_supported は acr を含む。認証の水準を設定していなければ、acr_values_supported は省き、claims_supported は acr を含まない",
    basis: [
      applies(rq.coreIdTokenAcr),
      applies(rq.discoveryAcrValuesSupported),
      applies(rq.discoveryClaimsSupported),
      byDecision(dc.acrDecision),
    ],
  },
  matchOption(authenticationContext, {
    Some: () => bool(true),
    None: () =>
      providerMetadata.call().get("acrValuesSupported").eq(none(setOf(AcrValue)))
        .and(providerMetadata.call().get("claimsSupported").contains(ClaimName.lit("acr")).not()),
  }).and(grants.forall("grant", (grant) =>
    matchOption(tokens.at(grant.get("token")).get("idToken").get("acr"), {
      Some: arm("acr", (acr) =>
        matchOption(providerMetadata.call().get("acrValuesSupported"), {
          Some: arm("supported", (supported) =>
            supported.contains(acr).and(providerMetadata.call().get("claimsSupported").contains(ClaimName.lit("acr")))),
          None: () => bool(false),
        })),
      None: () => bool(true),
    }))),
);

const pkceOptional = (client: ReturnType<typeof ClientId.lit>) =>
  registeredClients.keys().contains(client)
    .and(registeredClients.at(client).get("authentication").neq(ClientAuthentication.of("NoAuthentication")))
    .and(settings.get("pkce").eq(PkceRequirement.of("PublicClients")));

export const pkceEnforced = invariant(
  "pkceEnforced",
  {
    id: "session/invariant/pkce-enforced",
    title: "PKCE が必須のクライアントに、code_challenge なしで操作を求めず、コードも発行しない",
    basis: [
      partial(rq.pkceMissingChallenge, errorToRegisteredClient),
      partial(rq.rfc9700PublicPkce, "クライアントの義務を、OP が拒否することで強制する。"),
      byDecision(dc.pkceSetting),
    ],
  },
  requests.keys().forall("request", (rid) =>
    requests.at(rid).get("codeChallenge").eq(none(CodeChallenge)).implies(
      matchSum(requests.at(rid).get("state"), {
        Pending: () => pkceOptional(requests.at(rid).get("client")),
        Issued: () => pkceOptional(requests.at(rid).get("client")),
        Failed: () => bool(true),
      }),
    )),
);

export const revokedOnlyByAuthenticated = invariant(
  "revokedOnlyByAuthenticated",
  {
    id: "session/invariant/revoked-only-by-authenticated",
    title: "トークンが失効しているなら、そのコードを、トークンの発行先のクライアントが認証に成功して再提示した事実がある。認証に失敗した再提示では失効させない",
    basis: [byDecision(dc.authenticateBeforeCode)],
  },
  tokens.keys().forall("tokenId", (tokenId) =>
    tokens.at(tokenId).get("state").eq(TokenState.of("Revoked")).implies(
      replayed.exists("replay", (replay) =>
        replay.get("code").eq(tokens.at(tokenId).get("code")).and(replay.get("client").eq(tokens.at(tokenId).get("client")))),
    )),
);

export const revokedOnlyByIssuedClient = invariant(
  "revokedOnlyByIssuedClient",
  {
    id: "session/invariant/revoked-only-by-issued-client",
    title: "トークンが失効しているなら、そのコードを、コードの発行先のクライアントが認証に成功して再提示した事実がある。ほかのクライアントの提示では失効させない",
    basis: [byDecision(dc.issuedClientBeforeReplay)],
  },
  tokens.keys().forall("tokenId", (tokenId) =>
    tokens.at(tokenId).get("state").eq(TokenState.of("Revoked")).implies(
      codes.has(tokens.at(tokenId).get("code")).and(
        replayed.exists("replay", (replay) =>
          replay.get("code").eq(tokens.at(tokenId).get("code")).and(replay.get("client").eq(codes.at(replay.get("code")).get("client")))),
      ),
    )),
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
      partial(rq.coreNoneCombination, errorToRegisteredClient),
      partial(rq.coreRequestValidationError, `検証で見つけるエラーのうち、prompt の値の併用だけを扱う。${errorToRegisteredClient}`),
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

type ClientX = ReturnType<typeof ClientId.lit>;
type UriX = ReturnType<typeof RedirectUri.lit>;
type PartsX = ReturnType<typeof UriParts.make>;

export const partsEqualExceptPort = (r: PartsX, u: PartsX) =>
  r.get("scheme").eq(u.get("scheme"))
    .and(r.get("hasAuthority").eq(u.get("hasAuthority")))
    .and(r.get("host").eq(u.get("host")))
    .and(r.get("path").eq(u.get("path")))
    .and(r.get("query").eq(u.get("query")));

export const withParts = (registered: UriX, requested: UriX, whenParsed: (r: PartsX, u: PartsX) => ReturnType<typeof bool>, otherwise: boolean) =>
  matchResult(parseRedirectUri.call(registered), {
    Ok: arm("registeredParts", (r) =>
      matchResult(parseRedirectUri.call(requested), {
        Ok: arm("requestedParts", (u) => whenParsed(r, u)),
        Err: () => bool(otherwise),
      })),
    Err: () => bool(otherwise),
  });

export const isHttpLoopback = (p: PartsX) => p.get("scheme").eq(UriScheme.lit("http")).and(loopbackHosts.contains(p.get("host")));

const isNativeClient = (client: ClientX) =>
  registeredClients.keys().contains(client)
    .and(effectiveApplicationType.call(registeredClients.at(client).get("applicationType")).eq(ApplicationType.of("Native")));

export const allowedByRegistration = (client: ClientX, uri: UriX) =>
  registeredClients.keys().contains(client).and(
    registeredClients.at(client).get("redirectUris").exists("registered", (registered) =>
      withParts(
        registered,
        uri,
        (r, u) =>
          partsEqualExceptPort(r, u).and(
            r.get("port").eq(u.get("port")).or(isNativeClient(client).and(isHttpLoopback(r)).and(isHttpLoopback(u))),
          ),
        false,
      )),
  );

export const redirectUriAllowed = invariant(
  "redirectUriAllowed",
  {
    id: "session/invariant/redirect-uri-allowed",
    title:
      "発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される",
    basis: [
      applies(rq.rfc9700ExactEqual),
      partial(rq.rfc9700RedirectExact, "例外を含む照合の結果を、登録内容と部品から確認する。"),
      applies(rq.rfc9700PortException),
      applies(rq.rfc8252LoopbackPort),
      applies(rq.rfc8252RegisterCompleteRedirectUri),
      applies(rq.coreRedirectUriExact),
      applies(rq.dcrRedirectUrisExact),
      partial(rq.rfc6749RedirectAbsolute, "発行したコードの redirect_uri が、絶対 URI として解釈できることだけを、登録済みの URI との部品の一致を通じて確認する。"),
      byDecision(dc.loopbackExceptionHttpOnly),
      partial(rq.rfc8252RecordClientType, "登録した application_type を使って照合の結果を判定することだけを扱う。"),
      partial(rq.rfc8252ClaimedHttpsRegistration, "登録した application_type を使って照合の結果を判定することだけを扱う。"),
    ],
  },
  codes.keys().forall("codeId", (codeId) =>
    allowedByRegistration(codes.at(codeId).get("client"), codes.at(codeId).get("redirectUri"))),
);

export const webSecureScheme = invariant(
  "webSecureScheme",
  {
    id: "session/invariant/web-secure-scheme",
    title: "web のクライアントに、https 以外のスキーム (http と独自スキーム) の redirect_uri でコードを発行しない",
    basis: [
      applies(rq.rfc9700NoHttpRedirect),
      partial(rq.dcrVerifyConstraints, "登録済みの redirect_uri のうち、スキームの制約を確認する。"),
      stricter(rq.coreRedirectUriHttps, "SHOULD を例外なく適用し、web クライアントに https だけを許す。"),
      partial(rq.rfc9700NoUnencrypted, "認可レスポンスの宛先が https であることだけを確認する。応答の送信はモデルに無い。"),
      byDecision(dc.noCustomScheme),
    ],
  },
  codes.keys().forall("codeId", (codeId) =>
    registeredClients.keys().contains(codes.at(codeId).get("client"))
      .and(
        effectiveApplicationType
          .call(registeredClients.at(codes.at(codeId).get("client")).get("applicationType"))
          .eq(ApplicationType.of("Web")),
      )
      .implies(
        matchResult(parseRedirectUri.call(codes.at(codeId).get("redirectUri")), {
          Ok: arm("parts", (parts) => parts.get("scheme").eq(UriScheme.lit("https"))),
          Err: () => bool(false),
        }),
      )),
);

export const portVariesOnlyForNativeLoopback = invariant(
  "portVariesOnlyForNativeLoopback",
  {
    id: "session/invariant/port-varies-only-native-loopback",
    title: "発行したコードの redirect_uri が、登録済みの redirect_uri とポートだけ異なるのは、ネイティブクライアントの http のループバックのときだけである",
    basis: [
      applies(rq.rfc9700PortException),
      applies(rq.rfc8252LoopbackExactExceptPort),
      applies(rq.rfc8252LoopbackPort),
      byDecision(dc.localhostPortException),
      byDecision(dc.loopbackExceptionHttpOnly),
    ],
  },
  codes.keys().forall("codeId", (codeId) =>
    registeredClients.keys().contains(codes.at(codeId).get("client")).implies(
      registeredClients.at(codes.at(codeId).get("client")).get("redirectUris").forall("registered", (registered) =>
        withParts(
          registered,
          codes.at(codeId).get("redirectUri"),
          (r, u) =>
            partsEqualExceptPort(r, u)
              .and(r.get("port").neq(u.get("port")))
              .implies(isNativeClient(codes.at(codeId).get("client")).and(isHttpLoopback(r)).and(isHttpLoopback(u))),
          true,
        )),
    )),
);

export const invalidDestinationNotRedirected = invariant(
  "invalidDestinationNotRedirected",
  {
    id: "session/invariant/invalid-destination-not-redirected",
    title: "client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う",
    basis: [
      partial(rq.rfcRedirectErrorNoRedirect, "client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。"),
      partial(rq.rfc9700RedirectExact, "例外を含む照合の結果を、登録内容と部品から確認する。"),
      applies(rq.rfc9700ExactEqual),
      applies(rq.coreRedirectUriExact),
      stricter(rq.rfcRegistrationRequired, "登録を求める対象をすべてのクライアントにする。"),
      partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。"),
    ],
  },
  requests.keys().forall("request", (rid) =>
    discoverable(requests.at(rid).get("client")).or(allowedByRegistration(requests.at(rid).get("client"), requests.at(rid).get("redirectUri"))).not().implies(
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
export const reachPkceExchange = reach(
  "reachPkceExchange",
  "code_verifier が一致し、コードの交換が成功する",
  grants.exists("grant", (grant) => grant.get("verifier").neq(none(CodeVerifier))),
  [
    demonstrates(rq.pkceVerifyContinue, "一致したあとに処理を続けることは、一致した交換が成功まで進めることで確認できる。"),
    demonstrates(rq.rfc9700PkceSupport, "PKCE に対応することは、PKCE を使った交換が成功できることで確認できる。"),
  ],
);
const exchangedWith = (name: string, summary: string, variant: "NoCredentials" | "BasicCredentials" | "PostCredentials") =>
  reach(
    name,
    summary,
    grants.exists("grant", (grant) =>
      matchSum(grant.get("credentials"), {
        NoCredentials: () => bool(variant === "NoCredentials"),
        BasicCredentials: () => bool(variant === "BasicCredentials"),
        PostCredentials: () => bool(variant === "PostCredentials"),
      })),
  );
export const reachPublicExchange = exchangedWith("reachPublicExchange", "公開クライアントが認証情報なしでコードを交換できる", "NoCredentials");
export const reachIdTokenNonce = reach(
  "reachIdTokenNonce",
  "認証より後の時刻に、nonce を含む ID Token を発行できる",
  grants.exists("grant", (grant) =>
    tokens.at(grant.get("token")).get("idToken").get("nonce").neq(none(Nonce))
      .and(tokens.at(grant.get("token")).get("idToken").get("authTime").lt(tokens.at(grant.get("token")).get("idToken").get("issuedAt")))),
);
export const reachAcrReturned = reach(
  "reachAcrReturned",
  "acr を含む ID Token を発行できる",
  grants.exists("grant", (grant) => tokens.at(grant.get("token")).get("idToken").get("acr").neq(none(AcrValue))),
);
export const reachAcrOmitted = reach(
  "reachAcrOmitted",
  "ログインが設定の時刻より古いため、acr を省いた ID Token を発行できる",
  grants.exists("grant", (grant) =>
    matchOption(authenticationContext, {
      Some: arm("context", (context) =>
        tokens.at(grant.get("token")).get("idToken").get("acr").eq(none(AcrValue))
          .and(tokens.at(grant.get("token")).get("idToken").get("authTime").le(context.get("satisfiedByLoginsAfter")))),
      None: () => bool(false),
    })),
);
export const reachBasicExchange = exchangedWith("reachBasicExchange", "client_secret_basic で認証したクライアントがコードを交換できる", "BasicCredentials");
export const reachPostExchange = exchangedWith("reachPostExchange", "client_secret_post で認証したクライアントがコードを交換できる", "PostCredentials");
export const reachExchangeWithoutPkce = reach(
  "reachExchangeWithoutPkce",
  "機密クライアントが、設定で許されたときに、PKCE なしでコードを交換できる",
  grants.exists("grant", (grant) => grant.get("verifier").eq(none(CodeVerifier))),
);
export const reachPkceMissing = reach(
  "reachPkceMissing",
  "code_challenge が無いリクエストが invalid_request で失敗する",
  requests.keys().exists("request", (rid) =>
    requests.at(rid).get("codeChallenge").eq(none(CodeChallenge)).and(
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
export const reachReplayRevoked = reach(
  "reachReplayRevoked",
  "発行先のクライアントがコードを再提示して、トークンが失効する",
  tokens.keys().exists("tokenId", (tokenId) =>
    tokens.at(tokenId).get("state").eq(TokenState.of("Revoked"))
      .and(replayed.exists("replay", (replay) =>
        replay.get("code").eq(tokens.at(tokenId).get("code")).and(replay.get("client").eq(tokens.at(tokenId).get("client")))))),
);
export const reachForeignReplayKept = reach(
  "reachForeignReplayKept",
  "発行先と異なるクライアントがコードを再提示しても、トークンが有効なまま残る",
  tokens.keys().exists("tokenId", (tokenId) =>
    tokens.at(tokenId).get("state").eq(TokenState.of("Active"))
      .and(replayed.exists("replay", (replay) =>
        replay.get("code").eq(tokens.at(tokenId).get("code")).and(replay.get("client").neq(tokens.at(tokenId).get("client")))))),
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
                .and(first.get("browser").eq(second.get("browser")))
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
          .and(failedOperations.exists("failedOperation", (failed) =>
            failed.get("request").eq(rid)
              .and(sessionOf(failed.get("browser")).keys().exists("account", (account) => account.neq(hinted)))))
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
export const reachCustomScheme = reach(
  "reachCustomScheme",
  "ネイティブクライアントの独自スキームの redirect_uri でコードを発行できる",
  codes.keys().exists("codeId", (codeId) =>
    matchResult(parseRedirectUri.call(codes.at(codeId).get("redirectUri")), {
      Ok: arm("parts", (parts) => parts.get("scheme").eq(UriScheme.lit("com.example.app"))),
      Err: () => bool(false),
    })),
);
export const reachLoopbackPortExchange = reach(
  "reachLoopbackPortExchange",
  "ネイティブクライアントのループバックで、登録と異なるポートの redirect_uri を使い、コードの発行から交換まで成功する",
  grants.exists("grant", (grant) =>
    registeredClients.keys().contains(grant.get("client")).and(
      registeredClients.at(grant.get("client")).get("redirectUris").exists("registered", (registered) =>
        withParts(
          registered,
          grant.get("redirectUri"),
          (r, u) => partsEqualExceptPort(r, u).and(r.get("port").neq(u.get("port"))),
          false,
        )))),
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
  "操作待ちのリクエストで選択済みのアカウントが、どのブラウザの識別子にもログインしていない",
  requests.keys().exists("request", (rid) =>
    matchSum(requests.at(rid).get("state"), {
      Pending: arm("pending", (pending) =>
        matchOption(pending.get("selected"), {
          Some: arm("account", (account) => browserIds.forall("browser", (browser) => sessionOf(browser).has(account).not())),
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

export const reachSignedInIssuance = reach(
  "reachSignedInIssuance",
  "リクエスト内でログインか新規登録をした利用者に、コードを発行できる",
  issuances.exists("issuance", (issuance) => issuance.get("authenticatedAt").neq(none(intT))),
);

const expiredIn = (name: string, summary: string, state: "Pending" | "Issued" | "Failed") =>
  reach(
    name,
    summary,
    requests.keys().exists("request", (rid) =>
      clock.ge(expiryOf(rid)).and(matchSum(requests.at(rid).get("state"), {
        Pending: () => bool(state === "Pending"),
        Issued: () => bool(state === "Issued"),
        Failed: () => bool(state === "Failed"),
      }))),
  );
export const reachPendingExpired = expiredIn("reachPendingExpired", "操作待ちのリクエストが期限を過ぎる", "Pending");
export const reachIssuedExpired = expiredIn("reachIssuedExpired", "コードを発行したリクエストが期限を過ぎる", "Issued");
export const reachFailedExpired = expiredIn("reachFailedExpired", "失敗したリクエストが期限を過ぎる", "Failed");

const startedRequests = (count: number) => requests.keys().size().eq(int(count));

export const reachRequestCookiesOverLimit = reach(
  "reachRequestCookiesOverLimit",
  "上限より多いリクエストが、期限内の操作待ちになる。最も早い期限は、ほかの期限と異なる",
  startedRequests(3).and(requests.keys().forall("request", (rid) => clock.lt(expiryOf(rid)).and(awaitingOperation(rid))))
    .and(requests.keys().exists("oldest", (oldest) =>
      requests.keys().forall("other", (other) => other.eq(oldest).or(expiryOf(oldest).lt(expiryOf(other)))))),
);
export const reachUnusableRequestCookies = reach(
  "reachUnusableRequestCookies",
  "期限を過ぎたリクエストと、発行済みか失敗のリクエストがあるときに、操作待ちのリクエストが始まる",
  requests.keys().exists("expired", (expired) => clock.ge(expiryOf(expired)))
    .and(requests.keys().exists("finished", (finished) => clock.lt(expiryOf(finished)).and(awaitingOperation(finished).not())))
    .and(requests.keys().exists("waiting", (waiting) => clock.lt(expiryOf(waiting)).and(awaitingOperation(waiting)))),
);

export const invariants = [
  consentRequired, loginPromptHonored, selectPromptHonored, consentPromptHonored, createPromptHonored,
  nonePendingNever, maxAgeHonored, hintHonored, sessionAtIssuance, authTimeCoversRequestLogin, foreignBrowserDenied, foreignResponseFixed,
  requestCookieMatchesRequest, requestCookieExpiresWithRequest, issuedBeforeRequestExpiry, requestCookiesWithinLimit, requestCookiesKeptWithinLimit, olderRequestCookiesRemovedFirst,
  retainedRequestCookiesMatchLimit, unusableRequestCookiesRemoved, plantedRequestCookiesHarmless, expiredRequestUnavailable,
  discardedRequestUnobservable, discardedTokenUnobservable, discardedCodeHasNoUsableToken, renewalKeepsAccounts, emptiedCookieStaysEmpty, loginCookieMatchesSession, operationProgresses, singleExchange,
  replayRevokesTokens, exchangeBound, maxAgeZeroAuthenticated, conflictRejected, invalidDestinationNotRedirected,
  redirectUriAllowed, webSecureScheme, portVariesOnlyForNativeLoopback, grantAuthenticated, revokedOnlyByAuthenticated, revokedOnlyByIssuedClient,
  pkceEnforced, idTokenBound, acrMatchesLogin, acrAnnounced, unsupportedParametersRejected, authorizationResponseBound,
  tokenEndpointResponses, tokenRequestChecked, tokenClientRead, metadataConsistent, scopesWithinRegistration, ...securityInvariants,
] as const;

export const reaches = [
  reachNone, reachLogin, reachConsent, reachSelectAccount, reachCreate, reachNoPrompt, reachExchange, reachPkceExchange,
  reachReplayRevoked, reachForeignReplayKept, reachNoRedirect, reachLoginConsent, reachSelectLogin, reachMaxAge, reachMaxAgeStale,
  reachMaxAgeZero, reachMaxAgeZeroConsent, reachMaxAgeZeroTabs, reachHint, reachHintMismatch, reachTwoRequests, reachCancelled, reachLogoutMidway, reachCodeExpired,
  reachConflictRejected, reachSelectLoginConsent, reachMaxAgeHint, reachLoginHint, reachCustomScheme, reachLoopbackPortExchange,
  reachPublicExchange, reachBasicExchange, reachPostExchange, reachExchangeWithoutPkce, reachPkceMissing, reachIdTokenNonce, reachAcrReturned, reachAcrOmitted, reachPlainRejected, reachNonOidcRejected,
  reachStateReturned, reachErrorWithState, reachSignedInIssuance, reachPendingExpired, reachIssuedExpired, reachFailedExpired,
  reachRequestCookiesOverLimit, reachUnusableRequestCookies, reachUnregisteredScopeDropped, reachScopeWithoutOpenidRejected, ...securityReaches,
] as const;
