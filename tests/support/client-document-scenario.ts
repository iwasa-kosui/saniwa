import fs from "node:fs";
import path from "node:path";
import { key } from "../../src/eval/eval.ts";
import type { Value } from "../../src/eval/eval.ts";
import type { Case } from "./wire.ts";

export type ClientDocumentStep = Case & { readonly label: string; readonly expected: string };

const record = (fields: Readonly<Record<string, Value>>): Value => ({ kind: "record", fields });
const tag = (name: string, payload?: Value): Value => (payload === undefined ? { kind: "variant", tag: name } : { kind: "variant", tag: name, payload });
const set = (...items: readonly Value[]): Value => ({ kind: "set", items });
const none = tag("None");
const some = (v: Value): Value => tag("Some", v);
const methods = (...names: readonly string[]): Value => some(set(...names));

const client = "https://client.example/client.json";
const withPort = "https://client.example:443/client.json";
const callback = "https://client.example/callback";
const loopback = "http://127.0.0.1:8080/callback";
const longName = `https://names.example/${"a".repeat(4000)}`;
const unusualNames = [
  ["64文字を超える", `https://names.example/${"a".repeat(64)}`],
  ["256文字を超える", `https://names.example/${"a".repeat(256)}`],
  ["文書の上限に近い長さの", longName],
  ["ASCII でない", "https://例え.example/方式"],
] as const;

const step = (label: string, fn: string, args: readonly Value[], expected: Value): ClientDocumentStep => ({ label, fn, args, expected: key(expected) });

const acceptedUrls: readonly string[] = [
  client,
  withPort,
  "https://client.example:8443/client.json",
  "https://client.example/a//b",
  "https://client.example/client/",
  "https://client.example/.well-known/client",
  "https://client.example/.../client.json",
  "https://client.example/%2e%2e%2e/client.json",
  "https://client.example/a..b/client.json",
  "https://client.example/%63lient.json",
  "https://client.example/a%2F..%2Fb",
  "https://127.0.0.1/client.json",
  "https://[::1]:8443/client.json",
];

const dotSegments = [".", "..", "%2e", "%2E", ".%2e", ".%2E", "%2e.", "%2E.", "%2e%2e", "%2e%2E", "%2E%2e", "%2E%2E"];

const rejectedUrls: readonly (readonly [string, string])[] = [
  ["スキームが http", "http://client.example/client.json"],
  ["独自スキーム", "com.example.app:/client.json"],
  ["URL でない識別子", "c1"],
  ["スキームが大文字", "HTTPS://client.example/client.json"],
  ["ホストが大文字", "https://CLIENT.example/client.json"],
  ["ホストがパーセントエンコードを含む", "https://client%2Eexample/client.json"],
  ["ホストの末尾がドット", "https://client.example./client.json"],
  ["ホストが無い", "https:///client.json"],
  ["パスが無い", "https://client.example"],
  ["発行者の識別子と等しい", "https://op.example"],
  ["パスが / だけ", "https://client.example/"],
  ["ポートの後のパスが / だけ", "https://client.example:8443/"],
  ["クエリを含む", "https://client.example/client.json?a=1"],
  ["空のクエリを含む", "https://client.example/client.json?"],
  ["フラグメントを含む", "https://client.example/client.json#a"],
  ["空のフラグメントを含む", "https://client.example/client.json#"],
  ["userinfo を含む", "https://user:pass@client.example/client.json"],
  ["空の userinfo を含む", "https://@client.example/client.json"],
  ...dotSegments.flatMap((segment): readonly (readonly [string, string])[] => [
    [`パスの途中に ${segment} の要素を含む`, `https://client.example/a/${segment}/client.json`],
    [`パスの最後が ${segment} の要素である`, `https://client.example/a/${segment}`],
    [`パスが ${segment} の要素だけである`, `https://client.example/${segment}`],
  ]),
];

const issuerParts = { scheme: "https", hasAuthority: true, userinfo: none, host: "op.example", port: none, path: "", query: none, fragment: none };

