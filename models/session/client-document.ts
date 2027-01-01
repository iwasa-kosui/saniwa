import {
  applies, arm, because, bool, boolT, byDecision, constant, constraint, err, extern1Failing, fn0, fn1, fn2, ifElse, int, intT, matchOption, matchResult, none, ok, optionOf, partial, resultOf, setLit, setOf, some, split, stricter,
} from "../../src/dsl/core.ts";
import type { ConstraintSpec, FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import { issuer, parseServerUri } from "./id-token.ts";
import { supportedGrantTypeNames, supportedResponseTypeNames } from "./parameters.ts";
import { isAddressHost, isHttpLoopbackUri, isLocalhostName, loopbackHosts, parseRedirectUri, registeredClients, registrationFindings } from "./redirect-uri.ts";
import * as rq from "./requirements.ts";
import {
  ApplicationType, ClientAuthentication, ClientDocument, ClientId, ClientIdMetadataDocuments, ClientPresentation, ClientRegistration, DocumentAuthMethod, DocumentCredential, DocumentFailure, DocumentGrantType, DocumentResponse, DocumentResponseType, PathSegment, RedirectUri,
  Scope, UriError, UriFragment, UriParts, UriPath, UriQuery, UriScheme, UriUserinfo,
} from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

const rejectionOnly =
  "文書を拒否することだけを扱う。認可リクエストの中止は discoveredRegistrationOf が扱う。草案は、認可エンドポイントで invalid_client を返す方法を定めないため、利用者に画面を返す。";

export const interpretClientIdentifier = extern1Failing(
  {
    name: "interpretClientIdentifier",
    summary: "client_id を URL として部品に分ける。契約は redirect_uri の解釈と同じである",
    runtime: "std.uri.parse",
    constraint: {
      id: "session/client-identifier/interpret",
      title: "client_id を、redirect_uri と同じ契約で部品に分ける",
      basis: [byDecision(dec.uriParts), byDecision(dec.verbatimUri)],
    },
  },
  param("client", ClientId),
  UriParts,
  UriError,
);

export const parseClientIdentifier = fn1(
  spec("parseClientIdentifier", "client_id を URL として部品に分ける。解釈できなければ失敗を返す"),
  param("client", ClientId),
  resultOf(UriParts, UriError),
  (client) =>
    matchResult(
      interpretClientIdentifier.call(client),
      {
        Ok: arm("parts", (parts) => ok(parts, UriError)),
        Err: arm("failure", (failure) => err(UriParts, failure)),
      },
      {
        id: "session/client-identifier/interpretation",
        title: "URL として解釈できない client_id は、失敗として返す",
        basis: [
          stricter(rq.cimdUrlHttps, "https の URL でも、大文字を含むホスト、パーセントエンコードを含むホスト、末尾がドットのホストは、失敗とする。"),
          byDecision(dec.verbatimUri),
          byDecision(dec.lowercaseSchemeAndHost),
          byDecision(dec.noPercentEncodedHost),
          byDecision(dec.noTrailingDotHost),
          byDecision(dec.httpRequiresHost),
        ],
      },
    ),
);

const dots = [".", "%2e", "%2E"];
const dotSegments = [...dots, ...dots.flatMap((first) => dots.map((second) => `${first}${second}`))];

export const hasDotSegment = fn1(
  spec("hasDotSegment", "パスを / で区切った要素に、. か .. を表すものがあるか判定する。ドットを %2e か %2E で書いた要素も対象にする"),
  param("path", UriPath),
  boolT,
  (path) =>
    split(path, "/", PathSegment).listFold(bool(false), "found", "segment", (found, segment) =>
      found.or(
        constraint(
          {
            id: "session/client-identifier/dot-segment",
            title: "パスの要素が . か .. を表す。ドットは %2e か %2E でもよい",
            basis: [applies(rq.cimdUrlNoDotSegments), byDecision(dec.encodedDotSegments)],
          },
          setLit(PathSegment, ...dotSegments.map((segment) => PathSegment.lit(segment))).contains(segment),
        ),
      )),
);

export const differsFromIssuer = fn1(
  spec("differsFromIssuer", "client_id の部品が、発行者の識別子の部品と異なるか判定する。部品は元の文字列の部分文字列なので、部品がすべて等しければ文字列も等しい"),
  param("parts", UriParts),
  boolT,
  (parts) =>
    constraint(
      {
        id: "session/client-identifier/not-issuer",
        title: "client_id は、自分の発行者の識別子と異なる",
        basis: [
          partial(rq.cimdIdentifierConfusion, "自分の発行者の識別子との比較だけを扱う。"),
          partial(rq.cimdIdentifierConfusionTargets, "自分の発行者の識別子だけを扱う。saniwa は、信頼するほかの認可サーバーとリソースサーバーの識別子を知らない。これらと等しい client_id の文書を使わないことは、外側の層の要求であり、規則では確認していない。"),
          byDecision(dec.verbatimUri),
        ],
      },
      matchResult(parseServerUri.call(issuer), {
        Ok: arm("issuerParts", (issuerParts) => parts.neq(issuerParts)),
        Err: () => bool(false),
      }),
    ),
);

export const clientIdentifierPartsAllowed = fn1(
  spec("clientIdentifierPartsAllowed", "client_id の URL の部品が、クライアントのメタデータ文書の URL の条件をすべて満たすか判定する"),
  param("parts", UriParts),
  boolT,
  (parts) =>
    constraint(
      { id: "session/client-identifier/https", title: "client_id の URL は https である", basis: [applies(rq.cimdUrlHttps)] },
      parts.get("scheme").eq(UriScheme.lit("https")),
    )
      .and(constraint(
        { id: "session/client-identifier/no-userinfo", title: "client_id の URL は userinfo を含まない", basis: [applies(rq.cimdUrlNoUserinfo)] },
        parts.get("userinfo").eq(none(UriUserinfo)),
      ))
      .and(constraint(
        { id: "session/client-identifier/path", title: "client_id の URL は、空でも / でもないパスを持つ", basis: [applies(rq.cimdUrlPath)] },
        setLit(UriPath, UriPath.lit(""), UriPath.lit("/")).contains(parts.get("path")).not(),
      ))
      .and(hasDotSegment.call(parts.get("path")).not())
      .and(constraint(
        {
          id: "session/client-identifier/no-query",
          title: "client_id の URL はクエリを含まない",
          basis: [stricter(rq.cimdUrlNoQuery, "SHOULD NOT を例外なく適用し、クエリを含む client_id を拒否する。")],
        },
        parts.get("query").eq(none(UriQuery)),
      ))
      .and(constraint(
        { id: "session/client-identifier/no-fragment", title: "client_id の URL はフラグメントを含まない", basis: [applies(rq.cimdUrlNoFragment)] },
        parts.get("fragment").eq(none(UriFragment)),
      ))
      .and(differsFromIssuer.call(parts)),
);

export const isClientIdentifierUrl = fn1(
  spec(
    "isClientIdentifierUrl",
    "client_id が、クライアントのメタデータ文書の URL として正しいか判定する。外側の層は、リクエストの client_id を正規化せずに渡す。この規則は、client_id が登録済みかどうかと、文書による登録を使う設定かどうかを判定しない。このため、外側の層は、この規則の結果だけで文書を取得せず、usesMetadataDocument の結果で決める。この規則は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレス (RFC 6890) には接続しない。ホストが IP アドレスの client_id でも、同じ確認を行う。この規則は、client_id を saniwa 自身の発行者の識別子とだけ比べる。外側の層は、信頼するほかの認可サーバーかリソースサーバーの識別子と、文字列として等しい client_id の文書を使わない",
  ),
  param("client", ClientId),
  boolT,
  (client) =>
    matchResult(parseClientIdentifier.call(client), {
      Ok: because(
        {
          id: "session/client-identifier/parts",
          title: "解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない",
          basis: [applies(rq.cimdUrlPort), byDecision(dec.clientIdentifierIsNotEnough), byDecision(dec.documentFetchConditions)],
        },
        arm("parts", (parts) => clientIdentifierPartsAllowed.call(parts)),
      ),
      Err: because(
        {
          id: "session/client-identifier/uninterpretable",
          title: "URL として解釈できない client_id は、クライアントのメタデータ文書の URL ではない",
          basis: [partial(rq.cimdUrlHttps, "URL として解釈できない client_id を拒否することだけを扱う。"), byDecision(dec.verbatimUri)],
        },
        () => bool(false),
      ),
    }),
);

export const clientIdMetadataDocuments = constant("clientIdMetadataDocuments", ClientIdMetadataDocuments, ClientIdMetadataDocuments.of("Enabled"), {
  id: "session/config/client-id-metadata-documents",
  title: "クライアントのメタデータ文書による登録を使うかを、配備ごとに決める",
  basis: [byDecision(dec.clientDocumentSetting)],
});

export const clientDocumentsEnabled = fn0(
  spec("clientDocumentsEnabled", "クライアントのメタデータ文書による登録を使う設定か判定する"),
  boolT,
  () =>
    constraint(
      {
        id: "session/client-document/enabled",
        title: "設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す",
        basis: [applies(rq.cimdMetadataSupport), byDecision(dec.clientDocumentSetting), byDecision(dec.metadataByRule)],
      },
      clientIdMetadataDocuments.eq(ClientIdMetadataDocuments.of("Enabled")),
    ),
);

export const usesMetadataDocument = fn1(
  spec(
    "usesMetadataDocument",
    "クライアントのメタデータ文書で登録内容を決める client_id か判定する。設定 clientIdMetadataDocuments が Enabled で、client_id が登録済みでなく、client_id が文書の URL として正しいときだけ、真を返す。外側の層は、認可リクエストの client_id でこの規則を呼び、真のときだけ、client_id の文字列を変えずに取得先の URL として、文書を取得する。外側の層は、受け取った応答を、認可の開始の操作の document に渡す。この規則が偽のときと、応答を受け取れなかったときは、document に None を渡す。外側の層は、コードの交換では文書を取得しない。取得するときに外側の層が守る条件は、isClientIdentifierUrl、documentReadLimit、documentRegistration の説明に従う",
  ),
  param("client", ClientId),
  boolT,
  (client) =>
    clientDocumentsEnabled.call()
      .and(constraint(
        {
          id: "session/client-document/not-registered",
          title: "登録済みの client_id には、文書を使わない",
          basis: [byDecision(dec.registeredClientFirst)],
        },
        registeredClients.keys().contains(client).not(),
      ))
      .and(isClientIdentifierUrl.call(client)),
);

export const presentationOf = fn2(
  spec("presentationOf", "client_id と redirect_uri の部品から、文書で登録したクライアントの画面に表示する値を作る"),
  param("clientParts", UriParts),
  param("redirectParts", UriParts),
  ClientPresentation,
  (clientParts, redirectParts) =>
    ClientPresentation.make({
      host: clientParts.get("host"),
      port: clientParts.get("port"),
      redirectHost: redirectParts.get("host"),
      redirectPort: redirectParts.get("port"),
      redirectScheme: redirectParts.get("scheme"),
      mayReachLocalApp: constraint(
        {
          id: "session/client-document/non-https-destination",
          title: "redirect_uri のスキームが https でなければ、利用者の端末のアプリに届く可能性があると示す",
          basis: [byDecision(dec.discoveredClientPresentation)],
        },
        redirectParts.get("scheme").neq(UriScheme.lit("https")),
      ).or(constraint(
        {
          id: "session/client-document/loopback-destination",
          title: "redirect_uri のホストが 127.0.0.1、[::1]、localhost か、末尾の要素が localhost の名前なら、スキームによらず、利用者の端末のアプリに届く可能性があると示す",
          basis: [byDecision(dec.discoveredClientPresentation), byDecision(dec.redirectAddressNotation)],
        },
        loopbackHosts.contains(redirectParts.get("host")).or(isLocalhostName.call(redirectParts.get("host"))),
      )),
    }),
);

const uninterpretable: ConstraintSpec = {
  id: "session/client-document/presented-parts",
  title: "画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる",
  basis: [byDecision(dec.discoveredClientPresentation)],
};

export const clientPresentation = fn2(
  spec(
    "clientPresentation",
    "文書で登録するクライアントについて、画面に表示する値を返す。host と port は client_id のホスト名とポートである。redirectHost、redirectPort、redirectScheme は redirect_uri のホスト名、ポート、スキームである。port と redirectPort は、URL に書かれたポートを持ち、URL にポートが書かれていなければ None になる。mayReachLocalApp は、redirect_uri が利用者の端末のアプリに届く可能性があるときに真になる。https 以外のスキームと、ループバックのホストが該当する。名前を解決した結果は調べない。登録済みのクライアントには None を返す。redirect_uri には、受け付けた認可リクエストの値を渡す。組み込むアプリケーションは host を表示する。port が Some なら、組み込むアプリケーションはポートも表示する。redirectPort が Some なら、組み込むアプリケーションは redirect_uri のポートも表示する。mayReachLocalApp が真なら、組み込むアプリケーションは、利用者の端末のアプリに認可コードを送る可能性があることを警告する。組み込むアプリケーションは、発行の完了の要求で確認の画面を表示する場合も、同じように表示する",
  ),
  param("client", ClientId),
  param("redirectUri", RedirectUri),
  optionOf(ClientPresentation),
  (client, redirectUri) =>
    ifElse(
      constraint(
        {
          id: "session/client-document/presented",
          title: "文書で登録するクライアントには、client_id のホスト名とポートと、redirect_uri のホスト名、ポート、スキームを、画面に渡す",
          basis: [partial(rq.cimdHostnameDisplay, "画面に渡すことだけを扱う。表示は外側の層の要求である。"), byDecision(dec.discoveredClientPresentation)],
        },
        usesMetadataDocument.call(client),
      ),
      matchResult(parseClientIdentifier.call(client), {
        Ok: arm("clientParts", (clientParts) =>
          matchResult(parseRedirectUri.call(redirectUri), {
            Ok: arm("redirectParts", (redirectParts) => some(presentationOf.call(clientParts, redirectParts))),
            Err: () => none(ClientPresentation),
          }, uninterpretable)),
        Err: () => none(ClientPresentation),
      }, uninterpretable),
      none(ClientPresentation),
    ),
);

export const maxDocumentBytes = constant("maxDocumentBytes", intT, int(5120), {
  id: "session/client-document/maximum-bytes",
  title: "クライアントのメタデータ文書として読み取る上限を5120バイトとする",
  basis: [
    partial(rq.cimdSizeLimit, "上限の値だけを決める。読み取りを打ち切る処理は、外側の層の要求である。"),
    applies(rq.cimdSizeRecommended),
    byDecision(dec.documentSizeBytes),
  ],
});

export const documentReadLimit = fn0(
  spec(
    "documentReadLimit",
    "クライアントのメタデータ文書として読み取る上限のバイト数を返す。外側の層は、本文がこの大きさを超えたら読み取りを打ち切り、documentRegistration の document に None を渡す",
  ),
  intT,
  () => maxDocumentBytes,
);

export const sharedSecretMethods = constant(
  "sharedSecretMethods",
  setOf(DocumentAuthMethod),
  setLit(DocumentAuthMethod, ...["client_secret_basic", "client_secret_post", "client_secret_jwt"].map((method) => DocumentAuthMethod.lit(method))),
  {
    id: "session/client-document/shared-secret-methods",
    title: "共有の秘密を使う認証の方式は、client_secret_basic、client_secret_post、client_secret_jwt とする",
    basis: [
      partial(rq.cimdSharedSecretMethodsAny, "草案が名前を挙げた3つの方式だけを扱う。ほかの方式が共有の秘密を使うかを、saniwa は名前から判定できない。"),
    ],
  },
);

export const documentGrantTypes = constant(
  "documentGrantTypes",
  setOf(DocumentGrantType),
  setLit(DocumentGrantType, ...supportedGrantTypeNames.map((name) => DocumentGrantType.lit(name))),
  {
    id: "session/client-document/supported-grant-types",
    title: "文書の grant_types のうち対応する値は、トークンエンドポイントが対応する grant_type と同じとする",
    basis: [partial(rq.cimdIntersection, "grant_types の、OP が対応する値だけを決める。"), byDecision(dec.documentValueNames)],
  },
);

export const documentResponseTypes = constant(
  "documentResponseTypes",
  setOf(DocumentResponseType),
  setLit(DocumentResponseType, ...supportedResponseTypeNames.map((name) => DocumentResponseType.lit(name))),
  {
    id: "session/client-document/supported-response-types",
    title: "文書の response_types のうち対応する値は、認可リクエストで対応する response_type と同じとする",
    basis: [partial(rq.cimdIntersection, "response_types の、OP が対応する値だけを決める。"), byDecision(dec.documentValueNames)],
  },
);

export const readDocument = fn1(
  spec("readDocument", "取得した応答から、検証する文書を取り出す。状態コードが 200 でないか、外側の層が文書を読み取れなかったら、失敗を返す"),
  param("response", DocumentResponse),
  resultOf(ClientDocument, DocumentFailure),
  (response) =>
    ifElse(
      constraint(
        {
          id: "session/client-document/status",
          title: "文書の応答の状態コードは 200 である",
          basis: [applies(rq.cimdDocumentStatus), applies(rq.cimdOtherStatus), byDecision(dec.documentGivenByHost), byDecision(dec.documentCheckOrder)],
        },
        response.get("status").eq(int(200)),
      ),
      matchOption(response.get("document"), {
        Some: arm("document", (document) => ok(document, DocumentFailure)),
        None: because(
          {
            id: "session/client-document/readable",
            title: "外側の層が読み取れなかった文書は、受け入れない",
            basis: [byDecision(dec.documentGivenByHost)],
          },
          () => err(ClientDocument, DocumentFailure.of("UnreadableDocument")),
        ),
      }),
      err(ClientDocument, DocumentFailure.of("UnexpectedStatus")),
    ),
);

export const isTemporaryDocumentStatus = fn1(
  spec("isTemporaryDocumentStatus", "文書の応答の状態コードが、再試行で成功する場合がある一時的な失敗を示すか判定する"),
  param("status", intT),
  boolT,
  (status) =>
    constraint(
      {
        id: "session/client-document/temporary-status",
        title: "文書の応答の状態コードが 408、429、500から599のいずれかなら、一時的な失敗とする",
        basis: [byDecision(dec.clientDocumentScreens)],
      },
      status.eq(int(408)).or(status.eq(int(429))).or(status.ge(int(500)).and(status.le(int(599)))),
    ),
);

export const documentIdentityFailure = fn2(
  spec("documentIdentityFailure", "文書の client_id が、リクエストの client_id と文字列として一致しなければ、失敗の理由を返す"),
  param("client", ClientId),
  param("document", ClientDocument),
  optionOf(DocumentFailure),
  (client, document) =>
    ifElse(
      constraint(
        {
          id: "session/client-document/client-id",
          title: "文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する",
          basis: [applies(rq.cimdDocumentClientId), applies(rq.cimdUrlComparison), applies(rq.cimdUrlNotNormalized)],
        },
        document.get("clientId").eq(some(client)),
      ),
      none(DocumentFailure),
      some(DocumentFailure.of("ClientIdMismatch")),
    ),
);

export const documentCredentialFailure = fn1(
  spec("documentCredentialFailure", "文書が共有の秘密か秘密鍵を含むか、jwks と jwks_uri をどちらも含めば、失敗の理由を返す"),
  param("credentials", setOf(DocumentCredential)),
  optionOf(DocumentFailure),
  (credentials) =>
    ifElse(
      constraint(
        {
          id: "session/client-document/no-client-secret",
          title: "文書に client_secret か client_secret_expires_at があれば、受け入れない",
          basis: [applies(rq.cimdNoClientSecret)],
        },
        credentials.contains(DocumentCredential.of("ClientSecret")).or(credentials.contains(DocumentCredential.of("ClientSecretExpiresAt"))),
      ),
      some(DocumentFailure.of("SharedSecretIncluded")),
    ifElse(
      constraint(
        {
          id: "session/client-document/no-private-key",
          title: "文書に秘密鍵があれば、受け入れない",
          basis: [applies(rq.cimdNoPrivateKey)],
        },
        credentials.contains(DocumentCredential.of("PrivateKey")),
      ),
      some(DocumentFailure.of("PrivateKeyIncluded")),
    ifElse(
      constraint(
        {
          id: "session/client-document/one-key-source",
          title: "文書に jwks と jwks_uri がどちらもあれば、受け入れない",
          basis: [applies(rq.cimdOneKeySource)],
        },
        credentials.contains(DocumentCredential.of("Jwks")).and(credentials.contains(DocumentCredential.of("JwksUri"))),
      ),
      some(DocumentFailure.of("BothKeySourcesIncluded")),
      none(DocumentFailure),
    ))),
);

export const singleAuthMethod = fn1(
  spec("singleAuthMethod", "文書の token_endpoint_auth_method の値を集合にする。項目が無ければ空集合を返す"),
  param("document", ClientDocument),
  setOf(DocumentAuthMethod),
  (document) =>
    matchOption(document.get("authMethod"), {
      Some: because(
        {
          id: "session/client-document/single-auth-method",
          title: "token_endpoint_auth_method があれば、その値を、宣言した認証の方式として扱う",
          basis: [
            partial(rq.cimdSharedSecretMethodsAny, "token_endpoint_auth_method の値を、調べる対象に含めることだけを扱う。"),
            partial(rq.cimdAuthMethodListed, "token_endpoint_auth_method の値を取り出すことだけを扱う。"),
          ],
        },
        arm("method", (method) => setLit(DocumentAuthMethod, method)),
      ),
      None: () => setLit(DocumentAuthMethod),
    }),
);

export const declaredAuthMethods = fn1(
  spec(
    "declaredAuthMethods",
    "認証の方式を選ぶ候補を返す。token_endpoint_auth_methods_supported があればその値、無ければ token_endpoint_auth_method の値、どちらも無ければ none とする",
  ),
  param("document", ClientDocument),
  setOf(DocumentAuthMethod),
  (document) =>
    matchOption(document.get("authMethods"), {
      Some: because(
        {
          id: "session/client-document/auth-methods-listed",
          title: "token_endpoint_auth_methods_supported があれば、その値を候補とする",
          basis: [applies(rq.cimdAuthRecognizesList)],
        },
        arm("methods", (methods) => methods),
      ),
      None: () =>
        ifElse(
          constraint(
            {
              id: "session/client-document/auth-method-absent",
              title: "認証の方式を示す項目がどちらも無ければ、none だけを候補とする",
              basis: [applies(rq.cimdAuthNoneAssumed), applies(rq.cimdAuthNoDefault)],
            },
            document.get("authMethod").eq(none(DocumentAuthMethod)),
          ),
          setLit(DocumentAuthMethod, DocumentAuthMethod.lit("none")),
          singleAuthMethod.call(document),
        ),
    }),
);

export const singleAuthMethodListed = fn1(
  spec("singleAuthMethodListed", "認証の方式を示す項目が2つともあるとき、token_endpoint_auth_method の値が token_endpoint_auth_methods_supported に含まれるか判定する"),
  param("document", ClientDocument),
  boolT,
  (document) =>
    constraint(
      {
        id: "session/client-document/auth-method-listed",
        title: "認証の方式を示す項目が2つともあれば、token_endpoint_auth_method の値は token_endpoint_auth_methods_supported に含まれる",
        basis: [applies(rq.cimdAuthMethodListed)],
      },
      matchOption(document.get("authMethods"), {
        Some: arm("methods", (methods) => singleAuthMethod.call(document).forall("method", (method) => methods.contains(method))),
        None: () => bool(true),
      }),
    ),
);

export const documentAuthenticationFailure = fn1(
  spec("documentAuthenticationFailure", "文書が共有の秘密を使う認証の方式を宣言するか、2つの項目が食い違うか、none を選べなければ、失敗の理由を返す"),
  param("document", ClientDocument),
  optionOf(DocumentFailure),
  (document) =>
    ifElse(
      constraint(
        {
          id: "session/client-document/no-shared-secret-method",
          title: "文書が共有の秘密を使う認証の方式を1つでも宣言すれば、受け入れない",
          basis: [partial(rq.cimdSharedSecretMethodsAny, "草案が名前を挙げた3つの方式だけを扱う。")],
        },
        sharedSecretMethods.exists("method", (method) => declaredAuthMethods.call(document).union(singleAuthMethod.call(document)).contains(method)),
      ),
      some(DocumentFailure.of("SharedSecretMethod")),
    ifElse(
      singleAuthMethodListed.call(document),
      ifElse(
        constraint(
          {
            id: "session/client-document/none-selectable",
            title: "文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない",
            basis: [
              applies(rq.cimdAuthSelectSupported),
              applies(rq.cimdAuthIgnoreUnsupported),
              partial(rq.cimdAuthUnsupported, rejectionOnly),
              byDecision(dec.documentPublicClientOnly),
            ],
          },
          declaredAuthMethods.call(document).contains(DocumentAuthMethod.lit("none")),
        ),
        none(DocumentFailure),
        some(DocumentFailure.of("NoSupportedMethod")),
      ),
      some(DocumentFailure.of("MethodNotListed")),
    )),
);

const absentTypes = (id: string, title: string, requirement: Parameters<typeof applies>[0]): ConstraintSpec => ({ id, title, basis: [applies(requirement)] });

export const declaredGrantTypes = fn1(
  spec("declaredGrantTypes", "文書の grant_types を返す。項目が無ければ authorization_code だけとする"),
  param("document", ClientDocument),
  setOf(DocumentGrantType),
  (document) =>
    matchOption(document.get("grantTypes"), {
      Some: arm("declared", (declared) => declared),
      None: because(
        absentTypes("session/client-document/grant-types-default", "文書に grant_types が無ければ、authorization_code だけを使うものとする", rq.rfc7591GrantTypesDefault),
        () => setLit(DocumentGrantType, DocumentGrantType.lit("authorization_code")),
      ),
    }),
);

export const declaredResponseTypes = fn1(
  spec("declaredResponseTypes", "文書の response_types を返す。項目が無ければ code だけとする"),
  param("document", ClientDocument),
  setOf(DocumentResponseType),
  (document) =>
    matchOption(document.get("responseTypes"), {
      Some: arm("declared", (declared) => declared),
      None: because(
        absentTypes("session/client-document/response-types-default", "文書に response_types が無ければ、code だけを使うものとする", rq.rfc7591ResponseTypesDefault),
        () => setLit(DocumentResponseType, DocumentResponseType.lit("code")),
      ),
    }),
);

export const supportsDeclaredGrantType = fn1(
  spec("supportsDeclaredGrantType", "文書の grant_types に、OP が対応する値があるか判定する"),
  param("document", ClientDocument),
  boolT,
  (document) =>
    constraint(
      {
        id: "session/client-document/grant-types",
        title: "文書の grant_types は、OP が対応する値を1つ以上含む",
        basis: [
          partial(rq.cimdIntersection, "grant_types の共通部分が空かどうかだけを扱う。"),
          partial(rq.cimdEmptyIntersection, `grant_types だけを扱う。${rejectionOnly}`),
        ],
      },
      declaredGrantTypes.call(document).exists("grantType", (grantType) => documentGrantTypes.contains(grantType)),
    ),
);

export const supportsDeclaredResponseType = fn1(
  spec("supportsDeclaredResponseType", "文書の response_types に、OP が対応する値があるか判定する"),
  param("document", ClientDocument),
  boolT,
  (document) =>
    constraint(
      {
        id: "session/client-document/response-types",
        title: "文書の response_types は、OP が対応する値を1つ以上含む",
        basis: [
          partial(rq.cimdIntersection, "response_types の共通部分が空かどうかだけを扱う。"),
          partial(rq.cimdEmptyIntersection, `response_types だけを扱う。${rejectionOnly}`),
        ],
      },
      declaredResponseTypes.call(document).exists("responseType", (responseType) => documentResponseTypes.contains(responseType)),
    ),
);

export const documentFlowFailure = fn1(
  spec("documentFlowFailure", "文書の grant_types か response_types に、OP が対応する値が1つも無ければ、失敗の理由を返す"),
  param("document", ClientDocument),
  optionOf(DocumentFailure),
  (document) =>
    ifElse(
      supportsDeclaredGrantType.call(document),
      ifElse(supportsDeclaredResponseType.call(document), none(DocumentFailure), some(DocumentFailure.of("NoSupportedResponseType"))),
      some(DocumentFailure.of("NoSupportedGrantType")),
    ),
);

export const isAmbiguousAddressUri = fn1(
  spec("isAmbiguousAddressUri", "redirect_uri が https で、ホストが 127.0.0.1 と [::1] 以外の IP アドレスの表記か判定する"),
  param("uri", RedirectUri),
  boolT,
  (uri) =>
    matchResult(
      parseRedirectUri.call(uri),
      {
        Ok: arm("parts", (parts) =>
          constraint(
            {
              id: "session/client-document/redirect-address",
              title: "文書の https の redirect_uri のホストは、127.0.0.1 と [::1] を除き、IP アドレスの表記でない",
              basis: [byDecision(dec.redirectAddressNotation)],
            },
            parts.get("scheme").eq(UriScheme.lit("https"))
              .and(isAddressHost.call(parts.get("host")))
              .and(loopbackHosts.contains(parts.get("host")).not()),
          )),
        Err: () => bool(false),
      },
      {
        id: "session/client-document/redirect-address-uninterpretable",
        title: "解釈できない redirect_uri は、登録時の規則が拒否する",
        basis: [byDecision(dec.documentCheckOrder)],
      },
    ),
);

export const documentAddressFailure = fn1(
  spec("documentAddressFailure", "文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記があれば、失敗の理由を返す"),
  param("document", ClientDocument),
  optionOf(DocumentFailure),
  (document) =>
    ifElse(
      constraint(
        {
          id: "session/client-document/redirect-addresses",
          title: "文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記が1つでもあれば、受け入れない",
          basis: [byDecision(dec.redirectAddressNotation)],
        },
        document.get("redirectUris").exists("uri", (uri) => isAmbiguousAddressUri.call(uri)),
      ),
      some(DocumentFailure.of("AmbiguousRedirectAddress")),
      none(DocumentFailure),
    ),
);

const firstFailure: ConstraintSpec = {
  id: "session/client-document/check-order",
  title: "文書の検証は順に行い、最初に見つけた失敗を返す",
  basis: [byDecision(dec.documentCheckOrder)],
};

export const documentFailureOf = fn2(
  spec("documentFailureOf", "文書の client_id、秘密と鍵、認証の方式、グラントと応答の種類、redirect_uri の IP アドレスの表記を順に調べ、最初に見つけた失敗の理由を返す"),
  param("client", ClientId),
  param("document", ClientDocument),
  optionOf(DocumentFailure),
  (client, document) =>
    matchOption(documentIdentityFailure.call(client, document), {
      Some: arm("identity", (identity) => some(identity)),
      None: () =>
        matchOption(documentCredentialFailure.call(document.get("credentials")), {
          Some: arm("credential", (credential) => some(credential)),
          None: () =>
            matchOption(documentAuthenticationFailure.call(document), {
              Some: arm("authentication", (authentication) => some(authentication)),
              None: () =>
                matchOption(documentFlowFailure.call(document), {
                  Some: arm("flow", (flow) => some(flow)),
                  None: () => documentAddressFailure.call(document),
                }, firstFailure),
            }, firstFailure),
        }, firstFailure),
    }, firstFailure),
);

export const documentApplicationType = fn1(
  spec("documentApplicationType", "文書で登録するクライアントの種別を決める。application_type があればその値、無ければ redirect_uri から決める"),
  param("document", ClientDocument),
  ApplicationType,
  (document) =>
    matchOption(document.get("applicationType"), {
      Some: arm("declared", (declared) => declared),
      None: () =>
        ifElse(
          constraint(
            {
              id: "session/client-document/application-type",
              title: "文書に application_type が無く、http のループバックの redirect_uri があれば、ネイティブクライアントとする",
              basis: [byDecision(dec.documentApplicationTypeInferred)],
            },
            document.get("redirectUris").exists("uri", (uri) => isHttpLoopbackUri.call(uri)),
          ),
          ApplicationType.of("Native"),
          ApplicationType.of("Web"),
        ),
    }),
);

export const documentClientScopes = constant("documentClientScopes", setOf(Scope), setLit(Scope, Scope.of("Openid")), {
  id: "session/client-document/scopes",
  title: "文書で登録するクライアントに許可する scope は openid だけとし、文書の scope の値は使わない",
  basis: [applies(rq.rfcScopeByClient), applies(rq.rfc9700MinimumPrivilege), byDecision(dec.documentScopeBySetting)],
});

export const documentClientScopesAllowed = fn1(
  spec("documentClientScopesAllowed", "設定で渡す、文書で登録するクライアントの scope が、openid を含むか判定する"),
  param("scopes", setOf(Scope)),
  boolT,
  (scopes) =>
    constraint(
      {
        id: "session/config/document-client-scopes",
        title: "文書で登録するクライアントに許可する scope は openid を含む",
        basis: [byDecision(dec.documentScopeBySetting), byDecision(dec.openidOnly), byDecision(dec.configChecked)],
      },
      scopes.contains(Scope.of("Openid")),
    ),
);

export const registrationOfDocument = fn1(
  spec("registrationOfDocument", "文書から、公開クライアントの登録内容を作る。scope には、文書の値を使わず documentClientScopes を入れる"),
  param("document", ClientDocument),
  ClientRegistration,
  (document) =>
    ClientRegistration.make({
      applicationType: some(documentApplicationType.call(document)),
      redirectUris: document.get("redirectUris"),
      authentication: ClientAuthentication.of("NoAuthentication"),
      scopes: documentClientScopes,
    }),
);

export const acceptedRegistration = fn1(
  spec("acceptedRegistration", "登録内容が登録時の規則に適合すれば返す。反する規則があれば、その規則を失敗の理由に含めて返す"),
  param("registration", ClientRegistration),
  resultOf(ClientRegistration, DocumentFailure),
  (registration) =>
    ifElse(
      constraint(
        {
          id: "session/client-document/registration",
          title: "文書から作った登録内容は、登録時の規則に適合する",
          basis: [
            partial(rq.cimdRedirectRegistration, "文書が redirect_uri を1つ以上持つことだけを扱う。認可リクエストの redirect_uri と登録内容の照合は checkDestination が扱う。"),
            byDecision(dec.documentCheckOrder),
          ],
        },
        registrationFindings.call(registration).get("violations").size().eq(int(0)),
      ),
      ok(registration, DocumentFailure),
      err(ClientRegistration, DocumentFailure.of("RegistrationRejected", registrationFindings.call(registration).get("violations"))),
    ),
);

export const documentRegistration = fn2(
  spec(
    "documentRegistration",
    "取得したクライアントのメタデータ文書を検証し、登録内容を返す。client には、リクエストの client_id を渡す。client が isClientIdentifierUrl の条件を満たさなければ、文書の内容によらず失敗を返す。外側の層は、client_id の文字列を変えずに取得先の URL とし、リダイレクトを追従せず、受け取った状態コードを status に渡す。外側の層は、本文を JSON のオブジェクトとして読めないか、本文が documentReadLimit を超えるか、ClientDocument に写す項目の型か形式が合わなければ、document に None を渡す。形式に合わない項目を、項目が無いものとして渡してはならない。認証の方式、grant_types、response_types の値は、OP が対応しない値、長い値、ASCII でない値も、除かずにそのまま渡す。空の文字列は値の名前にならないため、形式に合わない値とする。文書に無い項目は、None か空集合で渡す。credentials には、文書にある client_secret、client_secret_expires_at、jwks、jwks_uri を、値によらずすべて入れ、jwks の鍵が秘密鍵か共通鍵の成分を含めば PrivateKey も入れる。応答を受け取れなかったときは、この規則を呼ばない。失敗の理由は、ログと調査に使い、利用者の画面に表示しない",
  ),
  param("client", ClientId),
  param("response", DocumentResponse),
  resultOf(ClientRegistration, DocumentFailure),
  (client, response) =>
    ifElse(
      isClientIdentifierUrl.call(client),
      matchResult(readDocument.call(response), {
        Ok: arm("document", (document) =>
          matchOption(documentFailureOf.call(client, document), {
            Some: arm("failure", (failure) => err(ClientRegistration, failure)),
            None: () => acceptedRegistration.call(registrationOfDocument.call(document)),
          })),
        Err: arm("unusable", (unusable) => err(ClientRegistration, unusable)),
      }),
      err(ClientRegistration, DocumentFailure.of("InvalidClientIdentifier")),
    ),
);

export const clientDocumentConsts = [clientIdMetadataDocuments, maxDocumentBytes, sharedSecretMethods, documentGrantTypes, documentResponseTypes, documentClientScopes] as const;

export const clientDocumentFns = [
  parseClientIdentifier,
  hasDotSegment,
  differsFromIssuer,
  clientIdentifierPartsAllowed,
  isClientIdentifierUrl,
  clientDocumentsEnabled,
  usesMetadataDocument,
  presentationOf,
  clientPresentation,
  documentReadLimit,
  readDocument,
  isTemporaryDocumentStatus,
  documentIdentityFailure,
  documentCredentialFailure,
  singleAuthMethod,
  declaredAuthMethods,
  singleAuthMethodListed,
  documentAuthenticationFailure,
  declaredGrantTypes,
  declaredResponseTypes,
  supportsDeclaredGrantType,
  supportsDeclaredResponseType,
  documentFlowFailure,
  isAmbiguousAddressUri,
  documentAddressFailure,
  documentFailureOf,
  documentApplicationType,
  documentClientScopesAllowed,
  registrationOfDocument,
  acceptedRegistration,
  documentRegistration,
] as const;

export const clientDocumentPublicFns = [isClientIdentifierUrl, usesMetadataDocument, clientPresentation, documentReadLimit, documentRegistration] as const;
