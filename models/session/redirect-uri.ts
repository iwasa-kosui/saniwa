import {
  applies,
  arm,
  because,
  bool,
  boolT,
  byDecision,
  constant,
  constraint,
  err,
  extern1Failing,
  fn1,
  fn2,
  fn3,
  int,
  intT,
  mapLit,
  mapOf,
  matchOption,
  matchResult,
  none,
  ok,
  optionOf,
  partial,
  resultOf,
  ruleFn1,
  ruleFn2,
  ruleGate,
  setLit,
  setOf,
  some,
  split,
  stricter,
} from "../../src/dsl/core.ts";
import type { ConstraintSpec, FnSpec, P, T } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import {
  ApplicationType,
  ClientAuthMethod,
  ClientId,
  ClientRegistration,
  ClientType,
  RedirectUri,
  registrationKit,
  HostLabel,
  SchemeLabel,
  UriError,
  UriHost,
  UriFragment,
  UriParts,
  UriScheme,
  UriUserinfo,
} from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

const web = ApplicationType.of("Web");
const native = ApplicationType.of("Native");
const https = UriScheme.lit("https");
const http = UriScheme.lit("http");

export const registeredClients = constant(
  "registeredClients",
  mapOf(ClientId, ClientRegistration),
  mapLit(ClientId, ClientRegistration, [
    [
      ClientId.lit("c1"),
      ClientRegistration.make({
        applicationType: none(ApplicationType),
        clientType: ClientType.of("Confidential"),
        tokenEndpointAuthMethod: none(ClientAuthMethod),
        redirectUris: setLit(RedirectUri, RedirectUri.lit("https://client.example/callback")),
      }),
    ],
    [
      ClientId.lit("c2"),
      ClientRegistration.make({
        applicationType: some(ApplicationType.of("Web")),
        clientType: ClientType.of("Public"),
        tokenEndpointAuthMethod: some(ClientAuthMethod.of("None")),
        redirectUris: setLit(RedirectUri, RedirectUri.lit("https://client.example/callback/")),
      }),
    ],
    [
      ClientId.lit("c3"),
      ClientRegistration.make({
        applicationType: some(ApplicationType.of("Native")),
        clientType: ClientType.of("Public"),
        tokenEndpointAuthMethod: some(ClientAuthMethod.of("None")),
        redirectUris: setLit(
          RedirectUri,
          RedirectUri.lit("com.example.app:/callback"),
          RedirectUri.lit("http://127.0.0.1:8080/callback"),
          RedirectUri.lit("https://127.0.0.1:8443/callback"),
        ),
      }),
    ],
    [
      ClientId.lit("c4"),
      ClientRegistration.make({
        applicationType: some(ApplicationType.of("Web")),
        clientType: ClientType.of("Confidential"),
        tokenEndpointAuthMethod: some(ClientAuthMethod.of("PrivateKeyJwt")),
        redirectUris: setLit(RedirectUri, RedirectUri.lit("https://127.0.0.1:8443/callback")),
      }),
    ],
  ]),
  {
    id: "session/registration/clients",
    title: "クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する",
    basis: [
      stricter(
        rq.rfcRegistrationRequired,
        "登録を求める対象を公開クライアントなどに絞らず、すべてのクライアントに redirect_uri の登録を求める。client type (機密か公開か) は application_type とは別に持つ。",
      ),
      applies(rq.rfc8252RecordClientType),
      applies(rq.rfcClientTypeNoAssume),
      partial(rq.rfcClientTypeConfidential, "機密クライアントの定義を、client type の値 Confidential として登録内容に持つことだけを扱う。"),
      partial(rq.rfcClientTypePublic, "公開クライアントの定義を、client type の値 Public として登録内容に持つことだけを扱う。"),
      partial(rq.dcrTokenEndpointAuthMethodOptional, "トークンエンドポイントの認証方法を登録内容に持ち、省略できることだけを扱う。"),
      partial(rq.rfc8252NativeRegistered, "ネイティブクライアントを公開クライアントとして登録内容に記録することを扱う。インスタンスごとの秘密を払い出す仕組みを使う場合の例外は扱わない。"),
      partial(rq.rfc8252ClaimedHttpsRegistration, "登録内容に application_type を記録することだけを扱う。"),
      byDecision(dec.fixedRedirectUris),
      byDecision(dec.applicationTypeSeparate),
    ],
  },
);