const urlSteps: readonly ClientDocumentStep[] = [
  ...acceptedUrls.map((url) => step(`${url} を、文書の URL として認める`, "isClientIdentifierUrl", [url], true)),
  ...rejectedUrls.map(([what, url]) => step(`${what} client_id は、文書の URL として認めない: ${url}`, "isClientIdentifierUrl", [url], false)),
  step("発行者の識別子と部品がすべて等しければ、認めない", "differsFromIssuer", [record(issuerParts)], false),
  step("既定のポートを明示した値は、発行者の識別子と区別する", "differsFromIssuer", [record({ ...issuerParts, port: some("443") })], true),
  step("発行者の識別子にパスを加えた値は、発行者の識別子と区別する", "differsFromIssuer", [record({ ...issuerParts, path: "/client.json" })], true),
];

const document = {
  clientId: some(client),
  redirectUris: set(callback),
  applicationType: none,
  authMethods: none,
  authMethod: none,
  grantTypes: none,
  responseTypes: none,
  credentials: set(),
} satisfies Readonly<Record<string, Value>>;
type Changed = Partial<Readonly<Record<keyof typeof document, Value>>>;

const responseOf = (changed: Changed, status = 200): Value => record({ status, document: some(record({ ...document, ...changed })) });
const registered = (applicationType: "Web" | "Native", ...redirectUris: readonly string[]): Value =>
  tag("Ok", record({ applicationType: some(tag(applicationType)), redirectUris: set(...redirectUris), authentication: tag("NoAuthentication"), scopes: set(tag("Openid")) }));
const failure = (name: string): Value => tag("Err", tag(name));
const rejectedBy = (...rules: readonly string[]): Value => tag("Err", tag("RegistrationRejected", set(...rules.map((r) => tag(r)))));

const check = (label: string, changed: Changed, expected: Value, status = 200): ClientDocumentStep => step(label, "documentRegistration", [client, responseOf(changed, status)], expected);
const accepted = registered("Web", callback);

const withClient = (url: string, changed: Changed, status = 200): readonly Value[] => [url, responseOf({ clientId: some(url), ...changed }, status)];

const invalidClientSteps: readonly ClientDocumentStep[] = rejectedUrls.map(([what, url]) =>
  step(`${what} client_id には、文書が正しくても登録内容を返さない: ${url}`, "documentRegistration", withClient(url, {}), failure("InvalidClientIdentifier")));

const unusualNameSteps: readonly ClientDocumentStep[] = [
  ...unusualNames.flatMap(([what, name]) => [
    check(`none と、${what}方式の名前を宣言した文書は、受け入れる`, { authMethods: methods("none", name) }, accepted),
    check(`${what}方式の名前だけを複数形で宣言した文書は、対応する方式が無いものとする`, { authMethods: methods(name) }, failure("NoSupportedMethod")),
    check(`${what}方式の名前だけを単数形で宣言した文書は、対応する方式が無いものとする`, { authMethod: some(name) }, failure("NoSupportedMethod")),
    check(`単数形の、${what}方式の名前が複数形にあれば、誤りとしない`, { authMethods: methods("none", name), authMethod: some(name) }, accepted),
    check(`単数形の、${what}方式の名前が複数形に無ければ、受け入れない`, { authMethods: methods("none"), authMethod: some(name) }, failure("MethodNotListed")),
    check(`対応する grant_type と、${what}値を挙げた文書は、受け入れる`, { grantTypes: methods("authorization_code", name) }, accepted),
    check(`${what} grant_type だけを挙げた文書は、対応する値が無いものとする`, { grantTypes: methods(name) }, failure("NoSupportedGrantType")),
    check(`対応する response_type と、${what}値を挙げた文書は、受け入れる`, { responseTypes: methods("code", name) }, accepted),
    check(`${what} response_type だけを挙げた文書は、対応する値が無いものとする`, { responseTypes: methods(name) }, failure("NoSupportedResponseType")),
    ...["client_secret_basic", "client_secret_post", "client_secret_jwt"].flatMap((method) => [
      check(`none と ${method} と、${what}方式の名前を宣言した文書は、共有の秘密の失敗を返す`, { authMethods: methods("none", name, method) }, failure("SharedSecretMethod")),
      check(`複数形に${what}方式の名前があっても、単数形の ${method} は、共有の秘密の失敗を返す`, { authMethods: methods("none", name), authMethod: some(method) }, failure("SharedSecretMethod")),
    ]),
  ]),
  check("最後の1文字だけが違う長い方式の名前は、複数形に含まれる値とみなさない", { authMethods: methods("none", `${longName}a`), authMethod: some(`${longName}b`) }, failure("MethodNotListed")),
];

