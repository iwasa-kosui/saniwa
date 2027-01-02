import { applies, boolT, byDecision, constant, constraint, fn1, fn2, ifElse, none, optionOf, partial, setLit, setOf, some, stricter } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { ChallengeMethodParam, CodeChallenge, RedirectError, RequestObjectUse, ResponseTypeParam, Scope, StartParams } from "./types.ts";

export const supportedResponseTypeNames = ["code"] as const;
export const supportedGrantTypeNames = ["authorization_code"] as const;

export const supportedResponseTypes = constant("supportedResponseTypes", setOf(ResponseTypeParam), setLit(ResponseTypeParam, ...supportedResponseTypeNames.map((v) => ResponseTypeParam.lit(v))), {
  id: "session/support/response-types",
  title: "対応する response_type を code だけとする",
  basis: [applies(rq.rfcUnsupportedResponseType), byDecision(dec.metadataByRule)],
});

export const supportedChallengeMethods = constant("supportedChallengeMethods", setOf(ChallengeMethodParam), setLit(ChallengeMethodParam, ChallengeMethodParam.lit("S256")), {
  id: "session/support/challenge-methods",
  title: "対応する code_challenge_method を S256 だけとし、メタデータで公開する",
  basis: [applies(rq.rfc9700PkceDetect), applies(rq.rfc8414ChallengeMethods), byDecision(dec.s256Only), byDecision(dec.metadataByRule)],
});

export const errorToRegisteredClient = "利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const includesOpenid = fn1(
  spec("includesOpenid", "求められた scope に openid があるか判定する"),
  param("scopes", setOf(Scope)),
  boolT,
  (scopes) =>
    constraint(
      {
        id: "session/scope/openid",
        title: "認可リクエストの scope は openid を含む",
        basis: [
          stricter(rq.coreScopeOpenid, "RP の義務を、OP が拒否することで強制する。"),
          applies(rq.coreTokenValidationOidcRequest),
          byDecision(dec.openidOnly),
        ],
      },
      scopes.contains(Scope.of("Openid")),
    ),
);

export const challengeMethodSupported = fn1(
  spec("challengeMethodSupported", "code_challenge があるとき、変換の方法が S256 か判定する。方法が無ければ plain を意味するため、対応しない"),
  param("params", StartParams),
  boolT,
  (params) =>
    constraint(
      {
        id: "session/pkce/method-supported",
        title: "code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない",
        basis: [partial(rq.pkceUnsupportedTransform, errorToRegisteredClient), applies(rq.pkceMethodDefault), byDecision(dec.s256Only)],
      },
      params.get("codeChallenge").eq(none(CodeChallenge)).or(supportedChallengeMethods.contains(params.get("challengeMethod"))),
    ),
);

export const parameterError = fn2(
  spec("parameterError", "宛先と prompt 以外のパラメーターを検証し、受け付けられなければ、エラーを返す。scopes には、理解する scope のうち、クライアントの登録内容に含まれる値を渡す。エラーをリダイレクトで返すかは startFailureOf が決める"),
  param("params", StartParams),
  param("scopes", setOf(Scope)),
  optionOf(RedirectError),
  (params, scopes) =>
    ifElse(
      constraint(
        {
          id: "session/parameter/malformed",
          title: "形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする",
          basis: [
            applies(rq.rfcParameterOnce),
            partial(rq.rfcInvalidRequest, "invalid_request の定義のうち、不正な値と、パラメーターの重複だけを扱う。"),
            byDecision(dec.malformedParameters),
            byDecision(dec.parameterOrder),
          ],
        },
        params.get("malformed"),
      ),
      some(RedirectError.of("InvalidRequest")),
    ifElse(
      constraint(
        {
          id: "session/parameter/request-object",
          title: "request パラメーターがあれば、request_not_supported の失敗にする",
          basis: [
            partial(rq.coreRequestNotSupported, errorToRegisteredClient),
          ],
        },
        params.get("requestObject").eq(RequestObjectUse.of("Request")),
      ),
      some(RedirectError.of("RequestNotSupported")),
    ifElse(
      constraint(
        {
          id: "session/parameter/request-uri",
          title: "request_uri パラメーターがあれば、request_uri_not_supported の失敗にする",
          basis: [
            partial(rq.coreRequestUriNotSupported, errorToRegisteredClient),
          ],
        },
        params.get("requestObject").eq(RequestObjectUse.of("RequestUri")),
      ),
      some(RedirectError.of("RequestUriNotSupported")),
    ifElse(
      constraint(
        {
          id: "session/parameter/response-type-missing",
          title: "response_type が無ければ、invalid_request の失敗にする",
          basis: [
            partial(rq.rfcResponseTypeError, `response_type が無い場合だけを扱う。${errorToRegisteredClient}`),
            partial(rq.rfcInvalidRequest, "invalid_request の定義のうち、必須のパラメーターの欠落だけを扱う。"),
            partial(rq.rfcParameterEmpty, "response_type の空の値だけを扱う。"),
          ],
        },
        params.get("responseType").eq(ResponseTypeParam.lit("")),
      ),
      some(RedirectError.of("InvalidRequest")),
    ifElse(
      constraint(
        {
          id: "session/parameter/response-type-code",
          title: "response_type が code でなければ、unsupported_response_type の失敗にする",
          basis: [
            partial(rq.rfcResponseTypeError, `response_type を理解できない場合だけを扱う。${errorToRegisteredClient}`),
            applies(rq.rfcUnsupportedResponseType),
          ],
        },
        supportedResponseTypes.contains(params.get("responseType")).not(),
      ),
      some(RedirectError.of("UnsupportedResponseType")),
    ifElse(
      constraint(
        {
          id: "session/parameter/scope-openid",
          title: "scope に openid が無ければ、invalid_scope の失敗にする",
          basis: [
            applies(rq.rfcInvalidScope),
            byDecision(dec.openidOnly),
          ],
        },
        includesOpenid.call(scopes).not(),
      ),
      some(RedirectError.of("InvalidScope")),
    ifElse(
      challengeMethodSupported.call(params),
      none(RedirectError),
      some(RedirectError.of("InvalidRequest")),
    ))))))),
);

export const parameterConsts = [supportedResponseTypes, supportedChallengeMethods] as const;

export const parameterFns = [includesOpenid, challengeMethodSupported, parameterError] as const;
