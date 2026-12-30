// HTTP のプラグインの適合検査。生のリクエストの表を、基準の TypeScript と、ほかの言語のサーバーに送り、応答を比べる。
//
// 検査を受けるサーバーは、次のとおりに作る。
//   - 127.0.0.1 の空いているポートで待ち、番号だけの1行を標準出力に書く。標準入力が閉じたら終わる
//   - 署名の鍵を、環境変数 SANIWA_HTTP_KEY が指す PKCS #8 の PEM から、引退した公開鍵を SANIWA_HTTP_RETIRED が指す SPKI の PEM から読む
//   - 設定は ModelConfig のとおりとし、認可コードの有効期間を 60 秒、アクセストークンの有効期間を 120 秒にする。PKCE は全クライアントに求める。アカウントは alice だけがある
//   - n 回目に作る識別子は、"id-" に、10進数の n を 40 桁まで 0 で埋めたものを続ける。n は 1 から始まる
//   - 時計は 1800000000 秒から始め、進めない
//   - 画面は 200 と application/json で返す。本文は {"requestId","operation","maxAge","hint","nonce","state"} の順とし、無い値は null にする
//   - UserInfo のクレームの値は、下の hostClaims のとおりとする。alice のほかのアカウントは、無いものとして答える
//   - 本文の上限と、本文の読み取りは、下の検査用のパスでも同じにする
// 次のパスは、プラグインに渡さずにサーバーが答える。どれも POST で、クエリと本文は無い。
//   - /test/reset/root          状態、識別子の番号、時計を初めに戻す。204 を返す
//   - /test/reset/tenant        同じく戻し、発行者を https://login.example/tenant に、エンドポイントを、その下の /authorize、/token、/userinfo、/jwks にする
//   - /test/clock/<秒>          時計を合わせる。204 を返す
//   - /screen/<操作>/<requestId>/<アカウント>
//       操作は login、selectAccount、register、consent、cancel、logout。アカウントは、使わない操作でも書く。
//       応答があれば、そのまま返す。拒否されたら、403 と、text/plain; charset=utf-8 の理由を返す。logout は 204 を返す
import { spawn } from "node:child_process";
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import type { KeyObject } from "node:crypto";
import fs from "node:fs";
import { createServer } from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { createOpenIdProvider } from "../../generated/typescript/http.ts";
import type { Acted, HttpRequest, HttpResponse } from "../../generated/typescript/http.ts";
import { rs256Signer } from "../../generated/typescript/jose.ts";
import { nodeListener } from "../../generated/typescript/node.ts";
import * as $ from "../../generated/typescript/runtime.ts";
import * as s from "../../generated/typescript/session.ts";
import { emptyState, memoryStore, standardPlugins } from "../../generated/typescript/standard.ts";

export type HttpKeys = { readonly current: string; readonly retired: string; readonly other: string };

/** 検査ごとに作る鍵。current と other は秘密鍵、retired は公開鍵の PEM */
export const httpKeys = (): HttpKeys => {
  const make = (): KeyObject => generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  const secretPem = (key: KeyObject): string => key.export({ type: "pkcs8", format: "pem" }).toString();
  return { current: secretPem(make()), retired: createPublicKey(make()).export({ type: "spki", format: "pem" }).toString(), other: secretPem(make()) };
};

export type RawRequest = {
  readonly method: string;
  readonly target: string;
  readonly headers: readonly (readonly [name: string, value: string])[];
  readonly body: string;
};

/**
 * 1文字を1バイトとして送る。{{名前}} は、前の応答から得た値に置き換える。
 * 応答に cookie、request、code、id_token、access_token があれば、その名前で覚える。as があれば、"as の値.名前" でも覚える
 */
export type HttpStep = RawRequest & {
  readonly name: string;
  readonly status: number;
  /** 応答の本文か、リダイレクト先にあるエラー */
  readonly error?: string;
  readonly as?: string;
  /**
   * HTTP の構文の誤りのように、プラグインに届く前にサーバーが拒否してよいもの。
   * 400 番台で、Location と Set-Cookie が無いことだけを確かめる
   */
  readonly front?: true;
  /**
   * サーバーが、応答を返さずに接続を閉じてよいもの。応答があれば、front か status のとおりであることを確かめる。応答は比べない。
   * 本文が途中で終わる要求は、送り終えた後に、送る側だけを閉じる
   */
  readonly mayClose?: true;
  /**
   * リクエストターゲットに、復号できない % があるもの。URI として読むサーバーは、プラグインに渡す前に拒否する。
   * そのようなサーバーでは、observeHttp に mayRefuseUndecodable を渡す。直後に状態を初めに戻すので、ほかの手順に影響しない場所にだけ置く
   */
  readonly undecodable?: true;
};
export type HttpScenario = { readonly name: string; readonly steps: readonly HttpStep[] };

/** アプリケーションが持つ alice の属性。sub と internal は返さず、値の無いものは省く */
export const hostClaims: Readonly<Record<string, unknown>> = {
  sub: "mallory",
  internal: "x",
  name: "Alice \u{1f600} <a>&\u2028",
  nickname: "",
  gender: null,
  updated_at: 1_700_000_000,
  email: "alice@example.com",
  email_verified: false,
  address: { country: "JP", locality: "Tokyo" },
  phone_number: "+81 3 0000 0000",
};

export const callback = "https://client.example/callback";
const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"; // RFC 7636 Appendix B
const codeVerifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const form = "application/x-www-form-urlencoded";
const start = 1_800_000_000;

type Changes = Readonly<Record<string, string | undefined>>;
const encoded = (values: Changes): string =>
  Object.entries(values)
    .flatMap(([k, v]) => (v === undefined ? [] : [`${k}=${v.startsWith("{{") ? v : encodeURIComponent(v)}`]))
    .join("&");
const query = (changed: Changes = {}): string =>
  encoded({ response_type: "code", client_id: "c1", redirect_uri: callback, scope: "openid profile", state: "a b&c=d", nonce: "n-0S6", code_challenge: challenge, code_challenge_method: "S256", ...changed });
const grant = (changed: Changes = {}): string => encoded({ grant_type: "authorization_code", code: "{{code}}", redirect_uri: callback, code_verifier: codeVerifier, ...changed });
const basicOf = (text: string): string => `Basic ${Buffer.from(text, "latin1").toString("base64")}`;
const basic = basicOf("c1:secret-of-client-1-abcdefghijklmnopqrstuvwx");