const broken: readonly (readonly [string, Changed])[] = [
  ["ClientIdMismatch", { clientId: some(withPort) }],
  ["SharedSecretIncluded", { credentials: set(tag("ClientSecret"), tag("PrivateKey"), tag("Jwks"), tag("JwksUri")) }],
  ["PrivateKeyIncluded", { credentials: set(tag("PrivateKey"), tag("Jwks"), tag("JwksUri")) }],
  ["BothKeySourcesIncluded", { credentials: set(tag("Jwks"), tag("JwksUri")) }],
  ["SharedSecretMethod", { authMethods: methods("client_secret_basic"), authMethod: some("private_key_jwt") }],
  ["MethodNotListed", { authMethods: methods("tls_client_auth"), authMethod: some("private_key_jwt") }],
  ["NoSupportedMethod", { authMethods: methods("private_key_jwt") }],
  ["NoSupportedGrantType", { grantTypes: methods("refresh_token") }],
  ["NoSupportedResponseType", { responseTypes: methods("token") }],
  ["AmbiguousRedirectAddress", { redirectUris: set("https://127.1/callback#a") }],
];

const laterBroken = (index: number): Changed => broken.slice(index).toReversed().reduce<Changed>((all, [, changed]) => ({ ...all, ...changed }), { redirectUris: set() });

const ambiguousHosts = [
  "127.1", "127.0.1", "127.0.0.2", "127.255.255.254", "127.000.000.001", "2130706433", "0x7f.0.0.1", "0x7f000001", "0x7f.1", "0177.0.0.1", "0", "0.0.0.0", "203.0.113.5",
  "[::]", "[0:0:0:0:0:0:0:1]", "[::0001]", "[::ffff:127.0.0.1]", "[::ffff:7f00:1]", "[2001:db8::1]",
];
const namedHosts = ["app1.example", "127.0.0.1.example", "0x7f.example", "xn--r8jz45g.example", "app.xn--p1ai", "xn--p1ai", "localhost1.example"];

