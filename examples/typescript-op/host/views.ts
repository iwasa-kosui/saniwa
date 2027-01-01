import type { Option } from "../../../generated/typescript/runtime.ts";
import type {
  AccountId, ClientId, ConsentScreen, InteractionPage, LoginTarget, PageReason, Refusal, RequestId, Screen, ScopeToken,
} from "../../../generated/typescript/session.ts";
import type { ClientName } from "../config.ts";
import type { Continuation } from "../execution/browser.ts";
import type { Username } from "./accounts.ts";
import { html } from "./html.ts";
import type { Html } from "./html.ts";
import { layout } from "./layout.ts";

export type Notice = { readonly screen: Screen["kind"]; readonly text: string };

export const notices = {
  authenticationFailed: { screen: "Login", text: "ユーザー名またはパスワードが正しくありません。" },
  unusableCredentials: { screen: "Create", text: "ユーザー名またはパスワードの形式が正しくありません。" },
  accountNotSelected: { screen: "SelectAccount", text: "アカウントを選択してください。" },
  consentUnreadable: { screen: "Consent", text: "同意を確認できませんでした。内容を確認し、もう一度操作してください。" },
  tooManyLogins: { screen: "Login", text: "ログインの試行回数が上限に達しました。しばらく時間をおいてから、もう一度操作してください。" },
  loginInProgress: { screen: "Login", text: "ほかのログインを処理しています。しばらくしてから、もう一度操作してください。" },
  tooManyRegistrations: { screen: "Create", text: "アカウント登録の試行回数が上限に達しました。しばらく時間をおいてから、もう一度操作してください。" },
} as const satisfies Readonly<Record<string, Notice>>;

const refusalTexts: Readonly<Record<Refusal, string>> = {
  WrongBrowser: "この操作は受け付けられません。",
  NotPending: "この手続きは終了しています。",
  NotNextOperation: "必要な手続きが変更されました。内容を確認してください。",
  NotLoggedIn: "選択したアカウントはログインしていません。",
  UnknownAccount: "アカウントが登録されていません。",
  AlreadyRegistered: "このユーザー名は登録済みです。",
  AccountMismatch: "対象のアカウントが異なります。アカウントを確認してください。",
};

const reasonTexts: Readonly<Record<PageReason, string>> = {
  UnknownClient: "リクエスト元のサービスを確認できません。サービスの提供元に問い合わせてください。",
  MismatchedRedirectUri: "サービスの戻り先を確認できません。サービスの提供元に問い合わせてください。",
  ClientDocumentUnavailable: "サービスの情報を取得できません。時間をおいて、サービスの画面から操作をやり直してください。",
  ClientDocumentRejected: "サービスの情報が正しくありません。サービスの提供元に問い合わせてください。",
  UntrustedDestination: "サービスからのリクエストを処理できません。サービスの画面から操作をやり直してください。",
  AlreadyCompleted: "この手続きは完了しています。サービスの画面を確認してください。",
  UnknownRequest: "手続きが無効か、有効期限が切れています。サービスの画面から操作をやり直してください。",
};

const scopeTexts: ReadonlyMap<string, string> = new Map([
  ["openid", "利用者の識別子"],
  ["profile", "プロフィール"],
  ["email", "メールアドレス"],
  ["address", "住所"],
  ["phone", "電話番号"],
]);

const scopeText = (scope: ScopeToken): string => scopeTexts.get(scope) ?? scope;

export type Names = {
  readonly client: (id: ClientId) => ClientName;
  readonly account: (id: AccountId) => Option<Username>;
};

