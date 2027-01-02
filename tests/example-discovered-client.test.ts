import { describe, expect, it, vi } from "vitest";
import { ClientName } from "../examples/typescript-op/config.ts";
import { createBrowserOperations } from "../examples/typescript-op/execution/browser.ts";
import type { AuthorizationQuery, Continuation, Started } from "../examples/typescript-op/execution/browser.ts";
import { RequestCapacity } from "../examples/typescript-op/domain/authorization-limits.ts";
import { ProviderState } from "../examples/typescript-op/execution/state.ts";
import { Account, AccountDirectory, Username } from "../examples/typescript-op/host/accounts.ts";
import { createIssuance, systemRandom } from "../examples/typescript-op/host/random.ts";
import { createViews } from "../examples/typescript-op/host/views.ts";
import { createMemoryStore } from "../examples/typescript-op/store/memory.ts";
import { int, none, some, ValueMap, ValueSet } from "../generated/typescript/runtime.ts";
import type { Option } from "../generated/typescript/runtime.ts";
import type { BrowserId } from "../generated/typescript/session.ts";
import {
  AccountId, ChallengeMethodParam, ClientDocument, ClientId, ClientIdMetadataDocuments, ClientPresentation, CodeChallenge, ConsentScreen, create, DocumentResponse,
  Duration, Endpoints, InteractionPage, LoginTarget, OpSettings, PkceRequirement, PromptParam, RedirectUri, RequestId, RequestObjectUse, ResponseTypeParam,
  Scope, ScopeParam, Screen, ServerUri, successStatus, UriHost, UriPort, UriScheme,
} from "../generated/typescript/session.ts";
import { standardExterns } from "../generated/typescript/standard.ts";

const unverified = "このサービスの運営者は確認されていません。ホスト名に心当たりがない場合は、手続きを中止してください。";
const localApp = "手続きの結果は、この端末のアプリに送られる可能性があります。自分で開始した手続きでない場合は、中止してください。";

const rid = RequestId.from("r".repeat(22));
const client = ClientId.from("https://client.example:8443/client.json");
const account = AccountId.from("account-1");

const presentationWith = (overrides: Partial<Parameters<typeof ClientPresentation.of>[0]> = {}): ClientPresentation =>
  ClientPresentation.of({
    host: UriHost.from("client.example"),
    port: some(UriPort.from("8443")),
    redirectHost: UriHost.from("return.example"),
    redirectPort: some(UriPort.from("9443")),
    redirectScheme: UriScheme.from("https"),
    mayReachLocalApp: false,
    ...overrides,
  });

const screens: readonly (readonly [string, Screen])[] = [
  ["新規登録", Screen.Create],
  ["アカウントの選択", Screen.SelectAccount(ValueSet.of(account))],
  ["ログイン", Screen.Login(LoginTarget.AnyAccount)],
  ["同意", Screen.Consent(ConsentScreen.of({ account: some(account), scopes: ValueSet.of(Scope.Openid) }))],
];

const viewsWith = (nameOf: (id: ClientId) => ClientName) =>
  createViews({ client: nameOf, account: () => some(Username.from("alice")) }, (id, operation) => `/interaction/${id}/${operation}`, "/account");

const render = (discovered: Option<ClientPresentation>, nameOf: (id: ClientId) => ClientName) => {
  const views = viewsWith(nameOf);
  return [
    ...screens.map(([label, screen]): readonly [string, string] => [
      label,
      views.interaction(rid, InteractionPage.of({ status: successStatus, client, discovered, screen, refusal: none() }), none()).toString(),
    ]),
    ["完了の確認", views.continuation(rid, { client, discovered, account }, none()).toString()] as const,
  ];
};

const unnamed = () => vi.fn<(id: ClientId) => ClientName>(() => {
  throw new Error("文書で登録したクライアントの表示名はありません");
});

const occurrences = (body: string, text: string): number => body.split(text).length - 1;

const positionOf = (body: string, pattern: RegExp): number => {
  const found = pattern.exec(body);
  return found === null ? Number.POSITIVE_INFINITY : found.index;
};

