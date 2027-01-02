import { defineDecision } from "../../src/dsl/core.ts";
import {
  coreHint,
  coreAcrValuesMti,
  coreAcrValuesVoluntary,
  coreIdTokenAcr,
  coreIdTokenAcrRegisteredName,
  discoveryAcrValuesSupported,
  rfc9470AcrNecessary,
  rfc9470MetadataSignal,
  coreRedirectUriAlternateScheme,
  coreRedirectUriHttpConfidential,
  coreRedirectUriNativeHttp,
  dcrNativeSchemes,
  dcrWebHttps,
  coreMaxAge,
  corePromptConsentCannot,
  corePromptDisplayConsent,
  corePromptDisplaySelectAccount,
  corePromptLoginCannot,
  corePromptSelectAccountCannot,
  corePromptUnknownValue,
  registrationCreate,
  rfc8252ClaimedHttpsPrefer,
  rfc8252LocalhostDiscouraged,
  rfc8252LoopbackPort,
  rfc9700NoHttpRedirect,
  rfc9700PortException,
  rfc9700RedirectExact,
  rfcAccessDenied,
  rfcCodeExpire,
  rfcCodeLifetime,
  rfcRepeatedAuthorization,
  rfc3986HostCaseInsensitive,
  rfc3986HostLowercase,
  rfc3986SchemeLowercase,
  rfc3986SimpleStringCodepoint,
  rfc3986SimpleStringIdentical,
  rfc3986UserinfoDeprecated,
  rfc8252LoopbackExactExceptPort,
  rfc9110UserinfoDeprecated,
  rfc9110UserinfoRecipient,
  rfc9110UserinfoSender,
  rfcRedirectTls,
  pkceMissingChallenge,
  rfc9700ConfidentialPkce,
  rfc9700PublicPkce,
  coreTokenRequestClientAuth,
  rfc8252NativeRegistered,
  rfc8252NoSharedSecret,
  rfc8252RecordClientType,
  rfcBodyCredentials,
  rfcCodeRevoke,
  rfcPublicAuthNotRelied,
  coreIdTokenAuthTime,
  coreIdTokenExp,
  coreIdTokenIssUrl,
  coreIdTokenNonce,
  coreMaxAgeAuthTime,
  coreScopeOpenid,
  coreScopeUnknownIgnored,
  coreTokenValidationOidcRequest,
  pkceMethodDefault,
  pkceUnsupportedTransform,
  rfcParameterOnce,
  rfcInvalidRequest,
  rfc9207Iss,
  rfc9207MetadataSupport,
  rfcRedirectErrorInform,
  rfcInvalidClient401Must,
  rfcInvalidClient401May,
  rfcInvalidClientChallenge,
  rfcInvalidClient,
  rfcTokenInvalidRequest,
  rfc9700PkceDowngrade,
  rfcTokenScope,
  rfcScopeMayIgnore,
  rfcScopeByClient,
  discoveryRequestUriDefault,
  rfc9110Ok,
  rfcPasswordBruteForce,
  rfcCredentialGuessing,
  rfcAccessTokenConfidential,
  rfc9700NoPlaintext,
  rfcCredentialProbability,
  bearerLifetimeLimited,
  bearerShortLived,
  coreAccessTokenLifetime,
  coreUserInfoOmit,
  coreUserInfoSub,
  coreScopeProfile,
  coreScopeEmail,
  coreScopePhone,
  discoveryClaimsSupported,
  bearerNoUrl,
  bearerForm,
  rfc9700AttackerTypes,
  rfc9700WebAttacker,
  rfc9700ResponseLeak,
  rfc9700TokenLeak,
  rfc9700InjectionLimit,
  rfc9700StolenCode,
  rfc9700MinimumPrivilege,
  cimdAbortOnFailure,
  cimdAuthIgnoreUnsupported,
  cimdAuthMethodListed,
  cimdAuthRejectCredentials,
  cimdAuthSelectSupported,
  cimdAuthUnsupported,
  cimdDocumentFetchedUrl,
  cimdHostnameDisplay,
  cimdIdentifierConfusion,
  cimdLoopbackFetchProduction,
  cimdMetadataSupport,
  cimdNoRedirectFollowing,
  cimdNoRedirectOnFailure,
  cimdOtherStatus,
  cimdSharedSecretMethodsAny,
  cimdSizeLimit,
  cimdSizeRecommended,
  cimdSpecialUseAddresses,
  cimdTokenEndpointFailure,
  cimdUrlNoDotSegments,
  rfc9700AuthenticateBeforeRedirect,
  rfc9700InformUntrusted,
  rfc9700RedirectPrecautions,
  rfc9700RedirectTrustedOnly,
  dcrApplicationTypeDefault,
  rfc7591UnknownIgnored,
  rfc6265SessionFixation,
} from "./requirements.ts";
import { corsOutsideGeneratedCode } from "./cors-decisions.ts";

export const operationOrder = defineDecision({
  id: "saniwa/operation/order",
  title: "操作の順序",
  reason:
    "操作の順序は create、select_account、login、consent とする。確認した節 (Core 3.1.2.1 から 3.1.2.3 と prompt=create の仕様) に順序の規定が見当たらないため、saniwa が決めた。",
  relates: [registrationCreate, corePromptDisplaySelectAccount, corePromptDisplayConsent],
});

export const noCustomScheme = defineDecision({
  id: "saniwa/redirect-uri/no-custom-scheme",
  title: "web クライアントには独自スキームの redirect_uri を許さない",
  reason:
    "web クライアントが独自スキームの redirect_uri を登録することを禁じる要求は、取得した要求に無い。OpenID Connect Core 1.0 の 3.1.2.1 は別のスキームの使用を MAY で許し、OpenID Connect Dynamic Client Registration 1.0 の 2 は Implicit Grant を使う web クライアントに https だけを求める。独自スキームは端末上のアプリへ制御を戻すための仕組みであり、web クライアントは https のエンドポイントを使える。saniwa は、web クライアントには https だけを許し、独自スキームはネイティブクライアントにだけ許すと決めた。",
  relates: [coreRedirectUriAlternateScheme, dcrWebHttps, rfcRedirectTls],
});

export const followRfc9700Http = defineDecision({
  id: "saniwa/redirect-uri/http-follow-rfc9700",
  title: "http の redirect_uri は、より厳しい RFC 9700 に従って許さない",
  reason:
    "OpenID Connect Core 1.0 の 3.1.2.1 は、機密クライアントに、OP が許せば http の redirect_uri を MAY で認める。RFC 9700 の 2.6 は、ネイティブクライアントのループバックを除いて、http スキームの redirect_uri を許すことを MUST NOT で禁じる。2つは食い違う。saniwa は、より厳しい RFC 9700 に従い、機密クライアントにも http を許さない。",
  relates: [coreRedirectUriHttpConfidential, rfc9700NoHttpRedirect],
});

export const nativeAllowsHttps = defineDecision({
  id: "saniwa/redirect-uri/native-allows-https",
  title: "ネイティブクライアントにも https の redirect_uri を許す",
  reason:
    "OpenID Connect Dynamic Client Registration 1.0 の 2 は、ネイティブクライアントが登録できる redirect_uri を、独自スキームか http のループバックと書き、https を含まない。RFC 8252 の 7.2 は、claimed https スキームの URI を、可能なら他の方法より使うことを勧める。この食い違いについて、saniwa は、https の redirect_uri をネイティブクライアントにも許すと決めた。",
  relates: [dcrNativeSchemes, rfc8252ClaimedHttpsPrefer],
});

export const localhostPortException = defineDecision({
  id: "saniwa/redirect-uri/localhost-port-exception",
  title: "localhost にもポート番号の例外を適用する",
  reason:
    "RFC 9700 の 2.1 と 4.1.3 は、ポート番号を無視してよい対象を localhost の URI と書き、RFC 8252 の 7.3 は、任意のポートを許す対象を loopback IP の redirect URI と書く。saniwa は、この2つを合わせて、ネイティブクライアントの http の redirect_uri で、ホストが loopback の IP リテラル (127.0.0.1、[::1]) か localhost のどれかであるものに、ポート番号の例外を適用すると読む。ポートの有無の違いも、ポートの違いとして扱う。スキームを限る理由は、ポートの例外を http のループバックだけに適用する判断が扱う。",
  relates: [rfc9700RedirectExact, rfc9700PortException, rfc8252LoopbackPort, rfc8252LocalhostDiscouraged],
});

export const localhostWarned = defineDecision({
  id: "saniwa/redirect-uri/localhost-allowed-with-warning",
  title: "ネイティブクライアントの localhost を許し、警告として集める",
  reason:
    "RFC 8252 の 8.3 は localhost の使用を NOT RECOMMENDED とし、OpenID Connect Core 1.0 の 3.1.2.1 と OpenID Connect Dynamic Client Registration 1.0 の 2 は localhost を明示的に認める。推奨しないが認められているため、saniwa は登録を拒否せず、違反と区別した警告として集める。",
  relates: [rfc8252LocalhostDiscouraged, coreRedirectUriNativeHttp, dcrNativeSchemes],
});

export const noUserinfo = defineDecision({
  id: "saniwa/redirect-uri/no-userinfo",
  title: "userinfo を含む redirect_uri を許さない",
  reason:
    "userinfo (user:password@ の部分) を含む URI は、ホストを読み誤らせるために使える (例は http://127.0.0.1@attacker.example/ で、ホストは attacker.example になる)。RFC 3986 の 3.2.1 と RFC 9110 の 4.2.4 は、userinfo の user:password の形式を deprecated とする。RFC 9110 の 4.2.4 は、http と https の URI を生成する送信者に userinfo を MUST NOT で禁じ、受信者に userinfo の存在を誤りとして扱うことを SHOULD で求める。送信者への禁止は OP に課す要求ではないが、受信者への要求は、OP が redirect_uri を受け取る立場に当てはまる。saniwa は、登録時に userinfo を含む URI を拒否し、照合では userinfo を含む URI を一致とみなさない。",
  relates: [rfc3986UserinfoDeprecated, rfc9110UserinfoDeprecated, rfc9110UserinfoSender, rfc9110UserinfoRecipient],
});

export const verbatimUri = defineDecision({
  id: "saniwa/redirect-uri/verbatim-text",
  title: "redirect_uri を正規化せず、元の文字列の部分文字列に分ける",
  reason:
    "RFC 3986 の 6.2.1 は、2つの URI が文字列として同一なら同等と結論してよいとし、文字ごとの比較をコードポイントごとに行うよう勧める。逆に、文字列が異なる URI が同等かは、正規化の規則に依存する。URI を部品に分けて比べるとき、正規化 (大文字小文字、パーセントエンコード、既定のポートの省略、パスのドットの除去、IP の別表記の統一) を行うと、元の文字列が異なる URI が同じ部品になり、完全一致の規則が崩れる。saniwa は正規化せず、各部品を元の文字列の部分文字列とし、部品を組み立て直すと元の文字列に戻るものとする。構文に合う URI は、パスの無い URI、既定のポートを明示した URI、クエリにアポストロフィを含む URI も含めて、解釈できる。別の表記の URI は、別の文字列として一致しない。",
  relates: [rfc3986SimpleStringIdentical, rfc3986SimpleStringCodepoint],
});

export const lowercaseSchemeAndHost = defineDecision({
  id: "saniwa/redirect-uri/lowercase-scheme-and-host",
  title: "大文字を含むスキームとホストの redirect_uri を登録で拒否する",
  reason:
    "RFC 3986 は、スキームとホストが大文字小文字を区別せず、正規形は小文字で、生成する側は小文字を使うべきだとする。照合は文字列で行うため、大文字を含む表記は、同じ送り先を指す小文字の表記と一致しない。saniwa は大文字を小文字に正規化しない。大文字を含む表記を登録できると、同じ送り先を指す2つの登録が別の値として並び、一致しない要求が登録済みのクライアントから出る。このため、スキームかホストに ASCII の大文字を含む URI は、登録で拒否する。パスとクエリと userinfo の大文字は対象にしない。ホストのパーセントエンコードは、別の判断が拒否する。構文として正しい URI の解釈の失敗とは別の失敗の種類として返し、後続の規則は小文字のスキームとホストだけを比べればよいものとする。",
  relates: [rfc3986SchemeLowercase, rfc3986HostCaseInsensitive, rfc3986HostLowercase],
});

export const noPercentEncodedHost = defineDecision({
  id: "saniwa/redirect-uri/no-percent-encoded-host",
  title: "ホストにパーセントエンコードを含む redirect_uri を、すべてのスキームで拒否する",
  reason:
    "ホストのパーセントエンコードは、RFC 3986 の構文では登録名の一部として正しい。しかしブラウザは、復号した名前に接続する。https://%6Cocalhost:8443/callback は、文字列として localhost と異なるため localhost の警告が出ず、https://%43lient.example/callback は、大文字を拒否する規則を回避する。saniwa は復号も正規化もしないため、文字列の比較では、復号した名前と別の URI になり、同じ送り先を指す複数の表記が並ぶ。このため、ホストにパーセントエンコードを含む URI は、すべてのスキームで解釈の失敗として拒否する。国際化ドメイン名は、xn-- で始まる ASCII の表記で登録する。userinfo、パス、クエリ、フラグメントのパーセントエンコードは、今までどおり受け入れる。失敗の種類は、構文の誤りと大文字の誤りとは別に持つ。登録では違反とし、照合では一致としない。",
  relates: [rfc3986SimpleStringIdentical, rfc3986HostCaseInsensitive],
});

export const noTrailingDotHost = defineDecision({
  id: "saniwa/redirect-uri/no-trailing-dot-host",
  title: "ホストが末尾のドットで終わる redirect_uri を、すべてのスキームで拒否する",
  reason:
    "RFC 3986 の構文では、client.example. や localhost. は登録名として正しい。しかしブラウザは、末尾のドットを無視して localhost. を localhost と同じ名前に、127.0.0.1. を 127.0.0.1 に解決する。saniwa は正規化しないため、これらはループバックの表記にも localhost の警告の対象にも当たらず、規則を回避できる。このため、ホストが末尾のドットで終わる URI は、すべてのスキームで解釈の失敗として拒否する。先頭のドット (.localhost) と、途中の空の要素 (a..b) は、末尾のドットを使った規則の回避にならないため、拒否しない。",
  relates: [rfc3986SimpleStringIdentical, rfc8252LoopbackPort],
});

export const localhostNamesWarned = defineDecision({
  id: "saniwa/redirect-uri/localhost-names-warned",
  title: "末尾の要素が localhost の名前も、localhost と同じ警告として集める",
  reason:
    "*.localhost の名前 (app.localhost など) は、localhost の下位の名前として、ブラウザがループバックに解決する場合がある。ホストが localhost と等しいときだけ警告すると、app.localhost で警告を回避できる。saniwa は、ホストをピリオドで区切った最後の要素が localhost のときも、localhost と同じ警告として集める。ネイティブクライアントの http では、これらをループバックの表記に含めないため、登録を拒否する。https と独自スキームでは、ポートの例外の対象にならず、完全一致だけで照合する。",
  relates: [rfc8252LocalhostDiscouraged, rfc8252LoopbackPort],
});

export const httpRequiresHost = defineDecision({
  id: "saniwa/redirect-uri/http-requires-host",
  title: "http と https の redirect_uri は、権限部とホストを持つものに限る",
  reason:
    "https:/callback や https:///callback は、RFC 3986 の構文では正しい URI である。しかし http と https の URI は、権限部のホストが送り先を決める。ホストが無いと、ループバックの判定とポートの照合の対象が定まらず、利用者のブラウザが別の送り先に読み替える恐れがある。saniwa は、http と https で権限部かホストが無い URI を、解釈できない URI として拒否する。独自スキームは、権限部やホストが無くてもよい。",
});

export const loopbackLiteralHosts = defineDecision({
  id: "saniwa/redirect-uri/loopback-literal-hosts",
  title: "ループバックは 127.0.0.1、[::1]、localhost の表記に限り、別表記は扱わない",
  reason:
    "127.1、2130706433、0x7f.0.0.1 などの IPv4 の別表記と、0:0:0:0:0:0:0:1 や ::ffff:127.0.0.1 などの IPv6 の別表記は、ブラウザが 127.0.0.1 や ::1 と解釈する場合がある。しかし RFC 3986 の構文では、IPv4 の別表記は登録名で、元の文字列は 127.0.0.1 と異なる。saniwa は正規化しないため、これらをループバックとして扱わず、ポートの例外の対象にしない。ネイティブクライアントが http で登録すると、ループバック以外の http として拒否する。",
  relates: [rfc8252LoopbackPort, rfc3986SimpleStringIdentical],
});

