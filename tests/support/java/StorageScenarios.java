import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.function.UnaryOperator;
import saniwa.runtime.EntrySource;
import saniwa.runtime.NotLoadedException;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;
import saniwa.session.AccountId;
import saniwa.session.BrowserId;
import saniwa.session.CodeId;
import saniwa.session.CompleteActionOutcome;
import saniwa.session.Config;
import saniwa.session.Duration;
import saniwa.session.EntryStore;
import saniwa.session.ExchangeActionOutcome;
import saniwa.session.Executed;
import saniwa.session.MemoryStore;
import saniwa.session.OpSettings;
import saniwa.session.PkceRequirement;
import saniwa.session.Plugins;
import saniwa.session.PromptParam;
import saniwa.session.RequestId;
import saniwa.session.SessionService;
import saniwa.session.SessionState;
import saniwa.session.StandardExterns;
import saniwa.session.Store;
import saniwa.session.TokenState;
import saniwa.storage.EntryDb;
import saniwa.storage.JdbcDialect;
import saniwa.storage.JdbcEntryDb;
import saniwa.storage.StorageException;
import saniwa.storage.StoredValueException;

/** 要素ごとの保存先の筋書き。成り立たなかった条件を返す。 */
final class StorageScenarios {
  private static final OpSettings SETTINGS = new OpSettings(PkceRequirement.ALL_CLIENTS);
  private static final AccountId ALICE = StandardScenarios.ACCOUNT;
  private static final AccountId BOB = AccountId.of("bob");
  private static final BrowserId BROWSER = StandardScenarios.BROWSER;
  private static final UnaryOperator<SessionState> ACCOUNTS = state -> state.withAccounts(state.accounts().union(ValueSet.of(ALICE, BOB)));

  private final List<String> failures = new ArrayList<>();
  private final AtomicLong now = new AtomicLong(1_000);

  private StorageScenarios() {}

  static List<String> run(String name) {
    StorageScenarios scenario = new StorageScenarios();
    switch (name) {
      case "random" -> scenario.random(new InMemoryEntryDb(), 1_500);
      case "randomJdbc" -> scenario.random(jdbc(new StubDatabase()), 1_000);
      case "minimal" -> scenario.minimal();
      case "reopened" -> scenario.reopened(new InMemoryEntryDb());
      case "concurrent" -> scenario.concurrent(new InMemoryEntryDb());
      case "concurrentJdbc" -> scenario.concurrentJdbc();
      case "rollback" -> scenario.rollback();
      case "retry" -> scenario.retry();
      case "malformed" -> scenario.malformed();
      case "partial" -> scenario.partial();
      case "replaced" -> scenario.replaced();
      default -> throw new IllegalArgumentException("筋書きがありません: " + name);
    }
    return scenario.failures;
  }

  /** 実物の SQLite で実行し、最後に、ほかの言語が発行したコードを交換する。 */
  static List<String> runOnSqlite(String node, String script, String location, String sharedLocation, String sharedCode) {
    StorageScenarios scenario = new StorageScenarios();
    try (SqliteBridge bridge = new SqliteBridge(node, script, location); SqliteBridge shared = new SqliteBridge(node, script, sharedLocation)) {
      JdbcEntryDb db = new JdbcEntryDb(bridge.dataSource(), JdbcDialect.SQLITE);
      db.createTable();
      Runnable clear = () -> new EntryStore(db, SETTINGS).seed(state -> SessionService.emptyState(SETTINGS));
      scenario.concurrent(db);
      clear.run();
      scenario.reopened(db);
      clear.run();
      scenario.random(db, 300);
      scenario.rejects("途中の失敗を、そのまま伝える", ArithmeticException.class, () -> db.transaction(tx -> {
        tx.write("codes", "\"a\"", "\"b\"");
        throw new ArithmeticException();
      }));
      scenario.check("書き込みを取り消す", db.transaction(tx -> tx.read("codes", "\"a\"")).equals(Option.none()));

      EntryDb other = new JdbcEntryDb(shared.dataSource(), JdbcDialect.SQLITE);
      scenario.now.set(1_000);
      ExchangeActionOutcome outcome = exchange(scenario.service(new EntryStore(other, SETTINGS)), CodeId.of(sharedCode));
      scenario.check("ほかの言語が発行したコードを交換できる", outcome instanceof ExchangeActionOutcome.Applied);
    }
    return scenario.failures;
  }