describe("文書で登録したクライアントの画面", () => {
  it("5つの画面で、ホスト名、戻り先、警告を1回ずつ表示し、表示名を引かない", () => {
    const nameOf = unnamed();
    const rendered = render(some(presentationWith()), nameOf);
    expect(rendered.map(([label]) => label)).toEqual(["新規登録", "アカウントの選択", "ログイン", "同意", "完了の確認"]);
    for (const [label, body] of rendered) {
      expect(body, label).toContain("<dt>サービスのホスト名</dt><dd>client.example:8443</dd>");
      expect(body, label).toContain("<dt>戻り先</dt><dd>return.example:9443</dd>");
      expect(body, label).toContain(`<p class="notice" role="alert">${unverified}</p>`);
      expect([occurrences(body, "client.example:8443</dd>"), occurrences(body, unverified)], label).toEqual([1, 1]);
      expect(body, label).not.toContain("<dt>サービス</dt>");
    }
    expect(nameOf).not.toHaveBeenCalled();
  });

  it("端末のアプリに届く可能性があるときだけ、端末のアプリの警告を表示する", () => {
    for (const [label, body] of render(some(presentationWith({ mayReachLocalApp: true })), unnamed())) {
      expect(occurrences(body, `<p class="notice" role="alert">${localApp}</p>`), label).toBe(1);
    }
    for (const [label, body] of render(some(presentationWith({ mayReachLocalApp: false })), unnamed())) {
      expect(body, label).not.toContain(localApp);
    }
  });

  it("警告を、入力欄とボタンより前に置く", () => {
    for (const [label, body] of render(some(presentationWith({ mayReachLocalApp: true })), unnamed())) {
      const firstControl = positionOf(body, /<(?:input|button)\b/u);
      expect(firstControl, label).toBeLessThan(Number.POSITIVE_INFINITY);
      expect(body.indexOf(unverified), label).toBeGreaterThan(-1);
      expect(body.indexOf(unverified), label).toBeLessThan(firstControl);
      expect(body.indexOf(localApp), label).toBeLessThan(firstControl);
    }
  });

  it("ポートが無ければホスト名だけを表示し、https 以外の戻り先はスキームも表示する", () => {
    const destinationOf = (overrides: Parameters<typeof presentationWith>[0]) =>
      render(some(presentationWith({ port: none(), redirectPort: none(), ...overrides })), unnamed());
    for (const [label, body] of destinationOf({})) {
      expect(body, label).toContain("<dt>サービスのホスト名</dt><dd>client.example</dd>");
      expect(body, label).toContain("<dt>戻り先</dt><dd>return.example</dd>");
    }
    for (const [label, body] of destinationOf({ redirectScheme: UriScheme.from("http"), redirectHost: UriHost.from("127.0.0.1"), redirectPort: some(UriPort.from("8080")) })) {
      expect(body, label).toContain("<dt>戻り先</dt><dd>http://127.0.0.1:8080</dd>");
    }
    for (const [label, body] of destinationOf({ redirectScheme: UriScheme.from("com.example.app"), redirectHost: UriHost.from("callback") })) {
      expect(body, label).toContain("<dt>戻り先</dt><dd>com.example.app://callback</dd>");
    }
    for (const [label, body] of destinationOf({ redirectScheme: UriScheme.from("com.example.app"), redirectHost: UriHost.from("") })) {
      expect(body, label).toContain("<dt>戻り先</dt><dd>com.example.app:</dd>");
    }
  });

  it("HTML の特殊文字をエスケープする", () => {
    const hostile = `<img src=x onerror="a('1')">&`;
    const escaped = "&lt;img src=x onerror=&quot;a(&#39;1&#39;)&quot;&gt;&amp;";
    const presentation = presentationWith({
      host: UriHost.from(hostile),
      port: some(UriPort.from(hostile)),
      redirectHost: UriHost.from(hostile),
      redirectPort: some(UriPort.from(hostile)),
      redirectScheme: UriScheme.from(hostile),
    });
    for (const [label, body] of render(some(presentation), unnamed())) {
      expect(body, label).not.toContain("<img");
      expect(body, label).toContain(`<dd>${escaped}:${escaped}</dd>`);
      expect(body, label).toContain(`<dd>${escaped}://${escaped}:${escaped}</dd>`);
    }
  });

  it("国際化ドメイン名を xn-- の表記のまま表示する", () => {
    const host = UriHost.from("xn--r8jz45g.xn--zckzah");
    for (const [label, body] of render(some(presentationWith({ host, redirectHost: host })), unnamed())) {
      expect(body, label).toContain("<dd>xn--r8jz45g.xn--zckzah:8443</dd>");
      expect(body, label).toContain("<dd>xn--r8jz45g.xn--zckzah:9443</dd>");
      expect(body, label).not.toContain("例え");
    }
  });
});

describe("登録済みのクライアントの画面", () => {
  it("設定の表示名を表示し、警告を表示しない", () => {
    const nameOf = vi.fn<(id: ClientId) => ClientName>(() => ClientName.from("Example Service"));
    for (const [label, body] of render(none(), nameOf)) {
      expect(body, label).toContain("<dt>サービス</dt><dd>Example Service</dd>");
      for (const text of ["サービスのホスト名", "戻り先", unverified, localApp]) {
        expect(body, label).not.toContain(text);
      }
      expect(occurrences(body, `role="alert"`), label).toBe(label === "完了の確認" ? 1 : 0);
    }
    expect(nameOf).toHaveBeenCalledTimes(5);
  });
});

describe("ユーザー名欄の autofocus", () => {
  const usernameFields = (discovered: Option<ClientPresentation>, nameOf: (id: ClientId) => ClientName) => {
    const views = createViews({ client: nameOf, account: () => none() }, (id, operation) => `/interaction/${id}/${operation}`, "/account");
    return [Screen.Create, Screen.Login(LoginTarget.AnyAccount), Screen.Login(LoginTarget.Required(account))].map((screen) => {
      const page = InteractionPage.of({ status: successStatus, client, discovered, screen, refusal: none() });
      return /<input id="username"[^>]*>/u.exec(views.interaction(rid, page, none()).toString())?.[0] ?? "";
    });
  };

  it("文書で登録したクライアントでは付けない", () => {
    for (const field of usernameFields(some(presentationWith()), unnamed())) {
      expect(field).toContain(`name="username"`);
      expect(field).not.toContain("autofocus");
    }
  });

  it("登録済みのクライアントでは付ける", () => {
    for (const field of usernameFields(none(), () => ClientName.from("Example Service"))) {
      expect(field).toContain(" autofocus");
    }
  });
});

