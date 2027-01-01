import { applies, arm, bool, byDecision, int, invariant, matchOption, matchResult, matchSum, none, partial, reach, some } from "../../src/dsl/core.ts";
import { clientIdentifierTable } from "./abstractions.ts";
import { discoverable } from "./client-document-samples.ts";
import * as dc from "./decisions.ts";
import { providerMetadata } from "./http.ts";
import { allowedByRegistration, isHttpLoopback, partsEqualExceptPort, withParts } from "./invariants.ts";
import { loopbackHosts, parseRedirectUri, registeredClients } from "./redirect-uri.ts";
import * as rq from "./requirements.ts";
import { authorizationResponse } from "./response.ts";
import {
  ApplicationType, AuthorizationCode, AuthorizationResponseInput, ClientDocument, ClientId, ClientPresentation, CodeChallenge, DocumentAuthMethod, DocumentCredential, DocumentGrantType,
  DocumentResponseType, Failure, NoRedirectReason, PageReason, Refusal, RequestId, RequestState, StartParams, UriHost, UriScheme,
} from "./types.ts";
import { attackerGrants, browserIds, clock, codes, contextOf, grants, issuances, requests, submissions, tokens } from "./world.ts";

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
        Ok: arm("listedParts", (listedParts) => listedParts.get("scheme").eq(UriScheme.lit("https")).or(nativeDocument(document).and(isHttpLoopback(listedParts)))),
        Err: () => bool(false),
      })),
  );

const documentAcceptable = (submitted: SubmittedX): BoolX =>
  withDocument(submitted, (document) =>
    document.get("clientId").eq(some(submitted.get("client")))
      .and(withoutSecrets(document))
      .and(publicClientSelectable(document))
      .and(withoutSharedSecretMethods(document))
      .and(codeFlowDeclared(document))
      .and(secureRedirectUris(document)));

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

export const documentClientAdmitted = invariant(
  "documentClientAdmitted",
  {
    id: "session/invariant/document-client-admitted",
    title:
      "文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行するか、エラーをリダイレクトで返す。ほかの場合は、リダイレクトを伴わない失敗になる",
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
    ],
  },
  requests.keys().forall("request", (rid) =>
    discoverable(submissions.at(rid).get("client")).implies(notRedirected(rid).eq(admitted(submissions.at(rid)).not()))),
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

const expectedReason = (submitted: SubmittedX, reason: ReturnType<typeof PageReason.of>): BoolX => {
  const discovered = discoverable(submitted.get("client"));
  const isReason = (name: Parameters<typeof PageReason.of>[0]) => reason.eq(PageReason.of(name));
  const unfetched = matchOption(submitted.get("document"), { Some: () => bool(false), None: () => bool(true) });
  return isReason("UnknownClient").eq(registered(submitted.get("client")).or(discovered).not())
    .and(isReason("ClientDocumentUnavailable").eq(discovered.and(unfetched)))
    .and(isReason("ClientDocumentRejected").eq(discovered.and(unfetched.not()).and(documentAcceptable(submitted).not())))
    .and(isReason("MismatchedRedirectUri").eq(registered(submitted.get("client")).or(discovered.and(documentAcceptable(submitted)))));
};

const responseTo = (rid: RequestX, actor: Parameters<typeof contextOf>[0]) =>
  authorizationResponse.call(AuthorizationResponseInput.make({
    request: some(requests.at(rid)), presented: some(requests.at(rid).get("binding")), context: contextOf(actor), now: clock, issued: none(AuthorizationCode), refusal: none(Refusal),
  }));

export const documentFailureScreen = invariant(
  "documentFailureScreen",
  {
    id: "session/invariant/document-failure-screen",
    title:
      "リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無い場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、どちらの方法でも登録できない client_id の場合で異なる",
    basis: [applies(rq.cimdNoRedirectOnFailure), byDecision(dc.clientDocumentScreens), byDecision(dc.errorPageStatus)],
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
    .and(matchResult(parseRedirectUri.call(submitted.get("redirectUri")), {
      Ok: arm("destination", (destination) =>
        shown.get("redirectHost").eq(destination.get("host"))
          .and(shown.get("redirectScheme").eq(destination.get("scheme")))
          .and(shown.get("loopback").eq(loopbackHosts.contains(destination.get("host"))))),
      Err: () => bool(false),
    }));

export const discoveredClientPresented = invariant(
  "discoveredClientPresented",
  {
    id: "session/invariant/discovered-client-presented",
    title:
      "文書で登録するクライアントのリクエストのすべての操作の画面は、client_id のホスト名、redirect_uri のホスト名とスキーム、ループバックかどうかを含む。登録済みのクライアントの画面は、これらを含まない",
    basis: [partial(rq.cimdHostnameDisplay, "画面に渡すことだけを扱う。表示は外側の層の要求である。"), byDecision(dc.discoveredClientPresentation)],
  },
  requests.keys().forall("request", (rid) =>
    browserIds.forall("actor", (actor) =>
      matchSum(responseTo(rid, actor), {
        Interact: arm("page", (page) =>
          matchOption(page.get("discovered"), {
            Some: arm("shown", (shown) => discoverable(submissions.at(rid).get("client")).and(presents(submissions.at(rid), shown))),
            None: () => registered(submissions.at(rid).get("client")),
          })),
        Complete: () => bool(true),
        Redirect: () => bool(true),
        ShowError: () => bool(true),
      }))),
);

export const documentSupportAnnounced = invariant(
  "documentSupportAnnounced",
  {
    id: "session/invariant/document-support-announced",
    title: "登録済みでないクライアントに、操作を求めるか、コードを発行するか、エラーをリダイレクトで返すなら、メタデータは文書による登録への対応を示す",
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
      "文書で登録するクライアントの認可コードは、開始で文書を受け入れたリクエストに発行したものだけである。認可コードは、そのリクエストの client_id、redirect_uri、code_challenge に束縛され、code_challenge を必ず持つ",
    basis: [byDecision(dc.documentAtStart), byDecision(dc.documentPublicClientOnly)],
  },
  codes.keys().forall("codeId", (codeId) => {
    const code = codes.at(codeId);
    return registered(code.get("client")).or(issuances.exists("issuance", (issuance) => {
      const submitted = submissions.at(issuance.get("request"));
      return issuance.get("code").eq(codeId)
        .and(submitted.get("client").eq(code.get("client")))
        .and(submitted.get("redirectUri").eq(code.get("redirectUri")))
        .and(submitted.get("codeChallenge").eq(code.get("codeChallenge")))
        .and(code.get("codeChallenge").neq(none(CodeChallenge)))
        .and(discoverable(submitted.get("client")))
        .and(admitted(submitted));
    }));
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
  documentClientAdmitted, registeredDestinationKept, documentFailureScreen, discoveredClientPresented, documentSupportAnnounced, documentClientCodeBound,
] as const;
export const clientDocumentReaches = [reachDocumentRejected, reachDocumentExchange, reachDocumentChangedExchange, reachAttackerDocumentExchange] as const;
