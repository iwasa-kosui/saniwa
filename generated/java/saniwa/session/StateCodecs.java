// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.json.Json;
import saniwa.storage.Codec;
import saniwa.storage.StoredValueException;

/** 状態に現れる型の値と、保存する JSON の変換 */
final class StateCodecs {
  static final Codec<AccountId> ACCOUNT_ID =
    Codec.text(AccountId::of, AccountId::value);

  static final Codec<BrowserId> BROWSER_ID =
    Codec.text(BrowserId::of, BrowserId::value);

  static final Codec<ClientId> CLIENT_ID =
    Codec.text(ClientId::of, ClientId::value);

  static final Codec<ScopeToken> SCOPE_TOKEN =
    Codec.text(ScopeToken::of, ScopeToken::value);

  static final Codec<Consent> CONSENT =
    Codec.of(
      value -> Json.fields(
        Json.field("account", ACCOUNT_ID.encode(value.account())),
        Json.field("client", CLIENT_ID.encode(value.client())),
        Json.field("scope", SCOPE_TOKEN.encode(value.scope()))
      ),
      stored -> new Consent(
        ACCOUNT_ID.decode(stored.field("account")),
        CLIENT_ID.decode(stored.field("client")),
        SCOPE_TOKEN.decode(stored.field("scope"))
      )
    );

  static final Codec<RequestId> REQUEST_ID =
    Codec.text(RequestId::of, RequestId::value);

  static final Codec<RedirectUri> REDIRECT_URI =
    Codec.text(RedirectUri::of, RedirectUri::value);

  static final Codec<Prompt> PROMPT =
    Codec.of(
      value -> switch (value) {
        case NONE -> Json.text("None");
        case LOGIN -> Json.text("Login");
        case CONSENT -> Json.text("Consent");
        case SELECT_ACCOUNT -> Json.text("SelectAccount");
        case CREATE -> Json.text("Create");
      },
      stored -> switch (stored.asText()) {
        case "None" -> Prompt.NONE;
        case "Login" -> Prompt.LOGIN;
        case "Consent" -> Prompt.CONSENT;
        case "SelectAccount" -> Prompt.SELECT_ACCOUNT;
        case "Create" -> Prompt.CREATE;
        default -> throw new StoredValueException("列挙にない値です");
      }
    );

  static final Codec<Duration> DURATION =
    Codec.seconds(Duration::of, Duration::seconds);

  static final Codec<CodeChallenge> CODE_CHALLENGE =
    Codec.text(CodeChallenge::of, CodeChallenge::value);

  static final Codec<Nonce> NONCE =
    Codec.text(Nonce::of, Nonce::value);

  static final Codec<ClientState> CLIENT_STATE =
    Codec.text(ClientState::of, ClientState::value);

  static final Codec<Operation> OPERATION =
    Codec.of(
      value -> switch (value) {
        case CREATE -> Json.text("Create");
        case SELECT_ACCOUNT -> Json.text("SelectAccount");
        case LOGIN -> Json.text("Login");
        case CONSENT -> Json.text("Consent");
      },
      stored -> switch (stored.asText()) {
        case "Create" -> Operation.CREATE;
        case "SelectAccount" -> Operation.SELECT_ACCOUNT;
        case "Login" -> Operation.LOGIN;
        case "Consent" -> Operation.CONSENT;
        default -> throw new StoredValueException("列挙にない値です");
      }
    );

  static final Codec<Authentication> AUTHENTICATION =
    Codec.of(
      value -> Json.fields(
        Json.field("account", ACCOUNT_ID.encode(value.account())),
        Json.field("at", Codec.integer().encode(value.at()))
      ),
      stored -> new Authentication(
        ACCOUNT_ID.decode(stored.field("account")),
        Codec.integer().decode(stored.field("at"))
      )
    );