  /** コードを1つ発行した後の行。最後の要素はコード。 */
  static List<Object> issuedRows() {
    InMemoryEntryDb db = new InMemoryEntryDb();
    CodeId code = new StorageScenarios().issue(new StorageScenarios().service(seeded(db)));
    List<Object> rows = new ArrayList<>();
    db.dump().forEach((table, entries) -> entries.forEach((key, value) -> rows.add(Map.of("list", List.of(table, key, value)))));
    rows.add(code.value());
    return rows;
  }

  /** ほかの言語が書いた行から始めて、コードを2回交換する。 */
  static List<String> exchangeRows(List<List<Object>> rows, String code) {
    InMemoryEntryDb db = new InMemoryEntryDb();
    db.transaction(tx -> {
      for (List<Object> row : rows) tx.write((String) row.get(0), (String) row.get(1), (String) row.get(2));
      return true;
    });
    StorageScenarios scenario = new StorageScenarios();
    SessionService service = scenario.service(new EntryStore(db, SETTINGS));
    scenario.check("交換できる", exchange(service, CodeId.of(code)) instanceof ExchangeActionOutcome.Applied);
    scenario.check("再提示を検出する", exchange(service, CodeId.of(code)) instanceof ExchangeActionOutcome.AppliedWithError);
    return scenario.failures;
  }

  private static JdbcEntryDb jdbc(StubDatabase stub) {
    JdbcEntryDb db = new JdbcEntryDb(stub.dataSource(), JdbcDialect.POSTGRESQL);
    db.createTable();
    return db;
  }

  private void check(String name, boolean holds) {
    if (!holds) failures.add(name);
  }

  private void rejects(String name, Class<? extends RuntimeException> expected, Runnable action) {
    try {
      action.run();
      failures.add(name + ": 失敗しませんでした");
    } catch (RuntimeException e) {
      if (!expected.isInstance(e)) failures.add(name + ": " + e);
    }
  }

  private SessionService service(Store store) {
    return service(store, Plugins.standard(store).newId());
  }

  private SessionService service(Store store, Supplier<String> newId) {
    Config config = new Config(Duration.of(60), Config.forModelChecking().registeredClients());
    return new SessionService(new Plugins(new StandardExterns(), () -> Instant.ofEpochSecond(now.get()), newId, store), config);
  }

  private static EntryStore seeded(EntryDb db) {
    EntryStore store = new EntryStore(db, SETTINGS);
    store.seed(ACCOUNTS);
    return store;
  }

  private CodeId issue(SessionService service) {
    var rid = service.startRequestAction(BROWSER, StandardScenarios.CLIENT, StandardScenarios.URI, PromptParam.of(""), Option.none(), Option.none(), Option.some(StandardScenarios.CHALLENGE))
        .input().rid();
    service.loginAction(rid, BROWSER, ALICE);
    service.consentAction(rid, BROWSER);
    var completed = service.completeAction(rid);
    check("コードを発行できる", completed.outcome() instanceof CompleteActionOutcome.Applied);
    return completed.input().codeId();
  }

  private static Executed<?, ExchangeActionOutcome> exchanged(SessionService service, CodeId code) {
    return service.exchangeAction(code, StandardScenarios.CLIENT, StandardScenarios.SECRET, StandardScenarios.URI, Option.some(StandardScenarios.VERIFIER));
  }

  private static ExchangeActionOutcome exchange(SessionService service, CodeId code) {
    return exchanged(service, code).outcome();
  }

  private static <T> T choose(Random random, List<T> items) {
    return items.get(random.nextInt(items.size()));
  }

  private static Supplier<String> counter() {
    AtomicInteger n = new AtomicInteger();
    return () -> "id-" + n.incrementAndGet();
  }

