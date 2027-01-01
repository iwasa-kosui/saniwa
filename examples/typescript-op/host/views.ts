import type { Option } from "../../../generated/typescript/runtime.ts";
import type {
  AccountId, ClientId, ClientPresentation, ConsentScreen, InteractionPage, LoginTarget, PageReason, Refusal, RequestId, Scope, Screen, UriHost, UriPort,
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

const scopeTexts: Readonly<Record<Scope, string>> = {
  Openid: "利用者の識別子",
  Profile: "プロフィール",
  Email: "メールアドレス",
  Address: "住所",
  Phone: "電話番号",
};

export type Names = {
  readonly client: (id: ClientId) => ClientName;
  readonly account: (id: AccountId) => Option<Username>;
};

const serviceDisplay: unique symbol = Symbol("ServiceDisplay");
type ServiceDisplay = { readonly [serviceDisplay]: true } & (
  | { readonly kind: "Registered"; readonly name: ClientName }
  | { readonly kind: "Document"; readonly presentation: ClientPresentation }
);
const ServiceDisplay = {
  of: (client: ClientId, discovered: Option<ClientPresentation>, nameOf: Names["client"]): ServiceDisplay =>
    discovered.kind === "Some"
      ? { [serviceDisplay]: true, kind: "Document", presentation: discovered.value }
      : { [serviceDisplay]: true, kind: "Registered", name: nameOf(client) },
};

const authorityOf = (host: UriHost, port: Option<UriPort>): string => (port.kind === "Some" ? `${host}:${port.value}` : host);

const returnDestinationOf = ({ redirectScheme, redirectHost, redirectPort }: ClientPresentation): string => {
  const authority = authorityOf(redirectHost, redirectPort);
  if (redirectScheme === "https") return authority;
  return authority === "" ? `${redirectScheme}:` : `${redirectScheme}://${authority}`;
};

const serviceTerms = (display: ServiceDisplay): Html => {
  switch (display.kind) {
    case "Registered":
      return html`<dt>サービス</dt><dd>${display.name}</dd>`;
    case "Document":
      return html`<dt>サービスのホスト名</dt><dd>${authorityOf(display.presentation.host, display.presentation.port)}</dd>
<dt>戻り先</dt><dd>${returnDestinationOf(display.presentation)}</dd>`;
  }
};

const autofocusOf = (display: ServiceDisplay): Html => {
  switch (display.kind) {
    case "Registered":
      return html` autofocus`;
    case "Document":
      return html``;
  }
};

const unverifiedOperatorWarning = "このサービスの運営者は確認されていません。ホスト名に心当たりがない場合は、手続きを中止してください。";
const localAppWarning = "手続きの結果は、この端末のアプリに送られる可能性があります。自分で開始した手続きでない場合は、中止してください。";

export const createViews = (names: Names, pathOf: (rid: RequestId, operation: string) => string, accountPath: string) => {
  const cancelForm = (rid: RequestId, button: Html): Html => html`<form method="post" action="${pathOf(rid, "cancel")}">${button}</form>`;

  const serviceWarnings = (display: ServiceDisplay): readonly Html[] => {
    switch (display.kind) {
      case "Registered":
        return [];
      case "Document":
        return [unverifiedOperatorWarning, ...(display.presentation.mayReachLocalApp ? [localAppWarning] : [])].map(alert);
    }
  };

  const service = (display: ServiceDisplay): readonly Html[] => [html`<dl>${serviceTerms(display)}</dl>`, ...serviceWarnings(display)];

  const accountsLink = html`<p><a href="${accountPath}" target="_blank" rel="noopener">ログアウトの画面を新しいタブで開く</a></p>`;

  const registeredName = (id: AccountId): Username => {
    const name = names.account(id);
    if (name.kind === "None") throw new Error("アカウントの記録がありません");
    return name.value;
  };

  const anyUsernameInput = (display: ServiceDisplay): Html => html`<input id="username" name="username" autocomplete="username" maxlength="64" required${autofocusOf(display)}>`;

  const usernameInput = (display: ServiceDisplay, target: LoginTarget): Html => {
    switch (target.kind) {
      case "AnyAccount":
        return anyUsernameInput(display);
      case "Suggested":
        return html`<input id="username" name="username" autocomplete="username" maxlength="64" required value="${registeredName(target.value)}">`;
      case "Required": {
        const name = names.account(target.value);
        return name.kind === "Some" ? html`<input id="username" name="username" autocomplete="username" readonly value="${name.value}">` : anyUsernameInput(display);
      }
    }
  };

  const login = (rid: RequestId, display: ServiceDisplay, target: LoginTarget): readonly Html[] => [
    ...service(display),
    html`<form method="post" action="${pathOf(rid, "login")}">
<label for="username">ユーザー名</label>
${usernameInput(display, target)}
<label for="password">パスワード</label>
<input id="password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
<button class="primary">ログイン</button>
</form>`,
    cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
  ];

  const create = (rid: RequestId, display: ServiceDisplay): readonly Html[] => [
    ...service(display),
    html`<form method="post" action="${pathOf(rid, "register")}">
<label for="username">ユーザー名</label>
<input id="username" name="username" autocomplete="username" maxlength="64" required${autofocusOf(display)} aria-describedby="username-format">
<small id="username-format">半角英数字と記号、64文字以内</small>
<label for="password">パスワード</label>
<input id="password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required aria-describedby="password-format">
<small id="password-format">半角英数字と記号、8文字以上128文字以内</small>
<button class="primary">登録</button>
</form>`,
    cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
  ];

  const selectAccount = (rid: RequestId, display: ServiceDisplay, accounts: Iterable<AccountId>): readonly Html[] => [
    ...service(display),
    html`<form method="post" action="${pathOf(rid, "select-account")}">${[...accounts].map(
      (account) => html`<button name="account" value="${account}">${registeredName(account)}</button>`,
    )}</form>`,
    cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
    accountsLink,
  ];

  const consent = (rid: RequestId, display: ServiceDisplay, { account, scopes }: ConsentScreen): readonly Html[] => {
    if (account.kind === "None") throw new Error("同意画面に対象のアカウントがありません");
    return [
      html`<dl>
${serviceTerms(display)}
<dt>アカウント</dt><dd>${registeredName(account.value)}</dd>
<dt>提供する情報</dt><dd><ul>${[...scopes].map((scope) => html`<li>${scopeTexts[scope]}</li>`)}</ul></dd>
</dl>`,
      ...serviceWarnings(display),
      html`<form method="post" action="${pathOf(rid, "consent")}">
<input type="hidden" name="account" value="${account.value}">
<button class="primary">許可</button>
</form>`,
      cancelForm(rid, html`<button>拒否</button>`),
      accountsLink,
    ];
  };

  const contentOf = (rid: RequestId, display: ServiceDisplay, screen: Screen): { readonly title: string; readonly content: readonly Html[] } => {
    switch (screen.kind) {
      case "Create":
        return { title: "アカウント登録", content: create(rid, display) };
      case "SelectAccount":
        return { title: "アカウントの選択", content: selectAccount(rid, display, screen.value) };
      case "Login":
        return { title: "ログイン", content: login(rid, display, screen.value) };
      case "Consent":
        return { title: "情報提供の同意", content: consent(rid, display, screen.value) };
    }
  };

  const alertsOf = ({ screen, refusal }: InteractionPage, notice: Option<Notice>): readonly string[] => [
    ...(refusal.kind === "Some" ? [refusalTexts[refusal.value]] : []),
    ...(notice.kind === "Some" && notice.value.screen === screen.kind ? [notice.value.text] : []),
  ];

  const alert = (text: string): Html => html`<p class="notice" role="alert">${text}</p>`;

  return {
    interaction: (rid: RequestId, page: InteractionPage, notice: Option<Notice>): Html => {
      const { title, content } = contentOf(rid, ServiceDisplay.of(page.client, page.discovered, names.client), page.screen);
      return layout(title, [...alertsOf(page, notice).map(alert), ...content]);
    },
    continuation: (rid: RequestId, { client, discovered, account }: Continuation, notice: Option<string>): Html => {
      const display = ServiceDisplay.of(client, discovered, names.client);
      return layout("続行の確認", [
        ...(notice.kind === "Some" ? [alert(notice.value)] : []),
        alert("別の画面で手続きが進んだため、続行の確認が必要です。"),
        html`<dl>
${serviceTerms(display)}
${account.kind === "Some" ? html`<dt>アカウント</dt><dd>${registeredName(account.value)}</dd>` : ""}
</dl>`,
        ...serviceWarnings(display),
        html`<form method="post" action="${pathOf(rid, "complete")}">
${account.kind === "Some" ? html`<input type="hidden" name="account" value="${account.value}">` : ""}
<button class="primary">続行</button>
</form>`,
        cancelForm(rid, html`<button class="quiet">キャンセル</button>`),
        accountsLink,
      ]);
    },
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
