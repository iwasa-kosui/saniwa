import {
  applies, arm, bool, boolT, byDecision, durationSeconds, ifElse, int, invariant, matchResult, none, partial, reach, setLit, some,
} from "../../src/dsl/core.ts";
import { addressClaims, emailClaims, phoneClaims, profileClaims } from "./claims.ts";
import { discoverable } from "./client-document-samples.ts";
import * as dc from "./decisions.ts";
import { requestedScopes } from "./parameters.ts";
import { registeredClients } from "./redirect-uri.ts";
import * as rq from "./requirements.ts";
import { accessTokenLifetime } from "./rules.ts";
import { tokenIdOf } from "./confidential-values.ts";
import {
  AccessToken, AccountId, BearerError, BearerParams, BrowserId, ClaimName, ClientAuthentication, ClientId, CodeChallenge, CodeId, Consent, HeaderValue, PresentedToken, RequestId, ScopeToken, Token,
  TokenState,
} from "./types.ts";
import { bearerErrorResponse, checkBearerRequest, releasedClaims, userInfo } from "./user-info.ts";
import {
  attackerGrants, attackerVerifiers, challengeOf, clientLogins, clock, consents, expectedSourceOf, grants, issuances, knownTokens, submissions, tokens, tokenValues,
} from "./world.ts";

type RequestX = ReturnType<typeof RequestId.lit>;
type ClaimsX = ReturnType<typeof releasedClaims.call>;

const disclosedOnlyWith = (rid: RequestX, released: ClaimsX, account: ReturnType<typeof AccountId.lit>) =>
  ([["profile", profileClaims], ["email", emailClaims], ["address", addressClaims], ["phone", phoneClaims]] as const)
    .map(([scope, claims]) =>
      released.exists("claim", (claim) => claims.contains(claim)).implies(
        requestedScopes.call(submissions.at(rid).get("scope")).contains(ScopeToken.lit(scope))
          .and(consents.contains(Consent.make({ account, client: submissions.at(rid).get("client"), source: expectedSourceOf(submissions.at(rid).get("client")), scope: ScopeToken.lit(scope) }))),
      ))
    .reduce((all, x) => all.and(x));

export const disclosureLimited = invariant(
  "disclosureLimited",
  {
    id: "session/invariant/disclosure-limited",
    title:
      "UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない",
    basis: [
      applies(rq.bearerLifetimeLimited),
      applies(rq.bearerInvalidToken),
      applies(rq.rfc9700TokenLeak),
      applies(rq.rfc9700MinimumPrivilege),
      applies(rq.coreUserInfoSub),
      applies(rq.coreScopeProfile),
      applies(rq.coreScopeEmail),
      applies(rq.coreScopeAddress),
      applies(rq.coreScopePhone),
      byDecision(dc.accessTokenLifetimeDecision),
      byDecision(dc.consentRequiredDecision),
      byDecision(dc.attackerModel),
    ],
  },
  tokenValues.forall("accessToken", (accessToken) => {
    const id = tokenIdOf.call(accessToken);
    const usable = tokens.has(id).and(tokens.at(id).get("state").eq(TokenState.of("Active"))).and(clock.lt(tokens.at(id).get("expiresAt")));
    return matchResult(userInfo.call(ifElse(tokens.has(id), some(tokens.at(id)), none(Token)), clock), {
      Ok: arm("info", (info) =>
        usable
          .and(info.get("status").eq(int(200)))
          .and(info.get("cacheControl").eq(HeaderValue.lit("no-store")))
          .and(grants.exists("grant", (grant) =>
            grant.get("token").eq(id)
              .and(clock.lt(grant.get("at").add(durationSeconds(accessTokenLifetime))))
              .and(issuances.exists("issuance", (issuance) =>
                issuance.get("code").eq(grant.get("code"))
                  .and(info.get("subject").eq(issuance.get("account")))
                  .and(disclosedOnlyWith(issuance.get("request"), info.get("claims"), issuance.get("account")))))))),
      Err: arm("failure", (failure) => usable.not().and(failure.eq(BearerError.of("InvalidToken")))),
    });
  }),
);

