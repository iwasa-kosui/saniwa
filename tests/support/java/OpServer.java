import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;
import java.util.function.Supplier;
import saniwa.http.HttpRequest;
import saniwa.http.HttpResponse;
import saniwa.http.HttpServerAdapter;
import saniwa.jose.Rs256Signer;
import saniwa.jose.Signer;
import saniwa.json.Json;
import saniwa.openid.Acted;
import saniwa.openid.Host;
import saniwa.openid.Interaction;
import saniwa.openid.NewClientSecret;
import saniwa.openid.OpenIdProvider;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;
import saniwa.session.AccountId;
import saniwa.session.AuthRequest;
import saniwa.session.ClaimName;
import saniwa.session.ClientAuthentication;
import saniwa.session.ClientId;
import saniwa.session.ClientRegistration;
import saniwa.session.ClientSecret;
import saniwa.session.ClientState;
import saniwa.session.Config;
import saniwa.session.Duration;
import saniwa.session.Endpoints;
import saniwa.session.EntryStore;
import saniwa.session.MemoryStore;
import saniwa.session.Nonce;
import saniwa.session.OpSettings;
import saniwa.session.Operation;
import saniwa.session.PkceRequirement;
import saniwa.session.Plugins;
import saniwa.session.RedirectUri;
import saniwa.session.Refusal;
import saniwa.session.ServerUri;
import saniwa.session.SessionService;
import saniwa.session.SessionState;
import saniwa.session.StandardExterns;
import saniwa.session.Store;
import saniwa.std.StandardFunctions;
import saniwa.storage.JdbcDialect;
import saniwa.storage.JdbcEntryDb;

/**
 * HTTP のプラグインの検査を受けるサーバー。約束は tests/support/http-cases.ts の初めに書いてある。
 *
 * <p>Java の検査だけで使うパスを、次のとおりに加える。
 *
 * <ul>
 *   <li>/test/reset/... の query、encoded、random、broken、colliding。作れない設定なら、400 と理由を返す
 *   <li>/test/errors。記録した失敗を、1行に1つ返す
 *   <li>/test/stored。設定と状態の文字列を返す
 *   <li>/test/target/... に、base64url で符号化したリクエストターゲットを続ける。JDK のサーバーが先に拒否するターゲットを、プラグインに渡す。JDK
 *       のサーバーがタブを空白に変えるので、Content-Type の値の \\t をタブに置き換える
 * </ul>
 */
final class OpServer implements Host {
  static final OpSettings SETTINGS = new OpSettings(PkceRequirement.ALL_CLIENTS);
  private static final long START = 1_800_000_000L;
  private static final String CALLBACK = "https://client.example/callback";

  // tests/support/http-cases.ts の hostClaims と同じ値
  private static final Json.Fields CLAIMS = Json.fields(
      Json.field("sub", Json.text("mallory")),
      Json.field("internal", Json.text("x")),
      Json.field("name", Json.text("Alice \ud83d\ude00 <a>&\u2028")),
      Json.field("nickname", Json.text("")),
      Json.field("gender", new Json.Null()),
      Json.field("updated_at", Json.integer(1_700_000_000)),
      Json.field("email", Json.text("alice@example.com")),
      Json.field("email_verified", new Json.Bool(false)),
      Json.field("address", Json.fields(Json.field("country", Json.text("JP")), Json.field("locality", Json.text("Tokyo")))),
      Json.field("phone_number", Json.text("+81 3 0000 0000")));

  private final Function<SessionState, Store> storeOf;
  private final Signer signer;
  private final AtomicLong now = new AtomicLong();
  private final AtomicLong count = new AtomicLong();
  private final List<String> errors = new CopyOnWriteArrayList<>();
  private Config config;
  private Store store;
  private OpenIdProvider op;

  private OpServer(Function<SessionState, Store> storeOf, Signer signer) {
    this.storeOf = storeOf;
    this.signer = signer;
    reset("root");
  }