const documentClientId = ClientId.from("https://client.example/client.json");
const documentRedirectUri = RedirectUri.from("http://127.0.0.1:8080/callback");

const enabledRules = () =>
  create(standardExterns, {
    codeLifetime: Duration.from(60),
    accessTokenLifetime: Duration.from(600),
    requestLifetime: Duration.from(600),
    requestCookieLimit: int(10),
    issuer: ServerUri.from("https://op.test"),
    idTokenLifetime: Duration.from(3600),
    authenticationContext: none(),
    registeredClients: ValueMap.of(),
    documentClientScopes: ValueSet.of(Scope.Openid),
    endpoints: Endpoints.of({
      authorization: ServerUri.from("https://op.test/authorize"),
      token: ServerUri.from("https://op.test/token"),
      userInfo: ServerUri.from("https://op.test/userinfo"),
      jwks: ServerUri.from("https://op.test/jwks"),
    }),
    clientIdMetadataDocuments: ClientIdMetadataDocuments.Enabled,
  });

const documentQuery: AuthorizationQuery = {
  client: documentClientId,
  uri: documentRedirectUri,
  raw: PromptParam.from(""),
  maxAge: none(),
  hint: none(),
  challenge: some(CodeChallenge.from("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")),
  challengeMethod: ChallengeMethodParam.from("S256"),
  nonce: none(),
  clientState: none(),
  responseType: ResponseTypeParam.from("code"),
  scope: ScopeParam.from("openid"),
  requestObject: RequestObjectUse.Absent,
  malformed: false,
  document: some(DocumentResponse.of({
    status: int(200),
    document: some(ClientDocument.of({
      clientId: some(documentClientId),
      redirectUris: ValueSet.of(documentRedirectUri),
      applicationType: none(),
      authMethods: none(),
      authMethod: none(),
      grantTypes: none(),
      responseTypes: none(),
      credentials: ValueSet.of(),
    })),
  })),
};

describe("完了の確認に渡す値", () => {
  it("文書で登録したクライアントの値を、完了の確認の画面まで渡す", () => {
    const rules = enabledRules();
    const issuance = createIssuance(systemRandom);
    const registered = AccountDirectory.register(AccountDirectory.empty(), Account.of(account, Username.from("alice"), issuance.unmatchedPassword()));
    if (registered.kind === "Err") throw new Error(registered.value);
    const store = createMemoryStore(
      ProviderState.initial(OpSettings.of({ pkce: PkceRequirement.AllClients }), registered.value, int(1_800_000_000)),
      (state) => state,
    );
    const requestSecret = issuance.requestSecret();
    const capacity = RequestCapacity.parse(2);
    if (capacity.kind === "Err") throw new Error(capacity.value);
    const operations = createBrowserOperations(rules, store, { ...issuance, requestSecret: () => requestSecret }, capacity.value);
    const startedBy = (browser: BrowserId): Started => {
      const started = operations.start(browser, ValueMap.of(), documentQuery);
      if (started.kind === "Err") throw new Error(started.value);
      return started.value;
    };
    const presented = some(rules.requestBindingOf(requestSecret));

    const guest = rules.browserIdOf(issuance.browserSecret());
    const first = startedBy(guest);
    const signedIn = operations.login({ rid: first.rid, actor: guest, presented }, account);
    if (signedIn.loginCookie.kind === "None") throw new Error("ログインの Cookie がありません");
    const actor = rules.browserIdOf(signedIn.loginCookie.value);
    const second = startedBy(actor);
    expect(operations.consent({ rid: second.rid, actor, presented }, account).page.kind).toBe("Redirect");

    const action = { rid: first.rid, actor, presented };
    const expected = some(ClientPresentation.of({
      host: UriHost.from("client.example"),
      port: none(),
      redirectHost: UriHost.from("127.0.0.1"),
      redirectPort: some(UriPort.from("8080")),
      redirectScheme: UriScheme.from("http"),
      mayReachLocalApp: true,
    }));
    const continuationOf = ({ page }: ReturnType<typeof operations.current>): Continuation => {
      if (page.kind !== "ConfirmContinuation") throw new Error(`完了の確認ではありません: ${page.kind}`);
      return page.value;
    };
    const current = continuationOf(operations.current(action));
    expect(current.discovered).toEqual(expected);
    expect(continuationOf(operations.complete(action, none())).discovered).toEqual(expected);

    const nameOf = unnamed();
    const body = viewsWith(nameOf).continuation(first.rid, current, none()).toString();
    expect(body).toContain("<dt>戻り先</dt><dd>http://127.0.0.1:8080</dd>");
    expect(body).toContain(localApp);
    expect(nameOf).not.toHaveBeenCalled();
  });
});