export const bearerRequestChecked = invariant(
  "bearerRequestChecked",
  {
    id: "session/invariant/bearer-request-checked",
    title:
      "UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す",
    basis: [
      applies(rq.coreUserInfoError),
      applies(rq.bearerChallenge),
      applies(rq.bearerScheme),
      applies(rq.bearerErrorAttribute),
      applies(rq.bearerInvalidRequest),
      applies(rq.bearerInvalidToken),
      applies(rq.bearerNoInformation),
      byDecision(dc.bearerMethods),
    ],
  },
  setLit(boolT, bool(false), bool(true)).forall("malformed", (malformed) => {
    const rejected = (error: ReturnType<typeof BearerError.of>, status: number, challenge: string) => {
      const response = bearerErrorResponse.call(error);
      return response.get("status").eq(int(status)).and(response.get("challenge").eq(HeaderValue.lit(challenge))).and(response.get("cacheControl").eq(HeaderValue.lit("no-store")));
    };
    const failsWith = (token: ReturnType<typeof PresentedToken.of>, status: number, challenge: string) =>
      matchResult(checkBearerRequest.call(BearerParams.make({ malformed, token })), {
        Ok: () => bool(false),
        Err: arm("failure", (failure) => rejected(failure, status, challenge)),
      });
    const invalidRequest = (token: ReturnType<typeof PresentedToken.of>) => failsWith(token, 400, 'Bearer realm="op", error="invalid_request"');
    const issued = tokenValues.filter("issuedToken", (value) => tokens.has(tokenIdOf.call(value)));
    const absent = PresentedToken.of("NoToken");
    const unreadable = PresentedToken.of("UnreadableToken");
    return ifElse(
      malformed,
      invalidRequest(absent).and(invalidRequest(unreadable)).and(issued.forall("accessToken", (accessToken) => invalidRequest(PresentedToken.of("ReadableToken", accessToken)))),
      failsWith(absent, 401, 'Bearer realm="op"')
        .and(failsWith(unreadable, 401, 'Bearer realm="op", error="invalid_token"'))
        .and(issued.forall("accessToken", (accessToken) =>
          matchResult(checkBearerRequest.call(BearerParams.make({ malformed, token: PresentedToken.of("ReadableToken", accessToken) })), {
            Ok: arm("tokenId", (tokenId) => tokenId.eq(tokenIdOf.call(accessToken))),
            Err: () => bool(false),
          }))),
    );
  }),
);

// 攻撃者が運用するクライアント。攻撃者は、このクライアントの client_secret を知っている
const attackerClient = ClientId.lit("c2");

export const stolenCodeUseless = invariant(
  "stolenCodeUseless",
  {
    id: "session/invariant/stolen-code-useless",
    title:
      "攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う",
    basis: [
      applies(rq.rfc9700WebAttacker),
      applies(rq.rfc9700ResponseLeak),
      applies(rq.rfc9700StolenCode),
      applies(rq.rfc9700PkceEnforce),
      partial(rq.rfcCodeBound, "攻撃者が、自分の運用するクライアントとして、ほかのクライアントのコードを交換できないことだけを確認する。"),
      partial(rq.rfc9700AttackerTypes, "A1、A3、A5 を扱う。A2 と A4 は、設計判断で扱う。"),
      byDecision(dc.attackerModel),
      byDecision(dc.luredPublicClient),
    ],
  },
  attackerGrants.forall("stolen", (stolen) =>
    issuances.exists("issuance", (issuance) => {
      const token = tokens.at(stolen);
      const submitted = submissions.at(issuance.get("request"));
      return issuance.get("code").eq(token.get("code"))
        .and(attackerVerifiers.exists("own", (own) => challengeOf(own).eq(submitted.get("codeChallenge"))))
        .and(submitted.get("client").eq(token.get("client")))
        .and(token.get("client").eq(attackerClient)
          .or(discoverable(token.get("client")))
          .or(
            registeredClients.keys().contains(token.get("client"))
              .and(registeredClients.at(token.get("client")).get("authentication").eq(ClientAuthentication.of("NoAuthentication"))),
          ));
    })),
);

export const injectionPrevented = invariant(
  "injectionPrevented",
  {
    id: "session/invariant/injection-prevented",
    title:
      "クライアントが、ほかのブラウザに発行されたコードで利用者をログインさせるのは、2つのブラウザの認可リクエストの code_challenge が同じか、どちらにも無いときだけである。リクエストごとに code_verifier を作るクライアントには、コードを注入できない",
    basis: [
      applies(rq.rfc9700CodeInjection),
      applies(rq.rfc9700InjectionLimit),
      applies(rq.rfc9700PkceSupport),
      byDecision(dc.attackerModel),
      byDecision(dc.pkceByDefault),
    ],
  },
  clientLogins.forall("login", (login) =>
    issuances.exists("issuance", (issuance) => {
      const waiting = submissions.at(login.get("session"));
      const submitted = submissions.at(issuance.get("request"));
      return issuance.get("code").eq(login.get("code"))
        .and(login.get("account").eq(issuance.get("account")))
        .and(waiting.get("client").eq(submitted.get("client")))
        .and(waiting.get("browser").eq(issuance.get("browser")).or(waiting.get("codeChallenge").eq(submitted.get("codeChallenge"))));
    })),
);