  /** 引数が無ければメモリに、Node.js、sqlite-bridge.ts、ファイルの場所があれば SQLite に保存する。 */
  public static void main(String[] args) throws IOException, GeneralSecurityException {
    KeyFactory keys = KeyFactory.getInstance("RSA");
    PrivateKey current = keys.generatePrivate(new PKCS8EncodedKeySpec(pem("SANIWA_HTTP_KEY")));
    PublicKey retired = keys.generatePublic(new X509EncodedKeySpec(pem("SANIWA_HTTP_RETIRED")));
    try (SqliteBridge bridge = args.length == 0 ? null : new SqliteBridge(args[0], args[1], args[2])) {
      OpServer app = new OpServer(bridge == null ? MemoryStore::new : entries(bridge), new Rs256Signer(current, List.of(retired)));
      HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), 0), 0);
      server.createContext("/", new HttpServerAdapter(app::respond, HttpServerAdapter.DEFAULT_MAX_BODY_BYTES, failure -> app.errors.add(failure.toString())));
      server.start();
      System.out.println(server.getAddress().getPort());
      while (System.in.read() >= 0) {}
      server.stop(0);
    }
  }

  private static byte[] pem(String variable) throws IOException {
    String text = Files.readString(Path.of(System.getenv(variable)), StandardCharsets.US_ASCII);
    return Base64.getMimeDecoder().decode(text.replaceAll("-----[A-Z ]+-----", ""));
  }

  private static Function<SessionState, Store> entries(SqliteBridge bridge) {
    JdbcEntryDb db = new JdbcEntryDb(bridge.dataSource(), JdbcDialect.SQLITE);
    db.createTable();
    return initial -> {
      Store store = new EntryStore(db, SETTINGS);
      store.seed(state -> initial);
      return store;
    };
  }

  private void reset(String name) {
    now.set(START);
    count.set(0);
    errors.clear();
    store = name.equals("broken") ? broken() : storeOf.apply(SessionService.emptyState(SETTINGS).withAccounts(ValueSet.of(AccountId.of("alice"))));
    Supplier<String> newId = name.equals("random") ? StandardFunctions::randomId : () -> "id-%040d".formatted(count.incrementAndGet());
    config = configOf(name, newId);
    op = new OpenIdProvider(new Plugins(new StandardExterns(), () -> Instant.ofEpochSecond(now.get()), newId, store), config, signer, this);
  }

  private static Store broken() {
    return new Store() {
      @Override
      public <T> T update(Function<SessionState, Update<T>> run) {
        throw new IllegalStateException("接続先 db.internal に失敗");
      }
    };
  }

  private static Config configOf(String name, Supplier<String> newId) {
    Config base = StandardScenarios.withLifetime(Duration.of(60));
    return switch (name) {
      case "tenant" -> at(base, "https://login.example/tenant", "https://login.example/tenant/authorize", "https://login.example/tenant/token", "https://login.example/tenant/userinfo");
      case "colliding" -> at(base, "https://a.example", "https://a.example/x", "https://b.example/x", "https://a.example/z");
      case "query" -> with(base, "c1", new ClientRegistration(Option.none(), ValueSet.of(RedirectUri.of(CALLBACK + "?tenant=1")), new ClientAuthentication.SecretBasic(new StandardExterns().digestClientSecret(ClientSecret.of("secret-of-client-1-abcdefghijklmnopqrstuvwx")))));
      case "encoded" -> with(base, "c:1 é", new ClientRegistration(Option.none(), ValueSet.of(RedirectUri.of(CALLBACK)), new ClientAuthentication.SecretBasic(NewClientSecret.create(new StandardExterns(), newId).digest())));
      default -> base;
    };
  }

  private static Config at(Config base, String issuer, String authorization, String token, String userInfo) {
    Endpoints endpoints = new Endpoints(ServerUri.of(authorization), ServerUri.of(token), ServerUri.of(userInfo), ServerUri.of(issuer + "/jwks"));
    return new Config(base.codeLifetime(), base.accessTokenLifetime(), ServerUri.of(issuer), base.idTokenLifetime(), base.registeredClients(), endpoints);
  }

  private static Config with(Config base, String id, ClientRegistration client) {
    ValueMap<ClientId, ClientRegistration> clients = base.registeredClients().put(ClientId.of(id), client);
    return new Config(base.codeLifetime(), base.accessTokenLifetime(), base.issuer(), base.idTokenLifetime(), clients, base.endpoints());
  }

  private HttpResponse respond(HttpRequest request) {
    String[] parts = request.target().split("/", 5);
    return switch (parts.length > 1 ? parts[1] : "") {
      case "test" -> test(request, parts[2], parts.length > 3 ? parts[3] : "");
      case "screen" -> screen(request, parts[2], parts[3], AccountId.of(parts[4]));
      default -> op.handle(request);
    };
  }

  private HttpResponse test(HttpRequest request, String action, String given) {
    switch (action) {
      case "reset" -> {
        try {
          reset(given);
        } catch (IllegalArgumentException e) {
          return HttpResponse.text(400, e.getMessage());
        }
      }
      case "clock" -> now.set(Long.parseLong(given));
      case "errors" -> {
        return HttpResponse.text(200, String.join("\n", errors));
      }
      case "stored" -> {
        return HttpResponse.text(200, config + "\n" + store.update(state -> new Store.Update<>(Option.none(), state.toString())));
      }
      case "target" -> {
        String target = new String(Base64.getUrlDecoder().decode(given), StandardCharsets.UTF_8);
        Map<String, String> headers = new HashMap<>(request.headers());
        headers.computeIfPresent("content-type", (name, value) -> value.replace("\\t", "\t"));
        return op.handle(new HttpRequest(request.method(), target, headers, request.body()));
      }
      default -> throw new IllegalArgumentException("検査用のパスがありません: " + action);
    }
    return new HttpResponse(204, List.of(), "");
  }

  private HttpResponse screen(HttpRequest request, String action, String requestId, AccountId account) {
    if (action.equals("logout")) {
      op.logout(request, account);
      return new HttpResponse(204, List.of(), "");
    }
    Acted acted = switch (action) {
      case "login" -> op.login(request, requestId, account);
      case "selectAccount" -> op.selectAccount(request, requestId, account);
      case "register" -> op.register(request, requestId, account);
      case "consent" -> op.consent(request, requestId);
      case "cancel" -> op.cancel(request, requestId);
      default -> throw new IllegalArgumentException("操作がありません: " + action);
    };
    return switch (acted) {
      case Acted.Responded(var response) -> response;
      case Acted.Refused(var reason) -> HttpResponse.text(403, nameOf(reason));
      case Acted.UnknownRequest() -> HttpResponse.text(403, "UnknownRequest");
    };
  }

  private static String nameOf(Refusal reason) {
    return switch (reason) {
      case WRONG_BROWSER -> "WrongBrowser";
      case NOT_PENDING -> "NotPending";
      case NOT_NEXT_OPERATION -> "NotNextOperation";
      case NOT_LOGGED_IN -> "NotLoggedIn";
      case UNKNOWN_ACCOUNT -> "UnknownAccount";
      case ALREADY_REGISTERED -> "AlreadyRegistered";
      case ACCOUNT_MISMATCH -> "AccountMismatch";
    };
  }

  private static String nameOf(Operation operation) {
    return switch (operation) {
      case CREATE -> "Create";
      case SELECT_ACCOUNT -> "SelectAccount";
      case LOGIN -> "Login";
      case CONSENT -> "Consent";
    };
  }

  @Override
  public HttpResponse interact(Interaction interaction) {
    AuthRequest request = interaction.request();
    Json body = Json.fields(
        Json.field("requestId", Json.text(interaction.requestId().value())),
        Json.field("operation", Json.text(nameOf(interaction.operation()))),
        Json.field("maxAge", optional(request.maxAge().map(Duration::seconds).map(Json::integer))),
        Json.field("hint", optional(request.idTokenHint().map(AccountId::value).map(Json::text))),
        Json.field("nonce", optional(request.nonce().map(Nonce::value).map(Json::text))),
        Json.field("state", optional(request.clientState().map(ClientState::value).map(Json::text))));
    return HttpResponse.json(200, body.write());
  }

  @Override
  public Option<Json.Fields> claims(AccountId account, ValueSet<ClaimName> names) {
    return account.equals(AccountId.of("alice")) ? Option.some(CLAIMS) : Option.none();
  }

  private static Json optional(Option<Json> value) {
    return value instanceof Option.Some(var found) ? found : new Json.Null();
  }

  @Override
  public void onError(RuntimeException failure) {
    errors.add(failure.toString());
  }
}