export const loopbackExceptionHttpOnly = defineDecision({
  id: "saniwa/redirect-uri/loopback-exception-http-only",
  title: "ポートの例外は、登録側と要求側の両方が http のループバックのときだけ適用する",
  reason:
    "RFC 8252 の 7.3 が任意のポートを許す loopback interface redirection は、http のリダイレクトである。ホストだけを見る判定は、https://127.0.0.1:8443/callback のようなネイティブクライアントの https の登録に、ポートの例外を広げてしまう。saniwa は、ポートの例外を、application_type が native で、登録側と要求側の両方のスキームが http で、ホストがループバックのときだけ適用する。登録時の規則は、https と独自スキームのホストがループバックでも、登録を拒否しない。これらは通常の URI として、ポートまで完全一致で照合する。登録を拒否しないのは、web クライアントが https://127.0.0.1:8443/callback を使う開発の構成と、独自スキームの権限部の使い方を、取得した要求に、これらを禁じるものが無いためである。",
  relates: [rfc8252LoopbackPort, rfc8252LoopbackExactExceptPort, rfc9700PortException, rfc9700NoHttpRedirect],
});

export const uriParts = defineDecision({
  id: "saniwa/redirect-uri/parts",
  title: "redirect_uri を権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメントに分けて判定する",
  reason:
    "redirect_uri の規則は、文字列の前方一致や正規表現で判定せず、解釈した部品 (スキーム、権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメント) で判定する。解釈は外部関数に委ね、失敗を返せるものとする。",
});

export const applicationTypeSeparate = defineDecision({
  id: "saniwa/client/application-type-not-client-type",
  title: "application_type を client type と混ぜない",
  reason:
    "application_type (web、native) は、クライアントのアプリの種類である。RFC 6749 の機密クライアントと公開クライアントの区別 (client type) とは別の概念である。ネイティブアプリは公開クライアントに分類されるが、2つを同じ値で表すと、公開クライアントの web アプリや、インスタンスごとの秘密を払い出されたネイティブアプリを表せない。saniwa は2つを混ぜず、client type は登録した認証の方法で表す。",
  relates: [dcrNativeSchemes],
});

export const sameBrowser = defineDecision({
  id: "saniwa/request/same-browser",
  title: "開始時に発行した Cookie を示すブラウザだけが操作できる",
  reason:
    "操作をリクエストを開始したブラウザに限る規定は、確認した節に見当たらない。別のブラウザの操作でリクエストが進まないよう、saniwa が決めた。必要な操作が済んだリクエストの発行の完了も対象にする。リクエストの識別子を知る第三者に、コードを受け取らせないためである。別のブラウザには、応答でもリクエストの状態を知らせない (saniwa/response/other-browser)。",
});

export const requestCookie = defineDecision({
  id: "saniwa/request/cookie",
  title: "認可リクエストごとの Cookie の値の一致で、操作を受け付ける",
  reason:
    "ログイン状態の Cookie の値でブラウザを照合すると、Cookie の無いブラウザで2つのタブを開いたときに、後の応答が先の値を上書きする。上書きされると、先のタブは操作できなくなる。このため saniwa は、認可リクエストの開始の応答で、そのリクエスト専用の Cookie の値を発行する。操作と完了は、この値のダイジェストがリクエストに記録した値と一致するときだけ受け付ける。照合の手段を指定した規定は、確認した節に見当たらないため、saniwa が決めた。開始と同時に完了か失敗したリクエストには、使わない Cookie を残さないように値を返さない。リクエストが期限内の操作待ちで値のダイジェストが一致すれば、同じ値で開始を呼び直したときも値を返す。組み込むアプリケーションが保存に成功した後に応答を失うと、ブラウザは値を受け取っていない。呼び直しで値を返さなければ、利用者はそのリクエストを操作できないためである。値を受け取るのは、記録したダイジェストと一致する値を示した呼び出し元だけなので、別のリクエストの値は漏れない。放置したタブの Cookie は、次の2つの規則で減らす。Cookie の有効期間は、規則がリクエストの期限までの残り秒数で決める (saniwa/request/cookie-max-age)。Cookie の本数は、開始のたびに規則が上限と比べ、削除する Cookie を応答で指示する (saniwa/request/cookie-limit)。完了、取り消しなどの開始以外の操作では、規則は Cookie の削除を指示しない。使い終わった Cookie は、次の開始で削除の対象になる。組み込むアプリケーションは、応答がリダイレクトなら、次の開始を待たずに Cookie を削除できる。Cookie の名前にリクエストの識別子を使う場合、組み込むアプリケーションは、識別子をパディングの無い base64url にする。saniwa は識別子の文字の種類を制限しないためである。",
});

export const requestLifetimeDecision = defineDecision({
  id: "saniwa/request/lifetime",
  title: "認可リクエストの期限は、開始時刻から固定で数え、操作しても延長しない",
  reason:
    "放置された認可リクエストの期限を定める要求は、取得したデータに見当たらないため、saniwa が決めた。saniwa は、開始時刻に設定の有効期間を足した時刻を、期限としてリクエストに記録する。利用者が操作しても、saniwa は期限を延長しない。延長すると、放置されたリクエストと操作中のリクエストを区別しにくくなり、操作のたびに Cookie を発行し直す必要も生じるためである。saniwa は、現在時刻が期限より前の間だけ、リクエストの操作を受け付ける。組み込むアプリケーションは、有効期間を設定 requestLifetime で渡す。saniwa は、1秒以上86400秒以下の有効期間だけを受け付ける。上限を置くのは、放置されたリクエストを続けられる時間を1日以下に抑え、開始時刻との和が整数の型の範囲を超えることを防ぐためである。利用者が期限までに操作を終えなければ、手続きを最初からやり直すことを受け入れる。リクエストの期限は、発行済みの認可コードの交換には影響しない。モデル検査の論理時刻で期限切れに到達できるように、検査では有効期間を4秒とする。",
});

export const expiredRequestScreen = defineDecision({
  id: "saniwa/response/expired-request",
  title: "期限を過ぎた認可リクエストには、存在しないリクエストと同じ画面を返す",
  reason:
    "saniwa は、期限を過ぎたリクエストには、操作待ち、発行済み、失敗のどの状態でも、存在しないリクエストと同じ固定の画面を返す。リダイレクトはしない。操作、取り消し、発行の完了は適用せず、拒否の理由を NotPending とする。リクエストの Cookie の値も、ログイン状態の Cookie の新しい値も返さない。saniwa は、access_denied をリダイレクトで返す案を採らなかった。ブラウザは、Max-Age を過ぎた Cookie を送らない。リクエストの Cookie が無い操作では、期限切れのリクエストと別のブラウザの操作を区別できず、saniwa はどちらにも固定の画面を返す。組み込むアプリケーションがリクエストの記録を消した後は、saniwa はリダイレクトの宛先も分からない。リダイレクトを選ぶと、Cookie や記録が残っているかで応答が変わる。固定の画面を選ぶと、応答は変わらない。代わりに、利用者は自動でクライアントに戻れない。組み込むアプリケーションは、手続きが無効か期限切れであることと、元のサービスからやり直すことを画面で案内する。",
});

export const requestCookieLifetime = defineDecision({
  id: "saniwa/request/cookie-max-age",
  title: "リクエストの Cookie の Max-Age は、規則が期限までの残り秒数で決める",
  reason:
    "組み込むアプリケーションに Max-Age の計算を任せると、アプリケーションが指定を忘れたときに、放置されたリクエストの Cookie がブラウザに残る。このため saniwa は、リクエストの Cookie の値を返す応答に、期限までの残り秒数を含めると決めた。組み込むアプリケーションは、この秒数を Cookie の Max-Age に指定する。アプリケーションが開始を呼び直すと、saniwa は有効期間の全体ではなく、その時点の残り秒数を返す。応答がブラウザに届くまでに時間がかかると、ブラウザは期限の後も Cookie を短い間だけ保持する。このとき送られた操作も、saniwa は記録した期限で拒否する。",
});

export const requestCookieLimitDecision = defineDecision({
  id: "saniwa/request/cookie-limit",
  title: "リクエストの Cookie が上限を超えるときは、新しい開始を拒否せず、期限の早い Cookie から削除させる",
  reason:
    "利用者が手続きを放置すると、リクエストの Cookie がブラウザに溜まり、ブラウザとサーバーの上限に達するおそれがある。本数の上限を定める要求は、取得したデータに見当たらないため、saniwa が決めた。組み込むアプリケーションは、開始のたびに、ブラウザが送ったリクエストの Cookie を規則に渡す。規則は、削除する Cookie の識別子を開始の応答で返し、アプリケーションがブラウザから削除する。saniwa は、上限に達したときに新しい開始を拒否する案を採らなかった。拒否すると、攻撃者が被害者のブラウザに開始を繰り返させたときに、被害者は期限まで認可を始められない。古い Cookie を削除すると、最も古い手続きは続けられなくなるが、利用者はその手続きを最初からやり直せる。今回の開始で Cookie を発行するときは、規則は、その1本を含めて上限に収める。Cookie を発行しないときは、送られた Cookie だけを上限に収める。規則は、期限が遅い Cookie から順に残す。順序は期限だけで決め、識別子の大小を使わない。識別子の順序は手続きの新しさを表さず、文字列の比較の結果が4言語で異なるおそれもあるためである。このため、期限が同じ秒の Cookie は、残せる本数を超えると、まとめて削除の対象になる。アプリケーションは、上限を設定 requestCookieLimit で渡す。saniwa は、2以上49以下の上限だけを受け付ける。下限は、2つのタブで手続きを並行して進められる本数である。上限は、ブラウザが1つのドメインに少なくとも50本の Cookie を保存すると想定し、ログイン状態の Cookie の1本を除いた本数である。saniwa は、主要なブラウザとサーバーの実際の上限を確認していない。アプリケーションは、使用するサーバーのヘッダーの大きさの上限に合わせて、上限を決める。モデル検査では、リクエスト3個で上限を超えられるように、上限を2とする。",
});

export const unusableRequestCookies = defineDecision({
  id: "saniwa/request/unusable-cookies",
  title: "続行に使えないリクエストの Cookie は、本数に数えず、開始のたびに削除させる",
  reason:
    "リクエストの記録が無い Cookie、期限を過ぎた Cookie、値が記録と一致しない Cookie、操作待ちでないリクエストの Cookie では、手続きを続けられない。saniwa は、これらの Cookie を本数に数えず、上限に達していなくても削除の対象にすると決めた。本数に数えると、攻撃者がでたらめな値の Cookie を植え付けるだけで、正規の手続きの Cookie を削除させられる。数えなければ、でたらめな値の本数は、正規の手続きの Cookie の削除に影響しない。規則は、今回の開始のリクエストの Cookie を、削除の対象から除く。アプリケーションが開始を呼び直したときに、発行した Cookie を同じ応答で削除させないためである。アプリケーションが値を読み取れない Cookie は、値が無いものとして渡され、値が一致しない Cookie と同じに扱う。Cookie の名前から識別子を作れない Cookie は、規則に渡せない。この Cookie は、アプリケーションが規則の判定を待たずに削除する。",
});

export const requestCookieLimitRisks = defineDecision({
  id: "saniwa/request/cookie-limit-limits",
  title: "リクエストの Cookie の本数の上限で受け入れること",
  reason:
    "saniwa は、次のことを受け入れる。攻撃者が自分で始めた有効なリクエストの Cookie を上限まで植え付けると、被害者の古い手続きの Cookie が削除の対象になる。攻撃者が被害者のブラウザに開始を繰り返させた場合も同じである。どちらの場合も、被害者は手続きを中断されるが、この削除によってコードの発行や値の漏えいは起きず、被害者は手続きをやり直せる。攻撃者が正規の手続きと同じ名前の Cookie をでたらめな値で上書きすると、その手続きは続けられない。ブラウザの Cookie の値が失われているため、本数の数え方では防げない。アプリケーションが別の Path か Domain で植え付けられた Cookie を削除しようとしても、ブラウザは、名前が同じだけでは削除しない場合がある。Cookie の名前に __Host- を求める設計判断 (saniwa/attacker/boundary) で、上書きと別の Path や Domain の植え付けを難しくする。ブラウザが複数の開始を同時に送ると、それぞれの開始は、ほかの開始が発行する Cookie を知らない。このため、ブラウザの Cookie は一時的に上限を超える。次の開始で、規則は上限に収まるように削除を指示する。アプリケーションが開始の呼び直しに、最初の開始と異なる秘密の値を渡すと、規則は今回のリクエストの Cookie を発行せず、数えもしない。ブラウザが最初の値を持っていれば、Cookie は上限を1本超える。Cookie を削除しても、リクエストの記録は期限まで状態に残る。",
});

export const requestExpiryClamp = defineDecision({
  id: "saniwa/model/request-expiry-clamp",
  title: "モデルの最大の時刻を超える期限を、1つの値にまとめて検査する",
  reason:
    "リクエストを受け付けるかを決める規則は、期限を現在時刻と比べるだけである。モデルの時刻は maxTime を超えないため、maxTime を超える期限は、どれもモデルの中では過ぎない。saniwa は、状態数を抑えるため、モデルの中だけで、maxTime を超える期限を maxTime + 1 に置き換える。置き換えた期限から求めた Max-Age の秒数は、実際の秒数と異なる。リクエストの Cookie の本数の規則は、期限どうしも比べる。異なる期限が同じ値に置き換わると、規則は、実際より多くの Cookie をモデルの中で削除の対象にする場合がある。異なる期限を正しく比べることは、置き換わらない期限と置き換わる期限の組み合わせと、評価器の単体テストで確認する。期限の時刻と Max-Age の秒数が設定の有効期間と一致することは、評価器の単体テストで確認する。",
});

export const actingBrowserLogin = defineDecision({
  id: "saniwa/request/login-state-of-acting-browser",
  title: "ログイン状態は、操作したブラウザの現在の Cookie から読む",
  reason:
    "ログイン状態の Cookie の値は、リクエストを開始した後に替わることがある。saniwa は、ログイン状態をリクエストに移し替えず、操作したブラウザの現在の Cookie から読むと決めた。リクエストの Cookie が一致すれば、開始時と異なるログイン状態の Cookie でも操作を受け付ける。コードを発行するのは、対象アカウントが操作したブラウザにログインしているときだけである。ログインと新規登録では、この値を新しい値に替える (saniwa/request/renew-login-cookie)。ログイン状態の Cookie が無い操作には、組み込むアプリケーションが新しい値を発行して渡す。",
});

export const renewedLoginCookie = defineDecision({
  id: "saniwa/request/renew-login-cookie",
  title: "ログインと新規登録で、ログイン状態の Cookie の値を替える",
  reason:
    "ログインしても値が同じままだと、攻撃者が被害者のブラウザに植え付けた値が、被害者のログインしたセッションを指す。このため saniwa は、ログインと新規登録のたびに、ログイン状態を新しい値の識別子に移すと決めた。新しい値は、組み込むアプリケーションが作って秘密の型で渡し、状態には識別子だけを持つ。ログインの結果が id_token_hint との不一致などの失敗でも、認証が成立してアカウントがログイン状態に入るときは、値を替える。移し先が今の値と同じ場合と、状態に移し先の値のキーがある場合は、操作を適用しない。同じ値のままではログイン前に植え付けられた値が残り、ログインのある移し先を使うとそのログインを上書きするためである。移し先の値のキーがあれば、ログイン状態が空でも、saniwa はその値を使用済みとして扱う。空の値を移し先にすると、遅れて届いた呼び直しが、ログアウトか次のログインで終了したログイン状態を復活させるためである。このため状態は、空にした値のキーを残す。組み込むアプリケーションの保存の層がキーを消してよいのは、そのキーの値を秘密の値として渡した呼び出しの呼び直しが、もう届かないか、届いても適用されない場合だけである。キーを消す時期は、組み込むアプリケーションが決める。目安は、アプリケーションがそのキーの値を秘密の値として最初に渡した時刻から、認可リクエストの有効期間 (設定 requestLifetime) が過ぎた時である。その時刻には、値を渡したログインか新規登録のリクエストが期限を過ぎている。呼び直しは適用されないため、キーを消しても、終了したログイン状態は復活しない。この目安は、キーを消した後の操作に、消した時の時刻より前の時刻を渡さないことを前提とする。複数のサーバーの時計がずれる場合、組み込むアプリケーションは、ずれの最大の幅を有効期間に足した時刻までキーを残す。足さなければ、時計の遅れたサーバーに届いた呼び直しが期限内と判定され、終了したログイン状態が復活する。アプリケーションが有効期間の設定を短く変えた場合は、変更前に開始したリクエストの期限が残っているため、変更前の有効期間で数える。アカウントの選択、同意、取り消し、完了では、値を替えない。これらの操作は、利用者を認証しないためである。",
});