const documentSteps: readonly ClientDocumentStep[] = [
  check("最小の文書を受け入れ、web の公開クライアントとして登録内容を返す", {}, accepted),
  ...[0, 199, 201, 204, 301, 302, 304, 400, 404, 500, 503].map((status) => check(`状態コード ${status} の応答は、文書が正しくても受け入れない`, {}, failure("UnexpectedStatus"), status)),
  step("読み取れなかった文書は、受け入れない", "documentRegistration", [client, record({ status: 200, document: none })], failure("UnreadableDocument")),
  step("読み取れなかった文書でも、状態コードの失敗を先に返す", "documentRegistration", [client, record({ status: 404, document: none })], failure("UnexpectedStatus")),

  check("client_id の無い文書は、受け入れない", { clientId: none }, failure("ClientIdMismatch")),
  check("別の URL の client_id を持つ文書は、受け入れない", { clientId: some("https://attacker.example/client.json") }, failure("ClientIdMismatch")),
  check("既定のポートを明示した client_id を持つ文書は、受け入れない", { clientId: some(withPort) }, failure("ClientIdMismatch")),
  step("リクエストの client_id だけが既定のポートを明示するときも、受け入れない", "documentRegistration", [withPort, responseOf({})], failure("ClientIdMismatch")),
  step("両方が既定のポートを明示すれば、受け入れる", "documentRegistration", [withPort, responseOf({ clientId: some(withPort) })], accepted),
  check("パーセントエンコードだけが違う client_id を持つ文書は、受け入れない", { clientId: some("https://client.example/%63lient.json") }, failure("ClientIdMismatch")),

  check("client_secret を含む文書は、受け入れない", { credentials: set(tag("ClientSecret")) }, failure("SharedSecretIncluded")),
  check("client_secret_expires_at だけを含む文書も、受け入れない", { credentials: set(tag("ClientSecretExpiresAt")) }, failure("SharedSecretIncluded")),
  check("秘密鍵を含む文書は、受け入れない", { credentials: set(tag("Jwks"), tag("PrivateKey")) }, failure("PrivateKeyIncluded")),
  check("jwks と jwks_uri を併記した文書は、受け入れない", { credentials: set(tag("Jwks"), tag("JwksUri")) }, failure("BothKeySourcesIncluded")),
  check("jwks だけを含む文書は、受け入れる", { credentials: set(tag("Jwks")) }, accepted),
  check("jwks_uri だけを含む文書は、受け入れる", { credentials: set(tag("JwksUri")) }, accepted),

  check("単数形の none だけを宣言した文書は、受け入れる", { authMethod: some("none") }, accepted),
  check("単数形の private_key_jwt だけを宣言した文書は、受け入れない", { authMethod: some("private_key_jwt") }, failure("NoSupportedMethod")),
  check("複数形の none だけを宣言した文書は、受け入れる", { authMethods: methods("none") }, accepted),
  check("複数形の none と private_key_jwt を宣言した文書は、受け入れる", { authMethods: methods("none", "private_key_jwt") }, accepted),
  check("複数形の private_key_jwt だけを宣言した文書は、受け入れない", { authMethods: methods("private_key_jwt") }, failure("NoSupportedMethod")),
  check("複数形が空の文書は、none を宣言したものとせず、受け入れない", { authMethods: methods() }, failure("NoSupportedMethod")),
  check("複数形に含まれる単数形の値は、none でなくても誤りとしない", { authMethods: methods("none", "private_key_jwt"), authMethod: some("private_key_jwt") }, accepted),
  check("単数形の none が複数形に無ければ、受け入れない", { authMethods: methods("private_key_jwt"), authMethod: some("none") }, failure("MethodNotListed")),
  check("単数形の private_key_jwt が複数形に無ければ、受け入れない", { authMethods: methods("none"), authMethod: some("private_key_jwt") }, failure("MethodNotListed")),
  check("方式の名前は、大文字と小文字を区別する", { authMethods: methods("NONE") }, failure("NoSupportedMethod")),
  ...["client_secret_basic", "client_secret_post", "client_secret_jwt"].flatMap((method) => [
    check(`複数形の none と ${method} を宣言した文書は、受け入れない`, { authMethods: methods("none", method) }, failure("SharedSecretMethod")),
    check(`単数形の ${method} を宣言した文書は、受け入れない`, { authMethod: some(method) }, failure("SharedSecretMethod")),
    check(`単数形の ${method} が複数形に無い文書は、共有の秘密の失敗を返す`, { authMethods: methods("none"), authMethod: some(method) }, failure("SharedSecretMethod")),
  ]),

  check("対応する grant_type とほかの値を挙げた文書は、受け入れる", { grantTypes: methods("authorization_code", "refresh_token") }, accepted),
  check("対応する grant_type を挙げない文書は、受け入れない", { grantTypes: methods("refresh_token") }, failure("NoSupportedGrantType")),
  check("grant_types が空の文書は、省略とみなさず、受け入れない", { grantTypes: methods() }, failure("NoSupportedGrantType")),
  check("対応する response_type とほかの値を挙げた文書は、受け入れる", { responseTypes: methods("code", "token") }, accepted),
  check("対応する response_type を挙げない文書は、受け入れない", { responseTypes: methods("code id_token") }, failure("NoSupportedResponseType")),
  check("response_types が空の文書は、省略とみなさず、受け入れない", { responseTypes: methods() }, failure("NoSupportedResponseType")),

  ...ambiguousHosts.map((host) =>
    check(`https://${host} の redirect_uri を載せた文書は、受け入れない`, { redirectUris: set(callback, `https://${host}/callback`) }, failure("AmbiguousRedirectAddress"))),
  ...["127.0.0.1", "[::1]", "localhost", ...namedHosts].map((host) =>
    check(`https://${host} の redirect_uri を載せた文書は、受け入れる`, { redirectUris: set(`https://${host}:8443/callback`) }, registered("Web", `https://${host}:8443/callback`))),
  check("独自スキームの redirect_uri のホストは、IP アドレスでも受け入れる", { applicationType: some(tag("Native")), redirectUris: set("com.example.app://127.1/callback") }, registered("Native", "com.example.app://127.1/callback")),
  check("redirect_uri の無い文書は、受け入れない", { redirectUris: set() }, rejectedBy("RedirectUrisPresent")),
  check("application_type が無く、http のループバックだけを載せた文書は、ネイティブとして受け入れる", { redirectUris: set(loopback) }, registered("Native", loopback)),
  check("application_type が無く、http の localhost を載せた文書も、ネイティブとして受け入れる", { redirectUris: set("http://localhost/callback") }, registered("Native", "http://localhost/callback")),
  check("application_type が無く、https と http のループバックを載せた文書は、ネイティブとして受け入れる", { redirectUris: set(callback, loopback) }, registered("Native", callback, loopback)),
  check("application_type が無く、https のループバックだけを載せた文書は、web として受け入れる", { redirectUris: set("https://127.0.0.1/callback") }, registered("Web", "https://127.0.0.1/callback")),
  check("宣言した web は、http のループバックを載せても変えず、受け入れない", { applicationType: some(tag("Web")), redirectUris: set(loopback) }, rejectedBy("WebNoHttp")),
  check("宣言したネイティブは、https だけを載せても変えない", { applicationType: some(tag("Native")) }, registered("Native", callback)),
  check("application_type が無く、ループバックでない http を載せた文書は、受け入れない", { redirectUris: set("http://client.example/callback") }, rejectedBy("WebNoHttp")),
  check("http のループバックがあっても、ループバックでない http を載せた文書は、受け入れない", { redirectUris: set(loopback, "http://client.example/callback") }, rejectedBy("NativeHttpLoopbackOnly")),
  check("application_type が無く、独自スキームだけを載せた文書は、受け入れない", { redirectUris: set("com.example.app:/callback") }, rejectedBy("WebNoCustomScheme")),
  check("ネイティブと宣言した文書は、ピリオドを含む独自スキームを載せられる", { applicationType: some(tag("Native")), redirectUris: set("com.example.app:/callback") }, registered("Native", "com.example.app:/callback")),
  check("フラグメントと userinfo を含む redirect_uri は、反する規則をすべて理由に含める", { redirectUris: set("https://u@client.example/callback#a") }, rejectedBy("NoFragment", "NoUserinfo")),

  ...broken.map(([name], index) => check(`後の段階の誤りが重なっても、先の失敗 ${name} を返す`, laterBroken(index), failure(name))),
  check("後の段階の誤りが重なっても、状態コードの失敗を先に返す", laterBroken(0), failure("UnexpectedStatus"), 404),
  step("後の段階の誤りと 404 が重なっても、client_id の失敗を先に返す", "documentRegistration", withClient("c1", laterBroken(0), 404), failure("InvalidClientIdentifier")),
  step("読み取れなかった文書でも、client_id の失敗を先に返す", "documentRegistration", ["http://client.example/client.json", record({ status: 200, document: none })], failure("InvalidClientIdentifier")),
];