export const createViews = (names: Names, pathOf: (rid: RequestId, operation: string) => string, accountPath: string) => {
  const cancelForm = (rid: RequestId, button: Html): Html => html`<form method="post" action="${pathOf(rid, "cancel")}">${button}</form>`;

  const service = (client: ClientId): Html => html`<dl><dt>サービス</dt><dd>${names.client(client)}</dd></dl>`;

  const accountsLink = html`<p><a href="${accountPath}" target="_blank" rel="noopener">ログアウトの画面を新しいタブで開く</a></p>`;

  const registeredName = (id: AccountId): Username => {
    const name = names.account(id);
    if (name.kind === "None") throw new Error("アカウントの記録がありません");
    return name.value;
  };

  const anyUsernameInput = html`<input id="username" name="username" autocomplete="username" maxlength="64" required autofocus>`;

  const usernameInput = (target: LoginTarget): Html => {
    switch (target.kind) {
      case "AnyAccount":
        return anyUsernameInput;
      case "Suggested":
        return html`<input id="username" name="username" autocomplete="username" maxlength="64" required value="${registeredName(target.value)}">`;
      case "Required": {
        const name = names.account(target.value);
        return name.kind === "Some" ? html`<input id="username" name="username" autocomplete="username" readonly value="${name.value}">` : anyUsernameInput;
      }
    }
  };

  const login = (rid: RequestId, client: ClientId, target: LoginTarget): readonly Html[] => [
    service(client),
    html`<form method="post" action="${pathOf(rid, "login")}">
<label for="username">ユーザー名</label>
${usernameInput(target)}
<label for="password">パスワード</label>
<input id="password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
<button class="primary">ログイン</button>
</form>`,
    cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
  ];

  const create = (rid: RequestId, client: ClientId): readonly Html[] => [
    service(client),
    html`<form method="post" action="${pathOf(rid, "register")}">
<label for="username">ユーザー名</label>
<input id="username" name="username" autocomplete="username" maxlength="64" required autofocus aria-describedby="username-format">
<small id="username-format">半角英数字と記号、64文字以内</small>
<label for="password">パスワード</label>
<input id="password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required aria-describedby="password-format">
<small id="password-format">半角英数字と記号、8文字以上128文字以内</small>
<button class="primary">登録</button>
</form>`,
    cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
  ];

  const selectAccount = (rid: RequestId, client: ClientId, accounts: Iterable<AccountId>): readonly Html[] => [
    service(client),
    html`<form method="post" action="${pathOf(rid, "select-account")}">${[...accounts].map(
      (account) => html`<button name="account" value="${account}">${registeredName(account)}</button>`,
    )}</form>`,
    cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
    accountsLink,
  ];

  const consent = (rid: RequestId, client: ClientId, { account, scopes }: ConsentScreen): readonly Html[] => {
    if (account.kind === "None") throw new Error("同意画面に対象のアカウントがありません");
    return [
      html`<dl>
<dt>サービス</dt><dd>${names.client(client)}</dd>
<dt>アカウント</dt><dd>${registeredName(account.value)}</dd>
<dt>提供する情報</dt><dd><ul>${[...scopes].map((scope) => html`<li>${scopeText(scope)}</li>`)}</ul></dd>
</dl>`,
      html`<form method="post" action="${pathOf(rid, "consent")}">
<input type="hidden" name="account" value="${account.value}">
<button class="primary">許可</button>
</form>`,
      cancelForm(rid, html`<button>拒否</button>`),
      accountsLink,
    ];
  };

  const contentOf = (rid: RequestId, client: ClientId, screen: Screen): { readonly title: string; readonly content: readonly Html[] } => {
    switch (screen.kind) {
      case "Create":
        return { title: "アカウント登録", content: create(rid, client) };
      case "SelectAccount":
        return { title: "アカウントの選択", content: selectAccount(rid, client, screen.value) };
      case "Login":
        return { title: "ログイン", content: login(rid, client, screen.value) };
      case "Consent":
        return { title: "情報提供の同意", content: consent(rid, client, screen.value) };
    }
  };

  const alertsOf = ({ screen, refusal }: InteractionPage, notice: Option<Notice>): readonly string[] => [
    ...(refusal.kind === "Some" ? [refusalTexts[refusal.value]] : []),
    ...(notice.kind === "Some" && notice.value.screen === screen.kind ? [notice.value.text] : []),
  ];

  const alert = (text: string): Html => html`<p class="notice" role="alert">${text}</p>`;

  return {
    interaction: (rid: RequestId, page: InteractionPage, notice: Option<Notice>): Html => {
      const { title, content } = contentOf(rid, page.client, page.screen);
      return layout(title, [...alertsOf(page, notice).map(alert), ...content]);
    },
    continuation: (rid: RequestId, { client, account }: Continuation, notice: Option<string>): Html =>
      layout("続行の確認", [
        ...(notice.kind === "Some" ? [alert(notice.value)] : []),
        alert("別の画面で手続きが進んだため、続行の確認が必要です。"),
        html`<dl>
<dt>サービス</dt><dd>${names.client(client)}</dd>
${account.kind === "Some" ? html`<dt>アカウント</dt><dd>${registeredName(account.value)}</dd>` : ""}
</dl>`,
        html`<form method="post" action="${pathOf(rid, "complete")}">
${account.kind === "Some" ? html`<input type="hidden" name="account" value="${account.value}">` : ""}
<button class="primary">続行</button>
</form>`,
        cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
        accountsLink,
      ]),
    accounts: (action: string, accounts: Iterable<AccountId>, unfinished: boolean): Html => {
      const forms = [...accounts].map((account) => html`<form method="post" action="${action}">
<dl><dt>ユーザー名</dt><dd>${registeredName(account)}</dd></dl>
<input type="hidden" name="account" value="${account}">
<button aria-label="${registeredName(account)} をログアウト">ログアウト</button>
</form>`);
      return layout("ログイン中のアカウント", [
        ...(unfinished ? [alert("ログアウトを適用できませんでした。ログイン中のアカウントを確認してください。")] : []),
        ...(forms.length > 0 ? forms : [html`<p>ログイン中のアカウントはありません。</p>`]),
      ]);
    },
    throttled: (text: string): Html => layout("試行回数の制限", [alert(text)]),
    error: (reason: PageReason): Html => layout("エラー", [html`<p>${reasonTexts[reason]}</p>`]),
  };
};

export type Views = ReturnType<typeof createViews>;