export const carriedAccounts = defineDecision({
  id: "saniwa/request/carry-accounts-on-renewal",
  title: "値を替えるときは、ログイン済みの別のアカウントを引き継ぎ、古い値を空にする",
  reason:
    "1つのブラウザに複数のアカウントがログインしていると、値を替えたときに、認証していないアカウントの扱いが決まらない。saniwa は、別のアカウントも新しい値に引き継ぎ、古い値のログイン状態を空にすると決めた。saniwa は、古い値のキーを、使用済みと分かるように残す。引き継がないと、利用者は別のアカウントでもう一度ログインすることになる。古い値にログインを残すと、その値を知る攻撃者がログイン状態を使える。古い値から引き継ぎ先をたどる手段も設けない。たどれると、植え付けた値が、ログインしたセッションにまた届くためである。",
});

export const loginCookieResponse = defineDecision({
  id: "saniwa/response/login-cookie",
  title: "新しい値は、操作が適用されたかによらず、新しい値にログインがある呼び出しに返す",
  reason:
    "組み込むアプリケーションが保存に成功した後に応答を失うと、ブラウザは新しい値を受け取っていない。古い値は空になっているため、値を受け取れなければ、利用者はログインしていない状態になる。このため saniwa は、値を返す条件を、操作を適用したかではなく、状態で決めると定めた。リクエストが期限内で、リクエストの Cookie の値が一致し、渡された値のログイン状態に対象のアカウントがあれば、その値と、そのログイン状態で決めた次の画面を返す。組み込むアプリケーションは、呼び直しに同じ秘密の値を使う。同じ値でログインを呼び直すと操作は適用されず、新規登録を呼び直すと次に必要な操作と異なるため拒否されるが、新しい値にそのアカウントのログインがあれば、どちらも値を返す。ログアウトの後か、次のログインで値が替わった後に届いた呼び直しには、saniwa は操作を適用せず、値も返さない。値を受け取るのは、その値を渡した呼び出し元だけである。",
});

export const renewalLimits = defineDecision({
  id: "saniwa/request/renew-login-cookie-limits",
  title: "Cookie の値の入れ替えで受け入れること",
  reason:
    "saniwa は、次のことを受け入れる。応答が届く前に別のタブが古い値で送った操作は、ログインしていないものとして扱い、利用者はもう一度ログインする。ログインが適用されてから応答が届くまでの間に、別のタブが古い値で送ったログアウトは、適用されない (NotApplicable)。対象のアカウントは、新しい値でログインしたまま残る。saniwa は、古い値から新しい値をたどる手段を設けないためである。組み込むアプリケーションは、ログアウトが NotApplicable のとき、利用者にログアウトが完了したと表示せず、ブラウザの最新の Cookie でログイン中のアカウントを表示し直す。同じ値から2つのログインが並行すると、片方の新しい値のログイン状態は、どのブラウザからも参照されずに残る。組み込むアプリケーションの保存のトランザクションが直列化可能であることを前提とする。応答を失った後に、異なる秘密の値で呼び直すか、ブラウザが古い値で送り直すと、もう一度ログインすることになり、引き継いだ別のアカウントは失われる。応答を失った後の呼び直しがリクエストの期限をまたぐと、saniwa は新しい値を返さない。ブラウザが持つ古い値は空になっているため、この場合も利用者はもう一度ログインすることになり、引き継いだ別のアカウントは失われる。攻撃者が自分のアカウントでログインした Cookie の値を植え付ける攻撃は、値の入れ替えでは防げない。攻撃者のアカウントが被害者の選択肢に残り、被害者が攻撃者として認可を完了しうる。モデルの操作では、被害者のブラウザが攻撃者のアカウントの認可コードを受け取る状態に到達する。saniwa は、この攻撃を防ぐ規則と、この攻撃を調べる不変条件を、まだ定めていない。",
});

export const loginNotOlderThanRequest = defineDecision({
  id: "saniwa/request/login-not-older-than-request",
  title: "リクエスト内の認証より古いログイン状態では発行しない",
  reason:
    "そのリクエスト内で再認証した後に、同じアカウントの古いログインを持つブラウザから完了すると、コードの auth_time が再認証より前の時刻になる。クライアントには、再認証していないように見える。saniwa は、この場合にもう一度ログインを求めると決めた。prompt=login の後の auth_time は、必ず再認証の時刻以後になる。受け入れることとして、ログイン状態の Cookie が入れ替わった利用者は、もう一度ログインする。",
});

export const createAuthenticates = defineDecision({
  id: "saniwa/prompt-create/registration-authenticates",
  title: "登録は認証を兼ねる",
  reason:
    "create は登録したアカウントでログインした状態にする。登録は認証を兼ねるが、同意は別に必要とする。prompt=create の仕様に登録後のログイン状態と同意の扱いの規定が見当たらないため、saniwa が決めた。",
  relates: [registrationCreate],
});

export const noDuplicateAccount = defineDecision({
  id: "saniwa/prompt-create/no-duplicate-account",
  title: "登録済みのアカウントを再登録しない",
  reason: "登録済みのアカウントの再登録を扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。",
  relates: [registrationCreate],
});

export const selectRequired = defineDecision({
  id: "saniwa/account-selection/required-when-ambiguous",
  title: "対象が決まらないとき選択を必須とする",
  reason:
    "ログイン済みが複数あり対象が決まらないとき、prompt が無くても選択を必須とする。prompt が無いときの扱いは確認した節に見当たらないため、saniwa が決めた。",
  relates: [corePromptDisplaySelectAccount],
});

export const registrationSourceRecorded = defineDecision({
  id: "saniwa/client-document/registration-source",
  title: "同意、認可の手続き、認可コードに、クライアントの登録内容の出どころを記録して確認する",
  reason:
    "client_id が同じでも、事前の登録の内容と文書の内容は、別の者が決められる。saniwa が2つの出どころを区別しないと、次の攻撃が起きる。1つ目の攻撃は、利用者の操作を待つ認可リクエストがある間に、登録が取り消されるか、設定が Disabled になる場合に起きる。利用者は操作を続けられ、saniwa は同意を記録して認可コードを発行する。文書で登録するクライアントでは、画面からホスト名と端末のアプリの警告も消える。区別しない場合、操作を待つ間に文書から登録へ切り替わると、登録に無い redirect_uri に認可コードが届く。区別しない場合、操作を待つ間に登録から文書へ切り替わると、saniwa は文書と照合していない redirect_uri を使う。2つ目の攻撃は、URL の client_id の登録が取り消された後に起きる。同じ URL に文書を公開した第三者は、登録に対する以前の同意を再利用し、画面を出さずに認可コードを受け取る。このため saniwa は、認可リクエストと同意の記録に出どころを持たせ、同じ出どころの同意だけを使う。saniwa は、操作、取り消し、発行の完了、操作の画面の表示、リダイレクトする失敗の再表示のたびに、リクエストが今も有効かを判定する。事前の登録で始めたリクエストは、client_id が登録済みで、redirect_uri が今の登録内容と一致する間だけ有効である。文書で始めたリクエストは、saniwa がその client_id に文書を使う間だけ有効である。saniwa は、有効でないリクエストの操作を NotPending で拒否し、画面の要求には UnknownClient の画面を返す。saniwa はリダイレクトしない。saniwa は、別のブラウザにクライアントの状態を知らせないために、ブラウザの照合と期限の確認の後でこの判定を行う。saniwa は、認可コードにも出どころを記録し、交換のときに確認する。認可コードの確認の理由は、設計判断 saniwa/client-document/deregistered-client-codes に書く。saniwa は、発行済みのアクセストークンには出どころの確認を適用しない。RFC 7592 の 2.3 は、クライアントを削除したら、その client_id を認可エンドポイントとトークンエンドポイントで使えなくし、既存の authorization grant を無効にするよう推奨する。saniwa は RFC 7592 の登録の管理に対応しないが、この記述を参考にした。CIMD の 10.4 は、URL の支配を失うと第三者がクライアントの身元を得ると書くが、認可サーバーの対策を定めていない。saniwa は、CIMD の -03、RFC 7591 の 5、RFC 7592 の 2.3、RFC 6749 の 10.2、RFC 6819 の 4.2.3 と 5.2.3 と 5.2.4、OpenID Connect Core 1.0 の 3.1.2.4 を確認した。この範囲に、操作を待つリクエストの扱いを直接定める記述は見つからなかった。残る危険がある。同じ出どころのまま文書の所有者や内容が変わると、saniwa は以前の同意を再利用する。登録を取り消した後に同じ client_id をもう一度登録すると、saniwa は以前の登録に対する同意を再利用する。組み込むアプリケーションは、登録を取り消すときに、そのクライアントの同意の記録を削除する必要がある。",
  relates: [rfcRepeatedAuthorization],
});

export const consentRequiredDecision = defineDecision({
  id: "saniwa/consent/required-without-record",
  title: "求められた scope のすべてに同意が無ければ、同意を必須とする",
  reason:
    "同意が無ければ prompt が無くても同意を必須とする。prompt が無いときの同意の扱いは確認した節に見当たらないため、saniwa が決めた。同意は、アカウント、client_id、登録内容の出どころ、scope の組で記録する。以前より広い範囲を求められたら、もう一度同意を求める。",
  relates: [corePromptDisplayConsent, rfc9700MinimumPrivilege],
});

export const maxAgeReauth = defineDecision({
  id: "saniwa/max-age/reauth-within-request",
  title: "リクエスト内の再認証で max_age を満たしたとみなす",
  reason:
    "そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた。同意に時間がかかると、ID Token の auth_time から max_age を超えた後に発行する場合がある。クライアントが auth_time を検査すると、この ID Token を拒否しうる。規則は変えない。",
  relates: [coreMaxAge],
});

export const logoutMidway = defineDecision({
  id: "saniwa/request/logout-midway",
  title: "途中のログアウトでは発行しない",
  reason: "操作の途中でログアウトされたら発行せず、再認証が必要な状態に戻る。途中のログアウトの扱いは確認した節に見当たらないため、saniwa が決めた。",
});

export const knownAccountOnly = defineDecision({
  id: "saniwa/login/known-account-only",
  title: "登録済みのアカウントだけがログインできる",
  reason: "未登録のアカウントのログインを扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。",
});

export const selectedAccountOnly = defineDecision({
  id: "saniwa/login/selected-account-only",
  title: "選択済みのアカウントだけが認証できる",
  reason: "選択済みのアカウント以外の認証を扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。",
});

export const codeLifetimeDecision = defineDecision({
  id: "saniwa/code/lifetime",
  title: "認可コードの有効期間を2秒とする",
  reason:
    "規格は、認可コードを短時間で失効させること (RFC 6749 4.1.2) と、最長10分を推奨することだけを定め、具体的な値は定めない。モデル検査の論理時刻で期限切れに到達できるよう、10分以下の値として2秒 (論理時刻の2目盛り) と決めた。",
  relates: [rfcCodeExpire, rfcCodeLifetime],
});

export const fixedRedirectUris = defineDecision({
  id: "saniwa/registration/fixed-clients",
  title: "登録済みのクライアントを検査用の固定値とする",
  reason:
    "クライアント c1 は application_type を省略し (web になる)、https://client.example/callback を登録する。c2 は web で、その末尾にスラッシュを足した値を登録する。c3 はネイティブで、独自スキームの com.example.app:/callback と http://127.0.0.1:8080/callback と https://127.0.0.1:8443/callback を登録する。c4 は web で、https://127.0.0.1:8443/callback を登録する。末尾のスラッシュだけが違う値、独自スキーム、ループバックのポートだけが違う値、web のクライアントの loopback のホストと、ネイティブクライアントの https の loopback のホスト (ポートの例外の対象にならない) を、完全一致の検査が区別できるようにするため、saniwa が決めた。",
});

export const uriPartsRepresentatives = defineDecision({
  id: "saniwa/model/uri-parts-representatives",
  title: "redirect_uri の解釈を代表の値と部品の対応表で検査する",
  reason:
    "Quint は URI の解釈を直接表せないため、検査には代表の redirect_uri と、その部品 (スキーム、ホスト、ポート、パス、クエリ) の対応表を使う。対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。",
});

export const initialRequestState = defineDecision({
  id: "saniwa/request/initial-state",
  title: "リクエストの開始時は操作も選択も無い状態とする",
  reason: "リクエストの開始時は、選択済みのアカウントも完了した操作も認証の記録も無い状態とする。開始時の状態を定める要求は取得したデータに無いため、saniwa が決めた。",
});

export const durationRange = defineDecision({
  id: "saniwa/duration/range",
  title: "期間は0秒以上とし、上限は整数の型の範囲とする",
  reason: "max_age の上限を定める文は、OpenID Connect Core 1.0 の確認した範囲に見つからなかった。saniwa は、期間の型に独自の上限を置かず、生成する4言語で共通の整数の型の上限 (2^53−1 秒) まで受け付ける。独自の上限を置くと、その上限を超える max_age を指定した正当な認可リクエストを、saniwa が受け付けられないためである。saniwa は、負の期間と、整数の型の範囲を超える期間を、型に合わない値として扱う。設定で渡す有効期間は現在時刻に足すため、saniwa は、設定ごとの規則で有効期間の上限を決める。",
});

export const promptBounds = defineDecision({
  id: "saniwa/prompt/length-bound",
  title: "prompt の文字列の長さに上限を置く",
  reason: "prompt の文字列の長さの上限を定める要求は取得したデータに無い。検査する入力の大きさを抑えるため、全体を64文字、1つの値を16文字までと決めた。",
});

export const promptRepresentatives = defineDecision({
  id: "saniwa/model/prompt-representatives",
  title: "prompt の文字列を代表値で検査する",
  reason: "Quint は文字列の分解を直接表せないため、検査には代表値の入力と結果の対応表を使う。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。",
});

export const logicalTime = defineDecision({
  id: "saniwa/model/logical-time",
  title: "期間を論理時刻の目盛りとして扱う",
  reason: "Quint では期間を整数として扱う。秒の単位の換算と値の範囲は検査しない。",
});

export const cancelAccessDenied = defineDecision({
  id: "saniwa/cancel/access-denied",
  title: "利用者が取り消したら access_denied を返す",
  reason:
    "再認証、同意、選択を得られないときに返すエラーとして、Core 3.1.2.1 は login_required、consent_required、account_selection_required を typically と例示するだけで、特定のコードを義務づけない。利用者が操作を取り消したときは、RFC 6749 4.1.2.1 が資源所有者が要求を拒否したときのコードと定める access_denied を返すと、saniwa が決めた。",
  relates: [corePromptLoginCannot, corePromptConsentCannot, corePromptSelectAccountCannot, rfcAccessDenied],
});

export const rejectUnknownPrompt = defineDecision({
  id: "saniwa/prompt/reject-unknown-value",
  title: "理解できない prompt の値はエラーにする",
  reason:
    "Core 3.1.2.1 は、理解できない prompt の値に対して、エラーを返すか無視するかを MAY で選ばせている。無視すると、利用者が求めた画面の動作が黙って落ちるため、saniwa はエラー (invalid_request) を返すと決めた。",
  relates: [corePromptUnknownValue],
});

