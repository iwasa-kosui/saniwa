import {
  abstractFn1,
  abstractInteger,
  abstractRepresentatives,
  bool,
  byDecision,
  err,
  ifElse,
  int,
  ModelDefinitionError,
  none,
  ok,
  partial,
  setLit,
  setOf,
  some,
} from "../../src/dsl/core.ts";
import { clientRepresentatives, logicalTime, oidcRepresentatives, promptRepresentatives, uriPartsRepresentatives } from "./decisions.ts";
import { parseServerUri } from "./id-token.ts";
import { includesOpenid } from "./parameters.ts";
import { isLocalhostName, parseRedirectUri, schemeLabelCount } from "./redirect-uri.ts";
import { pkceS256, pkceVerifierFormat, rfc9700RedirectExact } from "./requirements.ts";
import { parsePrompt, s256Challenge } from "./rules.ts";
import {
  ChallengeMethodParam,
  ClientSecret,
  ClientState,
  ErrorCode,
  GrantTypeParam,
  HeaderValue,
  MetadataValue,
  CodeChallenge,
  CodeVerifier,
  Duration,
  Nonce,
  Prompt,
  PromptError,
  PromptParam,
  RedirectUri,
  ResponseTypeParam,
  ScopeParam,
  ScopeToken,
  ServerUri,
  UriError,
  UriHost,
  UriFragment,
  UriParts,
  UriPath,
  UriPort,
  UriQuery,
  UriScheme,
  UriUserinfo,
} from "./types.ts";

export const verifierRepresentatives = [
  ["verifier_rfc", "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"],
  ["verifier_a", "A".repeat(43)],
  ["verifier_b", "B-._~".repeat(9)],
] as const;

export const secretRepresentatives = [
  ["secret_1", "secret-of-client-1"],
  ["secret_2", "secret-of-client-2"],
] as const;

export const nonceRepresentatives = [
  ["nonce_1", "n-0S6_WzA2Mj"],
  ["nonce_2", "n-other"],
] as const;

export const scopeTable = [
  ["scope_openid", "openid", true],
  ["scope_openid_profile", "openid profile", true],
  ["scope_empty", "", false],
  ["scope_profile", "profile", false],
  ["scope_similar", "openid2 OpenID", false],
] as const;

export const responseTypeRepresentatives = [
  ["response_type_code", "code"],
  ["response_type_empty", ""],
  ["response_type_token", "token"],
] as const;

export const challengeMethodRepresentatives = [
  ["method_s256", "S256"],
  ["method_empty", ""],
  ["method_plain", "plain"],
] as const;

export const clientStateRepresentatives = [
  ["client_state_1","af0ifjsldkj"],
  ["client_state_2","xyz ?&=%"],
] as const;

export const errorCodeRepresentatives = [
  ["error_invalid_request","invalid_request"],
  ["error_login_required","login_required"],
  ["error_account_selection_required","account_selection_required"],
  ["error_consent_required","consent_required"],
  ["error_access_denied","access_denied"],
  ["error_unsupported_response_type","unsupported_response_type"],
  ["error_invalid_scope","invalid_scope"],
  ["error_request_not_supported","request_not_supported"],
  ["error_request_uri_not_supported","request_uri_not_supported"],
  ["error_invalid_client","invalid_client"],
  ["error_invalid_grant","invalid_grant"],
  ["error_unsupported_grant_type","unsupported_grant_type"],
] as const;

export const headerRepresentatives = [
  ["header_basic","Basic realm=\"op\", charset=\"UTF-8\""],
  ["header_no_store","no-store"],
  ["header_no_cache","no-cache"],
  ["header_bearer","Bearer"],
] as const;

export const grantTypeRepresentatives = [
  ["grant_type_code","authorization_code"],
  ["grant_type_empty",""],
  ["grant_type_refresh","refresh_token"],
] as const;

export const metadataRepresentatives = [
  ["metadata_query","query"],
  ["metadata_public","public"],
  ["metadata_rs256","RS256"],
  ["metadata_client_secret_basic","client_secret_basic"],
  ["metadata_client_secret_post","client_secret_post"],
  ["metadata_none","none"],
  ["metadata_login","login"],
  ["metadata_consent","consent"],
  ["metadata_select_account","select_account"],
  ["metadata_create","create"],
] as const;

export const serverUriRepresentatives = [
  ["server_issuer", "https://op.example"],
  ["server_authorize", "https://op.example/authorize"],
  ["server_token", "https://op.example/token"],
  ["server_jwks", "https://op.example/jwks"],
] as const;