  private void random(EntryDb db, int steps) {
    Random random = new Random(20_261_230);
    MemoryStore memory = new MemoryStore(ACCOUNTS.apply(SessionService.emptyState(SETTINGS)));
    EntryStore entries = seeded(db);
    List<SessionService> services = List.of(service(memory, counter()), service(entries, counter()));
    List<RequestId> rids = new ArrayList<>(List.of(RequestId.of("unknown")));
    List<CodeId> codes = new ArrayList<>(List.of(CodeId.of("unknown")));
    List<BrowserId> browsers = List.of(BROWSER, BROWSER, BROWSER, BrowserId.of("other"));
    Set<String> kinds = new HashSet<>();
    for (int i = 0; i < steps && failures.isEmpty(); i += 1) {
      BrowserId browser = choose(random, browsers);
      // 続きの操作が成功しやすいように、最後の値を多く選ぶ
      RequestId rid = random.nextBoolean() ? rids.get(rids.size() - 1) : choose(random, rids);
      AccountId account = choose(random, List.of(ALICE, BOB));
      CodeId code = random.nextBoolean() ? codes.get(codes.size() - 1) : choose(random, codes);
      PromptParam prompt = PromptParam.of(choose(random, List.of("", "", "", "", "", "", "login", "consent", "none", "create", "select_account", "bad")));
      Option<Duration> maxAge = choose(random, List.of(Option.none(), Option.some(Duration.of(10))));
      Option<AccountId> hint = choose(random, List.of(Option.none(), Option.some(ALICE)));
      AccountId registered = AccountId.of(choose(random, List.of("alice", "new-1", "new-2")));
      List<Function<SessionService, Executed<?, ?>>> operations = List.of(
          s -> s.startRequestAction(browser, StandardScenarios.CLIENT, StandardScenarios.URI, prompt, maxAge, hint, Option.some(StandardScenarios.CHALLENGE)),
          s -> s.loginAction(rid, browser, account),
          s -> s.selectAccountAction(rid, browser, account),
          s -> s.registerAction(rid, browser, registered),
          s -> s.consentAction(rid, browser),
          s -> s.cancelAction(rid, browser),
          s -> s.completeAction(rid),
          s -> s.logoutAction(browser, account),
          s -> exchanged(s, code));
      // 認証、同意、コードの発行、交換を多く選び、最後まで進む流れを増やす
      var operation = operations.get(choose(random, List.of(0, 0, 1, 1, 1, 2, 3, 4, 4, 4, 5, 6, 6, 6, 7, 8, 8, 8, 8)));
      Executed<?, ?> expected = operation.apply(services.get(0));
      Executed<?, ?> actual = operation.apply(services.get(1));
      String kind = expected.outcome().getClass().getSimpleName();
      check(i + " 手目の入力", actual.input().equals(expected.input()));
      check(i + " 手目の結果", actual.outcome().getClass() == expected.outcome().getClass());
      if (kind.equals("Refused")) check(i + " 手目の理由", actual.outcome().equals(expected.outcome()));
      kinds.add(kind);
      if (expected.input() instanceof saniwa.session.StartRequestActionInput started) {
        rids.add(started.rid());
        codes.add(started.codeId());
      }
      if (expected.input() instanceof saniwa.session.CompleteActionInput completed) codes.add(completed.codeId());
      if (rids.size() > 6) rids.remove(1);
      if (codes.size() > 6) codes.remove(1);
      now.addAndGet(choose(random, List.of(0, 0, 1, 20)));
      if (i % 25 == 0 || i == steps - 1) check(i + " 手目の状態", same(entries, memory));
    }
    check("すべての種類の結果が現れる: " + kinds, kinds.equals(Set.of("Applied", "AppliedWithError", "NotApplicable", "Refused")));
  }

  private static boolean same(EntryStore entries, MemoryStore memory) {
    SessionState expected = memory.current();
    return entries.update(state -> new Store.Update<>(Option.none(), state.withClock(expected.clock()).equals(expected)));
  }

  private void minimal() {
    InMemoryEntryDb db = new InMemoryEntryDb();
    SessionService service = service(seeded(db));
    db.takeLog();
    CodeId code = issue(service);
    exchange(service, CodeId.of("unknown"));
    service.logoutAction(BROWSER, ALICE);
    var rid = service.startRequestAction(BROWSER, StandardScenarios.CLIENT, StandardScenarios.URI, PromptParam.of("create"), Option.none(), Option.none(), Option.some(StandardScenarios.CHALLENGE))
        .input().rid();
    service.registerAction(rid, BROWSER, AccountId.of("new"));
    service.selectAccountAction(rid, BROWSER, ALICE);
    service.cancelAction(rid, BROWSER);
    List<String> log = db.takeLog();
    check("表をまるごと読まない: " + log, log.stream().noneMatch(x -> x.startsWith("readAll")));
    check("交換できる", exchange(service, code) instanceof ExchangeActionOutcome.Applied);
    checkLog("交換", db, List.of("read codes", "read tokens", "write codes", "write tokens"));
    check("再提示を検出する", exchange(service, code) instanceof ExchangeActionOutcome.AppliedWithError);
    checkLog("再提示", db, List.of("read codes", "read tokens", "write tokens"));
    check("知らないコードには適用しない", exchange(service, CodeId.of("unknown")) instanceof ExchangeActionOutcome.NotApplicable);
    checkLog("知らないコード", db, List.of("read codes"));
  }

