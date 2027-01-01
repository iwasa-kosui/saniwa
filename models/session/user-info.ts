import {
  applies, arm, because, bool, boolT, byDecision, constraint, durationSeconds, err, fn1, fn2, ifElse, int, intT, matchEnum, matchOption, matchSum, ok, optionOf, partial, resultOf, setOf, stricter,
} from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import { addressClaims, claimNames, emailClaims, phoneClaims, profileClaims } from "./claims.ts";
import * as dec from "./decisions.ts";
import { badRequestStatus, noStore, successStatus, unauthorizedStatus } from "./http.ts";
import * as rq from "./requirements.ts";
import { tokenIdOf } from "./confidential-values.ts";
import { BearerError, BearerErrorResponse, BearerParams, ClaimName, Duration, HeaderValue, Scope, Token, TokenId, UserInfo } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const tokenActive = fn1(
  spec("tokenActive", "アクセストークンが失効していないか判定する"),
  param("token", Token),
  boolT,
  (token) =>
    constraint(
      {
        id: "session/access-token/not-revoked",
        title: "失効したアクセストークンは使えない",
        basis: [partial(rq.bearerInvalidToken, "失効だけを扱う。期限は tokenFresh が扱う。"), stricter(rq.rfcCodeRevoke, "SHOULD を必ず適用する。失効は、次のリクエストから効く。")],
      },
      matchSum(token.get("state"), { Active: () => bool(true), Revoked: () => bool(false) }),
    ),
);

export const tokenFresh = fn2(
  spec("tokenFresh", "アクセストークンが有効期限内か判定する"),
  param("token", Token),
  param("now", intT),
  boolT,
  (token, now) =>
    constraint(
      {
        id: "session/access-token/not-expired",
        title: "有効期限を過ぎたアクセストークンは使えない",
        basis: [applies(rq.bearerLifetimeLimited), partial(rq.bearerInvalidToken, "期限切れだけを扱う。失効は tokenActive が扱う。"), byDecision(dec.accessTokenLifetimeDecision)],
      },
      now.lt(token.get("expiresAt")),
    ),
);

export const releasedClaims = fn1(
  spec("releasedClaims", "同意した scope から、UserInfo で返してよいクレームの名前を決める。sub は含めない"),
  param("scopes", setOf(Scope)),
  setOf(ClaimName),
  (scopes) => {
    const when = (name: "profile" | "email" | "address" | "phone", scope: ReturnType<typeof Scope.of>, claims: typeof profileClaims) =>
      ifElse(
        constraint(
          {
            id: `session/user-info/released-by-${name}`,
            title: `${name} の scope があるときだけ、対応するクレームを返す`,
            basis: [stricter(rq.rfc9700MinimumPrivilege, "SHOULD を例外なく適用し、求められていない範囲のクレームを返さない。"), byDecision(dec.standardScopes)],
          },
          scopes.contains(scope),
        ),
        claims,
        claimNames(),
      );
    return when("profile", Scope.of("Profile"), profileClaims)
      .union(when("email", Scope.of("Email"), emailClaims))
      .union(when("address", Scope.of("Address"), addressClaims))
      .union(when("phone", Scope.of("Phone"), phoneClaims));
  },
);

export const checkBearerRequest = fn1(
  spec("checkBearerRequest", "UserInfo のリクエストから、アクセストークンの識別子を求める"),
  param("params", BearerParams),
  resultOf(TokenId, BearerError),
  (params) =>
    ifElse(
      constraint(
        {
          id: "session/bearer/malformed",
          title: "2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする",
          basis: [
            stricter(rq.bearerOneMethod, "クライアントの義務を、拒否することで強制する。"),
            applies(rq.bearerInvalidRequest),
            stricter(rq.bearerNoUrl, "SHOULD NOT を例外なく適用し、URL で送られた値は使わない。"),
            byDecision(dec.bearerMethods),
          ],
        },
        params.get("malformed"),
      ),
      err(TokenId, BearerError.of("InvalidRequest")),
      matchSum(params.get("token"), {
        NoToken: because(
          { id: "session/bearer/missing", title: "アクセストークンが無ければ、認証されていないリクエストとして扱う", basis: [applies(rq.bearerNoInformation)] },
          () => err(TokenId, BearerError.of("Unauthenticated")),
        ),
        UnreadableToken: because(
          { id: "session/bearer/unreadable", title: "形式に合わないアクセストークンは、invalid_token の失敗にする", basis: [partial(rq.bearerInvalidToken, "形式の誤りだけを扱う。")] },
          () => err(TokenId, BearerError.of("InvalidToken")),
        ),
        ReadableToken: because(
          { id: "session/bearer/digest", title: "アクセストークンは、ダイジェストで探す", basis: [byDecision(dec.storedDigests)] },
          arm("value", (value) => ok(tokenIdOf.call(value), BearerError)),
        ),
      }),
    ),
);

