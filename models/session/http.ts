import {
  applies, arm, because, bool, boolT, byDecision, constant, constraint, err, fn0, fn1, fn2, fn3, ifElse, int, intT, matchEnum, matchOption, matchSum, none, ok, optionOf, partial, resultOf, setLit, setOf, some, stricter,
} from "../../src/dsl/core.ts";
import type { BoolD, FnSpec, P, T, X } from "../../src/dsl/core.ts";
import { addressClaims, claimNames, emailClaims, idTokenClaimNames, idTokenClaimTable, phoneClaims, profileClaims, subjectClaims } from "./claims.ts";
import { clientAuthenticated } from "./client-auth.ts";
import { clientDocumentsEnabled } from "./client-document.ts";
import * as dec from "./decisions.ts";
import { authenticationContext, issuer, plainHttpsUri } from "./id-token.ts";
import { grantedScope, scopeToken, supportedScopes } from "./oauth-scope.ts";
import { errorToRegisteredClient, supportedChallengeMethods, supportedGrantTypeNames, supportedResponseTypes } from "./parameters.ts";
import * as rq from "./requirements.ts";
import { codeIdOf } from "./confidential-values.ts";
import {
  AccessToken, AcrValue, ClaimName, UnverifiedDestination, AuthorizationRedirect, AuthorizationResult, AuthRequest, BodySecret, ClientCredentials, ClientId, ClientState, Endpoints, ErrorCode, ErrorPage, ExchangeError, ExchangeInput, GrantTypeParam,
  HeaderValue, MetadataValue, NoRedirectReason, PageReason, PresentedClient, ProviderMetadata, RedirectError, RedirectUri, ServerUri, Token, TokenError, TokenErrorResponse, TokenParams,
  TokenRequest, TokenResponse,
} from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const redirectStatus = constant("redirectStatus", intT, int(303), {
  id: "session/http/redirect-status",
  title: "認可応答のリダイレクトには HTTP 303 を使う",
  basis: [applies(rq.rfc9700No307), applies(rq.rfc9700Use303)],
});
export const successStatus = constant("successStatus", intT, int(200), {
  id: "session/http/success-status",
  title: "成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う",
  basis: [
    partial(rq.discoverySuccess, "状態コードを 200 とする部分だけを扱う。application/json の Content-Type と、JSON オブジェクトのメンバーについての部分は扱わない。"),
    applies(rq.rfc9110Ok),
    byDecision(dec.responseAsData),
    byDecision(dec.interactionPageStatus),
    byDecision(dec.jwkSetStatus),
  ],
});
export const badRequestStatus = constant("badRequestStatus", intT, int(400), {
  id: "session/http/bad-request-status",
  title: "リダイレクトできない認可リクエストと、トークンエンドポイントのエラーには HTTP 400 を使う",
  basis: [applies(rq.rfcTokenErrorStatus), byDecision(dec.errorPageStatus)],
});
export const unauthorizedStatus = constant("unauthorizedStatus", intT, int(401), {
  id: "session/http/unauthorized-status",
  title: "クライアントの認証の失敗には HTTP 401 を使う",
  basis: [applies(rq.rfcInvalidClient401Must), applies(rq.rfcInvalidClient401May), byDecision(dec.invalidClientAlways401)],
});
export const serverErrorStatus = constant("serverErrorStatus", intT, int(500), {
  id: "session/http/server-error-status",
  title: "組み込む側の不具合で応答を作れない UserInfo のリクエストには HTTP 500 を使う",
  basis: [byDecision(dec.accountMismatchFailure)],
});
export const clientChallenge = constant("clientChallenge", HeaderValue, HeaderValue.lit("Basic realm=\"op\", charset=\"UTF-8\""), {
  id: "session/http/client-challenge",
  title: "401 の応答に、Basic の WWW-Authenticate を付ける",
  basis: [partial(rq.rfcInvalidClientChallenge, "クライアントが Basic で認証を試みた場合だけを満たす。ほかの方式で試みた場合も、saniwa が対応する Basic の WWW-Authenticate を返す。"), applies(rq.rfc9110Unauthorized)],
});
export const noStore = constant("noStore", HeaderValue, HeaderValue.lit("no-store"), {
  id: "session/http/no-store",
  title: "トークンエンドポイントの応答をキャッシュさせない",
  basis: [applies(rq.coreTokenResponseNoStore), applies(rq.rfcTokenNoStore)],
});
export const noCache = constant("noCache", HeaderValue, HeaderValue.lit("no-cache"), {
  id: "session/http/no-cache",
  title: "トークンエンドポイントの応答に、HTTP/1.0 のためのキャッシュの禁止も付ける",
  basis: [applies(rq.rfcTokenNoStore)],
});
export const bearer = constant("bearer", HeaderValue, HeaderValue.lit("Bearer"), {
  id: "session/http/token-type",
  title: "アクセストークンの種類を Bearer とする",
  basis: [applies(rq.coreTokenTypeBearer)],
});

