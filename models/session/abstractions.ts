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
import { addressMemberNames, everyClaimName } from "./claims.ts";
import { hasDotSegment, parseClientIdentifier } from "./client-document.ts";
import { clientIdentifierRepresentatives, clientRepresentatives, digestTables, logicalTime, oidcRepresentatives, promptRepresentatives, uriPartsRepresentatives } from "./decisions.ts";
import { parseServerUri } from "./id-token.ts";
import { grantedScope, parseRegisteredScopes, requestedScopes } from "./oauth-scope.ts";
import { browserIdOf, codeIdOf, requestBindingOf, secretDigestOf, tokenIdOf } from "./confidential-values.ts";
import { isAddressHost, isLocalhostName, parseRedirectUri, schemeLabelCount } from "./redirect-uri.ts";
import { pkceS256, pkceVerifierFormat, rfc9700RedirectExact } from "./requirements.ts";
import { parsePrompt, s256Challenge } from "./rules.ts";
import {
  AccessToken,
  AcrValue,
  AddressMember,
  AddressText,
  AuthorizationCode,
  Birthdate,
  DisplayText,
  EmailAddress,
  LanguageTag,
  PhoneNumber,
  TimeZoneName,
  WebUri,
  BrowserId,
  BrowserSecret,
  ChallengeMethodParam,
  ClaimName,
  ClientId,
  ClientSecret,
  ClientState,
  ErrorCode,
  GrantTypeParam,
  HeaderValue,
  MetadataValue,
  CodeChallenge,
  CodeId,
  CodeVerifier,
  Duration,
  Nonce,
  Prompt,
  PromptError,
  PromptParam,
  RedirectUri,
  RequestBindingId,
  RequestSecret,
  ResponseTypeParam,
  GrantedScope,
  Scope,
  ScopeParam,
  RegisteredScopeError,
  ScopeToken,
  SecretDigest,
  ServerUri,
  TokenId,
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
  ["secret_1", "secret-of-client-1-abcdefghijklmnopqrstuvwx"],
  ["secret_2", "secret-of-client-2-abcdefghijklmnopqrstuvwx"],
] as const;

export const digestRepresentatives = [
  ["digest_1", "SEo5Oba9s6cF06CdL5Qqorx0wpXIDpia33J-AUzdFwQ"],
  ["digest_2", "vkQFZd9v6QSgA2ovLfLpPJgAY_JFGmmFAZzWD5ZosZ4"],
] as const;

export const codeRepresentatives = [
  ["code_1", "code-1-abcdefghijklmnopqrstuvwxyz0123456789"],
  ["code_2", "code-2-abcdefghijklmnopqrstuvwxyz0123456789"],
] as const;

export const accessTokenRepresentatives = [
  ["token_1", "token-1-abcdefghijklmnopqrstuvwxyz012345678"],
  ["token_2", "token-2-abcdefghijklmnopqrstuvwxyz012345678"],
  ["token_3", "token-3-abcdefghijklmnopqrstuvwxyz012345678"],
] as const;

export const browserRepresentatives = [
  ["browser_1", "browser-1-abcdefghijklmnopqrstuvwxyz0123456"],
  ["browser_2", "browser-2-abcdefghijklmnopqrstuvwxyz0123456"],
  ["browser_3", "browser-3-abcdefghijklmnopqrstuvwxyz0123456"],
  ["browser_4", "browser-4-abcdefghijklmnopqrstuvwxyz0123456"],
  ["browser_5", "browser-5-abcdefghijklmnopqrstuvwxyz0123456"],
  ["browser_6", "browser-6-abcdefghijklmnopqrstuvwxyz0123456"],
] as const;

export const requestSecretRepresentatives = [
  ["request_1", "request-1-abcdefghijklmnopqrstuvwxyz0123456"],
  ["request_2", "request-2-abcdefghijklmnopqrstuvwxyz0123456"],
  ["request_3", "request-3-abcdefghijklmnopqrstuvwxyz0123456"],
] as const;