export const loopbackHosts = constant(
  "loopbackHosts",
  setOf(UriHost),
  setLit(UriHost, UriHost.lit("127.0.0.1"), UriHost.lit("[::1]"), UriHost.lit("localhost")),
  {
    id: "session/redirect-uri/loopback-hosts",
    title: "ループバックのホストは 127.0.0.1、[::1]、localhost とする",
    basis: [
      applies(rq.coreRedirectUriNativeHttp),
      partial(rq.dcrNativeSchemes, "loopback URL のホスト名だけを扱う。スキームは別の規則が扱う。"),
      partial(rq.rfc8252LoopbackPort, "loopback IP の IP リテラルを扱う。localhost は設計判断による。"),
      byDecision(dec.localhostPortException),
      byDecision(dec.loopbackLiteralHosts),
    ],
  },
);

export const uriExactMatch = fn2(
  spec("uriExactMatch", "redirect_uri が文字列として完全一致するか判定する"),
  param("left", RedirectUri),
  param("right", RedirectUri),
  boolT,
  (left, right) =>
    constraint(
      {
        id: "session/redirect-uri/exact-match",
        title: "redirect_uri は文字列として完全に一致する",
        basis: [
          partial(rq.rfc9700RedirectExact, "ポート番号の例外を除く完全一致を扱う。例外は redirectUriMatches が扱う。"),
          applies(rq.rfc9700ExactEqual),
          applies(rq.coreRedirectUriExact),
          applies(rq.dcrRedirectUrisExact),
          partial(rq.rfc8252RegisterCompleteRedirectUri, "完全一致の判定だけを扱う。ループバックの例外は redirectUriMatches が扱う。"),
          applies(rq.rfc3986SimpleStringIdentical),
          partial(rq.rfc3986SimpleStringCodepoint, "文字列の等価判定だけを扱う。比較の単位は、実行時の言語の文字列の等価比較に委ねる。"),
        ],
      },
      left.eq(right),
    ),
);