const releasedWith = (accessToken: ReturnType<typeof AccessToken.lit>, holds: (claims: ClaimsX) => ReturnType<typeof bool>) => {
  const id = tokenIdOf.call(accessToken);
  return matchResult(userInfo.call(ifElse(tokens.has(id), some(tokens.at(id)), none(Token)), clock), {
    Ok: arm("info", (info) => holds(info.get("claims"))),
    Err: () => bool(false),
  });
};
export const reachUserInfoClaims = reach("reachUserInfoClaims", "同意した scope のクレームを UserInfo で返せる", tokenValues.exists("accessToken", (accessToken) =>
  releasedWith(accessToken, (claims) => claims.contains(ClaimName.lit("email")))));
export const reachTokenExpired = reach(
  "reachTokenExpired",
  "失効していないアクセストークンが、有効期限を過ぎて使えなくなる",
  tokens.keys().exists("tokenId", (tokenId) => tokens.at(tokenId).get("state").eq(TokenState.of("Active")).and(clock.ge(tokens.at(tokenId).get("expiresAt")))),
);
export const reachStolenToken = reach(
  "reachStolenToken",
  "攻撃者が、入手したアクセストークンで、期限までの間に利用者の情報を得る。漏れたトークンを使う者は区別できないため、残る危険である",
  knownTokens.exists("accessToken", (accessToken) => releasedWith(accessToken, (claims) => claims.contains(ClaimName.lit("email")))),
);
export const reachScopeUpgrade = reach(
  "reachScopeUpgrade",
  "同じ利用者とクライアントが、求める scope を変えた2つのリクエストの両方でコードを発行できる",
  issuances.exists("first", (first) =>
    issuances.exists("second", (second) =>
      first.get("account").eq(second.get("account"))
        .and(submissions.at(first.get("request")).get("client").eq(submissions.at(second.get("request")).get("client")))
        .and(requestedScopes.call(submissions.at(first.get("request")).get("scope")).neq(requestedScopes.call(submissions.at(second.get("request")).get("scope")))))),
);
const issuedToVictim = (code: ReturnType<typeof CodeId.lit>) =>
  issuances.exists("issuance", (issuance) => issuance.get("code").eq(code).and(issuance.get("browser").eq(BrowserId.lit("b1"))));
export const reachAttackerExchange = reach(
  "reachAttackerExchange",
  "攻撃者が選んだ code_challenge の認可リクエストを被害者のブラウザで開始し、認可応答も読むと、公開クライアントのコードを交換できる。残る危険である",
  attackerGrants.exists("stolen", (stolen) => tokens.at(stolen).get("client").eq(ClientId.lit("c4")).and(issuedToVictim(tokens.at(stolen).get("code")))),
);
const injected = (withChallenge: boolean) =>
  clientLogins.exists("login", (login) => {
    const waiting = submissions.at(login.get("session"));
    return waiting.get("browser").eq(BrowserId.lit("b2")).and(issuedToVictim(login.get("code"))).and(waiting.get("codeChallenge").eq(none(CodeChallenge)).eq(bool(!withChallenge)));
  });
export const reachInjectionWithoutPkce = reach(
  "reachInjectionWithoutPkce",
  "PKCE を使わない機密クライアントには、盗んだコードを攻撃者のセッションに注入できる。PKCE を公開クライアントだけに求める設定で残る危険である",
  injected(false),
);
export const reachInjectionWithChosenChallenge = reach(
  "reachInjectionWithChosenChallenge",
  "攻撃者が、自分のセッションの code_challenge を被害者の認可リクエストに使わせると、盗んだコードを自分のセッションに注入できる。RFC 9700 が PKCE の限界とする危険である",
  injected(true),
);
export const securityInvariants = [disclosureLimited, bearerRequestChecked, stolenCodeUseless, injectionPrevented] as const;
export const securityReaches = [
  reachUserInfoClaims, reachTokenExpired, reachScopeUpgrade, reachStolenToken, reachAttackerExchange, reachInjectionWithoutPkce, reachInjectionWithChosenChallenge,
] as const;
