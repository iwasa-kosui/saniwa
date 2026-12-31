import {
  applies,
  arm,
  bool,
  byDecision,
  durationSeconds,
  int,
  invariant,
  matchOption,
  matchResult,
  matchSum,
  none,
  partial,
  reach,
  setLit,
  some,
  stricter,
} from "../../src/dsl/core.ts";
import type { BoolD, ConstraintSpec, X } from "../../src/dsl/core.ts";
import * as dc from "./decisions.ts";
import * as rq from "./requirements.ts";
import { effectiveApplicationType, effectiveAuthMethod, loopbackHosts, parseRedirectUri, registeredClients } from "./redirect-uri.ts";
import { s256Challenge } from "./rules.ts";
import {
  ApplicationType,
  ChallengeMethodParam,
  ClientAuthMethod,
  ClientId,
  ClientType,
  CodeChallenge,
  CodeState,
  CodeVerifier,
  Consent,
  CredentialCheck,
  Duration,
  Operation,
  Pkce,
  PresentedMethod,
  Prompt,
  RedirectError,
  RedirectUri,
  RequestId,
  TokenState,
  UriParts,
  UriScheme,
} from "./types.ts";
import {
  cancellations,
  clock,
  codes,
  confidentialPkceRequired,
  consents,
  events,
  grants,
  issuances,
  lastRejection,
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
      partial(rq.rfcExchangeClientId, "コードが発行された client_id との一致だけを扱う。認証されたクライアントへの発行かは confidentialAuthenticated が確認する。"),
      partial(rq.coreTokenValidationCodeIssuedToClient, "コードが発行された client_id との一致だけを扱う。認証されたクライアントへの発行かは confidentialAuthenticated が確認する。"),
      partial(rq.rfcExchangeRedirectUri, "値の一致だけを扱う。モデルの交換は redirect_uri を必ず持つため、欠落の検査は無い。"),
      applies(rq.coreTokenValidationRedirectUri),
      applies(rq.rfcCodeBound),
      applies(rq.pkceVerify),
      partial(rq.pkceBinding, "認可コードが持つ code_challenge と、交換で提示した code_verifier の照合だけを扱う。code_challenge を認可コードに紐づける操作の確認は扱わない。"),
      applies(rq.rfcCodeExpire),
      partial(rq.rfcExchangeCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
      partial(rq.coreTokenValidationCodeValid, "有効性のうち、有効期限内であることだけを扱う。"),
    ],
  },
  grants.forall("grant", (grant) =>
    grant.get("client").eq(codes.at(grant.get("code")).get("client"))
      .and(grant.get("redirectUri").eq(codes.at(grant.get("code")).get("redirectUri")))
      .and(
        matchOption(codes.at(grant.get("code")).get("pkce"), {
          Some: arm("pkce", (pkce) =>
            matchOption(grant.get("verifier"), {
              Some: arm("presented", (presented) => s256Challenge.call(presented).eq(pkce.get("challenge"))),
              None: () => bool(false),
            })),
          None: () => bool(true),
        }),
      )
      .and(grant.get("at").lt(codes.at(grant.get("code")).get("expiresAt")))),
);

const clientTypeOf = (client: ClientX) => registeredClients.at(client).get("clientType");
const registeredMethodOf = (client: ClientX) => effectiveAuthMethod.call(registeredClients.at(client).get("tokenEndpointAuthMethod"));

const isRegisteredMethod = (presented: ReturnType<typeof PresentedMethod.of>, registered: ReturnType<typeof ClientAuthMethod.of>) =>
  presented.eq(PresentedMethod.of("ClientSecretBasic")).and(registered.eq(ClientAuthMethod.of("ClientSecretBasic")))
    .or(presented.eq(PresentedMethod.of("ClientSecretPost")).and(registered.eq(ClientAuthMethod.of("ClientSecretPost"))))
    .or(presented.eq(PresentedMethod.of("ClientSecretJwt")).and(registered.eq(ClientAuthMethod.of("ClientSecretJwt"))))
    .or(presented.eq(PresentedMethod.of("PrivateKeyJwt")).and(registered.eq(ClientAuthMethod.of("PrivateKeyJwt"))));