type Expected = Pick<HttpStep, "error" | "as" | "front" | "mayClose">;
const step = (name: string, status: number, request: Partial<RawRequest>, expected: Expected = {}): HttpStep => ({
  name, status, method: "GET", target: "/", headers: [], body: "", ...request, ...expected,
  ...(expected.front !== true && /%(?![0-9A-Fa-f]{2})/u.test(request.target ?? "") ? { undecodable: true } : {}),
});
const post = (path: string, status = 204): HttpStep => step(path, status, { method: "POST", target: path });
const cookie = ["Cookie", "{{cookie}}"] as const;
const authorize = (name: string, status: number, search: string, expected: Expected = {}): HttpStep => step(name, status, { target: `/authorize?${search}` }, expected);
const rejected = (name: string, search: string, error = "invalid_request"): HttpStep => authorize(name, 303, search, { error });
const screen = (action: string, status: number, expected: Expected & { readonly request?: string; readonly account?: string; readonly cookie?: string } = {}): HttpStep => {
  const { request = "{{request}}", account = "alice", cookie: sent = "{{cookie}}", ...rest } = expected;
  return step(`画面の操作 ${action}`, status, { method: "POST", target: `/screen/${action}/${request}/${account}`, headers: [["Cookie", sent]] }, rest);
};
const token = (name: string, status: number, body: string, error?: string, headers: RawRequest["headers"] = [["Authorization", basic]]): HttpStep =>
  step(name, status, { method: "POST", target: "/token", headers: [...(headers.some(([n]) => n === "Content-Type") ? [] : [["Content-Type", form] as const]), ...headers], body }, error === undefined ? {} : { error });
const signIn = (changed: Changes = {}): readonly HttpStep[] => [authorize("認可リクエスト", 200, query(changed)), screen("login", 200), screen("consent", 303)];

const userInfo = (name: string, status: number, headers: RawRequest["headers"], request: Partial<RawRequest> = {}): HttpStep => step(name, status, { target: "/userinfo", headers, ...request });
const bearer = ["Authorization", "Bearer {{access_token}}"] as const;
const userInfoForm = (name: string, status: number, body: string, headers: RawRequest["headers"] = []): HttpStep =>
  userInfo(name, status, [["Content-Type", form], ...headers], { method: "POST", body });

const invalidClient = (name: string, body: string, headers: RawRequest["headers"]): HttpStep => token(name, 401, body, "invalid_client", headers);
const invalidRequest = (name: string, body: string, headers?: RawRequest["headers"]): HttpStep => token(name, 400, body, "invalid_request", headers);