export const claimValueRepresentatives = {
  displayText: [["display_1", "display text"]],
  emailAddress: [["email_1", "user@example.com"]],
  phoneNumber: [["phone_1", "+12025550101"]],
  birthdate: [["birthdate_1", "2000-01-01"]],
  timeZone: [["zone_1", "Etc/UTC"]],
  language: [["language_1", "en-US"]],
  addressText: [["address_1", "address text"]],
  webUri: [["web_1", "https://www.example.com/"]],
} as const;

export const nonceRepresentatives = [
  ["nonce_1", "n-0S6_WzA2Mj"],
  ["nonce_2", "n-other"],
] as const;

export const scopeTable = [
  ["scope_openid", "openid", ["Openid"]],
  ["scope_openid_profile", "openid profile", ["Openid", "Profile"]],
  ["scope_openid_email", "openid email", ["Openid", "Email"]],
  ["scope_openid_contact", "openid address phone", ["Openid", "Address", "Phone"]],
  ["scope_empty", "", []],
  ["scope_profile", "profile", ["Profile"]],
  ["scope_similar", "openid2 OpenID", []],
] as const;

const scopeWords = [["Openid", "openid"], ["Profile", "profile"], ["Email", "email"], ["Address", "address"], ["Phone", "phone"]] as const;

export const grantedScopeTable = scopeWords
  .reduce<readonly (readonly (typeof scopeWords)[number][])[]>((subsets, entry) => [...subsets, ...subsets.map((subset) => [...subset, entry])], [[]])
  .map((subset) => [subset.map(([member]) => member), subset.map(([, word]) => word).join(" ")] as const);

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
  ["header_bearer_realm","Bearer realm=\"op\""],
  ["header_bearer_invalid_request","Bearer realm=\"op\", error=\"invalid_request\""],
  ["header_bearer_invalid_token","Bearer realm=\"op\", error=\"invalid_token\""],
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
  ["server_userinfo", "https://op.example/userinfo"],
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
  ["uri_address", "https://192.0.2.1/callback"],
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
  ["uri_address", { scheme: "https", hasAuthority: true, host: "192.0.2.1", port: undefined, path: "/callback" }],
];

export const serverUriPaths: readonly (readonly [string, string])[] = [
  ["https://op.example", ""],
  ["https://op.example/authorize", "/authorize"],
  ["https://op.example/token", "/token"],
  ["https://op.example/userinfo", "/userinfo"],
  ["https://op.example/jwks", "/jwks"],
];

export const clientIdentifierTable = [
  ["client_document", "https://client.example/client.json", "client.example"],
  ["attacker_document", "https://attacker.example/client.json", "attacker.example"],
] as const;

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
  ["host_address", "192.0.2.1"],
] as const;