  static final Codec<PendingState> PENDING_STATE =
    Codec.of(
      value -> Json.fields(
        Json.field("selected", Codec.option(ACCOUNT_ID).encode(value.selected())),
        Json.field("done", Codec.set(OPERATION).encode(value.done())),
        Json.field("authenticated", Codec.option(AUTHENTICATION).encode(value.authenticated()))
      ),
      stored -> new PendingState(
        Codec.option(ACCOUNT_ID).decode(stored.field("selected")),
        Codec.set(OPERATION).decode(stored.field("done")),
        Codec.option(AUTHENTICATION).decode(stored.field("authenticated"))
      )
    );

  static final Codec<CodeId> CODE_ID =
    Codec.text(CodeId::of, CodeId::value);

  static final Codec<RedirectError> REDIRECT_ERROR =
    Codec.of(
      value -> switch (value) {
        case INVALID_REQUEST -> Json.text("InvalidRequest");
        case LOGIN_REQUIRED -> Json.text("LoginRequired");
        case ACCOUNT_SELECTION_REQUIRED -> Json.text("AccountSelectionRequired");
        case CONSENT_REQUIRED -> Json.text("ConsentRequired");
        case ACCESS_DENIED -> Json.text("AccessDenied");
        case UNSUPPORTED_RESPONSE_TYPE -> Json.text("UnsupportedResponseType");
        case INVALID_SCOPE -> Json.text("InvalidScope");
        case REQUEST_NOT_SUPPORTED -> Json.text("RequestNotSupported");
        case REQUEST_URI_NOT_SUPPORTED -> Json.text("RequestUriNotSupported");
      },
      stored -> switch (stored.asText()) {
        case "InvalidRequest" -> RedirectError.INVALID_REQUEST;
        case "LoginRequired" -> RedirectError.LOGIN_REQUIRED;
        case "AccountSelectionRequired" -> RedirectError.ACCOUNT_SELECTION_REQUIRED;
        case "ConsentRequired" -> RedirectError.CONSENT_REQUIRED;
        case "AccessDenied" -> RedirectError.ACCESS_DENIED;
        case "UnsupportedResponseType" -> RedirectError.UNSUPPORTED_RESPONSE_TYPE;
        case "InvalidScope" -> RedirectError.INVALID_SCOPE;
        case "RequestNotSupported" -> RedirectError.REQUEST_NOT_SUPPORTED;
        case "RequestUriNotSupported" -> RedirectError.REQUEST_URI_NOT_SUPPORTED;
        default -> throw new StoredValueException("列挙にない値です");
      }
    );

  static final Codec<NoRedirectReason> NO_REDIRECT_REASON =
    Codec.of(
      value -> switch (value) {
        case UNKNOWN_CLIENT -> Json.text("UnknownClient");
        case MISMATCHED_REDIRECT_URI -> Json.text("MismatchedRedirectUri");
      },
      stored -> switch (stored.asText()) {
        case "UnknownClient" -> NoRedirectReason.UNKNOWN_CLIENT;
        case "MismatchedRedirectUri" -> NoRedirectReason.MISMATCHED_REDIRECT_URI;
        default -> throw new StoredValueException("列挙にない値です");
      }
    );

  static final Codec<Failure> FAILURE =
    Codec.of(
      value -> switch (value) {
        case Failure.Redirected(var payload) -> Json.items(Json.text("Redirected"), REDIRECT_ERROR.encode(payload));
        case Failure.NotRedirected(var payload) -> Json.items(Json.text("NotRedirected"), NO_REDIRECT_REASON.encode(payload));
      },
      stored -> switch (stored.item(0).asText()) {
        case "Redirected" -> new Failure.Redirected(REDIRECT_ERROR.decode(stored.item(1)));
        case "NotRedirected" -> new Failure.NotRedirected(NO_REDIRECT_REASON.decode(stored.item(1)));
        default -> throw new StoredValueException("宣言していない構成子です");
      }
    );