export const interpretUri = extern1Failing(
  {
    name: "interpretUri",
    summary:
      "redirect_uri を、スキーム、権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメントに分ける。構文に合わないか、ホストがパーセントエンコードを含むか、スキームかホストに大文字を含むか、ホストが末尾のドットで終わるか、http と https でホストが無ければ、失敗を返す",
    runtime: "std.uri.parse",
    constraint: {
      id: "session/redirect-uri/interpret",
      title: "redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする",
      basis: [
        byDecision(dec.uriParts),
        byDecision(dec.verbatimUri),
        byDecision(dec.lowercaseSchemeAndHost),
        byDecision(dec.noPercentEncodedHost),
        byDecision(dec.noTrailingDotHost),
        byDecision(dec.httpRequiresHost),
      ],
    },
    contract: {
      vectors: "tests/vectors/uri-interpretation.json",
      clauses: [
        {
          id: "syntax",
          text: "入力は RFC 3986 の URI の構文 (scheme \":\" hier-part [\"?\" query] [\"#\" fragment]) に従う。従わなければ Unparseable を返す。スキームは ALPHA で始まり、ALPHA、DIGIT、+、-、. が続く。使える文字は、unreserved (英数字と -._~)、sub-delims (!$&'()*+,;=)、: と @ と / と ?、パーセントエンコードだけである。空白、制御文字、DEL、逆スラッシュ、二重引用符、< > ^ ` { | }、ASCII 以外の文字、角括弧 (IP リテラルの外) を含めば Unparseable を返す。空文字列と、スキームの無い相対参照も Unparseable を返す。",
        },
        {
          id: "percent-encoding",
          text: "% の後に16進数が2桁続かない入力は、スキーム以外のどの部品にあっても、Unparseable を返す。パーセントエンコードの16進数は、大文字と小文字のどちらも受け入れ、変えない。パーセントエンコードを復号しない。",
        },
        {
          id: "verbatim",
          text: "各部品は入力の部分文字列とする。正規化しない。大文字小文字、パーセントエンコード、既定のポートの明示、パスのドット、パスの無い URI、IPv4 と IPv6 の別表記を、入力のまま返す。部品を scheme、\":\"、権限部 (\"//\"、userinfo と \"@\"、ホスト、\":\" とポート)、パス、\"?\" とクエリ、\"#\" とフラグメントの順に並べると、入力に一致する。",
        },
        {
          id: "authority",
          text: "スキームの後の部分が // で始まれば、権限部があるとし (hasAuthority は真)、次の / か ? か # か入力の終わりまでを権限部とする。// で始まらなければ、権限部が無いとし (hasAuthority は偽)、userinfo は None、ホストは空文字列、ポートは None とし、残りをパスとする。権限部があってホストが空の URI (file:///x) は、権限部が無い URI (a:/x) と区別する。",
        },
        {
          id: "userinfo",
          text: "権限部に @ があれば、@ より前を userinfo (Some) とし、空文字列も Some とする。@ が無ければ None とする。@ が2つ以上あるか、userinfo に使えない文字を含めば Unparseable を返す。userinfo を拒否するかは、この関数の外の規則が決める。",
        },
        {
          id: "host-name",
          text: "角括弧で始まらないホストは、unreserved、sub-delims、パーセントエンコードだけから成る登録名とし、空でもよい。IPv4 の別表記 (127.1、2130706433、0x7f.0.0.1、127.000.000.001) は登録名として扱い、変えない。ホストとポートは最初の : で分ける。: が2つ以上あれば Unparseable を返す。",
        },
        {
          id: "host-percent-encoding",
          text: "ホストにパーセントエンコード (% とそれに続く2桁) を含めば、すべてのスキームで PercentEncodedHost を返す。ホストを復号しない。% の後に16進数が2桁続かない入力は、この条項でなく Unparseable を返す。userinfo、パス、クエリ、フラグメントのパーセントエンコードは、この条項の対象にせず、受け入れて変えない。国際化ドメイン名は、xn-- で始まる ASCII の表記で受け入れる。",
        },
        {
          id: "host-trailing-dot",
          text: "ホストが . で終わる (localhost.、127.0.0.1.、client.example.、. だけ) 場合は、すべてのスキームで TrailingDotHost を返す。ホストの先頭のドット (.localhost) と、途中の空の要素 (a..b) は、この条項の対象にせず、受け入れて変えない。IP リテラルの後ろにドットを続けた入力は、構文に合わないため Unparseable を返す。",
        },
        {
          id: "host-literal",
          text: "[ で始まるホストは、対応する ] までを IP リテラルとし、角括弧を含めてホストとする。中身は RFC 3986 の IPv6address (:: による省略は1回まで、16進数は1桁から4桁、末尾に IPv4address を置ける) か IPvFuture でなければならない。違えば、] の後に : 以外の文字が続く場合も、Unparseable を返す。ゾーン ID は受け入れない。IPv6 の別表記 (0:0:0:0:0:0:0:1、::0001) は、変えずに返す。",
        },
        {
          id: "port",
          text: "ホストの後に : があれば、その後ろをポートとする。ポートは1桁以上の10進数で、値が0以上65535以下でなければならない。: の後ろが空、数字以外を含む、符号や 0x を含む、65535 を超える場合は、Unparseable を返す。先頭の0は残す。: が無ければ None とする。",
        },
        {
          id: "query-fragment",
          text: "最初の # より後ろをフラグメントとし、その前の最初の ? より後ろをクエリとする。? や # が無ければ None、あって後ろが空なら Some の空文字列とし、空と無しを区別する。クエリとフラグメントに使える文字は、pchar と / と ? である。フラグメントに # を含めば Unparseable を返す。",
        },
        {
          id: "lowercase",
          text: "スキームかホストに ASCII の大文字を含めば NotLowercase を返す。IPv6 の16進数と IPvFuture の v も対象とする。パス、クエリ、フラグメント、userinfo の大文字と、userinfo とパスのパーセントエンコードの16進数 (%4A など) は対象にしない。大文字を小文字に変えない。",
        },
        {
          id: "http-host",
          text: "スキームが http か https のとき、権限部が無いか、ホストが空であれば MissingHost を返す。他のスキームは、権限部やホストが無くてもよい。",
        },
        {
          id: "failure-order",
          text: "複数の失敗が当てはまるときは、Unparseable、PercentEncodedHost、NotLowercase、TrailingDotHost、MissingHost の順に優先して返す。構文に合わない入力には、他の4つを返さない。",
        },
      ],
    },
  },
  param("uri", RedirectUri),
  UriParts,
  UriError,
);