const secureCallback = "https://app.example/callback";
const presented = (host: string, redirectHost: string, redirectScheme: string, mayReachLocalApp: boolean, port: Value = none, redirectPort: Value = none): Value =>
  some(record({ host, port, redirectHost, redirectPort, redirectScheme, mayReachLocalApp }));
const present = (label: string, clientId: string, redirectUri: string, expected: Value): ClientDocumentStep => step(label, "clientPresentation", [clientId, redirectUri], expected);

const register = (label: string, clientId: string, document: Value, expected: Value): ClientDocumentStep => step(label, "discoveredRegistrationOf", [clientId, document], expected);
const secret = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
const authenticate = (label: string, clientId: string, credentials: Value, expected: boolean): ClientDocumentStep =>
  step(label, "discoveredClientAuthenticated", [clientId, credentials], expected);

const complete = (label: string, clientId: string, source: "Preregistered" | "Document", redirectUri: string, discovered: Value): ClientDocumentStep =>
  step(label, "authorizationResponse", [record({
    request: some(record({
      binding: "h1", client: clientId, source: tag(source), redirectUri, scopes: set(tag("Openid")), prompts: set(), maxAge: none, idTokenHint: none, codeChallenge: none, nonce: none, clientState: none, expiresAt: 4,
      state: tag("Pending", record({ selected: none, done: set(), authenticated: none })),
    })),
    presented: some("h1"), context: record({ accounts: set("a1"), session: { kind: "map", entries: [["a1", 0]] }, consents: set(record({ account: "a1", client: clientId, source: tag(source), scope: tag("Openid") })) }),
    now: 0, issued: none, refusal: none,
  })], tag("Complete", record({ discovered })));