  static final Codec<RequestState> REQUEST_STATE =
    Codec.of(
      value -> switch (value) {
        case RequestState.Pending(var payload) -> Json.items(Json.text("Pending"), PENDING_STATE.encode(payload));
        case RequestState.Issued(var payload) -> Json.items(Json.text("Issued"), CODE_ID.encode(payload));
        case RequestState.Failed(var payload) -> Json.items(Json.text("Failed"), FAILURE.encode(payload));
      },
      stored -> switch (stored.item(0).asText()) {
        case "Pending" -> new RequestState.Pending(PENDING_STATE.decode(stored.item(1)));
        case "Issued" -> new RequestState.Issued(CODE_ID.decode(stored.item(1)));
        case "Failed" -> new RequestState.Failed(FAILURE.decode(stored.item(1)));
        default -> throw new StoredValueException("宣言していない構成子です");
      }
    );

  static final Codec<AuthRequest> AUTH_REQUEST =
    Codec.of(
      value -> Json.fields(
        Json.field("browser", BROWSER_ID.encode(value.browser())),
        Json.field("client", CLIENT_ID.encode(value.client())),
        Json.field("redirectUri", REDIRECT_URI.encode(value.redirectUri())),
        Json.field("scopes", Codec.set(SCOPE_TOKEN).encode(value.scopes())),
        Json.field("prompts", Codec.set(PROMPT).encode(value.prompts())),
        Json.field("maxAge", Codec.option(DURATION).encode(value.maxAge())),
        Json.field("idTokenHint", Codec.option(ACCOUNT_ID).encode(value.idTokenHint())),
        Json.field("codeChallenge", Codec.option(CODE_CHALLENGE).encode(value.codeChallenge())),
        Json.field("nonce", Codec.option(NONCE).encode(value.nonce())),
        Json.field("clientState", Codec.option(CLIENT_STATE).encode(value.clientState())),
        Json.field("state", REQUEST_STATE.encode(value.state()))
      ),
      stored -> new AuthRequest(
        BROWSER_ID.decode(stored.field("browser")),
        CLIENT_ID.decode(stored.field("client")),
        REDIRECT_URI.decode(stored.field("redirectUri")),
        Codec.set(SCOPE_TOKEN).decode(stored.field("scopes")),
        Codec.set(PROMPT).decode(stored.field("prompts")),
        Codec.option(DURATION).decode(stored.field("maxAge")),
        Codec.option(ACCOUNT_ID).decode(stored.field("idTokenHint")),
        Codec.option(CODE_CHALLENGE).decode(stored.field("codeChallenge")),
        Codec.option(NONCE).decode(stored.field("nonce")),
        Codec.option(CLIENT_STATE).decode(stored.field("clientState")),
        REQUEST_STATE.decode(stored.field("state"))
      )
    );

  static final Codec<TokenId> TOKEN_ID =
    Codec.text(TokenId::of, TokenId::value);

  static final Codec<CodeState> CODE_STATE =
    Codec.of(
      value -> switch (value) {
        case CodeState.Issued() -> Json.items(Json.text("Issued"));
        case CodeState.Used(var payload) -> Json.items(Json.text("Used"), TOKEN_ID.encode(payload));
      },
      stored -> switch (stored.item(0).asText()) {
        case "Issued" -> new CodeState.Issued();
        case "Used" -> new CodeState.Used(TOKEN_ID.decode(stored.item(1)));
        default -> throw new StoredValueException("宣言していない構成子です");
      }
    );