export const parseRedirectUri = fn1(
  spec("parseRedirectUri", "redirect_uri を部品に分ける。解釈できなければ失敗を返す"),
  param("uri", RedirectUri),
  resultOf(UriParts, UriError),
  (uri) =>
    matchResult(
      interpretUri.call(uri),
      {
        Ok: arm("parts", (parts) => ok(parts, UriError)),
        Err: arm("failure", (failure) => err(UriParts, failure)),
      },
      {
        id: "session/redirect-uri/interpretation",
        title: "解釈できない redirect_uri は、失敗として返す",
        basis: [
          partial(rq.rfc6749RedirectAbsolute, "スキームを持つ URI の構文に合わない文字列を、失敗として返すことだけを扱う。フラグメントを含まない点は、登録時の規則が扱う。"),
          byDecision(dec.verbatimUri),
        ],
      },
    ),
);

export const schemeLabelCount = fn1(
  spec("schemeLabelCount", "スキームをピリオドで区切った要素の数を返す"),
  param("scheme", UriScheme),
  intT,
  (scheme) => split(scheme, ".", SchemeLabel).listFold(int(0), "count", "label", (count) => count.add(int(1))),
);

export const isLocalhostName = fn1(
  spec("isLocalhostName", "ホストをピリオドで区切った最後の要素が localhost か判定する"),
  param("host", UriHost),
  boolT,
  (host) =>
    split(host, ".", HostLabel).listFold(bool(false), "found", "label", (_found, label) =>
      constraint(
        {
          id: "session/redirect-uri/localhost-name",
          title: "ホストの最後の要素が localhost である",
          basis: [applies(rq.rfc8252LocalhostDiscouraged), byDecision(dec.localhostNamesWarned)],
        },
        label.eq(HostLabel.lit("localhost")),
      )),
);

export const effectiveApplicationType = fn1(
  spec("effectiveApplicationType", "登録内容の application_type を返す。省略されていれば web とする"),
  param("declared", optionOf(ApplicationType)),
  ApplicationType,
  (declared) =>
    matchOption(declared, {
      Some: arm("declaredType", (declaredType) => declaredType),
      None: because(
        {
          id: "session/registration/application-type-default",
          title: "application_type が省略されていれば web とする",
          basis: [applies(rq.dcrApplicationTypeDefault), byDecision(dec.applicationTypeSeparate)],
        },
        () => ApplicationType.of("Web"),
      ),
    }),
);

export const effectiveAuthMethod = fn1(
  spec("effectiveAuthMethod", "登録内容のトークンエンドポイントの認証方法を返す。省略されていれば client_secret_basic とする"),
  param("declared", optionOf(ClientAuthMethod)),
  ClientAuthMethod,
  (declared) =>
    matchOption(declared, {
      Some: arm("declaredMethod", (declaredMethod) => declaredMethod),
      None: because(
        {
          id: "session/registration/auth-method-default",
          title: "認証方法が省略されていれば client_secret_basic とする",
          basis: [
            applies(rq.coreClientAuthDefault),
            applies(rq.dcrTokenEndpointAuthMethodDefault),
            partial(rq.dcrTokenEndpointAuthMethodOptional, "認証方法を省略できる点だけを扱う。"),
            byDecision(dec.fiveAuthMethods),
          ],
        },
        () => ClientAuthMethod.of("ClientSecretBasic"),
      ),
    }),
);

const unparseableNoMatch: ConstraintSpec = {
  id: "session/redirect-uri/unparseable-no-match",
  title: "解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない",
  basis: [byDecision(dec.verbatimUri)],
};

export const isHttpLoopbackUri = fn1(
  spec("isHttpLoopbackUri", "redirect_uri のスキームが http で、ホストがループバックのホストか判定する"),
  param("uri", RedirectUri),
  boolT,
  (uri) =>
    matchResult(parseRedirectUri.call(uri), {
      Ok: arm("parts", (parts) =>
        constraint(
          {
            id: "session/redirect-uri/http-loopback",
            title: "redirect_uri のスキームが http で、ホストが、ループバックのホストである",
            basis: [
              applies(rq.coreRedirectUriNativeHttp),
              partial(rq.rfc8252LoopbackPort, "loopback IP の IP リテラルを扱う。localhost は設計判断による。"),
              byDecision(dec.localhostPortException),
              byDecision(dec.loopbackExceptionHttpOnly),
              byDecision(dec.loopbackLiteralHosts),
            ],
          },
          parts.get("scheme").eq(http).and(loopbackHosts.contains(parts.get("host"))),
        )),
      Err: because(unparseableNoMatch, () => bool(false)),
    }),
);

