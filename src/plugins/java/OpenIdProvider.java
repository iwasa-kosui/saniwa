package saniwa.openid;

import java.math.BigInteger;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import java.util.stream.StreamSupport;
import saniwa.http.HttpRequest;
import saniwa.http.HttpResponse;
import saniwa.http.HttpResponse.Header;
import saniwa.jose.PublicJwk;
import saniwa.jose.Signer;
import saniwa.json.Json;
import saniwa.runtime.Option;
import saniwa.runtime.Result;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;
import saniwa.session.AccountId;
import saniwa.session.AuthRequest;
import saniwa.session.AuthorizationRedirect;
import saniwa.session.AuthorizationResponse;
import saniwa.session.AuthorizationResult;
import saniwa.session.BrowserId;
import saniwa.session.CancelActionOutcome;
import saniwa.session.ChallengeMethodParam;
import saniwa.session.ClientId;
import saniwa.session.ClientState;
import saniwa.session.CodeChallenge;
import saniwa.session.CodeId;
import saniwa.session.CodeVerifier;
import saniwa.session.Config;
import saniwa.session.ConsentActionOutcome;
import saniwa.session.Context;
import saniwa.session.Decision;
import saniwa.session.Duration;
import saniwa.session.ErrorPage;
import saniwa.session.ExchangeActionOutcome;
import saniwa.session.GrantTypeParam;
import saniwa.session.IdTokenClaims;
import saniwa.session.LoginActionOutcome;
import saniwa.session.MetadataValue;
import saniwa.session.NoRedirectReason;
import saniwa.session.Nonce;
import saniwa.session.Plugins;
import saniwa.session.PromptParam;
import saniwa.session.ProviderMetadata;
import saniwa.session.RedirectUri;
import saniwa.session.Refusal;
import saniwa.session.RegisterActionOutcome;
import saniwa.session.RequestId;
import saniwa.session.RequestObjectUse;
import saniwa.session.ResponseTypeParam;
import saniwa.session.ScopeParam;
import saniwa.session.ScopeToken;
import saniwa.session.SelectAccountActionOutcome;
import saniwa.session.SessionProvider;
import saniwa.session.SessionService;
import saniwa.session.StartRequestActionOutcome;
import saniwa.session.Store;
import saniwa.session.TokenError;
import saniwa.session.TokenErrorResponse;
import saniwa.session.TokenId;
import saniwa.session.TokenParams;
import saniwa.session.TokenResponse;

/**
 * OpenID Provider の HTTP のエンドポイント。フレームワークに依存しない。
 *
 * <p>応答の状態コード、エラーコード、ヘッダーの値は生成した規則が決め、ここではリクエストの読み取りと、応答の書き出しだけを行う。
 */