export const confidentialAuthenticated = invariant(
  "confidentialAuthenticated",
  {
    id: "session/invariant/confidential-authenticated",
    title: "機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している",
    basis: [
      applies(rq.rfcExchangeRequireClientAuth),
      partial(rq.rfcExchangeAuthenticateClient, "認証の成功を、外部関数の照合の結果に基づいて確認する。照合の正しさは、外部関数の契約が担保する。"),
      partial(rq.coreTokenValidationClientAuth, "認証の成功を、外部関数の照合の結果に基づいて確認する。照合の正しさは、外部関数の契約が担保する。"),
      applies(rq.coreTokenRequestClientAuth),
      partial(rq.rfcClientAuthOneMethod, "認可サーバーが複数の方法を提示したリクエストを拒否することを、トークンの発行に使われた提示が1つだけであることで確認する。"),
      partial(rq.rfcTokenClientAuth, "機密クライアントの認証の義務を、トークンの発行が認証の成功に基づくことで確認する。"),
      stricter(rq.rfc9700ClientAuthEnforce, "SHOULD を、実施できるかにかかわらず適用する。"),
      partial(rq.rfcExchangeClientId, "認証済みの機密クライアントへの発行と、公開クライアントの client_id への発行を扱う。コードの発行先との一致は exchangeBound が確認する。"),
      applies(rq.rfcClientAuthPublicNoRely),
    ],
  },
  tokens.keys().forall("tokenId", (tokenId) =>
    grants.exists("grant", (grant) =>
      grant.get("token").eq(tokenId)
        .and(grant.get("code").eq(tokens.at(tokenId).get("code")))
        .and(grant.get("client").eq(tokens.at(tokenId).get("client")))
        .and(
          matchSum(grant.get("presentation"), {
            Absent: () => clientTypeOf(tokens.at(tokenId).get("client")).eq(ClientType.of("Public")),
            Multiple: () => bool(false),
            Single: arm("presented", (presented) =>
              clientTypeOf(tokens.at(tokenId).get("client")).eq(ClientType.of("Confidential"))
                .and(presented.get("check").eq(CredentialCheck.of("Verified")))
                .and(isRegisteredMethod(presented.get("method"), registeredMethodOf(tokens.at(tokenId).get("client"))))),
          }),
        )),
  ),
);

export const authFailureKeepsState = invariant(
  "authFailureKeepsState",
  {
    id: "session/invariant/auth-failure-keeps-state",
    title: "コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない",
    basis: [
      byDecision(dc.authenticateBeforeCode),
      partial(rq.rfcExchangeAuthenticateClient, "認証の失敗でコードとトークンの状態が変わらないことだけを扱う。認証の成功の確認は confidentialAuthenticated が扱う。"),
      partial(rq.coreTokenValidationClientAuth, "認証の失敗でコードとトークンの状態が変わらないことだけを扱う。"),
      partial(rq.rfcCodeReuse, "使用済みになるのは、交換が成功したコードだけであることを扱う。再提示の拒否は singleExchange が扱う。"),
      partial(rq.rfcCodeRevoke, "失効するのは、クライアント認証を通過した再提示のコードだけであることを扱う。失効することは replayRevokesTokens が扱う。"),
      byDecision(dc.foreignCodeTreatedAsReplay),
    ],
  },
  codes.keys().forall("codeId", (codeId) =>
    matchSum(codes.at(codeId).get("state"), {
      Issued: () => bool(true),
      Used: arm("tokenId", (tokenId) =>
        grants.exists("grant", (grant) => grant.get("code").eq(codeId).and(grant.get("token").eq(tokenId)))),
    }))
    .and(
      tokens.keys().forall("tokenId", (tokenId) =>
        tokens.at(tokenId).get("state").eq(TokenState.of("Revoked")).implies(replayed.contains(tokens.at(tokenId).get("code")))),
    ),
);