export const pendingOnly = defineDecision({
  id: "saniwa/request/pending-only",
  title: "操作の受け付け、取り消し、発行の完了は、操作待ちのリクエストだけに許す",
  reason:
    "発行済みか失敗のリクエストを、操作、取り消し、発行の完了で進める規定は、確認した節に見当たらない。saniwa は、操作待ちのリクエストだけを進めると決めた。",
});

export const grantWhenReady = defineDecision({
  id: "saniwa/authorize/grant-when-ready",
  title: "必要な操作が残っていなければコードを発行する",
  reason:
    "必要な操作が残っていなければコードを発行し、操作が残っていれば発行しない。ログアウトや認証の期限切れで操作が必要になったときに、発行せず操作待ちに戻す扱いも含む。この条件を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
});

export const authorizationOutcome = defineDecision({
  id: "saniwa/request/authorization-outcome",
  title: "認可の結果をリクエストの状態に対応づける",
  reason:
    "認可の結果のうち、操作待ちは操作待ちの状態に、発行はコードの発行済みの状態に、拒否は失敗の状態に対応づける。結果と状態の対応を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
});

export const candidatePriority = defineDecision({
  id: "saniwa/target/candidate-priority",
  title: "対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める",
  reason:
    "対象アカウントの候補は、選択済みのアカウントがあればそれだけ、無ければ id_token_hint のアカウント、それも無ければログイン済みのアカウントとする。候補の優先順位を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
  relates: [coreHint, corePromptDisplaySelectAccount],
});

export const absentParameter = defineDecision({
  id: "saniwa/parameter/absent-not-applied",
  title: "省略できるパラメーターが無いときは、それに基づく規則を適用しない",
  reason:
    "max_age や id_token_hint など省略できるパラメーターが無いときは、そのパラメーターに基づく規則を適用しない。規格は、パラメーターが指定された場合の挙動だけを定めているため。",
  relates: [coreMaxAge, coreHint],
});

export const undeterminedTarget = defineDecision({
  id: "saniwa/target/undetermined-needs-login",
  title: "対象アカウントが決まらないときは、認証と同意が必要な状態として扱う",
  reason:
    "対象アカウントが決まっていないときは、認証も同意も必要な状態として扱い、次に必要な操作は認証とする。対象が決まらない状態の扱いは、確認した節に見当たらないため、saniwa が決めた。",
});

export const loginSelectsAccount = defineDecision({
  id: "saniwa/login/selects-account",
  title: "選択済みのアカウントが無いままログインしたら、選択も済んだものとする",
  reason:
    "選択済みのアカウントが無いままログインしたときは、ログインしたアカウントを選択済みとして扱い、選択の操作も済んだことにする。ログインと選択の関係を定める規定は、確認した節に見当たらないため、saniwa が決めた。",
  relates: [corePromptDisplaySelectAccount],
});

export const clientSecretBounds = defineDecision({
  id: "saniwa/client-secret/bounds",
  title: "client_secret は、43文字以上256文字以下の base64url の文字列とする",
  reason:
    "256ビットの乱数を base64url にすると43文字になる。形式に合わない client_secret を提示したトークンリクエストは、checkTokenRequest が invalid_client で拒否する。このため、短い値を登録しても認証に使えない。長さは乱数であることを保証しないため、client_secret は純粋関数の外側で乱数から作る。この外側の層は未実装で、DSL から設計し直す。上限は、過大な入力を照合の前に拒否するために置く。",
  relates: [rfcPasswordBruteForce, rfcCredentialGuessing],
});

export const clientTypeFromAuthentication = defineDecision({
  id: "saniwa/client/type-from-authentication",
  title: "クライアントの種別を、登録した認証の方法で表す",
  reason:
    "認証情報を登録したクライアントを機密クライアント、登録していないクライアントを公開クライアントとして扱う。種別と認証の方法を別々に登録すると、認証情報を持たない機密クライアントのような矛盾した登録を表せてしまう。",
  relates: [rfc8252RecordClientType],
});

export const registeredMethodOnly = defineDecision({
  id: "saniwa/client-auth/registered-method-only",
  title: "登録した認証の方法だけを受け付ける",
  reason:
    "認証の方法は、クライアントごとに1つだけ登録する。client_secret が正しくても、登録と異なる方法で送られたら拒否する。登録に無い方法を受け付けると、リクエスト本文に秘密を載せるような、クライアントが選んでいない弱い送り方を許してしまう。",
  relates: [coreTokenRequestClientAuth, rfcBodyCredentials],
});

export const publicWithoutCredentials = defineDecision({
  id: "saniwa/client-auth/public-without-credentials",
  title: "公開クライアントの認証情報を受け付けない",
  reason:
    "公開クライアントが認証情報を付けたリクエストは invalid_client で拒否する。検証できない認証情報を無視して続けると、認証に成功したとクライアントに誤解させる。",
  relates: [rfcPublicAuthNotRelied],
});

export const unreadableClientCredentials = defineDecision({
  id: "saniwa/client-auth/unreadable-credentials",
  title: "読み取れないクライアントの認証情報は、クライアントの認証の失敗とする",
  reason:
    "saniwa は、値の無い Authorization ヘッダー、Basic 以外の方式、復号できない Basic、形式に合わない client_secret を持つトークンリクエストを、invalid_client で拒否する。認証を試みた事実を無視すると、公開クライアントが認証情報を付けたリクエストを受け付けてしまう。クライアントが認証を試みて失敗した場合であるため、400 の invalid_request ではなく 401 の invalid_client を返す。client_secret の長さと文字集合は saniwa の制約であり、形式に合わない値は、規格の上では登録と一致しない値である。",
  relates: [rfcInvalidClient],
});

export const unsupportedCredentials = defineDecision({
  id: "saniwa/client-auth/unsupported-credentials",
  title: "対応しない方法の認証情報は、クライアントの認証の失敗とする",
  reason:
    "saniwa は、client_assertion を使う JWT の認証に対応しない。client_assertion か client_assertion_type を無視すると、公開クライアントの認証の試みを、認証情報の無いリクエストとして受け付けてしまう。外側の層は、値を検証せず、対応しない方法の認証情報があることを規則に伝える。規則は、登録済みの公開クライアントを含むすべてのクライアントで、invalid_client を返す。Authorization ヘッダーか client_secret を併用したリクエストは、2つの認証の方法の併用として invalid_request にする。",
  relates: [rfcInvalidClient, cimdAuthRejectCredentials],
});

export const tokenOfCode = defineDecision({
  id: "saniwa/token/of-code",
  title: "コードから発行したトークンは、使用済みのコードに記録した識別子で特定する",
  reason:
    "1つのコードからはトークンを最大1つ発行するため、すべてのトークンを調べる必要がない。すべてを調べると、再提示のたびにトークンの総数に比例した読み出しが起きる。すべてのトークンを対象に、失効していることを不変条件 replayRevokesTokens で確認する。",
  relates: [rfcCodeRevoke],
});

export const authenticateBeforeCode = defineDecision({
  id: "saniwa/exchange/authenticate-before-code",
  title: "認可コードを調べる前にクライアントを認証する",
  reason:
    "クライアント認証に失敗したリクエストは、認可コードの状態を調べずに拒否し、発行済みのトークンも失効させない。使用済みのコードを知るだけの第三者が、機密クライアントのトークンを失効させることを防ぐ。公開クライアントは認証しないため、この保護を受けない。",
  relates: [rfcCodeRevoke],
});

export const issuedClientBeforeReplay = defineDecision({
  id: "saniwa/exchange/issued-client-before-replay",
  title: "使用済みかを調べる前にコードの発行先のクライアントかを確認し、失効させるのは発行先のクライアントが再提示したときに限る",
  reason:
    "順序は、クライアント認証、発行先のクライアントと出どころの確認、使用済みかの判定とする。使用済みのコードを知る攻撃者が、別のクライアントや認証情報の要らない公開クライアントを名乗って提示しても、被害者のクライアントのトークンは失効しない。発行先と異なるクライアントの提示は invalid_grant とし、コードもトークンも変えない。残る危険は、公開クライアントが client_id を名乗るだけで認証されないことである。その公開クライアントに発行した使用済みのコードを知る攻撃者は、公開クライアントとして提示して、そのトークンを失効させられる。この危険を受け入れる代わりに、再提示の検知を発行先のクライアントに限り、ほかのクライアントによるトークンの失効を防ぐ。",
  relates: [rfcCodeRevoke],
});

export const nativePublicOnly = defineDecision({
  id: "saniwa/client/native-public-only",
  title: "ネイティブクライアントの認証情報の登録を拒否する",
  reason:
    "アプリに含めて配布した秘密は、利用者が取り出せる。インスタンスごとの秘密を払い出す仕組みは saniwa に無く、配布した共有の秘密と区別できないため、ネイティブクライアントには認証情報の登録を許さない。Dynamic Client Registration を扱うときに見直す。",
  relates: [rfc8252NativeRegistered, rfc8252NoSharedSecret],
});

export const secretEquality = defineDecision({
  id: "saniwa/client-secret/equality",
  title: "client_secret を、ダイジェストの等価比較で照合する",
  reason:
    "登録には client_secret の SHA-256 のダイジェストだけを持つ。提示された値のダイジェストを計算し、登録と比べる。比較にかかる時間から分かるのはダイジェストの一部だけで、そこから client_secret を求めることはできない。",
  relates: [rfcPasswordBruteForce],
});

export const configChecked = defineDecision({
  id: "saniwa/config/checked-at-start",
  title: "設定値が条件に反すれば、OP を起動させない",
  reason:
    "登録済みのクライアントとコードの有効期間は、配備ごとに設定で渡す。規格の規則はこれらの値が正しいことを前提にする。規則に反する値で動かすと、検査した性質が成り立たないため、起動のときに確かめて拒否する。",
});

export const clientRepresentatives = defineDecision({
  id: "saniwa/model/client-secret-representatives",
  title: "client_secret を2つの代表値で検査する",
  reason:
    "照合は等価比較だけなので、一致する値と一致しない値があれば判定の分岐をすべて通る。",
});

export const pkceSetting = defineDecision({
  id: "saniwa/settings/pkce-requirement",
  title: "PKCE を必須にする対象を、すべてのクライアントか、公開クライアントだけかから選ぶ",
  reason:
    "公開クライアントに PKCE を必須にしない設定は設けない。RFC 9700 が公開クライアントに PKCE を義務づけており、緩める設定があると誤って無効にできてしまう。機密クライアントには推奨にとどまるため、PKCE に対応していない既存のクライアントを受け入れられるように、OP の設定で選べるようにする。",
  relates: [rfc9700PublicPkce, rfc9700ConfidentialPkce, pkceMissingChallenge],
});

export const pkceByDefault = defineDecision({
  id: "saniwa/settings/pkce-all-clients",
  title: "PKCE は、すべてのクライアントに必須とする設定を基本にする",
  reason: "機密クライアントでも、PKCE は認可コードの差し込みを防ぐ。緩い設定は、明示的に選んだときだけ使う。",
  relates: [rfc9700ConfidentialPkce],
});

export const idTokenLifetimeDecision = defineDecision({
  id: "saniwa/id-token/lifetime",
  title: "ID Token の有効期間は、設定で渡し、既定を1時間とする",
  reason:
    "Core は exp の値を定めない。ID Token の有効期間は、クライアントとの間で認証の結果を受け渡すのに足りればよい。利用者のセッションの長さとは関係しない。0秒では受け取った時点で無効になるため、1秒以上とする。saniwa は、有効期間を発行時刻に足して exp を作るため、86400秒 (1日) を上限とする。この上限は、規格に根拠が無い。",
  relates: [coreIdTokenExp],
});

export const acrDecision = defineDecision({
  id: "saniwa/id-token/acr",
  title: "認証の水準は、設定で1つまで渡す",
  reason:
    "acr の値は、この OP で設定の時刻より後のすべてのログインが満たす認証の水準を表す。複数の認証の方法がある場合は、すべてのログインが満たす水準だけを設定できる。方法ごとに違う acr を返すには、ログインの記録に方法を加える変更が必要である。新規登録も認証とみなし、同じ水準に含める。別のタブで再ログインしても、設定の時刻より後のログインはどれも同じ水準なので acr の値は変わらない。この場面の記述は、RFC 9700、RFC 6749 の10章、RFC 6819、Core の16章と17章、Discovery の7章、RFC 9470 の9節、RFC 8176 の4節と5節、RFC 6711 の7節に見つからなかった。設定は値と時刻の組とし、片方だけは渡せない。時刻は「この時刻より後のログインは、すべてこの水準を満たす」ことを表す。ID Token の acr は、認証の時刻がこの時刻より後の場合だけ返す。水準を上げるときは時刻も変えるため、古いログインに新しい水準を返さない。切り替えと同じ秒のログインは、どちらの水準か区別できないため acr を省く。複数のサーバーの時計がずれている場合や、古い設定のサーバーが残っている場合は、古い水準のログインの時刻が設定の時刻より後になり得る。規則では検出できないため、組み込む側が、全サーバーの切り替えが終わった時刻に時計のずれの最大を加えた値を渡す。値が無ければ、ID Token の acr、acr_values_supported、claims_supported の acr をすべて省く。値はスキームを持つ URI だけとし、登録名と \"0\" は受け付けない。フラグメントを含む URI は拒否しない。RFC 3986 の absolute-URI より広いが、値は組み込む側だけが決めるため受け入れる。",
  relates: [coreIdTokenAcr, coreIdTokenAcrRegisteredName, discoveryAcrValuesSupported],
});

export const acrValuesNotEnforced = defineDecision({
  id: "saniwa/id-token/acr-values",
  title: "acr_values で要求された値を満たせなくても、認可を続ける",
  reason:
    "Core の 3.1.2.1 は、acr_values を任意の要求とする。Core の 15.1 は、指定されてもエラーにしないことを最低限の対応とする。返す値は設定の値であり、要求された値をそのまま返すことはない。RFC 9470 には対応しない。RFC 9470 の7節は、acr_values_supported の公開を acr_values に従う合図とする。このため、公開が対応の表明と読まれ、クライアントが同じ要求を繰り返す可能性がある。この可能性は受け入れ、文書に書く。",
  relates: [coreAcrValuesVoluntary, coreAcrValuesMti, rfc9470AcrNecessary, rfc9470MetadataSignal],
});

export const idTokenWithToken = defineDecision({
  id: "saniwa/id-token/kept-with-token",
  title: "ID Token の内容は、交換で作るアクセストークンの記録に持たせる",
  reason:
    "交換の結果は、次の状態に保存したトークンの記録から読む。ID Token の内容を同じ記録に持たせると、どのコードと認証から作ったかを検査できる。署名した文字列は保存しない。署名は、内容が決まった後に純粋関数の外側で行う。この外側の層は未実装で、DSL から設計し直す。",
});

export const authTimeAlways = defineDecision({
  id: "saniwa/id-token/auth-time-always",
  title: "auth_time は、max_age の有無によらず ID Token に含める",
  reason: "max_age が無いときに含めるかは任意である。常に含めれば、含める条件の誤りが起きず、クライアントは認証の新しさをいつでも確かめられる。",
  relates: [coreIdTokenAuthTime, coreMaxAgeAuthTime],
});

export const serverUris = defineDecision({
  id: "saniwa/config/server-uris",
  title: "発行者の識別子とエンドポイントは、設定で渡す",
  reason:
    "発行者の識別子とエンドポイントの URL は配備ごとに異なる。URL の文字列を組み立てる規則は持たず、完成した URL を渡す。https で、userinfo とフラグメントを含まないことを、起動のときに確かめる。",
  relates: [coreIdTokenIssUrl],
});

export const parameterBounds = defineDecision({
  id: "saniwa/parameter/bounds",
  title: "nonce、scope、response_type、code_challenge_method の長さに上限を設ける",
  reason: "読み込む値と保存する値の大きさに上限を設ける。規格は長さの上限を定めない。文字は ASCII に限る。上限を超える値は、形式に合わないパラメーターとして扱う。空の値は、パラメーターが無いものとして扱う。",
  relates: [coreIdTokenNonce],
});

export const oidcRepresentatives = defineDecision({
  id: "saniwa/model/oidc-representatives",
  title: "ID Token と HTTP の応答に使う文字列を、代表値で検査する",
  reason: "規則は、これらの文字列を等価比較するか、そのまま写すだけである。一致する値と一致しない値があれば、判定の分岐をすべて通る。",
});