export const httpScenarios: readonly HttpScenario[] = [
  {
    name: "認可コードフロー",
    steps: [
      step("メタデータ", 200, { target: "/.well-known/openid-configuration" }),
      step("公開する鍵", 200, { target: "/jwks" }),
      ...signIn(),
      token("コードの交換", 200, grant()),
      token("コードの再提示", 400, grant(), "invalid_grant"),
      step("2回目は画面を出さない", 303, { target: `/authorize?${query({ prompt: "none", state: undefined, id_token_hint: "{{id_token}}" })}`, headers: [cookie] }),
      token("2回目のコードの交換", 200, grant()),
      step("ログイン済みでも、prompt=login なら認証を求める", 200, { target: `/authorize?${query({ prompt: "login" })}`, headers: [cookie] }),
      step("ログイン済みでも、同意を求められる", 200, { target: `/authorize?${query({ prompt: "consent" })}`, headers: [cookie] }),
      step("ログイン済みでも、アカウントの選択を求められる", 200, { target: `/authorize?${query({ prompt: "select_account" })}`, headers: [cookie] }),
      screen("selectAccount", 303),
      screen("logout", 204),
      step("ログアウトの後は、画面を出さずに答えられない", 303, { target: `/authorize?${query({ prompt: "none" })}`, headers: [cookie] }, { error: "login_required" }),
    ],
  },
  {
    name: "アカウントの作成",
    steps: [
      authorize("認可リクエスト", 200, query({ prompt: "create" })),
      screen("login", 403),
      screen("register", 403),
      screen("register", 200, { account: "bob" }),
      screen("consent", 303),
      token("コードの交換", 200, grant()),
    ],
  },
  {
    name: "コードの期限",
    steps: [...signIn(), post(`/test/clock/${start + 60}`), token("期限を過ぎたコード", 400, grant(), "invalid_grant")],
  },
  {
    name: "max_age による再認証",
    steps: [
      ...signIn(),
      post(`/test/clock/${start + 100}`),
      step("認証が古い", 200, { target: `/authorize?${query({ max_age: "99" })}`, headers: [cookie] }),
      step("認証が新しい", 303, { target: `/authorize?${query({ max_age: "101" })}`, headers: [cookie] }),
      step("認証が古く、画面を出せない", 303, { target: `/authorize?${query({ max_age: "99", prompt: "none" })}`, headers: [cookie] }, { error: "login_required" }),
    ],
  },
  {
    name: "リダイレクトしない失敗",
    steps: [
      authorize("パラメーターが無い", 400, ""),
      step("クエリが無い", 400, { target: "/authorize" }),
      authorize("client_id が無い", 400, query({ client_id: undefined })),
      authorize("client_id が空", 400, query({ client_id: "" })),
      authorize("client_id が登録に無い", 400, query({ client_id: "unknown" })),
      authorize("client_id が重複する", 400, `${query()}&client_id=c1`),
      authorize("空の client_id と重複する", 400, `${query()}&client_id=`),
      authorize("client_id を復号できない", 400, `${query({ client_id: undefined })}&client_id=%zz`),
      authorize("redirect_uri が無い", 400, query({ redirect_uri: undefined })),
      authorize("redirect_uri が登録と違う", 400, query({ redirect_uri: "https://attacker.example/callback" })),
      authorize("redirect_uri の末尾が違う", 400, query({ redirect_uri: `${callback}/` })),
      authorize("redirect_uri のパスをたどる", 400, query({ redirect_uri: `${callback}/../x` })),
      authorize("redirect_uri が URI ではない", 400, query({ redirect_uri: "::" })),
      authorize("redirect_uri の種類が違う", 400, query({ redirect_uri: "javascript:alert(1)" })),
      authorize("redirect_uri が重複する", 400, `${query()}&redirect_uri=${encodeURIComponent(callback)}`),
      authorize("名前を符号化した redirect_uri と重複する", 400, `${query()}&redirect%5Furi=${encodeURIComponent(callback)}`),
    ],
  },
  {
    name: "リダイレクトで返す失敗",
    steps: [
      rejected("response_type が無い", query({ response_type: undefined })),
      rejected("response_type が token", query({ response_type: "token" }), "unsupported_response_type"),
      rejected("scope が無い", query({ scope: undefined }), "invalid_scope"),
      rejected("scope に openid が無い", query({ scope: "profile" }), "invalid_scope"),
      rejected("code_challenge_method が無い", query({ code_challenge_method: undefined })),
      rejected("code_challenge_method が plain", query({ code_challenge_method: "plain" })),
      rejected("code_challenge が無い", query({ code_challenge: undefined })),
      rejected("code_challenge が短い", query({ code_challenge: "short" })),
      rejected("request がある", query({ request: "x" }), "request_not_supported"),
      rejected("request_uri がある", query({ request_uri: "https://client.example/request" }), "request_uri_not_supported"),
      rejected("request と request_uri がある", query({ request: "x", request_uri: "y" }), "request_not_supported"),
      rejected("response_mode が fragment", query({ response_mode: "fragment" })),
      rejected("max_age が負", query({ max_age: "-1" })),
      rejected("max_age が数ではない", query({ max_age: "1e3" })),
      rejected("max_age に符号がある", query({ max_age: "+1" })),
      rejected("max_age に空白がある", query({ max_age: " 1" })),
      rejected("max_age が全角の数字", query({ max_age: "１" })),
      rejected("max_age の後ろに改行がある", query({ max_age: "1\n" })),
      rejected("nonce が長い", query({ nonce: "n".repeat(513) })),
      rejected("nonce が ASCII ではない", query({ nonce: "é" })),
      rejected("state が長い", query({ state: "s".repeat(2049) })),
      rejected("画面を出せない", query({ prompt: "none" }), "login_required"),
      rejected("none とほかの prompt", query({ prompt: "none login" })),
      rejected("知らない prompt", query({ prompt: "other" })),
      rejected("nonce が重複する", `${query()}&nonce=other`),
      rejected("知らないパラメーターが重複する", `${query()}&unknown=1&unknown=1`),
      rejected("空の nonce と重複する", `${query()}&nonce=`),
      rejected("state が重複する", `${query()}&state=second`),
      rejected("値を復号できない", `${query()}&display=%zz`),
      rejected("値が % で終わる", `${query()}&display=%`),
      rejected("値の % の後が1文字しかない", `${query()}&display=%4`),
      rejected("名前を復号できない", `${query()}&%ff=1`),
      rejected("UTF-8 の途中で終わる", `${query()}&display=%E6%97`),
      rejected("UTF-8 のサロゲート", `${query()}&display=%ED%A0%80`),
      rejected("UTF-8 の冗長な符号化", `${query()}&display=%C0%AF`),
      rejected("UTF-8 の範囲外", `${query()}&display=%F4%90%80%80`),
      rejected("復号できない値の重複", `${query()}&display=%zz&display=1`),
    ],
  },
  {
    name: "パラメーターの読み取り",
    steps: [
      authorize("知らないパラメーターと、空のパラメーターを無視する", 200, `${query()}&unknown=1&max_age=&request=&response_mode=query`),
      authorize("空の部分を無視する", 200, `&&${query()}&&`),
      authorize("名前が空のパラメーターと、= の無いパラメーター", 200, `${query()}&=1&flag`),
      authorize("; では区切らない", 200, `${query({ nonce: undefined })}&nonce=a;state=b;c=%3B`),
      authorize("値の = と ? を残す", 200, `${query({ state: undefined })}&state=a=b?c==`),
      authorize("+ と %20 と %2B", 200, `${query({ state: undefined })}&state=a+b%20c%2Bd`),
      authorize("名前の + と %", 200, `${query({ state: undefined, nonce: undefined })}&st%61te=x&no+nce=y`),
      authorize("復号は1回だけ行う", 200, `${query({ state: undefined })}&state=%2541`),
      authorize("# を残す", 200, `${query({ state: undefined })}&state=a#b`),
      authorize("名前の大文字と小文字を区別する", 200, `${query()}&NONCE=x`),
      authorize("UTF-8 の値", 200, `${query()}&display=%E6%97%A5%F0%9F%98%80%EF%BB%BF%00`),
      authorize("上限を超える max_age", 200, query({ max_age: "2592000" })),
      authorize("上限の max_age", 200, query({ max_age: "86400" })),
      authorize("上限に満たない max_age", 200, query({ max_age: "86399" })),
      authorize("とても大きい max_age", 200, query({ max_age: "9".repeat(400) })),
      authorize("0 で始まる max_age", 200, query({ max_age: `${"0".repeat(30)}7` })),
      authorize("0 の max_age", 200, query({ max_age: "0" })),
      authorize("redirect_uri にポートがある", 200, query({ client_id: "c3", redirect_uri: "http://127.0.0.1:8080/callback" })),
      authorize("リダイレクト先で特別な文字", 303, `${query({ prompt: "none", state: undefined })}&state=${encodeURIComponent("~*-._ !'()\"<>&=+%;,/?:@#[]{}|\\^`$")}`, { error: "login_required" }),
      authorize("独自の種類の redirect_uri", 303, query({ client_id: "c3", redirect_uri: "com.example.app:/callback", prompt: "none" }), { error: "login_required" }),
    ],
  },
  {
    name: "id_token_hint",
    steps: [
      ...signIn(),
      token("コードの交換", 200, grant()),
      authorize("期限の過ぎた、ほかのアカウントの ID Token", 200, query({ id_token_hint: "{{hint.bob}}" })),
      screen("login", 303, { error: "login_required" }),
      authorize("同じアカウント", 200, query({ id_token_hint: "{{id_token}}" })),
      screen("login", 303),
      ...["other-key", "other-issuer", "no-subject", "empty-subject", "number-subject", "array", "none", "hs256", "crit", "unknown-kid", "tampered", "padded", "loose-bits", "not-json"].map((x) =>
        rejected(`拒否する値 ${x}`, query({ id_token_hint: `{{hint.${x}}}` }))),
      rejected("JWT ではない", query({ id_token_hint: "x.y.z" })),
      rejected("部分が足りない", query({ id_token_hint: "x.y" })),
      rejected("部分が多い", query({ id_token_hint: "{{hint.long}}" })),
      rejected("点だけ", query({ id_token_hint: ".." })),
      rejected("重複する", `${query({ id_token_hint: "{{id_token}}" })}&id_token_hint=x`),
    ],
  },
  {
    name: "ブラウザの識別",
    steps: [
      authorize("1つ目のブラウザ", 200, query(), { as: "mine" }),
      authorize("2つ目のブラウザ", 200, query(), { as: "other" }),
      screen("login", 403, { request: "{{mine.request}}", cookie: "{{other.cookie}}" }),
      screen("login", 403, { request: "{{mine.request}}", cookie: "x=1" }),
      screen("login", 403, { request: "{{mine.request}}", cookie: "__Host-op_browser=short" }),
      screen("login", 403, { request: "unknown", cookie: "{{mine.cookie}}" }),
      screen("login", 403, { request: "unknown", cookie: "" }),
      screen("consent", 403, { request: "{{mine.request}}", cookie: "{{mine.cookie}}" }),
      screen("login", 403, { request: "{{mine.request}}", cookie: "{{mine.cookie}}", account: "nobody" }),
      screen("cancel", 303, { request: "{{mine.request}}", cookie: "{{mine.cookie}}", error: "access_denied" }),
      screen("cancel", 403, { request: "{{mine.request}}", cookie: "{{mine.cookie}}" }),
      screen("logout", 204, { cookie: "" }),
      step("ほかの Cookie と並ぶ", 200, { target: `/authorize?${query()}`, headers: [["Cookie", " a=1;{{mine.cookie}} ;  b=2"]] }),
      step("Cookie のヘッダーが2つある", 200, { target: `/authorize?${query()}`, headers: [["Cookie", "a=1"], ["Cookie", "{{mine.cookie}}"]] }),
      step("同じ名前の Cookie は、最初のものだけを使う", 200, { target: `/authorize?${query()}`, headers: [["Cookie", "__Host-op_browser=x; {{mine.cookie}}"]] }),
      step("名前の大文字と小文字が違う Cookie", 200, { target: `/authorize?${query()}`, headers: [["Cookie", "__host-op_browser=0000000000000000000000000000000000000000000"]] }),
      step("引用符のある Cookie", 200, { target: `/authorize?${query()}`, headers: [["Cookie", '__Host-op_browser="0000000000000000000000000000000000000000000"']] }),
    ],
  },
  {
    name: "POST の認可リクエスト",
    steps: [
      ...([
        ["同じパラメーター", query()],
        ["空の本文", ""],
        ["ヘッダーに書けない文字", `${query()}&x=#\r\n \x7f\x00\t"<>%zz`],
        ["UTF-8 の本文", `${query()}&x=${Buffer.from("日é😀\u{feff}", "utf8").toString("latin1")}`],
        ["UTF-8 ではない本文", "a=\xff&b=\xe6\x97&c=\xf0\x9f\x98x&d=\xed\xa0\x80&e=\xc0\xaf&f=\xf4\x90\x80\x80&g=\xe6\xe6\x97\xa5&h=\x80\x80&i=\xe0\x80\x80&j=\xf0\x80\x80\x80&k=\xf0\x9f"],
      ] as const).map(([name, body]) => step(name, 303, { method: "POST", target: "/authorize?ignored=1", headers: [["Content-Type", form]], body })),
      ...([
        ["文字コードがある", `${form};charset=UTF-8`, 303], ["; の前に空白がある", `${form}  ; charset=UTF-8`, 303], ["大文字", form.toUpperCase(), 303], ["前後に空白がある", `  ${form} \t`, 303],
        ["似た種類", `${form}x`, 415], ["JSON", "application/json", 415], ["空", "", 415], ["; の前にタブがある", `${form}\t;`, 415], ["2つ並ぶ", `${form}, ${form}`, 415],
      ] as const).map(([name, type, status]) => step(`Content-Type が${name}`, status, { method: "POST", target: "/authorize", headers: [["Content-Type", type]], body: "a=1" })),
      step("Content-Type が無い", 415, { method: "POST", target: "/authorize", body: "a=1" }),
      step("Content-Type が2つあれば、最初のものを使う", 303, { method: "POST", target: "/authorize", headers: [["Content-Type", form], ["Content-Type", "text/plain"]], body: "a=1" }),
    ],
  },
  {
    name: "パスとメソッド",
    steps: [
      ...["/", "/authorize/", "//authorize", "/./authorize", "/x/../authorize", "/%61uthorize", "/AUTHORIZE", "/authorize;x=1", "/authorize%3Fa=1", "/token/", "/jwks/", "/jwks%2f", "/.well-known/openid-configuration/", "/.well-known/", "/jwks#x", "http://127.0.0.1/jwks"].map((target) => step(`無いパス ${target}`, 404, { target })),
      step("無いパスへの POST", 404, { method: "POST", target: "/token/", headers: [["Content-Type", form]], body: grant({ code: "x" }) }),
      step("クエリを無視する", 200, { target: "/jwks?a=1&a=1&%zz" }),
      step("空のクエリ", 200, { target: "/jwks?" }),
      ...["PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"].flatMap((method) => ["/authorize", "/token", "/userinfo", "/jwks", "/.well-known/openid-configuration"].filter((target) => method !== "OPTIONS" || target !== "/userinfo").map((target) => step(`${method} ${target}`, 405, { method, target }))),
      step("GET /token", 405, { target: "/token" }),
      step("POST /jwks", 405, { method: "POST", target: "/jwks" }),
      step("POST /.well-known/openid-configuration", 405, { method: "POST", target: "/.well-known/openid-configuration" }),
      step("HEAD の 404", 404, { method: "HEAD", target: "/x" }),
    ],
  },
  {
    name: "UserInfo",
    steps: [
      ...signIn(),
      token("コードの交換", 200, grant()),
      userInfo("ヘッダーのアクセストークン", 200, [bearer]),
      userInfo("方式の名前の大文字と小文字、続く空白", 200, [["Authorization", "bEaReR   {{access_token}}"]]),
      userInfo("本文の無い POST", 200, [bearer], { method: "POST" }),
      userInfoForm("本文のアクセストークン", 200, "access_token={{access_token}}"),
      userInfoForm("ほかの方式のヘッダーと、本文のアクセストークン", 200, "access_token={{access_token}}", [["Authorization", basic]]),
      userInfo("ほかのクエリを無視する", 200, [bearer], { target: "/userinfo?a=1&a=1" }),
      userInfo("アクセストークンが無い", 401, []),
      userInfo("ほかの方式", 401, [["Authorization", basic]]),
      userInfo("似た名前の方式", 401, [["Authorization", "Bearerx {{access_token}}"]]),
      userInfo("値の無い Bearer", 401, [["Authorization", "Bearer"]]),
      userInfo("短い値", 401, [["Authorization", "Bearer x"]]),
      userInfo("余分な文字がある", 401, [["Authorization", "Bearer {{access_token}} x"]]),
      userInfo("発行していない値", 401, [["Authorization", `Bearer ${"u".repeat(43)}`]]),
      userInfo("ID Token は使えない", 401, [["Authorization", "Bearer {{id_token}}"]]),
      userInfo("最初の Authorization だけを使う", 401, [["Authorization", basic], bearer]),
      userInfo("URL のアクセストークン", 400, [], { target: "/userinfo?access_token={{access_token}}" }),
      userInfo("ヘッダーと URL のアクセストークン", 400, [bearer], { target: "/userinfo?access_token=" }),
      userInfoForm("ヘッダーと本文のアクセストークン", 400, "access_token={{access_token}}", [bearer]),
      userInfoForm("本文のアクセストークンが重複する", 400, "access_token={{access_token}}&access_token=x"),
      userInfoForm("本文を復号できない", 400, "access_token={{access_token}}&x=%zz"),
      userInfoForm("空のアクセストークン", 401, "access_token="),
      userInfo("本文の種類が違う", 401, [["Content-Type", "text/plain"]], { method: "POST", body: "access_token={{access_token}}" }),
      userInfo("別のオリジンからの事前の確認", 204, [["Origin", "https://spa.example"], ["Access-Control-Request-Method", "GET"], ["Access-Control-Request-Headers", "authorization"]], { method: "OPTIONS" }),
      post(`/test/clock/${start + 119}`),
      userInfo("期限の直前", 200, [bearer]),
      post(`/test/clock/${start + 120}`),
      userInfo("期限", 401, [bearer]),
      userInfo("復号できないクエリを無視する", 401, [], { target: "/userinfo?%zz" }),
    ],
  },
  {
    name: "UserInfo が返す範囲",
    steps: [
      ...signIn({ scope: "openid" }),
      token("openid だけのトークン", 200, grant()),
      userInfo("sub だけを返す", 200, [bearer]),
      step("同意していない scope を足すと、同意を求める", 200, { target: `/authorize?${query({ scope: "openid email" })}`, headers: [cookie] }),
      step("同意していない scope は、画面を出さずに得られない", 303, { target: `/authorize?${query({ scope: "openid email", prompt: "none" })}`, headers: [cookie] }, { error: "consent_required" }),
      screen("consent", 303),
      token("email のトークン", 200, grant()),
      userInfo("email の範囲を返す", 200, [bearer]),
      step("連絡先を求める", 200, { target: `/authorize?${query({ scope: "phone openid unknown address phone" })}`, headers: [cookie] }),
      screen("consent", 303),
      token("連絡先のトークン", 200, grant()),
      userInfo("連絡先の範囲を返す", 200, [bearer]),
      step("すべてを求める", 200, { target: `/authorize?${query({ scope: "openid profile email address phone offline_access" })}`, headers: [cookie] }),
      screen("consent", 303),
      token("すべてのトークン", 200, grant()),
      userInfo("すべての範囲を返す", 200, [bearer]),
    ],
  },
  {
    name: "使えなくなったアクセストークン",
    steps: [
      ...signIn(),
      token("コードの交換", 200, grant()),
      userInfo("失効の前", 200, [bearer]),
      token("コードの再提示", 400, grant(), "invalid_grant"),
      userInfo("失効の後", 401, [bearer]),
      authorize("アカウントの作成", 200, query({ prompt: "create" })),
      screen("register", 200, { account: "bob" }),
      screen("consent", 303),
      token("新しいアカウントのトークン", 200, grant()),
      userInfo("アプリケーションに、アカウントが無い", 401, [bearer]),
    ],
  },
  {
    name: "終わった認可リクエスト",
    steps: [
      ...signIn(),
      screen("consent", 403),
      screen("cancel", 403),
      token("コードの交換", 200, grant()),
    ],
  },
  {
    name: "クライアントの認証の失敗",
    steps: [
      ...signIn(),
      invalidClient("秘密が違う", grant(), [["Authorization", basicOf("c1:wrong")]]),
      invalidClient("クライアントが登録に無い", grant(), [["Authorization", basicOf("unknown:secret-of-client-1-abcdefghijklmnopqrstuvwx")]]),
      invalidClient("Base64 ではない", grant(), [["Authorization", "Basic !!!"]]),
      invalidClient("値が無い", grant(), [["Authorization", "Basic"]]),
      invalidClient("ヘッダーが空", grant(), [["Authorization", ""]]),
      invalidClient("コロンが無い", grant(), [["Authorization", basicOf("c1")]]),
      invalidClient("識別子が空", grant(), [["Authorization", basicOf(":secret-of-client-1-abcdefghijklmnopqrstuvwx")]]),
      invalidClient("秘密が空", grant(), [["Authorization", basicOf("c1:")]]),
      invalidClient("復号できない秘密", grant(), [["Authorization", basicOf("c1:%zz")]]),
      invalidClient("ASCII ではない秘密", grant(), [["Authorization", basicOf("c1:\xe9")]]),
      invalidClient("余分な文字がある", grant(), [["Authorization", `${basic} x`]]),
      invalidClient("パディングが多い", grant(), [["Authorization", "Basic YzE6===="]]),
      invalidClient("1文字だけ", grant(), [["Authorization", "Basic Y"]]),
      invalidClient("base64url の文字", grant(), [["Authorization", "Basic YzE6_-8="]]),
      invalidClient("Bearer", grant(), [["Authorization", "Bearer token"]]),
      invalidClient("認証が無い", grant(), []),
      invalidClient("client_id だけを送る", grant({ client_id: "c1" }), []),
      invalidClient("登録と違う方法", grant({ client_id: "c1", client_secret: "secret-of-client-1-abcdefghijklmnopqrstuvwx" }), []),
      invalidClient("client_secret だけを送る", grant({ client_secret: "secret-of-client-1-abcdefghijklmnopqrstuvwx" }), []),
      invalidClient("最初の Authorization だけを使う", grant(), [["Authorization", "Bearer x"], ["Authorization", basic]]),
      token("失敗しても、コードは使える", 200, grant()),
    ],
  },
  {
    name: "トークンリクエストの形式の誤り",
    steps: [
      ...signIn(),
      invalidRequest("code が重複する", `${grant()}&code=x`),
      invalidRequest("知らないパラメーターを復号できない", `${grant()}&x=%zz`),
      invalidRequest("2つの方法で認証する", grant({ client_id: "c1", client_secret: "secret-of-client-1-abcdefghijklmnopqrstuvwx" })),
      invalidRequest("Bearer と client_secret", grant({ client_secret: "x" }), [["Authorization", "Bearer x"]]),
      invalidRequest("空の Authorization と client_secret", grant({ client_id: "c1", client_secret: "secret-of-client-1-abcdefghijklmnopqrstuvwx" }), [["Authorization", ""]]),
      invalidRequest("client_id が認証と違う", grant({ client_id: "c2" })),
      invalidRequest("redirect_uri が無い", grant({ redirect_uri: undefined })),
      invalidRequest("redirect_uri が URI ではない", grant({ redirect_uri: "::" })),
      invalidRequest("code が無い", grant({ code: undefined })),
      invalidRequest("grant_type が無い", grant({ grant_type: undefined })),
      invalidRequest("grant_type が空", grant({ grant_type: "" })),
      invalidRequest("code_verifier が短い", grant({ code_verifier: "short" })),
      invalidRequest("Content-Type が JSON", grant(), [["Authorization", basic], ["Content-Type", "application/json"]]),
      invalidRequest("Content-Type が JSON で、認証も無い", grant(), [["Content-Type", "application/json"]]),
      invalidRequest("本文が無い", ""),
      invalidRequest("UTF-8 ではない code_verifier", `${grant({ code_verifier: undefined })}&code_verifier=\xff`),
      token("対応しない grant_type", 400, grant({ grant_type: "refresh_token" }), "unsupported_grant_type"),
      token("対応しない grant_type で、認証も無い", 400, grant({ grant_type: "refresh_token" }), "unsupported_grant_type", []),
      token("知らないコード", 400, grant({ code: "u".repeat(43) }), "invalid_grant"),
      invalidRequest("code が形式に合わない", grant({ code: "unknown" })),
      token("code_verifier が違う", 400, grant({ code_verifier: codeVerifier.replace("d", "e") }), "invalid_grant"),
      token("code_verifier が無い", 400, grant({ code_verifier: undefined }), "invalid_grant"),
      token("redirect_uri が違う", 400, grant({ redirect_uri: `${callback}/` }), "invalid_grant"),
      token("クエリを無視する", 200, grant({ client_id: "c1", unknown: "1" })),
    ],
  },
  {
    name: "認証の方法と読み取り",
    steps: [
      ...signIn(),
      token("方式の名前の大文字と小文字、続く空白、符号化した値", 200, grant(), undefined, [["Authorization", `bAsIc   ${Buffer.from("%631:secret%2Dof-client-1-abcdefghijklmnopqrstuvwx").toString("base64").replace(/=+$/u, "")}`]]),
      authorize("もう一度の認可リクエスト", 200, query()),
      screen("login", 303),
      token("Base64 の余った1文字は、基準の実装と同じく無視する", 200, grant(), undefined, [["Authorization", `${basicOf("c1:%73ecret-of-client-1-abcdefghijklmnopqrstuvwx")}Y`]]),
      ...signIn({ client_id: "c2", redirect_uri: `${callback}/` }),
      token("Basic は、登録と違う方法", 401, grant({ redirect_uri: `${callback}/` }), "invalid_client", [["Authorization", basicOf("c2:secret-of-client-2-abcdefghijklmnopqrstuvwx")]]),
      token("client_secret_post", 200, grant({ redirect_uri: `${callback}/`, client_id: "c2", client_secret: "secret-of-client-2-abcdefghijklmnopqrstuvwx" }), undefined, []),
      ...signIn({ client_id: "c3", redirect_uri: "http://127.0.0.1:8080/callback" }),
      token("秘密の無いクライアント", 200, grant({ redirect_uri: "http://127.0.0.1:8080/callback", client_id: "c3" }), undefined, []),
      authorize("nonce の無い認可リクエスト", 200, query({ nonce: undefined })),
      screen("login", 303),
      step("分割して送る本文", 200, {
        method: "POST", target: "/token", headers: [["Content-Type", form], ["Authorization", basic], ["Transfer-Encoding", "chunked"]],
        body: `1\r\n&\r\n{{length:${grant()}}}\r\n${grant()}\r\n0\r\n\r\n`,
      }),
    ],
  },
  {
    name: "本文の上限",
    steps: [
      token("上限と同じ長さ", 400, "a".repeat(65_536), "invalid_request"),
      token("上限を超える長さ", 413, "a".repeat(65_537)),
      token("上限を大きく超える長さ", 413, "a".repeat(200_000)),
      step("認可エンドポイント", 413, { method: "POST", target: "/authorize", headers: [["Content-Type", form]], body: "a".repeat(65_537) }),
      step("無いパス", 413, { method: "POST", target: "/x", body: "a".repeat(65_537) }),
      step("1 MB を超える本文", 413, { method: "POST", target: "/token", headers: [["Content-Type", form]], body: "a".repeat(1_100_000) }, { mayClose: true }),
      step("分割して送る本文", 413, { method: "POST", target: "/token", headers: [["Content-Type", form], ["Transfer-Encoding", "chunked"]], body: `10001\r\n${"a".repeat(0x10001)}\r\n0\r\n\r\n` }),
    ],
  },
  {
    name: "途中で終わる本文",
    steps: [
      ...signIn(),
      step("Content-Length より短い", 400, { method: "POST", target: "/token", headers: [["Content-Type", form], ["Authorization", basic], ["Content-Length", "1000"]], body: grant() }, { front: true, mayClose: true }),
      step("分割して送る本文が終わらない", 400, {
        method: "POST", target: "/token", headers: [["Content-Type", form], ["Authorization", basic], ["Transfer-Encoding", "chunked"]],
        body: `{{length:${grant()}}}\r\n${grant()}\r\n`,
      }, { front: true, mayClose: true }),
      token("途中で終わった要求は、コードを使わない", 200, grant()),
    ],
  },
  {
    name: "HTTP の構文の誤り",
    steps: [
      step("パスを復号できない", 404, { target: "/%zz" }, { front: true }),
      step("小文字のメソッド", 405, { method: "get", target: "/jwks" }, { front: true }),
      step("知らないメソッド", 405, { method: "FOO", target: "/jwks" }, { front: true }),
      step("符号化していない文字がクエリにある", 400, { target: `/authorize?${query()}&x=\xe6\x97\xa5` }, { front: true }),
      step("符号化していない文字がパスにある", 400, { target: "/jwks\xff" }, { front: true }),
      step("パスに空白がある", 400, { target: "/jw ks" }, { front: true }),
      step("ヘッダーの名前に空白がある", 400, { target: "/jwks", headers: [["A b", "1"]] }, { front: true }),
      step("Content-Length が食い違う", 400, { method: "POST", target: "/token", headers: [["Content-Length", "1"], ["Content-Length", "2"]], body: "ab" }, { front: true }),
      step("Content-Length が数ではない", 400, { method: "POST", target: "/token", headers: [["Content-Length", "+1"]], body: "a" }, { front: true }),
      step("分割の長さを読めない", 400, { method: "POST", target: "/token", headers: [["Transfer-Encoding", "chunked"]], body: "zz\r\n" }, { front: true }),
    ],
  },
  {
    name: "パスのある発行者",
    steps: [
      post("/test/reset/tenant"),
      step("メタデータ", 200, { target: "/tenant/.well-known/openid-configuration" }),
      step("ルートのメタデータ", 404, { target: "/.well-known/openid-configuration" }),
      step("RFC 8414 の形のパス", 404, { target: "/.well-known/openid-configuration/tenant" }),
      step("ルートの認可エンドポイント", 404, { target: `/authorize?${query()}` }),
      step("公開する鍵", 200, { target: "/tenant/jwks" }),
      step("認可リクエスト", 200, { target: `/tenant/authorize?${query()}` }),
      screen("login", 200),
      screen("consent", 303),
      step("POST の認可リクエスト", 303, { method: "POST", target: "/tenant/authorize", headers: [["Content-Type", form]], body: query() }),
      step("コードの交換", 200, { method: "POST", target: "/tenant/token", headers: [["Content-Type", form], ["Authorization", basic]], body: grant() }),
    ],
  },
];

const jwtOf = (key: KeyObject, header: object, payload: string): string => {
  const input = `${Buffer.from(JSON.stringify(header)).toString("base64url")}.${Buffer.from(payload).toString("base64url")}`;
  return `${input}.${sign("sha256", Buffer.from(input), key).toString("base64url")}`;
};

/** id_token_hint に使う値。どれも時刻に依存しない */
const hintsOf = (keys: HttpKeys): readonly (readonly [string, string])[] => {
  const [current, other] = [createPrivateKey(keys.current), createPrivateKey(keys.other)];
  const [kid, otherKid] = [current, other].map((key) => rs256Signer(key).jwks().keys[0]?.kid);
  const header = { alg: "RS256", typ: "JWT", kid };
  const claims = { iss: "https://op.example", sub: "alice" };
  const text = JSON.stringify(claims);
  const good = jwtOf(current, header, text);
  const [head = "", payload = "", signature = ""] = good.split(".");
  const encode = (x: unknown): string => Buffer.from(JSON.stringify(x)).toString("base64url");
  // 256 バイトの署名の最後の文字は、下の4ビットを使わない
  const last = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const loose = last[last.indexOf(signature.slice(-1)) + 1] ?? "";
  return [
    ["bob", jwtOf(current, header, JSON.stringify({ ...claims, sub: "bob", exp: 1 }))],
    ["other-key", jwtOf(other, { ...header, kid: otherKid }, text)],
    ["unknown-kid", jwtOf(current, { ...header, kid: "x" }, text)],
    ["other-issuer", jwtOf(current, header, JSON.stringify({ ...claims, iss: "https://other.example" }))],
    ["no-subject", jwtOf(current, header, JSON.stringify({ iss: claims.iss }))],
    ["empty-subject", jwtOf(current, header, JSON.stringify({ ...claims, sub: "" }))],
    ["number-subject", jwtOf(current, header, JSON.stringify({ ...claims, sub: 1 }))],
    ["array", jwtOf(current, header, "[]")],
    ["not-json", jwtOf(current, header, "{")],
    ["none", `${encode({ alg: "none", kid })}.${payload}.`],
    ["hs256", jwtOf(current, { ...header, alg: "HS256" }, text)],
    ["crit", jwtOf(current, { ...header, crit: ["exp"] }, text)],
    ["tampered", `${head}.${encode({ ...claims, sub: "bob" })}.${signature}`],
    ["padded", `${good}==`],
    ["loose-bits", `${good.slice(0, -1)}${loose}`],
    ["long", `${good}.x`],
  ].map(([name = "", jwt = ""]) => [`hint.${name}`, jwt] as const);
};

/** 応答のうち、比べる部分。ヘッダーの名前は小文字にする */
export type Observed = { readonly status: number; readonly headers: readonly string[]; readonly body: string };
const compared = [
  "access-control-allow-headers", "access-control-allow-methods", "access-control-allow-origin", "access-control-expose-headers", "allow", "cache-control", "content-length", "content-type", "location", "pragma", "referrer-policy", "set-cookie", "www-authenticate",
];

const render = (request: RawRequest, values: ReadonlyMap<string, string>): Buffer => {
  const fill = (text: string): string =>
    text
      .replaceAll(/\{\{length:(.*?\}\}.*?)\}\}/gsu, (_, inner: string) => fill(inner).length.toString(16))
      .replaceAll(/\{\{([^}]+)\}\}/gu, (_, name: string) => {
        const found = values.get(name);
        if (found === undefined) throw new Error(`${name} の値がありません`);
        return found;
      });
  const body = fill(request.body);
  const named = (name: string): boolean => request.headers.some(([n]) => n.toLowerCase() === name);
  const headers = [["Host", "127.0.0.1"], ["Connection", "close"], ...request.headers.map(([name, value]) => [name, fill(value)])];
  if (body !== "" && !named("content-length") && !named("transfer-encoding")) headers.push(["Content-Length", String(body.length)]);
  return Buffer.from(`${request.method} ${fill(request.target)} HTTP/1.1\r\n${headers.map(([n, v]) => `${n}: ${v}\r\n`).join("")}\r\n${body}`, "latin1");
};