const discoveredClientScenario: readonly ClientDocumentStep[] = [
  step("文書の URL として正しく、登録済みでない client_id には、文書を使う", "usesMetadataDocument", [client], true),
  step("ホストが IP アドレスの client_id にも、文書を使う", "usesMetadataDocument", ["https://127.0.0.1/client.json"], true),
  step("登録済みの client_id には、文書を使わない", "usesMetadataDocument", ["c1"], false),
  ...rejectedUrls.map(([what, url]) => step(`${what} client_id には、文書を使わない: ${url}`, "usesMetadataDocument", [url], false)),
  present("client_id と redirect_uri のホスト名を区別して渡す", client, secureCallback, presented("client.example", "app.example", "https", false)),
  present("国際化ドメイン名は、xn-- の表記のまま渡す", "https://xn--r8jz45g.example/client.json", secureCallback, presented("xn--r8jz45g.example", "app.example", "https", false)),
  present("独自スキームの redirect_uri は、端末のアプリに届く可能性があると示す", client, "com.example.app:/callback", presented("client.example", "", "com.example.app", true)),
  present("ホストを持つ独自スキームの redirect_uri も、端末のアプリに届く可能性があると示す", client, "com.example.app://client.example/callback", presented("client.example", "client.example", "com.example.app", true)),
  present("http の redirect_uri は、端末のアプリに届く可能性があると示す", client, "http://127.0.0.2/callback", presented("client.example", "127.0.0.2", "http", true)),
  ...["127.0.0.1", "[::1]", "localhost", "app.localhost"].flatMap((host) =>
    ["http", "https"].map((scheme) =>
      present(`${scheme}://${host} の redirect_uri は、端末のアプリに届く可能性があると示す`, client, `${scheme}://${host}:8080/callback`, presented("client.example", host, scheme, true, none, some("8080"))))),
  present("localhost で始まる別の名前は、端末のアプリに届く可能性があると示さない", client, "https://localhost.example/callback", presented("client.example", "localhost.example", "https", false)),
  present("client_id のポートと redirect_uri のポートを区別して渡す", "https://client.example:8443/client.json", "https://app.example:9443/callback",
    presented("client.example", "app.example", "https", false, some("8443"), some("9443"))),
  present("URL に書かれた既定のポートは、書かれたとおりに渡す", withPort, "https://app.example:443/callback", presented("client.example", "app.example", "https", false, some("443"), some("443"))),
  present("登録済みのクライアントには、値を渡さない", "c1", callback, none),
  present("どちらの方法でも登録できない client_id には、値を渡さない", "cx", callback, none),
  register("文書で登録する client_id は、受け入れた文書から登録内容を作る", client, some(responseOf({})), accepted),
  register("文書で登録する client_id の文書が無ければ、失敗を返す", client, none, failure("ClientDocumentUnavailable")),
  register("文書の検証に失敗したら、理由の詳細を含めずに失敗を返す", client, some(responseOf({}, 404)), failure("ClientDocumentRejected")),
  ...[408, 429, 500, 503, 599].map((status) => register(`状態コード ${status} の応答は、一時的な失敗とする`, client, some(responseOf({}, status)), failure("ClientDocumentUnavailable"))),
  ...[204, 302, 404, 410, 499, 600].map((status) => register(`状態コード ${status} の応答は、文書を受け入れない失敗とする`, client, some(responseOf({}, status)), failure("ClientDocumentRejected"))),
  register("文書を使わない client_id は、文書があっても未登録とする", "cx", some(responseOf({ clientId: some("cx") })), failure("UnknownClient")),
  authenticate("認証情報の無い、文書で登録するクライアントの認証は成功する", client, tag("NoCredentials"), true),
  authenticate("Basic の認証情報を付けた、文書で登録するクライアントの認証は失敗する", client, tag("BasicCredentials", secret), false),
  authenticate("本文の認証情報を付けた、文書で登録するクライアントの認証は失敗する", client, tag("PostCredentials", secret), false),
  authenticate("文書を使わない client_id の認証は失敗する", "cx", tag("NoCredentials"), false),
  step("文書で登録したクライアントのログインの画面に、ホスト名を含める", "authorizationResponse", [record({
    request: some(record({
      binding: "h1", client, source: tag("Document"), redirectUri: callback, scopes: set(tag("Openid")), prompts: set(), maxAge: none, idTokenHint: none, codeChallenge: none, nonce: none, clientState: none, expiresAt: 4,
      state: tag("Pending", record({ selected: none, done: set(), authenticated: none })),
    })),
    presented: some("h1"), context: record({ accounts: set("a1"), session: { kind: "map", entries: [] }, consents: set() }), now: 0, issued: none, refusal: none,
  })], tag("Interact", record({ status: 200, client, discovered: presented("client.example", "client.example", "https", false), screen: tag("Login", tag("AnyAccount")), refusal: none }))),
  complete("発行だけが残る、文書で登録したクライアントの応答に、ホスト名、ポート、警告を含める", "https://client.example:8443/client.json", "Document", "http://127.0.0.1:8080/callback",
    presented("client.example", "127.0.0.1", "http", true, some("8443"), some("8080"))),
  complete("発行だけが残る、登録済みのクライアントの応答には、値を含めない", "c1", "Preregistered", callback, none),
];