export const openidOnly = defineDecision({
  id: "saniwa/scope/openid-required",
  title: "openid を含まない認可リクエストは、invalid_scope で拒否する",
  reason:
    "scope に openid が無いときの動作を、Core は定めない。ID Token を返さない OAuth 2.0 の認可リクエストは扱わず、拒否する。発行したすべてのコードが、認証リクエストに対するものになる。",
  relates: [coreScopeOpenid, coreScopeUnknownIgnored, coreTokenValidationOidcRequest],
});

export const s256Only = defineDecision({
  id: "saniwa/pkce/s256-only",
  title: "code_challenge_method は S256 だけに対応し、省略も拒否する",
  reason:
    "plain は、認可リクエストを読める攻撃者から認可コードを守れない。省略は plain を意味するため、code_challenge があって方法が無いリクエストも、対応しない方法の要求として invalid_request で拒否する。code_challenge が無ければ、方法だけがあっても無視する。",
  relates: [pkceMethodDefault, pkceUnsupportedTransform],
});

export const malformedParameters = defineDecision({
  id: "saniwa/parameter/malformed",
  title: "宛先以外のパラメーターが形式に合わないか重複していれば、invalid_request で拒否する",
  reason:
    "HTTP のリクエストを読む側は、client_id と redirect_uri 以外のパラメーターについて、値を規則の型に変換できないか、同じ名前のパラメーターが2つ以上あれば、その事実だけを StartParams.malformed で規則に渡す。リダイレクトしてエラーを返せるかは宛先の検証で決まるため、規則が判定する。client_id か redirect_uri を1つの値として読み取れない場合、HTTP のリクエストを読む側は StartParams を作らず、readDestination が画面の理由を決める。",
  relates: [rfcParameterOnce, rfcInvalidRequest],
});

export const parameterOrder = defineDecision({
  id: "saniwa/parameter/check-order",
  title: "パラメーターは、形式、request と request_uri、response_type、scope、code_challenge_method の順に確かめる",
  reason: "誤りが2つ以上あるとき、どのエラーを返すかを規格は定めない。いつも同じエラーを返すために順序を決める。宛先は、これらより先に確かめる。",
});

export const issuerInResponse = defineDecision({
  id: "saniwa/response/iss",
  title: "すべての認可応答に iss を付け、RFC 9207 に対応する",
  reason:
    "複数の OP を使うクライアントが、応答を返した OP を確かめられるようにする。成功と失敗のどちらにも付ける。iss を知らないクライアントは無視するため、付けて困ることは無い。",
  relates: [rfc9207Iss, rfc9207MetadataSupport],
});

export const responseAsData = defineDecision({
  id: "saniwa/response/as-data",
  title: "HTTP の応答は、状態コードとヘッダーと値を持つレコードとして、規則が決める",
  reason:
    "どの言語の実装も同じ応答を返すように、状態コード、エラーコード、ヘッダーの値を DSL に置く。HTTP の層は、レコードを HTTP の文字列に書き出すだけで、条件を持たない設計とする。HTTP の層は未実装で、DSL から設計し直す。",
});

export const errorPageStatus = defineDecision({
  id: "saniwa/response/error-page",
  title: "リダイレクトできない認可リクエストには、HTTP 400 を返す",
  reason:
    "クライアントか宛先を信頼できないため、利用者のブラウザに直接返す。状態コードを規格は定めない。client_id か redirect_uri が無いか、2つ以上あるか、形式に合わないときも、同じ応答を返す。外側の層は、値の無いパラメーターを先に除いてから、同じ名前のパラメーターの数を数え、読み取れない値は None として readDestination に渡す。client_id を読み取れなければ、規則は画面の理由を UnknownClient にする。client_id を読み取れて redirect_uri を読み取れなければ、規則は画面の理由を MismatchedRedirectUri にする。readDestination が失敗したら、外側の層は errorPage を呼び、状態を変えず、Cookie を設定せず、リダイレクトしない。",
  relates: [rfcRedirectErrorInform],
});

export const interactionPageStatus = defineDecision({
  id: "saniwa/response/interaction-page",
  title: "操作の画面には HTTP 200 を返す",
  reason:
    "操作の画面の状態コードを定めた文は、確認した節に見当たらないため、saniwa が決めた。操作の画面は、利用者に次の操作を求める正常な画面である。saniwa は、拒否の理由を含む画面にも 200 を返す。この画面も、利用者に次の操作を求めるためである。組み込むアプリケーションは、画面のレコードの status を、応答の状態コードに使う。",
  relates: [rfc9110Ok],
});

export const jwkSetStatus = defineDecision({
  id: "saniwa/response/jwk-set",
  title: "JWK Set の成功の応答には HTTP 200 を返す",
  reason:
    "JWK Set の応答の状態コードを定めた文は、RFC 7517、OpenID Connect Core 1.0、Discovery 1.0 の確認した範囲に見当たらないため、saniwa が決めた。JWK Set を返す応答は、リクエストが成功した応答である。組み込むアプリケーションは、JWK Set の成功の応答に successStatus を使う。JWK Set の本文は、純粋関数の外側の層が作る。",
  relates: [rfc9110Ok],
});

export const invalidClientAlways401 = defineDecision({
  id: "saniwa/token-endpoint/invalid-client-401",
  title: "invalid_client には、認証の方法によらず HTTP 401 を返す",
  reason:
    "401 が必須なのは Authorization ヘッダーで認証を試みたときだけで、ほかの方法では任意である。場合を分けず、いつも 401 と Basic の WWW-Authenticate を返す。Basic 以外の方式で認証を試みたクライアントにも、saniwa は Basic の WWW-Authenticate だけを返す。この応答は、少なくとも1つの challenge を求める RFC 9110 を満たすが、クライアントが使った方式に合う WWW-Authenticate を求める RFC 6749 5.2 は満たさない。",
  relates: [rfcInvalidClient401Must, rfcInvalidClient401May, rfcInvalidClientChallenge],
});

export const tokenRequestOrder = defineDecision({
  id: "saniwa/token-endpoint/check-order",
  title: "トークンリクエストは、形式、grant_type、クライアントの認証、code と redirect_uri の順に確かめる",
  reason:
    "誤りが2つ以上あるとき、どのエラーを返すかを規格は定めない。2つの認証の方法の併用と、client_id の食い違いは、形式の誤りと一緒に、grant_type より先に確かめる。読み取れない認証情報はクライアントの認証の失敗であるため、grant_type の後に確かめる。コードについての情報は、クライアントを認証した後にだけ返す。",
});

export const malformedTokenParameters = defineDecision({
  id: "saniwa/token-endpoint/malformed",
  title: "トークンリクエストのパラメーターが形式に合わないか重複していれば、invalid_request で拒否する",
  reason:
    "HTTP のリクエストを読む側は、client_secret 以外のパラメーターを規則の型に変換できないか、同じ名前のパラメーターが2つ以上あれば、その事実を TokenParams.malformed で規則に渡す。形式に合わない値を、値が無いものとして渡さない。形式に合わない code_verifier を無いものとして渡すと、code_challenge の無い認可リクエストで発行したコードの交換で、code_verifier が付いていることを規則が検出できず、PKCE のダウングレードを拒否できないためである。形式に合わない client_secret は、認証の失敗として扱うため、bodySecret か header で渡す。",
  relates: [rfcTokenInvalidRequest, rfc9700PkceDowngrade],
});

export const clientIdMismatch = defineDecision({
  id: "saniwa/token-endpoint/client-id-mismatch",
  title: "Authorization ヘッダーと本文の client_id が異なるトークンリクエストは、invalid_request で拒否する",
  reason:
    "ヘッダーと本文の client_id の食い違いを定めた文は、RFC 6749 に見当たらないため、saniwa が決めた。どのクライアントとして認証するかが決まらず、認証の成否より前の誤りであるため、400 の invalid_request を返す。同じ client_id なら受け付ける。",
  relates: [rfcTokenInvalidRequest],
});

export const grantedScope = defineDecision({
  id: "saniwa/token-response/scope",
  title: "トークン応答に、与えた scope をいつも含める",
  reason:
    "理解しない scope を無視するため、与える scope は要求と異なりうる。場合を分けず、いつも応答に含める。値は、要求に現れた順によらず、openid、profile、email、address、phone の順に空白で区切って並べる。",
  relates: [rfcTokenScope],
});

export const scopeLimitedByRegistration = defineDecision({
  id: "saniwa/scope/limited-by-registration",
  title: "クライアントの登録内容に無い scope は、エラーにせず除いて認可リクエストを続ける",
  reason:
    "RFC 6749 の3.3は、認可サーバーの方針に基づいて、要求された scope の一部か全部を無視することを認める。10.3は、要求された scope の扱いを決めるときにクライアントの身元を考慮し、要求より小さい権限を与えることを認める。saniwa は、理解しない scope を無視する扱いとそろえ、登録に無い scope も除いて続ける。除いた結果は、トークン応答の scope でクライアントに伝わる。除いた後に openid が無ければ、openid の無いリクエストと同じく invalid_scope で拒否する。同意画面、同意の記録、認可コード、アクセストークン、UserInfo は、除いた後の scope だけを扱う。",
  relates: [rfcScopeMayIgnore, rfcScopeByClient, rfc9700MinimumPrivilege, rfcTokenScope],
});

export const registeredScopeStrict = defineDecision({
  id: "saniwa/registration/scope-values",
  title: "登録する scope に対応しない値があれば、無視せず誤りにする",
  reason:
    "登録する値は、組み込むアプリケーションかその管理者が決める。誤った値を無視すると、許可したつもりの scope が許可されず、原因がトークン応答の scope にしか現れない。このため saniwa は、登録する値の文字列を解析する規則で、対応しない値を失敗にする。空の要素と同じ値の重複は、認可リクエストの scope と同じく扱う。",
  relates: [rfcScopeByClient],
});

export const documentScopeBySetting = defineDecision({
  id: "saniwa/client-document/scope-by-setting",
  title: "文書で登録するクライアントに許可する scope は、文書の値を使わず、OP の設定で決める",
  reason:
    "文書はクライアント自身が書くため、文書の scope の値を根拠にすると、クライアントが自分に権限を与えることになる。saniwa は、文書の scope の値を読まず、設定 documentClientScopes の値を登録内容の scope とする。既定は openid だけとし、ほかの scope は配備ごとに加える。設定が openid を含まなければ、OP を起動させない。",
  relates: [rfcScopeByClient, rfc9700MinimumPrivilege],
});

export const registrationChangeNotRetroactive = defineDecision({
  id: "saniwa/scope/registration-change",
  title: "登録する scope の変更は、次の認可リクエストから適用し、発行済みのものには及ばない",
  reason:
    "規則は、認可リクエストの開始で登録内容と照合し、除いた後の scope を記録する。コードの交換と UserInfo は、記録した scope を使い、登録内容を読み直さない。このため、登録から scope を減らしても、操作待ちの認可リクエスト、発行済みの認可コードとアクセストークンの scope は変わらない。すぐに権限を取り上げる必要があれば、組み込むアプリケーションが記録を無効にする。",
  relates: [rfc9700MinimumPrivilege],
});

export const metadataByRule = defineDecision({
  id: "saniwa/discovery/by-rule",
  title: "メタデータは、設定と、検証に使う定数から作る",
  reason: "公開する内容と実際の動作が食い違わないようにする。省略すると true とみなされる項目と、対応しない機能は、false を明示する。",
  relates: [discoveryRequestUriDefault],
});

export const clientIdentifierRepresentatives = defineDecision({
  id: "saniwa/model/client-identifier-representatives",
  title: "client_id の URL の解釈と、パスのドットの要素の判定を、代表値の対応表で検査する",
  reason:
    "Quint は URL の解釈と文字列の分割を直接表せない。このため、モデル検査は、代表の client_id と部品の対応表を使う。単体テストが、対応表と具体定義の一致を確認する。",
});

export const encodedDotSegments = defineDecision({
  id: "saniwa/client-document/encoded-dot-segments",
  title: "パーセントエンコードしたドットも、パスのドットの要素として拒否する",
  reason:
    "草案は . と .. の要素を禁じるが、%2e の表記に触れない。HTTP のライブラリが %2e%2e を .. と解釈すると、外側の層が取得する URL は client_id と異なる URL になる。このため saniwa は、. の全部か一部を %2e か %2E で書いた要素も拒否する。",
  relates: [cimdUrlNoDotSegments],
});

export const clientIdentifierIsNotEnough = defineDecision({
  id: "saniwa/client-document/url-check-only",
  title: "client_id の URL の判定は、登録の有無と設定を見ない",
  reason:
    "isClientIdentifierUrl は、client_id の文字列だけを判定する。事前に登録したクライアントも https の URL を client_id に使えるため、URL として正しいことは、文書を取得してよいことを意味しない。取得してよいかは、登録の有無と設定も見る usesMetadataDocument が判定する。この規則は通信も名前の解決もしないため、ホストが特別用途の IP アドレスを指すかを判定しない。ホストが IP アドレスの client_id も拒否しない。草案は、IP アドレスのホストを禁じていない。この規則は、saniwa が知らない、信頼するほかの認可サーバーとリソースサーバーの識別子とも比べない。この2つの確認は、外側の層が行う。",
  relates: [cimdSpecialUseAddresses, cimdIdentifierConfusion],
});

export const documentGivenByHost = defineDecision({
  id: "saniwa/client-document/given-by-host",
  title: "外側の層が文書を取得し、規則は応答の状態コードと読み取った項目を検証する",
  reason:
    "規則は純粋関数であり、通信できない。外側の層は、client_id の文字列を変えずに取得先の URL とし、リダイレクトを追従せず、受け取った状態コードをそのまま規則に渡す。外側の層は、本文を JSON のオブジェクトとして読めないか、本文が maxDocumentBytes を超えるか、規則が使う項目の型か形式が合わなければ、文書を読み取れなかったと規則に伝える。外側の層が、形式に合わない項目を、項目が無いものとして渡してはならない。規則は、無い認証の方式を none とみなし、無い application_type を redirect_uri から決めるため、誤った文書を受け入れるおそれがある。",
  relates: [cimdDocumentFetchedUrl, cimdNoRedirectFollowing, cimdOtherStatus],
});

export const documentCheckOrder = defineDecision({
  id: "saniwa/client-document/check-order",
  title: "文書の検証は順に行い、最初に見つけた失敗だけを返す",
  reason:
    "documentRegistration は、client_id が文書の URL として正しいか、応答の状態コード、読み取りの可否、文書の client_id との一致、秘密と鍵、認証の方式、グラントと応答の種類、redirect_uri の IP アドレスの表記、登録時の規則の順に調べる。草案は順序を定めない。client_id の URL を最初に調べるのは、文書の URL になりえない client_id に、文書の内容によらず登録内容を返さないためである。外側の層が isClientIdentifierUrl を呼ばずに文書を取得しても、規則が拒否する。応答と文書の client_id を次に調べるのは、別の URL の文書の内容を理由として返さないためである。失敗の理由は、ログと、クライアントの開発者の調査に使う。組み込むアプリケーションは、失敗の理由を利用者の画面に表示しない。",
});

export const documentValueNames = defineDecision({
  id: "saniwa/client-document/value-names",
  title: "文書の認証の方式、grant_types、response_types の値は、長さと文字の種類を制限せずに受け取る",
  reason:
    "RFC 7591 は、認証の方式の名前に絶対 URI を認め、grant_types の値に URN を挙げる。リクエストとメタデータの値の上限を文書にも使うと、対応しない長い名前が1つあるだけで、none を選べる文書を読み取れなくなる。草案は、対応しない方式が残っていても誤りとしないよう求める。規則は文書の値を等価比較するだけなので、空でない文字列をそのまま受け取る。長さは、文書の大きさの上限 (maxDocumentBytes) が制限する。外側の層が対応しない値を除いて渡す形にはしない。規則は、単数形の方式が複数形に含まれるかと、共有の秘密を使う方式があるかを、文書の値そのもので判定する。",
  relates: [cimdAuthIgnoreUnsupported, cimdAuthMethodListed, cimdSharedSecretMethodsAny],
});