public final class OpenIdProvider {
  private static final String BROWSER_COOKIE = "__Host-op_browser=";
  private static final Pattern BROWSER_ID = Pattern.compile("[A-Za-z0-9_-]{43}");
  private static final Pattern FORM_TYPE = Pattern.compile("application/x-www-form-urlencoded *+(?:;.*+)?+", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
  private static final Pattern DIGITS = Pattern.compile("[0-9]++");
  private static final BigInteger MAX_AGE_LIMIT = BigInteger.valueOf(86_400);
  private static final int MAX_ATTEMPTS = 3;

  private record Route(String path, BiFunction<HttpRequest, String, HttpResponse> respond) {}

  private final Plugins plugins;
  private final Config config;
  private final Signer signer;
  private final Host host;
  private final SessionProvider rules;
  private final SessionService service;
  private final ProviderMetadata metadata;
  private final String authorizationPath;
  private final Map<String, BiFunction<HttpRequest, String, HttpResponse>> routes;

  /** 設定が条件に反するか、エンドポイントのパスが重なれば、例外を投げる。 */
  public OpenIdProvider(Plugins plugins, Config config, Signer signer, Host host) {
    this.plugins = Objects.requireNonNull(plugins, "plugins");
    this.config = Objects.requireNonNull(config, "config");
    this.signer = Objects.requireNonNull(signer, "signer");
    this.host = Objects.requireNonNull(host, "host");
    this.rules = new SessionProvider(plugins.externs(), config);
    this.service = new SessionService(plugins, config);
    this.metadata = rules.providerMetadata();
    if (!metadata.idTokenSigningAlgValuesSupported().contains(MetadataValue.of(signer.algorithm()))) {
      throw new IllegalArgumentException("署名のアルゴリズム " + signer.algorithm() + " は、メタデータにありません");
    }
    this.authorizationPath = UrlPath.of(metadata.authorizationEndpoint());
    String issuerPath = UrlPath.of(metadata.issuer());
    this.routes = routesOf(
        new Route(authorizationPath, this::authorization),
        new Route(UrlPath.of(metadata.tokenEndpoint()), (request, query) -> request.method().equals("POST") ? token(request) : notAllowed("POST")),
        new Route(UrlPath.of(metadata.jwksUri()), (request, query) -> published(request, this::jwks)),
        new Route(
            (issuerPath.endsWith("/") ? issuerPath.substring(0, issuerPath.length() - 1) : issuerPath) + "/.well-known/openid-configuration",
            (request, query) -> published(request, () -> metadataOf(metadata))));
  }

  private static Map<String, BiFunction<HttpRequest, String, HttpResponse>> routesOf(Route... routes) {
    Map<String, BiFunction<HttpRequest, String, HttpResponse>> found = new LinkedHashMap<>();
    for (Route route : routes) {
      if (found.put(route.path(), route.respond()) != null) throw new IllegalArgumentException("エンドポイントのパスが重なっています");
    }
    return found;
  }

  /** 認可、トークン、JWK Set、メタデータのエンドポイント。ほかのパスには 404 を返す。 */
  public HttpResponse handle(HttpRequest request) {
    int question = request.target().indexOf('?');
    String path = question < 0 ? request.target() : request.target().substring(0, question);
    String query = question < 0 ? "" : request.target().substring(question + 1);
    BiFunction<HttpRequest, String, HttpResponse> respond = routes.get(path);
    if (respond == null) return HttpResponse.text(404, "Not Found");
    try {
      return respond.apply(request, query);
    } catch (RuntimeException e) {
      host.onError(e);
      return HttpResponse.text(500, "Internal Server Error", noStore());
    }
  }

  // 画面での操作。操作したブラウザは Cookie から決める

  /** account は、Host が本人であることを確かめてから渡す。 */
  public Acted login(HttpRequest request, String requestId, AccountId account) {
    return act(request, requestId, (rid, actor) -> switch (service.loginAction(rid, actor, account).outcome()) {
      case LoginActionOutcome.Applied ignored -> advanced(rid);
      case LoginActionOutcome.Refused(var reason) -> new Acted.Refused(reason);
      case LoginActionOutcome.NotApplicable() -> new Acted.UnknownRequest();
    });
  }

  public Acted selectAccount(HttpRequest request, String requestId, AccountId account) {
    return act(request, requestId, (rid, actor) -> switch (service.selectAccountAction(rid, actor, account).outcome()) {
      case SelectAccountActionOutcome.Applied ignored -> advanced(rid);
      case SelectAccountActionOutcome.Refused(var reason) -> new Acted.Refused(reason);
      case SelectAccountActionOutcome.NotApplicable() -> new Acted.UnknownRequest();
    });
  }

  /** account は、Host が作った新しいアカウントとする。 */
  public Acted register(HttpRequest request, String requestId, AccountId account) {
    return act(request, requestId, (rid, actor) -> switch (service.registerAction(rid, actor, account).outcome()) {
      case RegisterActionOutcome.Applied ignored -> advanced(rid);
      case RegisterActionOutcome.Refused(var reason) -> new Acted.Refused(reason);
      case RegisterActionOutcome.NotApplicable() -> new Acted.UnknownRequest();
    });
  }

  public Acted consent(HttpRequest request, String requestId) {
    return act(request, requestId, (rid, actor) -> switch (service.consentAction(rid, actor).outcome()) {
      case ConsentActionOutcome.Applied ignored -> advanced(rid);
      case ConsentActionOutcome.Refused(var reason) -> new Acted.Refused(reason);
      case ConsentActionOutcome.NotApplicable() -> new Acted.UnknownRequest();
    });
  }

  public Acted cancel(HttpRequest request, String requestId) {
    return act(request, requestId, (rid, actor) -> switch (service.cancelAction(rid, actor).outcome()) {
      case CancelActionOutcome.Applied ignored -> advanced(rid);
      case CancelActionOutcome.Refused(var reason) -> new Acted.Refused(reason);
      case CancelActionOutcome.NotApplicable() -> new Acted.UnknownRequest();
    });
  }

  /** このブラウザのアカウントをログアウトする。操作を求めたブラウザが分からなければ、何もしない。 */
  public void logout(HttpRequest request, AccountId account) {
    Objects.requireNonNull(account, "account");
    if (browserOf(request) instanceof Option.Some(var browser)) service.logoutAction(browser, account);
  }

  private Acted act(HttpRequest request, String requestId, BiFunction<RequestId, BrowserId, Acted> run) {
    if (!(browserOf(request) instanceof Option.Some(var actor))) return new Acted.Refused(Refusal.WRONG_BROWSER);
    return switch (RequestId.parse(requestId)) {
      case Result.Ok(var rid) -> run.apply(rid, actor);
      case Result.Err(var ignored) -> new Acted.UnknownRequest();
    };
  }

  private Acted advanced(RequestId requestId) {
    return new Acted.Responded(advance(requestId));
  }

  private static Option<BrowserId> browserOf(HttpRequest request) {
    if (!(request.header("cookie") instanceof Option.Some(var cookies))) return Option.none();
    for (String cookie : cookies.split(";")) {
      String pair = cookie.trim();
      if (!pair.startsWith(BROWSER_COOKIE)) continue;
      String value = pair.substring(BROWSER_COOKIE.length());
      return BROWSER_ID.matcher(value).matches() ? Option.some(BrowserId.of(value)) : Option.none();
    }
    return Option.none();
  }

  // 認可エンドポイント

  private HttpResponse authorization(HttpRequest request, String query) {
    if (request.method().equals("GET")) return authorize(request, query);
    if (!request.method().equals("POST")) return notAllowed("GET, POST");
    if (!hasForm(request)) return HttpResponse.text(415, "Unsupported Media Type");
    // ほかのサイトからの POST には、SameSite=Lax の Cookie が付かない。GET に変えて、同じブラウザとして扱う
    return redirect(SessionProvider.REDIRECT_STATUS, authorizationPath + "?" + targetOf(request.body()));
  }

  private HttpResponse authorize(HttpRequest request, String query) {
    Form form = new Form(query);
    if (!(form.read("client_id", ClientId::parse) instanceof Option.Some(var client))) return host.showError(rules.errorPage(NoRedirectReason.UNKNOWN_CLIENT));
    if (!(form.read("redirect_uri", RedirectUri::parse) instanceof Option.Some(var uri))) {
      return host.showError(rules.errorPage(NoRedirectReason.MISMATCHED_REDIRECT_URI));
    }
    if (form.raw("response_mode") instanceof Option.Some(var mode) && !mode.equals("query")) form.reject();
    Option<BrowserId> known = browserOf(request);
    BrowserId browser = known instanceof Option.Some(var found) ? found : BrowserId.of(plugins.newId().get());
    PromptParam prompt = form.readOr("prompt", PromptParam::parse, PromptParam.of(""));
    Option<Duration> maxAge = maxAgeOf(form);
    Option<AccountId> hint = hintOf(form);
    Option<CodeChallenge> challenge = form.read("code_challenge", CodeChallenge::parse);
    Option<Nonce> nonce = form.read("nonce", Nonce::parse);
    Option<ClientState> clientState = form.read("state", ClientState::parse);
    ChallengeMethodParam challengeMethod = form.readOr("code_challenge_method", ChallengeMethodParam::parse, ChallengeMethodParam.of(""));
    ResponseTypeParam responseType = form.readOr("response_type", ResponseTypeParam::parse, ResponseTypeParam.of(""));
    ScopeParam scope = form.readOr("scope", ScopeParam::parse, ScopeParam.of(""));
    // すべてのパラメーターを読んだ後に、誤りがあったかを確かめる
    var started = service.startRequestAction(
        browser, client, uri, prompt, maxAge, hint, challenge, nonce, clientState, challengeMethod, responseType, scope, requestObjectOf(form), form.malformed());
    HttpResponse response = switch (started.outcome()) {
      case StartRequestActionOutcome.Applied ignored -> advance(started.input().rid());
      case StartRequestActionOutcome.NotApplicable() -> throw new IllegalStateException("認可リクエストを開始できません");
    };
    return known instanceof Option.Some
        ? response
        : response.withHeader("Set-Cookie", BROWSER_COOKIE + browser.value() + "; Path=/; Secure; HttpOnly; SameSite=Lax");
  }

  private static RequestObjectUse requestObjectOf(Form form) {
    if (form.raw("request") instanceof Option.Some) return RequestObjectUse.REQUEST;
    return form.raw("request_uri") instanceof Option.Some ? RequestObjectUse.REQUEST_URI : RequestObjectUse.ABSENT;
  }

  private Option<AccountId> hintOf(Form form) {
    if (!(form.raw("id_token_hint") instanceof Option.Some(var jwt))) return Option.none();
    if (signer.verify(jwt) instanceof Option.Some(var claims)
        && Json.text(config.issuer().value()).equals(claims.values().get("iss"))
        && claims.values().get("sub") instanceof Json.Text(var subject)
        && AccountId.parse(subject) instanceof Result.Ok(var account)) {
      return Option.some(account);
    }
    form.reject();
    return Option.none();
  }

  // max_age の上限を超える値は、上限として扱う。認証を求める間隔は、要求より長くならない
  private static Option<Duration> maxAgeOf(Form form) {
    if (!(form.raw("max_age") instanceof Option.Some(var given))) return Option.none();
    if (DIGITS.matcher(given).matches()) return Option.some(Duration.of(new BigInteger(given).min(MAX_AGE_LIMIT).longValueExact()));
    form.reject();
    return Option.none();
  }

  /** 認可リクエストの次の段階。 */
  private sealed interface Step {
    record Redirect(AuthorizationRedirect redirect) implements Step {}

    record ShowError(ErrorPage page) implements Step {}

    record Interact(Interaction interaction) implements Step {}

    record Complete() implements Step {}
  }

  private Step stepOf(RequestId requestId) {
    return plugins.store().update(state -> {
      if (!state.requests().containsKey(requestId)) throw new IllegalStateException("認可リクエストがありません");
      AuthRequest request = state.requests().get(requestId);
      Step step = switch (rules.authorizationResponse(request)) {
        case AuthorizationResponse.Redirect(var redirect) -> new Step.Redirect(redirect);
        case AuthorizationResponse.ShowError(var page) -> new Step.ShowError(page);
        case AuthorizationResponse.Interact(var pending) -> {
          ValueMap<AccountId, Long> session = state.sessions().containsKey(request.browser()) ? state.sessions().get(request.browser()) : ValueMap.ofEntries();
          Context context = new Context(state.accounts(), session, state.consents());
          yield switch (rules.nextOperation(request, pending, context, plugins.clock().instant().getEpochSecond())) {
            case Decision.NeedsOperation(var operation) -> new Step.Interact(new Interaction(requestId, operation, request));
            case Decision.Ready ignored -> new Step.Complete();
          };
        }
      };
      return new Store.Update<>(Option.none(), step);
    });
  }

  /** 操作が残っていれば画面を、終わっていれば認可応答を返す。 */
  private HttpResponse advance(RequestId requestId) {
    // コードの発行の直前に認証が古くなれば、発行は拒否され、もう一度操作を求める
    for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      switch (stepOf(requestId)) {
        case Step.Redirect(var redirect) -> {
          return redirectResponse(redirect);
        }
        case Step.ShowError(var page) -> {
          return host.showError(page);
        }
        case Step.Interact(var interaction) -> {
          return host.interact(interaction);
        }
        case Step.Complete() -> service.completeAction(requestId);
      }
    }
    throw new IllegalStateException("認可リクエストを完了できません");
  }