  private void checkLog(String name, InMemoryEntryDb db, List<String> expected) {
    List<String> log = db.takeLog();
    check(name + "の読み書き: " + log, log.equals(expected));
  }

  private void reopened(EntryDb db) {
    CodeId code = issue(service(seeded(db)));
    SessionService again = service(new EntryStore(db, SETTINGS));
    check("開き直して交換できる", exchange(again, code) instanceof ExchangeActionOutcome.Applied);
    check("開き直して再提示を検出する", exchange(service(new EntryStore(db, SETTINGS)), code) instanceof ExchangeActionOutcome.AppliedWithError);
  }

  private void concurrent(EntryDb db) {
    int threads = 10;
    CodeId code = issue(service(seeded(db)));
    CyclicBarrier start = new CyclicBarrier(threads);
    List<Callable<ExchangeActionOutcome>> tasks = new ArrayList<>();
    for (int i = 0; i < threads; i += 1) {
      SessionService service = service(new EntryStore(db, SETTINGS));
      tasks.add(() -> {
        start.await();
        return exchange(service, code);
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
    List<TokenState> states = new EntryStore(db, SETTINGS)
        .update(state -> new Store.Update<>(Option.none(), state.tokens().asMap().values().stream().filter(token -> token.code().equals(code)).map(token -> token.state()).toList()));
    check("トークンが1つだけあり、失効している: " + states, states.equals(List.of(new TokenState.Revoked())));
  }

  private void concurrentJdbc() {
    StubDatabase stub = new StubDatabase();
    stub.commitDelayMillis = 2;
    concurrent(jdbc(stub));
    check("衝突が起きる", stub.conflicts.get() > 0);
    check("衝突のたびに取り消す", stub.rollbacks.get() == stub.conflicts.get());
    check("接続をすべて閉じ、設定を戻す", stub.open.get() == 0 && stub.restored.get() == stub.opened.get());
  }

  private void rollback() {
    InMemoryEntryDb db = new InMemoryEntryDb();
    SessionService service = service(seeded(db));
    CodeId code = issue(service);
    var before = db.dump();
    db.failingTable = "tokens";
    rejects("書き込みの失敗を伝える", IllegalStateException.class, () -> exchange(service, code));
    check("書き込みをすべて取り消す", db.dump().equals(before));
    db.failingTable = "";
    check("次の操作を続けられる", exchange(service, code) instanceof ExchangeActionOutcome.Applied);

    StubDatabase stub = new StubDatabase();
    EntryStore store = seeded(jdbc(stub));
    var rows = stub.dump();
    rejects("途中の失敗を、そのまま伝える", ArithmeticException.class, () -> jdbc(stub).transaction(tx -> {
      tx.write("codes", "\"a\"", "\"b\"");
      tx.remove("accounts", "\"alice\"");
      throw new ArithmeticException();
    }));
    rejects("settings の変更を、黙って捨てない", IllegalStateException.class, () -> store.seed(state -> state.withSettings(new OpSettings(PkceRequirement.PUBLIC_CLIENTS))));
    check("JDBC でも書き込みをすべて取り消す", stub.dump().equals(rows) && stub.rollbacks.get() == 2);
    check("失敗しても接続を閉じ、設定を戻す", stub.open.get() == 0 && stub.restored.get() == stub.opened.get());
  }

  private void retry() {
    StubDatabase stub = new StubDatabase();
    JdbcEntryDb db = jdbc(stub);
    AtomicInteger runs = new AtomicInteger();
    Supplier<Integer> run = () -> db.transaction(tx -> {
      tx.write("t", "k", "v");
      return runs.incrementAndGet();
    });
    stub.failCommit("40001", 3);
    check("SQLState 40001 では、初めからやり直す", run.get() == 4);
    stub.failCommit("40P01", 1);
    check("SQLState 40P01 でも、やり直す", run.get() == 6);
    stub.failCommit("23505", 1);
    rejects("ほかの失敗では、やり直さない", StorageException.class, run::get);
    check("やり直していない", runs.get() == 7);
    stub.failCommit("40001", 20);
    rejects("上限の回数で、あきらめる", StorageException.class, run::get);
    check("上限は20回である", runs.get() == 27);
    check("SQLite の BUSY を衝突として扱う", JdbcDialect.SQLITE.isConflict(new SQLException("", null, 5)) && JdbcDialect.SQLITE.isConflict(new SQLException("", null, 517)));
    check("SQLite のほかの失敗を衝突として扱わない", !JdbcDialect.SQLITE.isConflict(new SQLException("", null, 19)));
    check("接続をすべて閉じ、設定を戻す", stub.open.get() == 0 && stub.restored.get() == stub.opened.get());
  }

  private void malformed() {
    InMemoryEntryDb db = new InMemoryEntryDb();
    SessionService service = service(seeded(db));
    Runnable store = () -> db.transaction(tx -> {
      tx.write("codes", "\"code\"", "{\"account\":\"alice\"}");
      return true;
    });
    store.run();
    var before = db.dump();
    rejects("壊れた値を読まない", StoredValueException.class, () -> exchange(service, CodeId.of("code")));
    EntryStore entries = new EntryStore(db, SETTINGS);
    rejects("全体を読むときも、壊れた値を読まない", StoredValueException.class, () -> entries.update(state -> new Store.Update<>(Option.none(), state.codes().size())));
    check("状態を変えない", db.dump().equals(before));
    db.transaction(tx -> {
      tx.write("accounts", "\"\\u0061\"", "true");
      tx.write("consents", "{\"account\":\"alice\",\"client\":\"c1\"}", "false");
      return true;
    });
    rejects("同じキーの、決まりと違う書き方を拒否する", StoredValueException.class, () -> entries.update(state -> new Store.Update<>(Option.none(), state.accounts().size())));
    rejects("集合の要素の、true でない値を拒否する", StoredValueException.class, () -> entries.update(state -> new Store.Update<>(Option.none(), state.consents().size())));
  }

  /** 読み込みを数え、閉じると失敗する読み込み元。 */
  private static final class Source implements EntrySource<String, Long> {
    private final Map<String, Long> stored = new LinkedHashMap<>(Map.of("a", 1L));
    private final List<String> asked = new ArrayList<>();
    private boolean closed = false;

    @Override
    public Option<Long> find(String key) {
      if (closed) throw new NotLoadedException("t");
      asked.add(key);
      return stored.containsKey(key) ? Option.some(stored.get(key)) : Option.none();
    }

    @Override
    public Map<String, Long> findAll() {
      if (closed) throw new NotLoadedException("t");
      asked.add("*");
      return stored;
    }
  }

  private void partial() {
    Source source = new Source();
    ValueSet<String> set = ValueSet.lazy(source);
    ValueMap<String, Long> map = ValueMap.lazy(source);
    check("要素だけを読む", set.contains("a") && !set.contains("b") && map.get("a") == 1 && !map.containsKey("b") && !map.keys().contains("b"));
    check("全体を読まない: " + source.asked, !source.asked.contains("*"));
    source.asked.clear();
    ValueSet<String> changed = set.union(ValueSet.of("b", "c")).exclude(ValueSet.of("a", "c"));
    ValueMap<String, Long> put = map.put("c", 3L);
    check("加えた要素と除いた要素を、読まずに答える", changed.contains("b") && !changed.contains("a") && !changed.contains("c") && put.get("c") == 3 && put.keys().contains("c") && source.asked.isEmpty());
    check("除いた要素を加え直せる", changed.union(ValueSet.of("a")).contains("a"));
    check("文字列にしても読まない", !set.toString().isEmpty() && !put.toString().isEmpty() && source.asked.isEmpty());
    check("変更だけを返す", changed.changesTo(source).equals(Option.some(new ValueSet.Changes<>(Set.of("b"), Set.of("a", "c")))) && put.changesTo(source).equals(Option.some(Map.of("c", 3L))));
    check("ほかの読み込み元の変更とは答えない", changed.changesTo(new Source()).equals(Option.none()) && ValueSet.of("a").changesTo(source).equals(Option.none()));
    check("全体を使う操作は、すべての要素を使う", changed.equals(ValueSet.of("b")) && put.equals(ValueMap.ofEntries(Map.entry("a", 1L), Map.entry("c", 3L))) && put.size() == 2 && put.keys().size() == 2);
    check("畳み込みが、すべての要素を使う", set.union(ValueSet.of("b")).fold(0L, (n, x) -> n + 1) == 2 && set.associateWith(x -> 1L).get("a") == 1);
    check("片方だけが一部の集合でも、和と差が正しい", ValueSet.of("b").union(set).equals(ValueSet.of("a", "b")) && ValueSet.of("a", "b").exclude(set).equals(ValueSet.of("b")));
    check("ハッシュが、すべてを読み込んだ集合と一致する", set.hashCode() == ValueSet.of("a").hashCode());

    source.closed = true;
    Map<String, Runnable> unloaded = new LinkedHashMap<>();
    unloaded.put("contains", () -> set.contains("z"));
    unloaded.put("size", () -> set.size());
    unloaded.put("iterator", () -> set.iterator());
    unloaded.put("filter", () -> set.filter(x -> true));
    unloaded.put("anyMatch", () -> set.anyMatch(x -> true));
    unloaded.put("allMatch", () -> set.allMatch(x -> true));
    unloaded.put("equals", () -> set.equals(set));
    unloaded.put("hashCode", () -> set.hashCode());
    unloaded.put("asSet", () -> set.asSet());
    unloaded.put("Map.get", () -> map.get("z"));
    unloaded.put("Map.containsKey", () -> map.containsKey("z"));
    unloaded.put("Map.keys", () -> map.keys().contains("z"));
    unloaded.put("Map.size", () -> map.size());
    unloaded.put("Map.asMap", () -> map.asMap());
    unloaded.forEach((name, action) -> rejects("読み込めない要素を、無いと答えない: " + name, NotLoadedException.class, action));

    InMemoryEntryDb db = new InMemoryEntryDb();
    SessionState escaped = seeded(db).update(state -> new Store.Update<>(Option.none(), state.accounts().contains(ALICE) ? state : null));
    check("トランザクションの後も、読んだ要素は答える", escaped.accounts().contains(ALICE));
    rejects("トランザクションの後に、読んでいない要素を無いと答えない", NotLoadedException.class, () -> escaped.accounts().contains(BOB));
    rejects("トランザクションの後に、全体を読まない", NotLoadedException.class, () -> escaped.accounts().size());
  }

  private void replaced() {
    InMemoryEntryDb db = new InMemoryEntryDb();
    SessionService service = service(seeded(db));
    exchange(service, issue(service));
    EntryStore store = new EntryStore(db, SETTINGS);
    AccountId carol = AccountId.of("carol");
    store.seed(state -> state.withAccounts(ValueSet.of(ALICE, carol)).withTokens(ValueMap.ofEntries()).withCodes(ValueMap.copyOf(state.codes().asMap())));
    check("新しく作った集合で、表の全体を置き換える", db.dump().get("accounts").keySet().equals(Set.of("\"alice\"", "\"carol\"")));
    check("空の Map で、表を空にする", !db.dump().containsKey("tokens"));
    check("同じ内容なら、変えない", db.dump().get("codes").size() == 1);
    BrowserId other = BrowserId.of("other");
    store.seed(state -> state.withSessions(ValueMap.ofEntries(Map.entry(other, ValueMap.ofEntries(Map.entry(BOB, 1L))))));
    check("読み込んでいなかった古いキーも消す", db.dump().get("sessions").equals(Map.of("\"other\"", "[[\"bob\",1]]")));
    db.takeLog();
    store.seed(state -> state.withAccounts(state.accounts().exclude(ValueSet.of(carol, BOB))));
    checkLog("除く要素", db, List.of("remove accounts", "remove accounts"));
    check("要素を除く", db.dump().get("accounts").keySet().equals(Set.of("\"alice\"")));
    store.seed(state -> state.accounts().contains(BOB) ? state : state.withAccounts(state.accounts().exclude(ValueSet.of(BOB))));
    checkLog("無いと確かめた要素", db, List.of("read accounts"));
  }
}