export const publicClientPkceVerified = invariant(
  "publicClientPkceVerified",
  {
    id: "session/invariant/public-client-pkce-verified",
    title: "公開クライアントに発行したトークンは、すべて PKCE の検証を経ている。コードが code_challenge を持ち、交換が code_verifier を提示し、その S256 が一致する",
    basis: [
      partial(rq.rfc9700PkcePublicMust, "公開クライアントが PKCE を使う義務を、トークンの発行が PKCE の検証を経ることで確認する。"),
      partial(rq.rfc9700PkceServerSupport, "PKCE に対応する範囲のうち、S256 の検証を経た発行だけを扱う。"),
      applies(rq.pkceVerify),
      partial(rq.pkceMissingChallenge, "code_challenge の無いリクエストの拒否を、公開クライアントのコードが code_challenge を持つことで確認する。"),
      partial(rq.rfcExchangeClientId, "公開クライアントの client_id への発行だけを扱う。"),
    ],
  },
  tokens.keys().forall("tokenId", (tokenId) =>
    clientTypeOf(tokens.at(tokenId).get("client")).eq(ClientType.of("Public")).implies(
      grants.exists("grant", (grant) =>
        grant.get("token").eq(tokenId)
          .and(grant.get("code").eq(tokens.at(tokenId).get("code")))
          .and(
            matchOption(codes.at(grant.get("code")).get("pkce"), {
              Some: arm("pkce", (pkce) =>
                matchOption(grant.get("verifier"), {
                  Some: arm("presented", (presented) => s256Challenge.call(presented).eq(pkce.get("challenge"))),
                  None: () => bool(false),
                })),
              None: () => bool(false),
            }),
          )),
    )),
);

export const pkceDowngradeRejected = invariant(
  "pkceDowngradeRejected",
  {
    id: "session/invariant/pkce-downgrade-rejected",
    title: "code_challenge を持たないコードの交換に、code_verifier が提示されていない",
    basis: [applies(rq.rfc9700PkceDowngrade), applies(rq.rfc9700PkceDowngradeReject)],
  },
  grants.forall("grant", (grant) =>
    matchOption(codes.at(grant.get("code")).get("pkce"), {
      Some: () => bool(true),
      None: () => grant.get("verifier").eq(none(CodeVerifier)),
    })),
);

const accepted = (rid: ReturnType<typeof RequestId.lit>): X<BoolD> =>
  matchSum(requests.at(rid).get("state"), { Pending: () => bool(true), Issued: () => bool(true), Failed: () => bool(false) });

export const pkceMethodS256Only = invariant(
  "pkceMethodS256Only",
  {
    id: "session/invariant/pkce-method-s256-only",
    title: "受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない",
    basis: [
      applies(rq.pkceUnsupportedTransform),
      applies(rq.pkceMtiS256),
      stricter(rq.pkcePlainShouldNot, "SHOULD NOT を、S256 に対応できないクライアントのための例外を設けずに、必ず拒否する。"),
      applies(rq.pkceMethodDefault),
      partial(rq.rfc9700PkceServerSupport, "PKCE に対応する範囲のうち、S256 だけを受け付けることを扱う。"),
      byDecision(dc.pkceS256Only),
      byDecision(dc.pkceMethodNeedsChallenge),
    ],
  },
  requests.keys().forall("request", (rid) =>
    accepted(rid).implies(
      requests.at(rid).get("codeChallenge").eq(none(CodeChallenge))
        .and(requests.at(rid).get("codeChallengeMethod").eq(none(ChallengeMethodParam)))
        .or(
          requests.at(rid).get("codeChallenge").neq(none(CodeChallenge))
            .and(requests.at(rid).get("codeChallengeMethod").eq(some(ChallengeMethodParam.lit("S256")))),
        ),
    )),
);