const exchangedCode = (clientId: string, codeChallenge: Value, source: "Preregistered" | "Document"): Value =>
  record({ account: "a1", client: clientId, source: tag(source), redirectUri: callback, codeChallenge, nonce: none, scopes: set(tag("Openid")), authTime: 0, expiresAt: 2, state: tag("Issued") });
const exchange = (label: string, code: Value, clientId: string, verifier: Value, error: string, credentials: Value = tag("NoCredentials")): ClientDocumentStep =>
  step(label, "exchangeCode", [code, record({ client: clientId, credentials, redirectUri: callback, verifier }), 0, "t1", "k1"], tag("Err", tag(error)));
const usedCode = (clientId: string, source: "Preregistered" | "Document"): Value =>
  record({ account: "a1", client: clientId, source: tag(source), redirectUri: callback, codeChallenge: challenge, nonce: none, scopes: set(tag("Openid")), authTime: 0, expiresAt: 2, state: tag("Used", "t1") });
const challenge = some("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
const matchingVerifier = some("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");

const deregisteredClientScenario: readonly ClientDocumentStep[] = [
  exchange("登録を取り消す前に発行した、code_challenge の無いコードは交換できない", exchangedCode(client, none, "Preregistered"), client, none, "InvalidGrant"),
  exchange("登録を取り消す前に発行したコードは、code_verifier が一致しても交換できない", exchangedCode(client, challenge, "Preregistered"), client, matchingVerifier, "InvalidGrant"),
  exchange("文書で登録するクライアントは、code_challenge のあるコードを、code_verifier なしで交換できない", exchangedCode(client, challenge, "Document"), client, none, "InvalidGrant"),
  exchange("登録を取り消す前に使用したコードの再提示は、再利用と判定せず、invalid_grant にする", usedCode(client, "Preregistered"), client, matchingVerifier, "InvalidGrant"),
  exchange("出どころが変わらない使用済みコードの再提示は、再利用と判定する", usedCode(client, "Document"), client, matchingVerifier, "CodeReplayed"),
  step("登録を取り消す前に発行したコードは、出どころが一致しない", "codeSourceMatches", [exchangedCode(client, challenge, "Preregistered")], false),
  step("文書で登録するクライアントのコードは、出どころが一致する", "codeSourceMatches", [exchangedCode(client, challenge, "Document")], true),
  step("登録済みのクライアントのコードは、出どころが一致する", "codeSourceMatches", [exchangedCode("c1", none, "Preregistered")], true),
  step("文書から登録へ切り替わる前に発行したコードは、出どころが一致しない", "codeSourceMatches", [exchangedCode("c1", challenge, "Document")], false),
  step("登録済みのクライアントの開始の失敗は、リダイレクトで返す", "startFailureOf", ["c1", tag("Redirected", tag("InvalidRequest"))], tag("Redirected", tag("InvalidRequest"))),
  step("文書で登録するクライアントの開始の失敗は、リダイレクトで返さない", "startFailureOf", [client, tag("Redirected", tag("InvalidRequest"))], tag("NotRedirected", tag("UntrustedDestination"))),
  step("文書で登録するクライアントのリダイレクトを伴わない失敗は、理由を変えない", "startFailureOf", [client, tag("NotRedirected", tag("ClientDocumentRejected"))], tag("NotRedirected", tag("ClientDocumentRejected"))),
  ...ambiguousHosts.map((host) => step(`${host} は、IP アドレスとみなす`, "isAddressHost", [host], true)),
  ...["localhost", "client.example", ...namedHosts].map((host) => step(`${host} は、IP アドレスとみなさない`, "isAddressHost", [host], false)),
  step("IP アドレスの https の redirect_uri を見つける", "isAmbiguousAddressUri", ["https://127.1/callback"], true),
  step("IP アドレスでも、https でない redirect_uri は見つけない", "isAmbiguousAddressUri", ["com.example.app://127.1/callback"], false),
  step("IP アドレスの redirect_uri を載せた文書は、失敗の理由を返す", "documentAddressFailure", [record({ ...document, redirectUris: set("https://127.1/callback") })], some(tag("AmbiguousRedirectAddress"))),
  step("IP アドレスの redirect_uri を載せない文書は、失敗の理由を返さない", "documentAddressFailure", [record(document)], none),
  ...Array.from({ length: 10 }, (_, digit) => step(`${digit} を含む要素を見つける`, "hasDigit", [`a${digit}b`], true)),
  step("数字を含まない要素は、見つけない", "hasDigit", ["example"], false),
];

export const clientDocumentScenario: readonly ClientDocumentStep[] = [
  ...urlSteps,
  step("読み取る文書の上限は、5120バイトとする", "documentReadLimit", [], 5120),
  ...documentSteps,
  ...discoveredClientScenario,
  ...deregisteredClientScenario,
  ...invalidClientSteps,
  ...unusualNameSteps,
  step("状態コードが 200 の応答から、文書を取り出す", "readDocument", [responseOf({})], tag("Ok", record(document))),
  step("状態コードが 404 の応答からは、文書を取り出さない", "readDocument", [responseOf({}, 404)], failure("UnexpectedStatus")),
  ...[408, 429, 500, 599].map((status) => step(`状態コード ${status} は、一時的な失敗を示す`, "isTemporaryDocumentStatus", [status], true)),
  ...[404, 410, 499, 600].map((status) => step(`状態コード ${status} は、一時的な失敗を示さない`, "isTemporaryDocumentStatus", [status], false)),
  step("部品がすべての条件を満たせば、認める", "clientIdentifierPartsAllowed", [record({ ...issuerParts, host: "client.example", path: "/client.json" })], true),
  ...dotSegments.map((segment) => step(`パスの要素 ${segment} を見つける`, "hasDotSegment", [`/a/${segment}/b`], true)),
  step("ドットだけでない要素は、見つけない", "hasDotSegment", ["/.a/b./..."], false),
];

const vectors: { readonly vectors: readonly { readonly input: string }[] } = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, "..", "vectors", "uri-interpretation.json"), "utf8"),
);

export const clientIdentifierVectors: readonly Case[] = vectors.vectors
  .map((v) => v.input)
  .filter((input) => input !== "")
  .flatMap((input) => [{ fn: "parseClientIdentifier", args: [input] }, { fn: "isClientIdentifierUrl", args: [input] }]);