const exchange = (port: number, bytes: Buffer, mayClose: boolean): Promise<string> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const socket = net.connect(port, "127.0.0.1", () => (mayClose ? socket.end(bytes) : socket.write(bytes)));
    const done = (): void => resolve(Buffer.concat(chunks).toString("latin1"));
    socket.setTimeout(10_000, () => void socket.destroy(new Error("応答がありません")));
    socket.on("data", (chunk: Buffer) => void chunks.push(chunk));
    socket.on("end", done);
    // 本文を読み終えずに閉じるサーバーでは、応答を受け取った後に接続が切れることがある
    socket.on("error", (error) => (chunks.length > 0 || mayClose ? done() : reject(error)));
  });

const dechunk = (body: string): string => {
  const end = body.indexOf("\r\n");
  const size = Number.parseInt(body.slice(0, end), 16);
  if (end < 0 || Number.isNaN(size)) throw new Error("分割した本文を読めません");
  return size === 0 ? "" : body.slice(end + 2, end + 2 + size) + dechunk(body.slice(end + 4 + size));
};

const parse = (response: string): Observed => {
  const end = response.indexOf("\r\n\r\n");
  const [first = "", ...lines] = response.slice(0, end).split("\r\n");
  const status = Number(/^HTTP\/1\.1 ([0-9]{3})(?: |$)/u.exec(first)?.[1]);
  if (end < 0 || Number.isNaN(status)) throw new Error(`HTTP の応答ではありません: ${JSON.stringify(response.slice(0, 200))}`);
  const headers = lines.map((line) => [line.slice(0, line.indexOf(":")).toLowerCase(), line.slice(line.indexOf(":") + 1).trim()] as const);
  const body = response.slice(end + 4);
  const chunked = headers.some(([name, value]) => name === "transfer-encoding" && value.toLowerCase() === "chunked");
  return { status, headers: headers.filter(([name]) => compared.includes(name)).map(([name, value]) => `${name}: ${value}`).sort(), body: chunked ? dechunk(body) : body };
};

