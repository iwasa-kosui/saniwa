// session: DSL から生成した標準プラグインと実行層。手で編集しない。DSL を変更し、pnpm gen で再生成する。
import * as $ from "./runtime.ts";
import * as s from "./session.ts";
import * as std from "./std.ts";

/** 外部関数の標準の実装 */
export const standardExterns: s.Externs = {
  asciiBytes: (text) => s.AsciiBytes.from(std.asciiBytes(text)),
  sha256: (input) => s.Digest.from(std.sha256(input)),
  base64url: (digest) => s.CodeChallenge.from(std.base64url(digest)),
  interpretUri: (uri) => {
    const r = std.parseUri(uri);
    if (r.kind === "Err") return $.err<s.UriParts, s.UriError>(s.UriError[r.value]);
    return $.ok<s.UriParts, s.UriError>(s.UriParts.of({
      scheme: s.UriScheme.from(r.value.scheme),
      hasAuthority: r.value.hasAuthority,
      userinfo: r.value.userinfo.kind === "Some" ? $.some<s.UriUserinfo>(s.UriUserinfo.from(r.value.userinfo.value)) : $.none<s.UriUserinfo>(),
      host: s.UriHost.from(r.value.host),
      port: r.value.port.kind === "Some" ? $.some<s.UriPort>(s.UriPort.from(r.value.port.value)) : $.none<s.UriPort>(),
      path: s.UriPath.from(r.value.path),
      query: r.value.query.kind === "Some" ? $.some<s.UriQuery>(s.UriQuery.from(r.value.query.value)) : $.none<s.UriQuery>(),
      fragment: r.value.fragment.kind === "Some" ? $.some<s.UriFragment>(s.UriFragment.from(r.value.fragment.value)) : $.none<s.UriFragment>(),
    }));
  },
  interpretServerUri: (uri) => {
    const r = std.parseUri(uri);
    if (r.kind === "Err") return $.err<s.UriParts, s.UriError>(s.UriError[r.value]);
    return $.ok<s.UriParts, s.UriError>(s.UriParts.of({
      scheme: s.UriScheme.from(r.value.scheme),
      hasAuthority: r.value.hasAuthority,
      userinfo: r.value.userinfo.kind === "Some" ? $.some<s.UriUserinfo>(s.UriUserinfo.from(r.value.userinfo.value)) : $.none<s.UriUserinfo>(),
      host: s.UriHost.from(r.value.host),
      port: r.value.port.kind === "Some" ? $.some<s.UriPort>(s.UriPort.from(r.value.port.value)) : $.none<s.UriPort>(),
      path: s.UriPath.from(r.value.path),
      query: r.value.query.kind === "Some" ? $.some<s.UriQuery>(s.UriQuery.from(r.value.query.value)) : $.none<s.UriQuery>(),
      fragment: r.value.fragment.kind === "Some" ? $.some<s.UriFragment>(s.UriFragment.from(r.value.fragment.value)) : $.none<s.UriFragment>(),
    }));
  },
  digestCode: (text) => s.CodeId.from(std.digestOf(text.reveal())),
  digestToken: (text) => s.TokenId.from(std.digestOf(text.reveal())),
  digestBrowser: (text) => s.BrowserId.from(std.digestOf(text.reveal())),
  digestClientSecret: (text) => s.SecretDigest.from(std.digestOf(text.reveal())),
};

/** 状態の保存先。update は、読み出しから保存までを、ほかの update と重ならないように行う */
export type Store = {
  readonly update: <T>(run: (state: s.SessionState) => { readonly next: s.SessionState | undefined; readonly value: T }) => Promise<T>;
};

/** 何も登録していない状態 */
export const emptyState = (given: Pick<s.SessionState, "settings">): s.SessionState =>
  s.SessionState.of({
    accounts: $.ValueSet.of<s.AccountId>(),
    sessions: $.ValueMap.of<s.BrowserId, $.ValueMap<s.AccountId, $.Int>>(),
    consents: $.ValueSet.of<s.Consent>(),
    requests: $.ValueMap.of<s.RequestId, s.AuthRequest>(),
    codes: $.ValueMap.of<s.CodeId, s.Code>(),
    tokens: $.ValueMap.of<s.TokenId, s.Token>(),
    clock: $.int(0),
    settings: given.settings,
  });

/** メモリ上の保存先。プロセスが終われば消える。期限の切れた値も消さない */
export const memoryStore = (initial: s.SessionState): Store & { readonly current: () => s.SessionState } => {
  let state = initial;
  return {
    current: () => state,
    update: async (run) => {
      const { next, value } = run(state);
      if (next !== undefined) state = next;
      return value;
    },
  };
};

export type Plugins = {
  readonly externs: s.Externs;
  readonly clock: () => $.Int;
  /** 推測できない、重複しない識別子を作る */
  readonly newId: () => string;
  readonly store: Store;
};