export const uriPartsEqualExceptPort = fn2(
  spec("uriPartsEqualExceptPort", "2つの URI の部品が、ポート以外すべて一致し、どちらも userinfo とフラグメントを含まないか判定する"),
  param("left", UriParts),
  param("right", UriParts),
  boolT,
  (left, right) =>
    constraint(
      {
        id: "session/redirect-uri/equal-except-port",
        title: "ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない",
        basis: [
          applies(rq.rfc8252LoopbackExactExceptPort),
          partial(rq.rfc9700PortException, "ポート以外が一致することだけを扱う。ポートを無視してよい対象は redirectUriMatches が決める。"),
          byDecision(dec.noUserinfo),
          byDecision(dec.verbatimUri),
        ],
      },
      left.get("scheme").eq(right.get("scheme"))
        .and(left.get("hasAuthority").eq(right.get("hasAuthority")))
        .and(left.get("host").eq(right.get("host")))
        .and(left.get("path").eq(right.get("path")))
        .and(left.get("query").eq(right.get("query")))
        .and(left.get("userinfo").eq(none(UriUserinfo)))
        .and(right.get("userinfo").eq(none(UriUserinfo)))
        .and(left.get("fragment").eq(none(UriFragment)))
        .and(right.get("fragment").eq(none(UriFragment))),
    ),
);

export const redirectUriEqualExceptPort = fn2(
  spec("redirectUriEqualExceptPort", "2つの redirect_uri が、ポート以外の元の文字列として一致するか判定する。どちらかが解釈できなければ一致としない"),
  param("left", RedirectUri),
  param("right", RedirectUri),
  boolT,
  (left, right) =>
    matchResult(parseRedirectUri.call(left), {
      Ok: arm("leftParts", (leftParts) =>
        matchResult(parseRedirectUri.call(right), {
          Ok: arm("rightParts", (rightParts) => uriPartsEqualExceptPort.call(leftParts, rightParts)),
          Err: because(unparseableNoMatch, () => bool(false)),
        })),
      Err: because(unparseableNoMatch, () => bool(false)),
    }),
);

export const redirectUriMatches = fn3(
  spec(
    "redirectUriMatches",
    "認可リクエストの redirect_uri が、登録済みの redirect_uri に一致するか判定する。登録済みの値との完全一致か、ネイティブクライアントの http のループバックでポートだけが異なる場合に一致とする",
  ),
  param("applicationType", ApplicationType),
  param("registered", RedirectUri),
  param("requested", RedirectUri),
  boolT,
  (applicationType, registered, requested) =>
    uriExactMatch.call(registered, requested).or(
      constraint(
        {
          id: "session/redirect-uri/loopback-port-exception",
          title: "ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする",
          basis: [
            applies(rq.rfc9700PortException),
            applies(rq.rfc8252LoopbackPort),
            partial(rq.rfc9700RedirectExact, "例外の対象だけを扱う。例外を除く完全一致は uriExactMatch が扱う。"),
            partial(rq.rfc8252RegisterCompleteRedirectUri, "ループバックの例外の対象だけを扱う。"),
            byDecision(dec.localhostPortException),
            byDecision(dec.loopbackExceptionHttpOnly),
          ],
        },
        applicationType.eq(native)
          .and(isHttpLoopbackUri.call(registered))
          .and(isHttpLoopbackUri.call(requested))
          .and(redirectUriEqualExceptPort.call(registered, requested)),
      ),
    ),
);

export const mergeFindings = fn2(
  spec("mergeFindings", "違反、警告、評価できない規則の3つの集合を、それぞれ和集合にする"),
  param("left", registrationKit.findings),
  param("right", registrationKit.findings),
  registrationKit.findings,
  (left, right) =>
    registrationKit.findings.make({
      violations: left.get("violations").union(right.get("violations")),
      warnings: left.get("warnings").union(right.get("warnings")),
      unevaluated: left.get("unevaluated").union(right.get("unevaluated")),
    }),
);