export const redirectRepresentatives = [
  ["uri_callback", "https://client.example/callback"],
  ["uri_callback_slash", "https://client.example/callback/"],
  ["uri_attacker", "https://attacker.example/callback"],
  ["uri_http", "http://client.example/callback"],
  ["uri_custom", "com.example.app:/callback"],
  ["uri_loopback", "http://127.0.0.1:8080/callback"],
  ["uri_loopback_port", "http://127.0.0.1:9090/callback"],
  ["uri_loopback_path", "http://127.0.0.1:8080/other"],
  ["uri_loopback_host", "http://localhost:8080/callback"],
  ["uri_web_loopback", "https://127.0.0.1:8443/callback"],
  ["uri_web_loopback_port", "https://127.0.0.1:9443/callback"],
] as const;

type UriLabel = (typeof redirectRepresentatives)[number][0];

export const uriPartsTable: readonly (readonly [UriLabel, {
  readonly scheme: string;
  readonly hasAuthority: boolean;
  readonly host: string;
  readonly port: string | undefined;
  readonly path: string;
}])[] = [
  ["uri_callback", { scheme: "https", hasAuthority: true, host: "client.example", port: undefined, path: "/callback" }],
  ["uri_callback_slash", { scheme: "https", hasAuthority: true, host: "client.example", port: undefined, path: "/callback/" }],
  ["uri_attacker", { scheme: "https", hasAuthority: true, host: "attacker.example", port: undefined, path: "/callback" }],
  ["uri_http", { scheme: "http", hasAuthority: true, host: "client.example", port: undefined, path: "/callback" }],
  ["uri_custom", { scheme: "com.example.app", hasAuthority: false, host: "", port: undefined, path: "/callback" }],
  ["uri_loopback", { scheme: "http", hasAuthority: true, host: "127.0.0.1", port: "8080", path: "/callback" }],
  ["uri_loopback_port", { scheme: "http", hasAuthority: true, host: "127.0.0.1", port: "9090", path: "/callback" }],
  ["uri_loopback_path", { scheme: "http", hasAuthority: true, host: "127.0.0.1", port: "8080", path: "/other" }],
  ["uri_loopback_host", { scheme: "http", hasAuthority: true, host: "localhost", port: "8080", path: "/callback" }],
  ["uri_web_loopback", { scheme: "https", hasAuthority: true, host: "127.0.0.1", port: "8443", path: "/callback" }],
  ["uri_web_loopback_port", { scheme: "https", hasAuthority: true, host: "127.0.0.1", port: "9443", path: "/callback" }],
];

export const serverUriPaths: readonly (readonly [string, string])[] = [
  ["https://op.example", ""],
  ["https://op.example/authorize", "/authorize"],
  ["https://op.example/token", "/token"],
  ["https://op.example/jwks", "/jwks"],
];

export const schemeRepresentatives = [
  ["scheme_https", "https"],
  ["scheme_http", "http"],
  ["scheme_custom", "com.example.app"],
] as const;

export const hostRepresentatives = [
  ["host_client", "client.example"],
  ["host_attacker", "attacker.example"],
  ["host_none", ""],
  ["host_v4", "127.0.0.1"],
  ["host_v6", "[::1]"],
  ["host_localhost", "localhost"],
  ["host_op", "op.example"],
] as const;

export const pathRepresentatives = [
  ["path_callback", "/callback"],
  ["path_callback_slash", "/callback/"],
  ["path_other", "/other"],
  ["path_none", ""],
  ["path_authorize", "/authorize"],
  ["path_token", "/token"],
  ["path_jwks", "/jwks"],
] as const;

export const portRepresentatives = [
  ["port_8080", "8080"],
  ["port_9090", "9090"],
  ["port_8443", "8443"],
  ["port_9443", "9443"],
] as const;

export const userinfoRepresentatives = [["userinfo_user", "user"]] as const;

export const fragmentRepresentatives = [["fragment_frag", "frag"]] as const;

export const queryRepresentatives = [["query_state", "state=1"]] as const;

const uriValueOf = (label: UriLabel): string => {
  const found = redirectRepresentatives.find(([l]) => l === label);
  if (found === undefined) throw new ModelDefinitionError(`代表値 ${label} がありません`);
  return found[1];
};

export const challengeRepresentatives = [
  ["challenge_rfc", "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"],
  ["challenge_a", "DwBzhbb51LfusnSGBa_hqYSgo7-j8BTQnip4TOnlzRo"],
  ["challenge_b", "pOoFNs4Qje-pc0nZvxglrdYdw9CD46n7taP4WyEKbDU"],
] as const;

