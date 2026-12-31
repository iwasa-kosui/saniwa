import { defineDecision } from "../../src/dsl/core.ts";
import {
  coreHint,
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
  coreClientAuthNone,
  coreClientAuthPost,
  coreTokenRequestClientAuth,
  dcrTokenEndpointAuthMethodExtensions,
  pkceMethodDefault,
  pkceMtiS256,
  pkcePlainPermitted,
  pkcePlainShouldNot,
  pkceServerMayAcceptNonPkce,
  rfc8252NativeRegistered,
  rfc9700ClientAuthAsymmetric,
  rfc9700PkceConfidentialRecommended,
  rfcClientAuthAnyForm,
  rfcClientAuthPublicMay,
  rfcClientAuthPublicNoRely,
  rfcClientPasswordBodyNotRecommended,
  rfcCodeReuse,
  rfcCodeRevoke,
  rfcInvalidGrant,
  pkceChallengeRequired,
  pkceVerify,
} from "./requirements.ts";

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
    "application_type (web、native) は、クライアントのアプリの種類である。RFC 6749 の機密クライアントと公開クライアントの区別 (client type) とは別の概念である。2つを同じ値で表すと、公開クライアントの web アプリを表せない。saniwa は2つを混ぜず、application_type と client type の両方を登録内容に持つ。ネイティブアプリが機密クライアントになる組み合わせの扱いは、nativeClientsArePublic が決める。",
  relates: [dcrNativeSchemes],
});