export const supportedGrantTypes = constant("supportedGrantTypes", setOf(GrantTypeParam), setLit(GrantTypeParam, ...supportedGrantTypeNames.map((v) => GrantTypeParam.lit(v))), {
  id: "session/support/grant-types",
  title: "対応する grant_type を authorization_code だけとする",
  basis: [applies(rq.rfcUnsupportedGrantType), byDecision(dec.metadataByRule)],
});
export const signingAlgorithms = constant("signingAlgorithms", setOf(MetadataValue), setLit(MetadataValue, MetadataValue.lit("RS256")), {
  id: "session/support/signing-algorithms",
  title: "ID Token の署名のアルゴリズムを RS256 だけとする",
  basis: [applies(rq.discoveryRs256), byDecision(dec.metadataByRule)],
});
export const issInResponseSupported = constant("issInResponseSupported", boolT, bool(true), {
  id: "session/support/iss-parameter",
  title: "認可応答の iss への対応を、メタデータで示す",
  basis: [applies(rq.rfc9207MetadataSupport), byDecision(dec.issuerInResponse)],
});
export const requestObjectSupported = constant("requestObjectSupported", boolT, bool(false), {
  id: "session/support/request-object",
  title: "request と request_uri に対応しないことを、メタデータで明示する",
  basis: [applies(rq.discoveryRequestUriDefault), byDecision(dec.metadataByRule)],
});
export const endpoints = constant(
  "endpoints",
  Endpoints,
  Endpoints.make({
    authorization: ServerUri.lit("https://op.example/authorize"),
    token: ServerUri.lit("https://op.example/token"),
    userInfo: ServerUri.lit("https://op.example/userinfo"),
    jwks: ServerUri.lit("https://op.example/jwks"),
  }),
  {
    id: "session/config/endpoints-value",
    title: "エンドポイントの URL を、配備ごとに決める",
    basis: [byDecision(dec.serverUris)],
  },
);

export const endpointsAllowed = fn1(
  spec("endpointsAllowed", "設定で渡すエンドポイントが、互いに異なる https の URL で、クエリもフラグメントも userinfo も含まないか判定する"),
  param("given", Endpoints),
  boolT,
  (given) =>
    constraint(
      {
        id: "session/config/endpoints",
        title: "エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない",
        basis: [
          applies(rq.discoveryAuthorizationHttps),
          applies(rq.discoveryTokenHttps),
          applies(rq.discoveryUserInfoHttps),
          applies(rq.discoveryJwksHttps),
          byDecision(dec.serverUris),
          byDecision(dec.distinctEndpoints),
          byDecision(dec.configChecked),
        ],
      },
      plainHttpsUri.call(given.get("authorization"))
        .and(plainHttpsUri.call(given.get("token")))
        .and(plainHttpsUri.call(given.get("userInfo")))
        .and(plainHttpsUri.call(given.get("jwks")))
        .and(given.get("authorization").neq(given.get("token")))
        .and(given.get("authorization").neq(given.get("userInfo")))
        .and(given.get("authorization").neq(given.get("jwks")))
        .and(given.get("token").neq(given.get("userInfo")))
        .and(given.get("token").neq(given.get("jwks")))
        .and(given.get("userInfo").neq(given.get("jwks"))),
    ),
);