export const promptTable = [
  ["prompt_empty", "", []],
  ["prompt_none", "none", ["None"]],
  ["prompt_login", "login", ["Login"]],
  ["prompt_consent", "consent", ["Consent"]],
  ["prompt_select_account", "select_account", ["SelectAccount"]],
  ["prompt_create", "create", ["Create"]],
  ["prompt_none_login", "none login", ["None", "Login"]],
  ["prompt_create_login", "create login", ["Create", "Login"]],
  ["prompt_login_consent", "login consent", ["Login", "Consent"]],
  ["prompt_select_account_login", "select_account login", ["SelectAccount", "Login"]],
  ["prompt_select_account_login_consent", "select_account login consent", ["SelectAccount", "Login", "Consent"]],
  ["prompt_unknown", "bogus", undefined],
  ["prompt_double_space", "login  consent", undefined],
  ["prompt_upper", "LOGIN", undefined],
] as const;

export const typeAbstractions = [
  abstractRepresentatives(
    RedirectUri,
    redirectRepresentatives.map(([label, value]) => [label, value] as const),
    [
      "解釈できない URI (構文に合わない文字列、大文字を含むスキームとホスト、ホストの無い http) と、別表記の URI (大文字小文字、パーセントエンコード、既定のポートの明示、パスの無い URI、IPv6 の別表記) と、userinfo とフラグメントを含む URI は代表値に無く、検査していない。完全一致と、ポート以外の部品の一致だけを扱う。",
    ],
    {
      id: "session/model/redirect-uri-representatives",
      title: "redirect_uri を11個の代表値で検査する",
      basis: [partial(rfc9700RedirectExact, "完全一致と、ポート番号だけを無視する照合の判定を、11個の代表値の同一性と相違で確認する。")],
    },
  ),
  abstractRepresentatives(
    UriScheme,
    schemeRepresentatives.map(([label, value]) => [label, value] as const),
    ["スキームは3つの代表値だけを扱う。大文字小文字の違いと、他のスキームは検査していない。"],
    {
      id: "session/model/uri-scheme-representatives",
      title: "URI のスキームを代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    UriHost,
    hostRepresentatives.map(([label, value]) => [label, value] as const),
    ["ホストは7つの代表値だけを扱う。大文字小文字の違いと、ホストの接尾辞だけが異なる値と、IPv6 の別表記は検査していない。"],
    {
      id: "session/model/uri-host-representatives",
      title: "URI のホストを代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    UriPath,
    pathRepresentatives.map(([label, value]) => [label, value] as const),
    ["パスは7つの代表値だけを扱う。パーセントエンコードの違いと、ドット区間を含む値は検査していない。"],
    {
      id: "session/model/uri-path-representatives",
      title: "URI のパスを代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    UriPort,
    portRepresentatives.map(([label, value]) => [label, value] as const),
    ["ポートは4つの代表値だけを扱う。既定のポートの明示と、先頭に0を持つ値は検査していない。"],
    {
      id: "session/model/uri-port-representatives",
      title: "URI のポートを代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    UriUserinfo,
    userinfoRepresentatives.map(([label, value]) => [label, value] as const),
    ["userinfo を持つ代表の URI は無い。userinfo の違いは検査していない。"],
    {
      id: "session/model/uri-userinfo-representatives",
      title: "URI の userinfo を代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    UriFragment,
    fragmentRepresentatives.map(([label, value]) => [label, value] as const),
    ["フラグメントを持つ代表の URI は無い。フラグメントの違いは検査していない。"],
    {
      id: "session/model/uri-fragment-representatives",
      title: "URI のフラグメントを代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    UriQuery,
    queryRepresentatives.map(([label, value]) => [label, value] as const),
    ["クエリを持つ代表の URI は無い。クエリの違いは検査していない。"],
    {
      id: "session/model/uri-query-representatives",
      title: "URI のクエリを代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ClientSecret,
    secretRepresentatives,
    ["client_secret は2つの代表値だけを扱う。長さの上限と文字集合、秘密の保存の方法、比較にかかる時間は検査していない。"],
    {
      id: "session/model/client-secret-representatives",
      title: "client_secret を代表値で検査する",
      basis: [byDecision(clientRepresentatives)],
    },
  ),
  abstractRepresentatives(
    CodeVerifier,
    verifierRepresentatives,
    ["code_verifier の形式の検査 (長さ 43 から 128、文字集合) は境界での検証として扱い、モデル検査では確認していない。"],
    {
      id: "session/model/code-verifier-representatives",
      title: "code_verifier を代表値で検査する",
      basis: [partial(pkceVerifierFormat, "形式の検査は境界での検証として扱い、検査には代表値だけを使う。")],
    },
  ),
  abstractRepresentatives(
    CodeChallenge,
    challengeRepresentatives,
    ["code_challenge の形式の検査は、モデル検査では確認していない。"],
    {
      id: "session/model/code-challenge-representatives",
      title: "code_challenge を代表値で検査する",
      basis: [partial(pkceS256, "計算結果の形式の検査は境界での検証として扱い、検査には代表値だけを使う。")],
    },
  ),
  abstractRepresentatives(
    PromptParam,
    promptTable.map(([label, value]) => [label, value] as const),
    ["prompt の文字列は、代表値以外の文字列と長さの上限をモデル検査では確認していない。"],
    {
      id: "session/model/prompt-param-representatives",
      title: "prompt の文字列を代表値で検査する",
      basis: [byDecision(promptRepresentatives)],
    },
  ),
  abstractRepresentatives(
    Nonce,
    nonceRepresentatives,
    ["nonce は2つの代表値だけを扱う。長さの上限と文字集合は検査していない。"],
    {
      id: "session/model/nonce-representatives",
      title: "nonce を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ScopeParam,
    scopeTable.map(([label, value]) => [label, value] as const),
    ["scope は5つの代表値だけを扱う。長さの上限と、連続する空白は検査していない。"],
    {
      id: "session/model/scope-param-representatives",
      title: "scope を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ScopeToken,
    [["scope_token_openid", "openid"]],
    ["scope の1つの値は openid だけを扱う。区切った結果は、対応表で検査する。"],
    {
      id: "session/model/scope-token-representatives",
      title: "scope の1つの値を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ResponseTypeParam,
    responseTypeRepresentatives,
    ["response_type は3つの代表値だけを扱う。複数の値を空白で区切った response_type は検査していない。"],
    {
      id: "session/model/response-type-representatives",
      title: "response_type を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ChallengeMethodParam,
    challengeMethodRepresentatives,
    ["code_challenge_method は3つの代表値だけを扱う。"],
    {
      id: "session/model/challenge-method-representatives",
      title: "code_challenge_method を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ClientState,
    clientStateRepresentatives,
    ["認可リクエストの state は2つの代表値だけを扱う。長さの上限と、クエリへの符号化は検査していない。"],
    {
      id: "session/model/client-state-representatives",
      title: "認可リクエストの state を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ErrorCode,
    errorCodeRepresentatives,
    ["エラーコードは、規則が返す値だけを扱う。"],
    {
      id: "session/model/error-code-representatives",
      title: "エラーコードを代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    HeaderValue,
    headerRepresentatives,
    ["応答のヘッダーの値は、規則が返す値だけを扱う。"],
    {
      id: "session/model/header-value-representatives",
      title: "応答のヘッダーの値を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    GrantTypeParam,
    grantTypeRepresentatives,
    ["grant_type は3つの代表値だけを扱う。"],
    {
      id: "session/model/grant-type-representatives",
      title: "grant_type を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    MetadataValue,
    metadataRepresentatives,
    ["メタデータの値は、規則が返す値だけを扱う。"],
    {
      id: "session/model/metadata-value-representatives",
      title: "メタデータの値を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ServerUri,
    serverUriRepresentatives,
    ["発行者の識別子とエンドポイントは、既定の設定の値だけを扱う。設定の規則に反する値は、評価器の単体テストで確認する。"],
    {
      id: "session/model/server-uri-representatives",
      title: "発行者の識別子とエンドポイントを代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractInteger(Duration, ["期間の単位の換算と上限 (86400 秒) の検査は範囲外。モデルでは秒を論理時刻の目盛りとして扱う。"], {
    id: "session/model/duration-integer",
    title: "期間を整数の論理時刻で扱う",
    basis: [byDecision(logicalTime)],
  }),
];

export const fnAbstractions = [
  abstractFn1(
    s256Challenge,
    [
      "SHA-256 と base64url の計算の正しさは確認していない。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。",
      "代表値以外の code_verifier は存在しないものとして扱う。",
    ],
    {
      id: "session/model/s256-table",
      title: "S256 の計算を代表値の対応表に置き換える",
      basis: [partial(pkceS256, "SHA-256 と base64url の計算を、代表値の対応表に置き換える。")],
    },
    (verifier) =>
      ifElse(
        verifier.eq(CodeVerifier.lit(verifierRepresentatives[0][1])),
        CodeChallenge.lit(challengeRepresentatives[0][1]),
        ifElse(
          verifier.eq(CodeVerifier.lit(verifierRepresentatives[1][1])),
          CodeChallenge.lit(challengeRepresentatives[1][1]),
          CodeChallenge.lit(challengeRepresentatives[2][1]),
        ),
      ),
  ),
  abstractFn1(
    parsePrompt,
    [
      "空白区切りの分解の一般的な振る舞い (任意の長さと並び) は確認していない。代表値の入力だけを確認する。",
      "代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。",
    ],
    {
      id: "session/model/prompt-parse-table",
      title: "prompt の分解を代表値の対応表に置き換える",
      basis: [byDecision(promptRepresentatives)],
    },
    (raw) =>
      promptTable.reduceRight(
        (rest, [, value, members]) =>
          ifElse(
            raw.eq(PromptParam.lit(value)),
            members === undefined
              ? err(setOf(Prompt), PromptError.of("UnknownValue"))
              : ok(setLit(Prompt, ...members.map((m) => Prompt.of(m))), PromptError),
            rest,
          ),
        err(setOf(Prompt), PromptError.of("UnknownValue")),
      ),
  ),
  abstractFn1(
    parseRedirectUri,
    [
      "URI の解釈の一般的な振る舞いは確認していない。代表の URI の入力だけを確認する。解釈の失敗は、代表値に無い入力だけで起きるため、検査していない。",
      "代表の URI と部品の対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。",
    ],
    {
      id: "session/model/uri-parse-table",
      title: "redirect_uri の解釈を、代表の URI と部品の対応表に置き換える",
      basis: [byDecision(uriPartsRepresentatives)],
    },
    (uri) =>
      uriPartsTable.reduceRight(
        (rest, [label, parts]) =>
          ifElse(
            uri.eq(RedirectUri.lit(uriValueOf(label))),
            ok(
              UriParts.make({
                scheme: UriScheme.lit(parts.scheme),
                hasAuthority: bool(parts.hasAuthority),
                userinfo: none(UriUserinfo),
                host: UriHost.lit(parts.host),
                port: parts.port === undefined ? none(UriPort) : some(UriPort.lit(parts.port)),
                path: UriPath.lit(parts.path),
                query: none(UriQuery),
                fragment: none(UriFragment),
              }),
              UriError,
            ),
            rest,
          ),
        err(UriParts, UriError.of("Unparseable")),
      ),
  ),
  abstractFn1(
    includesOpenid,
    ["空白区切りの分解の一般的な振る舞いは確認していない。代表値の入力だけを確認する。", "代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/scope-openid-table",
      title: "scope に openid があるかの判定を、代表値の対応表に置き換える",
      basis: [byDecision(oidcRepresentatives)],
    },
    (scope) => scope.eq(ScopeParam.lit("openid")).or(scope.eq(ScopeParam.lit("openid profile"))),
  ),
  abstractFn1(
    parseServerUri,
    ["既定の設定の URI の入力だけを確認する。対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/server-uri-parse-table",
      title: "発行者の識別子とエンドポイントの解釈を、既定の設定の URI と部品の対応表に置き換える",
      basis: [byDecision(oidcRepresentatives)],
    },
    (uri) =>
      serverUriPaths.reduceRight(
        (rest, [value, path]) =>
          ifElse(
            uri.eq(ServerUri.lit(value)),
            ok(
              UriParts.make({
                scheme: UriScheme.lit("https"),
                hasAuthority: bool(true),
                userinfo: none(UriUserinfo),
                host: UriHost.lit("op.example"),
                port: none(UriPort),
                path: UriPath.lit(path),
                query: none(UriQuery),
                fragment: none(UriFragment),
              }),
              UriError,
            ),
            rest,
          ),
        err(UriParts, UriError.of("Unparseable")),
      ),
  ),
  abstractFn1(
    schemeLabelCount,
    ["スキームの代表値の入力だけを確認する。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/scheme-label-count-table",
      title: "スキームの要素の数を、代表値の対応表に置き換える",
      basis: [byDecision(uriPartsRepresentatives)],
    },
    (scheme) =>
      ifElse(
        scheme.eq(UriScheme.lit("com.example.app")),
        int(3),
        ifElse(scheme.eq(UriScheme.lit("https")).or(scheme.eq(UriScheme.lit("http"))), int(1), int(0)),
      ),
  ),
  abstractFn1(
    isLocalhostName,
    ["ホストの代表値の入力だけを確認する。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。localhost の下位の名前は代表値に無く、検査していない。"],
    {
      id: "session/model/localhost-name-table",
      title: "localhost の名前の判定を、ホストの代表値の対応表に置き換える",
      basis: [byDecision(uriPartsRepresentatives)],
    },
    (host) => host.eq(UriHost.lit("localhost")),
  ),
];
