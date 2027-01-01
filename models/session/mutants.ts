import { durationSeconds, int, intT, mapLit, none, setLit, setOf } from "../../src/dsl/core.ts";
import type { Expr, Module } from "../../src/ir/ir.ts";
import { Ident, VariantName } from "../../src/ir/name.ts";
import { rewriteExpr, rewriteModule } from "../../src/ir/transform.ts";
import { constantFalse, constantTrue, replaceCalls, rewriteFnBody } from "../../src/mutate/mutate.ts";
import type { Mutation } from "../../src/mutate/mutate.ts";
import { addressClaims, claimNames, idTokenClaimNames, phoneClaims, profileClaims, subjectClaims } from "./claims.ts";
import { supportedScopes } from "./oauth-scope.ts";
import { recordedRequest, requestCookieCounted } from "./request-cookie-limit.ts";
import { requestLifetime } from "./rules.ts";
import { AccountId, AcrValue, AuthorizationRedirect, AuthorizationResponse, AuthorizationResult, BrowserId, BrowserSecret, ClientId, ClientPresentation, ClientState, CompletionPage, DocumentResponse, ErrorCode, ErrorPage, HeaderValue, LoginTarget, NoRedirectReason, Nonce, Operation, PageReason, RedirectUri, Refusal, RegistrationSource, RequestBindingId, RequestCookie, RequestId, Screen, ServerUri } from "./types.ts";

const first = (args: readonly Expr[]): Expr => args[0] ?? constantFalse;

const identOf = (text: string): Ident => {
  const parsed = Ident.parse(text);
  if (!parsed.ok) throw new Error(`名前として使えません: ${text}`);
  return parsed.value;
};

const variantNameOf = (text: string): VariantName => {
  const parsed = VariantName.parse(text);
  if (!parsed.ok) throw new Error(`名前として使えません: ${text}`);
  return parsed.value;
};

const stub = (name: string, target: string, summary: string, fn: string, replacement: (args: readonly Expr[]) => Expr): Mutation => ({
  name,
  target,
  summary,
  apply: (m) => replaceCalls(m, fn, replacement),
});

const dropPartComparison = (name: string, part: string, summary: string, target: string): Mutation => ({
  name,
  target,
  summary,
  apply: (m) =>
    rewriteFnBody(m, "uriPartsEqualExceptPort", (e) =>
      e.kind === "binary" && e.op === "eq" && e.left.kind === "field" && e.left.name === part ? constantTrue : e),
});

const ignoreCheck = (name: string, summary: string, id: string): Mutation => ({
  name,
  target: "unsupportedParametersRejected",
  summary,
  apply: (m) => rewriteFnBody(m, "parameterError", (e) => (e.kind === "constraint" && e.constraint.id === id ? constantFalse : e)),
});

const changeConst = (name: string, target: string, summary: string, constant: string, value: (m: Module) => Expr): Mutation => ({
  name,
  target,
  summary,
  apply: (m) => ({ ...m, consts: m.consts.map((c) => (c.name === constant ? { ...c, value: value(m) } : c)) }),
});

const changeField = (name: string, target: string, summary: string, fn: string, field: string, value: Expr): Mutation => ({
  name,
  target,
  summary,
  apply: (m) =>
    rewriteFnBody(m, fn, (e) => (e.kind === "record" ? { ...e, fields: e.fields.map((f) => (f.name === field ? { ...f, value } : f)) } : e)),
});

const writesSessions = (e: Expr): boolean => (e.kind === "ref" && e.name === "sessions") || (e.kind === "mapPut" && writesSessions(e.map));

const keepOnlyAuthenticated = (m: Module, fn: string): Module =>
  rewriteFnBody(m, fn, (e) =>
    e.kind === "mapPut" && e.map.kind === "field" && e.map.name === "session" ? { ...e, map: mapLit(AccountId, intT, []).expr } : e);

const withoutRenewal = (m: Module): Module =>
  rewriteFnBody(m, "renewSessions", (e) => (e.kind === "ref" && e.name === "renewed" ? { ...e, name: identOf("current") } : e));

const allowEmptied = (e: Extract<Expr, { readonly kind: "constraint" }>): Expr => {
  const absent = e.body;
  if (absent.kind !== "not" || absent.operand.kind !== "contains" || absent.operand.set.kind !== "mapKeys") {
    throw new Error("移し先にキーが無いことを調べる条件の形が、想定と異なります");
  }
  const { item, set } = absent.operand;
  const withoutLogin = rewriteExpr(mapLit(AccountId, intT, []).keys().size().eq(int(0)).expr, (x) =>
    x.kind === "mapLit" ? { kind: "mapGet", map: set.map, key: item } : x);
  return { ...e, body: { kind: "if", cond: absent.operand, whenTrue: withoutLogin, whenFalse: constantTrue } };
};

const branchesOn = (e: Expr, id: string): e is Extract<Expr, { readonly kind: "if" }> =>
  e.kind === "if" && e.cond.kind === "constraint" && e.cond.constraint.id === id;

const dropConstraint = (name: string, target: string, summary: string, fn: string, id: string): Mutation => ({
  name,
  target,
  summary,
  apply: (m) => rewriteFnBody(m, fn, (e) => (e.kind === "constraint" && e.constraint.id === id ? constantTrue : e)),
});

const failConstraint = (name: string, target: string, summary: string, fn: string, id: string): Mutation => ({
  name,
  target,
  summary,
  apply: (m) => rewriteFnBody(m, fn, (e) => (e.kind === "constraint" && e.constraint.id === id ? constantFalse : e)),
});

const countedCookie = (cookies: Expr, rid: Ident): Expr => ({
  kind: "call",
  fn: requestCookieCounted.name,
  args: [
    { kind: "call", fn: recordedRequest.name, args: [{ kind: "ref", name: identOf("requests") }, { kind: "ref", name: rid }] },
    { kind: "mapGet", map: cookies, key: { kind: "ref", name: rid } },
    { kind: "ref", name: identOf("now") },
  ],
});

const ignoreRequestExpiry = (name: string, target: string, summary: string, fn: string): Mutation => ({
  name,
  target,
  summary,
  apply: (m) => rewriteFnBody(m, fn, (e) => (e.kind === "call" && e.fn === "requestFresh" ? constantTrue : e)),
});

const answerExpiredRequest = (name: string, summary: string, fn: string): Mutation => ({
  name,
  target: "expiredRequestUnavailable",
  summary,
  apply: (m) => rewriteFnBody(m, fn, (e) => (e.kind === "call" && e.fn === "availableRequest" ? first(e.args) : e)),
});