export const documentPublicClientOnly = defineDecision({
  id: "saniwa/client-document/public-client-only",
  title: "文書で登録するクライアントの認証の方式は none だけとする",
  reason:
    "saniwa は、公開鍵によるクライアント認証に対応していない。文書は誰でも読めるため、共有の秘密も使えない。このため saniwa は、none を選べる文書だけを受け入れ、クライアントを公開クライアントとして扱う。private_key_jwt だけを挙げた文書は、対応する方式が無いものとして拒否する。",
  relates: [cimdAuthSelectSupported, cimdAuthUnsupported],
});

export const documentApplicationTypeInferred = defineDecision({
  id: "saniwa/client-document/application-type-inferred",
  title: "文書に application_type が無ければ、redirect_uri から種別を決める",
  reason:
    "登録時の規則は、application_type の省略を web とみなし、web のクライアントに http の redirect_uri を許さない。このままでは、http のループバックだけを載せた端末のアプリの文書を拒否する。saniwa は、http のループバックの redirect_uri が1つでもあればネイティブ、無ければ web とする。文書に application_type があれば、saniwa はその値を変えない。この推定は、文書で登録するクライアントだけに使う。",
  relates: [dcrApplicationTypeDefault],
});

export const documentSizeBytes = defineDecision({
  id: "saniwa/client-document/maximum-bytes",
  title: "読み取る文書の上限の5キロバイトを、5120バイトとする",
  reason:
    "草案は5キロバイトを勧めるが、1キロバイトが1000バイトか1024バイトかを定めない。saniwa は、受け入れる文書の多い1024バイトを選ぶ。規則は文書の大きさを測らない。外側の層が上限を読み、超えた文書を読み取れなかったものとして規則に渡す。",
  relates: [cimdSizeLimit, cimdSizeRecommended],
});

export const documentUnusedProperties = defineDecision({
  id: "saniwa/client-document/unused-properties",
  title: "規則が使わない項目を無視し、client_name も規則に渡さない",
  reason:
    "草案は、文書の未知の項目の扱いを定めない。RFC 7591 は、登録のリクエストの未知の項目を無視するよう求めるが、草案は、この要求を文書に適用すると書いていない。saniwa は、同じ扱いを選ぶ。拒否すると、ほかの認可サーバー向けの項目を持つ文書を使えないためである。client_name も使わない。DSL の文字列は ASCII に限るため、日本語の名前を表せない。",
  relates: [rfc7591UnknownIgnored],
});

export const clientDocumentSetting = defineDecision({
  id: "saniwa/client-document/setting",
  title: "文書による登録を使うかは、配備ごとに設定で決める",
  reason:
    "文書による登録を使うと、事前に登録していないクライアントも認可リクエストを始められる。外側の層は、リクエストが指定した URL に接続することになる。この2つを受け入れるかは配備ごとに異なるため、saniwa は、設定 clientIdMetadataDocuments で Disabled か Enabled を選ばせる。Disabled では、文書を渡しても、登録済みでない client_id を拒否する。設定を真偽の値にしないのは、Go の実装が、真偽の値の設定漏れを検出できないためである。saniwa は、設定に従って、対応の有無をメタデータに明示する。",
  relates: [cimdMetadataSupport],
});

export const registeredClientFirst = defineDecision({
  id: "saniwa/client-document/registered-first",
  title: "登録済みの client_id では、文書より登録内容を優先する",
  reason:
    "事前に登録したクライアントも、https の URL を client_id に使える。文書を優先すると、URL の内容を変えられる者が、登録済みの redirect_uri とクライアント認証を変更できる。このため saniwa は、登録済みの client_id では、渡された文書を見ない。外側の層は、登録済みの client_id の文書を取得しない。",
});

export const documentAtStart = defineDecision({
  id: "saniwa/client-document/at-start",
  title: "文書は認可の開始の入力として渡し、コードの交換では取得しない",
  reason:
    "文書を状態に保存すると、認証していないリクエストが、保存する記録を増やせる。saniwa は、文書を開始の入力として検証し、受け入れた結果を、認可リクエストと認可コードが持つ client_id、redirect_uri、code_challenge に残す。文書で登録するクライアントとして始めたリクエストの認可コードは、開始で文書を受け入れたときだけ存在する。交換は、認可コードに束縛した値と照合し、文書を取得しない。この結果、一度も使われていない client_id で交換すると、invalid_client でなく invalid_grant になる。クライアントが文書を変更しても、進行中のリクエストは、開始のときに受け入れた redirect_uri で続く。文書から削除した redirect_uri は、認可リクエストと認可コードの期限までは使われる。文書による登録を使う配備では、認可リクエストの有効期間を600秒程度にする。",
  relates: [cimdTokenEndpointFailure, cimdAuthRejectCredentials],
});

export const clientDocumentScreens = defineDecision({
  id: "saniwa/client-document/screens",
  title: "文書の取得が一時的に失敗した場合と、文書を受け入れない場合は、異なる理由の画面を HTTP 400 で返す",
  reason:
    "文書が無い場合は、時間をおいた再試行で成功することがある。検証に失敗した場合は、クライアントの提供元が文書を直すまで成功しない。利用者への案内が異なるため、saniwa は、画面の理由を ClientDocumentUnavailable と ClientDocumentRejected に分ける。設定が Disabled の場合と、client_id が文書の URL として正しくない場合は、UnknownClient とする。どの場合もリダイレクトしない。認可エンドポイントで返す状態コードを、草案は定めない。リクエストが指定した URL の失敗でサーバーのエラーを増やさないよう、saniwa は 400 を返す。検証の失敗の詳細は画面に示さず、外側の層が documentRegistration の結果をログに残す。CIMD の -03 の 6.1 は、通信の失敗とタイムアウトを一時的な失敗の例に挙げ、取得できたが不正な文書を恒久的な失敗とする。同じ節は、状態コードごとの分類を定めていない。このため saniwa が分類を決めた。saniwa は、状態コードが 408、429、500 から 599 の場合を一時的な失敗とし、画面の理由を ClientDocumentUnavailable とする。saniwa は、404 と 410 を含むほかの 200 以外の状態コードと、文書の検証の失敗を、ClientDocumentRejected とする。RFC 9110 は、503 を一時的な過負荷か保守とし、408 では再送を認める。RFC 6585 は、429 で待ち時間を示せるとする。RFC 9110 は、500、502、504 が一時的か恒久的かを書いていない。saniwa は、サーバー側の失敗は再試行で成功する場合があると判断して、これらを一時的な失敗に含めた。404 は、一時的か恒久的かを示さない状態コードである (RFC 9110 の 15.5.5)。saniwa は、404 は client_id の誤りで返ることが多いと判断して、提供元への連絡を案内する側に残した。",
  relates: [cimdAbortOnFailure, cimdNoRedirectOnFailure, cimdAuthUnsupported],
});

export const discoveredClientPresentation = defineDecision({
  id: "saniwa/client-document/presentation",
  title: "文書で登録したクライアントの操作の画面と発行の完了の要求に、client_id のホスト名と redirect_uri の宛先を渡す",
  reason:
    "文書の名前とロゴは、クライアントの自己申告である。ホスト名は、文書を公開できる者を示す。saniwa は、画面の応答にホスト名を含め、自己申告の名前を渡さない。同意の画面だけでなく、ログイン、アカウントの選択、新規登録の画面にも渡す。利用者が認証情報を入力する前に、相手を示すためである。組み込むアプリケーションは、発行の完了の要求を受けて、確認の画面を表示する場合がある。このため saniwa は、発行の完了の要求にも、同じ値を含める。client_id と redirect_uri は、ポートを持てる。利用者は、同じホストの別のポートで文書を公開する者を、ホスト名だけでは区別できない。このため saniwa は、client_id と redirect_uri の URL に書かれたポートを渡し、ポートがあれば組み込むアプリケーションが表示する。CIMD の 10.6 は、client_id のホスト名の表示を SHOULD で求めるが、ポートの表示を求めない。ポートを渡すことは、saniwa の設計判断である。saniwa は URI を正規化しないので、URL に既定の 443 が書かれていれば 443 を渡し、ポートが書かれていなければ None を渡す。redirect_uri が利用者の端末のアプリに届くなら、端末の別のアプリが、ほかのクライアントの client_id を使って認可コードを受け取れる。このため saniwa は、端末のアプリに届く可能性を渡し、組み込むアプリケーションが警告を表示する。可能性があるとするのは、https 以外のスキームと、ループバックのホストである。独自スキームは端末のアプリを起動し、https のループバックも端末にコードを送る。https の名前がループバックのアドレスに解決されるかと、端末のアプリが https の URL を引き受けるかは、規則では判定できない。必要な操作が無いリクエストでは、画面を出さずに認可コードをリダイレクトで返す。利用者がログイン済みで、同意を記録済みの場合である。この場合、利用者はホスト名も警告も見ない。国際化ドメイン名は xn-- の表記のまま渡す。登録済みのクライアントの表示名は、組み込むアプリケーションが持つ。",
  relates: [cimdHostnameDisplay],
});

export const untrustedDestination = defineDecision({
  id: "saniwa/client-document/untrusted-destination",
  title: "文書で登録するクライアントの redirect_uri を信頼せず、開始の失敗をリダイレクトで返さない",
  reason:
    "文書は誰でも公開できる。開始の失敗をリダイレクトで返すと、攻撃者は、誤ったパラメーターや prompt=none のリンクを利用者に開かせるだけで、利用者を自分のサイトへ移動させられる。RFC 9700 の 4.11.2 は、この攻撃を挙げ、信頼する redirect_uri にだけ自動でリダイレクトするよう求める。saniwa は、文書で登録するクライアントの開始の失敗では、理由を UntrustedDestination とする画面を返す。画面は失敗を知らせるだけで、redirect_uri へ進む選択を設けない。prompt=none が禁じるのは、認証と同意の画面である。失敗を知らせる画面は、利用者に操作を求めない。OpenID Connect Core 1.0 の 3.1.2.6 は、redirect_uri が有効なら、エラーを redirect_uri へ返すことを求める。文書で登録するクライアントには、この要求を適用しない。クライアントは、開始の失敗を受け取れない。受け付けたリクエストを利用者が画面で操作した後の失敗は、ホスト名を画面に渡した後なので、リダイレクトで返す。クライアントが有効でなくなった場合は、リダイレクトしない。このため、残る危険がある。利用者がログインの前か後に手続きを取り消すと、OP は信頼しない宛先へエラーをリダイレクトする。RFC 9700 の 4.11.2 は、利用者が拒否したときのリダイレクトも悪用の例に挙げる。saniwa は、この危険を受け入れる。prompt=none で、利用者がログイン済みで同意済みなら、認可コードをリダイレクトで返す。",
  relates: [rfc9700RedirectPrecautions, rfc9700RedirectTrustedOnly, rfc9700InformUntrusted],
});

export const trustedRegisteredDestination = defineDecision({
  id: "saniwa/response/trusted-registered-destination",
  title: "登録済みのクライアントの redirect_uri を信頼し、利用者の認証より前でもエラーをリダイレクトで返す",
  reason:
    "登録済みのクライアントの redirect_uri は、OP の運営者が登録した値である。saniwa は、この値を信頼する宛先とする。RFC 9700 の 4.11.2 は、リダイレクトの前に必ず利用者を認証し、必要なら認証情報の入力を求めるよう要求する。認証情報の入力を求める義務には、silent authentication の例外がある。saniwa は、パラメーターの誤り、prompt=none の失敗、ログインの前の取り消しを、利用者の認証より前にリダイレクトするため、この要求を一部しか満たさない。prompt=none の失敗を不適合に数えるのは、saniwa の厳しい側の読み方である。OpenID Connect Core 1.0 の 3.1.2.6 は、redirect_uri が有効なら、エラーを redirect_uri へ返すことを求め、認証を条件にしない。prompt=none では、未認証の利用者にログインの画面を表示できない。saniwa は、登録済みのクライアントには Core の要求を優先する。運営者は、信頼できない redirect_uri を登録しない。",
  relates: [rfc9700AuthenticateBeforeRedirect, rfc9700RedirectTrustedOnly],
});

export const deregisteredClientCodes = defineDecision({
  id: "saniwa/client-document/deregistered-client-codes",
  title: "認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する",
  reason:
    "client_id が URL の機密クライアントの登録を取り消すと、saniwa はその client_id を、文書で登録するクライアントとして扱う。取り消しの前に発行した認可コードは、有効期限まで残る。文書で登録するクライアントは、認証情報なしで認証に成功する。saniwa は以前、code_challenge の無いコードだけを拒否していた。この規則は、盗んだコードだけを持つ者は code_verifier を知らないという前提に立っていた。この前提は、攻撃者が code_challenge を選ぶ場合に成り立たない。攻撃者は、自分の code_challenge を付けた認可の URL を被害者に開かせることができる。登録がある間は、攻撃者は漏れたコードを得ても、client_secret が無いので交換できない。登録が取り消されると、攻撃者は認証情報なしで認証を通り、自分の code_verifier でコードを交換できる。このため saniwa は、認可コードに発行元のリクエストの出どころを記録する。saniwa は、交換のときのクライアントの出どころと一致しないコードを、invalid_grant で拒否する。saniwa は、この拒否の応答を、コードに束縛した値の不一致と同じにする。saniwa は、登録の取り消しの前に発行した認可コードを交換しない。文書で登録するクライアントを事前に登録した場合も、saniwa は登録の前に発行した認可コードを交換しない。RFC 6819 の 5.2.3.6 は、クライアントの秘密を失効させて、発行済みの認可コードを無効にする対策を書いている。saniwa は、登録の取り消しでも、取り消しの前の認可コードを無効にする。文書で始めるリクエストには code_challenge が必須なので、文書の出どころの認可コードは必ず code_challenge を持つ。このため saniwa は、交換のときに、文書で登録するクライアントの code_challenge の有無を別に確認しない。残る動作がある。発行済みのアクセストークンは、登録の取り消しの後も、有効期限まで使える。saniwa は、出どころの確認を、使用済みかの判定より前に行う。このため、登録の取り消しの後に使用済みのコードを提示する者がいても、saniwa は invalid_grant を返し、そのコードから発行したトークンを失効させない。RFC 6749 の 4.1.2 は、認可コードが2回以上使われたときに、発行済みのトークンを失効させることを SHOULD で求める。saniwa は、出どころが異なるコードの再提示には、この失効を適用しない。登録の取り消しの後は、認証情報を持たない第三者も認証を通るので、この失効を適用すると、第三者が正規のトークンを失効させられるためである。この代わりに saniwa は、正規の利用者の漏れたコードが登録の取り消しの後に再提示されても、トークンを失効させない。運営者が登録を残したまま認証の方式を公開クライアントに変えると、出どころは変わらないので、saniwa は変更の前の認可コードを拒否しない。",
});

export const redirectAddressNotation = defineDecision({
  id: "saniwa/client-document/redirect-address-notation",
  title: "文書の https の redirect_uri では、127.0.0.1 と [::1] 以外の IP アドレスを受け入れない",
  reason:
    "ブラウザは、127.1、2130706433、0x7f.0.0.1、[0:0:0:0:0:0:0:1]、[::ffff:127.0.0.1] をループバックのアドレスと解釈する。127.0.0.2 のような 127.0.0.0/8 のほかのアドレスも、利用者の端末を指す。表記を1つずつ判定すると、漏れた表記で、端末のアプリに届くことを利用者に示せない。このため saniwa は、表記を判定する代わりに、文書に IP アドレスの redirect_uri があれば文書を拒否する。インターネット上の IP アドレスを使う https の redirect_uri も拒否する。正しい表記の 127.0.0.1 と [::1] は受け入れ、端末のアプリに届く可能性があると示す。IPv4 の表記は、ホストの最後の要素が数字を含むかで見分ける。公開の最上位ドメインの名前で数字を含むのは、xn-- で始まる国際化ドメイン名だけであるため、xn-- を含む要素は除く。この判定は、最後の要素に数字を含むホスト名を、IP アドレスでなくても拒否する。app1 のような1要素のホスト名と、独自の最上位ドメインが該当する。CIMD の文書は公開のホスト名を使う前提のため、saniwa はこの制限を受け入れる。https でない redirect_uri は、表記によらず、端末のアプリに届く可能性があると示す。この条件は、文書で登録するクライアントだけに使う。",
});

