import { applies, arm, bool, byDecision, int, invariant, matchOption, matchResult, matchSum, none, partial, reach, some } from "../../src/dsl/core.ts";
import { clientIdentifierTable } from "./abstractions.ts";
import { parseClientIdentifier } from "./client-document.ts";
import { discoverable } from "./client-document-samples.ts";
import * as dc from "./decisions.ts";
import { providerMetadata } from "./http.ts";
import { allowedByRegistration, isHttpLoopback, partsEqualExceptPort, withParts } from "./invariants.ts";
import { isAddressHost, loopbackHosts, parseRedirectUri, registeredClients } from "./redirect-uri.ts";
import * as rq from "./requirements.ts";
import { authorizationResponse } from "./response.ts";
import {
  ApplicationType, AuthorizationCode, AuthorizationResponseInput, ChallengeMethodParam, ClientDocument, ClientId, ClientPresentation, CodeChallenge, CompletionPage, Consent, DocumentAuthMethod, DocumentCredential, DocumentGrantType,
  DocumentResponseType, Failure, NoRedirectReason, PageReason, PromptParam, Refusal, RequestId, RequestObjectUse, RequestState, ResponseTypeParam, ScopeParam, ScopeToken, StartParams, UriHost, UriScheme,
} from "./types.ts";
import { attackerGrants, browserIds, cancellations, clock, codes, consents, contextOf, expectedSourceOf, failedOperations, grants, issuances, requests, sessionOf, submissions, tokens } from "./world.ts";

type BoolX = ReturnType<typeof bool>;
type ClientX = ReturnType<typeof ClientId.lit>;
type DocumentX = ReturnType<typeof ClientDocument.make>;
type RequestX = ReturnType<typeof RequestId.lit>;
type SubmittedX = ReturnType<typeof StartParams.make>;

const registered = (client: ClientX) => registeredClients.keys().contains(client);

const withDocument = (submitted: SubmittedX, holds: (document: DocumentX) => BoolX): BoolX =>
  matchOption(submitted.get("document"), {
    Some: arm("fetched", (fetched) =>
      fetched.get("status").eq(int(200)).and(
        matchOption(fetched.get("document"), { Some: arm("published", (published) => holds(published)), None: () => bool(false) }),
      )),
    None: () => bool(false),
  });

const withoutSecrets = (document: DocumentX): BoolX => {
  const includes = (name: Parameters<typeof DocumentCredential.of>[0]) => document.get("credentials").contains(DocumentCredential.of(name));
  return includes("ClientSecret").or(includes("ClientSecretExpiresAt")).or(includes("PrivateKey")).or(includes("Jwks").and(includes("JwksUri"))).not();
};

const publicClientSelectable = (document: DocumentX): BoolX => {
  const single = document.get("authMethod");
  const publicMethod = DocumentAuthMethod.lit("none");
  return matchOption(document.get("authMethods"), {
    Some: arm("listed", (listed) =>
      listed.contains(publicMethod).and(matchOption(single, { Some: arm("chosen", (chosen) => listed.contains(chosen)), None: () => bool(true) }))),
    None: () => single.eq(none(DocumentAuthMethod)).or(single.eq(some(publicMethod))),
  });
};

const withoutSharedSecretMethods = (document: DocumentX): BoolX =>
  ["client_secret_basic", "client_secret_post", "client_secret_jwt"]
    .map((name) => DocumentAuthMethod.lit(name))
    .map((method) =>
      document.get("authMethod").neq(some(method))
        .and(matchOption(document.get("authMethods"), { Some: arm("listed", (listed) => listed.contains(method).not()), None: () => bool(true) })))
    .reduce((all, x) => all.and(x));

const codeFlowDeclared = (document: DocumentX): BoolX =>
  matchOption(document.get("grantTypes"), { Some: arm("grantTypes", (grantTypes) => grantTypes.contains(DocumentGrantType.lit("authorization_code"))), None: () => bool(true) })
    .and(matchOption(document.get("responseTypes"), { Some: arm("responseTypes", (responseTypes) => responseTypes.contains(DocumentResponseType.lit("code"))), None: () => bool(true) }));

const listsHttpLoopback = (document: DocumentX): BoolX =>
  document.get("redirectUris").exists("loopbackUri", (loopbackUri) =>
    matchResult(parseRedirectUri.call(loopbackUri), { Ok: arm("loopbackParts", (loopbackParts) => isHttpLoopback(loopbackParts)), Err: () => bool(false) }));

