import { applies, arm, because, bool, boolT, byDecision, constant, constraint, durationSeconds, err, extern1Failing, fn1, fn2, ifElse, int, intT, matchOption, matchResult, none, ok, optionOf, partial, resultOf, some } from "../../src/dsl/core.ts";
import type { FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { AcrValue, AuthenticationContext, Code, Duration, IdTokenClaims, Nonce, ServerUri, UriError, UriFragment, UriParts, UriQuery, UriScheme, UriUserinfo } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

export const issuer = constant("issuer", ServerUri, ServerUri.lit("https://op.example"), {
  id: "session/config/issuer-value",
  title: "発行者の識別子を、配備ごとに1つ決める",
  basis: [
    applies(rq.coreIdTokenIss),
    applies(rq.rfc9207Iss),
    applies(rq.cimdResponseIss),
    applies(rq.rfc9207MetadataIssuer),
    applies(rq.discoveryIssuer),
    byDecision(dec.issuerInResponse),
    byDecision(dec.serverUris),
  ],
});

export const idTokenLifetime = constant("idTokenLifetime", Duration, Duration.seconds(3600), {
  id: "session/id-token/lifetime",
  title: "ID Token の有効期間を1時間とする",
  basis: [applies(rq.coreIdTokenExp), byDecision(dec.idTokenLifetimeDecision)],
});

export const authenticationContext = constant("authenticationContext", optionOf(AuthenticationContext), some(AuthenticationContext.make({
  value: AcrValue.lit("https://op.example/acr/password"),
  satisfiedByLoginsAfter: int(1),
})), {
  id: "session/config/authentication-context",
  title: "設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める",
  basis: [
    applies(rq.coreIdTokenAcr),
    applies(rq.coreAcrValuesVoluntary),
    partial(rq.coreAcrSessionValue, "設定に値がある場合は、要求された値にかかわらず、認証の時刻が設定の時刻より後のログインにその値を返す。値が無い場合と、認証の時刻が設定の時刻以前の場合は、返せる認証の水準が無いため、acr を返さない。"),
    applies(rq.coreAcrValuesMti),
    applies(rq.discoveryAcrValuesSupported),
    byDecision(dec.acrDecision),
    byDecision(dec.acrValuesNotEnforced),
  ],
});

export const interpretServerUri = extern1Failing(
  {
    name: "interpretServerUri",
    summary: "発行者の識別子とエンドポイントの URI を部品に分ける。契約は redirect_uri の解釈と同じである",
    runtime: "std.uri.parse",
    constraint: {
      id: "session/server-uri/interpret",
      title: "発行者の識別子とエンドポイントの URI を、redirect_uri と同じ契約で部品に分ける",
      basis: [byDecision(dec.uriParts), byDecision(dec.verbatimUri)],
    },
  },
  param("uri", ServerUri),
  UriParts,
  UriError,
);

export const parseServerUri = fn1(
  spec("parseServerUri", "発行者の識別子かエンドポイントの URI を部品に分ける。解釈できなければ失敗を返す"),
  param("uri", ServerUri),
  resultOf(UriParts, UriError),
  (uri) =>
    matchResult(
      interpretServerUri.call(uri),
      {
        Ok: arm("parts", (parts) => ok(parts, UriError)),
        Err: arm("failure", (failure) => err(UriParts, failure)),
      },
      {
        id: "session/server-uri/interpretation",
        title: "解釈できない発行者の識別子とエンドポイントは、失敗として返す",
        basis: [byDecision(dec.serverUris), byDecision(dec.verbatimUri)],
      },
    ),
);

// クエリは、発行者の識別子では禁じられ、エンドポイントでは経路の判定に使わないため、どちらも許さない
export const plainHttpsUri = fn1(
  spec("plainHttpsUri", "https の URL で、クエリもフラグメントも userinfo も含まないか判定する"),
  param("uri", ServerUri),
  boolT,
  (uri) =>
    constraint(
      {
        id: "session/server-uri/plain-https",
        title: "発行者の識別子とエンドポイントは https の URL で、クエリもフラグメントも userinfo も含まない",
        basis: [byDecision(dec.serverUris)],
      },
      matchResult(parseServerUri.call(uri), {
        Ok: arm("parts", (parts) =>
          parts.get("scheme").eq(UriScheme.lit("https"))
            .and(parts.get("query").eq(none(UriQuery)))
            .and(parts.get("fragment").eq(none(UriFragment)))
            .and(parts.get("userinfo").eq(none(UriUserinfo)))),
        Err: () => bool(false),
      }),
    ),
);

export const issuerAllowed = fn1(
  spec("issuerAllowed", "設定で渡す発行者の識別子が、https の URL で、クエリもフラグメントも userinfo も含まないか判定する"),
  param("uri", ServerUri),
  boolT,
  (uri) =>
    constraint(
      {
        id: "session/config/issuer",
        title: "発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない",
        basis: [applies(rq.coreIdTokenIssUrl), applies(rq.rfc9207IssUrl), byDecision(dec.configChecked), byDecision(dec.serverUris)],
      },
      plainHttpsUri.call(uri),
    ),
);

export const idTokenLifetimeAllowed = fn1(
  spec("idTokenLifetimeAllowed", "設定で渡す ID Token の有効期間が、許す範囲にあるか判定する"),
  param("lifetime", Duration),
  boolT,
  (lifetime) =>
    constraint(
      {
        id: "session/config/id-token-lifetime",
        title: "ID Token の有効期間は、1秒以上86400秒以下とする",
        basis: [byDecision(dec.idTokenLifetimeDecision), byDecision(dec.configChecked)],
      },
      durationSeconds(lifetime).gt(int(0)).and(durationSeconds(lifetime).le(int(86400))),
    ),
);

export const nonceClaimOf = fn1(
  spec("nonceClaimOf", "認証リクエストの nonce を、変えずに ID Token の nonce とする"),
  param("code", Code),
  optionOf(Nonce),
  (code) =>
    matchOption(code.get("nonce"), {
      Some: because(
        {
          id: "session/id-token/nonce",
          title: "認証リクエストに nonce があれば、同じ値を ID Token に含める",
          basis: [applies(rq.coreIdTokenNonce), applies(rq.coreIdTokenNonceUntouched)],
        },
        arm("value", (value) => some(value)),
      ),
      None: () => none(Nonce),
    }),
);

export const acrOf = fn1(
  spec("acrOf", "認証の時刻から、ID Token の acr を決める。設定の時刻より後の認証にだけ、設定の値を返す"),
  param("authTime", intT),
  optionOf(AcrValue),
  (authTime) =>
    matchOption(authenticationContext, {
      Some: arm("context", (context) =>
        ifElse(
          constraint(
            {
              id: "session/id-token/acr-after-switch",
              title: "認証の時刻が設定の時刻より後の場合だけ、設定の値を acr にする",
              basis: [applies(rq.coreIdTokenAcr), byDecision(dec.acrDecision)],
            },
            authTime.gt(context.get("satisfiedByLoginsAfter")),
          ),
          some(context.get("value")),
          none(AcrValue),
        )),
      None: because(
        {
          id: "session/id-token/acr-unconfigured",
          title: "認証の水準を設定していなければ、acr を返さない",
          basis: [byDecision(dec.acrDecision)],
        },
        () => none(AcrValue),
      ),
    }),
);

export const idTokenClaimsOf = fn2(
  spec("idTokenClaimsOf", "交換するコードと現在時刻から、ID Token の内容を作る"),
  param("code", Code),
  param("now", intT),
  IdTokenClaims,
  (code, now) =>
    IdTokenClaims.make({
      issuer,
      subject: code.get("account"),
      audience: code.get("client"),
      expiresAt: now.add(durationSeconds(idTokenLifetime)),
      issuedAt: now,
      authTime: code.get("authTime"),
      nonce: nonceClaimOf.call(code),
      acr: acrOf.call(code.get("authTime")),
    }),
);

export const idTokenFns = [parseServerUri, plainHttpsUri, issuerAllowed, idTokenLifetimeAllowed, nonceClaimOf, acrOf, idTokenClaimsOf] as const;