const headerOf = (seen: Observed, name: string): string | undefined => seen.headers.find((x) => x.startsWith(`${name}: `))?.slice(name.length + 2);

const learned = (seen: Observed): readonly (readonly [string, string])[] => {
  const location = headerOf(seen, "location");
  const json = headerOf(seen, "content-type") === "application/json" && seen.body !== "" ? (JSON.parse(seen.body) as Readonly<Record<string, unknown>>) : {};
  const found = {
    cookie: headerOf(seen, "set-cookie")?.split(";")[0],
    request: json["requestId"],
    id_token: json["id_token"],
    access_token: json["access_token"],
    code: location === undefined ? undefined : /[?&]code=([^&]*)/u.exec(location)?.[1],
  };
  return Object.entries(found).flatMap(([name, value]) => (typeof value === "string" ? [[name, value] as const] : []));
};

const errorOf = (seen: Observed): string | undefined => {
  const redirected = /[?&]error=([^&]*)/u.exec(headerOf(seen, "location") ?? "")?.[1];
  return redirected ?? /^\{"error":"([a-z_]+)"\}$/u.exec(seen.body)?.[1];
};

/**
 * シナリオを1つずつ送り、"シナリオ / 手順" を名前とする応答を返す。表に書いた状態コードとエラーに合わなければ失敗する。
 * mayRefuseUndecodable を渡せば、undecodable の手順では、表のとおりの応答のほかに front と同じ拒否も認め、結果に含めない。
 * 識別子の番号がずれないように、その直後に初めの状態に戻す。基準のサーバーにも同じ値を渡して比べる
 */
