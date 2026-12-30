import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;
import saniwa.http.HttpRequest;
import saniwa.http.HttpResponse;
import saniwa.jose.PublicJwk;
import saniwa.jose.Rs256Signer;
import saniwa.jose.Signer;
import saniwa.json.Json;
import saniwa.json.JsonException;
import saniwa.openid.Host;
import saniwa.openid.Interaction;
import saniwa.openid.OpenIdProvider;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;
import saniwa.session.AccountId;
import saniwa.session.ClaimName;
import saniwa.session.Config;
import saniwa.session.Duration;
import saniwa.session.Endpoints;
import saniwa.session.MemoryStore;
import saniwa.session.Plugins;
import saniwa.session.ServerUri;
import saniwa.session.SessionService;

/** 署名と、ソケットを使わない HTTP のプラグインの筋書き。成り立たなかった条件を返す。 */
final class HttpScenarios {
  private static final Json.Fields ALICE = Json.fields(Json.field("sub", Json.text("alice")));
  private static final Host HOST = new Host() {
    @Override
    public HttpResponse interact(Interaction interaction) {
      return HttpResponse.text(200, "画面");
    }

    @Override
    public Option<Json.Fields> claims(AccountId account, ValueSet<ClaimName> names) {
      return Option.none();
    }
  };

  private final List<String> failures = new ArrayList<>();

  static List<String> run(String name) throws GeneralSecurityException {
    HttpScenarios scenario = new HttpScenarios();
    switch (name) {
      case "published" -> scenario.published();
      case "rotated" -> scenario.rotated();
      case "forged" -> scenario.forged();
      case "keys" -> scenario.keys();
      case "algorithm" -> scenario.algorithm();
      case "messages" -> scenario.messages();
      default -> throw new IllegalArgumentException("筋書きがありません: " + name);
    }
    return scenario.failures;
  }

  /** JSON として読んで書き直す。 */
  static String rewritten(String text) {
    try {
      return Json.parse(text).write();
    } catch (JsonException e) {
      return "null: 読めない";
    }
  }

  /** 鍵の公開のエンドポイントを uri にした OP に、path を要求したときの状態コード。 */
  static long statusAt(String uri, String path) throws GeneralSecurityException {
    Config base = Config.forModelChecking();
    Endpoints endpoints = new Endpoints(base.endpoints().authorization(), base.endpoints().token(), base.endpoints().userInfo(), ServerUri.of(uri));
    Config config = new Config(base.codeLifetime(), base.accessTokenLifetime(), base.issuer(), base.idTokenLifetime(), base.registeredClients(), endpoints);
    Signer fixed = signerNamed("RS256");
    return new OpenIdProvider(plugins(), config, fixed, HOST).handle(new HttpRequest("GET", path, Map.of(), "")).status();
  }

  private static Plugins plugins() {
    return Plugins.standard(new MemoryStore(SessionService.emptyState(OpServer.SETTINGS)));
  }

  private static Signer signerNamed(String algorithm) {
    return new Signer() {
      @Override
      public String algorithm() {
        return algorithm;
      }

      @Override
      public String sign(Json.Fields claims) {
        throw new AssertionError("署名しないはずです");
      }

      @Override
      public Option<Json.Fields> verify(String jwt) {
        return Option.none();
      }

      @Override
      public List<PublicJwk> jwks() {
        return List.of();
      }
    };
  }

  private void check(String name, boolean holds) {
    if (!holds) failures.add(name);
  }

  private void rejects(String name, String reason, Runnable run) {
    try {
      run.run();
      failures.add(name + ": 受け入れました");
    } catch (IllegalArgumentException e) {
      check(name + ": " + e.getMessage(), e.getMessage().contains(reason));
    }
  }

  private static KeyPair pair(String algorithm, int bits) throws GeneralSecurityException {
    KeyPairGenerator generator = KeyPairGenerator.getInstance(algorithm);
    generator.initialize(bits);
    return generator.generateKeyPair();
  }