export const mutants: readonly Mutation[] = [
  stub("ignoreTokenExpiry", "disclosureLimited", "有効期限を過ぎたアクセストークンでも、UserInfo を返す", "tokenFresh", () => constantTrue),
  stub("ignoreTokenRevocation", "disclosureLimited", "失効したアクセストークンでも、UserInfo を返す", "tokenActive", () => constantTrue),
  stub("releaseAllClaims", "disclosureLimited", "scope によらず、プロフィールのクレームを UserInfo で返す", "releasedClaims", () => profileClaims.expr),
  dropConstraint(
    "answerWithOtherAccount", "foreignAttributesWithheld", "アクセストークンの利用者と異なる利用者の属性でも、クレームを返す",
    "userInfo", "session/user-info/account-mismatch",
  ),
  changeField(
    "hideSupportedClaim", "userInfoClaimsPublished", "claims_supported から email を外す", "providerMetadata", "claimsSupported",
    subjectClaims.union(idTokenClaimNames).union(profileClaims).union(addressClaims).union(phoneClaims).exclude(claimNames("email")).expr,
  ),
  {
    name: "neverExpiringToken",
    target: "disclosureLimited",
    summary: "アクセストークンの期限を、設定した有効期間より1日長くする",
    apply: (m) =>
      rewriteFnBody(m, "exchangeCode", (e) =>
        e.kind === "record" && e.type === "Token"
          ? { ...e, fields: e.fields.map((f) => (f.name === "expiresAt" ? { ...f, value: { kind: "binary", op: "add", left: f.value, right: int(86_400).expr } } : f)) }
          : e),
  },
  {
    name: "grantUnrequestedScopes",
    target: "disclosureLimited",
    summary: "求められた scope によらず、対応するすべての scope を与える",
    apply: (m) =>
      rewriteFnBody(m, "startRequest", (e) => (e.kind === "call" && e.fn === "requestedScopes" ? supportedScopes.expr : e)),
  },
  dropConstraint(
    "ignoreClientScopes", "scopesWithinRegistration", "クライアントの登録内容に無い scope も与える",
    "startRequest", "session/start/registered-scope",
  ),
  {
    name: "ignoreScopeConsent",
    target: "consentRequired",
    summary: "openid だけに同意していれば、ほかの scope の同意を求めない",
    apply: (m) =>
      rewriteFnBody(m, "consentMissing", (e) => (e.kind === "quantify" && e.op === "forall" ? { ...e, op: "exists" } : e)),
  },
  {
    name: "acceptQueryToken",
    target: "bearerRequestChecked",
    summary: "2つ以上の方法や URL で送られたアクセストークンも受け付ける",
    apply: (m) =>
      rewriteFnBody(m, "checkBearerRequest", (e) => (e.kind === "constraint" && e.constraint.id === "session/bearer/malformed" ? constantFalse : e)),
  },
  {
    name: "revealIssuedCode",
    target: "authorizationResponseBound",
    summary: "別のリクエストに発行したコードを、認可応答で返す",
    apply: (m) =>
      rewriteFnBody(m, "authorizationResponse", (e) => (e.kind === "constraint" && e.constraint.id === "session/http/issued-code" ? constantTrue : e)),
  },
  changeField("wrongExpiresIn", "tokenEndpointResponses", "expires_in に、アクセストークンの期限の時刻を入れる", "tokenResponse", "expiresIn", int(1_700_000_000).expr),
  {
    name: "stolenCodeWithoutVerifier",
    target: "stolenCodeUseless",
    summary: "攻撃者が盗んだコードを、code_verifier を知らなくても交換できる",
    apply: (m) => replaceCalls(m, "verifierMatches", () => constantTrue),
  },
  {
    name: "stolenCodeOfAnotherClient",
    target: "stolenCodeUseless",
    summary: "攻撃者が、自分の運用するクライアントとして認証し、ほかのクライアントのコードを交換できる",
    apply: (m) => replaceCalls(m, "clientMatches", () => constantTrue),
  },
  {
    name: "stolenCodeWithoutClientAuth",
    target: "stolenCodeUseless",
    summary: "クライアントの認証を省き、攻撃者が選んだ code_challenge の機密クライアントのコードを交換できる",
    apply: (m) => replaceCalls(m, "clientAuthenticated", () => constantTrue),
  },
  {
    name: "injectWithoutVerifier",
    target: "injectionPrevented",
    summary: "code_verifier を照合せず、盗んだコードを別のセッションに注入できる",
    apply: (m) => replaceCalls(m, "verifierMatches", () => constantTrue),
  },
  stub("dropClientState", "authorizationResponseBound", "認可応答に state を含めない", "echoedState", () => none(ClientState).expr),
  changeConst("redirectWith307", "authorizationResponseBound", "認可応答を HTTP 307 で返す", "redirectStatus", () => int(307).expr),
  changeField("screenWith400", "authorizationResponseBound", "操作の画面を HTTP 400 で返す", "authorizationResponse", "status", int(400).expr),
  changeField("wrongResponseIssuer", "authorizationResponseBound", "認可応答の iss に、発行者ではない URL を入れる", "redirectOf", "issuer", ServerUri.lit("https://op.example/token").expr),
  changeConst("hideIssuerSupport", "metadataConsistent", "iss への対応を、メタデータで否定する", "issInResponseSupported", () => constantFalse),
  {
    name: "redirectUntrusted",
    target: "authorizationResponseBound",
    summary: "宛先を信頼できない失敗を、リダイレクトで返す",
    apply: (m) =>
      rewriteFnBody(m, "failureResponse", (e) =>
        e.kind === "variant" && e.name === "ShowError"
          ? AuthorizationResponse.of(
              "Redirect",
              AuthorizationRedirect.make({
                status: int(303),
                destination: RedirectUri.lit("https://attacker.example/callback"),
                result: AuthorizationResult.of("ErrorReturned", ErrorCode.lit("invalid_request")),
                clientState: none(ClientState),
                issuer: ServerUri.lit("https://op.example"),
              }),
            ).expr
          : e),
  },
  changeConst("invalidClientAs400", "tokenEndpointResponses", "クライアントの認証の失敗を HTTP 400 で返す", "unauthorizedStatus", () => int(400).expr),
  {
    name: "dropChallenge",
    target: "tokenEndpointResponses",
    summary: "HTTP 401 の応答に WWW-Authenticate を付けない",
    apply: (m) => rewriteFnBody(m, "tokenErrorResponse", (e) => (e.kind === "some" ? none(HeaderValue).expr : e)),
  },
  changeConst("cacheableTokens", "tokenEndpointResponses", "トークン応答の Cache-Control を no-cache にする", "noStore", () => HeaderValue.lit("no-cache").expr),
  {
    name: "skipTokenClientAuth",
    target: "tokenRequestChecked",
    summary: "トークンリクエストの検証で、クライアントを認証しない",
    apply: (m) => rewriteFnBody(m, "checkTokenRequest", (e) => (e.kind === "call" && e.fn === "clientAuthenticated" ? constantTrue : e)),
  },
  {
    name: "acceptAnyGrantType",
    target: "tokenRequestChecked",
    summary: "authorization_code 以外の grant_type を受け付ける",
    apply: (m) =>
      rewriteFnBody(m, "checkTokenRequest", (e) => (e.kind === "constraint" && e.constraint.id === "session/token-request/grant-type" ? constantTrue : e)),
  },
  {
    name: "ignoreUnusableHeader",
    target: "tokenClientRead",
    summary: "読み取れない Authorization ヘッダーを、ヘッダーが無いものとして扱う",
    apply: (m) =>
      rewriteFnBody(m, "presentedClientOf", (e) => {
        if (e.kind !== "match") return e;
        const absent = e.branches.find((b) => b.variant === "NoHeader");
        return absent === undefined
          ? e
          : { ...e, branches: e.branches.map((b) => (b.variant === "UnusableHeader" ? { ...absent, variant: b.variant } : b)) };
      }),
  },
  stub("acceptTwoAuthMethods", "tokenClientRead", "Authorization ヘッダーと本文の client_secret の併用を、invalid_request で拒否しない", "usesTwoMethods", () => constantFalse),
  stub("acceptClientIdMismatch", "tokenClientRead", "ヘッダーと本文の client_id の食い違いを、invalid_request で拒否しない", "clientIdsDiffer", () => constantFalse),
  changeField("wrongMetadataIssuer", "metadataConsistent", "メタデータの issuer を、ID Token の iss と異なる値にする", "providerMetadata", "issuer", ServerUri.lit("https://op.example/token").expr),
  stub("acceptPlain", "unsupportedParametersRejected", "code_challenge_method が plain か無くても、リクエストを受け付ける", "challengeMethodSupported", () => constantTrue),
  stub("acceptNonOidc", "unsupportedParametersRejected", "scope に openid が無くても、リクエストを受け付ける", "includesOpenid", () => constantTrue),
  ignoreCheck("acceptMalformed", "形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける", "session/parameter/malformed"),
  ignoreCheck("acceptUnknownResponseType", "code 以外の response_type を受け付ける", "session/parameter/response-type-code"),
  ignoreCheck("ignoreRequestObject", "request パラメーターを無視して、リクエストを受け付ける", "session/parameter/request-object"),
  {
    name: "dropNonce",
    target: "idTokenBound",
    summary: "認証リクエストに nonce があっても、ID Token に含めない",
    apply: (m) =>
      rewriteFnBody(m, "nonceClaimOf", (e) => (e.kind === "some" ? { kind: "none", inner: Nonce.ty } : e)),
  },
  {
    name: "authTimeFromExchange",
    target: "idTokenBound",
    summary: "ID Token の auth_time を、認証の時刻ではなく交換の時刻にする",
    apply: (m) =>
      rewriteFnBody(m, "idTokenClaimsOf", (e) => {
        if (e.kind !== "record") return e;
        const issued = e.fields.find((f) => f.name === "issuedAt");
        return issued === undefined ? e : { ...e, fields: e.fields.map((f) => (f.name === "authTime" ? { ...f, value: issued.value } : f)) };
      }),
  },
  changeField("omitAcr", "acrMatchesLogin", "ID Token に acr を含めない", "idTokenClaimsOf", "acr", none(AcrValue).expr),
  dropConstraint("acrForOldLogin", "acrMatchesLogin", "認証の時刻にかかわらず、設定の値を acr にする", "acrOf", "session/id-token/acr-after-switch"),
  {
    name: "acrForSameSecond",
    target: "acrMatchesLogin",
    summary: "認証の時刻が設定の時刻以後なら、設定の値を acr にする",
    apply: (m) => rewriteFnBody(m, "acrOf", (e) => (e.kind === "binary" && e.op === "gt" ? { ...e, op: "ge" } : e)),
  },
  changeField("hideAcrValues", "acrAnnounced", "メタデータで acr_values_supported を公開しない", "providerMetadata", "acrValuesSupported", none(setOf(AcrValue)).expr),
  {
    name: "hideAcrClaim",
    target: "acrAnnounced",
    summary: "メタデータの claims_supported に acr を載せない",
    apply: (m) =>
      rewriteFnBody(m, "providerMetadata", (e) =>
        e.kind === "setLit" && e.items.some((item) => item.kind === "strLit" && item.value === "acr") ? { ...e, items: [] } : e),
  },
  changeField("reuseConsentOfOtherClient", "consentRequired", "どのクライアントのリクエストでも、クライアント c1 への同意があれば同意を求めない", "consentMissing", "client", ClientId.lit("c1").expr),
  stub("skipConsentCheck", "consentRequired", "既存の同意が無くても同意を求めない", "consentMissing", () => constantFalse),
  changeField("recordWrongCodeSource", "documentClientCodeBound", "認可コードに、リクエストの出どころではなく事前の登録を記録する", "authorize", "source", RegistrationSource.of("Preregistered").expr),
  {
    name: "ignoreConsentSource",
    target: "consentRequired",
    summary: "登録内容の出どころが異なる同意も、同意として使う",
    apply: (m) =>
      rewriteFnBody(m, "consentMissing", (e) => {
        if (e.kind !== "contains" || e.item.kind !== "record") return e;
        const item = e.item;
        const from = (source: "Preregistered" | "Document"): Expr => ({
          ...e,
          item: { ...item, fields: item.fields.map((f) => (f.name === "source" ? { ...f, value: RegistrationSource.of(source).expr } : f)) },
        });
        return { kind: "binary", op: "or", left: from("Preregistered"), right: from("Document") };
      }),
  },
  stub("skipLoginPrompt", "loginPromptHonored", "prompt=login でもリクエスト内の認証を求めない", "promptedLogin", () => constantFalse),
  {
    name: "skipSelectPrompt",
    target: "selectPromptHonored",
    summary: "prompt=select_account でも選択を求めない。候補が複数のときだけ選択を求める",
    apply: (m) => {
      const callee = m.fns.find((f) => f.name === "needsSelect")?.name;
      return callee === undefined
        ? m
        : replaceCalls(m, "needsSelect", (args) => ({
            kind: "call",
            fn: callee,
            args: [{ kind: "exclude", left: args[0] ?? constantFalse, right: args[0] ?? constantFalse }, ...args.slice(1)],
          }));
    },
  },
  stub("skipConsentPrompt", "consentPromptHonored", "prompt=consent でもリクエスト内の同意を求めない", "consentPrompted", () => constantFalse),
  stub("skipCreate", "createPromptHonored", "prompt=create でも登録を求めない", "needsCreate", () => constantFalse),
  {
    name: "pendingForNone",
    target: "nonePendingNever",
    summary: "prompt=none でも操作が必要なら操作待ちにする",
    apply: (m) =>
      rewriteFnBody(m, "authorize", (e) =>
        e.kind === "contains" && e.item.kind === "enumLit" && e.item.member === "None" ? constantFalse : e),
  },
  stub("skipMaxAge", "maxAgeHonored", "max_age の超過を判定しない", "authStale", () => constantFalse),
  stub("ignoreHint", "hintHonored", "id_token_hint と異なるアカウントを拒否しない", "hintMismatch", () => constantFalse),
  stub("ignoreLogout", "sessionAtIssuance", "対象アカウントがログインしていなくても発行する", "sessionMissing", () => constantFalse),
  stub("authTimeNow", "sessionAtIssuance", "認可コードの認証時刻を、最後の認証の時刻ではなく現在時刻にする", "authTimeOf", (args) => args[2] ?? constantFalse),
  stub("acceptForeignBrowser", "foreignBrowserDenied", "リクエストの Cookie の値を照合せずに、操作を受け付ける", "originMatches", () => constantTrue),
  stub("acceptAnyRequestCookie", "foreignBrowserDenied", "リクエストの Cookie があれば、値の一致を確認せずに操作を受け付ける", "originMatches", (args) => ({
    kind: "binary",
    op: "neq",
    left: args[0] ?? constantFalse,
    right: none(RequestBindingId).expr,
  })),
  stub("acceptOlderLogin", "authTimeCoversRequestLogin", "リクエスト内の認証より古いログインでも、認証を求めない", "requestLoginOutdated", () => constantFalse),
  {
    name: "hideRequestCookie",
    target: "requestCookieMatchesRequest",
    summary: "開始の応答に、リクエストの Cookie の値を含めない",
    apply: (m) =>
      rewriteFnBody(m, "requestCookieOf", (e) => (e.kind === "some" && e.value.kind === "record" && e.value.type === "RequestCookie" ? none(RequestCookie).expr : e)),
  },
  dropConstraint(
    "returnCookieAfterCompletion", "requestCookieMatchesRequest", "完了か失敗したリクエストの開始の応答にも、Cookie の値を含める",
    "requestCookieOf", "session/response/request-cookie-pending",
  ),
  dropConstraint(
    "returnUnmatchedCookie", "requestCookieMatchesRequest", "記録した値と一致しない Cookie の値も、開始の応答に含める",
    "requestCookieOf", "session/response/request-cookie-match",
  ),
  ignoreRequestExpiry("operateExpiredRequest", "expiredRequestUnavailable", "期限を過ぎたリクエストの選択、ログイン、同意、新規登録を受け付ける", "acceptOperation"),
  ignoreRequestExpiry("cancelExpiredRequest", "expiredRequestUnavailable", "期限を過ぎたリクエストの取り消しを受け付ける", "cancelRequest"),
  ignoreRequestExpiry("completeExpiredRequest", "expiredRequestUnavailable", "期限を過ぎたリクエストの発行の完了を受け付ける", "completeRequest"),
  ignoreRequestExpiry("issueAfterRequestExpiry", "issuedBeforeRequestExpiry", "リクエストの期限の後に、コードを発行する", "completeRequest"),
  answerExpiredRequest("showExpiredRequest", "期限を過ぎたリクエストの状態で、画面とリダイレクトを決める", "authorizationResponse"),
  answerExpiredRequest("returnExpiredRequestCookie", "期限を過ぎたリクエストの開始の呼び直しに、リクエストの Cookie の値を返す", "startResponse"),
  answerExpiredRequest("returnExpiredLoginCookie", "期限を過ぎたリクエストのログインと新規登録の呼び直しに、ログイン状態の Cookie の値を返す", "signInResponse"),
  changeField(
    "fullRequestCookieLifetime", "requestCookieExpiresWithRequest", "開始の呼び直しでも、リクエストの Cookie の Max-Age を有効期間の全体にする",
    "requestCookieOf", "maxAge", durationSeconds(requestLifetime).expr,
  ),
  dropConstraint(
    "discardFreshRequest", "discardedRequestUnobservable", "期限を過ぎていない認可リクエストの記録を、消してよいと判定する",
    "requestDiscardable", "session/discard/expired-request",
  ),
  dropConstraint(
    "discardFreshToken", "discardedTokenUnobservable", "期限を過ぎていないアクセストークンの記録を、消してよいと判定する",
    "tokenDiscardable", "session/discard/expired-token",
  ),
  dropConstraint(
    "discardUsedCode", "discardedCodeHasNoUsableToken", "発行したアクセストークンの期限を確認せずに、使用済みの認可コードの記録を消してよいと判定する",
    "codeDiscardable", "session/discard/used-code-with-expired-token",
  ),
  dropConstraint(
    "ignoreRequestCookieLimit", "requestCookiesWithinLimit", "上限を超えても、続行に使えるリクエストの Cookie を削除しない",
    "retainRequestCookie", "session/response/retain-newer-request-cookie",
  ),
  {
    name: "omitIssuedRequestCookie",
    target: "requestCookiesWithinLimit",
    summary: "今回発行するリクエストの Cookie を、本数に含めない",
    apply: (m) => rewriteFnBody(m, "requestCookieCapacity", (e) => (e.kind === "binary" && e.op === "sub" ? e.left : e)),
  },
  stub(
    "removeEveryRequestCookie", "requestCookiesKeptWithinLimit", "上限を超えなくても、ほかのリクエストの Cookie をすべて削除する",
    "retainedRequestCookies", () => setLit(RequestId).expr,
  ),
  stub(
    "removeOtherTabCookies", "noStuckTab", "新しいタブの開始で、ほかのタブのリクエストの Cookie を、上限によらず削除する",
    "retainedRequestCookies", () => setLit(RequestId).expr,
  ),
  {
    name: "removeNewerRequestCookies",
    target: "olderRequestCookiesRemovedFirst",
    summary: "上限を超えると、期限の遅いリクエストの Cookie から削除する",
    apply: (m) =>
      rewriteFnBody(
        rewriteFnBody(m, "earliestRequestExpiry", (e) => (e.kind === "binary" && e.op === "lt" ? { ...e, op: "gt" } : e)),
        "retainRequestCookie",
        (e) =>
          e.kind === "constraint" && e.constraint.id === "session/response/skip-older-request-cookie"
            ? rewriteExpr(e, (x) => (x.kind === "binary" && x.op === "le" ? { ...x, op: "ge" } : x))
            : e,
      ),
  },
  {
    name: "forgetDroppedRequestCookies",
    target: "retainedRequestCookiesMatchLimit",
    summary: "上限を超えて落とした Cookie の期限を記録せず、後から調べた、期限の早いリクエストの Cookie を残す",
    apply: (m) =>
      rewriteFnBody(m, "retainRequestCookie", (e) =>
        e.kind === "constraint" && e.constraint.id === "session/response/skip-older-request-cookie" ? constantFalse : e),
  },
  {
    name: "keepUnusableRequestCookies",
    target: "unusableRequestCookiesRemoved",
    summary: "続行に使えないリクエストの Cookie を削除しない",
    apply: (m) =>
      rewriteFnBody(m, "removedRequestCookies", (e) =>
        e.kind === "mapKeys" ? { kind: "quantify", op: "filter", set: e, param: identOf("sent"), body: countedCookie(e.map, identOf("sent")) } : e),
  },
  {
    name: "removeStartedRequestCookie",
    target: "unusableRequestCookiesRemoved",
    summary: "今回の開始のリクエストの Cookie も、削除の対象にする",
    apply: (m) => rewriteFnBody(m, "removedRequestCookies", (e) => (e.kind === "exclude" && e.right.kind === "setLit" ? e.left : e)),
  },
  dropConstraint(
    "countExpiredRequestCookies", "unusableRequestCookiesRemoved", "期限を過ぎたリクエストの Cookie を、本数に数える",
    "requestCookieCounted", "session/response/count-fresh-request-cookie",
  ),
  dropConstraint(
    "countFinishedRequestCookies", "unusableRequestCookiesRemoved", "発行済みと失敗のリクエストの Cookie を、本数に数える",
    "requestCookieCounted", "session/response/count-pending-request-cookie",
  ),
  dropConstraint(
    "countPlantedRequestCookies", "plantedRequestCookiesHarmless", "値が記録と一致しないリクエストの Cookie を、本数に数える",
    "requestCookieCounted", "session/response/count-matching-request-cookie",
  ),
  {
    name: "completeWithoutOriginCheck",
    target: "foreignBrowserDenied",
    summary: "コードの発行の完了だけ、リクエストの Cookie の値を照合しない",
    apply: (m) => rewriteFnBody(m, "completeRequest", (e) => (e.kind === "call" && e.fn === "originMatches" ? constantTrue : e)),
  },
  {
    name: "answerForeignBrowser",
    target: "foreignResponseFixed",
    summary: "応答を決めるときに、リクエストの Cookie の値を照合しない",
    apply: (m) => rewriteFnBody(m, "authorizationResponse", (e) => (e.kind === "call" && e.fn === "originMatches" ? constantTrue : e)),
  },
  {
    name: "refusalWithoutScreen",
    target: "noStuckTab",
    summary: "操作を拒否した後は、次の画面を返さず、固定の画面を返す",
    apply: (m) =>
      rewriteFnBody(m, "authorizationResponse", (e) => {
        if (e.kind !== "variant" || e.name !== "Interact" || e.payload?.kind !== "record") return e;
        const refusal = e.payload.fields.find((f) => f.name === "refusal");
        return refusal === undefined
          ? e
          : {
              kind: "if",
              cond: { kind: "binary", op: "eq", left: refusal.value, right: none(Refusal).expr },
              whenTrue: e,
              whenFalse: AuthorizationResponse.of("ShowError", ErrorPage.make({ status: int(400), reason: PageReason.of("UnknownRequest") })).expr,
            };
      }),
  },
  {
    name: "hideAccountChoices",
    target: "authorizationResponseBound",
    summary: "アカウントの選択の画面に、選べるアカウントを渡さない",
    apply: (m) =>
      rewriteFnBody(m, "interactionScreen", (e) =>
        e.kind === "variant" && e.name === "SelectAccount" ? Screen.of("SelectAccount", setLit(AccountId)).expr : e),
  },
  {
    name: "showLoginForCreate",
    target: "authorizationResponseBound",
    summary: "新規登録の代わりに、ログインの画面を返す",
    apply: (m) =>
      rewriteFnBody(m, "interactionScreen", (e) =>
        e.kind === "variant" && e.name === "Create" ? Screen.of("Login", LoginTarget.of("AnyAccount")).expr : e),
  },
  {
    name: "askCompletionEarly",
    target: "authorizationResponseBound",
    summary: "必要な操作が残っていても、発行の完了を求める",
    apply: (m) =>
      rewriteFnBody(m, "authorizationResponse", (e) =>
        e.kind === "variant" && e.name === "Interact" ? AuthorizationResponse.of("Complete", CompletionPage.make({ discovered: none(ClientPresentation) })).expr : e),
  },
  {
    name: "offerMismatchedAccounts",
    target: "authorizationResponseBound",
    summary: "選択の画面に、id_token_hint と異なるアカウントも出す",
    apply: (m) =>
      rewriteFnBody(m, "interactionScreen", (e) => (e.kind === "call" && e.fn === "selectableAccounts" ? e.args[1] ?? constantFalse : e)),
  },
  {
    name: "suggestRequiredAccount",
    target: "authorizationResponseBound",
    summary: "必須のアカウントを、候補として渡す",
    apply: (m) =>
      rewriteFnBody(m, "loginTargetOf", (e) => (e.kind === "variant" && e.name === "Required" ? { ...e, name: variantNameOf("Suggested") } : e)),
  },
  {
    name: "acceptOtherAccountConsent",
    target: "authorizationResponseBound",
    summary: "表示したアカウントと異なる対象の同意を受け付ける",
    apply: (m) =>
      rewriteFnBody(m, "giveConsent", (e) => (e.kind === "constraint" && e.constraint.id === "session/consent/displayed-account" ? constantFalse : e)),
  },
  changeField("forgetDoneOperations", "operationProgresses", "操作が済んだことを記録せず、同じ画面を繰り返す", "settle", "done", setLit(Operation).expr),
  changeField("forgetSelectedAccount", "operationProgresses", "操作で決まったアカウントを記録せず、選択の画面を繰り返す", "settle", "selected", none(AccountId).expr),
  {
    name: "acceptForeignHintMismatch",
    target: "foreignBrowserDenied",
    summary: "id_token_hint と異なるアカウントのログインを、リクエストの Cookie の値が一致しないブラウザからも受け付ける",
    apply: (m) =>
      rewriteFnBody(m, "loginAccount", (e) => {
        if (e.kind !== "call" || e.fn !== "acceptOperation") return e;
        const [req, presented, ...rest] = e.args;
        if (req === undefined || presented === undefined) return e;
        const fieldOfRequest = (name: string): Expr => ({ kind: "field", target: req, name: identOf(name) });
        const starterWhenMismatched: Expr = {
          kind: "if",
          cond: { kind: "call", fn: identOf("hintMismatch"), args: [fieldOfRequest("idTokenHint"), { kind: "ref", name: identOf("account") }] },
          whenTrue: { kind: "some", value: fieldOfRequest("binding"), inner: RequestBindingId.ty },
          whenFalse: presented,
        };
        return { ...e, args: [req, starterWhenMismatched, ...rest] };
      }),
  },
  stub("denyStartingBrowser", "noStuckTab", "開始時に発行した Cookie の値を示すブラウザからの操作も拒否する", "originMatches", () => constantFalse),
  changeField("sharedRequestCookie", "noStuckTab", "どのリクエストにも、同じ Cookie の値のダイジェストを記録する", "startRequest", "binding", RequestBindingId.lit("h1").expr),
  {
    name: "shareBrowserIdentity",
    target: "attackerCookieNeverSignsInVictim",
    summary: "ブラウザを区別せず、ログイン状態を同じブラウザの識別子に書き込み、どの操作もリクエストの Cookie を照合せずに受け付ける",
    apply: (m) =>
      rewriteModule(replaceCalls(m, "originMatches", () => constantTrue), (e) =>
        e.kind === "mapPut" && writesSessions(e.map) ? { ...e, key: BrowserId.lit("b1").expr } : e),
  },
  {
    name: "keepCookieOnLogin",
    target: "attackerCookieNeverSignsInVictim",
    summary: "ログインと新規登録の移し先を今の値にして、Cookie の値を替えない",
    apply: withoutRenewal,
  },
  {
    name: "deliverCodeThroughKeptCookie",
    target: "attackerNeverReceivesVictimCode",
    summary: "ログインと新規登録の移し先を今の値にして、攻撃者が知る Cookie の値を、被害者のログインに使い続ける",
    apply: withoutRenewal,
  },
  stub(
    "deliverCodeWithoutLogin", "attackerNeverReceivesVictimCode", "対象アカウントがログインしていないブラウザから完了しても、コードを発行する",
    "sessionMissing", () => constantFalse,
  ),
  {
    name: "keepOldSession",
    target: "attackerCookieNeverSignsInVictim",
    summary: "古い値を空にせず、新しい値と同じログイン状態を残す",
    apply: (m) =>
      rewriteFnBody(m, "renewSessions", (e) =>
        e.kind === "mapPut" && e.map.kind === "ref" ? { ...e, value: { kind: "ref", name: identOf("session") } } : e),
  },
  {
    name: "reuseEmptiedCookie",
    target: "emptiedCookieStaysEmpty",
    summary: "移し先の条件を「ログインが無い」に戻し、空になった値を移し先にもう一度使う",
    apply: (m) => rewriteFnBody(m, "renewable", (e) => (e.kind === "constraint" && e.constraint.id === "session/login-cookie/unused-value" ? allowEmptied(e) : e)),
  },
  {
    name: "dropOtherAccounts",
    target: "renewalKeepsAccounts",
    summary: "新しい値には認証したアカウントだけを移し、ログイン済みの別のアカウントを引き継がない",
    apply: (m) => keepOnlyAuthenticated(keepOnlyAuthenticated(m, "loginAccount"), "registerAccount"),
  },
  {
    name: "hideLoginCookie",
    target: "loginCookieMatchesSession",
    summary: "ログインと新規登録の応答に、ログイン状態の Cookie の値を含めない",
    apply: (m) =>
      rewriteFnBody(m, "loginCookieOf", (e) => (e.kind === "some" && e.value.kind === "ref" && e.value.name === "secret" ? none(BrowserSecret).expr : e)),
  },
  dropConstraint(
    "returnUnrenewedCookie", "loginCookieMatchesSession", "対象のアカウントのログインが無い値も、ログイン状態の Cookie の値として返す",
    "loginCookieOf", "session/response/login-cookie-signed-in",
  ),
  dropConstraint(
    "returnLoginCookieToForeignRequest", "loginCookieMatchesSession", "リクエストの Cookie の値が一致しない呼び出しにも、ログイン状態の Cookie の値を返す",
    "loginCookieOf", "session/response/login-cookie-request",
  ),
  stub("allowCodeReuse", "singleExchange", "使用済みコードの再提示を拒否しない", "replayDetected", () => constantFalse),
  stub("keepTokensOnReplay", "replayRevokesTokens", "再提示でもトークンを失効させない", "revokeTokensOf", first),
  stub("ignoreClientBinding", "exchangeBound", "交換の client_id の一致を照合しない", "clientMatches", () => constantTrue),
  stub("ignoreRedirectBinding", "exchangeBound", "交換の redirect_uri の一致を照合しない", "redirectMatches", () => constantTrue),
  stub("ignoreVerifier", "exchangeBound", "交換の code_verifier を照合しない", "verifierMatches", () => constantTrue),
  stub("ignoreExpiry", "exchangeBound", "コードの有効期限を照合しない", "notExpired", () => constantTrue),
  stub("maxAgeZeroIgnored", "maxAgeZeroAuthenticated", "max_age=0 を prompt=login と同じ扱いにしない", "effectivePrompts", first),
  stub("acceptConflict", "conflictRejected", "none や create と他の値の併用を拒否しない", "hasPromptConflict", () => constantFalse),
  stub("looseRedirectMatch", "invalidDestinationNotRedirected", "redirect_uri が登録値と異なっていても受理する", "uriExactMatch", () => constantTrue),
  {
    name: "webPortException",
    target: "portVariesOnlyForNativeLoopback",
    summary:
      "ポート番号だけを無視する例外を、ネイティブクライアントに限らず web のクライアントにも適用する。登録時の規則を通らない登録として、web のクライアントに http のループバックの redirect_uri が登録されている",
    apply: (m) => {
      const excepted = rewriteFnBody(m, "redirectUriMatches", (e) =>
        e.kind === "binary" && e.op === "eq" && e.right.kind === "enumLit" && e.right.member === "Native" ? constantTrue : e);
      return {
        ...excepted,
        consts: excepted.consts.map((c) =>
          c.name === "registeredClients"
            ? {
                ...c,
                value: rewriteExpr(c.value, (e) =>
                  e.kind === "setLit" && e.items.length === 1 && e.items.every((i) => i.kind === "strLit" && i.value === "https://127.0.0.1:8443/callback")
                    ? { ...e, items: [...e.items, ...e.items.flatMap((i): Expr[] => (i.kind === "strLit" ? [{ ...i, value: "http://127.0.0.1:8080/callback" }] : []))] }
                    : e),
              }
            : c),
      };
    },
  },
  {
    name: "loopbackAnyScheme",
    target: "portVariesOnlyForNativeLoopback",
    summary: "ポート番号だけを無視する例外を、http に限らず、スキームに関係なくホストがループバックの URI に適用する",
    apply: (m) =>
      rewriteFnBody(m, "isHttpLoopbackUri", (e) =>
        e.kind === "binary" && e.op === "eq" && e.left.kind === "field" && e.left.name === "scheme" ? constantTrue : e),
  },
  dropPartComparison("ignoreHostDifference", "host", "ポート以外の照合で、ホストの違いを無視する", "redirectUriAllowed"),
  dropPartComparison("ignorePathDifference", "path", "ポート以外の照合で、パスの違いを無視する", "redirectUriAllowed"),
  {
    name: "exchangePortDifference",
    target: "exchangeBound",
    summary: "コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す",
    apply: (m) => {
      const callee = m.fns.find((f) => f.name === "redirectUriEqualExceptPort")?.name;
      return callee === undefined
        ? m
        : rewriteFnBody(m, "redirectMatches", (e) => (e.kind === "call" && e.fn === "uriExactMatch" ? { ...e, fn: callee } : e));
    },
  },
  {
    name: "registerWebHttp",
    target: "webSecureScheme",
    summary: "登録時の規則を通らない登録として、web のクライアントに http の redirect_uri が登録されている",
    apply: (m) => ({
      ...m,
      consts: m.consts.map((c) =>
        c.name === "registeredClients"
          ? {
              ...c,
              value: rewriteExpr(c.value, (e) =>
                e.kind === "setLit" && e.items.some((i) => i.kind === "strLit" && i.value === "https://client.example/callback")
                  ? { ...e, items: [...e.items, ...e.items.flatMap((i): Expr[] => (i.kind === "strLit" ? [{ ...i, value: "http://client.example/callback" }] : []))] }
                  : e),
            }
          : c),
    }),
  },
  stub("skipClientAuthentication", "grantAuthenticated", "クライアント認証の結果を確認しない", "clientAuthenticated", () => constantTrue),
  {
    name: "ignoreClientSecret",
    target: "grantAuthenticated",
    summary: "認証の方法だけを確認し、client_secret の値を照合しない",
    apply: (m) =>
      rewriteFnBody(m, "credentialsMatch", (e) => (e.kind === "binary" && e.op === "eq" && e.right.kind === "ref" ? constantTrue : e)),
  },
  {
    name: "ignoreAuthenticationMethod",
    target: "grantAuthenticated",
    summary: "client_secret が一致すれば、登録と異なる認証の方法も受け付ける",
    apply: (m) =>
      rewriteFnBody(m, "credentialsMatch", (e) => {
        if (e.kind !== "match") return e;
        const compared = e.branches.find((b) => b.body.kind === "binary" && b.body.op === "eq" && b.body.right.kind === "ref");
        return compared === undefined
          ? e
          : { ...e, branches: e.branches.map((b) => (b.variant === "NoCredentials" ? b : { ...compared, variant: b.variant })) };
      }),
  },
  {
    name: "replayBeforeAuthentication",
    target: "revokedOnlyByAuthenticated",
    summary: "クライアントを認証する前に使用済みコードの再提示を調べ、認証に失敗した再提示でもトークンを失効させる",
    apply: (m) =>
      rewriteFnBody(m, "exchangeCode", (e) => {
        if (!branchesOn(e, "session/exchange/client-authenticated") || !branchesOn(e.whenTrue, "session/exchange/issued-client-before-replay")) return e;
        const issued = e.whenTrue;
        const replay = issued.whenTrue;
        return replay.kind === "if" ? { ...replay, whenFalse: { ...e, whenTrue: { ...issued, whenTrue: replay.whenFalse } } } : e;
      }),
  },
  {
    name: "replayBeforeClientMatch",
    target: "revokedOnlyByIssuedClient",
    summary: "コードの発行先のクライアントかを確認する前に使用済みコードの再提示を調べ、認証に成功した別のクライアントの提示でもトークンを失効させる",
    apply: (m) =>
      rewriteFnBody(m, "exchangeCode", (e) => {
        if (!branchesOn(e, "session/exchange/issued-client-before-replay")) return e;
        const replay = e.whenTrue;
        return replay.kind === "if" ? { ...replay, whenFalse: { ...e, whenTrue: replay.whenFalse } } : e;
      }),
  },
  stub("acceptMissingChallenge", "pkceEnforced", "code_challenge が無くても、リクエストを拒否しない", "pkceRequired", () => constantFalse),
  {
    name: "publicPkceOptional",
    target: "pkceEnforced",
    summary: "公開クライアントの PKCE も、設定によって省略できる",
    apply: (m) =>
      rewriteFnBody(m, "pkceRequired", (e) =>
        e.kind === "binary" && e.op === "eq" && e.right.kind === "variant" && e.right.name === "NoAuthentication" ? constantFalse : e),
  },
  {
    name: "acceptMissingVerifier",
    target: "exchangeBound",
    summary: "code_challenge があるコードを、code_verifier なしで交換できる",
    apply: (m) =>
      rewriteFnBody(m, "verifierMatches", (e) =>
        e.kind === "match"
          ? { ...e, branches: e.branches.map((b) => (b.variant === "None" && b.body.kind === "bool" ? { ...b, body: constantTrue } : b)) }
          : e),
  },
  {
    name: "acceptPkceDowngrade",
    target: "exchangeBound",
    summary: "code_challenge の無いコードを、code_verifier を付けて交換できる",
    apply: (m) =>
      rewriteFnBody(m, "verifierMatches", (e) => (e.kind === "binary" && e.op === "eq" && e.right.kind === "none" ? constantTrue : e)),
  },
  dropConstraint(
    "acceptOtherClientDocument", "documentClientAdmitted", "文書の client_id が、リクエストの client_id と異なっていても受け入れる",
    "documentIdentityFailure", "session/client-document/client-id",
  ),
  dropConstraint(
    "acceptErrorDocument", "documentClientAdmitted", "状態コードが 200 でない応答の文書を受け入れる",
    "readDocument", "session/client-document/status",
  ),
  failConstraint(
    "acceptSecretInDocument", "documentClientAdmitted", "client_secret を含む文書を受け入れる",
    "documentCredentialFailure", "session/client-document/no-client-secret",
  ),
  dropConstraint(
    "acceptUnsupportedDocumentMethod", "documentClientAdmitted", "認証の方式に none の無い文書を受け入れる",
    "documentAuthenticationFailure", "session/client-document/none-selectable",
  ),
  failConstraint(
    "acceptAddressRedirectUri", "documentClientAdmitted", "127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる",
    "documentAddressFailure", "session/client-document/redirect-addresses",
  ),
  failConstraint(
    "rejectTemporaryFailure", "documentFailureScreen", "文書の取得の一時的な失敗を、文書を受け入れない場合と同じ理由にする",
    "isTemporaryDocumentStatus", "session/client-document/temporary-status",
  ),
  {
    name: "preferDocument",
    target: "registeredDestinationKept",
    summary: "登録済みのクライアントでも、文書の内容を登録内容より優先する。URL の client_id を登録した場合を、どの client_id も URL とみなすことで表す",
    apply: (m) =>
      rewriteFnBody(
        rewriteFnBody(replaceCalls(m, "isClientIdentifierUrl", () => constantTrue), "usesMetadataDocument", (e) => (e.kind === "constraint" && e.constraint.id === "session/client-document/not-registered" ? constantTrue : e)),
        "registrationOf",
        (e) =>
          e.kind === "constraint" && e.constraint.id === "session/destination/registered-first"
            ? { kind: "binary", op: "and", left: e, right: { kind: "binary", op: "eq", left: { kind: "ref", name: identOf("document") }, right: none(DocumentResponse).expr } }
            : e,
      ),
  },
  {
    name: "hideDocumentFailure",
    target: "documentFailureScreen",
    summary: "文書の検証に失敗したことを、未登録のクライアントとして画面に示す",
    apply: (m) =>
      rewriteFnBody(m, "pageReasonOf", (e) => (e.kind === "enumLit" && e.member === "ClientDocumentRejected" ? PageReason.of("UnknownClient").expr : e)),
  },
  stub("hideClientHost", "discoveredClientPresented", "文書で登録するクライアントの画面に、ホスト名を渡さない", "clientPresentation", () => none(ClientPresentation).expr),
  failConstraint(
    "hideLoopbackDestination", "discoveredClientPresented", "https のループバックの redirect_uri を、端末のアプリに届かない宛先と示す",
    "presentationOf", "session/client-document/loopback-destination",
  ),
  failConstraint(
    "hideCustomSchemeDestination", "discoveredClientPresented", "独自スキームの redirect_uri を、端末のアプリに届かない宛先と示す",
    "presentationOf", "session/client-document/non-https-destination",
  ),
  dropConstraint(
    "redirectFailureToUntrusted", "untrustedFailureNotRedirected", "文書で登録するクライアントの開始の失敗を、redirect_uri へのリダイレクトで返す",
    "startFailureOf", "session/start/trusted-destination",
  ),
  {
    name: "ignoreUnsupportedCredentials",
    target: "tokenClientRead",
    summary: "対応しない方法の認証情報を、認証情報が無いものとして扱う",
    apply: (m) =>
      rewriteFnBody(m, "presentedClientOf", (e) => {
        if (e.kind !== "match") return e;
        const absent = e.branches.find((b) => b.variant === "NoSecret");
        return absent === undefined
          ? e
          : { ...e, branches: e.branches.map((b) => (b.variant === "UnsupportedCredentials" ? { ...absent, variant: b.variant } : b)) };
      }),
  },
  {
    name: "acceptCombinedCredentials",
    target: "tokenClientRead",
    summary: "client_secret と対応しない方法の認証情報の併用を、invalid_request で拒否しない",
    apply: (m) =>
      rewriteFnBody(m, "usesTwoMethods", (e) =>
        e.kind === "binary" && e.op === "eq" && e.right.kind === "variant" && e.right.name === "CombinedCredentials" ? constantFalse : e),
  },
  changeField("hideDocumentSupport", "documentSupportAnnounced", "文書による登録を使う設定でも、メタデータで対応を否定する", "providerMetadata", "clientIdMetadataDocumentSupported", constantFalse),
  stub("ignoreDocumentRedirectUri", "documentClientCodeBound", "redirect_uri を、文書から作った登録内容と照合しない", "checkDestination", () => none(NoRedirectReason).expr),
  {
    name: "acceptDocumentClientCredentials",
    target: "grantAuthenticated",
    summary: "文書で登録するクライアントが、認証情報を付けた交換も受け付ける",
    apply: (m) => rewriteFnBody(m, "discoveredClientAuthenticated", (e) => (e.kind === "call" && e.fn === "credentialsMatch" ? constantTrue : e)),
  },
  {
    name: "documentClientTakesOtherCodes",
    target: "stolenCodeUseless",
    summary: "攻撃者が文書で登録したクライアントは、ほかのクライアントに発行されたコードも交換できる",
    apply: (m) =>
      rewriteFnBody(m, "clientMatches", (e) =>
        e.kind === "constraint"
          ? { ...e, body: { kind: "binary", op: "or", left: e.body, right: { kind: "binary", op: "eq", left: { kind: "ref", name: identOf("client") }, right: ClientId.lit("attacker_document").expr } } }
          : e),
  },
];