export const documentFetchConditions = defineDecision({
  id: "saniwa/client-document/fetch-conditions",
  title: "文書の取得を安全に行うことは、外側の層の要求とする",
  reason:
    "認可の開始は認証なしで呼べるため、誰でも外側の層に URL を取得させられる。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレスに接続しない。確認と接続で名前を別々に解決すると、その間に答えを変えられる。IPv4 のアドレスを埋め込んだ IPv6 のアドレスも確認する。外側の層は、要求に Cookie、利用者の情報、Referer を付けず、TLS の証明書を検証し、取得の時間に上限を設ける。外側の層は、送信元と取得先ごとに取得の回数を制限し、同じ URL の同時の取得を1回にまとめ、取得を状態の保存のトランザクションの外で行う。規則は通信しないため、これらの条件を確認していない。",
  relates: [cimdSpecialUseAddresses, cimdLoopbackFetchProduction, cimdNoRedirectFollowing],
});

export const documentPublishers = defineDecision({
  id: "saniwa/model/document-publishers",
  title: "検査では、正直なクライアントの client_id を名乗る文書を、正直なクライアントだけが公開する",
  reason:
    "攻撃者は、自分の URL に任意の文書を公開できる。正直なクライアントの URL から攻撃者の文書が返ることは、TLS の検証と、外側の層が取得先の URL を変えないことで防ぐ。検査は、正直なクライアントの client_id と攻撃者の redirect_uri を組み合わせた文書を選ばない。攻撃者の文書が正直なクライアントの URL から返る場合は、文書の client_id が異なるときだけを検査する。",
  relates: [cimdDocumentFetchedUrl],
});

export const distinctEndpoints = defineDecision({
  id: "saniwa/discovery/distinct-endpoints",
  title: "エンドポイントの URL は、互いに異なる",
  reason: "同じ URL を2つの用途に使うと、リクエストをどちらで処理するか決まらない。",
});

export const storedDigests = defineDecision({
  id: "saniwa/storage/digest-only",
  title: "認証に使う値は、SHA-256 のダイジェストだけを保存する",
  reason:
    "認可コード、アクセストークン、client_secret、ブラウザを識別する Cookie の値、認可リクエストごとの Cookie の値は、作ったときか受け取ったときだけ平文で扱う。保存する状態と設定にはダイジェストを置く。保存先を読まれても、その値で認証することはできない。どの値も256ビットの乱数から作り、候補を並べて試せないため、ソルトも計算の繰り返しも使わない。秘密の型が保存する状態か設定に現れたら、生成を失敗させる。",
  relates: [rfcAccessTokenConfidential, rfc9700NoPlaintext],
});

export const discardableRecords = defineDecision({
  id: "saniwa/storage/discardable-records",
  title: "記録を消してよいかは規則が1件ずつ判定し、組み込むアプリケーションが記録を消す",
  reason:
    "認可リクエスト、認可コード、アクセストークンの記録は、だれも消さなければ増え続ける。これらの記録を消す時期を定める要求は、取得したデータに見当たらないため、saniwa が決めた。規則は、1件の記録と時刻を受け取り、その記録を消してよいかを返す。組み込むアプリケーションは、規則が消してよいと判定した記録を、都合のよい時に消す。saniwa は、状態を変える操作の中で期限切れの記録を消す案を採らなかった。その案では、操作のたびにすべての記録を読み出すため、操作の処理時間が記録の総数に比例する。採った案では、アプリケーションが削除を忘れると、保存量が増え続ける。この場合も、saniwa の応答は変わらない。saniwa は、期限を過ぎた記録がある場合と記録が無い場合に、同じ応答を返すためである。使用済みの認可コードだけは、期限とは別の条件で判定する (saniwa/storage/used-code)。アプリケーションは、次の4つを守る。第1に、記録の読み出し、判定、削除を、同じトランザクションで行う。分けて行うと、判定の後にほかの操作が変えた記録を消すおそれがある。第2に、時刻を戻さない。記録を消した後の操作に、判定に使った時刻より前の時刻を渡すと、記録が残っていれば受け付けた操作を、saniwa は拒否する。複数のサーバーの時計がずれる場合、アプリケーションは、ずれの最大の幅だけ削除を遅らせる。第3に、消した記録の識別子を再利用しない。再利用すると、古い識別子を持つ呼び出しが、新しい記録を操作する。第4に、開始の呼び直しを、リクエストの期限を越えて行わない。記録を消した後に同じ識別子で開始を呼び直すと、saniwa は、期限を過ぎたリクエストへの応答を返さず、新しいリクエストを開始する。ログイン状態の空のキーは、この規則の対象にしない。空のキーを消す時期の目安は、別の設計判断で定める (saniwa/request/renew-login-cookie)。アカウントと同意も対象にしない。どちらの記録も期限を持たず、消すと応答が変わるためである。期限切れの記録を消しても、記録の量は、リクエストの開始の頻度と有効期間に比例する。開始の頻度の制限は、アプリケーションが担う。",
});

export const usedCodeKept = defineDecision({
  id: "saniwa/storage/used-code",
  title: "使用済みの認可コードの記録は、発行したアクセストークンが期限を過ぎるか無くなるまで残す",
  reason:
    "発行先のクライアントが使用済みの認可コードを再提示すると、saniwa は、そのコードから発行したアクセストークンを失効させる。saniwa は、失効させるトークンを、コードの記録にある識別子で特定する。有効なトークンが残っている間にアプリケーションがコードの記録を消すと、saniwa は再提示を検出できず、トークンを失効させられない。このため saniwa は、発行したトークンの記録が無いか、トークンが期限を過ぎた場合だけ、使用済みのコードの記録を消してよいと決めた。組み込むアプリケーションは、コードの記録と、トークンの記録の Map を規則に渡す。規則は、コードの記録にある識別子で、発行したトークンの記録を Map から探す。saniwa は、アプリケーションが探したトークンの記録を1件だけ受け取る案を採らなかった。その案では、規則は、記録が無い場合と、アプリケーションが記録を読み込み忘れた場合を区別できず、どちらも消してよいと判定する。別のコードから発行したトークンの記録を渡されても、規則は気付かない。採った案でも、アプリケーションが一部の記録だけをすべての記録として渡すと、規則は読み込み忘れに気付かない。このため、アプリケーションは、すべての記録を持つ Map か、規則が参照した記録を保存先から読み込む Map を渡す。読み込みの失敗を規則の呼び出しの失敗にするか、アプリケーションが記録するかは、生成する言語で異なる。どちらの場合も、アプリケーションは、失敗したときの判定の結果を使わず、コードの記録を消さない。saniwa は、コードの期限に設定のアクセストークンの有効期間を足した時刻で判定する案を採らなかった。アプリケーションが有効期間の設定を短く変えると、変更前に発行したトークンが有効な間に、この時刻が過ぎるためである。saniwa は、アクセストークンのほかに、コードから発行するトークンを持たない。リフレッシュトークンのような別のトークンを加えるときは、この条件を見直す。",
  relates: [rfcCodeRevoke],
});

export const unguessableSecrets = defineDecision({
  id: "saniwa/secret/entropy",
  title: "秘密の値の推測への対策は、256ビットの乱数で行い、失敗の回数によるクライアントの停止は設けない",
  reason:
    "認可コードとアクセストークンと client_secret と、ログイン状態の Cookie の値と、認可リクエストごとの Cookie の値を、暗号用の乱数から256ビットで作ることを前提とする。この前提のもとで、推測できる確率は規格の上限の 2^(-160) を下回り、総当たりは成立しない。client_secret は、登録にダイジェストだけを持つため、元の値の長さも乱数で作られたことも OP は検査できない。値を作る側が、この前提どおりに作らなければ、この根拠は成り立たない。認可リクエストごとの Cookie の値がほかのリクエストの値と重ならないことも、ログイン状態の Cookie の新しい値が過去の値と重ならないことも、この前提による。認可リクエストごとの Cookie の値の重なりの検査は、全リクエストを調べる条件になるため、実装に入れない。ログイン状態の移し先については、今の値と異なり、状態にキーが無いことを調べる。保存の層がキーを消した値については、重なりを調べないため、この前提による。失敗の回数でクライアントを止めると、攻撃者が正しいクライアントを止められるため、設けない。リクエストの量の制限は、手前のプロキシなどで行う。利用者のパスワードはこの前提の対象ではないため、本人確認を担うアプリケーションが試行回数を制限する。",
  relates: [rfcCredentialProbability, rfcCredentialGuessing, rfcPasswordBruteForce],
});

export const accessTokenLifetimeDecision = defineDecision({
  id: "saniwa/access-token/lifetime",
  title: "アクセストークンの有効期間を設定で渡し、1時間を上限とする",
  reason:
    "RFC 6750 は、有効期間を限ることを求め、1時間以下を勧める。1時間を超える設定では起動しない。リフレッシュトークンは発行しないため、期限が切れたら、クライアントは認可リクエストからやり直す。",
  relates: [bearerLifetimeLimited, bearerShortLived, coreAccessTokenLifetime],
});

export const standardScopes = defineDecision({
  id: "saniwa/scope/standard",
  title: "openid、profile、email、address、phone の scope に対応する",
  reason:
    "Core が UserInfo のクレームに対応づけた scope をすべて扱う。ほかの scope は理解しないため、無視する。claims パラメーターには対応しない。scope を空白で区切った結果の空の要素も無視する。RFC 6749 の3.3の文法は余分な空白を含まないが、受け付けるか拒否するかを定めていない。無視しても、要求より広い範囲を与えない。同じ値の重複は、集合として1つにまとめる。",
  relates: [coreScopeUnknownIgnored],
});

export const consentAllOrNothing = defineDecision({
  id: "saniwa/consent/all-scopes",
  title: "同意は、求められた scope のすべてに対して1度に与える",
  reason:
    "一部の scope だけに同意する選択は設けない。同意しない場合は、取り消しとして access_denied を返す。画面に示す scope は、認可リクエストが持つ。",
  relates: [corePromptDisplayConsent],
});

export const codeShownOnce = defineDecision({
  id: "saniwa/response/code-once",
  title: "認可コードは、発行した操作の応答で1度だけ返す",
  reason:
    "保存するのはダイジェストだけなので、発行した後に同じコードをもう一度返すことはできない。同時に送られた2つの操作のうち、発行しなかった側には、完了したことを示す画面を返す。この画面を返すのは、開始時に発行した Cookie の値を示すブラウザだけである。別のブラウザには、固定の画面を返す (saniwa/response/other-browser)。",
  relates: [rfcAccessTokenConfidential],
});

export const userInfoByHost = defineDecision({
  id: "saniwa/userinfo/values-from-host",
  title: "利用者の属性は組み込むアプリケーションが渡し、返すクレームと値は規則が決める",
  reason:
    "利用者の属性は、アプリケーションが持つ。アプリケーションは、属性を型の値として渡す。規則は、返すクレームの JSON の名前と値を決め、許さないクレームと値の無いクレームを除く。アカウントが無くなっていれば、invalid_token を返す。",
  relates: [coreUserInfoOmit, coreUserInfoSub],
});

export const claimsMatchResponses = defineDecision({
  id: "saniwa/userinfo/claims-supported-matches-response",
  title: "claims_supported は、UserInfo か ID Token で返すことのあるクレームと一致させる",
  reason:
    "OpenID Connect Discovery 1.0 は、claims_supported に、値を返せる可能性のあるクレームを示すことを勧める。saniwa は標準より厳しくし、公開する内容と応答を一致させる。このため、クレームの JSON の名前は DSL の1か所で定義し、UserInfo の値の組み立てとメタデータの両方に使う。",
  relates: [discoveryClaimsSupported],
});

export const accountMismatchFailure = defineDecision({
  id: "saniwa/userinfo/account-mismatch",
  title: "別の利用者の属性を渡された場合は、HTTP 500 の失敗とする",
  reason:
    "アクセストークンの利用者と異なる利用者の属性が渡るのは、組み込むアプリケーションの不具合である。クライアントがトークンを取り直しても解消しないため、利用者の不在や invalid_token と区別し、Bearer の認証エラーとして返さない。属性は返さない。",
  relates: [coreUserInfoSub],
});

export const verifiedWithValue = defineDecision({
  id: "saniwa/userinfo/verified-with-value",
  title: "メールアドレスと電話番号は、確認済みかどうかと1組にして受け取る",
  reason:
    "値と確認の結果を別々に受け取ると、値を替えた後に古い確認の結果が残る組み合わせと、値の無い確認の結果を作れる。1組にして、値がある場合だけ email_verified と phone_number_verified を返す。",
  relates: [coreScopeEmail, coreScopePhone],
});

export const unverifiedReturned = defineDecision({
  id: "saniwa/userinfo/unverified-returned",
  title: "確認していないメールアドレスと電話番号も、false を添えて返す",
  reason:
    "OpenID Connect Core 1.0 の 5.1 の定義は、email_verified と phone_number_verified の値に false を認める。確認していないことは false で伝わるため、値を省かない。値を信頼するかどうかは、クライアントが判断する。",
  relates: [coreScopeEmail, coreScopePhone],
});

export const claimValueBounds = defineDecision({
  id: "saniwa/userinfo/claim-value-bounds",
  title: "クレームの値は ASCII の文字列とし、意味ごとに長さの上限を設ける。URI の値は http と https だけを許す",
  reason:
    "空の文字列は、値が無いことと区別できないため受け付けない。長さの上限は、表示用の文字列を256文字、住所の文字列を1024文字、メールアドレスを254文字、電話番号を32文字、生年月日を10文字、タイムゾーンと言語を64文字とする。文字集合は、いまは ASCII だけとし、日本語の値と、メールアドレス、電話番号、生年月日の書式は検査しない。profile、picture、website はクライアントがリンクや画像の参照に使うため、http と https 以外のスキームを受け付けない。ホストの有無、URI に含まれる認証情報、URI の長さは検査しない。値は組み込む側が登録し、クライアントは変えられない。",
  relates: [coreScopeProfile],
});

export const bearerMethods = defineDecision({
  id: "saniwa/userinfo/no-query-token",
  title: "アクセストークンは Authorization ヘッダーか本文で受け取り、URL では受け取らない",
  reason:
    "URL はログや履歴に残る。クエリに access_token があれば、使わずに invalid_request を返す。",
  relates: [bearerNoUrl, bearerForm],
});

export const attackerModel = defineDecision({
  id: "saniwa/attacker/model",
  title: "RFC 9700 の攻撃者を、知った値だけを使う主体としてモデルに入れる",
  reason:
    "攻撃者は、自分のブラウザとアカウントを持ち、登録済みのクライアントを1つ運用する (A1)。被害者のブラウザに、攻撃者が選んだ認可リクエストを開始させられる。認可応答を読み (A3)、発行されたアクセストークンを入手する (A5)。攻撃者がコードの交換と注入に使うのは、漏えいで知った認可コードと、自分の code_verifier と、自分の認証情報だけである。漏えいはいつでも起きるとし、認可コードとアクセストークンのどれが漏れるかを制限しない。ログイン状態の Cookie の値と認可リクエストごとの Cookie の値は、漏えいの対象に含めない。Cookie を植え付ける能力は、別の設計判断 saniwa/attacker/planted-cookie で加える。攻撃者は、自分が始めた認可リクエストに、アカウントの選択、ログイン、同意、発行の完了、取り消しを自分のブラウザから送信する。攻撃者がログインできるのは、自分のアカウントだけである。攻撃者は、受け取った画面からアカウント識別子を知り、知っている識別子を選択と同意の送信に使う。モデル検査では、OP が攻撃者への応答で渡す認可コードが、被害者のアカウントに発行したものではないことを確認する。この確認は、OP が応答を返したブラウザだけを調べる。認可コードがクライアントに届いた後の経路は含めない。攻撃者が運用するクライアントが、被害者の認可コードを受け取る場合は、検査していない。",
  relates: [rfc9700AttackerTypes, rfc9700WebAttacker, rfc9700ResponseLeak, rfc9700TokenLeak],
});

