import type { Option } from "../../../generated/typescript/runtime.ts";
import type { ServerUri } from "../../../generated/typescript/session.ts";
import { html } from "../host/html.ts";
import type { Html } from "../host/html.ts";
import { layout } from "../host/layout.ts";
import type { LoginFailure } from "./provider.ts";
import type { CallbackFailure, Login } from "./state.ts";

const callbackFailureTexts: Readonly<Record<CallbackFailure["kind"], string>> = {
  AttemptNotFound: "ログインの手続きが見つかりません。",
  StateMismatch: "認可レスポンスの state が一致しません。",
  IssuerMismatch: "認可レスポンスの iss が一致しません。",
  UnreadableCallback: "認可レスポンスを解釈できません。",
  ErrorReceived: "OpenID Provider がエラーを返しました。",
};

const loginFailureTexts: Readonly<Record<LoginFailure, string>> = {
  ProviderUnreachable: "OpenID Provider に接続できません。",
  MetadataUnusable: "OpenID Provider のメタデータを取得できません。",
  TokenRefused: "ID Token を取得できません。",
  KeysUnusable: "OpenID Provider の公開鍵を取得できません。",
  UserInfoRefused: "UserInfo を取得できません。",
  Malformed: "ID Token を解釈できません。",
  UnsupportedAlgorithm: "ID Token の署名アルゴリズムに対応していません。",
  UnknownKey: "ID Token の署名に対応する公開鍵がありません。",
  InvalidSignature: "ID Token の署名が正しくありません。",
  TokenIssuerMismatch: "ID Token の iss が一致しません。",
  AudienceMismatch: "ID Token の aud が一致しません。",
  Expired: "ID Token の有効期限が切れています。",
  NonceMismatch: "ID Token の nonce が一致しません。",
  AuthenticationTooOld: "ID Token の auth_time が max_age を満たしていません。",
  SubjectMismatch: "UserInfo の sub が ID Token と一致しません。",
};

const prompts = ["none", "login", "consent", "select_account", "create"];
const maxAges = ["0", "60", "3600"];

type Claim = readonly [name: string, value: string];

const claimList = (claims: readonly Claim[]): Html => html`<dl>${claims.map(([name, value]) => html`<dt>${name}</dt><dd>${value}</dd>`)}</dl>`;

const present = <T extends string>(name: string, value: Option<T>): readonly Claim[] => (value.kind === "Some" ? [[name, value.value]] : []);

export const createClientViews = (accountPage: ServerUri) => {
  const accountLink = html`<p><a href="${accountPage}">OpenID Provider のログイン中のアカウント</a></p>`;
  const failure = (text: string, claims: readonly Claim[]): Html =>
    layout("ログインエラー", [html`<p class="notice" role="alert">${text}</p>`, ...(claims.length > 0 ? [claimList(claims)] : []), html`<p><a href="/">ログイン画面に戻る</a></p>`]);
  return {
    loggedOut: (): Html =>
      layout("デモ用クライアント", [
        html`<form method="post" action="/login">
<label for="prompt">prompt</label>
<select id="prompt" name="prompt"><option value="">指定なし</option>${prompts.map((value) => html`<option>${value}</option>`)}</select>
<label for="max_age">max_age</label>
<select id="max_age" name="max_age"><option value="">指定なし</option>${maxAges.map((value) => html`<option value="${value}">${value} 秒</option>`)}</select>
<button class="primary">ログイン</button>
</form>`,
        accountLink,
      ]),
    loggedIn: ({ idToken, userInfo }: Login): Html =>
      layout("ログイン結果", [
        html`<h2>ID Token</h2>`,
        claimList([
          ["iss", idToken.issuer],
          ["sub", idToken.subject],
          ["aud", idToken.audience],
          ["exp", String(idToken.expiresAt)],
          ["iat", String(idToken.issuedAt)],
          ["auth_time", String(idToken.authTime)],
          ...present("nonce", idToken.nonce),
        ]),
        html`<h2>UserInfo</h2>`,
        claimList([["sub", userInfo.subject], ...present("preferred_username", userInfo.preferredUsername)]),
        html`<form method="post" action="/logout"><button>ログアウト</button></form>`,
        html`<p>ログアウトの対象は、このアプリケーションだけです。</p>`,
        accountLink,
      ]),
    callbackFailed: (rejected: CallbackFailure): Html =>
      failure(callbackFailureTexts[rejected.kind], rejected.kind === "ErrorReceived" ? [["error", rejected.value]] : []),
    loginFailed: (rejected: LoginFailure): Html => failure(loginFailureTexts[rejected], []),
  };
};