export const errorCodeOf = fn1(
  spec("errorCodeOf", "リダイレクトで返すエラーを、error パラメーターの値にする"),
  param("error", RedirectError),
  ErrorCode,
  (error) =>
    matchEnum(
      error,
      {
        InvalidRequest: () => ErrorCode.lit("invalid_request"),
        LoginRequired: () => ErrorCode.lit("login_required"),
        AccountSelectionRequired: () => ErrorCode.lit("account_selection_required"),
        ConsentRequired: () => ErrorCode.lit("consent_required"),
        AccessDenied: () => ErrorCode.lit("access_denied"),
        UnsupportedResponseType: () => ErrorCode.lit("unsupported_response_type"),
        InvalidScope: () => ErrorCode.lit("invalid_scope"),
        RequestNotSupported: () => ErrorCode.lit("request_not_supported"),
        RequestUriNotSupported: () => ErrorCode.lit("request_uri_not_supported"),
      },
      {
        id: "session/http/authorization-error-code",
        title: "認可応答の error は、規格が定める1つのコードとする",
        basis: [
          applies(rq.rfcErrorCodes),
          applies(rq.rfcUnsupportedResponseType),
          applies(rq.rfcInvalidScope),
          partial(rq.coreRequestNotSupported, errorToRegisteredClient),
          partial(rq.coreRequestUriNotSupported, errorToRegisteredClient),
        ],
      },
    ),
);

export const echoedState = fn1(
  spec("echoedState", "認可リクエストの state を、変えずに応答の state とする"),
  param("req", AuthRequest),
  optionOf(ClientState),
  (req) =>
    matchOption(req.get("clientState"), {
      Some: because(
        {
          id: "session/http/state-echo",
          title: "認可リクエストに state があれば、同じ値を応答に含める",
          basis: [applies(rq.rfcResponseState)],
        },
        arm("value", (value) => some(value)),
      ),
      None: () => none(ClientState),
    }),
);

export const redirectOf = fn2(
  spec("redirectOf", "認可の結果を、検証した宛先へのリダイレクトにする"),
  param("req", AuthRequest),
  param("result", AuthorizationResult),
  AuthorizationRedirect,
  (req, result) =>
    AuthorizationRedirect.make({
      status: redirectStatus,
      destination: req.get("redirectUri"),
      result,
      clientState: echoedState.call(req),
      issuer,
    }),
);

export const errorPage = fn1(
  spec("errorPage", "宛先を信頼できない認可リクエストへの、リダイレクトを伴わない応答を作る"),
  param("reason", PageReason),
  ErrorPage,
  (reason) => ErrorPage.make({ status: badRequestStatus, reason }),
);

export const pageReasonOf = fn1(
  spec("pageReasonOf", "リダイレクトできない失敗の理由を、画面に示す理由にする"),
  param("reason", NoRedirectReason),
  PageReason,
  (reason) =>
    matchEnum(reason, {
      UnknownClient: () => PageReason.of("UnknownClient"),
      MismatchedRedirectUri: () => PageReason.of("MismatchedRedirectUri"),
      ClientDocumentUnavailable: () => PageReason.of("ClientDocumentUnavailable"),
      ClientDocumentRejected: () => PageReason.of("ClientDocumentRejected"),
      UntrustedDestination: () => PageReason.of("UntrustedDestination"),
    }, {
      id: "session/http/page-reason",
      title: "リダイレクトできない失敗の理由を、そのまま画面に示す",
      basis: [byDecision(dec.errorPageStatus), byDecision(dec.clientDocumentScreens), byDecision(dec.untrustedDestination)],
    }),
);

