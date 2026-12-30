import java.time.Instant;
import java.time.InstantSource;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicLong;
import saniwa.openid.NewClientSecret;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;
import saniwa.session.AccountId;
import saniwa.session.AuthorizationCode;
import saniwa.session.BrowserId;
import saniwa.session.ChallengeMethodParam;
import saniwa.session.ClientCredentials;
import saniwa.session.ClientId;
import saniwa.session.ClientSecret;
import saniwa.session.ClientState;
import saniwa.session.CodeChallenge;
import saniwa.session.CodeId;
import saniwa.session.CodeVerifier;
import saniwa.session.CompleteActionOutcome;
import saniwa.session.Config;
import saniwa.session.ConsentActionOutcome;
import saniwa.session.Duration;
import saniwa.session.ExchangeActionInput;
import saniwa.session.ExchangeActionOutcome;
import saniwa.session.ExchangeError;
import saniwa.session.Executed;
import saniwa.session.LoginActionOutcome;
import saniwa.session.MemoryStore;
import saniwa.session.Nonce;
import saniwa.session.OpSettings;
import saniwa.session.PkceRequirement;
import saniwa.session.Plugins;
import saniwa.session.PromptParam;
import saniwa.session.RedirectUri;
import saniwa.session.RequestId;
import saniwa.session.RequestObjectUse;
import saniwa.session.ResponseTypeParam;
import saniwa.session.ScopeParam;
import saniwa.session.SessionProvider;
import saniwa.session.SessionService;
import saniwa.session.StandardExterns;
import saniwa.session.StartRequestActionInput;
import saniwa.session.StartRequestActionOutcome;
import saniwa.session.Store;
import saniwa.session.TokenState;
import saniwa.std.StandardFunctions;