export const pathRepresentatives = [
  ["path_callback", "/callback"],
  ["path_callback_slash", "/callback/"],
  ["path_other", "/other"],
  ["path_none", ""],
  ["path_authorize", "/authorize"],
  ["path_token", "/token"],
  ["path_jwks", "/jwks"],
  ["path_userinfo", "/userinfo"],
  ["path_root", "/"],
  ["path_client_document", "/client.json"],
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

export const acrRepresentatives = [["acr_password", "https://op.example/acr/password"]] as const;

export const typeAbstractions = [
  abstractRepresentatives(
    AcrValue,
    acrRepresentatives,
    ["認証の水準は1つの代表値だけを扱う。設定に値が無い場合は検査していない。"],
    {
      id: "session/model/acr-representatives",
      title: "認証の水準を表す値を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    RedirectUri,
    redirectRepresentatives.map(([label, value]) => [label, value] as const),
    [
      "解釈できない URI (構文に合わない文字列、大文字を含むスキームとホスト、ホストの無い http) と、別表記の URI (大文字小文字、パーセントエンコード、既定のポートの明示、パスの無い URI、IPv6 の別表記) と、userinfo とフラグメントを含む URI は代表値に無く、検査していない。完全一致と、ポート以外の部品の一致だけを扱う。",
    ],
    {
      id: "session/model/redirect-uri-representatives",
      title: "redirect_uri を12個の代表値で検査する",
      basis: [partial(rfc9700RedirectExact, "完全一致と、ポート番号だけを無視する照合の判定を、12個の代表値の同一性と相違で確認する。")],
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
    ["ホストは8つの代表値だけを扱う。大文字小文字の違いと、ホストの接尾辞だけが異なる値と、IPv6 の別表記は検査していない。"],
    {
      id: "session/model/uri-host-representatives",
      title: "URI のホストを代表値で検査する",
      basis: [byDecision(uriPartsRepresentatives)],
    },
  ),
  abstractRepresentatives(
    UriPath,
    pathRepresentatives.map(([label, value]) => [label, value] as const),
    ["パスは10個の代表値だけを扱う。パーセントエンコードの違いと、ドット区間を含む値は検査していない。"],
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
    SecretDigest,
    digestRepresentatives,
    ["ダイジェストは、2つの client_secret の代表値に対応する値だけを扱う。"],
    {
      id: "session/model/secret-digest-representatives",
      title: "client_secret のダイジェストを代表値で検査する",
      basis: [byDecision(digestTables)],
    },
  ),
  abstractRepresentatives(
    AuthorizationCode,
    codeRepresentatives,
    ["認可コードは2つの代表値だけを扱う。推測のしにくさは検査していない。"],
    {
      id: "session/model/authorization-code-representatives",
      title: "認可コードを代表値で検査する",
      basis: [byDecision(digestTables)],
    },
  ),
  abstractRepresentatives(
    AccessToken,
    accessTokenRepresentatives,
    ["アクセストークンは3つの代表値だけを扱う。推測のしにくさは検査していない。"],
    {
      id: "session/model/access-token-representatives",
      title: "アクセストークンを代表値で検査する",
      basis: [byDecision(digestTables)],
    },
  ),
  abstractRepresentatives(
    BrowserSecret,
    browserRepresentatives,
    ["ブラウザを識別する Cookie の値は6つの代表値だけを扱う。推測のしにくさは検査していない。"],
    {
      id: "session/model/browser-secret-representatives",
      title: "ブラウザを識別する Cookie の値を代表値で検査する",
      basis: [byDecision(digestTables)],
    },
  ),
  abstractRepresentatives(
    RequestSecret,
    requestSecretRepresentatives,
    ["認可リクエストごとの Cookie の値は3つの代表値だけを扱う。推測のしにくさは検査していない。"],
    {
      id: "session/model/request-secret-representatives",
      title: "認可リクエストごとの Cookie の値を代表値で検査する",
      basis: [byDecision(digestTables)],
    },
  ),
  abstractRepresentatives(
    DisplayText,
    claimValueRepresentatives.displayText,
    ["表示用の文字列は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/display-text-representatives",
      title: "表示用の文字列を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    EmailAddress,
    claimValueRepresentatives.emailAddress,
    ["メールアドレスは1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/email-address-representatives",
      title: "メールアドレスを代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    PhoneNumber,
    claimValueRepresentatives.phoneNumber,
    ["電話番号は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/phone-number-representatives",
      title: "電話番号を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    Birthdate,
    claimValueRepresentatives.birthdate,
    ["生年月日は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/birthdate-representatives",
      title: "生年月日を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    TimeZoneName,
    claimValueRepresentatives.timeZone,
    ["タイムゾーンは1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/time-zone-representatives",
      title: "タイムゾーンを代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    LanguageTag,
    claimValueRepresentatives.language,
    ["言語は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/language-tag-representatives",
      title: "言語を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    AddressText,
    claimValueRepresentatives.addressText,
    ["住所の文字列は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/address-text-representatives",
      title: "住所の文字列を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    WebUri,
    claimValueRepresentatives.webUri,
    ["profile、picture、website の URIは1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。"],
    {
      id: "session/model/web-uri-representatives",
      title: "profile、picture、website の URIを代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    AddressMember,
    addressMemberNames.map((name) => [`member_${name}`, name] as const),
    ["住所のメンバーの名前は、規則が返す値だけを扱う。"],
    {
      id: "session/model/address-member-name-representatives",
      title: "住所のメンバーの名前を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ClaimName,
    everyClaimName.map((name) => [`claim_${name}`, name] as const),
    ["クレームの名前は、規則が返す値だけを扱う。"],
    {
      id: "session/model/claim-name-representatives",
      title: "クレームの名前を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    ClientSecret,
    secretRepresentatives,
    ["client_secret は2つの代表値だけを扱う。長さと文字集合、比較にかかる時間は検査していない。"],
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
    ["openid", "profile", "email", "address", "phone"].map((value) => [`scope_token_${value}`, value] as const),
    ["scope の1つの値は、規則が対応する5つだけを扱う。区切った結果は、対応表で検査する。"],
    {
      id: "session/model/scope-token-representatives",
      title: "scope の1つの値を代表値で検査する",
      basis: [byDecision(oidcRepresentatives)],
    },
  ),
  abstractRepresentatives(
    GrantedScope,
    grantedScopeTable.map(([members, value]) => [`granted_scope_${members.length === 0 ? "empty" : value.replaceAll(" ", "_")}`, value] as const),
    ["応答の scope は、与えた scope の32通りの組み合わせの値だけを扱う。"],
    {
      id: "session/model/granted-scope-representatives",
      title: "応答の scope を代表値で検査する",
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
  abstractInteger(Duration, ["期間の単位の換算と、整数の型の上限の検査は範囲外。モデルでは秒を論理時刻の目盛りとして扱う。"], {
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
    requestedScopes,
    ["空白区切りの分解の一般的な振る舞いは確認していない。代表値の入力だけを確認する。", "代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/requested-scopes-table",
      title: "scope の分解を、代表値の対応表に置き換える",
      basis: [byDecision(oidcRepresentatives)],
    },
    (scope) =>
      scopeTable.reduceRight(
        (rest, [, value, understood]) => ifElse(scope.eq(ScopeParam.lit(value)), setLit(Scope, ...understood.map((v) => Scope.of(v))), rest),
        setLit(Scope),
      ),
  ),
  abstractFn1(
    parseRegisteredScopes,
    ["空白区切りの分解の一般的な振る舞いは確認していない。代表値の入力だけを確認する。", "代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/registered-scopes-table",
      title: "登録する scope の解析を、代表値の対応表に置き換える",
      basis: [byDecision(oidcRepresentatives)],
    },
    (raw) =>
      scopeTable.reduceRight(
        (rest, [, value, understood]) =>
          ifElse(
            raw.eq(ScopeParam.lit(value)),
            value.split(" ").every((word) => word === "" || scopeWords.some(([, supported]) => supported === word))
              ? ok(setLit(Scope, ...understood.map((v) => Scope.of(v))), RegisteredScopeError)
              : err(setOf(Scope), RegisteredScopeError.of("UnknownValue")),
            rest,
          ),
        err(setOf(Scope), RegisteredScopeError.of("UnknownValue")),
      ),
  ),
  abstractFn1(
    grantedScope,
    ["列の絞り込みと連結の一般的な振る舞いは確認していない。", "32通りの対応表が具体定義と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/granted-scope-table",
      title: "与えた scope の連結を、32通りの対応表に置き換える",
      basis: [byDecision(oidcRepresentatives)],
    },
    (scopes) =>
      grantedScopeTable.reduceRight(
        (rest, [members, value]) => ifElse(scopes.eq(setLit(Scope, ...members.map((m) => Scope.of(m)))), GrantedScope.lit(value), rest),
        GrantedScope.lit(""),
      ),
  ),
  abstractFn1(
    codeIdOf,
    ["SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。"],
    {
      id: "session/model/code-digest-table",
      title: "認可コードのダイジェストを、代表値の対応表に置き換える",
      basis: [byDecision(digestTables)],
    },
    (code) => ifElse(code.eq(AuthorizationCode.lit(codeRepresentatives[0][1])), CodeId.lit("k1"), CodeId.lit("k2")),
  ),
  abstractFn1(
    tokenIdOf,
    ["SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。"],
    {
      id: "session/model/token-digest-table",
      title: "アクセストークンのダイジェストを、代表値の対応表に置き換える",
      basis: [byDecision(digestTables)],
    },
    (token) => ifElse(token.eq(AccessToken.lit(accessTokenRepresentatives[0][1])), TokenId.lit("t1"), ifElse(token.eq(AccessToken.lit(accessTokenRepresentatives[1][1])), TokenId.lit("t2"), TokenId.lit("t3"))),
  ),
  abstractFn1(
    browserIdOf,
    ["SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。"],
    {
      id: "session/model/browser-digest-table",
      title: "ブラウザを識別する Cookie の値のダイジェストを、代表値の対応表に置き換える",
      basis: [byDecision(digestTables)],
    },
    (secret) =>
      browserRepresentatives.slice(0, -1).reduceRight(
        (rest, [, value], i) => ifElse(secret.eq(BrowserSecret.lit(value)), BrowserId.lit(`b${i + 1}`), rest),
        BrowserId.lit(`b${browserRepresentatives.length}`),
      ),
  ),
  abstractFn1(
    requestBindingOf,
    ["SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。"],
    {
      id: "session/model/request-digest-table",
      title: "認可リクエストごとの Cookie の値のダイジェストを、代表値の対応表に置き換える",
      basis: [byDecision(digestTables)],
    },
    (secret) =>
      ifElse(
        secret.eq(RequestSecret.lit(requestSecretRepresentatives[0][1])),
        RequestBindingId.lit("h1"),
        ifElse(secret.eq(RequestSecret.lit(requestSecretRepresentatives[1][1])), RequestBindingId.lit("h2"), RequestBindingId.lit("h3")),
      ),
  ),
  abstractFn1(
    secretDigestOf,
    ["SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。"],
    {
      id: "session/model/client-secret-digest-table",
      title: "client_secret のダイジェストを、代表値の対応表に置き換える",
      basis: [byDecision(digestTables)],
    },
    (secret) => ifElse(secret.eq(ClientSecret.lit(secretRepresentatives[0][1])), SecretDigest.lit(digestRepresentatives[0][1]), SecretDigest.lit(digestRepresentatives[1][1])),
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
    parseClientIdentifier,
    ["代表の client_id の入力だけを確認する。代表値に無い client_id は、解釈できないものとして扱う。検査では client_id の URL をラベルで表す。ラベルが表す URL の部品が参照実装の解釈と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/client-identifier-parse-table",
      title: "client_id の URL の解釈を、代表の client_id と部品の対応表に置き換える",
      basis: [byDecision(clientIdentifierRepresentatives)],
    },
    (client) =>
      clientIdentifierTable.reduceRight(
        (rest, [label, , host]) =>
          ifElse(
            client.eq(ClientId.lit(label)),
            ok(
              UriParts.make({
                scheme: UriScheme.lit("https"),
                hasAuthority: bool(true),
                userinfo: none(UriUserinfo),
                host: UriHost.lit(host),
                port: none(UriPort),
                path: UriPath.lit("/client.json"),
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
    hasDotSegment,
    ["パスの代表値の入力だけを確認する。. か .. を表す要素を持つパスは代表値に無く、検査していない。対応表が具体定義と一致することは、モデル検査の外で検証する。"],
    {
      id: "session/model/dot-segment-table",
      title: "パスのドットの要素の判定を、パスの代表値の対応表に置き換える",
      basis: [byDecision(clientIdentifierRepresentatives)],
    },
    () => bool(false),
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
  abstractFn1(
    isAddressHost,
    ["ホストの代表値の入力だけを確認する。対応表が具体定義と一致することは、モデル検査の外で検証する。IP アドレスの別表記は代表値に無く、検査していない。"],
    {
      id: "session/model/address-host-table",
      title: "IP アドレスのホストの判定を、ホストの代表値の対応表に置き換える",
      basis: [byDecision(uriPartsRepresentatives)],
    },
    (host) => host.eq(UriHost.lit("127.0.0.1")).or(host.eq(UriHost.lit("[::1]"))).or(host.eq(UriHost.lit("192.0.2.1"))),
  ),
];