export const readDestination = fn2(
  spec(
    "readDestination",
    "認可リクエストの client_id と redirect_uri を、宛先の候補として読み取る。この規則は、候補を登録値と照合しない。外側の層は、開始の操作が応答に含めた宛先だけにリダイレクトし、候補にはリダイレクトしない。外側の層は、値の無いパラメーターを先に除いてから、同じ名前のパラメーターの数を数える。外側の層は、値が無いか、2つ以上あるか、形式に合わなければ、None を渡す",
  ),
  param("client", optionOf(ClientId)),
  param("redirectUri", optionOf(RedirectUri)),
  resultOf(UnverifiedDestination, PageReason),
  (client, redirectUri) =>
    matchOption(
      client,
      {
        Some: arm("clientId", (clientId) =>
          matchOption(
            redirectUri,
            {
              Some: arm("uri", (uri) => ok(UnverifiedDestination.make({ client: clientId, redirectUri: uri }), PageReason)),
              None: () => err(UnverifiedDestination, PageReason.of("MismatchedRedirectUri")),
            },
            {
              id: "session/destination/unreadable-redirect-uri",
              title: "client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする",
              basis: [
                partial(rq.rfcRedirectErrorNoRedirect, "redirect_uri が欠落するか、形式が不正な場合だけを扱う。登録値との一致は checkDestination が扱う。"),
                partial(rq.rfcParameterOnce, "redirect_uri の重複だけを扱う。"),
                partial(rq.rfcParameterEmpty, "値の無い redirect_uri を除いた結果が None である場合だけを扱う。値の無いパラメーターを除くのは外側の層である。"),
                byDecision(dec.errorPageStatus),
              ],
            },
          )),
        None: () => err(UnverifiedDestination, PageReason.of("UnknownClient")),
      },
      {
        id: "session/destination/unreadable-client",
        title: "client_id を1つの値として読み取れなければ、UnknownClient の画面にする",
        basis: [
          partial(rq.rfcRedirectErrorNoRedirect, "client_id が欠落するか、形式が不正な場合だけを扱う。登録の有無は registrationOf が扱う。"),
          partial(rq.rfcParameterOnce, "client_id の重複だけを扱う。"),
          partial(rq.rfcParameterEmpty, "値の無い client_id を除いた結果が None である場合だけを扱う。値の無いパラメーターを除くのは外側の層である。"),
          byDecision(dec.errorPageStatus),
        ],
      },
    ),
);

export const usesTwoMethods = fn1(
  spec("usesTwoMethods", "トークンリクエストが、Authorization ヘッダーと本文の認証情報の両方か、本文の2つの方法で認証を試みたか判定する。読み取れない値と、対応しない方法の認証情報も、認証の試みに数える"),
  param("params", TokenParams),
  boolT,
  (params) => {
    const sentInBody = (): X<BoolD> =>
      matchSum(params.get("bodySecret"), {
        NoSecret: () => bool(false),
        UnreadableSecret: () => bool(true),
        ReadableSecret: () => bool(true),
        UnsupportedCredentials: () => bool(true),
        CombinedCredentials: () => bool(true),
      });
    return constraint(
      {
        id: "session/token-request/two-methods",
        title: "Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする",
        basis: [
          applies(rq.rfcTokenInvalidRequest),
          stricter(rq.rfcSingleAuthMethod, "クライアントの義務を、OP が2つの方法を使うリクエストを拒否することで強制する。"),
          byDecision(dec.unreadableClientCredentials),
          byDecision(dec.unsupportedCredentials),
        ],
      },
      matchSum(params.get("header"), {
        NoHeader: () => params.get("bodySecret").eq(BodySecret.of("CombinedCredentials")),
        UnusableHeader: () => sentInBody(),
        BasicHeader: () => sentInBody(),
      }),
    );
  },
);

export const clientIdsDiffer = fn1(
  spec("clientIdsDiffer", "Authorization ヘッダーの Basic の client_id と、本文の client_id が、両方あって異なるか判定する"),
  param("params", TokenParams),
  boolT,
  (params) =>
    constraint(
      {
        id: "session/token-request/client-id-mismatch",
        title: "Authorization ヘッダーの Basic の client_id と本文の client_id が両方あって異なれば、食い違いとする",
        basis: [byDecision(dec.clientIdMismatch)],
      },
      matchSum(params.get("header"), {
        NoHeader: () => bool(false),
        UnusableHeader: () => bool(false),
        BasicHeader: arm("basic", (basic) =>
          matchOption(params.get("client"), {
            Some: arm("named", (named) => named.neq(basic.get("client"))),
            None: () => bool(false),
          })),
      }),
    ),
);