  private static HttpResponse redirectResponse(AuthorizationRedirect redirect) {
    StringBuilder added = new StringBuilder(switch (redirect.result()) {
      case AuthorizationResult.CodeIssued(var code) -> parameter("code", code.value());
      case AuthorizationResult.ErrorReturned(var error) -> parameter("error", error.value());
    });
    if (redirect.clientState() instanceof Option.Some(var state)) added.append('&').append(parameter("state", state.value()));
    added.append('&').append(parameter("iss", redirect.issuer().value()));
    String uri = redirect.destination().value();
    String separator = !uri.contains("?") ? "?" : uri.endsWith("?") || uri.endsWith("&") ? "" : "&";
    return redirect(redirect.status(), uri + separator + added).withHeader("Referrer-Policy", "no-referrer");
  }

  // トークンエンドポイント

  private HttpResponse token(HttpRequest request) {
    Form form = new Form(request.body());
    if (!hasForm(request)) form.reject();
    ClientInput client = ClientInput.of(request.header("authorization"), form);
    GrantTypeParam grantType = form.readOr("grant_type", GrantTypeParam::parse, GrantTypeParam.of(""));
    Option<CodeId> code = form.read("code", CodeId::parse);
    Option<RedirectUri> redirectUri = form.read("redirect_uri", RedirectUri::parse);
    Option<CodeVerifier> verifier = form.read("code_verifier", CodeVerifier::parse);
    // すべてのパラメーターを読んだ後に、誤りがあったかを確かめる
    TokenParams params = new TokenParams(form.malformed(), grantType, code, redirectUri, verifier, client.client(), client.credentials());
    return switch (rules.checkTokenRequest(params)) {
      case Result.Err(var error) -> tokenError(error);
      case Result.Ok(var checked) -> {
        var input = checked.input();
        var executed = service.exchangeAction(checked.code(), input.client(), input.credentials(), input.redirectUri(), input.verifier());
        yield switch (executed.outcome()) {
          case ExchangeActionOutcome.NotApplicable() -> tokenError(rules.tokenErrorOf(Option.none()));
          case ExchangeActionOutcome.Refused(var reason) -> tokenError(rules.tokenErrorOf(Option.some(reason)));
          case ExchangeActionOutcome.AppliedWithError(var failure) -> tokenError(rules.tokenErrorOf(Option.some(failure.error())));
          case ExchangeActionOutcome.Applied(var state) -> {
            TokenId tokenId = executed.input().tokenId();
            yield tokenResponse(rules.tokenResponse(tokenId), signer.sign(claimsOf(state.tokens().get(tokenId).idToken())));
          }
        };
      }
    };
  }

