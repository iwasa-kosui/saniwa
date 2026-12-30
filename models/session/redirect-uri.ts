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
  ClientId,
  ClientRegistration,
  RedirectUri,
  registrationKit,
  SchemeLabel,
  UriError,
  UriHost,
  UriParts,
  UriScheme,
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
        redirectUris: setLit(RedirectUri, RedirectUri.lit("https://client.example/callback")),
      }),
    ],
    [
      ClientId.lit("c2"),
      ClientRegistration.make({
        applicationType: some(ApplicationType.of("Web")),
        redirectUris: setLit(RedirectUri, RedirectUri.lit("https://client.example/callback/")),
      }),
    ],
    [
      ClientId.lit("c3"),
      ClientRegistration.make({
        applicationType: some(ApplicationType.of("Native")),
        redirectUris: setLit(RedirectUri, RedirectUri.lit("com.example.app:/callback"), RedirectUri.lit("http://127.0.0.1:8080/callback")),
      }),
    ],
    [
      ClientId.lit("c4"),
      ClientRegistration.make({
        applicationType: some(ApplicationType.of("Web")),
        redirectUris: setLit(RedirectUri, RedirectUri.lit("https://127.0.0.1:8443/callback")),
      }),
    ],
  ]),
  {
    id: "session/registration/clients",
    title: "クライアントごとに application_type と登録済みの redirect_uri を固定する",
    basis: [
      stricter(
        rq.rfcRegistrationRequired,
        "登録を求める対象を公開クライアントなどに絞らず、すべてのクライアントに redirect_uri の登録を求める。client type (機密か公開か) はモデルに無く、application_type は別の概念として扱う。",
      ),
      applies(rq.rfc8252RecordClientType),
      partial(rq.rfc8252NativeRegistered, "ネイティブクライアントの登録内容に application_type の native を記録することだけを扱う。公開クライアントへの分類は扱わない。"),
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
        ],
      },
      left.eq(right),
    ),
);

export const interpretUri = extern1Failing(
  {
    name: "interpretUri",
    summary:
      "redirect_uri をスキーム、ホスト、ポート、パス、クエリに分ける。解釈できないか、解釈した結果を元の形に組み立て直しても元の文字列に一致しなければ失敗を返す",
    runtime: "std.uri.parse",
    constraint: {
      id: "session/redirect-uri/interpret",
      title: "redirect_uri を部品に分ける。元の文字列と一致しない解釈は失敗とする",
      basis: [byDecision(dec.uriParts), byDecision(dec.canonicalUri)],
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
        basis: [byDecision(dec.absoluteUriOnly), byDecision(dec.canonicalUri)],
      },
    ),
);

export const schemeLabelCount = fn1(
  spec("schemeLabelCount", "スキームをピリオドで区切った要素の数を返す"),
  param("scheme", UriScheme),
  intT,
  (scheme) => split(scheme, ".", SchemeLabel).listFold(int(0), "count", "label", (count) => count.add(int(1))),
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

const unparseableNoMatch: ConstraintSpec = {
  id: "session/redirect-uri/unparseable-no-match",
  title: "解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない",
  basis: [byDecision(dec.canonicalUri)],
};

export const isLoopbackUri = fn1(
  spec("isLoopbackUri", "redirect_uri のホストがループバックのホストか判定する"),
  param("uri", RedirectUri),
  boolT,
  (uri) =>
    matchResult(parseRedirectUri.call(uri), {
      Ok: arm("parts", (parts) =>
        constraint(
          {
            id: "session/redirect-uri/loopback-host",
            title: "redirect_uri のホストが、ループバックのホストである",
            basis: [
              applies(rq.coreRedirectUriNativeHttp),
              partial(rq.rfc8252LoopbackPort, "loopback IP の IP リテラルを扱う。localhost は設計判断による。"),
              byDecision(dec.localhostPortException),
            ],
          },
          loopbackHosts.contains(parts.get("host")),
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
          byDecision(dec.canonicalUri),
        ],
      },
      left.get("scheme").eq(right.get("scheme"))
        .and(left.get("host").eq(right.get("host")))
        .and(left.get("path").eq(right.get("path")))
        .and(left.get("query").eq(right.get("query")))
        .and(left.get("userinfo").not())
        .and(right.get("userinfo").not())
        .and(left.get("fragment").not())
        .and(right.get("fragment").not()),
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
    "認可リクエストの redirect_uri が、登録済みの redirect_uri に一致するか判定する。登録済みの値との完全一致か、ネイティブクライアントのループバックでポートだけが異なる場合に一致とする",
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
          title: "ネイティブクライアントのループバックの redirect_uri は、ポート番号だけを無視して一致とする",
          basis: [
            applies(rq.rfc9700PortException),
            applies(rq.rfc8252LoopbackPort),
            partial(rq.rfc9700RedirectExact, "例外の対象だけを扱う。例外を除く完全一致は uriExactMatch が扱う。"),
            partial(rq.rfc8252RegisterCompleteRedirectUri, "ループバックの例外の対象だけを扱う。"),
            byDecision(dec.localhostPortException),
          ],
        },
        applicationType.eq(native)
          .and(isLoopbackUri.call(registered))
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
          title: "redirect_uri は、絶対 URI として解釈でき、解釈した結果が元の文字列と一致する",
          basis: [
            byDecision(dec.absoluteUriOnly),
            byDecision(dec.canonicalUri),
            partial(rq.dcrVerifyConstraints, "登録する redirect_uri を判定できる形に解釈できることだけを扱う。"),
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
            holds: parts.get("fragment").not(),
          },
          {
            member: "NoUserinfo",
            constraint: {
              id: "session/registration/no-userinfo",
              title: "redirect_uri は userinfo を含まない",
              basis: [byDecision(dec.noUserinfo)],
            },
            field: "redirectUris",
            severity: "violation",
            holds: parts.get("userinfo").not(),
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
              title: "ネイティブクライアントの redirect_uri は localhost をホストにしない。推奨されないが許す",
              basis: [applies(rq.rfc8252LocalhostDiscouraged), byDecision(dec.localhostWarned)],
            },
            field: "redirectUris",
            severity: "warning",
            holds: parts.get("host").neq(UriHost.lit("localhost")),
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
  (registration) => ({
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
  }),
);

export const redirectUriFns = [
  uriExactMatch,
  parseRedirectUri,
  schemeLabelCount,
  effectiveApplicationType,
  isLoopbackUri,
  uriPartsEqualExceptPort,
  redirectUriEqualExceptPort,
  redirectUriMatches,
  mergeFindings,
  redirectUriFindings,
  registrationFindings,
] as const;