export const standardPlugins = (store: Store): Plugins => ({
  externs: standardExterns,
  clock: std.systemClock,
  newId: std.randomId,
  store,
});

/** 実行した操作。params は、作った識別子を含む入力 */
export type Executed<P, O> = { readonly params: P; readonly outcome: O };

type Outcome =
  | { readonly kind: "Applied"; readonly value: s.SessionState }
  | { readonly kind: "AppliedWithError"; readonly value: { readonly state: s.SessionState } }
  | { readonly kind: "Refused" }
  | { readonly kind: "NotApplicable" };

const nextOf = (outcome: Outcome): s.SessionState | undefined => {
  switch (outcome.kind) {
    case "Applied":
      return outcome.value;
    case "AppliedWithError":
      return outcome.value.state;
    case "Refused":
    case "NotApplicable":
      return undefined;
  }
};

/** 状態の読み出し、時刻、識別子の作成、保存を、規則につなぐ */
export const createProvider = (plugins: Plugins, config: s.Config) => {
  const core = s.create(plugins.externs, config);
  const execute = <P, O extends Outcome>(params: P, run: (state: s.SessionState) => O): Promise<Executed<P, O>> =>
    plugins.store.update((state) => {
      const outcome = run(s.SessionState.of({ ...state, clock: plugins.clock() }));
      return { next: nextOf(outcome), value: { params, outcome } };
    });
  return {
    /** 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む */
    startRequestAction: (input: Omit<$.Fields<s.StartRequestActionInput>, "rid" | "authorizationCode">): Promise<Executed<s.StartRequestActionInput, s.StartRequestActionOutcome>> => {
      const params = s.StartRequestActionInput.of({ ...input, rid: s.RequestId.from(plugins.newId()), authorizationCode: s.AuthorizationCode.from(plugins.newId()) });
      return execute(params, (state) => core.startRequestAction(state, params));
    },
    /** ブラウザがログイン済みのアカウントを選択する。開始元と異なるブラウザの操作を含む */
    selectAccountAction: (input: $.Fields<s.SelectAccountActionInput>): Promise<Executed<s.SelectAccountActionInput, s.SelectAccountActionOutcome>> => {
      const params = s.SelectAccountActionInput.of({ ...input });
      return execute(params, (state) => core.selectAccountAction(state, params));
    },
    /** ブラウザがリクエスト内で認証する */
    loginAction: (input: $.Fields<s.LoginActionInput>): Promise<Executed<s.LoginActionInput, s.LoginActionOutcome>> => {
      const params = s.LoginActionInput.of({ ...input });
      return execute(params, (state) => core.loginAction(state, params));
    },
    /** ブラウザがリクエスト内で同意する */
    consentAction: (input: $.Fields<s.ConsentActionInput>): Promise<Executed<s.ConsentActionInput, s.ConsentActionOutcome>> => {
      const params = s.ConsentActionInput.of({ ...input });
      return execute(params, (state) => core.consentAction(state, params));
    },
    /** ブラウザがアカウントを新規登録する */
    registerAction: (input: $.Fields<s.RegisterActionInput>): Promise<Executed<s.RegisterActionInput, s.RegisterActionOutcome>> => {
      const params = s.RegisterActionInput.of({ ...input });
      return execute(params, (state) => core.registerAction(state, params));
    },
    /** ブラウザが操作を取り消す */
    cancelAction: (input: $.Fields<s.CancelActionInput>): Promise<Executed<s.CancelActionInput, s.CancelActionOutcome>> => {
      const params = s.CancelActionInput.of({ ...input });
      return execute(params, (state) => core.cancelAction(state, params));
    },
    /** 必要な操作が済んだリクエストにコードの発行を完了する */
    completeAction: (input: Omit<$.Fields<s.CompleteActionInput>, "authorizationCode">): Promise<Executed<s.CompleteActionInput, s.CompleteActionOutcome>> => {
      const params = s.CompleteActionInput.of({ ...input, authorizationCode: s.AuthorizationCode.from(plugins.newId()) });
      return execute(params, (state) => core.completeAction(state, params));
    },
    /** ブラウザのアカウントがログアウトする。操作の途中を含む */
    logoutAction: (input: $.Fields<s.LogoutActionInput>): Promise<Executed<s.LogoutActionInput, s.LogoutActionOutcome>> => {
      const params = s.LogoutActionInput.of({ ...input });
      return execute(params, (state) => core.logoutAction(state, params));
    },
    /** クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む */
    exchangeAction: (input: Omit<$.Fields<s.ExchangeActionInput>, "accessToken">): Promise<Executed<s.ExchangeActionInput, s.ExchangeActionOutcome>> => {
      const params = s.ExchangeActionInput.of({ ...input, accessToken: s.AccessToken.from(plugins.newId()) });
      return execute(params, (state) => core.exchangeAction(state, params));
    },
  };
};