export const presentedClientOf = fn1(
  spec(
    "presentedClientOf",
    "トークンリクエストから、認証するクライアントと認証情報を1組にして取り出す。Authorization ヘッダーか本文の client_secret を読み取れない場合、対応しない方法の認証情報がある場合、2つの方法を併用した場合、client_id が無い場合は、None を渡す",
  ),
  param("params", TokenParams),
  optionOf(PresentedClient),
  (params) =>
    matchSum(
      params.get("header"),
      {
        NoHeader: () =>
          matchOption(params.get("client"), {
            Some: arm("named", (named) =>
              matchSum(
                params.get("bodySecret"),
                {
                  NoSecret: () => some(PresentedClient.make({ client: named, credentials: ClientCredentials.of("NoCredentials") })),
                  UnreadableSecret: () => none(PresentedClient),
                  ReadableSecret: arm("sent", (sent) =>
                    some(PresentedClient.make({ client: named, credentials: ClientCredentials.of("PostCredentials", sent) }))),
                  UnsupportedCredentials: () => none(PresentedClient),
                  CombinedCredentials: () => none(PresentedClient),
                },
                {
                  id: "session/token-request/presented-body",
                  title: "Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない",
                  basis: [applies(rq.rfcBodyCredentials), applies(rq.rfcInvalidClient), byDecision(dec.unreadableClientCredentials), byDecision(dec.unsupportedCredentials)],
                },
              )),
            None: () => none(PresentedClient),
          }),
        UnusableHeader: () => none(PresentedClient),
        BasicHeader: arm("basic", (basic) =>
          matchSum(
            params.get("bodySecret"),
            {
              NoSecret: () =>
                some(PresentedClient.make({ client: basic.get("client"), credentials: ClientCredentials.of("BasicCredentials", basic.get("secret")) })),
              UnreadableSecret: () => none(PresentedClient),
              ReadableSecret: () => none(PresentedClient),
              UnsupportedCredentials: () => none(PresentedClient),
              CombinedCredentials: () => none(PresentedClient),
            },
            {
              id: "session/token-request/presented-basic",
              title: "Basic の client_id と client_secret は、本文に認証情報が無い場合だけ認証に使う",
              basis: [stricter(rq.rfcSingleAuthMethod, "2つの方法を使うリクエストでは、どちらの認証情報も使わない。")],
            },
          )),
      },
      {
        id: "session/token-request/presented-header",
        title: "Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない",
        basis: [applies(rq.rfcInvalidClient), byDecision(dec.unreadableClientCredentials), byDecision(dec.publicWithoutCredentials)],
      },
    ),
);

export const checkTokenRequest = fn1(
  spec(
    "checkTokenRequest",
    "トークンリクエストのパラメーターとクライアントの認証を確かめ、コードの交換の入力にする。外側の層は、値の無いパラメーターを先に除き、client には本文の client_id だけを渡す。外側の層は、header には、Authorization ヘッダーが無ければ NoHeader を、Basic の client_id と client_secret を読み取れれば BasicHeader を渡し、値が無いか、Basic 以外の方式か、復号できないか、client_id か client_secret が形式に合わなければ UnusableHeader を渡す。外側の層は、方式の名前の大文字と小文字を区別しない。外側の層は、bodySecret には、本文の client_secret が無ければ NoSecret を、形式に合えば ReadableSecret を、形式に合わなければ UnreadableSecret を渡す。外側の層は、本文に client_assertion か client_assertion_type があれば、値を検証せずに UnsupportedCredentials を渡し、client_secret もあれば CombinedCredentials を渡す。外側の層は、対応しない方法の認証情報を、認証情報が無いものとして渡さない。外側の層は、Authorization ヘッダーが2つ以上あるか、同じ名前のパラメーターが2つ以上あるか、本文の client_id、grant_type、code、redirect_uri、code_verifier のどれかが形式に合わなければ、malformed を true にする。外側の層は、形式に合わない値を、値が無いものとして渡さない",
  ),
  param("params", TokenParams),
  resultOf(TokenRequest, TokenError),
  (params) =>
    ifElse(
      constraint(
        {
          id: "session/token-request/malformed",
          title: "形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする",
          basis: [
            applies(rq.rfcTokenInvalidRequest),
            stricter(rq.rfcSingleAuthMethod, "クライアントの義務を、OP が2つの方法を使うリクエストを拒否することで強制する。"),
            byDecision(dec.malformedTokenParameters),
            byDecision(dec.clientIdMismatch),
            byDecision(dec.tokenRequestOrder),
          ],
        },
        params.get("malformed")
          .or(params.get("grantType").eq(GrantTypeParam.lit("")))
          .or(usesTwoMethods.call(params))
          .or(clientIdsDiffer.call(params)),
      ),
      err(TokenRequest, TokenError.of("InvalidRequest")),
      ifElse(
        constraint(
          {
            id: "session/token-request/grant-type",
            title: "対応しない grant_type は、unsupported_grant_type の失敗にする",
            basis: [applies(rq.rfcUnsupportedGrantType)],
          },
          supportedGrantTypes.contains(params.get("grantType")),
        ),
        matchOption(
          presentedClientOf.call(params),
          {
            Some: arm("presented", (presented) =>
              ifElse(
                constraint(
                  {
                    id: "session/token-request/client-authenticated",
                    title: "クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする",
                    basis: [applies(rq.rfcExchangeRequireClientAuth), applies(rq.rfcInvalidClient), byDecision(dec.authenticateBeforeCode)],
                  },
                  clientAuthenticated.call(presented.get("client"), presented.get("credentials")),
                ),
                matchOption(
                  params.get("code"),
                  {
                    Some: arm("code", (code) =>
                      matchOption(params.get("redirectUri"), {
                        Some: arm("uri", (uri) =>
                          ok(
                            TokenRequest.make({
                              code: codeIdOf.call(code),
                              input: ExchangeInput.make({ client: presented.get("client"), credentials: presented.get("credentials"), redirectUri: uri, verifier: params.get("verifier") }),
                            }),
                            TokenError,
                          )),
                        None: () => err(TokenRequest, TokenError.of("InvalidRequest")),
                      }, {
                        id: "session/token-request/redirect-uri-missing",
                        title: "redirect_uri が無ければ、invalid_request の失敗にする",
                        basis: [applies(rq.rfcTokenInvalidRequest), partial(rq.rfcExchangeRedirectUri, "欠落だけを扱う。値の一致は redirectMatches が扱う。")],
                      })),
                    None: () => err(TokenRequest, TokenError.of("InvalidRequest")),
                  },
                  { id: "session/token-request/code-missing", title: "code が無ければ、invalid_request の失敗にする", basis: [applies(rq.rfcTokenInvalidRequest)] },
                ),
                err(TokenRequest, TokenError.of("InvalidClient")),
              )),
            None: because(
              {
                id: "session/token-request/client-missing",
                title: "認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする",
                basis: [
                  applies(rq.rfcInvalidClient),
                  byDecision(dec.unreadableClientCredentials),
                  byDecision(dec.publicWithoutCredentials),
                  byDecision(dec.tokenRequestOrder),
                ],
              },
              () => err(TokenRequest, TokenError.of("InvalidClient")),
            ),
          },
        ),
        err(TokenRequest, TokenError.of("UnsupportedGrantType")),
      ),
    ),
);