  private static HttpResponse tokenResponse(TokenResponse response, String idToken) {
    Json body = Json.fields(
        Json.field("access_token", Json.text(response.accessToken().value())),
        Json.field("token_type", Json.text(response.tokenType().value())),
        Json.field("scope", Json.text(response.scope().value())),
        Json.field("id_token", Json.text(idToken)));
    return HttpResponse.json(
        Math.toIntExact(response.status()), body.write(), new Header("Cache-Control", response.cacheControl().value()), new Header("Pragma", response.pragma().value()));
  }

  private HttpResponse tokenError(TokenError error) {
    TokenErrorResponse given = rules.tokenErrorResponse(error);
    HttpResponse response = HttpResponse.json(
        Math.toIntExact(given.status()),
        Json.fields(Json.field("error", Json.text(given.error().value()))).write(),
        new Header("Cache-Control", given.cacheControl().value()),
        new Header("Pragma", given.pragma().value()));
    return given.challenge() instanceof Option.Some(var challenge) ? response.withHeader("WWW-Authenticate", challenge.value()) : response;
  }

  private static Json.Fields claimsOf(IdTokenClaims claims) {
    Map<String, Json> fields = new LinkedHashMap<>();
    fields.put("iss", Json.text(claims.issuer().value()));
    fields.put("sub", Json.text(claims.subject().value()));
    fields.put("aud", Json.text(claims.audience().value()));
    fields.put("exp", Json.integer(claims.expiresAt()));
    fields.put("iat", Json.integer(claims.issuedAt()));
    fields.put("auth_time", Json.integer(claims.authTime()));
    if (claims.nonce() instanceof Option.Some(var nonce)) fields.put("nonce", Json.text(nonce.value()));
    return new Json.Fields(fields);
  }

