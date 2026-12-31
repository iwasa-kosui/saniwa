import {
  applies, arm, because, bool, boolT, byDecision, constant, constraint, err, fn0, fn1, fn2, fn3, ifElse, int, intT, matchEnum, matchOption, matchSum, none, ok, optionOf, partial, resultOf, setLit, setOf, some,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import { addressClaims, emailClaims, phoneClaims, profileClaims, subjectClaims } from "./claims.ts";
import { clientAuthenticated } from "./client-auth.ts";
import * as dec from "./decisions.ts";
import { issuer, plainHttpsUri } from "./id-token.ts";
import { supportedChallengeMethods, supportedResponseTypes, supportedScopes } from "./parameters.ts";
import * as rq from "./requirements.ts";
import { codeIdOf } from "./confidential-values.ts";
import {
  AccessToken, AuthorizationCode, AuthorizationRedirect, AuthorizationResponse, AuthorizationResult, AuthRequest, ClientState, Endpoints, ErrorCode, ErrorPage, ExchangeError, ExchangeInput, GrantTypeParam,
  HeaderValue, MetadataValue, NoRedirectReason, PageReason, ProviderMetadata, RedirectError, ServerUri, Token, TokenError, TokenErrorResponse, TokenParams,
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
  title: "成功したトークン応答には HTTP 200 を使う",
  basis: [byDecision(dec.responseAsData)],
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
export const clientChallenge = constant("clientChallenge", HeaderValue, HeaderValue.lit("Basic realm=\"op\", charset=\"UTF-8\""), {
  id: "session/http/client-challenge",
  title: "401 の応答に、Basic の WWW-Authenticate を付ける",
  basis: [applies(rq.rfcInvalidClient401Must), applies(rq.rfc9110Unauthorized)],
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
export const supportedGrantTypes = constant("supportedGrantTypes", setOf(GrantTypeParam), setLit(GrantTypeParam, GrantTypeParam.lit("authorization_code")), {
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
          applies(rq.coreRequestNotSupported),
          applies(rq.coreRequestUriNotSupported),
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
    }, {
      id: "session/http/page-reason",
      title: "リダイレクトできない失敗の理由を、そのまま画面に示す",
      basis: [byDecision(dec.errorPageStatus)],
    }),
);

export const authorizationResponse = fn2(
  spec("authorizationResponse", "認可リクエストの状態から、ブラウザに返す応答を決める。操作待ちなら、画面を出すことを求める。issued には、この操作で発行した認可コードを渡す"),
  param("req", AuthRequest),
  param("issued", optionOf(AuthorizationCode)),
  AuthorizationResponse,
  (req, issued) =>
    matchSum(req.get("state"), {
      Pending: arm("pending", (pending) => AuthorizationResponse.of("Interact", pending)),
      Issued: arm("codeId", (codeId) => {
        const completed = AuthorizationResponse.of("ShowError", errorPage.call(PageReason.of("AlreadyCompleted")));
        return matchOption(issued, {
          Some: arm("code", (code) =>
            ifElse(
              constraint(
                {
                  id: "session/http/issued-code",
                  title: "返す認可コードは、このリクエストに発行したものに限る",
                  basis: [byDecision(dec.codeShownOnce)],
                },
                codeIdOf.call(code).eq(codeId),
              ),
              AuthorizationResponse.of("Redirect", redirectOf.call(req, AuthorizationResult.of("CodeIssued", code))),
              completed,
            )),
          None: because(
            {
              id: "session/http/already-completed",
              title: "発行した操作の応答でなければ、認可コードを返さず、完了したことを示す",
              basis: [byDecision(dec.codeShownOnce), byDecision(dec.storedDigests)],
            },
            () => completed,
          ),
        });
      }),
      Failed: arm("failure", (failure) =>
        matchSum(failure, {
          Redirected: because(
            {
              id: "session/http/redirect-error",
              title: "宛先を検証した後の失敗は、エラーをリダイレクトで返す",
              basis: [applies(rq.rfcErrorCodes), byDecision(dec.responseAsData)],
            },
            arm("error", (error) => AuthorizationResponse.of("Redirect", redirectOf.call(req, AuthorizationResult.of("ErrorReturned", errorCodeOf.call(error))))),
          ),
          NotRedirected: because(
            {
              id: "session/http/no-redirect",
              title: "宛先を信頼できない失敗は、リダイレクトせずに返す",
              basis: [applies(rq.rfcRedirectErrorNoRedirect), byDecision(dec.errorPageStatus)],
            },
            arm("reason", (reason) => AuthorizationResponse.of("ShowError", errorPage.call(pageReasonOf.call(reason)))),
          ),
        })),
    }, {
      id: "session/http/authorization-response",
      title: "操作待ちなら画面を求め、コードを発行したか失敗したら、その結果をブラウザに返す",
      basis: [byDecision(dec.responseAsData)],
    }),
);

export const checkTokenRequest = fn1(
  spec("checkTokenRequest", "トークンリクエストのパラメーターとクライアントの認証を確かめ、コードの交換の入力にする"),
  param("params", TokenParams),
  resultOf(TokenRequest, TokenError),
  (params) =>
    ifElse(
      constraint(
        {
          id: "session/token-request/malformed",
          title: "形式の誤り、パラメーターの重複、2つ以上の認証の方法は、invalid_request の失敗にする",
          basis: [applies(rq.rfcTokenInvalidRequest), byDecision(dec.tokenRequestOrder)],
        },
        params.get("malformed").or(params.get("grantType").eq(GrantTypeParam.lit(""))),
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
          params.get("client"),
          {
            Some: arm("client", (client) =>
              ifElse(
                constraint(
                  {
                    id: "session/token-request/client-authenticated",
                    title: "クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする",
                    basis: [applies(rq.rfcExchangeRequireClientAuth), applies(rq.rfcInvalidClient), byDecision(dec.authenticateBeforeCode)],
                  },
                  clientAuthenticated.call(client, params.get("credentials")),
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
                              input: ExchangeInput.make({ client, credentials: params.get("credentials"), redirectUri: uri, verifier: params.get("verifier") }),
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
                title: "クライアントを特定できなければ、invalid_client の失敗にする",
                basis: [applies(rq.rfcInvalidClient), byDecision(dec.tokenRequestOrder)],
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
      scope: token.get("scopes"),
      cacheControl: noStore,
      pragma: noCache,
    }),
);

const metadataValues = (...values: readonly string[]) => setLit(MetadataValue, ...values.map((v) => MetadataValue.lit(v)));

export const providerMetadata = fn0(
  spec("providerMetadata", "OP のメタデータを、設定と、検証に使う定数から作る"),
  ProviderMetadata,
  () =>
    ProviderMetadata.make({
      issuer,
      authorizationEndpoint: endpoints.get("authorization"),
      tokenEndpoint: endpoints.get("token"),
      userinfoEndpoint: endpoints.get("userInfo"),
      jwksUri: endpoints.get("jwks"),
      scopesSupported: supportedScopes,
      claimsSupported: subjectClaims.union(profileClaims).union(emailClaims).union(addressClaims).union(phoneClaims),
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
    }),
);

export const httpConsts = [
  redirectStatus, successStatus, badRequestStatus, unauthorizedStatus, clientChallenge, noStore, noCache, bearer, supportedGrantTypes, signingAlgorithms,
  issInResponseSupported, requestObjectSupported, endpoints,
] as const;

export const httpFns = [
  endpointsAllowed, errorCodeOf, echoedState, redirectOf, errorPage, pageReasonOf, authorizationResponse, checkTokenRequest, tokenErrorOf, tokenErrorResponse, tokenResponse, providerMetadata,
] as const;

/** HTTP の層が呼ぶ規則。状態を変える操作からは呼ばない。HTTP の層は未実装で、DSL から設計し直す */
export const httpPublicFns = [errorPage, authorizationResponse, checkTokenRequest, tokenErrorOf, tokenErrorResponse, tokenResponse, providerMetadata] as const;