export const observeHttp = async (port: number, keys: HttpKeys, scenarios: readonly HttpScenario[] = httpScenarios, { mayRefuseUndecodable = false }: { readonly mayRefuseUndecodable?: boolean } = {}): Promise<Readonly<Record<string, Observed>>> => {
  const seen: Record<string, Observed> = {};
  const hints = hintsOf(keys);
  for (const scenario of scenarios) {
    const values = new Map(hints);
    for (const [index, given] of [post("/test/reset/root"), ...scenario.steps].entries()) {
      const name = `${scenario.name} / ${index}. ${given.name}`;
      const observed = await exchange(port, render(given, values), given.mayClose === true).then((text) => (text === "" && given.mayClose === true ? undefined : parse(text))).catch((error: unknown) => {
        throw new Error(`${name}: ${String(error)}`);
      });
      if (observed === undefined) continue;
      const fail = (reason: string): never => {
        throw new Error(`${name}: ${reason}: ${JSON.stringify(observed)}`);
      };
      const refused = observed.status >= 400 && observed.status <= 499 && headerOf(observed, "location") === undefined && headerOf(observed, "set-cookie") === undefined;
      if (given.front === true) {
        if (!refused) fail("拒否されていません");
        continue;
      }
      const skipped = mayRefuseUndecodable && given.undecodable === true;
      if (skipped) await exchange(port, render(post("/test/reset/root"), values), false);
      if (skipped && refused) continue;
      if (observed.status !== given.status || errorOf(observed) !== given.error) fail(`期待は ${given.status} ${given.error ?? ""}`);
      for (const [key, value] of learned(observed)) {
        values.set(key, value);
        if (given.as !== undefined) values.set(`${given.as}.${key}`, value);
      }
      if (given.mayClose !== true && !skipped) seen[name] = observed;
    }
  }
  return seen;
};