  // 公開する情報

  private Json jwks() {
    return Json.fields(Json.field("keys", new Json.Items(signer.jwks().stream().map(PublicJwk::toJson).toList())));
  }

  private static Json metadataOf(ProviderMetadata m) {
    return Json.fields(
        Json.field("issuer", Json.text(m.issuer().value())),
        Json.field("authorization_endpoint", Json.text(m.authorizationEndpoint().value())),
        Json.field("token_endpoint", Json.text(m.tokenEndpoint().value())),
        Json.field("jwks_uri", Json.text(m.jwksUri().value())),
        Json.field("scopes_supported", list(m.scopesSupported(), ScopeToken::value)),
        Json.field("response_types_supported", list(m.responseTypesSupported(), ResponseTypeParam::value)),
        Json.field("response_modes_supported", list(m.responseModesSupported(), MetadataValue::value)),
        Json.field("grant_types_supported", list(m.grantTypesSupported(), GrantTypeParam::value)),
        Json.field("subject_types_supported", list(m.subjectTypesSupported(), MetadataValue::value)),
        Json.field("id_token_signing_alg_values_supported", list(m.idTokenSigningAlgValuesSupported(), MetadataValue::value)),
        Json.field("token_endpoint_auth_methods_supported", list(m.tokenEndpointAuthMethodsSupported(), MetadataValue::value)),
        Json.field("code_challenge_methods_supported", list(m.codeChallengeMethodsSupported(), ChallengeMethodParam::value)),
        Json.field("prompt_values_supported", list(m.promptValuesSupported(), MetadataValue::value)),
        Json.field("request_parameter_supported", Json.bool(m.requestParameterSupported())),
        Json.field("request_uri_parameter_supported", Json.bool(m.requestUriParameterSupported())),
        Json.field("authorization_response_iss_parameter_supported", Json.bool(m.authorizationResponseIssParameterSupported())));
  }

