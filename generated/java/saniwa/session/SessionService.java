// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import java.util.function.BiFunction;
import java.util.function.Function;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;

/** 状態の読み出し、時刻、識別子の作成、保存を、規則につなぐ。成功と、状態を変える失敗だけを保存する */
public final class SessionService {
  private final Plugins plugins;
  private final SessionProvider provider;

  public SessionService(Plugins plugins, Config config) {
    this.plugins = Objects.requireNonNull(plugins, "plugins");
    this.provider = new SessionProvider(plugins.externs(), config);
  }

  /** 何も登録していない状態 */
  public static SessionState emptyState(OpSettings settings) {
    return new SessionState(
      ValueSet.of(),
      ValueMap.ofEntries(),
      ValueSet.of(),
      ValueMap.ofEntries(),
      ValueMap.ofEntries(),
      ValueMap.ofEntries(),
      0L,
      settings
    );
  }

  /** 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む */
  public Executed<StartRequestActionInput, StartRequestActionOutcome> startRequestAction(
    BrowserId browser,
    ClientId client,
    RedirectUri uri,
    PromptParam raw,
    Option<Duration> maxAge,
    Option<AccountId> hint,
    Option<CodeChallenge> challenge,
    Option<Nonce> nonce,
    Option<ClientState> clientState,
    ChallengeMethodParam challengeMethod,
    ResponseTypeParam responseType,
    ScopeParam scope,
    RequestObjectUse requestObject,
    boolean malformed
  ) {
    return execute(
      new StartRequestActionInput(
        RequestId.of(plugins.newId().get()),
        browser,
        client,
        uri,
        raw,
        maxAge,
        hint,
        challenge,
        nonce,
        clientState,
        challengeMethod,
        responseType,
        scope,
        requestObject,
        malformed,
        AuthorizationCode.of(plugins.newId().get())
      ),
      provider::startRequestAction,
      SessionService::saved
    );
  }

  /** ブラウザがログイン済みのアカウントを選択する。開始元と異なるブラウザの操作を含む */
  public Executed<SelectAccountActionInput, SelectAccountActionOutcome> selectAccountAction(
    RequestId rid,
    BrowserId actor,
    AccountId account
  ) {
    return execute(
      new SelectAccountActionInput(rid, actor, account),
      provider::selectAccountAction,
      SessionService::saved
    );
  }

  /** ブラウザがリクエスト内で認証する */
  public Executed<LoginActionInput, LoginActionOutcome> loginAction(RequestId rid, BrowserId actor, AccountId account) {
    return execute(new LoginActionInput(rid, actor, account), provider::loginAction, SessionService::saved);
  }

  /** ブラウザがリクエスト内で同意する */
  public Executed<ConsentActionInput, ConsentActionOutcome> consentAction(RequestId rid, BrowserId actor) {
    return execute(new ConsentActionInput(rid, actor), provider::consentAction, SessionService::saved);
  }

  /** ブラウザがアカウントを新規登録する */
  public Executed<RegisterActionInput, RegisterActionOutcome> registerAction(
    RequestId rid,
    BrowserId actor,
    AccountId account
  ) {
    return execute(new RegisterActionInput(rid, actor, account), provider::registerAction, SessionService::saved);
  }

  /** ブラウザが操作を取り消す */
  public Executed<CancelActionInput, CancelActionOutcome> cancelAction(RequestId rid, BrowserId actor) {
    return execute(new CancelActionInput(rid, actor), provider::cancelAction, SessionService::saved);
  }

  /** 必要な操作が済んだリクエストにコードの発行を完了する */
  public Executed<CompleteActionInput, CompleteActionOutcome> completeAction(RequestId rid) {
    return execute(
      new CompleteActionInput(rid, AuthorizationCode.of(plugins.newId().get())),
      provider::completeAction,
      SessionService::saved
    );
  }

  /** ブラウザのアカウントがログアウトする。操作の途中を含む */
  public Executed<LogoutActionInput, LogoutActionOutcome> logoutAction(BrowserId browser, AccountId account) {
    return execute(new LogoutActionInput(browser, account), provider::logoutAction, SessionService::saved);
  }

  /** クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む */
  public Executed<ExchangeActionInput, ExchangeActionOutcome> exchangeAction(
    CodeId codeId,
    ClientId client,
    ClientCredentials credentials,
    RedirectUri uri,
    Option<CodeVerifier> verifier
  ) {
    return execute(
      new ExchangeActionInput(codeId, client, credentials, uri, verifier, AccessToken.of(plugins.newId().get())),
      provider::exchangeAction,
      SessionService::saved
    );
  }

  private <P, O> Executed<P, O> execute(
    P input,
    BiFunction<SessionState, P, O> transition,
    Function<O, Option<SessionState>> next
  ) {
    return plugins.store().update(stored -> {
      O outcome = transition.apply(stored.withClock(plugins.clock().instant().getEpochSecond()), input);
      return new Store.Update<>(next.apply(outcome), new Executed<>(input, outcome));
    });
  }

  private static Option<SessionState> saved(StartRequestActionOutcome outcome) {
    return switch (outcome) {
      case StartRequestActionOutcome.Applied(var next) -> Option.some(next);
      case StartRequestActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(SelectAccountActionOutcome outcome) {
    return switch (outcome) {
      case SelectAccountActionOutcome.Applied(var next) -> Option.some(next);
      case SelectAccountActionOutcome.Refused ignored -> Option.none();
      case SelectAccountActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(LoginActionOutcome outcome) {
    return switch (outcome) {
      case LoginActionOutcome.Applied(var next) -> Option.some(next);
      case LoginActionOutcome.Refused ignored -> Option.none();
      case LoginActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(ConsentActionOutcome outcome) {
    return switch (outcome) {
      case ConsentActionOutcome.Applied(var next) -> Option.some(next);
      case ConsentActionOutcome.Refused ignored -> Option.none();
      case ConsentActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(RegisterActionOutcome outcome) {
    return switch (outcome) {
      case RegisterActionOutcome.Applied(var next) -> Option.some(next);
      case RegisterActionOutcome.Refused ignored -> Option.none();
      case RegisterActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(CancelActionOutcome outcome) {
    return switch (outcome) {
      case CancelActionOutcome.Applied(var next) -> Option.some(next);
      case CancelActionOutcome.Refused ignored -> Option.none();
      case CancelActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(CompleteActionOutcome outcome) {
    return switch (outcome) {
      case CompleteActionOutcome.Applied(var next) -> Option.some(next);
      case CompleteActionOutcome.Refused ignored -> Option.none();
      case CompleteActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(LogoutActionOutcome outcome) {
    return switch (outcome) {
      case LogoutActionOutcome.Applied(var next) -> Option.some(next);
      case LogoutActionOutcome.NotApplicable ignored -> Option.none();
    };
  }

  private static Option<SessionState> saved(ExchangeActionOutcome outcome) {
    return switch (outcome) {
      case ExchangeActionOutcome.Applied(var next) -> Option.some(next);
      case ExchangeActionOutcome.AppliedWithError(var failed) -> Option.some(failed.state());
      case ExchangeActionOutcome.Refused ignored -> Option.none();
      case ExchangeActionOutcome.NotApplicable ignored -> Option.none();
    };
  }
}