export const redirectUriFindings = ruleFn2(
  spec("redirectUriFindings", "クライアントの種別を踏まえ、登録する1つの redirect_uri が反する規則を、違反と警告と評価できない規則に分けて集める"),
  registrationKit,
  param("applicationType", ApplicationType),
  param("uri", RedirectUri),
  (applicationType, uri) => {
    const isWeb = applicationType.eq(web);
    const isNative = applicationType.eq(native);
    return {
      gate: ruleGate({
        member: "UriInterpretable",
        constraint: {
          id: "session/registration/uri-interpretable",
          title: "redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ",
          basis: [
            partial(rq.rfc6749RedirectAbsolute, "スキームを持つ URI の構文に合うことだけを扱う。フラグメントを含まない点は、NoFragment の規則が扱う。"),
            byDecision(dec.verbatimUri),
            byDecision(dec.lowercaseSchemeAndHost),
            byDecision(dec.httpRequiresHost),
            partial(rq.dcrVerifyConstraints, "登録する redirect_uri を判定できる形に解釈できることだけを扱う。"),
            partial(rq.rfc3986SchemeLowercase, "スキームの正規形が小文字であることに合わせ、小文字のスキームだけを受け入れる。スキームを定める文書への要求は扱わない。"),
            stricter(rq.rfc3986HostCaseInsensitive, "大文字小文字を区別しない扱いを採らない。大文字を含むホストを、小文字のホストと同じ送り先とみなさず、登録で拒否し、照合では文字列として区別する。"),
            partial(rq.rfc3986HostLowercase, "小文字を使うことを、大文字を含むホストの拒否として扱う。生成と正規化はしない。"),
          ],
        },
        field: "redirectUris",
        value: parseRedirectUri.call(uri),
        rules: (parts) => [
          {
            member: "NoFragment",
            constraint: {
              id: "session/registration/no-fragment",
              title: "redirect_uri はフラグメントを含まない",
              basis: [applies(rq.rfcRedirectFragment), applies(rq.dcrVerifyConstraints)],
            },
            field: "redirectUris",
            severity: "violation",
            holds: parts.get("fragment").eq(none(UriFragment)),
          },
          {
            member: "NoUserinfo",
            constraint: {
              id: "session/registration/no-userinfo",
              title: "redirect_uri は userinfo を含まない",
              basis: [
                byDecision(dec.noUserinfo),
                stricter(rq.rfc9110UserinfoRecipient, "http と https に限らず、すべてのスキームの URI で、信頼できない出所かを問わず、userinfo を誤りとして扱う。SHOULD を例外なく適用する。"),
                stricter(rq.rfc3986UserinfoDeprecated, "user:password の形式だけでなく、userinfo そのものを拒否する。"),
                stricter(rq.rfc9110UserinfoDeprecated, "user:password の形式だけでなく、userinfo そのものを拒否する。"),
              ],
            },
            field: "redirectUris",
            severity: "violation",
            holds: parts.get("userinfo").eq(none(UriUserinfo)),
          },
          {
            member: "WebNoHttp",
            appliesWhen: isWeb,
            constraint: {
              id: "session/registration/web-no-http",
              title: "web クライアントは http の redirect_uri を登録しない",
              basis: [
                applies(rq.rfc9700NoHttpRedirect),
                applies(rq.dcrRejectHttp),
                stricter(rq.coreRedirectUriHttpConfidential, "MAY を適用せず、機密クライアントにも http を許さない。RFC 9700 に従う。"),
                stricter(rq.dcrWebHttps, "Implicit Grant を使う web クライアントに限る要求を、すべての web クライアントに適用する。"),
                stricter(rq.coreRedirectUriHttps, "SHOULD を例外なく適用し、web クライアントに https だけを許す。"),
                stricter(rq.rfcRedirectTls, "SHOULD を例外なく適用し、web クライアントに TLS を使う https だけを許す。"),
                partial(rq.rfc9700NoUnencrypted, "認可レスポンスの宛先が https であることだけを保証する。応答の送信はモデルに無い。"),
                byDecision(dec.followRfc9700Http),
              ],
            },
            field: "redirectUris",
            severity: "violation",
            holds: parts.get("scheme").neq(http),
          },
          {
            member: "WebNoCustomScheme",
            appliesWhen: isWeb,
            constraint: {
              id: "session/registration/web-no-custom-scheme",
              title: "web クライアントは独自スキームの redirect_uri を登録しない",
              basis: [
                byDecision(dec.noCustomScheme),
                stricter(rq.coreRedirectUriAlternateScheme, "MAY を web クライアントには適用しない。独自スキームはネイティブクライアントにだけ許す。"),
              ],
            },
            field: "redirectUris",
            severity: "violation",
            holds: parts.get("scheme").eq(https).or(parts.get("scheme").eq(http)),
          },
          {
            member: "NativeHttpLoopbackOnly",
            appliesWhen: isNative,
            constraint: {
              id: "session/registration/native-http-loopback-only",
              title: "ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る",
              basis: [
                applies(rq.rfc9700NoHttpRedirect),
                partial(rq.dcrNativeSchemes, "http はループバックに限る点だけを扱う。https を許す点は設計判断による。"),
                partial(rq.coreRedirectUriNativeHttp, "http を許すホストを、localhost と loopback の IP リテラルに限る点だけを扱う。"),
                partial(rq.rfc8252ClaimedHttpsPrefer, "https の redirect_uri を許す点だけを扱う。"),
                byDecision(dec.nativeAllowsHttps),
              ],
            },
            field: "redirectUris",
            severity: "violation",
            holds: parts.get("scheme").neq(http).or(loopbackHosts.contains(parts.get("host"))),
          },
          {
            member: "NativeSchemeHasPeriod",
            appliesWhen: isNative,
            constraint: {
              id: "session/registration/native-scheme-has-period",
              title: "ネイティブクライアントの独自スキームは、ピリオドを含む",
              basis: [
                stricter(rq.rfc8252RejectNoPeriodScheme, "SHOULD を必ず適用し、ピリオドを含まない独自スキームを例外なく拒否する。"),
                stricter(rq.rfc8252EnforceReverseDomain, "SHOULD を必ず適用する。ただし、ドメイン名を逆順にしたものかは確認せず、ピリオドの有無だけを確認する。"),
                partial(rq.rfc8252PrivateUseScheme, "ピリオドを含むことだけを確認する。管理するドメイン名を逆順にしたものかは確認しない。"),
                applies(rq.dcrNativeExtraConstraints),
                partial(rq.coreRedirectUriAlternateScheme, "ネイティブクライアントに独自スキームを許す点だけを扱う。"),
              ],
            },
            field: "redirectUris",
            severity: "violation",
            holds: parts.get("scheme").eq(https).or(parts.get("scheme").eq(http)).or(schemeLabelCount.call(parts.get("scheme")).gt(int(1))),
          },
          {
            member: "NativeLocalhostWarned",
            appliesWhen: isNative,
            constraint: {
              id: "session/registration/native-localhost-warned",
              title: "ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す",
              basis: [applies(rq.rfc8252LocalhostDiscouraged), byDecision(dec.localhostWarned), byDecision(dec.localhostNamesWarned)],
            },
            field: "redirectUris",
            severity: "warning",
            holds: isLocalhostName.call(parts.get("host")).not(),
          },
        ],
      }),
    };
  },
);