  private static <T> Json list(ValueSet<T> values, Function<T, String> textOf) {
    return new Json.Items(StreamSupport.stream(values.spliterator(), false).map(textOf).sorted().map(Json::text).toList());
  }

  // ブラウザの JavaScript のクライアントからも読めるようにする
  private static HttpResponse published(HttpRequest request, Supplier<Json> value) {
    if (!request.method().equals("GET")) return notAllowed("GET");
    return HttpResponse.json(200, value.get().write(), new Header("Access-Control-Allow-Origin", "*"));
  }

  // 応答の部品

  private static boolean hasForm(HttpRequest request) {
    return request.header("content-type") instanceof Option.Some(var type) && FORM_TYPE.matcher(type).matches();
  }

  private static HttpResponse notAllowed(String allow) {
    return HttpResponse.text(405, "Method Not Allowed", new Header("Allow", allow));
  }

  private static HttpResponse redirect(long status, String location) {
    return new HttpResponse(Math.toIntExact(status), List.of(new Header("Location", location), noStore()), "");
  }

  private static Header noStore() {
    return new Header("Cache-Control", SessionProvider.NO_STORE.value());
  }

  private static String parameter(String name, String value) {
    return name + "=" + URLEncoder.encode(value, StandardCharsets.UTF_8);
  }

  /** リクエストターゲットに書けない文字だけを、% で符号化する。 */
  private static String targetOf(String body) {
    StringBuilder out = new StringBuilder();
    for (byte b : body.getBytes(StandardCharsets.UTF_8)) {
      if (b > 0x20 && b < 0x7f && b != '#') out.append((char) b);
      else out.append(String.format("%%%02X", b & 0xff));
    }
    return out.toString();
  }
}