export const sameBrowser = defineDecision({
  id: "saniwa/request/same-browser",
  title: "開始元のブラウザだけが操作できる",
  reason:
    "操作をリクエストを開始したブラウザに限る規定は、確認した節に見当たらない。別のブラウザの操作でリクエストが進まないよう、saniwa が決めた。",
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

export const consentRequiredDecision = defineDecision({
  id: "saniwa/consent/required-without-record",
  title: "同意が無ければ同意を必須とする",
  reason:
    "同意が無ければ prompt が無くても同意を必須とする。prompt が無いときの同意の扱いは確認した節に見当たらないため、saniwa が決めた。",
  relates: [corePromptDisplayConsent],
});

export const maxAgeReauth = defineDecision({
  id: "saniwa/max-age/reauth-within-request",
  title: "リクエスト内の再認証で max_age を満たしたとみなす",
  reason:
    "そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた。",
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
    "クライアント c1 は application_type を省略し (web になる)、機密クライアントで、認証方法を省略し (client_secret_basic になる)、https://client.example/callback を登録する。c2 は web の公開クライアントで、認証方法は none とし、その末尾にスラッシュを足した値を登録する。c3 はネイティブの公開クライアントで、認証方法は none とし、独自スキームの com.example.app:/callback と http://127.0.0.1:8080/callback と https://127.0.0.1:8443/callback を登録する。c4 は web の機密クライアントで、認証方法は private_key_jwt とし、https://127.0.0.1:8443/callback を登録する。末尾のスラッシュだけが違う値、独自スキーム、ループバックのポートだけが違う値、web のクライアントの loopback のホストと、ネイティブクライアントの https の loopback のホスト (ポートの例外の対象にならない) を、完全一致の検査が区別できるようにするため、saniwa が決めた。機密クライアントと公開クライアント、既定の認証方法と明示した認証方法、対称の方式と非対称の方式を、クライアント認証の検査が区別できるようにするためにも、この組み合わせを決めた。",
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
  title: "期間の範囲を0秒から86400秒とする",
  reason: "max_age と有効期間の範囲を定める要求は取得したデータに無い。モデルでは期間を有限の秒数にするため、0秒以上86400秒以下 (1日) と決めた。",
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

export const publicClientsUseNone = defineDecision({
  id: "saniwa/client-auth/public-none-only",
  title: "公開クライアントの認証方法は none だけにする",
  reason:
    "RFC 6749 の 2.3 は、認可サーバーが公開クライアントとクライアント認証の方法を定めてよい (MAY) とし、その認証をクライアントの識別に使うこと (MUST NOT) を禁じる。公開クライアントは認証情報の秘密を保てない。saniwa は公開クライアントに認証方法を定めず、トークンエンドポイントの認証方法を none に限る。公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。",
  relates: [rfcClientAuthPublicMay, rfcClientAuthPublicNoRely, coreClientAuthNone],
});

export const nativeClientsArePublic = defineDecision({
  id: "saniwa/client-auth/native-is-public",
  title: "ネイティブのクライアントは公開クライアントに限り、機密クライアントとの組み合わせを登録の違反にする",
  reason:
    "RFC 8252 の 8.4 は、ネイティブアプリを公開クライアントに分類し、そのように登録することを MUST で求める。例外として、インスタンスごとの秘密を払い出す仕組み (Dynamic Client Registration など) を使う場合があるが、モデルにその仕組みは無い。saniwa は例外を扱わず、application_type が native で client type が confidential の登録を違反にする。インスタンスごとの秘密を払い出すネイティブアプリは、この仕組みをモデルに加えるまで登録できない。",
  relates: [rfc8252NativeRegistered],
});

export const asymmetricAuthWarned = defineDecision({
  id: "saniwa/client-auth/asymmetric-recommended-warned",
  title: "非対称の暗号を使わないクライアント認証を、許容して警告にする",
  reason:
    "RFC 9700 の 2.5 は、クライアント認証に非対称の暗号を使うことを RECOMMENDED とする。5つの認証方法のうち非対称の暗号を使うのは private_key_jwt だけで、client_secret_basic、client_secret_post、client_secret_jwt は共有の秘密を使う。client_secret_basic は認可サーバーが対応する MUST の方式で、省略時の既定値でもあるため、違反にはできない。saniwa は、機密クライアントの認証方法が private_key_jwt でなければ警告にする。相互 TLS (tls_client_auth) はモデルの認証方法に無く、扱わない。",
  relates: [rfc9700ClientAuthAsymmetric],
});

export const bodyCredentialsWarned = defineDecision({
  id: "saniwa/client-auth/client-secret-post-warned",
  title: "client_secret_post を許容して警告にする",
  reason:
    "RFC 6749 の 2.3.1 は、認証情報をリクエストボディの2つのパラメーターで送ることを NOT RECOMMENDED とする。一方で OpenID Connect Core 1.0 の 9 は client_secret_post を認証方法として定める。NOT RECOMMENDED は禁止ではないため、saniwa は client_secret_post の登録を許容し、警告にする。",
  relates: [rfcClientPasswordBodyNotRecommended, coreClientAuthPost],
});

export const authenticateBeforeCode = defineDecision({
  id: "saniwa/exchange/authenticate-before-code",
  title: "クライアント認証をコードの検査より先に行い、失敗したら状態を変えない",
  reason:
    "RFC 6749 の 4.1.3 の項目の順序は、クライアント認証とコードの検査のどちらを先に行うかを定めない。client_id は秘密ではないため、認証より先にコードを検査すると、第三者が client_id とコードを提示して、正規のクライアントのコードを使用済みにしたり、トークンを失効させたりできる。saniwa はクライアント認証を先に行い、失敗したらコードとトークンの状態を一切変えない。その代わりに、認証に失敗した利用者は、コードの有効性にかかわらず invalid_client を受け取る。",
  relates: [coreTokenRequestClientAuth, rfcCodeReuse, rfcCodeRevoke],
});

export const foreignCodeTreatedAsReplay = defineDecision({
  id: "saniwa/exchange/foreign-code",
  title: "認証に成功した別のクライアントが提示した他のクライアントのコードを拒否する",
  reason:
    "認証に成功したクライアントが、他のクライアントに発行したコードを提示したときは、使用済みかどうかで扱いを分ける。未使用のコードは、RFC 6749 の 5.2 の invalid_grant (別のクライアントに発行された) として拒否し、コードもトークンも変えない。正規のクライアントはそのコードをまだ交換できる。使用済みのコードは、提示したクライアントにかかわらず再提示として扱い、拒否してトークンを失効させる。コードの値を知らない第三者は提示できないため、別のクライアントが使用済みのコードを提示することは、コードの漏えいを示す。RFC 6749 の 4.1.2 は、漏えいに備えて失効させることを SHOULD で求める。その代わりに、コードを漏らされた正規のクライアントのトークンは、登録済みの別のクライアントの提示によっても失効する。",
  relates: [rfcCodeReuse, rfcCodeRevoke, rfcInvalidGrant],
});

export const pkceS256Only = defineDecision({
  id: "saniwa/pkce/s256-only",
  title: "code_challenge_method は S256 だけに対応し、plain と未知の方法を拒否する",
  reason:
    "RFC 7636 は、S256 に対応できないときだけ plain を使ってよいとし (4.2)、plain を使わないことを SHOULD NOT で求め (7.2)、PKCE に対応するサーバーに S256 への対応を求める (7.2)。code_challenge_method を省略したときの既定は plain である (4.3)。saniwa は S256 だけに対応し、plain と未知の方法を invalid_request にする。code_challenge があって code_challenge_method が無いリクエストは、既定の plain の要求として拒否する。",
  relates: [pkcePlainPermitted, pkcePlainShouldNot, pkceMtiS256, pkceMethodDefault],
});

export const pkceMethodNeedsChallenge = defineDecision({
  id: "saniwa/pkce/method-needs-challenge",
  title: "code_challenge が無いリクエストの code_challenge_method を拒否する",
  reason:
    "RFC 7636 は、code_challenge_method だけを送り code_challenge を送らないリクエストの扱いを定めない。code_challenge が無ければ変換する対象が無い。saniwa は、PKCE を使うなら code_challenge を必須とする規定 (4.3) に合わせ、code_challenge が無いのに code_challenge_method があるリクエストを invalid_request にする。",
  relates: [pkceChallengeRequired],
});

export const confidentialPkceDefault = defineDecision({
  id: "saniwa/pkce/confidential-default-required",
  title: "機密クライアントの PKCE を、方針の定数が必須にする。既定は必須とする",
  reason:
    "RFC 9700 の 2.1.1 は、機密クライアントの PKCE の使用を RECOMMENDED とし、公開クライアントには MUST で求める。RFC 7636 の 5 は、PKCE に対応しないクライアントを受け付けてよい (MAY) とする。saniwa は、機密クライアントに PKCE を必須とするかを、モデルの方針の定数 confidentialPkceRequired に置き、既定を必須とする。検査は両方の値を扱う。この方針は、IdP の設定項目に移す予定である。",
  relates: [rfc9700PkceConfidentialRecommended, pkceServerMayAcceptNonPkce],
});

export const credentialVerdictFromEnvironment = defineDecision({
  id: "saniwa/model/credential-verdict-from-environment",
  title: "認証情報の照合の結果を、環境が選ぶ値として検査する",
  reason:
    "秘密の比較、JWT の署名と必須クレームの検証、jti の再使用の検出は、各言語のプラグインが持つ外部関数であり、Quint では計算しない。モデル検査では、外部関数が返す照合の結果 (成功か失敗か) を、アクションが任意に選ぶ。純粋関数は、提示された認証方法と照合の結果を受け取って判定する。外部関数が契約どおりに照合することは、モデル検査ではなく、契約の条項とテストベクターが担う。",
});

export const constantTimeSecretComparison = defineDecision({
  id: "saniwa/client-auth/constant-time-secret",
  title: "秘密の比較は、比較の時間から値を推測されない方法で行う",
  reason:
    "client_secret の比較に、異なる位置で打ち切る比較を使うと、比較の時間の差から登録済みの秘密を1文字ずつ推測できる。取得した要求に、比較の方法を定める文は無い。saniwa は、外部関数 verifyClientSecret の契約に、比較の時間から登録済みの秘密を推測できない方法 (定数時間の比較) を条項として書く。長さの異なる値の比較にも同じ方法を使う。",
});

export const missingVerifierRejected = defineDecision({
  id: "saniwa/pkce/missing-verifier-rejected",
  title: "code_challenge があるコードの交換で code_verifier が無ければ拒否する",
  reason:
    "RFC 7636 の 4.6 は、code_verifier から計算した値が保持した code_challenge と等しくないときに invalid_grant を返すことを定める。code_verifier を提示しない交換が、この「等しくないとき」に当たるかを定める文は、取得した要求に無い。saniwa は、code_verifier が無ければ計算できず、保持した code_challenge と等しいとは言えないため、invalid_grant で拒否する。",
  relates: [pkceVerify],
});

export const fiveAuthMethods = defineDecision({
  id: "saniwa/client-auth/five-methods",
  title: "認証方法を OpenID Connect が定める5つに限る",
  reason:
    "RFC 6749 の 2.3 は、認可サーバーが安全性の要件を満たす形式のクライアント認証を受け付けてよい (MAY) とし、OpenID Connect Dynamic Client Registration 1.0 の 2 は、拡張が他の認証方法を定めてよい (MAY) とする。saniwa は、client_secret_basic、client_secret_post、client_secret_jwt、private_key_jwt、none の5つに限る。相互 TLS などの他の認証方法は、必要になったときに加える。",
  relates: [rfcClientAuthAnyForm, dcrTokenEndpointAuthMethodExtensions],
});

export const challengeMethodBounds = defineDecision({
  id: "saniwa/pkce/method-length-bound",
  title: "code_challenge_method の文字列の長さに上限を置く",
  reason: "code_challenge_method の文字列の長さの上限を定める要求は取得したデータに無い。検査する入力の大きさを抑えるため、16文字までと決めた。",
});

export const challengeMethodRepresentatives = defineDecision({
  id: "saniwa/model/challenge-method-representatives",
  title: "code_challenge_method の文字列を代表値で検査する",
  reason: "Quint は文字列の比較を代表値の同一性で扱うため、検査には S256、plain、未知の方法の3つの代表値を使う。代表値以外の文字列は検査していない。",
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
  createAuthenticates,
  noDuplicateAccount,
  selectRequired,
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
  publicClientsUseNone,
  nativeClientsArePublic,
  asymmetricAuthWarned,
  bodyCredentialsWarned,
  authenticateBeforeCode,
  foreignCodeTreatedAsReplay,
  pkceS256Only,
  pkceMethodNeedsChallenge,
  confidentialPkceDefault,
  credentialVerdictFromEnvironment,
  constantTimeSecretComparison,
  missingVerifierRejected,
  fiveAuthMethods,
  challengeMethodBounds,
  challengeMethodRepresentatives,
] as const;