const nativeDocument = (document: DocumentX): BoolX =>
  document.get("applicationType").eq(some(ApplicationType.of("Native")))
    .or(document.get("applicationType").eq(none(ApplicationType)).and(listsHttpLoopback(document)));

const secureRedirectUris = (document: DocumentX): BoolX =>
  document.get("redirectUris").size().gt(int(0)).and(
    document.get("redirectUris").forall("listedUri", (listedUri) =>
      matchResult(parseRedirectUri.call(listedUri), {
        Ok: arm("listedParts", (listedParts) => listedParts.get("scheme").eq(UriScheme.lit("https")).or(nativeDocument(document).and(isHttpLoopback(listedParts).or(listedParts.get("scheme").eq(UriScheme.lit("com.example.app")))))),
        Err: () => bool(false),
      })),
  );

const withoutOtherAddresses = (document: DocumentX): BoolX =>
  document.get("redirectUris").forall("addressedUri", (addressedUri) =>
    matchResult(parseRedirectUri.call(addressedUri), {
      Ok: arm("addressedParts", (addressedParts) =>
        addressedParts.get("scheme").eq(UriScheme.lit("https"))
          .and(isAddressHost.call(addressedParts.get("host")))
          .and(loopbackHosts.contains(addressedParts.get("host")).not())
          .not()),
      Err: () => bool(true),
    }));

const documentAcceptable = (submitted: SubmittedX): BoolX =>
  withDocument(submitted, (document) =>
    document.get("clientId").eq(some(submitted.get("client")))
      .and(withoutSecrets(document))
      .and(publicClientSelectable(document))
      .and(withoutSharedSecretMethods(document))
      .and(codeFlowDeclared(document))
      .and(secureRedirectUris(document))
      .and(withoutOtherAddresses(document)));

const destinationListed = (submitted: SubmittedX): BoolX =>
  withDocument(submitted, (document) =>
    document.get("redirectUris").exists("candidate", (candidate) =>
      candidate.eq(submitted.get("redirectUri")).or(
        withParts(candidate, submitted.get("redirectUri"), (r, u) => nativeDocument(document).and(isHttpLoopback(r)).and(isHttpLoopback(u)).and(partsEqualExceptPort(r, u)), false),
      )));

const admitted = (submitted: SubmittedX): BoolX => documentAcceptable(submitted).and(destinationListed(submitted));

const notRedirected = (rid: RequestX): BoolX =>
  matchSum(requests.at(rid).get("state"), {
    Pending: () => bool(false),
    Issued: () => bool(false),
    Failed: arm("failure", (failure) => matchSum(failure, { Redirected: () => bool(false), NotRedirected: () => bool(true) })),
  });

const failed = (rid: RequestX): BoolX =>
  matchSum(requests.at(rid).get("state"), { Pending: () => bool(false), Issued: () => bool(false), Failed: () => bool(true) });

const silentlyAuthorized = (submitted: SubmittedX): BoolX =>
  sessionOf(submitted.get("browser")).keys().exists("account", (account) =>
    consents.contains(Consent.make({ account, client: submitted.get("client"), source: expectedSourceOf(submitted.get("client")), scope: ScopeToken.lit("openid") })));

const parametersAccepted = (submitted: SubmittedX): BoolX =>
  submitted.get("malformed").not()
    .and(submitted.get("requestObject").eq(RequestObjectUse.of("Absent")))
    .and(submitted.get("responseType").eq(ResponseTypeParam.lit("code")))
    .and(submitted.get("scope").eq(ScopeParam.lit("openid")))
    .and(submitted.get("codeChallenge").neq(none(CodeChallenge)))
    .and(submitted.get("challengeMethod").eq(ChallengeMethodParam.lit("S256")))
    .and(
      ["", "create", "select_account"].map((prompt) => submitted.get("prompt").eq(PromptParam.lit(prompt))).reduce((any, x) => any.or(x))
        .or(submitted.get("prompt").eq(PromptParam.lit("none")).and(silentlyAuthorized(submitted))),
    );

