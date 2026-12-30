import { applies, bool, boolT, byDecision, constraint, fn1, ifElse, none, optionOf, partial, some, split, stricter } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { ChallengeMethodParam, CodeChallenge, RedirectError, RequestObjectUse, ResponseTypeParam, ScopeParam, ScopeToken, StartParams } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const includesOpenid = fn1(
  spec("includesOpenid", "scope の空白で区切った値に openid があるか判定する。大文字小文字を区別し、ほかの値は無視する"),
  param("scope", ScopeParam),
  boolT,
  (scope) =>
    split(scope, " ", ScopeToken).listFold(bool(false), "found", "token", (found, token) =>
      found.or(
        constraint(
          {
            id: "session/scope/openid",
            title: "認可リクエストの scope は openid を含む。理解しない値は無視する",
            basis: [
              stricter(rq.coreScopeOpenid, "RP の義務を、OP が拒否することで強制する。"),
              applies(rq.coreScopeUnknownIgnored),
              applies(rq.coreTokenValidationOidcRequest),
              byDecision(dec.openidOnly),
            ],
          },
          token.eq(ScopeToken.lit("openid")),
        ),
      )),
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
        basis: [applies(rq.pkceUnsupportedTransform), applies(rq.pkceMethodDefault), byDecision(dec.s256Only)],
      },
      params.get("codeChallenge").eq(none(CodeChallenge)).or(params.get("challengeMethod").eq(ChallengeMethodParam.lit("S256"))),
    ),
);

export const parameterError = fn1(
  spec("parameterError", "宛先と prompt 以外のパラメーターを検証し、受け付けられなければ、リダイレクトで返すエラーを返す"),
  param("params", StartParams),
  optionOf(RedirectError),
  (params) =>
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
            applies(rq.coreRequestNotSupported),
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
            applies(rq.coreRequestUriNotSupported),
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
            partial(rq.rfcResponseTypeError, "response_type が無い場合だけを扱う。"),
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
            partial(rq.rfcResponseTypeError, "response_type を理解できない場合だけを扱う。"),
            applies(rq.rfcUnsupportedResponseType),
          ],
        },
        params.get("responseType").neq(ResponseTypeParam.lit("code")),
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
        includesOpenid.call(params.get("scope")).not(),
      ),
      some(RedirectError.of("InvalidScope")),
    ifElse(
      challengeMethodSupported.call(params),
      none(RedirectError),
      some(RedirectError.of("InvalidRequest")),
    ))))))),
);

export const parameterFns = [includesOpenid, challengeMethodSupported, parameterError] as const;