export const tokenErrorOf = fn1(
  spec("tokenErrorOf", "コードの交換の失敗を、トークンエンドポイントのエラーにする。該当するコードが無ければ None を渡す"),
  param("failure", optionOf(ExchangeError)),
  TokenError,
  (failure) =>
    matchOption(
      failure,
      {
        Some: arm("reason", (reason) =>
          matchSum(reason, {
            InvalidClient: () => TokenError.of("InvalidClient"),
            InvalidGrant: () => TokenError.of("InvalidGrant"),
            CodeReplayed: () => TokenError.of("InvalidGrant"),
          }, {
            id: "session/http/exchange-error",
            title: "認証の失敗は invalid_client とし、無効なコードと使用済みのコードは区別せず invalid_grant とする",
            basis: [applies(rq.rfcInvalidClient), applies(rq.rfcInvalidGrant)],
          })),
        None: because(
          { id: "session/http/unknown-code", title: "存在しないコードは、無効なコードと同じ invalid_grant とする", basis: [applies(rq.rfcInvalidGrant)] },
          () => TokenError.of("InvalidGrant"),
        ),
      },
    ),
);

export const tokenErrorResponse = fn1(
  spec("tokenErrorResponse", "トークンエンドポイントのエラーを、状態コードとヘッダーを持つ応答にする"),
  param("error", TokenError),
  TokenErrorResponse,
  (error) => {
    const rejected = (code: string) =>
      TokenErrorResponse.make({ status: badRequestStatus, error: ErrorCode.lit(code), challenge: none(HeaderValue), cacheControl: noStore, pragma: noCache });
    return matchEnum(
      error,
      {
        InvalidRequest: () => rejected("invalid_request"),
        InvalidClient: () =>
          TokenErrorResponse.make({ status: unauthorizedStatus, error: ErrorCode.lit("invalid_client"), challenge: some(clientChallenge), cacheControl: noStore, pragma: noCache }),
        InvalidGrant: () => rejected("invalid_grant"),
        UnsupportedGrantType: () => rejected("unsupported_grant_type"),
      },
      {
        id: "session/http/token-error",
        title: "トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す",
        basis: [
          applies(rq.rfcTokenErrorStatus),
          applies(rq.rfcInvalidClient401Must),
          applies(rq.rfcInvalidClient401May),
          applies(rq.rfc9110Unauthorized),
          byDecision(dec.invalidClientAlways401),
        ],
      },
    );
  },
);