export const documentClientAdmitted = invariant(
  "documentClientAdmitted",
  {
    id: "session/invariant/document-client-admitted",
    title:
      "文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない",
    basis: [
      partial(rq.cimdUrlComparison, "client_id が文字列として異なる文書を拒否することだけを扱う。"),
      applies(rq.cimdDocumentClientId),
      applies(rq.cimdDocumentStatus),
      applies(rq.cimdOtherStatus),
      applies(rq.cimdNoClientSecret),
      partial(rq.cimdSharedSecretMethodsAny, "草案が名前を挙げた3つの方式だけを扱う。"),
      applies(rq.cimdNoPrivateKey),
      applies(rq.cimdOneKeySource),
      applies(rq.cimdRedirectRegistration),
      applies(rq.cimdRedirectExact),
      applies(rq.cimdRedirectLoopback),
      applies(rq.cimdAuthNoneAssumed),
      applies(rq.cimdAuthNoDefault),
      applies(rq.cimdAuthRecognizesList),
      applies(rq.cimdAuthMethodListed),
      partial(rq.cimdAuthUnsupported, "認可リクエストの中止だけを扱う。認可エンドポイントは invalid_client を返さず、画面を返す。"),
      applies(rq.cimdIntersection),
      partial(rq.cimdEmptyIntersection, "リクエストの拒否だけを扱う。認可エンドポイントは invalid_client を返さず、画面を返す。"),
      applies(rq.cimdAbortOnFailure),
      applies(rq.cimdNoRedirectOnFailure),
      byDecision(dc.documentPublicClientOnly),
      byDecision(dc.documentApplicationTypeInferred),
      byDecision(dc.documentPublishers),
      byDecision(dc.redirectAddressNotation),
    ],
  },
  requests.keys().forall("request", (rid) =>
    discoverable(submissions.at(rid).get("client")).implies(
      failed(rid).or(admitted(submissions.at(rid)))
        .and(failed(rid).not().or(admitted(submissions.at(rid)).and(parametersAccepted(submissions.at(rid))).not())),
    )),
);

const responseTo = (rid: RequestX, actor: Parameters<typeof contextOf>[0]) =>
  authorizationResponse.call(AuthorizationResponseInput.make({
    request: some(requests.at(rid)), presented: some(requests.at(rid).get("binding")), context: contextOf(actor), now: clock, issued: none(AuthorizationCode), refusal: none(Refusal),
  }));

const operatedByUser = (rid: RequestX): BoolX =>
  cancellations.exists("cancellation", (cancellation) => cancellation.get("request").eq(rid))
    .or(failedOperations.exists("failedOperation", (failure) => failure.get("request").eq(rid)));

export const untrustedFailureNotRedirected = invariant(
  "untrustedFailureNotRedirected",
  {
    id: "session/invariant/untrusted-failure-not-redirected",
    title: "文書で登録するクライアントのリクエストが、利用者の操作なしに失敗したとき、応答はリダイレクトしない",
    basis: [
      partial(rq.rfc9700RedirectPrecautions, "文書で登録するクライアントの開始の失敗だけを扱う。"),
      partial(rq.rfc9700AuthenticateBeforeRedirect, "文書で登録するクライアントの開始の失敗だけを扱う。登録済みのクライアントでは、prompt=none の失敗を含む開始の失敗を、利用者の認証の前にリダイレクトする。ログインの前の取り消しでは、登録済みのクライアントと文書で登録するクライアントのどちらでも、認証の前にリダイレクトする。"),
      partial(rq.rfc9700RedirectTrustedOnly, "利用者が操作する前の失敗にだけ適用する。ログイン済みで同意済みの利用者には、信頼しない宛先にも、操作なしで認可コードをリダイレクトで返す。"),
      byDecision(dc.untrustedDestination),
    ],
  },
  requests.keys().forall("request", (rid) =>
    discoverable(submissions.at(rid).get("client")).and(failed(rid)).and(operatedByUser(rid).not()).implies(
      browserIds.forall("actor", (actor) =>
        matchSum(responseTo(rid, actor), {
          Interact: () => bool(false),
          Complete: () => bool(false),
          Redirect: () => bool(false),
          ShowError: () => bool(true),
        })),
    )),
);

export const registeredDestinationKept = invariant(
  "registeredDestinationKept",
  {
    id: "session/invariant/registered-destination-kept",
    title: "登録済みのクライアントのリクエストは、渡された文書の内容によらず、redirect_uri が登録内容と一致しないときだけ、リダイレクトを伴わない失敗になる",
    basis: [byDecision(dc.registeredClientFirst)],
  },
  requests.keys().forall("request", (rid) =>
    registered(submissions.at(rid).get("client")).implies(
      notRedirected(rid).eq(allowedByRegistration(submissions.at(rid).get("client"), submissions.at(rid).get("redirectUri")).not()),
    )),
);