export const registrationFindings = ruleFn1(
  spec(
    "registrationFindings",
    "クライアントの登録内容から、反する規則を、違反と警告と評価できない規則に分けて集める。違反が空なら適合とする",
  ),
  registrationKit,
  param("registration", ClientRegistration),
  (registration) => {
    const isPublic = registration.get("clientType").eq(ClientType.of("Public"));
    const isConfidential = registration.get("clientType").eq(ClientType.of("Confidential"));
    const method = effectiveAuthMethod.call(registration.get("tokenEndpointAuthMethod"));
    const noMethod = ClientAuthMethod.of("None");
    return {
    rules: [
      {
        member: "RedirectUrisPresent",
        constraint: {
          id: "session/registration/redirect-uris-present",
          title: "redirect_uri を1つ以上登録する",
          basis: [applies(rq.dcrRedirectUrisRequired)],
        },
        field: "redirectUris",
        severity: "violation",
        holds: registration.get("redirectUris").size().gt(int(0)),
      },
      {
        member: "PublicClientNoAuthentication",
        appliesWhen: isPublic,
        constraint: {
          id: "session/registration/public-client-no-authentication",
          title: "公開クライアントのトークンエンドポイントの認証方法は none である",
          basis: [
            partial(rq.rfcClientAuthPublicNoRely, "公開クライアントの認証を識別に使わないことを、認証方法を none に限ることで満たす。"),
            partial(rq.coreClientAuthNone, "認証方法 none の定義のうち、トークンエンドポイントで認証しないことだけを扱う。"),
            partial(rq.rfcClientTypePublic, "公開クライアントが認証情報の秘密を保てないことを、認証方法を none に限る根拠として扱う。"),
            byDecision(dec.publicClientsUseNone),
          ],
        },
        field: "tokenEndpointAuthMethod",
        severity: "violation",
        holds: method.eq(noMethod),
      },
      {
        member: "ConfidentialClientAuthenticates",
        appliesWhen: isConfidential,
        constraint: {
          id: "session/registration/confidential-client-authenticates",
          title: "機密クライアントのトークンエンドポイントの認証方法は none ではない",
          basis: [
            partial(rq.rfcClientAuthConfidential, "認証方法を定めることだけを扱う。認証方法が認可サーバーの安全性の要件に適するかは扱わない。"),
            partial(rq.rfcClientTypeConfidential, "機密クライアントが認証情報の秘密を保てることを、認証方法を必須とする根拠として扱う。"),
            stricter(rq.rfc9700ClientAuthEnforce, "SHOULD を、実施できるかにかかわらず適用する。機密クライアントには必ず認証方法を定め、none を許さない。"),
            partial(rq.coreTokenRequestClientAuth, "機密クライアントに登録した方法での認証を求める要求に対し、登録で none を許さないことだけを扱う。認証の判定は authenticateClient が扱う。"),
          ],
        },
        field: "tokenEndpointAuthMethod",
        severity: "violation",
        holds: method.neq(noMethod),
      },
      {
        member: "NativeClientIsPublic",
        appliesWhen: effectiveApplicationType.call(registration.get("applicationType")).eq(native),
        constraint: {
          id: "session/registration/native-client-is-public",
          title: "ネイティブのクライアントは公開クライアントとして登録する",
          basis: [
            partial(
              rq.rfc8252NativeRegistered,
              "ネイティブアプリを公開クライアントとして登録することを、application_type が native のクライアントに適用する。インスタンスごとの秘密を払い出す仕組みを使う場合の例外は扱わない。",
            ),
            byDecision(dec.nativeClientsArePublic),
          ],
        },
        field: "clientType",
        severity: "violation",
        holds: isPublic,
      },
      {
        member: "ClientSecretPostWarned",
        constraint: {
          id: "session/registration/client-secret-post-warned",
          title: "認証方法に client_secret_post を選ばない。推奨されないが許す",
          basis: [
            applies(rq.rfcClientPasswordBodyNotRecommended),
            partial(rq.coreClientAuthPost, "client_secret_post を認証方法として定めることだけを扱う。"),
            byDecision(dec.bodyCredentialsWarned),
          ],
        },
        field: "tokenEndpointAuthMethod",
        severity: "warning",
        holds: method.neq(ClientAuthMethod.of("ClientSecretPost")),
      },
      {
        member: "SymmetricSecretWarned",
        appliesWhen: isConfidential.and(method.neq(noMethod)),
        constraint: {
          id: "session/registration/symmetric-secret-warned",
          title: "機密クライアントの認証方法に、非対称の暗号を使う private_key_jwt を選ぶ。推奨されるが、共有の秘密を使う方法も許す",
          basis: [
            partial(rq.rfc9700ClientAuthAsymmetric, "非対称の暗号を使う認証方法のうち、private_key_jwt だけを扱う。相互 TLS は認証方法に無い。"),
            byDecision(dec.asymmetricAuthWarned),
          ],
        },
        field: "tokenEndpointAuthMethod",
        severity: "warning",
        holds: method.eq(ClientAuthMethod.of("PrivateKeyJwt")),
      },
    ],
    finish: (own) =>
      mergeFindings.call(
        own,
        registration.get("redirectUris").fold(registrationKit.empty(), "found", "uri", (found, uri) =>
          mergeFindings.call(
            found,
            redirectUriFindings.call(effectiveApplicationType.call(registration.get("applicationType")), uri),
          )),
      ),
    };
  },
);

export const redirectUriFns = [
  uriExactMatch,
  parseRedirectUri,
  schemeLabelCount,
  isLocalhostName,
  effectiveApplicationType,
  effectiveAuthMethod,
  isHttpLoopbackUri,
  uriPartsEqualExceptPort,
  redirectUriEqualExceptPort,
  redirectUriMatches,
  mergeFindings,
  redirectUriFindings,
  registrationFindings,
] as const;