export const attackerBoundary = defineDecision({
  id: "saniwa/attacker/boundary",
  title: "通信路の攻撃者と、ブラウザやサーバーを乗っ取る攻撃者は、モデルに入れない",
  reason:
    "通信路の攻撃者 (A2) は、TLS で防ぐ。エンドポイントを https に限り、Cookie に Secure と __Host- を付けることを、組み込むアプリケーションに求める。saniwa の中核は、付いたことを確認できない。付いていない場合に Cookie を植え付けられる脅威は、別の設計判断 saniwa/attacker/planted-cookie で扱う。その脅威のうち saniwa が防がない危険は、別の設計判断 saniwa/attacker/planted-request-limits に記す。認可リクエストを読む攻撃者 (A4) が知るのは code_challenge で、code_verifier は求められない。知った code_challenge を自分のリクエストに写すことは、攻撃者が選ぶリクエストに含まれる。保存先を読む攻撃者が得るのはダイジェストだけで、モデルのどの操作にも使えない。利用者の端末、OP のサーバー、署名の鍵を乗っ取る攻撃者には対策しない。",
  relates: [rfc9700AttackerTypes, rfcAccessTokenConfidential],
});

export const cookiePlanting = defineDecision({
  id: "saniwa/attacker/planted-cookie",
  title: "攻撃者は、自分が知る Cookie を被害者のブラウザに植え付けられると想定する",
  reason:
    "攻撃者は、自分で認可を開始すると、OP が発行するブラウザの Cookie の値を知る。saniwa は、攻撃者がこの値を被害者のブラウザに保存させられると想定する。Cookie の名前と属性は、組み込むアプリケーションが決める。__Host- の接頭辞を持つ Cookie は、別のホストから設定できないため、植え付けが難しい。しかし saniwa の中核は、アプリケーションが接頭辞を付けたかを確認できない。このため saniwa の中核は、接頭辞を防御の前提にしない。アプリケーションに __Host- を求める設計判断 saniwa/attacker/boundary は、変えない。この能力は、設計判断 saniwa/attacker/model の攻撃者の能力に加える。攻撃者は、被害者のブラウザに認可リクエストを開始させることと、植え付けを組み合わせられる。植え付けの能力には、被害者の Cookie の値を読むことを含めない。モデルは、Cookie の値とそのダイジェストを区別しない。このため、保存先を読む攻撃者は、このモデルでは検査しない。実際の構成で植え付けがどの程度起きるかは、確認していない。認可リクエストごとの Cookie も、攻撃者が植え付けられる値である。攻撃者が始めたリクエストの値を植え付けると、被害者がそのリクエストを操作しうる。モデルでは、攻撃者が、自分が始めたリクエストの Cookie を被害者のブラウザに保存させると同時に、そのリクエストの画面を被害者のタブに開かせる。攻撃者は、ログイン状態の Cookie の植え付けも組み合わせられる。攻撃者が自分のブラウザから発行を完了しても、対象アカウントがそのブラウザにログインしていなければ、OP はコードを発行しない。モデル検査では、OP が被害者の認可コードを攻撃者への応答で渡さないことを確認した。ログイン状態の Cookie の植え付けには、ログインと新規登録で値を替えて対処する (saniwa/request/renew-login-cookie)。認可リクエストごとの Cookie の植え付けで起きる、被害者のアカウント識別子の漏えいと同意の記録は、規則では防がず、受け入れる (saniwa/attacker/planted-request-limits)。組み込むアプリケーションが Cookie を取り違える誤りも、モデル検査していない。",
});

export const plantedRequestLimits = defineDecision({
  id: "saniwa/attacker/planted-request-limits",
  title: "認可リクエストの Cookie の植え付けで残る2つの危険を、受け入れる",
  reason:
    "攻撃者が、自分が始めた認可リクエストの Cookie を被害者のブラウザに植え付け、そのリクエストの画面を被害者に開かせると、被害者はそのリクエストを操作できる。saniwa は、このとき起きる次の2つの危険を防がず、受け入れると決めた。1つ目の危険は、攻撃者が被害者のアカウント識別子を知ることである。被害者がそのリクエストでログイン、アカウントの選択、同意のどれかを行うと、リクエストの対象アカウントが被害者に決まる。その後に攻撃者が同じリクエストを自分のブラウザから操作すると、OP はログインの画面を返し、認証できるアカウントとして被害者のアカウント識別子を渡す。2つ目の危険は、被害者の同意が、攻撃者が選んだクライアントと scope に記録されることである。記録された同意は、後のリクエストでも使われる。開始時のログイン状態の Cookie とも照合すれば、2つの危険を防げる場合がある。しかし、攻撃者が両方の Cookie を植え付けると、照合しても防げない。照合すると、Cookie の無いブラウザで開いた2つのタブの片方も操作できなくなる。このため saniwa は、この照合を採らなかった。どちらの危険でも、OP は被害者の認可コードを攻撃者への応答で渡さない。モデル検査では、認可コードを渡さないことと、2つの危険に到達することを確認した。RFC 6265 の 8.4 は、識別子を Cookie で植え付ける攻撃を、session fixation として3つの手順で書いている。攻撃者が自分の識別子を被害者のブラウザに移し、被害者がその識別子で操作し、攻撃者が同じ識別子でサーバーを操作する、という手順である。この節は、この脆弱性を避けることを推奨するが、対策の手段を定めていない。saniwa は、ログイン状態の Cookie では値を替えてこの推奨に従い (saniwa/request/renew-login-cookie)、認可リクエストの Cookie では従っていない。従わない理由は、上に書いた照合の欠点である。ログイン、新規登録、アカウントの選択のときに認可リクエストの Cookie の値も替える対策は、1つ目の危険を防げる見込みがあるが、まだ検査していない。OAuth と OpenID Connect の規格では、認可リクエストの Cookie を植え付ける手口の記述は、確認した範囲に見つからなかった。確認したのは、RFC 9700 の 2.1、4.7、4.11、4.16、RFC 6749 の 10.2、10.6、10.12、10.13、10.15、RFC 6819 の 4.2.3、4.2.4、4.4.1、5.3.5、OpenID Connect Core 1.0 の 3.1.2.1 から 3.1.2.6 と 16 の各節である。RFC 6749 の 10.12 は、認可エンドポイントの CSRF への対策を求めるが、認可の手続きをブラウザに結び付ける方法を定めていない。組み込むアプリケーションが Cookie の名前に __Host- の接頭辞を付けると、植え付けは難しくなる (saniwa/attacker/boundary)。",
  relates: [rfc6265SessionFixation],
});

export const luredPublicClient = defineDecision({
  id: "saniwa/attacker/lured-public-client",
  title: "攻撃者が選んだリクエストの認可応答も漏れるとき、公開クライアントのコードは守れない",
  reason:
    "攻撃者が自分の code_challenge で被害者のブラウザに認可リクエストを開始させ、その認可応答も読めるなら、公開クライアントのコードは交換できてしまう。攻撃者は code_verifier を知っており、公開クライアントは認証を持たないためである。RFC 9700 も、この条件では PKCE と nonce を破れると記す。機密クライアントのコードは、認証によって守られる。この結果に到達することを、モデル検査で確認する。",
  relates: [rfc9700InjectionLimit, rfc9700StolenCode],
});

export const digestTables = defineDecision({
  id: "saniwa/model/digest-tables",
  title: "ダイジェストの計算を、代表値の対応表に置き換えて検査する",
  reason:
    "規則は、ダイジェストを計算して等価比較するだけで、値の中身を見ない。攻撃者は、値を知らなければダイジェストの元の値を示せない。この性質は SHA-256 と256ビットの乱数に依存し、モデルでは前提とする。状態数を抑えるため、複数の認可リクエストが同じ代表値の Cookie の値を持つ検査範囲がある。照合は値の一致だけを見るため、偽の違反にはならない。ログイン状態の Cookie の値は6個の代表値を持つ。モデルは、使った値のキーを消さず、キーのある値をログインの移し先にしない。ブラウザの振る舞いを含まない検査範囲は、移し先をキーの無い代表値から自由に選ぶ。これらの検査範囲のうちログインを含むものは、状態数を抑えるため識別子を3個にし、1回の実行で2回までのログインと新規登録を探索する。ブラウザの振る舞いを含む検査範囲は、開始で発行する値をリクエストの識別子の順に、ログインで替える値を入れ替えの回数の順に決める。どちらの検査範囲も、値を使い切った後のログインは探索しない。保存の層がキーを消した後の動作は、検査していない。",
});

export const multipleTabs = defineDecision({
  id: "saniwa/browser/multiple-tabs",
  title: "利用者が複数のタブで認可を進めても、どのタブでも操作を続けられる",
  reason:
    "利用者は、複数のタブで認可を並行して始めることがある。別のタブの操作や応答のために画面の操作が拒否され、次の行動も示されないと、利用者はそのタブの認可を完了できない。saniwa は、この行き止まりを許さないと決めた。拒否した操作にも次の画面を返して、行き止まりを避ける (saniwa/response/next-step)。後の応答がログイン状態の Cookie を上書きしても、先のタブは自分のリクエストの Cookie を送るため、操作を続けられる (saniwa/request/cookie)。ログインと新規登録はログイン状態の Cookie の値を替えるため、応答が届く前に別のタブが古い値で送ると、ログインの画面になる (saniwa/request/renew-login-cookie)。ただし、先のタブがログインした後に上書きされた場合は、上書き後の Cookie でログインしていないため、利用者はもう一度ログインする。リクエストの期限を過ぎたタブは、操作を続けられない (saniwa/response/expired-request)。期限はリクエストごとに数えるため、あるタブの期限切れは、ほかのタブに影響しない。リクエストの Cookie が本数の上限を超えると、最も古い手続きの Cookie から削除の対象になる (saniwa/request/cookie-limit)。Cookie を削除されたタブは、操作を続けられない。",
});

export const nextStepAfterRefusal = defineDecision({
  id: "saniwa/response/next-step",
  title: "ブラウザの操作には、拒否でも次の画面を返す",
  reason:
    "拒否の理由だけを返すと、組み込むアプリケーションは、次に何を表示するかを自分で判断することになる。別のタブの操作で次に必要な操作が変わると、表示中の画面から送った操作は拒否され、利用者はそのタブで先へ進めない。saniwa は、開始時に発行した Cookie の値を示すブラウザの期限内の操作には、拒否した場合でも、状態から決めた次の画面か、発行の完了の要求か、リクエストの結果を返すと決めた。クライアントが有効でなくなったリクエストには、saniwa はこれらを返さず、理由を UnknownClient とする画面を返す。画面に渡すのは、表示に必要な値だけにする。次の画面の操作を受け付けられるアカウントで実行すると、必要な操作が後の段階に進むか、完了か失敗になる。例外は、登録できるアカウントが残っていない prompt=create である。モデル検査で選べるアカウントは2個以下のため、すべてが登録済みの状態に到達する。この状態では、登録の画面から先へ進めず、利用者は操作を取り消すことになる。別のタブの操作や応答が割り込み続ける場合に、認可が必ず完了することまでは保証しない。",
});

export const fixedScreenForOtherBrowser = defineDecision({
  id: "saniwa/response/other-browser",
  title: "別のブラウザには、リクエストの状態を知らせない固定の画面を返す",
  reason:
    "リクエストの識別子を知る第三者に、リクエストの状態を知らせないためである。操作したブラウザが、開始時に発行した Cookie の値を示さなければ、状態を調べる前に、固定のエラー画面を返す。画面には、状態、アカウント、state、redirect_uri を含めない。存在しない識別子と同じ画面にするため、応答の内容からは、識別子の有無も区別できない。代わりに、Cookie を失った利用者にも、理由を示せない。",
});

export const displayedAccountConsent = defineDecision({
  id: "saniwa/consent/displayed-account",
  title: "同意は、同意画面に表示したアカウントについてだけ受け付ける",
  reason:
    "同意画面を表示している間に、別のタブの操作で対象アカウントが替わることがある。表示したアカウントを確認せずに受け付けると、利用者があるアカウントについて与えた同意を、別のアカウントの同意として記録してしまう。saniwa は、表示したアカウントを同意の操作に含め、現在の対象と異なれば拒否すると決めた。拒否の応答には、現在の対象を示す新しい画面を返す。",
});

export const decisions = [
  operationOrder,
  noCustomScheme,
  followRfc9700Http,
  nativeAllowsHttps,
  localhostPortException,
  localhostWarned,
  noUserinfo,
  verbatimUri,
  lowercaseSchemeAndHost,
  noPercentEncodedHost,
  noTrailingDotHost,
  localhostNamesWarned,
  httpRequiresHost,
  loopbackLiteralHosts,
  loopbackExceptionHttpOnly,
  uriParts,
  applicationTypeSeparate,
  uriPartsRepresentatives,
  sameBrowser,
  requestCookie,
  requestLifetimeDecision,
  expiredRequestScreen,
  requestCookieLifetime,
  requestCookieLimitDecision,
  unusableRequestCookies,
  requestCookieLimitRisks,
  requestExpiryClamp,
  actingBrowserLogin,
  renewedLoginCookie,
  carriedAccounts,
  loginCookieResponse,
  renewalLimits,
  loginNotOlderThanRequest,
  createAuthenticates,
  noDuplicateAccount,
  selectRequired,
  registrationSourceRecorded,
  consentRequiredDecision,
  maxAgeReauth,
  logoutMidway,
  knownAccountOnly,
  selectedAccountOnly,
  codeLifetimeDecision,
  fixedRedirectUris,
  initialRequestState,
  durationRange,
  promptBounds,
  promptRepresentatives,
  logicalTime,
  cancelAccessDenied,
  rejectUnknownPrompt,
  pendingOnly,
  grantWhenReady,
  authorizationOutcome,
  candidatePriority,
  absentParameter,
  undeterminedTarget,
  loginSelectsAccount,
  clientSecretBounds,
  clientTypeFromAuthentication,
  registeredMethodOnly,
  publicWithoutCredentials,
  unreadableClientCredentials,
  unsupportedCredentials,
  authenticateBeforeCode,
  issuedClientBeforeReplay,
  tokenOfCode,
  nativePublicOnly,
  secretEquality,
  configChecked,
  clientRepresentatives,
  pkceSetting,
  pkceByDefault,
  idTokenLifetimeDecision,
  acrDecision,
  acrValuesNotEnforced,
  idTokenWithToken,
  authTimeAlways,
  serverUris,
  parameterBounds,
  oidcRepresentatives,
  openidOnly,
  s256Only,
  malformedParameters,
  parameterOrder,
  issuerInResponse,
  responseAsData,
  errorPageStatus,
  interactionPageStatus,
  jwkSetStatus,
  invalidClientAlways401,
  tokenRequestOrder,
  malformedTokenParameters,
  clientIdMismatch,
  grantedScope,
  scopeLimitedByRegistration,
  registeredScopeStrict,
  documentScopeBySetting,
  registrationChangeNotRetroactive,
  metadataByRule,
  clientIdentifierRepresentatives,
  encodedDotSegments,
  clientIdentifierIsNotEnough,
  documentGivenByHost,
  documentCheckOrder,
  documentValueNames,
  documentPublicClientOnly,
  documentApplicationTypeInferred,
  documentSizeBytes,
  documentUnusedProperties,
  clientDocumentSetting,
  registeredClientFirst,
  documentAtStart,
  clientDocumentScreens,
  discoveredClientPresentation,
  untrustedDestination,
  trustedRegisteredDestination,
  deregisteredClientCodes,
  redirectAddressNotation,
  documentFetchConditions,
  documentPublishers,
  distinctEndpoints,
  storedDigests,
  discardableRecords,
  usedCodeKept,
  unguessableSecrets,
  accessTokenLifetimeDecision,
  standardScopes,
  consentAllOrNothing,
  codeShownOnce,
  userInfoByHost,
  claimsMatchResponses,
  accountMismatchFailure,
  verifiedWithValue,
  unverifiedReturned,
  claimValueBounds,
  bearerMethods,
  attackerModel,
  attackerBoundary,
  plantedRequestLimits,
  cookiePlanting,
  luredPublicClient,
  digestTables,
  multipleTabs,
  nextStepAfterRefusal,
  fixedScreenForOtherBrowser,
  displayedAccountConsent,
  corsOutsideGeneratedCode,
] as const;