export const pkceRequiredEnforced = invariant(
  "pkceRequiredEnforced",
  {
    id: "session/invariant/pkce-required-enforced",
    title: "受け付けたリクエストは、公開クライアントのとき、機密クライアントで PKCE を必須とする方針のとき、code_challenge を送っている。交換に成功したコードも、同じ場合に code_challenge を持つ",
    basis: [
      applies(rq.pkceMissingChallenge),
      partial(rq.rfc9700PkcePublicMust, "公開クライアントが PKCE を使う義務を、認可サーバーが PKCE の無いリクエストを拒否することで確認する。"),
      stricter(rq.rfc9700PkceConfidentialRecommended, "RECOMMENDED を、方針の定数が真のときは必須として確認する。"),
      partial(rq.pkceServerMayAcceptNonPkce, "方針の定数が偽のときに、PKCE を使わないクライアントを受け付けることだけを扱う。"),
      byDecision(dc.confidentialPkceDefault),
    ],
  },
  requests.keys().forall("request", (rid) =>
    accepted(rid).implies(
      clientTypeOf(requests.at(rid).get("client")).eq(ClientType.of("Public"))
        .or(confidentialPkceRequired)
        .implies(requests.at(rid).get("codeChallenge").neq(none(CodeChallenge))),
    ))
    .and(
      grants.forall("grant", (grant) =>
        clientTypeOf(grant.get("client")).eq(ClientType.of("Public"))
          .or(confidentialPkceRequired)
          .implies(codes.at(grant.get("code")).get("pkce").neq(none(Pkce)))),
    ),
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

type ClientX = ReturnType<typeof ClientId.lit>;
type UriX = ReturnType<typeof RedirectUri.lit>;
type PartsX = ReturnType<typeof UriParts.make>;

const partsEqualExceptPort = (r: PartsX, u: PartsX) =>
  r.get("scheme").eq(u.get("scheme"))
    .and(r.get("hasAuthority").eq(u.get("hasAuthority")))
    .and(r.get("host").eq(u.get("host")))
    .and(r.get("path").eq(u.get("path")))
    .and(r.get("query").eq(u.get("query")));

const withParts = (registered: UriX, requested: UriX, whenParsed: (r: PartsX, u: PartsX) => ReturnType<typeof bool>, otherwise: boolean) =>
  matchResult(parseRedirectUri.call(registered), {
    Ok: arm("registeredParts", (r) =>
      matchResult(parseRedirectUri.call(requested), {
        Ok: arm("requestedParts", (u) => whenParsed(r, u)),
        Err: () => bool(otherwise),
      })),
    Err: () => bool(otherwise),
  });

const isHttpLoopback = (p: PartsX) => p.get("scheme").eq(UriScheme.lit("http")).and(loopbackHosts.contains(p.get("host")));

const isNativeClient = (client: ClientX) =>
  effectiveApplicationType.call(registeredClients.at(client).get("applicationType")).eq(ApplicationType.of("Native"));

const allowedByRegistration = (client: ClientX, uri: UriX) =>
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
    title: "client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる",
    basis: [
      partial(rq.rfcRedirectErrorNoRedirect, "client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。"),
      partial(rq.rfc9700RedirectExact, "例外を含む照合の結果を、登録内容と部品から確認する。"),
      applies(rq.rfc9700ExactEqual),
      applies(rq.coreRedirectUriExact),
      stricter(rq.rfcRegistrationRequired, "登録を求める対象をすべてのクライアントにする。client type (機密か公開か) にかかわらず登録を求める。"),
      partial(rq.coreRequestValidation, "client_id と redirect_uri だけを検証する。"),
    ],
  },
  requests.keys().forall("request", (rid) =>
    allowedByRegistration(requests.at(rid).get("client"), requests.at(rid).get("redirectUri")).not().implies(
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
    registeredClients.at(grant.get("client")).get("redirectUris").exists("registered", (registered) =>
      withParts(
        registered,
        grant.get("redirectUri"),
        (r, u) => partsEqualExceptPort(r, u).and(r.get("port").neq(u.get("port"))),
        false,
      ))),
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

export const reachConfidentialExchange = reach(
  "reachConfidentialExchange",
  "機密クライアントが認証して、コードの交換に成功する",
  grants.exists("grant", (grant) => clientTypeOf(grant.get("client")).eq(ClientType.of("Confidential"))),
);
export const reachPublicExchange = reach(
  "reachPublicExchange",
  "公開クライアントが client_id と PKCE の code_verifier を提示して、コードの交換に成功する",
  grants.exists("grant", (grant) => clientTypeOf(grant.get("client")).eq(ClientType.of("Public")))
);
export const reachAuthRetry = reach(
  "reachAuthRetry",
  "クライアント認証の失敗の後に、同じクライアントが正しい認証で、未使用だった同じコードの交換に成功する",
  matchOption(lastRejection, {
    Some: arm("rejection", (rejection) =>
      grants.exists("grant", (grant) =>
        rejection.get("code").eq(grant.get("code"))
          .and(rejection.get("client").eq(grant.get("client")))
          .and(rejection.get("codeState").eq(CodeState.of("Issued"))))),
    None: () => bool(false),
  }),
);
export const reachConfidentialWithoutPkce = reach(
  "reachConfidentialWithoutPkce",
  "PKCE を使わない機密クライアントが、コードの交換に成功する",
  grants.exists("grant", (grant) =>
    clientTypeOf(grant.get("client")).eq(ClientType.of("Confidential"))
      .and(codes.at(grant.get("code")).get("pkce").eq(none(Pkce)))),
);
export const reachPkceMethodRejected = reach(
  "reachPkceMethodRejected",
  "code_challenge_method が S256 ではないリクエストが、invalid_request で失敗する",
  requests.keys().exists("request", (rid) =>
    requests.at(rid).get("codeChallengeMethod").eq(some(ChallengeMethodParam.lit("plain"))).and(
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
export const reachPkceMissingRejected = reach(
  "reachPkceMissingRejected",
  "公開クライアントの code_challenge の無いリクエストが、invalid_request で失敗する",
  requests.keys().exists("request", (rid) =>
    registeredClients.keys().contains(requests.at(rid).get("client"))
      .and(clientTypeOf(requests.at(rid).get("client")).eq(ClientType.of("Public")))
      .and(requests.at(rid).get("codeChallenge").eq(none(CodeChallenge)))
      .and(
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
  redirectUriAllowed, webSecureScheme, portVariesOnlyForNativeLoopback, confidentialAuthenticated, authFailureKeepsState,
  publicClientPkceVerified, pkceDowngradeRejected, pkceMethodS256Only, pkceRequiredEnforced,
] as const;

export const reaches = [
  reachNone, reachLogin, reachConsent, reachSelectAccount, reachCreate, reachNoPrompt, reachExchange,
  reachReplayRevoked, reachNoRedirect, reachLoginConsent, reachSelectLogin, reachMaxAge, reachMaxAgeStale,
  reachMaxAgeZero, reachMaxAgeZeroConsent, reachMaxAgeZeroTabs, reachHint, reachHintMismatch, reachTwoRequests, reachCancelled, reachLogoutMidway, reachCodeExpired,
  reachConflictRejected, reachSelectLoginConsent, reachMaxAgeHint, reachLoginHint, reachCustomScheme, reachLoopbackPortExchange,
  reachConfidentialExchange, reachPublicExchange, reachAuthRetry, reachConfidentialWithoutPkce, reachPkceMethodRejected, reachPkceMissingRejected,
] as const;