const temporarilyFailed = (submitted: SubmittedX): BoolX =>
  matchOption(submitted.get("document"), {
    Some: arm("received", (received) =>
      received.get("status").eq(int(408))
        .or(received.get("status").eq(int(429)))
        .or(received.get("status").ge(int(500)).and(received.get("status").le(int(599))))),
    None: () => bool(false),
  });

const expectedReason = (submitted: SubmittedX, reason: ReturnType<typeof PageReason.of>): BoolX => {
  const discovered = discoverable(submitted.get("client"));
  const isReason = (name: Parameters<typeof PageReason.of>[0]) => reason.eq(PageReason.of(name));
  const unfetched = matchOption(submitted.get("document"), { Some: () => bool(false), None: () => bool(true) });
  return isReason("UnknownClient").eq(registered(submitted.get("client")).or(discovered).not())
    .and(isReason("ClientDocumentUnavailable").eq(discovered.and(unfetched.or(temporarilyFailed(submitted)))))
    .and(isReason("ClientDocumentRejected").eq(discovered.and(unfetched.not()).and(temporarilyFailed(submitted).not()).and(documentAcceptable(submitted).not())))
    .and(isReason("UntrustedDestination").eq(discovered.and(admitted(submitted))))
    .and(isReason("MismatchedRedirectUri").eq(registered(submitted.get("client")).or(discovered.and(documentAcceptable(submitted)).and(destinationListed(submitted).not()))));
};

export const documentFailureScreen = invariant(
  "documentFailureScreen",
  {
    id: "session/invariant/document-failure-screen",
    title:
      "リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無いか取得が一時的に失敗した場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、信頼しない宛先への失敗をリダイレクトで返さない場合、どちらの方法でも登録できない client_id の場合で異なる",
    basis: [
      applies(rq.cimdNoRedirectOnFailure),
      partial(rq.rfc9700InformUntrusted, "失敗したことを画面で知らせることだけを扱う。"),
      byDecision(dc.clientDocumentScreens),
      byDecision(dc.untrustedDestination),
      byDecision(dc.errorPageStatus),
    ],
  },
  requests.keys().forall("request", (rid) =>
    notRedirected(rid).implies(browserIds.forall("actor", (actor) =>
      matchSum(responseTo(rid, actor), {
        Interact: () => bool(false),
        Complete: () => bool(false),
        Redirect: () => bool(false),
        ShowError: arm("page", (page) => page.get("status").eq(int(400)).and(expectedReason(submissions.at(rid), page.get("reason")))),
      })))),
);

const presents = (submitted: SubmittedX, shown: ReturnType<typeof ClientPresentation.make>): BoolX =>
  clientIdentifierTable
    .map(([label, , host]) => submitted.get("client").eq(ClientId.lit(label)).implies(shown.get("host").eq(UriHost.lit(host))))
    .reduce((all, x) => all.and(x))
    .and(matchResult(parseClientIdentifier.call(submitted.get("client")), {
      Ok: arm("identifier", (identifier) => shown.get("port").eq(identifier.get("port"))),
      Err: () => bool(false),
    }))
    .and(matchResult(parseRedirectUri.call(submitted.get("redirectUri")), {
      Ok: arm("destination", (destination) =>
        shown.get("redirectHost").eq(destination.get("host"))
          .and(shown.get("redirectPort").eq(destination.get("port")))
          .and(shown.get("redirectScheme").eq(destination.get("scheme")))
          .and(shown.get("mayReachLocalApp").eq(destination.get("scheme").neq(UriScheme.lit("https")).or(loopbackHosts.contains(destination.get("host")))))),
      Err: () => bool(false),
    }));

const presentedFor = (submitted: SubmittedX, discovered: Parameters<typeof CompletionPage.make>[0]["discovered"]): BoolX =>
  matchOption(discovered, {
    Some: arm("shown", (shown) => discoverable(submitted.get("client")).and(presents(submitted, shown))),
    None: () => registered(submitted.get("client")),
  });

export const discoveredClientPresented = invariant(
  "discoveredClientPresented",
  {
    id: "session/invariant/discovered-client-presented",
    title:
      "文書で登録するクライアントのリクエストのすべての操作の画面と発行の完了の要求は、client_id のホスト名とポート、redirect_uri のホスト名、ポート、スキーム、利用者の端末のアプリに届く可能性を含む。登録済みのクライアントの画面と発行の完了の要求は、これらを含まない",
    basis: [partial(rq.cimdHostnameDisplay, "画面に渡すことだけを扱う。表示は外側の層の要求である。"), byDecision(dc.discoveredClientPresentation)],
  },
  requests.keys().forall("request", (rid) =>
    browserIds.forall("actor", (actor) =>
      matchSum(responseTo(rid, actor), {
        Interact: arm("page", (page) => presentedFor(submissions.at(rid), page.get("discovered"))),
        Complete: arm("completion", (completion) => presentedFor(submissions.at(rid), completion.get("discovered"))),
        Redirect: () => bool(true),
        ShowError: () => bool(true),
      }))),
);