export const tokenResponse = fn3(
  spec("tokenResponse", "成功したトークン応答のうち、ID Token の署名を除く部分を作る"),
  param("accessToken", AccessToken),
  param("token", Token),
  param("now", intT),
  TokenResponse,
  (accessToken, token, now) =>
    TokenResponse.make({
      status: successStatus,
      accessToken,
      tokenType: bearer,
      expiresIn: token.get("expiresAt").sub(now),
      scope: grantedScope.call(token.get("scopes")),
      cacheControl: noStore,
      pragma: noCache,
    }),
);

const metadataValues = (...values: readonly string[]) => setLit(MetadataValue, ...values.map((v) => MetadataValue.lit(v)));

export const providerMetadata = fn0(
  spec("providerMetadata", "OP のメタデータを、設定と、検証に使う定数から作る。組み込むアプリケーションは、このメタデータを返す discovery の成功の応答と、JWK Set の成功の応答に、状態コードとして successStatus を使う"),
  ProviderMetadata,
  () =>
    ProviderMetadata.make({
      issuer,
      authorizationEndpoint: endpoints.get("authorization"),
      tokenEndpoint: endpoints.get("token"),
      userinfoEndpoint: endpoints.get("userInfo"),
      jwksUri: endpoints.get("jwks"),
      scopesSupported: supportedScopes.map("scope", (scope) => scopeToken.call(scope)),
      claimsSupported: subjectClaims.union(idTokenClaimNames).union(profileClaims).union(emailClaims).union(addressClaims).union(phoneClaims)
        .union(matchOption(authenticationContext, { Some: () => claimNames(idTokenClaimTable.acr.name), None: () => setLit(ClaimName) }, {
          id: "session/discovery/acr-claim",
          title: "認証の水準を設定した場合だけ、claims_supported に acr を加える",
          basis: [byDecision(dec.acrDecision)],
        })),
      responseTypesSupported: supportedResponseTypes,
      responseModesSupported: metadataValues("query"),
      grantTypesSupported: supportedGrantTypes,
      subjectTypesSupported: metadataValues("public"),
      idTokenSigningAlgValuesSupported: signingAlgorithms,
      tokenEndpointAuthMethodsSupported: metadataValues("client_secret_basic", "client_secret_post", "none"),
      codeChallengeMethodsSupported: supportedChallengeMethods,
      promptValuesSupported: metadataValues("none", "login", "consent", "select_account", "create"),
      requestParameterSupported: requestObjectSupported,
      requestUriParameterSupported: requestObjectSupported,
      authorizationResponseIssParameterSupported: issInResponseSupported,
      clientIdMetadataDocumentSupported: clientDocumentsEnabled.call(),
      acrValuesSupported: matchOption(authenticationContext, {
        Some: arm("context", (context) => some(setLit(AcrValue, context.get("value")))),
        None: () => none(setOf(AcrValue)),
      }, {
        id: "session/discovery/acr-values",
        title: "認証の水準を設定した場合だけ、その値を acr_values_supported で公開する",
        basis: [applies(rq.discoveryAcrValuesSupported), byDecision(dec.acrDecision)],
      }),
    }),
);

export const httpConsts = [
  redirectStatus, successStatus, badRequestStatus, unauthorizedStatus, serverErrorStatus, clientChallenge, noStore, noCache, bearer, supportedGrantTypes, signingAlgorithms,
  issInResponseSupported, requestObjectSupported, endpoints,
] as const;

export const httpFns = [
  endpointsAllowed, errorCodeOf, echoedState, redirectOf, errorPage, pageReasonOf, readDestination, usesTwoMethods, clientIdsDiffer, presentedClientOf,
  checkTokenRequest, tokenErrorOf, tokenErrorResponse, tokenResponse, providerMetadata,
] as const;

/** HTTP の層が呼ぶ規則。状態を変える操作からは呼ばない。HTTP の層は未実装で、DSL から設計し直す */
export const httpPublicFns = [errorPage, readDestination, checkTokenRequest, tokenErrorOf, tokenErrorResponse, tokenResponse, providerMetadata] as const;