export const userInfo = fn2(
  spec("userInfo", "アクセストークンが使えるか確かめ、返してよいクレームを決める。該当するトークンが無ければ None を渡す"),
  param("found", optionOf(Token)),
  param("now", intT),
  resultOf(UserInfo, BearerError),
  (found, now) =>
    matchOption(found, {
      Some: arm("token", (token) =>
        ifElse(
          tokenActive.call(token).and(tokenFresh.call(token, now)),
          ok(
            UserInfo.make({
              status: successStatus,
              subject: token.get("account"),
              claims: releasedClaims.call(token.get("scopes")),
              cacheControl: noStore,
            }),
            BearerError,
          ),
          err(UserInfo, BearerError.of("InvalidToken")),
        )),
      None: because(
        { id: "session/user-info/unknown-token", title: "発行していないアクセストークンは、使えないトークンと同じ invalid_token とする", basis: [partial(rq.bearerInvalidToken, "発行していない値だけを扱う。")] },
        () => err(UserInfo, BearerError.of("InvalidToken")),
      ),
    }),
);

export const bearerErrorResponse = fn1(
  spec("bearerErrorResponse", "UserInfo のエラーを、状態コードと WWW-Authenticate を持つ応答にする"),
  param("error", BearerError),
  BearerErrorResponse,
  (error) => {
    const rejected = (status: typeof badRequestStatus, challenge: string) =>
      BearerErrorResponse.make({ status, challenge: HeaderValue.lit(challenge), cacheControl: noStore });
    return matchEnum(
      error,
      {
        Unauthenticated: () => rejected(unauthorizedStatus, 'Bearer realm="op"'),
        InvalidRequest: () => rejected(badRequestStatus, 'Bearer realm="op", error="invalid_request"'),
        InvalidToken: () => rejected(unauthorizedStatus, 'Bearer realm="op", error="invalid_token"'),
      },
      {
        id: "session/bearer/error-response",
        title: "形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない",
        basis: [
          applies(rq.coreUserInfoError),
          applies(rq.bearerChallenge),
          applies(rq.bearerScheme),
          applies(rq.bearerErrorAttribute),
          applies(rq.bearerInvalidRequest),
          applies(rq.bearerInvalidToken),
          applies(rq.bearerNoInformation),
        ],
      },
    );
  },
);

export const accessTokenLifetimeAllowed = fn1(
  spec("accessTokenLifetimeAllowed", "設定で渡すアクセストークンの有効期間が、許す範囲にあるか判定する"),
  param("lifetime", Duration),
  boolT,
  (lifetime) =>
    constraint(
      {
        id: "session/config/access-token-lifetime",
        title: "アクセストークンの有効期間は、1秒以上1時間以下とする",
        basis: [
          applies(rq.bearerLifetimeLimited),
          stricter(rq.bearerShortLived, "SHOULD の上限を、超えれば起動しない上限とする。"),
          partial(rq.coreAccessTokenLifetime, "短いとみなす長さを、RFC 6750 が勧める1時間以下とする。"),
          byDecision(dec.accessTokenLifetimeDecision),
          byDecision(dec.configChecked),
        ],
      },
      durationSeconds(lifetime).gt(int(0)).and(durationSeconds(lifetime).le(int(3600))),
    ),
);

export const userInfoFns = [tokenActive, tokenFresh, releasedClaims, checkBearerRequest, userInfo, bearerErrorResponse, accessTokenLifetimeAllowed] as const;
/** HTTP の層が呼ぶ規則。HTTP の層は未実装で、DSL から設計し直す */
export const userInfoPublicFns = [checkBearerRequest, userInfo, bearerErrorResponse] as const;