export type RunningServer = { readonly port: number; readonly close: () => Promise<void> };

/** 検査を受けるサーバーを起動する。鍵のファイルを dir に置く */
export const startServer = async (command: string, args: readonly string[], keys: HttpKeys, dir: string, variables: Readonly<Record<string, string>> = {}): Promise<RunningServer> => {
  const [current, retired] = [path.join(dir, "http-key.pem"), path.join(dir, "http-retired.pem")];
  fs.writeFileSync(current, keys.current, { mode: 0o600 });
  fs.writeFileSync(retired, keys.retired);
  const child = spawn(command, args, { env: { ...process.env, ...variables, SANIWA_HTTP_KEY: current, SANIWA_HTTP_RETIRED: retired }, stdio: ["pipe", "pipe", "inherit"] });
  const exited = new Promise<void>((resolve) => void child.once("close", () => resolve()));
  const port = await new Promise<number>((resolve, reject) => {
    let output = "";
    child.once("error", reject);
    child.once("close", () => reject(new Error(`${command} が、ポートの番号を書かずに終わりました`)));
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString("utf8");
      const found = /^([0-9]+)\r?\n/u.exec(output)?.[1];
      if (found !== undefined) resolve(Number(found));
    });
  });
  return { port, close: () => (child.stdin.end(), exited) };
};