  static final Codec<Code> CODE =
    Codec.of(
      value -> Json.fields(
        Json.field("account", ACCOUNT_ID.encode(value.account())),
        Json.field("client", CLIENT_ID.encode(value.client())),
        Json.field("redirectUri", REDIRECT_URI.encode(value.redirectUri())),
        Json.field("codeChallenge", Codec.option(CODE_CHALLENGE).encode(value.codeChallenge())),
        Json.field("nonce", Codec.option(NONCE).encode(value.nonce())),
        Json.field("scopes", Codec.set(SCOPE_TOKEN).encode(value.scopes())),
        Json.field("authTime", Codec.integer().encode(value.authTime())),
        Json.field("expiresAt", Codec.integer().encode(value.expiresAt())),
        Json.field("state", CODE_STATE.encode(value.state()))
      ),
      stored -> new Code(
        ACCOUNT_ID.decode(stored.field("account")),
        CLIENT_ID.decode(stored.field("client")),
        REDIRECT_URI.decode(stored.field("redirectUri")),
        Codec.option(CODE_CHALLENGE).decode(stored.field("codeChallenge")),
        Codec.option(NONCE).decode(stored.field("nonce")),
        Codec.set(SCOPE_TOKEN).decode(stored.field("scopes")),
        Codec.integer().decode(stored.field("authTime")),
        Codec.integer().decode(stored.field("expiresAt")),
        CODE_STATE.decode(stored.field("state"))
      )
    );

  static final Codec<ServerUri> SERVER_URI =
    Codec.text(ServerUri::of, ServerUri::value);

  static final Codec<IdTokenClaims> ID_TOKEN_CLAIMS =
    Codec.of(
      value -> Json.fields(
        Json.field("issuer", SERVER_URI.encode(value.issuer())),
        Json.field("subject", ACCOUNT_ID.encode(value.subject())),
        Json.field("audience", CLIENT_ID.encode(value.audience())),
        Json.field("expiresAt", Codec.integer().encode(value.expiresAt())),
        Json.field("issuedAt", Codec.integer().encode(value.issuedAt())),
        Json.field("authTime", Codec.integer().encode(value.authTime())),
        Json.field("nonce", Codec.option(NONCE).encode(value.nonce()))
      ),
      stored -> new IdTokenClaims(
        SERVER_URI.decode(stored.field("issuer")),
        ACCOUNT_ID.decode(stored.field("subject")),
        CLIENT_ID.decode(stored.field("audience")),
        Codec.integer().decode(stored.field("expiresAt")),
        Codec.integer().decode(stored.field("issuedAt")),
        Codec.integer().decode(stored.field("authTime")),
        Codec.option(NONCE).decode(stored.field("nonce"))
      )
    );

  static final Codec<TokenState> TOKEN_STATE =
    Codec.of(
      value -> switch (value) {
        case TokenState.Active() -> Json.items(Json.text("Active"));
        case TokenState.Revoked() -> Json.items(Json.text("Revoked"));
      },
      stored -> switch (stored.item(0).asText()) {
        case "Active" -> new TokenState.Active();
        case "Revoked" -> new TokenState.Revoked();
        default -> throw new StoredValueException("宣言していない構成子です");
      }
    );

  static final Codec<Token> TOKEN =
    Codec.of(
      value -> Json.fields(
        Json.field("code", CODE_ID.encode(value.code())),
        Json.field("account", ACCOUNT_ID.encode(value.account())),
        Json.field("client", CLIENT_ID.encode(value.client())),
        Json.field("scopes", Codec.set(SCOPE_TOKEN).encode(value.scopes())),
        Json.field("expiresAt", Codec.integer().encode(value.expiresAt())),
        Json.field("idToken", ID_TOKEN_CLAIMS.encode(value.idToken())),
        Json.field("state", TOKEN_STATE.encode(value.state()))
      ),
      stored -> new Token(
        CODE_ID.decode(stored.field("code")),
        ACCOUNT_ID.decode(stored.field("account")),
        CLIENT_ID.decode(stored.field("client")),
        Codec.set(SCOPE_TOKEN).decode(stored.field("scopes")),
        Codec.integer().decode(stored.field("expiresAt")),
        ID_TOKEN_CLAIMS.decode(stored.field("idToken")),
        TOKEN_STATE.decode(stored.field("state"))
      )
    );

  private StateCodecs() {}
}