export const documentSupportAnnounced = invariant(
  "documentSupportAnnounced",
  {
    id: "session/invariant/document-support-announced",
    title: "登録済みでないクライアントに、操作を求めるか、コードを発行するなら、メタデータは文書による登録への対応を示す",
    basis: [applies(rq.cimdMetadataSupport), byDecision(dc.clientDocumentSetting)],
  },
  requests.keys().forall("request", (rid) =>
    registered(submissions.at(rid).get("client")).or(notRedirected(rid)).or(providerMetadata.call().get("clientIdMetadataDocumentSupported"))),
);

export const documentClientCodeBound = invariant(
  "documentClientCodeBound",
  {
    id: "session/invariant/document-client-code-bound",
    title:
      "認可コードの出どころは、登録済みの client_id では事前の登録であり、ほかの client_id では文書である。文書で登録するクライアントの認可コードは、開始で文書を受け入れたリクエストに発行したものだけである。この認可コードは、そのリクエストの client_id、redirect_uri、code_challenge に束縛され、code_challenge を必ず持つ",
    basis: [byDecision(dc.documentAtStart), byDecision(dc.documentPublicClientOnly), byDecision(dc.deregisteredClientCodes)],
  },
  codes.keys().forall("codeId", (codeId) => {
    const code = codes.at(codeId);
    return code.get("source").eq(expectedSourceOf(code.get("client"))).and(registered(code.get("client")).or(issuances.exists("issuance", (issuance) => {
      const submitted = submissions.at(issuance.get("request"));
      return issuance.get("code").eq(codeId)
        .and(submitted.get("client").eq(code.get("client")))
        .and(submitted.get("redirectUri").eq(code.get("redirectUri")))
        .and(submitted.get("codeChallenge").eq(code.get("codeChallenge")))
        .and(code.get("codeChallenge").neq(none(CodeChallenge)))
        .and(discoverable(submitted.get("client")))
        .and(admitted(submitted));
    })));
  }),
);

const discoveredClient = ClientId.lit("client_document");

export const reachDocumentRejected = reach(
  "reachDocumentRejected",
  "文書の検証に失敗したリクエストが、リダイレクトを伴わない失敗になる",
  requests.keys().exists("request", (rid) =>
    requests.at(rid).get("state").eq(RequestState.of("Failed", Failure.of("NotRedirected", NoRedirectReason.of("ClientDocumentRejected"))))),
);
export const reachDocumentExchange = reach(
  "reachDocumentExchange",
  "文書で登録したクライアントが、認証情報なしでコードを交換できる",
  grants.exists("grant", (grant) => grant.get("client").eq(discoveredClient)),
);
export const reachDocumentChangedExchange = reach(
  "reachDocumentChangedExchange",
  "同じクライアントの2つのリクエストが異なる redirect_uri の文書で始まり、片方のコードを交換できる",
  grants.exists("grant", (grant) =>
    grant.get("client").eq(discoveredClient)
      .and(requests.keys().exists("request", (rid) =>
        submissions.at(rid).get("client").eq(discoveredClient)
          .and(admitted(submissions.at(rid)))
          .and(submissions.at(rid).get("redirectUri").neq(grant.get("redirectUri")))))),
);
export const reachAttackerDocumentExchange = reach(
  "reachAttackerDocumentExchange",
  "攻撃者が自分の URL に公開した文書で登録したクライアントが、自分に発行されたコードを交換できる",
  attackerGrants.exists("taken", (taken) => tokens.at(taken).get("client").eq(ClientId.lit("attacker_document"))),
);

export const clientDocumentInvariants = [
  documentClientAdmitted, untrustedFailureNotRedirected, registeredDestinationKept, documentFailureScreen, discoveredClientPresented, documentSupportAnnounced, documentClientCodeBound,
] as const;
export const clientDocumentReaches = [reachDocumentRejected, reachDocumentExchange, reachDocumentChangedExchange, reachAttackerDocumentExchange] as const;