  private void published() throws GeneralSecurityException {
    Signer signer = new Rs256Signer(pair("RSA", 2048).getPrivate(), List.of(pair("RSA", 2048).getPublic()));
    HttpResponse response = new OpenIdProvider(plugins(), Config.forModelChecking(), signer, HOST).handle(new HttpRequest("GET", "/jwks", Map.of(), ""));
    List<Json> keys = Json.parse(response.body()).field("keys").asItems();
    check("今の鍵と前の鍵を公開する", keys.size() == 2);
    for (Json key : keys) check("公開する項目だけを持つ", key instanceof Json.Fields fields && fields.values().keySet().equals(Set.of("kty", "n", "e", "kid", "use", "alg")));
  }

  private void rotated() throws GeneralSecurityException {
    KeyPair old = pair("RSA", 2048);
    KeyPair current = pair("RSA", 2048);
    String jwt = new Rs256Signer(old.getPrivate()).sign(ALICE);
    check("前の鍵で署名した値を検証できる", new Rs256Signer(current.getPrivate(), List.of(old.getPublic())).verify(jwt).equals(Option.some(ALICE)));
    check("前の鍵が無ければ検証できない", new Rs256Signer(current.getPrivate()).verify(jwt).equals(Option.none()));
  }

  private static String encoded(Json value) {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(value.write().getBytes(StandardCharsets.UTF_8));
  }

  private void forged() throws GeneralSecurityException {
    Signer signer = new Rs256Signer(pair("RSA", 2048).getPrivate());
    String jwt = signer.sign(ALICE);
    check("署名した値を検証できる", signer.verify(jwt).equals(Option.some(ALICE)));
    String[] parts = jwt.split("\\.");
    String kid = signer.jwks().get(0).keyId();
    String bob = encoded(Json.fields(Json.field("sub", Json.text("bob"))));
    String none = encoded(Json.fields(Json.field("alg", Json.text("none")), Json.field("kid", Json.text(kid))));
    String hs256 = encoded(Json.fields(Json.field("alg", Json.text("HS256")), Json.field("kid", Json.text(kid))));
    List<String> values = List.of(
        parts[0] + "." + bob + "." + parts[2],
        none + "." + parts[1] + ".",
        hs256 + "." + parts[1] + "." + parts[2],
        jwt + "=",
        parts[0] + "." + parts[1],
        jwt + ".x",
        parts[0] + "." + parts[1] + ".",
        parts[0] + "." + parts[1] + "." + parts[2].substring(4),
        "");
    for (String value : values) check("拒否する: " + value, signer.verify(value).equals(Option.none()));
  }

  private void keys() throws GeneralSecurityException {
    KeyPair good = pair("RSA", 2048);
    KeyPair weak = pair("RSA", 1024);
    KeyPair elliptic = pair("EC", 256);
    KeyPair pss = pair("RSASSA-PSS", 2048);
    for (KeyPair bad : List.of(weak, elliptic, pss)) {
      rejects("署名の鍵 " + bad.getPublic().getAlgorithm(), "2048 ビット以上", () -> new Rs256Signer(bad.getPrivate()));
      rejects("前の鍵 " + bad.getPublic().getAlgorithm(), "2048 ビット以上", () -> new Rs256Signer(good.getPrivate(), List.of(bad.getPublic())));
    }
  }

  private void algorithm() {
    rejects("メタデータに無いアルゴリズム", "メタデータにありません", () -> new OpenIdProvider(plugins(), Config.forModelChecking(), signerNamed("ES256"), HOST));
    Config expired = StandardScenarios.withLifetime(Duration.of(0));
    rejects("条件に反する設定", "codeLifetime", () -> new OpenIdProvider(plugins(), expired, signerNamed("RS256"), HOST));
  }

  private void messages() {
    HttpRequest request = new HttpRequest("POST", "/token?code=secret-1", Map.of("Authorization", "secret-2"), "secret-3");
    check("リクエストの文字列に、秘密を出さない: " + request, request.toString().equals("HttpRequest[POST /token]"));
    check("ヘッダーの名前の大文字と小文字を区別しない", request.header("AUTHORIZATION").equals(Option.some("secret-2")) && request.headers().containsKey("authorization"));
    HttpResponse response = HttpResponse.json(200, "secret-1").withHeader("Location", "secret-2");
    check("応答の文字列に、秘密を出さない: " + response, response.toString().equals("HttpResponse[200]"));
    rejects("大文字と小文字だけが違う名前", "重複", () -> new HttpRequest("GET", "/", Map.of("A", "1", "a", "2"), ""));
  }
}