/** 基準とする TypeScript のサーバー */
export const referenceServer = async (keys: HttpKeys): Promise<RunningServer> => {
  const signer = rs256Signer(createPrivateKey(keys.current), [createPublicKey(keys.retired)]);
  const uri = (text: string): s.ServerUri => s.ServerUri.from(text);
  const tenant = "https://login.example/tenant";
  const configs: Readonly<Record<string, Partial<s.Config>>> = {
    root: {},
    tenant: { issuer: uri(tenant), endpoints: s.Endpoints.of({ authorization: uri(`${tenant}/authorize`), token: uri(`${tenant}/token`), userInfo: uri(`${tenant}/userinfo`), jwks: uri(`${tenant}/jwks`) }) },
  };
  const optional = <T>(x: $.Option<T>): T | null => (x.kind === "Some" ? x.value : null);
  let [now, count] = [start, 0];
  const make = (name: string) => {
    [now, count] = [start, 0];
    const empty = emptyState({ settings: s.OpSettings.of({ pkce: s.PkceRequirement.AllClients }) });
    const store = memoryStore(s.SessionState.of({ ...empty, accounts: $.ValueSet.of(s.AccountId.from("alice")) }));
    return createOpenIdProvider({
      plugins: { ...standardPlugins(store), clock: () => $.int(now), newId: () => `id-${String((count += 1)).padStart(40, "0")}` },
      config: { ...s.modelConfig, codeLifetime: s.Duration.from(60), accessTokenLifetime: s.Duration.from(120), ...configs[name] },
      signer,
      host: {
        claims: async (account) => (account === "alice" ? hostClaims : undefined),
        interact: async ({ requestId, operation, request }) => {
          const shown = { requestId, operation, maxAge: optional(request.maxAge), hint: optional(request.idTokenHint), nonce: optional(request.nonce), state: optional(request.clientState) };
          return { status: 200, headers: [["Content-Type", "application/json"]], body: JSON.stringify(shown) };
        },
      },
    });
  };
  let op = make("root");
  const nothing: HttpResponse = { status: 204, headers: [], body: "" };
  const app = async (request: HttpRequest): Promise<HttpResponse> => {
    const [, area, action = "", given = "", name = ""] = request.target.split("/");
    if (area === "test" && action === "reset") op = make(given);
    if (area === "test" && action === "clock") now = Number(given);
    if (area === "test") return nothing;
    if (area !== "screen") return op.handle(request);
    const account = s.AccountId.from(name);
    if (action === "logout") {
      await op.logout(request, account);
      return nothing;
    }
    const actions: Readonly<Record<string, () => Promise<Acted>>> = {
      login: () => op.login(request, given, account),
      selectAccount: () => op.selectAccount(request, given, account),
      register: () => op.register(request, given, account),
      consent: () => op.consent(request, given),
      cancel: () => op.cancel(request, given),
    };
    const acted = await actions[action]?.();
    if (acted === undefined) throw new Error(`操作 ${action} はありません`);
    return acted.kind === "Responded" ? acted.response : { status: 403, headers: [["Content-Type", "text/plain; charset=utf-8"]], body: acted.reason };
  };
  const server = createServer(nodeListener(app));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { port: (server.address() as AddressInfo).port, close: () => new Promise((resolve) => void server.close(() => resolve())) };
};