/** 標準プラグインと実行層を通した筋書き。成り立たなかった条件を返す。 */
final class StandardScenarios {
  static final CodeVerifier VERIFIER = CodeVerifier.of("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
  static final CodeChallenge CHALLENGE = CodeChallenge.of("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"); // RFC 7636 Appendix B
  static final RedirectUri URI = RedirectUri.of("https://client.example/callback");
  static final ClientId CLIENT = ClientId.of("c1");
  static final BrowserId BROWSER = BrowserId.of("browser");
  static final AccountId ACCOUNT = AccountId.of("alice");
  static final ClientCredentials SECRET = new ClientCredentials.BasicCredentials(ClientSecret.of("secret-of-client-1-abcdefghijklmnopqrstuvwx"));

  private final List<String> failures = new ArrayList<>();
  private final AtomicLong now = new AtomicLong(1_000);
  private final MemoryStore store =
      new MemoryStore(SessionService.emptyState(new OpSettings(PkceRequirement.ALL_CLIENTS)).withAccounts(ValueSet.of(ACCOUNT)));
  private final SessionService service;

  private StandardScenarios(InstantSource clock) {
    Config config = withLifetime(Duration.of(60));
    Plugins standard = Plugins.standard(store);
    this.service = new SessionService(new Plugins(standard.externs(), clock == null ? () -> Instant.ofEpochSecond(now.get()) : clock, standard.newId(), store), config);
  }

  static List<String> run(String name) {
    StandardScenarios scenario = new StandardScenarios(name.equals("concurrent") ? StandardScenarios::slowClock : null);
    switch (name) {
      case "functions" -> scenario.functions();
      case "exchange" -> scenario.exchangeOnce();
      case "concurrent" -> scenario.concurrent();
      case "refused" -> scenario.refused();
      case "expired" -> scenario.expired();
      case "store" -> scenario.storeContract();
      default -> throw new IllegalArgumentException("筋書きがありません: " + name);
    }
    return scenario.failures;
  }

  // 読み出しと保存の間に時間を置き、保存が重なる実装なら必ず重なるようにする
  private static Instant slowClock() {
    try {
      Thread.sleep(2);
    } catch (InterruptedException e) {
      throw new IllegalStateException(e);
    }
    return Instant.ofEpochSecond(1_000);
  }

  private void check(String name, boolean holds) {
    if (!holds) failures.add(name);
  }

  static Config withLifetime(Duration codeLifetime) {
    return withLifetimes(codeLifetime, Duration.of(120));
  }

  static Config withLifetimes(Duration codeLifetime, Duration accessTokenLifetime) {
    Config checked = Config.forModelChecking();
    return new Config(codeLifetime, accessTokenLifetime, checked.issuer(), checked.idTokenLifetime(), checked.registeredClients(), checked.endpoints());
  }

  /** 試験で変えないパラメーターを補って、認可リクエストを開始する */
  static Executed<StartRequestActionInput, StartRequestActionOutcome> start(
    SessionService service, BrowserId browser, String prompt, Option<Duration> maxAge, Option<AccountId> hint
  ) {
    return service.startRequestAction(
      browser, CLIENT, URI, PromptParam.of(prompt), maxAge, hint, Option.some(CHALLENGE), Option.some(Nonce.of("n-1")), Option.some(ClientState.of("state-1")),
      ChallengeMethodParam.of("S256"), ResponseTypeParam.of("code"), ScopeParam.of("openid"), RequestObjectUse.ABSENT, false);
  }

  static CodeId codeIdOf(AuthorizationCode code) {
    return new StandardExterns().digestCode(code);
  }

  private CodeId issue() {
    var started = start(service, BROWSER, "", Option.none(), Option.none());
    RequestId rid = started.input().rid();
    check("ログインできる", service.loginAction(rid, BROWSER, ACCOUNT).outcome() instanceof LoginActionOutcome.Applied);
    check("同意できる", service.consentAction(rid, BROWSER).outcome() instanceof ConsentActionOutcome.Applied);
    var completed = service.completeAction(rid);
    check("コードを発行できる", completed.outcome() instanceof CompleteActionOutcome.Applied);
    return codeIdOf(completed.input().authorizationCode());
  }

  private Executed<ExchangeActionInput, ExchangeActionOutcome> exchange(CodeId code, ClientCredentials credentials) {
    return service.exchangeAction(code, CLIENT, credentials, URI, Option.some(VERIFIER));
  }

  private void functions() {
    SessionProvider provider = new SessionProvider(new StandardExterns(), Config.forModelChecking());
    check("S256 が RFC 7636 の例と一致する", provider.s256Challenge(VERIFIER).equals(CHALLENGE));
    check("ASCII でない文字を拒否する", throwsIllegalArgument(() -> StandardFunctions.asciiBytes("あ")));
    Set<String> ids = new HashSet<>();
    for (int i = 0; i < 1000; i += 1) ids.add(StandardFunctions.randomId());
    check("識別子が重複しない", ids.size() == 1000);
    check("識別子が256ビットである", ids.stream().allMatch(id -> id.matches("[A-Za-z0-9_-]{43}")));
    NewClientSecret created = NewClientSecret.create(new StandardExterns(), StandardFunctions::randomId);
    check("新しい client_secret と、そのダイジェストを作る", provider.secretDigestOf(created.secret()).equals(created.digest()) && !created.digest().value().equals(created.secret().reveal()));
    check("client_secret を作るたびに、異なる値にする", !created.equals(NewClientSecret.create(new StandardExterns(), StandardFunctions::randomId)));
    check("新しい client_secret の値を、文字列に出さない", !created.toString().contains(created.secret().reveal()));
    long difference = Plugins.standard(store).clock().instant().getEpochSecond() - System.currentTimeMillis() / 1000;
    check("時計が現在の秒を返す", Math.abs(difference) < 2);
  }

  private static boolean throwsIllegalArgument(Runnable action) {
    try {
      action.run();
      return false;
    } catch (IllegalArgumentException e) {
      return true;
    }
  }

  private void exchangeOnce() {
    var exchanged = exchange(issue(), SECRET);
    check("コードを交換できる", exchanged.outcome() instanceof ExchangeActionOutcome.Applied);
    var token = store.current().tokens().get(new StandardExterns().digestToken(exchanged.input().accessToken()));
    check("トークンを保存する", token.account().equals(ACCOUNT) && token.client().equals(CLIENT) && token.state().equals(new TokenState.Active()));
    check("時計の値を状態に入れる", store.current().clock() == 1_000);
    check("トークンの期限を決める", token.expiresAt() == 1_120);
    check("結果の文字列に秘密を出さない", !exchanged.toString().contains("secret-of") && !exchanged.toString().contains(exchanged.input().accessToken().reveal()));
  }

  private void concurrent() {
    int threads = 10;
    CodeId code = issue();
    CyclicBarrier start = new CyclicBarrier(threads);
    List<Callable<ExchangeActionOutcome>> tasks = new ArrayList<>();
    for (int i = 0; i < threads; i += 1) {
      tasks.add(() -> {
        start.await();
        return exchange(code, SECRET).outcome();
      });
    }
    List<ExchangeActionOutcome> outcomes = new ArrayList<>();
    try (var executor = Executors.newFixedThreadPool(threads)) {
      for (Future<ExchangeActionOutcome> future : executor.invokeAll(tasks)) outcomes.add(future.get());
    } catch (InterruptedException | ExecutionException e) {
      throw new IllegalStateException(e);
    }
    check("成功は1回だけ", outcomes.stream().filter(ExchangeActionOutcome.Applied.class::isInstance).count() == 1);
    check("ほかはすべて再提示", outcomes.stream().filter(ExchangeActionOutcome.AppliedWithError.class::isInstance).count() == threads - 1);
    var tokens = store.current().tokens().asMap().values();
    check("トークンが1つだけある", tokens.size() == 1);
    check("トークンが失効している", tokens.stream().allMatch(token -> token.state().equals(new TokenState.Revoked())));
  }

  private void refused() {
    CodeId code = issue();
    var before = store.current();
    var wrong = exchange(code, new ClientCredentials.BasicCredentials(ClientSecret.of("w".repeat(43))));
    check("秘密が違えば拒否する", wrong.outcome().equals(new ExchangeActionOutcome.Refused(new ExchangeError.InvalidClient())));
    check("秘密が無ければ拒否する", exchange(code, new ClientCredentials.NoCredentials()).outcome() instanceof ExchangeActionOutcome.Refused);
    check("知らないコードには適用しない", exchange(CodeId.of("unknown"), SECRET).outcome() instanceof ExchangeActionOutcome.NotApplicable);
    check("状態を変えない", store.current() == before);
  }

  private void expired() {
    CodeId code = issue();
    now.addAndGet(60);
    check("有効期間を過ぎたコードを拒否する", exchange(code, SECRET).outcome().equals(new ExchangeActionOutcome.Refused(new ExchangeError.InvalidGrant())));
  }

  private void storeContract() {
    var before = store.current();
    var changed = before.withClock(5);
    boolean thrown = false;
    try {
      store.update(state -> {
        throw new IllegalStateException("途中の失敗");
      });
    } catch (IllegalStateException e) {
      thrown = "途中の失敗".equals(e.getMessage());
    }
    check("例外を呼び出し元に伝える", thrown);
    check("例外なら保存しない", store.current() == before);
    check("次の状態が無ければ保存しない", store.update(state -> new Store.Update<>(Option.none(), 1)) == 1 && store.current() == before);
    boolean nested = false;
    try {
      store.update(outer -> store.update(inner -> new Store.Update<>(Option.some(changed), 1)).equals(1) ? new Store.Update<>(Option.some(outer), 1) : null);
    } catch (IllegalStateException e) {
      nested = true;
    }
    check("入れ子の update を拒否する", nested && store.current() == before);
    store.update(state -> new Store.Update<>(Option.some(changed), Map.of()));
    check("次の状態を保存する", store.current() == changed);
  }
}
