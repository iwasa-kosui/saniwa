// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Let;
import saniwa.runtime.Option;
import saniwa.runtime.Result;
import saniwa.runtime.Setting;
import saniwa.runtime.Valid;
import saniwa.runtime.ValueList;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;

/**
 * session の OpenID Provider の規則と状態遷移。
 *
 * <p>検査用の履歴だけに使う関数は含まない: doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf
 *
 * <p>環境が起こすので含まないアクション: tick
 */
public final class SessionProvider {
  /** session/redirect-uri/loopback-hosts: ループバックのホストは 127.0.0.1、[::1]、localhost とする */
  public static final ValueSet<UriHost> LOOPBACK_HOSTS =
    ValueSet.of(UriHost.of("127.0.0.1"), UriHost.of("[::1]"), UriHost.of("localhost"));

  /** session/request/initial-state: リクエストの開始時は操作も選択も無い状態とする */
  public static final PendingState INITIAL_PENDING =
    new PendingState(Option.none(), ValueSet.of(), Option.none());

  /** session/support/response-types: 対応する response_type を code だけとする */
  public static final ValueSet<ResponseTypeParam> SUPPORTED_RESPONSE_TYPES =
    ValueSet.of(ResponseTypeParam.of("code"));

  /** session/support/challenge-methods: 対応する code_challenge_method を S256 だけとし、メタデータで公開する */
  public static final ValueSet<ChallengeMethodParam> SUPPORTED_CHALLENGE_METHODS =
    ValueSet.of(ChallengeMethodParam.of("S256"));

  /** session/support/scopes: 対応する scope を openid、profile、email、address、phone とし、メタデータで公開する */
  public static final ValueSet<Scope> SUPPORTED_SCOPES =
    ValueSet.of(Scope.OPENID, Scope.PROFILE, Scope.EMAIL, Scope.ADDRESS, Scope.PHONE);

  /** session/user-info/profile-claims: profile の scope で返してよいクレームを、Core が定める14個とする */
  public static final ValueSet<ClaimName> PROFILE_CLAIMS =
    ValueSet.of(
      ClaimName.of("name"),
      ClaimName.of("family_name"),
      ClaimName.of("given_name"),
      ClaimName.of("middle_name"),
      ClaimName.of("nickname"),
      ClaimName.of("preferred_username"),
      ClaimName.of("profile"),
      ClaimName.of("picture"),
      ClaimName.of("website"),
      ClaimName.of("gender"),
      ClaimName.of("birthdate"),
      ClaimName.of("zoneinfo"),
      ClaimName.of("locale"),
      ClaimName.of("updated_at")
    );

  /** session/user-info/email-claims: email の scope で返してよいクレームを、email と email_verified とする */
  public static final ValueSet<ClaimName> EMAIL_CLAIMS =
    ValueSet.of(ClaimName.of("email"), ClaimName.of("email_verified"));

  /** session/user-info/address-claims: address の scope で返してよいクレームを、address とする */
  public static final ValueSet<ClaimName> ADDRESS_CLAIMS =
    ValueSet.of(ClaimName.of("address"));

  /** session/user-info/phone-claims: phone の scope で返してよいクレームを、phone_number と phone_number_verified とする */
  public static final ValueSet<ClaimName> PHONE_CLAIMS =
    ValueSet.of(ClaimName.of("phone_number"), ClaimName.of("phone_number_verified"));

  /** session/user-info/subject-claim: scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する */
  public static final ValueSet<ClaimName> SUBJECT_CLAIMS =
    ValueSet.of(ClaimName.of("sub"));

  /** session/user-info/id-token-claims: ID Token に含めるクレームの名前を、メタデータで公開する */
  public static final ValueSet<ClaimName> ID_TOKEN_CLAIM_NAMES =
    ValueSet.of(
      ClaimName.of("iss"),
      ClaimName.of("sub"),
      ClaimName.of("aud"),
      ClaimName.of("exp"),
      ClaimName.of("iat"),
      ClaimName.of("auth_time"),
      ClaimName.of("nonce")
    );

  /** session/http/redirect-status: 認可応答のリダイレクトには HTTP 303 を使う */
  public static final long REDIRECT_STATUS =
    303L;

  /** session/http/success-status: 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う */
  public static final long SUCCESS_STATUS =
    200L;

  /** session/http/bad-request-status: リダイレクトできない認可リクエストと、トークンエンドポイントのエラーには HTTP 400 を使う */
  public static final long BAD_REQUEST_STATUS =
    400L;

  /** session/http/unauthorized-status: クライアントの認証の失敗には HTTP 401 を使う */
  public static final long UNAUTHORIZED_STATUS =
    401L;

  /** session/http/server-error-status: 組み込む側の不具合で応答を作れない UserInfo のリクエストには HTTP 500 を使う */
  public static final long SERVER_ERROR_STATUS =
    500L;

  /** session/http/client-challenge: 401 の応答に、Basic の WWW-Authenticate を付ける */
  public static final HeaderValue CLIENT_CHALLENGE =
    HeaderValue.of("Basic realm=\"op\", charset=\"UTF-8\"");

  /** session/http/no-store: トークンエンドポイントの応答をキャッシュさせない */
  public static final HeaderValue NO_STORE =
    HeaderValue.of("no-store");

  /** session/http/no-cache: トークンエンドポイントの応答に、HTTP/1.0 のためのキャッシュの禁止も付ける */
  public static final HeaderValue NO_CACHE =
    HeaderValue.of("no-cache");

  /** session/http/token-type: アクセストークンの種類を Bearer とする */
  public static final HeaderValue BEARER =
    HeaderValue.of("Bearer");

  /** session/support/grant-types: 対応する grant_type を authorization_code だけとする */
  public static final ValueSet<GrantTypeParam> SUPPORTED_GRANT_TYPES =
    ValueSet.of(GrantTypeParam.of("authorization_code"));

  /** session/support/signing-algorithms: ID Token の署名のアルゴリズムを RS256 だけとする */
  public static final ValueSet<MetadataValue> SIGNING_ALGORITHMS =
    ValueSet.of(MetadataValue.of("RS256"));

  /** session/support/iss-parameter: 認可応答の iss への対応を、メタデータで示す */
  public static final boolean ISS_IN_RESPONSE_SUPPORTED =
    true;

  /** session/support/request-object: request と request_uri に対応しないことを、メタデータで明示する */
  public static final boolean REQUEST_OBJECT_SUPPORTED =
    false;

  /** session/client-document/maximum-bytes: クライアントのメタデータ文書として読み取る上限を5120バイトとする */
  public static final long MAX_DOCUMENT_BYTES =
    5120L;

  /** session/client-document/shared-secret-methods: 共有の秘密を使う認証の方式は、client_secret_basic、client_secret_post、client_secret_jwt とする */
  public static final ValueSet<DocumentAuthMethod> SHARED_SECRET_METHODS =
    ValueSet.of(
      DocumentAuthMethod.of("client_secret_basic"),
      DocumentAuthMethod.of("client_secret_post"),
      DocumentAuthMethod.of("client_secret_jwt")
    );

  /** session/client-document/supported-grant-types: 文書の grant_types のうち対応する値は、トークンエンドポイントが対応する grant_type と同じとする */
  public static final ValueSet<DocumentGrantType> DOCUMENT_GRANT_TYPES =
    ValueSet.of(DocumentGrantType.of("authorization_code"));

  /** session/client-document/supported-response-types: 文書の response_types のうち対応する値は、認可リクエストで対応する response_type と同じとする */
  public static final ValueSet<DocumentResponseType> DOCUMENT_RESPONSE_TYPES =
    ValueSet.of(DocumentResponseType.of("code"));

  private final Externs externs;
  private final Config config;

  /** 設定値が条件に反すれば、設定の名前を示す例外を投げる。 */
  public SessionProvider(Externs externs, Config config) {
    this.externs = Objects.requireNonNull(externs, "externs");
    this.config = Objects.requireNonNull(config, "config");
    Setting.require("codeLifetime", codeLifetimeAllowed(config.codeLifetime()));
    Setting.require("accessTokenLifetime", accessTokenLifetimeAllowed(config.accessTokenLifetime()));
    Setting.require("requestLifetime", requestLifetimeAllowed(config.requestLifetime()));
    Setting.require("requestCookieLimit", requestCookieLimitAllowed(config.requestCookieLimit()));
    Setting.require("registeredClients", registeredClientsAllowed(config.registeredClients()));
    Setting.require("documentClientScopes", documentClientScopesAllowed(config.documentClientScopes()));
    Setting.require("issuer", issuerAllowed(config.issuer()));
    Setting.require("idTokenLifetime", idTokenLifetimeAllowed(config.idTokenLifetime()));
    Setting.require("endpoints", endpointsAllowed(config.endpoints()));
  }

  /** S256 の code_challenge を code_verifier から計算する */
  public CodeChallenge s256Challenge(CodeVerifier verifier) {
    Valid.all(verifier);
    return base64url(sha256(asciiBytes(verifier)));
  }

  /** 設定で渡す認可リクエストの有効期間が、許す範囲にあるか判定する */
  public boolean requestLifetimeAllowed(Duration lifetime) {
    Valid.all(lifetime);
    // session/config/request-lifetime: 認可リクエストの有効期間は、1秒以上86400秒以下とする
    return lifetime.seconds() > 0L && lifetime.seconds() <= 86400L;
  }

  /** 認可リクエストの期限を、開始時刻に設定の有効期間を足して求める */
  public long requestExpiryAt(long startedAt) {
    Valid.all(startedAt);
    return Ints.add(startedAt, config.requestLifetime().seconds());
  }

  /** 認可コードから、保存に使う識別子を求める */
  public CodeId codeIdOf(AuthorizationCode code) {
    Valid.all(code);
    return digestCode(code);
  }

  /** アクセストークンから、保存に使う識別子を求める */
  public TokenId tokenIdOf(AccessToken token) {
    Valid.all(token);
    return digestToken(token);
  }

  /** Cookie の値から、ブラウザの識別子を求める */
  public BrowserId browserIdOf(BrowserSecret secret) {
    Valid.all(secret);
    return digestBrowser(secret);
  }

  /** 認可リクエストごとの Cookie の値から、照合に使う識別子を求める */
  public RequestBindingId requestBindingOf(RequestSecret secret) {
    Valid.all(secret);
    return digestRequest(secret);
  }

  /** client_secret から、登録に使うダイジェストを求める */
  public SecretDigest secretDigestOf(ClientSecret secret) {
    Valid.all(secret);
    return digestClientSecret(secret);
  }

  /** redirect_uri が文字列として完全一致するか判定する */
  public boolean uriExactMatch(RedirectUri left, RedirectUri right) {
    Valid.all(left, right);
    // session/redirect-uri/exact-match: redirect_uri は文字列として完全に一致する
    return left.equals(right);
  }

  /** redirect_uri を部品に分ける。解釈できなければ失敗を返す */
  public Result<UriParts, UriError> parseRedirectUri(RedirectUri uri) {
    Valid.all(uri);
    // session/redirect-uri/interpretation: 解釈できない redirect_uri は、失敗として返す
    return switch (interpretUri(uri)) {
      case Result.Ok(var parts) -> Result.ok(parts);
      case Result.Err(var failure) -> Result.err(failure);
    };
  }

  /** スキームをピリオドで区切った要素の数を返す */
  public long schemeLabelCount(UriScheme scheme) {
    Valid.all(scheme);
    return ValueList.<SchemeLabel>split(scheme.value(), ".", SchemeLabel::fromSplit).<Long>fold(
      0L,
      (count, label) -> Ints.add(count, 1L)
    );
  }

  /** ホストをピリオドで区切った最後の要素が localhost か判定する */
  public boolean isLocalhostName(UriHost host) {
    Valid.all(host);
    return ValueList.<HostLabel>split(host.value(), ".", HostLabel::fromSplit).<Boolean>fold(
      false,
      (found, label) -> /* session/redirect-uri/localhost-name */ label.equals(HostLabel.of("localhost"))
    );
  }

  /** ホストの1つの要素が、0 から 9 の数字を含むか判定する */
  public boolean hasDigit(HostLabel label) {
    Valid.all(label);
    // session/redirect-uri/digit-in-label: 要素を 0 から 9 のどれかで区切ると、2つ以上に分かれる
    return ValueList.<HostLabel>split(label.value(), "0", HostLabel::fromSplit).<Long>fold(
      0L,
      (count, piece) -> Ints.add(count, 1L)
    )
      > 1L
      || ValueList.<HostLabel>split(label.value(), "1", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "2", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "3", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "4", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "5", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "6", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "7", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "8", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L
      || ValueList.<HostLabel>split(label.value(), "9", HostLabel::fromSplit).<Long>fold(
        0L,
        (count, piece) -> Ints.add(count, 1L)
      )
        > 1L;
  }

  /** ホストが IP アドレスを表すか判定する。コロンを含むホストは IPv6 の表記、最後の要素が数字を含み xn-- を含まないホストは IPv4 の表記とみなす。0x7f.1 や 2130706433 のような別表記も含む */
  public boolean isAddressHost(UriHost host) {
    Valid.all(host);
    // session/redirect-uri/address-host: ホストがコロンを含むか、最後の要素が数字を含み xn-- を含まなければ、IP アドレスとみなす
    return ValueList.<HostLabel>split(host.value(), ":", HostLabel::fromSplit).<Long>fold(
      0L,
      (count, part) -> Ints.add(count, 1L)
    )
      > 1L
      || ValueList.<HostLabel>split(host.value(), ".", HostLabel::fromSplit).<Boolean>fold(
        false,
        (found, label) -> hasDigit(label)
          && ValueList.<HostLabel>split(label.value(), "xn--", HostLabel::fromSplit).<Long>fold(
            0L,
            (count, piece) -> Ints.add(count, 1L)
          )
            == 1L
      );
  }

  /** 登録内容の application_type を返す。省略されていれば web とする */
  public ApplicationType effectiveApplicationType(Option<ApplicationType> declared) {
    Valid.all(declared);
    return switch (declared) {
      case Option.Some(var declaredType) -> declaredType;
      // session/registration/application-type-default: application_type が省略されていれば web とする
      case Option.None() -> ApplicationType.WEB;
    };
  }

  /** redirect_uri のスキームが http で、ホストがループバックのホストか判定する */
  public boolean isHttpLoopbackUri(RedirectUri uri) {
    Valid.all(uri);
    return switch (parseRedirectUri(uri)) {
      // session/redirect-uri/http-loopback: redirect_uri のスキームが http で、ホストが、ループバックのホストである
      case Result.Ok(var parts) -> parts.scheme().equals(UriScheme.of("http")) && LOOPBACK_HOSTS.contains(parts.host());
      // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
      case Result.Err(var ignored) -> false;
    };
  }

  /** 2つの URI の部品が、ポート以外すべて一致し、どちらも userinfo とフラグメントを含まないか判定する */
  public boolean uriPartsEqualExceptPort(UriParts left, UriParts right) {
    Valid.all(left, right);
    // session/redirect-uri/equal-except-port: ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない
    return left.scheme().equals(right.scheme()) && left.hasAuthority() == right.hasAuthority()
      && left.host().equals(right.host())
      && left.path().equals(right.path())
      && left.query().equals(right.query())
      && left.userinfo().equals(Option.<UriUserinfo>none())
      && right.userinfo().equals(Option.<UriUserinfo>none())
      && left.fragment().equals(Option.<UriFragment>none())
      && right.fragment().equals(Option.<UriFragment>none());
  }

  /** 2つの redirect_uri が、ポート以外の元の文字列として一致するか判定する。どちらかが解釈できなければ一致としない */
  public boolean redirectUriEqualExceptPort(RedirectUri left, RedirectUri right) {
    Valid.all(left, right);
    return switch (parseRedirectUri(left)) {
      case Result.Ok(var leftParts) -> switch (parseRedirectUri(right)) {
        case Result.Ok(var rightParts) -> uriPartsEqualExceptPort(leftParts, rightParts);
        // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
        case Result.Err(var ignored) -> false;
      };
      // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
      case Result.Err(var ignored) -> false;
    };
  }

  /** 認可リクエストの redirect_uri が、登録済みの redirect_uri に一致するか判定する。登録済みの値との完全一致か、ネイティブクライアントの http のループバックでポートだけが異なる場合に一致とする */
  public boolean redirectUriMatches(ApplicationType applicationType, RedirectUri registered, RedirectUri requested) {
    Valid.all(applicationType, registered, requested);
    return uriExactMatch(registered, requested)
      || /* session/redirect-uri/loopback-port-exception */ (applicationType == ApplicationType.NATIVE
        && isHttpLoopbackUri(registered)
        && isHttpLoopbackUri(requested)
        && redirectUriEqualExceptPort(registered, requested));
  }

  /** 違反、警告、評価できない規則の3つの集合を、それぞれ和集合にする */
  public RegistrationFindings mergeFindings(RegistrationFindings left, RegistrationFindings right) {
    Valid.all(left, right);
    return new RegistrationFindings(
      left.violations().union(right.violations()),
      left.warnings().union(right.warnings()),
      left.unevaluated().union(right.unevaluated())
    );
  }

  /** クライアントの種別を踏まえ、登録する1つの redirect_uri が反する規則を、違反と警告と評価できない規則に分けて集める */
  public RegistrationFindings redirectUriFindings(ApplicationType applicationType, RedirectUri uri) {
    Valid.all(applicationType, uri);
    // session/registration/uri-interpretable: redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
    return switch (parseRedirectUri(uri)) {
      case Result.Ok(var parts) -> new RegistrationFindings(
        (/* session/registration/no-fragment */ parts.fragment().equals(Option.<UriFragment>none())
          ? ValueSet.<RegistrationRule>of()
          : ValueSet.<RegistrationRule>of(RegistrationRule.NO_FRAGMENT)).union(
          /* session/registration/no-userinfo */ parts.userinfo().equals(Option.<UriUserinfo>none())
            ? ValueSet.of()
            : ValueSet.of(RegistrationRule.NO_USERINFO)
        ).union(
          /* session/registration/web-no-http */ (!(applicationType == ApplicationType.WEB)
            || !parts.scheme().equals(UriScheme.of("http")))
            ? ValueSet.of()
            : ValueSet.of(RegistrationRule.WEB_NO_HTTP)
        ).union(
          /* session/registration/web-no-custom-scheme */ (!(applicationType == ApplicationType.WEB)
            || parts.scheme().equals(UriScheme.of("https")) || parts.scheme().equals(UriScheme.of("http")))
            ? ValueSet.of()
            : ValueSet.of(RegistrationRule.WEB_NO_CUSTOM_SCHEME)
        ).union(
          /* session/registration/native-http-loopback-only */ (!(applicationType == ApplicationType.NATIVE)
            || !parts.scheme().equals(UriScheme.of("http")) || LOOPBACK_HOSTS.contains(parts.host()))
            ? ValueSet.of()
            : ValueSet.of(RegistrationRule.NATIVE_HTTP_LOOPBACK_ONLY)
        ).union(
          /* session/registration/native-scheme-has-period */ (!(applicationType == ApplicationType.NATIVE)
            || parts.scheme().equals(UriScheme.of("https")) || parts.scheme().equals(UriScheme.of("http"))
              || schemeLabelCount(parts.scheme()) > 1L)
            ? ValueSet.of()
            : ValueSet.of(RegistrationRule.NATIVE_SCHEME_HAS_PERIOD)
        ),
        /* session/registration/native-localhost-warned */ (!(applicationType == ApplicationType.NATIVE)
          || !isLocalhostName(parts.host()))
          ? ValueSet.of()
          : ValueSet.of(RegistrationRule.NATIVE_LOCALHOST_WARNED),
        ValueSet.of()
      );
      case Result.Err(var ignored) -> new RegistrationFindings(
        ValueSet.of(RegistrationRule.URI_INTERPRETABLE),
        ValueSet.of(),
        ValueSet.<RegistrationRule>of(RegistrationRule.NO_FRAGMENT).union(
          ValueSet.of(RegistrationRule.NO_USERINFO)
        ).union(
          /* session/registration/web-no-http */ (applicationType == ApplicationType.WEB)
            ? ValueSet.of(RegistrationRule.WEB_NO_HTTP)
            : ValueSet.of()
        ).union(
          /* session/registration/web-no-custom-scheme */ (applicationType == ApplicationType.WEB)
            ? ValueSet.of(RegistrationRule.WEB_NO_CUSTOM_SCHEME)
            : ValueSet.of()
        ).union(
          /* session/registration/native-http-loopback-only */ (applicationType == ApplicationType.NATIVE)
            ? ValueSet.of(RegistrationRule.NATIVE_HTTP_LOOPBACK_ONLY)
            : ValueSet.of()
        ).union(
          /* session/registration/native-scheme-has-period */ (applicationType == ApplicationType.NATIVE)
            ? ValueSet.of(RegistrationRule.NATIVE_SCHEME_HAS_PERIOD)
            : ValueSet.of()
        ).union(
          /* session/registration/native-localhost-warned */ (applicationType == ApplicationType.NATIVE)
            ? ValueSet.of(RegistrationRule.NATIVE_LOCALHOST_WARNED)
            : ValueSet.of()
        )
      );
    };
  }

  /** クライアントの登録内容から、反する規則を、違反と警告と評価できない規則に分けて集める。違反が空なら適合とする */
  public RegistrationFindings registrationFindings(ClientRegistration registration) {
    Valid.all(registration);
    return mergeFindings(
      new RegistrationFindings(
        (/* session/registration/scopes-openid */ registration.scopes().contains(Scope.OPENID)
          ? ValueSet.<RegistrationRule>of()
          : ValueSet.<RegistrationRule>of(RegistrationRule.SCOPES_INCLUDE_OPENID)).union(
          /* session/registration/redirect-uris-present */ (registration.redirectUris().size() > 0L)
            ? ValueSet.of()
            : ValueSet.of(RegistrationRule.REDIRECT_URIS_PRESENT)
        ).union(
          /* session/registration/native-public-client */ (!(effectiveApplicationType(registration.applicationType())
            == ApplicationType.NATIVE)
            || registration.authentication().equals(new ClientAuthentication.NoAuthentication()))
            ? ValueSet.of()
            : ValueSet.of(RegistrationRule.NATIVE_PUBLIC_CLIENT)
        ),
        ValueSet.of(),
        ValueSet.of()
      ),
      registration.redirectUris().<RegistrationFindings>fold(
        new RegistrationFindings(ValueSet.of(), ValueSet.of(), ValueSet.of()),
        (found, uri) -> mergeFindings(
          found,
          redirectUriFindings(effectiveApplicationType(registration.applicationType()), uri)
        )
      )
    );
  }

  /** 設定で渡すすべてのクライアントが、登録時の規則に適合するか判定する */
  public boolean registeredClientsAllowed(ValueMap<ClientId, ClientRegistration> clients) {
    Valid.all(clients);
    // session/config/registered-clients: 登録時の規則に反するクライアントを、設定で受け付けない
    return clients.keys().allMatch(id -> registrationFindings(clients.get(id)).violations().size() == 0L);
  }

  /** 発行者の識別子かエンドポイントの URI を部品に分ける。解釈できなければ失敗を返す */
  public Result<UriParts, UriError> parseServerUri(ServerUri uri) {
    Valid.all(uri);
    // session/server-uri/interpretation: 解釈できない発行者の識別子とエンドポイントは、失敗として返す
    return switch (interpretServerUri(uri)) {
      case Result.Ok(var parts) -> Result.ok(parts);
      case Result.Err(var failure) -> Result.err(failure);
    };
  }

  /** https の URL で、クエリもフラグメントも userinfo も含まないか判定する */
  public boolean plainHttpsUri(ServerUri uri) {
    Valid.all(uri);
    // session/server-uri/plain-https: 発行者の識別子とエンドポイントは https の URL で、クエリもフラグメントも userinfo も含まない
    return switch (parseServerUri(uri)) {
      case Result.Ok(var parts) -> parts.scheme().equals(UriScheme.of("https"))
        && parts.query().equals(Option.<UriQuery>none())
        && parts.fragment().equals(Option.<UriFragment>none())
        && parts.userinfo().equals(Option.<UriUserinfo>none());
      case Result.Err(var ignored) -> false;
    };
  }

  /** 設定で渡す発行者の識別子が、https の URL で、クエリもフラグメントも userinfo も含まないか判定する */
  public boolean issuerAllowed(ServerUri uri) {
    Valid.all(uri);
    // session/config/issuer: 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない
    return plainHttpsUri(uri);
  }

  /** 設定で渡す ID Token の有効期間が、許す範囲にあるか判定する */
  public boolean idTokenLifetimeAllowed(Duration lifetime) {
    Valid.all(lifetime);
    // session/config/id-token-lifetime: ID Token の有効期間は、1秒以上86400秒以下とする
    return lifetime.seconds() > 0L && lifetime.seconds() <= 86400L;
  }

  /** 認証リクエストの nonce を、変えずに ID Token の nonce とする */
  public Option<Nonce> nonceClaimOf(Code code) {
    Valid.all(code);
    return switch (code.nonce()) {
      // session/id-token/nonce: 認証リクエストに nonce があれば、同じ値を ID Token に含める
      case Option.Some(var value) -> Option.some(value);
      case Option.None() -> Option.none();
    };
  }

  /** 認証の時刻から、ID Token の acr を決める。設定の時刻より後の認証にだけ、設定の値を返す */
  public Option<AcrValue> acrOf(long authTime) {
    Valid.all(authTime);
    return switch (config.authenticationContext()) {
      case Option.Some(var context) -> {
        // session/id-token/acr-after-switch: 認証の時刻が設定の時刻より後の場合だけ、設定の値を acr にする
        if (authTime > context.satisfiedByLoginsAfter()) {
          yield Option.some(context.value());
        }
        yield Option.none();
      }
      // session/id-token/acr-unconfigured: 認証の水準を設定していなければ、acr を返さない
      case Option.None() -> Option.none();
    };
  }

  /** 交換するコードと現在時刻から、ID Token の内容を作る */
  public IdTokenClaims idTokenClaimsOf(Code code, long now) {
    Valid.all(code, now);
    return new IdTokenClaims(
      config.issuer(),
      code.account(),
      code.client(),
      Ints.add(now, config.idTokenLifetime().seconds()),
      now,
      code.authTime(),
      nonceClaimOf(code),
      acrOf(code.authTime())
    );
  }

  /** client_id を URL として部品に分ける。解釈できなければ失敗を返す */
  public Result<UriParts, UriError> parseClientIdentifier(ClientId client) {
    Valid.all(client);
    // session/client-identifier/interpretation: URL として解釈できない client_id は、失敗として返す
    return switch (interpretClientIdentifier(client)) {
      case Result.Ok(var parts) -> Result.ok(parts);
      case Result.Err(var failure) -> Result.err(failure);
    };
  }

  /** パスを / で区切った要素に、. か .. を表すものがあるか判定する。ドットを %2e か %2E で書いた要素も対象にする */
  public boolean hasDotSegment(UriPath path) {
    Valid.all(path);
    return ValueList.<PathSegment>split(path.value(), "/", PathSegment::fromSplit).<Boolean>fold(
      false,
      (found, segment) -> found
        || /* session/client-identifier/dot-segment */ ValueSet.<PathSegment>of(
          PathSegment.of("."),
          PathSegment.of("%2e"),
          PathSegment.of("%2E"),
          PathSegment.of(".."),
          PathSegment.of(".%2e"),
          PathSegment.of(".%2E"),
          PathSegment.of("%2e."),
          PathSegment.of("%2e%2e"),
          PathSegment.of("%2e%2E"),
          PathSegment.of("%2E."),
          PathSegment.of("%2E%2e"),
          PathSegment.of("%2E%2E")
        ).contains(segment)
    );
  }

  /** client_id の部品が、発行者の識別子の部品と異なるか判定する。部品は元の文字列の部分文字列なので、部品がすべて等しければ文字列も等しい */
  public boolean differsFromIssuer(UriParts parts) {
    Valid.all(parts);
    // session/client-identifier/not-issuer: client_id は、自分の発行者の識別子と異なる
    return switch (parseServerUri(config.issuer())) {
      case Result.Ok(var issuerParts) -> !parts.equals(issuerParts);
      case Result.Err(var ignored) -> false;
    };
  }

  /** client_id の URL の部品が、クライアントのメタデータ文書の URL の条件をすべて満たすか判定する */
  public boolean clientIdentifierPartsAllowed(UriParts parts) {
    Valid.all(parts);
    return /* session/client-identifier/https */ parts.scheme().equals(UriScheme.of("https"))
      && /* session/client-identifier/no-userinfo */ parts.userinfo().equals(Option.<UriUserinfo>none())
      && /* session/client-identifier/path */ (!ValueSet.<UriPath>of(UriPath.of(""), UriPath.of("/")).contains(
        parts.path()
      ))
      && !hasDotSegment(parts.path())
      && /* session/client-identifier/no-query */ parts.query().equals(Option.<UriQuery>none())
      && /* session/client-identifier/no-fragment */ parts.fragment().equals(Option.<UriFragment>none())
      && differsFromIssuer(parts);
  }

  /** client_id が、クライアントのメタデータ文書の URL として正しいか判定する。外側の層は、リクエストの client_id を正規化せずに渡す。この規則は、client_id が登録済みかどうかと、文書による登録を使う設定かどうかを判定しない。このため、外側の層は、この規則の結果だけで文書を取得せず、usesMetadataDocument の結果で決める。この規則は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレス (RFC 6890) には接続しない。ホストが IP アドレスの client_id でも、同じ確認を行う。この規則は、client_id を saniwa 自身の発行者の識別子とだけ比べる。外側の層は、信頼するほかの認可サーバーかリソースサーバーの識別子と、文字列として等しい client_id の文書を使わない */
  public boolean isClientIdentifierUrl(ClientId client) {
    Valid.all(client);
    return switch (parseClientIdentifier(client)) {
      // session/client-identifier/parts: 解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない
      case Result.Ok(var parts) -> clientIdentifierPartsAllowed(parts);
      // session/client-identifier/uninterpretable: URL として解釈できない client_id は、クライアントのメタデータ文書の URL ではない
      case Result.Err(var ignored) -> false;
    };
  }

  /** クライアントのメタデータ文書による登録を使う設定か判定する */
  public boolean clientDocumentsEnabled() {
    // session/client-document/enabled: 設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す
    return config.clientIdMetadataDocuments() == ClientIdMetadataDocuments.ENABLED;
  }

  /** クライアントのメタデータ文書で登録内容を決める client_id か判定する。設定 clientIdMetadataDocuments が Enabled で、client_id が登録済みでなく、client_id が文書の URL として正しいときだけ、真を返す。外側の層は、認可リクエストの client_id でこの規則を呼び、真のときだけ、client_id の文字列を変えずに取得先の URL として、文書を取得する。外側の層は、受け取った応答を、認可の開始の操作の document に渡す。この規則が偽のときと、応答を受け取れなかったときは、document に None を渡す。外側の層は、コードの交換では文書を取得しない。取得するときに外側の層が守る条件は、isClientIdentifierUrl、documentReadLimit、documentRegistration の説明に従う */
  public boolean usesMetadataDocument(ClientId client) {
    Valid.all(client);
    return clientDocumentsEnabled()
      && /* session/client-document/not-registered */ (!config.registeredClients().containsKey(client))
      && isClientIdentifierUrl(client);
  }

  /** client_id と redirect_uri の部品から、文書で登録したクライアントの画面に表示する値を作る */
  public ClientPresentation presentationOf(UriParts clientParts, UriParts redirectParts) {
    Valid.all(clientParts, redirectParts);
    return new ClientPresentation(
      clientParts.host(),
      clientParts.port(),
      redirectParts.host(),
      redirectParts.port(),
      redirectParts.scheme(),
      /* session/client-document/non-https-destination */ (!redirectParts.scheme().equals(UriScheme.of("https")))
        || /* session/client-document/loopback-destination */ (LOOPBACK_HOSTS.contains(redirectParts.host())
          || isLocalhostName(redirectParts.host()))
    );
  }

  /** 文書で登録するクライアントについて、画面に表示する値を返す。host と port は client_id のホスト名とポートである。redirectHost、redirectPort、redirectScheme は redirect_uri のホスト名、ポート、スキームである。port と redirectPort は、URL に書かれたポートを持ち、URL にポートが書かれていなければ None になる。mayReachLocalApp は、redirect_uri が利用者の端末のアプリに届く可能性があるときに真になる。https 以外のスキームと、ループバックのホストが該当する。名前を解決した結果は調べない。登録済みのクライアントには None を返す。redirect_uri には、受け付けた認可リクエストの値を渡す。組み込むアプリケーションは host を表示する。port が Some なら、組み込むアプリケーションはポートも表示する。redirectPort が Some なら、組み込むアプリケーションは redirect_uri のポートも表示する。mayReachLocalApp が真なら、組み込むアプリケーションは、利用者の端末のアプリに認可コードを送る可能性があることを警告する。組み込むアプリケーションは、発行の完了の要求で確認の画面を表示する場合も、同じように表示する */
  public Option<ClientPresentation> clientPresentation(ClientId client, RedirectUri redirectUri) {
    Valid.all(client, redirectUri);
    // session/client-document/presented: 文書で登録するクライアントには、client_id のホスト名とポートと、redirect_uri のホスト名、ポート、スキームを、画面に渡す
    if (usesMetadataDocument(client)) {
      // session/client-document/presented-parts: 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
      return switch (parseClientIdentifier(client)) {
        // session/client-document/presented-parts: 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
        case Result.Ok(var clientParts) -> switch (parseRedirectUri(redirectUri)) {
          case Result.Ok(var redirectParts) -> Option.some(presentationOf(clientParts, redirectParts));
          case Result.Err(var ignored) -> Option.none();
        };
        case Result.Err(var ignored) -> Option.none();
      };
    }
    return Option.none();
  }

  /** クライアントのメタデータ文書として読み取る上限のバイト数を返す。外側の層は、本文がこの大きさを超えたら読み取りを打ち切り、documentRegistration の document に None を渡す */
  public long documentReadLimit() {
    return MAX_DOCUMENT_BYTES;
  }

  /** 取得した応答から、検証する文書を取り出す。状態コードが 200 でないか、外側の層が文書を読み取れなかったら、失敗を返す */
  public Result<ClientDocument, DocumentFailure> readDocument(DocumentResponse response) {
    Valid.all(response);
    // session/client-document/status: 文書の応答の状態コードは 200 である
    if (response.status() == 200L) {
      return switch (response.document()) {
        case Option.Some(var document) -> Result.ok(document);
        // session/client-document/readable: 外側の層が読み取れなかった文書は、受け入れない
        case Option.None() -> Result.err(new DocumentFailure.UnreadableDocument());
      };
    }
    return Result.err(new DocumentFailure.UnexpectedStatus());
  }

  /** 文書の応答の状態コードが、再試行で成功する場合がある一時的な失敗を示すか判定する */
  public boolean isTemporaryDocumentStatus(long status) {
    Valid.all(status);
    // session/client-document/temporary-status: 文書の応答の状態コードが 408、429、500から599のいずれかなら、一時的な失敗とする
    return status == 408L || status == 429L || (status >= 500L && status <= 599L);
  }

  /** 文書の client_id が、リクエストの client_id と文字列として一致しなければ、失敗の理由を返す */
  public Option<DocumentFailure> documentIdentityFailure(ClientId client, ClientDocument document) {
    Valid.all(client, document);
    // session/client-document/client-id: 文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する
    if (document.clientId().equals(Option.<ClientId>some(client))) {
      return Option.none();
    }
    return Option.some(new DocumentFailure.ClientIdMismatch());
  }

  /** 文書が共有の秘密か秘密鍵を含むか、jwks と jwks_uri をどちらも含めば、失敗の理由を返す */
  public Option<DocumentFailure> documentCredentialFailure(ValueSet<DocumentCredential> credentials) {
    Valid.all(credentials);
    // session/client-document/no-client-secret: 文書に client_secret か client_secret_expires_at があれば、受け入れない
    if (credentials.contains(DocumentCredential.CLIENT_SECRET)
      || credentials.contains(DocumentCredential.CLIENT_SECRET_EXPIRES_AT)) {
      return Option.some(new DocumentFailure.SharedSecretIncluded());
    }
    // session/client-document/no-private-key: 文書に秘密鍵があれば、受け入れない
    if (credentials.contains(DocumentCredential.PRIVATE_KEY)) {
      return Option.some(new DocumentFailure.PrivateKeyIncluded());
    }
    // session/client-document/one-key-source: 文書に jwks と jwks_uri がどちらもあれば、受け入れない
    if (credentials.contains(DocumentCredential.JWKS) && credentials.contains(DocumentCredential.JWKS_URI)) {
      return Option.some(new DocumentFailure.BothKeySourcesIncluded());
    }
    return Option.none();
  }

  /** 文書の token_endpoint_auth_method の値を集合にする。項目が無ければ空集合を返す */
  public ValueSet<DocumentAuthMethod> singleAuthMethod(ClientDocument document) {
    Valid.all(document);
    return switch (document.authMethod()) {
      // session/client-document/single-auth-method: token_endpoint_auth_method があれば、その値を、宣言した認証の方式として扱う
      case Option.Some(var method) -> ValueSet.of(method);
      case Option.None() -> ValueSet.of();
    };
  }

  /** 認証の方式を選ぶ候補を返す。token_endpoint_auth_methods_supported があればその値、無ければ token_endpoint_auth_method の値、どちらも無ければ none とする */
  public ValueSet<DocumentAuthMethod> declaredAuthMethods(ClientDocument document) {
    Valid.all(document);
    return switch (document.authMethods()) {
      // session/client-document/auth-methods-listed: token_endpoint_auth_methods_supported があれば、その値を候補とする
      case Option.Some(var methods) -> methods;
      case Option.None() -> {
        // session/client-document/auth-method-absent: 認証の方式を示す項目がどちらも無ければ、none だけを候補とする
        if (document.authMethod().equals(Option.<DocumentAuthMethod>none())) {
          yield ValueSet.of(DocumentAuthMethod.of("none"));
        }
        yield singleAuthMethod(document);
      }
    };
  }

  /** 認証の方式を示す項目が2つともあるとき、token_endpoint_auth_method の値が token_endpoint_auth_methods_supported に含まれるか判定する */
  public boolean singleAuthMethodListed(ClientDocument document) {
    Valid.all(document);
    // session/client-document/auth-method-listed: 認証の方式を示す項目が2つともあれば、token_endpoint_auth_method の値は token_endpoint_auth_methods_supported に含まれる
    return switch (document.authMethods()) {
      case Option.Some(var methods) -> singleAuthMethod(document).allMatch(method -> methods.contains(method));
      case Option.None() -> true;
    };
  }

  /** 文書が共有の秘密を使う認証の方式を宣言するか、2つの項目が食い違うか、none を選べなければ、失敗の理由を返す */
  public Option<DocumentFailure> documentAuthenticationFailure(ClientDocument document) {
    Valid.all(document);
    // session/client-document/no-shared-secret-method: 文書が共有の秘密を使う認証の方式を1つでも宣言すれば、受け入れない
    if (SHARED_SECRET_METHODS.anyMatch(
      method -> declaredAuthMethods(document).union(singleAuthMethod(document)).contains(method)
    )) {
      return Option.some(new DocumentFailure.SharedSecretMethod());
    }
    if (singleAuthMethodListed(document)) {
      // session/client-document/none-selectable: 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない
      if (declaredAuthMethods(document).contains(DocumentAuthMethod.of("none"))) {
        return Option.none();
      }
      return Option.some(new DocumentFailure.NoSupportedMethod());
    }
    return Option.some(new DocumentFailure.MethodNotListed());
  }

  /** 文書の grant_types を返す。項目が無ければ authorization_code だけとする */
  public ValueSet<DocumentGrantType> declaredGrantTypes(ClientDocument document) {
    Valid.all(document);
    return switch (document.grantTypes()) {
      case Option.Some(var declared) -> declared;
      // session/client-document/grant-types-default: 文書に grant_types が無ければ、authorization_code だけを使うものとする
      case Option.None() -> ValueSet.of(DocumentGrantType.of("authorization_code"));
    };
  }

  /** 文書の response_types を返す。項目が無ければ code だけとする */
  public ValueSet<DocumentResponseType> declaredResponseTypes(ClientDocument document) {
    Valid.all(document);
    return switch (document.responseTypes()) {
      case Option.Some(var declared) -> declared;
      // session/client-document/response-types-default: 文書に response_types が無ければ、code だけを使うものとする
      case Option.None() -> ValueSet.of(DocumentResponseType.of("code"));
    };
  }

  /** 文書の grant_types に、OP が対応する値があるか判定する */
  public boolean supportsDeclaredGrantType(ClientDocument document) {
    Valid.all(document);
    // session/client-document/grant-types: 文書の grant_types は、OP が対応する値を1つ以上含む
    return declaredGrantTypes(document).anyMatch(grantType -> DOCUMENT_GRANT_TYPES.contains(grantType));
  }

  /** 文書の response_types に、OP が対応する値があるか判定する */
  public boolean supportsDeclaredResponseType(ClientDocument document) {
    Valid.all(document);
    // session/client-document/response-types: 文書の response_types は、OP が対応する値を1つ以上含む
    return declaredResponseTypes(document).anyMatch(responseType -> DOCUMENT_RESPONSE_TYPES.contains(responseType));
  }

  /** 文書の grant_types か response_types に、OP が対応する値が1つも無ければ、失敗の理由を返す */
  public Option<DocumentFailure> documentFlowFailure(ClientDocument document) {
    Valid.all(document);
    if (supportsDeclaredGrantType(document)) {
      if (supportsDeclaredResponseType(document)) {
        return Option.none();
      }
      return Option.some(new DocumentFailure.NoSupportedResponseType());
    }
    return Option.some(new DocumentFailure.NoSupportedGrantType());
  }

  /** redirect_uri が https で、ホストが 127.0.0.1 と [::1] 以外の IP アドレスの表記か判定する */
  public boolean isAmbiguousAddressUri(RedirectUri uri) {
    Valid.all(uri);
    // session/client-document/redirect-address-uninterpretable: 解釈できない redirect_uri は、登録時の規則が拒否する
    return switch (parseRedirectUri(uri)) {
      // session/client-document/redirect-address: 文書の https の redirect_uri のホストは、127.0.0.1 と [::1] を除き、IP アドレスの表記でない
      case Result.Ok(var parts) -> parts.scheme().equals(UriScheme.of("https")) && isAddressHost(parts.host())
        && !LOOPBACK_HOSTS.contains(parts.host());
      case Result.Err(var ignored) -> false;
    };
  }

  /** 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記があれば、失敗の理由を返す */
  public Option<DocumentFailure> documentAddressFailure(ClientDocument document) {
    Valid.all(document);
    // session/client-document/redirect-addresses: 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記が1つでもあれば、受け入れない
    if (document.redirectUris().anyMatch(uri -> isAmbiguousAddressUri(uri))) {
      return Option.some(new DocumentFailure.AmbiguousRedirectAddress());
    }
    return Option.none();
  }

  /** 文書の client_id、秘密と鍵、認証の方式、グラントと応答の種類、redirect_uri の IP アドレスの表記を順に調べ、最初に見つけた失敗の理由を返す */
  public Option<DocumentFailure> documentFailureOf(ClientId client, ClientDocument document) {
    Valid.all(client, document);
    // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
    return switch (documentIdentityFailure(client, document)) {
      case Option.Some(var identity) -> Option.some(identity);
      // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
      case Option.None() -> switch (documentCredentialFailure(document.credentials())) {
        case Option.Some(var credential) -> Option.some(credential);
        // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
        case Option.None() -> switch (documentAuthenticationFailure(document)) {
          case Option.Some(var authentication) -> Option.some(authentication);
          // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
          case Option.None() -> switch (documentFlowFailure(document)) {
            case Option.Some(var flow) -> Option.some(flow);
            case Option.None() -> documentAddressFailure(document);
          };
        };
      };
    };
  }

  /** 文書で登録するクライアントの種別を決める。application_type があればその値、無ければ redirect_uri から決める */
  public ApplicationType documentApplicationType(ClientDocument document) {
    Valid.all(document);
    return switch (document.applicationType()) {
      case Option.Some(var declared) -> declared;
      case Option.None() -> {
        // session/client-document/application-type: 文書に application_type が無く、http のループバックの redirect_uri があれば、ネイティブクライアントとする
        if (document.redirectUris().anyMatch(uri -> isHttpLoopbackUri(uri))) {
          yield ApplicationType.NATIVE;
        }
        yield ApplicationType.WEB;
      }
    };
  }

  /** 設定で渡す、文書で登録するクライアントの scope が、openid を含むか判定する */
  public boolean documentClientScopesAllowed(ValueSet<Scope> scopes) {
    Valid.all(scopes);
    // session/config/document-client-scopes: 文書で登録するクライアントに許可する scope は openid を含む
    return scopes.contains(Scope.OPENID);
  }

  /** 文書から、公開クライアントの登録内容を作る。scope には、文書の値を使わず documentClientScopes を入れる */
  public ClientRegistration registrationOfDocument(ClientDocument document) {
    Valid.all(document);
    return new ClientRegistration(
      Option.some(documentApplicationType(document)),
      document.redirectUris(),
      new ClientAuthentication.NoAuthentication(),
      config.documentClientScopes()
    );
  }

  /** 登録内容が登録時の規則に適合すれば返す。反する規則があれば、その規則を失敗の理由に含めて返す */
  public Result<ClientRegistration, DocumentFailure> acceptedRegistration(ClientRegistration registration) {
    Valid.all(registration);
    // session/client-document/registration: 文書から作った登録内容は、登録時の規則に適合する
    if (registrationFindings(registration).violations().size() == 0L) {
      return Result.ok(registration);
    }
    return Result.err(new DocumentFailure.RegistrationRejected(registrationFindings(registration).violations()));
  }

  /** 取得したクライアントのメタデータ文書を検証し、登録内容を返す。client には、リクエストの client_id を渡す。client が isClientIdentifierUrl の条件を満たさなければ、文書の内容によらず失敗を返す。外側の層は、client_id の文字列を変えずに取得先の URL とし、リダイレクトを追従せず、受け取った状態コードを status に渡す。外側の層は、本文を JSON のオブジェクトとして読めないか、本文が documentReadLimit を超えるか、ClientDocument に写す項目の型か形式が合わなければ、document に None を渡す。形式に合わない項目を、項目が無いものとして渡してはならない。認証の方式、grant_types、response_types の値は、OP が対応しない値、長い値、ASCII でない値も、除かずにそのまま渡す。空の文字列は値の名前にならないため、形式に合わない値とする。文書に無い項目は、None か空集合で渡す。credentials には、文書にある client_secret、client_secret_expires_at、jwks、jwks_uri を、値によらずすべて入れ、jwks の鍵が秘密鍵か共通鍵の成分を含めば PrivateKey も入れる。応答を受け取れなかったときは、この規則を呼ばない。失敗の理由は、ログと調査に使い、利用者の画面に表示しない */
  public Result<ClientRegistration, DocumentFailure> documentRegistration(ClientId client, DocumentResponse response) {
    Valid.all(client, response);
    if (isClientIdentifierUrl(client)) {
      return switch (readDocument(response)) {
        case Result.Ok(var document) -> switch (documentFailureOf(client, document)) {
          case Option.Some(var failure) -> Result.err(failure);
          case Option.None() -> acceptedRegistration(registrationOfDocument(document));
        };
        case Result.Err(var unusable) -> Result.err(unusable);
      };
    }
    return Result.err(new DocumentFailure.InvalidClientIdentifier());
  }

  /** 登録済みでない client_id の登録内容を、外側の層が取得した文書から求める。文書を使わない client_id、文書が無い場合、文書の検証に失敗した場合は、リダイレクトしない失敗の理由を返す。文書の応答の状態コードが一時的な失敗を示す場合の理由は、文書が無い場合と同じである */
  public Result<ClientRegistration, NoRedirectReason> discoveredRegistrationOf(
    ClientId client,
    Option<DocumentResponse> document
  ) {
    Valid.all(client, document);
    // session/destination/known-client: client_id が登録済みでなく、文書でも登録できなければ、リダイレクトしない
    if (!usesMetadataDocument(client)) {
      return Result.err(NoRedirectReason.UNKNOWN_CLIENT);
    }
    return switch (document) {
      case Option.Some(var response) -> switch (documentRegistration(client, response)) {
        case Result.Ok(var registration) -> Result.ok(registration);
        // session/destination/document-rejected: 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない
        case Result.Err(var ignored) -> Result.err(
          isTemporaryDocumentStatus(response.status())
            ? NoRedirectReason.CLIENT_DOCUMENT_UNAVAILABLE
            : NoRedirectReason.CLIENT_DOCUMENT_REJECTED
        );
      };
      // session/destination/document-unavailable: 文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない
      case Option.None() -> Result.err(NoRedirectReason.CLIENT_DOCUMENT_UNAVAILABLE);
    };
  }

  /** 認可の開始で、client_id からクライアントの登録内容を求める。登録済みの client_id では、渡された文書を見ない。登録内容が無ければ、リダイレクトしない失敗の理由を返す */
  public Result<ClientRegistration, NoRedirectReason> registrationOf(
    ClientId client,
    Option<DocumentResponse> document
  ) {
    Valid.all(client, document);
    // session/destination/registered-first: client_id が登録済みなら、渡された文書によらず、登録内容を使う
    if (config.registeredClients().containsKey(client)) {
      return Result.ok(config.registeredClients().get(client));
    }
    return discoveredRegistrationOf(client, document);
  }

  /** 提示された認証情報が、登録した認証の方法と client_secret に一致するか判定する */
  public boolean credentialsMatch(ClientAuthentication registered, ClientCredentials presented) {
    Valid.all(registered, presented);
    return switch (registered) {
      // session/client-auth/public: 公開クライアントは、認証情報を付けない場合だけ受け付ける
      case ClientAuthentication.NoAuthentication() -> presented.equals(new ClientCredentials.NoCredentials());
      // session/client-auth/basic: client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける
      case ClientAuthentication.SecretBasic(var basicDigest) -> switch (presented) {
        case ClientCredentials.NoCredentials() -> false;
        case ClientCredentials.BasicCredentials(var basic) -> secretDigestOf(basic).equals(basicDigest);
        case ClientCredentials.PostCredentials(var ignored) -> false;
      };
      // session/client-auth/post: client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける
      case ClientAuthentication.SecretPost(var postDigest) -> switch (presented) {
        case ClientCredentials.NoCredentials() -> false;
        case ClientCredentials.BasicCredentials(var ignored) -> false;
        case ClientCredentials.PostCredentials(var post) -> secretDigestOf(post).equals(postDigest);
      };
    };
  }

  /** 登録済みでないクライアントを認証する。文書で登録するクライアントは、認証情報が無いときだけ受け付け、ほかの client_id は、認証に失敗とする */
  public boolean discoveredClientAuthenticated(ClientId client, ClientCredentials credentials) {
    Valid.all(client, credentials);
    // session/client-auth/document-client: 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする
    if (usesMetadataDocument(client)) {
      return credentialsMatch(new ClientAuthentication.NoAuthentication(), credentials);
    }
    return false;
  }

  /** トークンエンドポイントのクライアントを認証する。登録済みのクライアントは、認証情報が登録内容に一致するか判定する。文書で登録するクライアントは、公開クライアントとして、認証情報が無いことを確認する。ほかの client_id は、認証に失敗とする */
  public boolean clientAuthenticated(ClientId client, ClientCredentials credentials) {
    Valid.all(client, credentials);
    // session/client-auth/known-client: 登録済みのクライアントは、文書で登録できる client_id でも、登録内容で認証する
    if (config.registeredClients().containsKey(client)) {
      return credentialsMatch(config.registeredClients().get(client).authentication(), credentials);
    }
    return discoveredClientAuthenticated(client, credentials);
  }

  /** OP の設定とクライアントの種別から、認可リクエストに code_challenge を必須とするか判定する */
  public boolean pkceRequired(OpSettings settings, ClientAuthentication authentication) {
    Valid.all(settings, authentication);
    return /* session/pkce/public-required */ authentication.equals(new ClientAuthentication.NoAuthentication())
      || /* session/pkce/all-required */ (settings.pkce() == PkceRequirement.ALL_CLIENTS);
  }

  /** scope の値を、リクエストとメタデータと応答で使う文字列にする */
  public ScopeToken scopeToken(Scope scope) {
    Valid.all(scope);
    // session/scope/token: scope の値の文字列は openid、profile、email、address、phone とする
    return switch (scope) {
      case OPENID -> ScopeToken.of("openid");
      case PROFILE -> ScopeToken.of("profile");
      case EMAIL -> ScopeToken.of("email");
      case ADDRESS -> ScopeToken.of("address");
      case PHONE -> ScopeToken.of("phone");
    };
  }

  /** scope の空白で区切った値のうち、対応するものを集める。大文字小文字を区別し、ほかの値は無視する */
  public ValueSet<Scope> requestedScopes(ScopeParam scope) {
    Valid.all(scope);
    ValueList<ScopeToken> requested = ValueList.split(scope.value(), " ", ScopeToken::fromSplit);
    return SUPPORTED_SCOPES.<ValueSet<Scope>>fold(
      ValueSet.of(),
      (found, supported) -> {
        // session/scope/understood: 認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する
        if (requested.<Boolean>fold(false, (seen, token) -> seen || token.equals(scopeToken(supported)))) {
          return found.union(ValueSet.of(supported));
        }
        return found;
      }
    );
  }

  /** scope の空白で区切った値に、対応しない値があるか判定する。空の要素は数えない */
  public boolean hasUnsupportedScope(ScopeParam raw) {
    Valid.all(raw);
    ValueSet<ScopeToken> known = SUPPORTED_SCOPES.map(supported -> scopeToken(supported));
    // session/registration/scope-unknown-rejected: 登録する scope に対応しない値があれば、無視せず失敗にする
    return ValueList.<ScopeToken>split(raw.value(), " ", ScopeToken::fromSplit).<Boolean>fold(
      false,
      (seen, token) -> seen || (!token.equals(ScopeToken.of("")) && !known.contains(token))
    );
  }

  /** クライアントに登録する scope の空白で区切った値を、集合にする。大文字小文字を区別し、対応しない値があれば失敗を返す */
  public Result<ValueSet<Scope>, RegisteredScopeError> parseRegisteredScopes(ScopeParam raw) {
    Valid.all(raw);
    if (hasUnsupportedScope(raw)) {
      return Result.err(RegisteredScopeError.UNKNOWN_VALUE);
    }
    return Result.ok(requestedScopes(raw));
  }

  /** 与えた scope を、openid、profile、email、address、phone の順に空白で区切った文字列にする */
  public GrantedScope grantedScope(ValueSet<Scope> scopes) {
    Valid.all(scopes);
    ValueSet<ScopeToken> given = scopes.map(scope -> scopeToken(scope));
    return GrantedScope.of(
      ValueList.<ScopeToken>of(
        scopeToken(Scope.OPENID),
        scopeToken(Scope.PROFILE),
        scopeToken(Scope.EMAIL),
        scopeToken(Scope.ADDRESS),
        scopeToken(Scope.PHONE)
      ).filter(token -> /* session/token-response/scope */ given.contains(token)).join(" ", ScopeToken::value)
    );
  }

  /** 求められた scope に openid があるか判定する */
  public boolean includesOpenid(ValueSet<Scope> scopes) {
    Valid.all(scopes);
    // session/scope/openid: 認可リクエストの scope は openid を含む
    return scopes.contains(Scope.OPENID);
  }

  /** code_challenge があるとき、変換の方法が S256 か判定する。方法が無ければ plain を意味するため、対応しない */
  public boolean challengeMethodSupported(StartParams params) {
    Valid.all(params);
    // session/pkce/method-supported: code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない
    return params.codeChallenge().equals(Option.<CodeChallenge>none())
      || SUPPORTED_CHALLENGE_METHODS.contains(params.challengeMethod());
  }

  /** 宛先と prompt 以外のパラメーターを検証し、受け付けられなければ、エラーを返す。scopes には、理解する scope のうち、クライアントの登録内容に含まれる値を渡す。エラーをリダイレクトで返すかは startFailureOf が決める */
  public Option<RedirectError> parameterError(StartParams params, ValueSet<Scope> scopes) {
    Valid.all(params, scopes);
    // session/parameter/malformed: 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする
    if (params.malformed()) {
      return Option.some(RedirectError.INVALID_REQUEST);
    }
    // session/parameter/request-object: request パラメーターがあれば、request_not_supported の失敗にする
    if (params.requestObject() == RequestObjectUse.REQUEST) {
      return Option.some(RedirectError.REQUEST_NOT_SUPPORTED);
    }
    // session/parameter/request-uri: request_uri パラメーターがあれば、request_uri_not_supported の失敗にする
    if (params.requestObject() == RequestObjectUse.REQUEST_URI) {
      return Option.some(RedirectError.REQUEST_URI_NOT_SUPPORTED);
    }
    // session/parameter/response-type-missing: response_type が無ければ、invalid_request の失敗にする
    if (params.responseType().equals(ResponseTypeParam.of(""))) {
      return Option.some(RedirectError.INVALID_REQUEST);
    }
    // session/parameter/response-type-code: response_type が code でなければ、unsupported_response_type の失敗にする
    if (!SUPPORTED_RESPONSE_TYPES.contains(params.responseType())) {
      return Option.some(RedirectError.UNSUPPORTED_RESPONSE_TYPE);
    }
    // session/parameter/scope-openid: scope に openid が無ければ、invalid_scope の失敗にする
    if (!includesOpenid(scopes)) {
      return Option.some(RedirectError.INVALID_SCOPE);
    }
    if (challengeMethodSupported(params)) {
      return Option.none();
    }
    return Option.some(RedirectError.INVALID_REQUEST);
  }

  /** redirect_uri がクライアントの登録内容と一致するか検証し、一致しなければリダイレクトしない失敗の理由を返す */
  public Option<NoRedirectReason> checkDestination(ClientRegistration registeredClient, RedirectUri uri) {
    Valid.all(registeredClient, uri);
    // session/destination/registered-uri: redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない
    if (registeredClient.redirectUris().anyMatch(
      registered -> redirectUriMatches(effectiveApplicationType(registeredClient.applicationType()), registered, uri)
    )) {
      return Option.none();
    }
    return Option.some(NoRedirectReason.MISMATCHED_REDIRECT_URI);
  }

  /** client_id の今の登録内容の出どころを決める。登録済みの client_id は事前の登録とし、ほかは文書とする */
  public RegistrationSource registrationSourceOf(ClientId client) {
    Valid.all(client);
    // session/registration-source/preregistered: 登録済みの client_id の出どころは事前の登録とし、登録済みでない client_id の出どころは文書とする
    if (config.registeredClients().containsKey(client)) {
      return RegistrationSource.PREREGISTERED;
    }
    return RegistrationSource.DOCUMENT;
  }

  /** 認可リクエストのクライアントが、開始時の出どころのまま、今も有効か判定する */
  public boolean registrationStillValid(AuthRequest req) {
    Valid.all(req);
    // session/request/validity-by-source: リクエストが今も有効かは、開始時の出どころごとに判定する
    return switch (req.source()) {
      case PREREGISTERED -> {
        // session/request/still-registered: 事前の登録で始めたリクエストは、client_id が今も登録済みの間だけ有効である
        if (config.registeredClients().containsKey(req.client())) {
          // session/request/registered-destination-kept: 事前の登録で始めたリクエストは、redirect_uri が今の登録内容と一致する間だけ有効である
          yield switch (checkDestination(config.registeredClients().get(req.client()), req.redirectUri())) {
            case Option.Some(var ignored) -> false;
            case Option.None() -> true;
          };
        }
        yield false;
      }
      // session/request/still-document: 文書で始めたリクエストは、client_id に文書を使う間だけ有効である
      case DOCUMENT -> usesMetadataDocument(req.client());
    };
  }

  /** prompt の値の文字列を列挙値へ変換する。大文字小文字を区別する */
  public Option<Prompt> promptOfToken(PromptToken token) {
    Valid.all(token);
    // session/prompt/value-none: none を prompt=none として解釈する
    if (token.equals(PromptToken.of("none"))) {
      return Option.some(Prompt.NONE);
    }
    // session/prompt/value-login: login を prompt=login として解釈する
    if (token.equals(PromptToken.of("login"))) {
      return Option.some(Prompt.LOGIN);
    }
    // session/prompt/value-consent: consent を prompt=consent として解釈する
    if (token.equals(PromptToken.of("consent"))) {
      return Option.some(Prompt.CONSENT);
    }
    // session/prompt/value-select-account: select_account を prompt=select_account として解釈する
    if (token.equals(PromptToken.of("select_account"))) {
      return Option.some(Prompt.SELECT_ACCOUNT);
    }
    // session/prompt/value-create: create を prompt=create として解釈する
    if (token.equals(PromptToken.of("create"))) {
      return Option.some(Prompt.CREATE);
    }
    return Option.none();
  }

  /** prompt を空白区切りで分解し、未知の値があれば拒否する */
  public Result<ValueSet<Prompt>, PromptError> parsePrompt(PromptParam raw) {
    Valid.all(raw);
    return ValueList.<PromptToken>split(
      raw.value(),
      " ",
      PromptToken::fromSplit
    ).<Result<ValueSet<Prompt>, PromptError>>fold(
      Result.ok(ValueSet.of()),
      (acc, token) -> switch (acc) {
        // session/prompt/unknown-value-rejected: 理解できない prompt の値は、無視せずエラーにする
        case Result.Ok(var found) -> switch (promptOfToken(token)) {
          case Option.Some(var value) -> Result.ok(found.union(ValueSet.of(value)));
          case Option.None() -> Result.err(PromptError.UNKNOWN_VALUE);
        };
        case Result.Err(var failure) -> Result.err(failure);
      }
    );
  }

  /** none または create を他の値と併用していないか判定する */
  public boolean hasPromptConflict(ValueSet<Prompt> prompts) {
    Valid.all(prompts);
    return /* session/prompt/none-alone */ (prompts.contains(Prompt.NONE) && prompts.size() > 1L)
      || /* session/prompt/create-alone */ (prompts.contains(Prompt.CREATE) && prompts.size() > 1L);
  }

  /** max_age=0 を prompt=login と同じ扱いにした prompt の集合を返す */
  public ValueSet<Prompt> effectivePrompts(ValueSet<Prompt> prompts, Option<Duration> maxAge) {
    Valid.all(prompts, maxAge);
    return switch (maxAge) {
      case Option.Some(var limit) -> {
        // session/max-age/zero-is-login: max_age=0 を prompt=login と同じ扱いにする
        if (limit.seconds() == 0L) {
          yield prompts.union(ValueSet.of(Prompt.LOGIN));
        }
        yield prompts;
      }
      // session/max-age/absent-keeps-prompts: max_age が無ければ、prompt を変えない
      case Option.None() -> prompts;
    };
  }

  /** id_token_hint のアカウントと異なるか判定する */
  public boolean hintMismatch(Option<AccountId> hint, AccountId account) {
    Valid.all(hint, account);
    return switch (hint) {
      // session/hint/subject-mismatch: id_token_hint の利用者と異なるアカウントには肯定応答を返さない
      case Option.Some(var hinted) -> !hinted.equals(account);
      // session/hint/absent-no-mismatch: id_token_hint が無ければ、不一致としない
      case Option.None() -> false;
    };
  }

  /** 対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める */
  public ValueSet<AccountId> candidates(
    Option<AccountId> hint,
    Option<AccountId> selected,
    ValueSet<AccountId> loggedIn
  ) {
    Valid.all(hint, selected, loggedIn);
    // session/target/candidates-selected-first: 選択済みのアカウントがあれば、それだけを候補にする
    return switch (selected) {
      case Option.Some(var chosen) -> ValueSet.of(chosen);
      // session/target/candidates-hint-before-logged-in: 選択済みが無ければ、id_token_hint のアカウントをログイン済みのアカウントより先に候補にする
      case Option.None() -> switch (hint) {
        case Option.Some(var hinted) -> ValueSet.of(hinted);
        case Option.None() -> loggedIn;
      };
    };
  }

  /** 候補がちょうど1つのときだけ、そのアカウントを返す */
  public Option<AccountId> soleCandidate(ValueSet<AccountId> pool) {
    Valid.all(pool);
    // session/target/sole-candidate: 対象アカウントは、候補がちょうど1つのときだけ決まる
    if (pool.size() == 1L) {
      return pool.<Option<AccountId>>fold(Option.none(), (found, account) -> Option.some(account));
    }
    return Option.none();
  }

  /** ログイン済みのアカウントのうち、選んでも id_token_hint と矛盾しないものを返す */
  public ValueSet<AccountId> selectableAccounts(Option<AccountId> hint, ValueSet<AccountId> loggedIn) {
    Valid.all(hint, loggedIn);
    return switch (hint) {
      case Option.Some(var hinted) -> {
        // session/target/selectable-hinted: id_token_hint があれば、そのアカウントがログイン済みのときに限り、それだけを選択できる
        if (loggedIn.contains(hinted)) {
          yield ValueSet.of(hinted);
        }
        yield ValueSet.of();
      }
      // session/target/selectable-without-hint: id_token_hint が無ければ、ログイン済みのすべてのアカウントを選択できる
      case Option.None() -> loggedIn;
    };
  }

  /** prompt=create が未実施か判定する */
  public boolean needsCreate(ValueSet<Prompt> prompts, ValueSet<Operation> done) {
    Valid.all(prompts, done);
    // session/prompt-create/pending: prompt=create のリクエスト内の登録が未実施なら、登録を求める
    return prompts.contains(Prompt.CREATE) && !done.contains(Operation.CREATE);
  }

  /** アカウントの選択が必要か判定する */
  public boolean needsSelect(
    ValueSet<Prompt> prompts,
    ValueSet<Operation> done,
    ValueSet<AccountId> pool,
    ValueSet<AccountId> selectable
  ) {
    Valid.all(prompts, done, pool, selectable);
    return /* session/prompt-select-account/pending */ (prompts.contains(Prompt.SELECT_ACCOUNT)
      && !done.contains(Operation.SELECT_ACCOUNT)
      && selectable.size() > 0L)
      || /* session/prompt-select-account/ambiguous-target */ (pool.size() > 1L);
  }

  /** prompt=login のリクエスト内の認証が未実施か判定する */
  public boolean promptedLogin(ValueSet<Prompt> prompts, ValueSet<Operation> done) {
    Valid.all(prompts, done);
    // session/prompt-login/pending: prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める
    return prompts.contains(Prompt.LOGIN) && !done.contains(Operation.LOGIN);
  }

  /** 対象アカウントが操作したブラウザにログインしていないか判定する */
  public boolean sessionMissing(Option<AccountId> target, ValueSet<AccountId> loggedIn) {
    Valid.all(target, loggedIn);
    return switch (target) {
      // session/authentication/target-not-logged-in: 対象アカウントがログインしていなければ、認証を試みる
      case Option.Some(var account) -> !loggedIn.contains(account);
      // session/authentication/undetermined-needs-login: 対象アカウントが決まらなければ、認証が必要とする
      case Option.None() -> true;
    };
  }

  /** アカウントの最後の認証からの経過時間が max_age を超えているか判定する */
  public boolean expiredAuth(AccountId account, ValueMap<AccountId, Long> session, Option<Duration> maxAge, long now) {
    Valid.all(account, session, maxAge, now);
    return switch (maxAge) {
      case Option.Some(var limit) -> {
        // session/max-age/has-authentication: アカウントの最後の認証の記録がある
        if (session.containsKey(account)) {
          // session/max-age/expired: 最後の認証からの経過時間が max_age を超えたら、再認証を試みる
          yield Ints.sub(now, session.get(account)) > limit.seconds();
        }
        yield false;
      }
      // session/max-age/absent-not-expired: max_age が無ければ、期限切れとしない
      case Option.None() -> false;
    };
  }

  /** アカウントがこのリクエスト内で認証し、ブラウザのログインの認証時刻がその記録の時刻以上か判定する */
  public boolean authenticatedInRequest(
    Option<Authentication> authenticated,
    AccountId account,
    ValueMap<AccountId, Long> session
  ) {
    Valid.all(authenticated, account, session);
    return switch (authenticated) {
      case Option.Some(var record) -> {
        // session/max-age/request-login-recorded: このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている
        if (record.account().equals(account) && session.containsKey(account)) {
          // session/max-age/login-not-older: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である
          yield session.get(account) >= record.at();
        }
        yield false;
      }
      // session/max-age/no-request-authentication: リクエスト内の認証の記録が無ければ、認証していないとする
      case Option.None() -> false;
    };
  }

  /** 最後の認証からの経過時間が max_age を超え、かつこのリクエスト内で認証していないか判定する */
  public boolean authStale(
    Option<AccountId> target,
    ValueMap<AccountId, Long> session,
    Option<Duration> maxAge,
    long now,
    Option<Authentication> authenticated
  ) {
    Valid.all(target, session, maxAge, now, authenticated);
    return switch (target) {
      case Option.Some(var account) -> expiredAuth(account, session, maxAge, now)
        && !authenticatedInRequest(authenticated, account, session);
      // session/max-age/no-target-not-stale: 対象アカウントが決まらなければ、期限切れの判定をしない
      case Option.None() -> false;
    };
  }

  /** ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前か判定する */
  public boolean requestLoginOutdated(
    Option<Authentication> authenticated,
    Option<AccountId> target,
    ValueMap<AccountId, Long> session
  ) {
    Valid.all(authenticated, target, session);
    return switch (authenticated) {
      case Option.Some(var record) -> {
        // session/login/request-record-of-target: このリクエスト内の認証の記録が対象アカウントのもので、ブラウザがそのアカウントにログインしている
        if (target.equals(Option.<AccountId>some(record.account())) && session.containsKey(record.account())) {
          // session/login/older-than-request: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前なら、認証を求める
          yield session.get(record.account()) < record.at();
        }
        yield false;
      }
      // session/login/no-request-record-not-outdated: リクエスト内の認証の記録が無ければ、ログインが古いとしない
      case Option.None() -> false;
    };
  }

  /** 認証が必要か判定する */
  public boolean needsLogin(
    ValueSet<Prompt> prompts,
    PendingState pending,
    Option<AccountId> target,
    ValueMap<AccountId, Long> session,
    Option<Duration> maxAge,
    long now
  ) {
    Valid.all(prompts, pending, target, session, maxAge, now);
    return promptedLogin(prompts, pending.done()) || sessionMissing(target, session.keys())
      || authStale(target, session, maxAge, now, pending.authenticated())
      || requestLoginOutdated(pending.authenticated(), target, session);
  }

  /** prompt=consent のリクエスト内の同意が未実施か判定する */
  public boolean consentPrompted(ValueSet<Prompt> prompts, ValueSet<Operation> done) {
    Valid.all(prompts, done);
    // session/prompt-consent/pending: prompt=consent のリクエスト内の同意が未実施なら、同意を求める
    return prompts.contains(Prompt.CONSENT) && !done.contains(Operation.CONSENT);
  }

  /** 求められた scope のうち、対象アカウントが、同じ出どころのクライアントに同意していないものがあるか判定する */
  public boolean consentMissing(
    ValueSet<Consent> consents,
    Option<AccountId> target,
    ClientId client,
    RegistrationSource source,
    ValueSet<Scope> scopes
  ) {
    Valid.all(consents, target, client, source, scopes);
    return switch (target) {
      // session/consent/missing: 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める
      case Option.Some(var account) -> !scopes.allMatch(
        scope -> consents.contains(new Consent(account, client, source, scope))
      );
      // session/consent/undetermined-needs-consent: 対象アカウントが決まらなければ、同意が必要とする
      case Option.None() -> true;
    };
  }

  /** 同意が必要か判定する */
  public boolean needsConsent(
    ValueSet<Prompt> prompts,
    ValueSet<Operation> done,
    ValueSet<Consent> consents,
    Option<AccountId> target,
    ClientId client,
    RegistrationSource source,
    ValueSet<Scope> scopes
  ) {
    Valid.all(prompts, done, consents, target, client, source, scopes);
    return consentPrompted(prompts, done) || consentMissing(consents, target, client, source, scopes);
  }

  /** 次に必要な操作を、状態から導出する。順序は create、select_account、login、consent */
  public Decision nextOperation(AuthRequest req, PendingState pending, Context ctx, long now) {
    Valid.all(req, pending, ctx, now);
    ValueSet<Prompt> prompts = effectivePrompts(req.prompts(), req.maxAge());
    ValueSet<Operation> done = pending.done();
    ValueSet<AccountId> loggedIn = ctx.session().keys();
    ValueSet<AccountId> pool = candidates(req.idTokenHint(), pending.selected(), loggedIn);
    Option<AccountId> target = soleCandidate(pool);
    // session/operation-order/create: create を最初に判定する
    if (needsCreate(prompts, done)) {
      return new Decision.NeedsOperation(Operation.CREATE);
    }
    // session/operation-order/select-account: create の次に select_account を判定する
    if (needsSelect(prompts, done, pool, selectableAccounts(req.idTokenHint(), loggedIn))) {
      return new Decision.NeedsOperation(Operation.SELECT_ACCOUNT);
    }
    // session/operation-order/login: select_account の次に login を判定する
    if (needsLogin(prompts, pending, target, ctx.session(), req.maxAge(), now)) {
      return new Decision.NeedsOperation(Operation.LOGIN);
    }
    // session/operation-order/consent: login の次に consent を判定する
    if (needsConsent(prompts, done, ctx.consents(), target, req.client(), req.source(), req.scopes())) {
      return new Decision.NeedsOperation(Operation.CONSENT);
    }
    // session/target/ready-or-login: 必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める
    return switch (target) {
      case Option.Some(var account) -> new Decision.Ready(account);
      case Option.None() -> new Decision.NeedsOperation(Operation.LOGIN);
    };
  }

  /** prompt=none のときに、画面なしでは実行できない操作に対応するエラーコードを返す */
  public RedirectError errorFor(Operation operation) {
    Valid.all(operation);
    // session/error-code/account-selection-required: prompt=none で選択が必要なときは account_selection_required を返す
    if (operation == Operation.SELECT_ACCOUNT) {
      return RedirectError.ACCOUNT_SELECTION_REQUIRED;
    }
    // session/error-code/login-required: prompt=none で認証が必要なときは login_required を返す
    if (operation == Operation.LOGIN) {
      return RedirectError.LOGIN_REQUIRED;
    }
    // session/error-code/consent-required: prompt=none で同意が必要なときは consent_required を返す
    if (operation == Operation.CONSENT) {
      return RedirectError.CONSENT_REQUIRED;
    }
    return RedirectError.INVALID_REQUEST;
  }

  /** アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す */
  public long authTimeOf(ValueMap<AccountId, Long> session, AccountId account, long now) {
    Valid.all(session, account, now);
    // session/auth-time/recorded: 最後の認証の時刻を認可コードに記録する
    if (session.containsKey(account)) {
      return session.get(account);
    }
    return now;
  }

  /** 必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする */
  public Authorization authorize(AuthRequest req, PendingState pending, Context ctx, long now) {
    Valid.all(req, pending, ctx, now);
    return switch (nextOperation(req, pending, ctx, now)) {
      // session/authorize/grant-when-ready: 必要な操作が残っていなければ、コードを発行する
      case Decision.Ready(var account) -> new Authorization.Granted(
        new Code(
          account,
          req.client(),
          req.source(),
          req.redirectUri(),
          req.codeChallenge(),
          req.nonce(),
          req.scopes(),
          authTimeOf(ctx.session(), account, now),
          Ints.add(now, config.codeLifetime().seconds()),
          new CodeState.Issued()
        )
      );
      case Decision.NeedsOperation(var operation) -> {
        // session/prompt-none/no-waiting: prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する
        if (req.prompts().contains(Prompt.NONE)) {
          yield new Authorization.Rejected(new Failure.Redirected(errorFor(operation)));
        }
        yield new Authorization.Waiting(pending);
      }
    };
  }

  /** 認可の開始の失敗を、利用者の操作なしにリダイレクトで返してよいか判定し、返してはならなければ、リダイレクトを伴わない失敗に変える。登録済みのクライアントの redirect_uri だけを、信頼する宛先とする */
  public Failure startFailureOf(ClientId client, Failure failure) {
    Valid.all(client, failure);
    // session/start/failure-kept: リダイレクトを伴わない失敗は、理由を変えない
    return switch (failure) {
      case Failure.Redirected(var error) -> {
        // session/start/trusted-destination: 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである
        if (config.registeredClients().containsKey(client)) {
          yield new Failure.Redirected(error);
        }
        yield new Failure.NotRedirected(NoRedirectReason.UNTRUSTED_DESTINATION);
      }
      case Failure.NotRedirected(var reason) -> new Failure.NotRedirected(reason);
    };
  }

  /** 認可リクエストを検証して開始する。宛先の誤りと、文書が無いか検証に失敗した場合は、リダイレクトを伴わない失敗にする。文書で登録するクライアントのリクエストは、ほかの理由の失敗でも、リダイレクトを伴わない失敗にする */
  public Started startRequest(
    StartParams params,
    Context ctx,
    long now,
    CodeId codeId,
    RequestBindingId binding,
    OpSettings settings
  ) {
    Valid.all(params, ctx, now, codeId, binding, settings);
    return switch (registrationOf(params.client(), params.document())) {
      // session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
      case Result.Err(var reason) -> new Started(
        new AuthRequest(
          binding,
          params.client(),
          registrationSourceOf(params.client()),
          params.redirectUri(),
          ValueSet.of(),
          ValueSet.of(),
          params.maxAge(),
          params.idTokenHint(),
          params.codeChallenge(),
          params.nonce(),
          params.clientState(),
          requestExpiryAt(now),
          new RequestState.Failed(startFailureOf(params.client(), new Failure.NotRedirected(reason)))
        ),
        Option.none()
      );
      case Result.Ok(var registration) -> switch (checkDestination(registration, params.redirectUri())) {
        // session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
        case Option.Some(var reason) -> new Started(
          new AuthRequest(
            binding,
            params.client(),
            registrationSourceOf(params.client()),
            params.redirectUri(),
            ValueSet.of(),
            ValueSet.of(),
            params.maxAge(),
            params.idTokenHint(),
            params.codeChallenge(),
            params.nonce(),
            params.clientState(),
            requestExpiryAt(now),
            new RequestState.Failed(startFailureOf(params.client(), new Failure.NotRedirected(reason)))
          ),
          Option.none()
        );
        case Option.None() -> {
          ValueSet<Scope> granted = requestedScopes(params.scope()).filter(
            requested -> /* session/start/registered-scope */ registration.scopes().contains(requested)
          );
          yield switch (parameterError(params, granted)) {
            // session/start/parameter-rejected: 宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーの失敗にする
            case Option.Some(var error) -> new Started(
              new AuthRequest(
                binding,
                params.client(),
                registrationSourceOf(params.client()),
                params.redirectUri(),
                granted,
                ValueSet.of(),
                params.maxAge(),
                params.idTokenHint(),
                params.codeChallenge(),
                params.nonce(),
                params.clientState(),
                requestExpiryAt(now),
                new RequestState.Failed(startFailureOf(params.client(), new Failure.Redirected(error)))
              ),
              Option.none()
            );
            case Option.None() -> switch (parsePrompt(params.prompt())) {
              // session/start/prompt-rejected: prompt を分解できなければ、invalid_request の失敗にする
              case Result.Err(var ignored) -> new Started(
                new AuthRequest(
                  binding,
                  params.client(),
                  registrationSourceOf(params.client()),
                  params.redirectUri(),
                  granted,
                  ValueSet.of(),
                  params.maxAge(),
                  params.idTokenHint(),
                  params.codeChallenge(),
                  params.nonce(),
                  params.clientState(),
                  requestExpiryAt(now),
                  new RequestState.Failed(
                    startFailureOf(params.client(), new Failure.Redirected(RedirectError.INVALID_REQUEST))
                  )
                ),
                Option.none()
              );
              case Result.Ok(var prompts) -> {
                if (hasPromptConflict(prompts)) {
                  yield new Started(
                    new AuthRequest(
                      binding,
                      params.client(),
                      registrationSourceOf(params.client()),
                      params.redirectUri(),
                      granted,
                      prompts,
                      params.maxAge(),
                      params.idTokenHint(),
                      params.codeChallenge(),
                      params.nonce(),
                      params.clientState(),
                      requestExpiryAt(now),
                      new RequestState.Failed(
                        startFailureOf(params.client(), new Failure.Redirected(RedirectError.INVALID_REQUEST))
                      )
                    ),
                    Option.none()
                  );
                }
                // session/start/pkce-missing: PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする
                if (params.codeChallenge().equals(Option.<CodeChallenge>none())
                  && pkceRequired(settings, registration.authentication())) {
                  yield new Started(
                    new AuthRequest(
                      binding,
                      params.client(),
                      registrationSourceOf(params.client()),
                      params.redirectUri(),
                      granted,
                      prompts,
                      params.maxAge(),
                      params.idTokenHint(),
                      params.codeChallenge(),
                      params.nonce(),
                      params.clientState(),
                      requestExpiryAt(now),
                      new RequestState.Failed(
                        startFailureOf(params.client(), new Failure.Redirected(RedirectError.INVALID_REQUEST))
                      )
                    ),
                    Option.none()
                  );
                }
                AuthRequest base = new AuthRequest(
                  binding,
                  params.client(),
                  registrationSourceOf(params.client()),
                  params.redirectUri(),
                  granted,
                  prompts,
                  params.maxAge(),
                  params.idTokenHint(),
                  params.codeChallenge(),
                  params.nonce(),
                  params.clientState(),
                  requestExpiryAt(now),
                  new RequestState.Pending(INITIAL_PENDING)
                );
                // session/start/authorization-outcome: 認可の結果を、リクエストの状態に対応づける
                yield switch (authorize(base, INITIAL_PENDING, ctx, now)) {
                  case Authorization.Waiting(var pending) -> new Started(
                    base.withState(new RequestState.Pending(pending)),
                    Option.none()
                  );
                  case Authorization.Granted(var code) -> new Started(
                    base.withState(new RequestState.Issued(codeId)),
                    Option.some(code)
                  );
                  case Authorization.Rejected(var failure) -> new Started(
                    base.withState(new RequestState.Failed(startFailureOf(params.client(), failure))),
                    Option.none()
                  );
                };
              }
            };
          };
        }
      };
    };
  }

  /** 提示した値が、リクエストの開始時に発行した Cookie のダイジェストと一致するか判定する */
  public boolean originMatches(Option<RequestBindingId> presented, AuthRequest req) {
    Valid.all(presented, req);
    // session/request/same-browser: 操作は、リクエストの開始時に発行した Cookie の値を示すブラウザからだけ受け付ける
    return presented.equals(Option.<RequestBindingId>some(req.binding()));
  }

  /** 認可リクエストが期限内か判定する */
  public boolean requestFresh(AuthRequest req, long now) {
    Valid.all(req, now);
    // session/request/not-expired: 認可リクエストは、現在時刻が期限より前の間だけ続けられる
    return now < req.expiresAt();
  }

  /** 操作を受け付けられるか判定する。リクエストの Cookie の値が一致し、期限内の操作待ちで、クライアントが開始時の出どころのまま有効で、次に必要な操作と一致するときだけ受け付ける */
  public Result<PendingState, Refusal> acceptOperation(
    AuthRequest req,
    Option<RequestBindingId> presented,
    Context ctx,
    long now,
    Operation operation
  ) {
    Valid.all(req, presented, ctx, now, operation);
    if (!originMatches(presented, req)) {
      return Result.err(Refusal.WRONG_BROWSER);
    }
    if (!requestFresh(req, now)) {
      return Result.err(Refusal.NOT_PENDING);
    }
    if (!registrationStillValid(req)) {
      return Result.err(Refusal.NOT_PENDING);
    }
    // session/operation/pending-only: 操作は、操作待ちのリクエストだけが受け付ける
    return switch (req.state()) {
      case RequestState.Pending(var pending) -> switch (nextOperation(req, pending, ctx, now)) {
        case Decision.NeedsOperation(var following) -> {
          // session/operation/next-only: 次に必要な操作と一致する操作だけを受け付ける
          if (following == operation) {
            yield Result.ok(pending);
          }
          yield Result.err(Refusal.NOT_NEXT_OPERATION);
        }
        // session/operation/none-when-ready: 必要な操作が残っていなければ、操作を受け付けない
        case Decision.Ready(var ignored) -> Result.err(Refusal.NOT_NEXT_OPERATION);
      };
      case RequestState.Issued(var ignored) -> Result.err(Refusal.NOT_PENDING);
      case RequestState.Failed(var ignored) -> Result.err(Refusal.NOT_PENDING);
    };
  }

  /** 操作の結果を反映する。id_token_hint と異なるアカウントなら login_required で失敗にする */
  public Advance settle(
    AuthRequest req,
    Context ctx,
    AccountId account,
    ValueSet<Operation> done,
    Option<Authentication> authenticated
  ) {
    Valid.all(req, ctx, account, done, authenticated);
    return new Advance(
      ctx,
      req.withState(
        hintMismatch(req.idTokenHint(), account)
          ? new RequestState.Failed(new Failure.Redirected(RedirectError.LOGIN_REQUIRED))
          : new RequestState.Pending(new PendingState(Option.some(account), done, authenticated))
      )
    );
  }

  /** 認証の記録のうち、指定したアカウントのものだけを残す */
  public Option<Authentication> authenticationFor(Option<Authentication> authenticated, AccountId account) {
    Valid.all(authenticated, account);
    return switch (authenticated) {
      case Option.Some(var record) -> {
        // session/max-age/record-of-account: リクエスト内の認証の記録は、対象アカウントのものだけを残す
        if (record.account().equals(account)) {
          yield Option.some(record);
        }
        yield Option.none();
      }
      case Option.None() -> Option.none();
    };
  }

  /** ログイン済みのアカウントを選択する。別のアカウントを選び直したら、以前の認証の記録を残さない */
  public Result<Advance, Refusal> selectAccount(
    AuthRequest req,
    Option<RequestBindingId> presented,
    AccountId account,
    Context ctx,
    long now
  ) {
    Valid.all(req, presented, account, ctx, now);
    return switch (acceptOperation(req, presented, ctx, now, Operation.SELECT_ACCOUNT)) {
      case Result.Err(var refusal) -> Result.err(refusal);
      case Result.Ok(var pending) -> {
        // session/select-account/logged-in: 選択できるのは、操作したブラウザにログイン済みのアカウントだけである
        if (ctx.session().containsKey(account)) {
          yield Result.ok(
            settle(
              req,
              ctx,
              account,
              pending.done().union(ValueSet.of(Operation.SELECT_ACCOUNT)),
              authenticationFor(pending.authenticated(), account)
            )
          );
        }
        yield Result.err(Refusal.NOT_LOGGED_IN);
      }
    };
  }

  /** リクエスト内で再認証する。選択済みのアカウントがあればそのアカウントだけが認証できる。認証したアカウントと時刻を記録する */
  public Result<Advance, Refusal> loginAccount(
    AuthRequest req,
    Option<RequestBindingId> presented,
    AccountId account,
    Context ctx,
    long now
  ) {
    Valid.all(req, presented, account, ctx, now);
    return switch (acceptOperation(req, presented, ctx, now, Operation.LOGIN)) {
      case Result.Err(var refusal) -> Result.err(refusal);
      case Result.Ok(var pending) -> {
        // session/login/known-account: 登録済みのアカウントだけが認証できる
        if (!ctx.accounts().contains(account)) {
          yield Result.err(Refusal.UNKNOWN_ACCOUNT);
        }
        yield switch (pending.selected()) {
          case Option.Some(var chosen) -> {
            // session/login/selected-account: 選択済みのアカウントがあれば、そのアカウントだけが認証できる
            if (!chosen.equals(account)) {
              yield Result.err(Refusal.ACCOUNT_MISMATCH);
            }
            yield Result.ok(
              settle(
                req,
                ctx.withSession(ctx.session().put(account, now)),
                account,
                pending.done().union(ValueSet.of(Operation.LOGIN)).union(
                  switch (pending.selected()) {
                    case Option.Some(var ignored) -> ValueSet.of();
                    // session/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
                    case Option.None() -> ValueSet.of(Operation.SELECT_ACCOUNT);
                  }
                ),
                Option.some(new Authentication(account, now))
              )
            );
          }
          // session/login/no-selection-any-account: 選択済みのアカウントが無ければ、登録済みのどのアカウントも認証できる
          case Option.None() -> Result.ok(
            settle(
              req,
              ctx.withSession(ctx.session().put(account, now)),
              account,
              pending.done().union(ValueSet.of(Operation.LOGIN)).union(
                switch (pending.selected()) {
                  case Option.Some(var ignored) -> ValueSet.of();
                  // session/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
                  case Option.None() -> ValueSet.of(Operation.SELECT_ACCOUNT);
                }
              ),
              Option.some(new Authentication(account, now))
            )
          );
        };
      }
    };
  }

  /** 対象アカウントが、クライアントが求めた scope のすべてに、このリクエスト内で同意する。account には、同意画面に表示したアカウントを渡す */
  public Result<Advance, Refusal> giveConsent(
    AuthRequest req,
    Option<RequestBindingId> presented,
    AccountId account,
    Context ctx,
    long now
  ) {
    Valid.all(req, presented, account, ctx, now);
    return switch (acceptOperation(req, presented, ctx, now, Operation.CONSENT)) {
      case Result.Err(var refusal) -> Result.err(refusal);
      // session/consent/target-required: 対象アカウントが決まらないうちは、同意を受け付けない
      case Result.Ok(var pending) -> switch (soleCandidate(
        candidates(req.idTokenHint(), pending.selected(), ctx.session().keys())
      )) {
        case Option.Some(var target) -> {
          // session/consent/displayed-account: 同意画面に表示したアカウントが、現在の対象アカウントと異なれば、同意を受け付けない
          if (!target.equals(account)) {
            yield Result.err(Refusal.ACCOUNT_MISMATCH);
          }
          yield Result.ok(
            settle(
              req,
              ctx.withConsents(
                ctx.consents().union(req.scopes().map(scope -> new Consent(target, req.client(), req.source(), scope)))
              ),
              target,
              pending.done().union(ValueSet.of(Operation.CONSENT)),
              pending.authenticated()
            )
          );
        }
        case Option.None() -> Result.err(Refusal.NOT_NEXT_OPERATION);
      };
    };
  }

  /** アカウントを新規登録し、そのアカウントでログインした状態にする。登録は認証を兼ね、ログインと同じ認証の記録を残す */
  public Result<Advance, Refusal> registerAccount(
    AuthRequest req,
    Option<RequestBindingId> presented,
    AccountId account,
    Context ctx,
    long now
  ) {
    Valid.all(req, presented, account, ctx, now);
    return switch (acceptOperation(req, presented, ctx, now, Operation.CREATE)) {
      case Result.Err(var refusal) -> Result.err(refusal);
      case Result.Ok(var pending) -> {
        // session/registration/new-account: 登録済みのアカウントは再登録しない
        if (ctx.accounts().contains(account)) {
          yield Result.err(Refusal.ALREADY_REGISTERED);
        }
        yield Result.ok(
          settle(
            req,
            ctx.withAccounts(ctx.accounts().union(ValueSet.of(account))).withSession(ctx.session().put(account, now)),
            account,
            pending.done().union(ValueSet.of(Operation.CREATE, Operation.LOGIN)),
            Option.some(new Authentication(account, now))
          )
        );
      }
    };
  }

  /** 利用者が期限内のリクエストの操作を取り消す。access_denied で失敗にする */
  public Result<AuthRequest, Refusal> cancelRequest(AuthRequest req, Option<RequestBindingId> presented, long now) {
    Valid.all(req, presented, now);
    if (!originMatches(presented, req)) {
      return Result.err(Refusal.WRONG_BROWSER);
    }
    if (!requestFresh(req, now)) {
      return Result.err(Refusal.NOT_PENDING);
    }
    if (!registrationStillValid(req)) {
      return Result.err(Refusal.NOT_PENDING);
    }
    // session/cancel/pending-only: 取り消せるのは、操作待ちのリクエストだけである
    return switch (req.state()) {
      // session/cancel/access-denied: 利用者が取り消したら、access_denied で失敗にする
      case RequestState.Pending(var ignored) -> Result.ok(
        req.withState(new RequestState.Failed(new Failure.Redirected(RedirectError.ACCESS_DENIED)))
      );
      case RequestState.Issued(var ignored) -> Result.err(Refusal.NOT_PENDING);
      case RequestState.Failed(var ignored) -> Result.err(Refusal.NOT_PENDING);
    };
  }

  /** 必要な操作が済んだ期限内のリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない */
  public Result<Started, Refusal> completeRequest(
    AuthRequest req,
    Option<RequestBindingId> presented,
    Context ctx,
    long now,
    CodeId codeId
  ) {
    Valid.all(req, presented, ctx, now, codeId);
    if (!originMatches(presented, req)) {
      return Result.err(Refusal.WRONG_BROWSER);
    }
    if (!requestFresh(req, now)) {
      return Result.err(Refusal.NOT_PENDING);
    }
    if (!registrationStillValid(req)) {
      return Result.err(Refusal.NOT_PENDING);
    }
    // session/complete/pending-only: 発行を完了できるのは、操作待ちのリクエストだけである
    return switch (req.state()) {
      // session/complete/grant-only-when-ready: 必要な操作が残っていなければコードを発行し、残っていれば発行しない
      case RequestState.Pending(var pending) -> switch (authorize(req, pending, ctx, now)) {
        case Authorization.Granted(var code) -> Result.ok(
          new Started(req.withState(new RequestState.Issued(codeId)), Option.some(code))
        );
        case Authorization.Waiting(var ignored) -> Result.err(Refusal.NOT_NEXT_OPERATION);
        case Authorization.Rejected(var ignored) -> Result.err(Refusal.NOT_NEXT_OPERATION);
      };
      case RequestState.Issued(var ignored) -> Result.err(Refusal.NOT_PENDING);
      case RequestState.Failed(var ignored) -> Result.err(Refusal.NOT_PENDING);
    };
  }

  /** ブラウザのログインセッションからアカウントを外す */
  public ValueMap<AccountId, Long> logoutAccount(ValueMap<AccountId, Long> session, AccountId account) {
    Valid.all(session, account);
    return session.keys().exclude(ValueSet.of(account)).associateWith(kept -> session.get(kept));
  }

  /** ログインと新規登録で、ログイン状態の Cookie の値を替えられるか判定する。移し先が今の値と異なり、sessions に移し先のキーが無いときだけ替えられる。空になった値はキーが残るため、移し先にできない */
  public boolean renewable(
    BrowserId current,
    BrowserId renewed,
    ValueMap<BrowserId, ValueMap<AccountId, Long>> sessions
  ) {
    Valid.all(current, renewed, sessions);
    return /* session/login-cookie/renewed-value */ (!renewed.equals(current))
      && /* session/login-cookie/unused-value */ (!sessions.containsKey(renewed));
  }

  /** ログイン状態を、今の値から新しい値に移す。新しい値は session を持ち、今の値は空になる。今の値のキーは、使用済みの値と分かるように残す */
  public ValueMap<BrowserId, ValueMap<AccountId, Long>> renewSessions(
    ValueMap<BrowserId, ValueMap<AccountId, Long>> sessions,
    BrowserId current,
    BrowserId renewed,
    ValueMap<AccountId, Long> session
  ) {
    Valid.all(sessions, current, renewed, session);
    return sessions.put(current, ValueMap.ofEntries()).put(renewed, session);
  }

  /** コードが使用済みか、状態から読み取る */
  public boolean isUsed(Code code) {
    Valid.all(code);
    // session/code/used-state: 認可コードの使用済みは、コードの状態から読み取る
    return switch (code.state()) {
      case CodeState.Issued() -> false;
      case CodeState.Used(var ignored) -> true;
    };
  }

  /** 使用済みコードの再提示か判定する */
  public boolean replayDetected(Code code) {
    Valid.all(code);
    // session/code/replay-denied: 使用済みの認可コードの再提示を拒否する
    return isUsed(code);
  }

  /** 交換の client_id がコードに束縛した値と一致するか判定する */
  public boolean clientMatches(Code code, ClientId client) {
    Valid.all(code, client);
    // session/exchange/client-id-match: 交換の client_id は、コードの発行先の値と一致する
    return code.client().equals(client);
  }

  /** 交換の redirect_uri がコードに束縛した値と完全一致するか判定する */
  public boolean redirectMatches(Code code, RedirectUri uri) {
    Valid.all(code, uri);
    // session/exchange/redirect-uri-match: 交換の redirect_uri は、認可リクエストの値と一致する
    return uriExactMatch(code.redirectUri(), uri);
  }

  /** code_verifier の有無と、計算した S256 の code_challenge が、コードに束縛した値と一致するか判定する */
  public boolean verifierMatches(Code code, Option<CodeVerifier> verifier) {
    Valid.all(code, verifier);
    return switch (code.codeChallenge()) {
      // session/exchange/verifier-match: code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す
      case Option.Some(var challenge) -> switch (verifier) {
        case Option.Some(var presented) -> s256Challenge(presented).equals(challenge);
        case Option.None() -> false;
      };
      // session/exchange/no-pkce-downgrade: code_challenge の無い認可リクエストで発行したコードは、code_verifier を付けた交換を拒否する
      case Option.None() -> verifier.equals(Option.<CodeVerifier>none());
    };
  }

  /** 認可コードの出どころが、発行先のクライアントの今の出どころと一致するか判定する */
  public boolean codeSourceMatches(Code code) {
    Valid.all(code);
    // session/exchange/registration-source: 認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する
    return code.source() == registrationSourceOf(code.client());
  }

  /** コードが有効期限内か判定する */
  public boolean notExpired(Code code, long now) {
    Valid.all(code, now);
    // session/exchange/not-expired: 有効期限を過ぎた認可コードは交換できない
    return now < code.expiresAt();
  }

  /** クライアントを認証し、コードの発行先と照合してから、コードを交換する。束縛した値がすべて一致したときだけ成功し、発行先のクライアントによる使用済みコードの再提示は拒否する */
  public Result<Granted, ExchangeError> exchangeCode(
    Code code,
    ExchangeInput input,
    long now,
    TokenId tokenId,
    CodeId codeId
  ) {
    Valid.all(code, input, now, tokenId, codeId);
    // session/exchange/client-authenticated: 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す
    if (clientAuthenticated(input.client(), input.credentials())) {
      // session/exchange/issued-client-before-replay: 使用済みかを調べる前に、コードの発行先のクライアントと出どころを確認し、どちらかが異なれば invalid_grant を返してコードもトークンも変えない
      if (clientMatches(code, input.client()) && codeSourceMatches(code)) {
        if (replayDetected(code)) {
          return Result.err(new ExchangeError.CodeReplayed());
        }
        if (redirectMatches(code, input.redirectUri()) && verifierMatches(code, input.verifier())
          && notExpired(code, now)) {
          return Result.ok(
            new Granted(
              code.withState(new CodeState.Used(tokenId)),
              new Token(
                codeId,
                code.account(),
                code.client(),
                code.scopes(),
                Ints.add(now, config.accessTokenLifetime().seconds()),
                idTokenClaimsOf(code, now),
                new TokenState.Active()
              )
            )
          );
        }
        return Result.err(new ExchangeError.InvalidGrant());
      }
      return Result.err(new ExchangeError.InvalidGrant());
    }
    return Result.err(new ExchangeError.InvalidClient());
  }

  /** コードから発行したトークンを失効させる */
  public ValueMap<TokenId, Token> revokeTokensOf(ValueMap<TokenId, Token> tokens, Code code) {
    Valid.all(tokens, code);
    return switch (code.state()) {
      // session/code/no-token-before-use: 使用済みでないコードから発行したトークンは無い
      case CodeState.Issued() -> tokens;
      case CodeState.Used(var tokenId) -> {
        // session/code/revoke-tokens: 再提示されたコードから発行したトークンを失効させる
        if (tokens.containsKey(tokenId)) {
          yield tokens.put(tokenId, tokens.get(tokenId).withState(new TokenState.Revoked()));
        }
        yield tokens;
      }
    };
  }

  /** 設定で渡すエンドポイントが、互いに異なる https の URL で、クエリもフラグメントも userinfo も含まないか判定する */
  public boolean endpointsAllowed(Endpoints given) {
    Valid.all(given);
    // session/config/endpoints: エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない
    return plainHttpsUri(given.authorization()) && plainHttpsUri(given.token()) && plainHttpsUri(given.userInfo())
      && plainHttpsUri(given.jwks())
      && !given.authorization().equals(given.token())
      && !given.authorization().equals(given.userInfo())
      && !given.authorization().equals(given.jwks())
      && !given.token().equals(given.userInfo())
      && !given.token().equals(given.jwks())
      && !given.userInfo().equals(given.jwks());
  }

  /** リダイレクトで返すエラーを、error パラメーターの値にする */
  public ErrorCode errorCodeOf(RedirectError error) {
    Valid.all(error);
    // session/http/authorization-error-code: 認可応答の error は、規格が定める1つのコードとする
    return switch (error) {
      case INVALID_REQUEST -> ErrorCode.of("invalid_request");
      case LOGIN_REQUIRED -> ErrorCode.of("login_required");
      case ACCOUNT_SELECTION_REQUIRED -> ErrorCode.of("account_selection_required");
      case CONSENT_REQUIRED -> ErrorCode.of("consent_required");
      case ACCESS_DENIED -> ErrorCode.of("access_denied");
      case UNSUPPORTED_RESPONSE_TYPE -> ErrorCode.of("unsupported_response_type");
      case INVALID_SCOPE -> ErrorCode.of("invalid_scope");
      case REQUEST_NOT_SUPPORTED -> ErrorCode.of("request_not_supported");
      case REQUEST_URI_NOT_SUPPORTED -> ErrorCode.of("request_uri_not_supported");
    };
  }

  /** 認可リクエストの state を、変えずに応答の state とする */
  public Option<ClientState> echoedState(AuthRequest req) {
    Valid.all(req);
    return switch (req.clientState()) {
      // session/http/state-echo: 認可リクエストに state があれば、同じ値を応答に含める
      case Option.Some(var value) -> Option.some(value);
      case Option.None() -> Option.none();
    };
  }

  /** 認可の結果を、検証した宛先へのリダイレクトにする */
  public AuthorizationRedirect redirectOf(AuthRequest req, AuthorizationResult result) {
    Valid.all(req, result);
    return new AuthorizationRedirect(REDIRECT_STATUS, req.redirectUri(), result, echoedState(req), config.issuer());
  }

  /** 宛先を信頼できない認可リクエストへの、リダイレクトを伴わない応答を作る */
  public ErrorPage errorPage(PageReason reason) {
    Valid.all(reason);
    return new ErrorPage(BAD_REQUEST_STATUS, reason);
  }

  /** リダイレクトできない失敗の理由を、画面に示す理由にする */
  public PageReason pageReasonOf(NoRedirectReason reason) {
    Valid.all(reason);
    // session/http/page-reason: リダイレクトできない失敗の理由を、そのまま画面に示す
    return switch (reason) {
      case UNKNOWN_CLIENT -> PageReason.UNKNOWN_CLIENT;
      case MISMATCHED_REDIRECT_URI -> PageReason.MISMATCHED_REDIRECT_URI;
      case CLIENT_DOCUMENT_UNAVAILABLE -> PageReason.CLIENT_DOCUMENT_UNAVAILABLE;
      case CLIENT_DOCUMENT_REJECTED -> PageReason.CLIENT_DOCUMENT_REJECTED;
      case UNTRUSTED_DESTINATION -> PageReason.UNTRUSTED_DESTINATION;
    };
  }

  /** 認可リクエストの client_id と redirect_uri を、宛先の候補として読み取る。この規則は、候補を登録値と照合しない。外側の層は、開始の操作が応答に含めた宛先だけにリダイレクトし、候補にはリダイレクトしない。外側の層は、値の無いパラメーターを先に除いてから、同じ名前のパラメーターの数を数える。外側の層は、値が無いか、2つ以上あるか、形式に合わなければ、None を渡す */
  public Result<UnverifiedDestination, PageReason> readDestination(
    Option<ClientId> client,
    Option<RedirectUri> redirectUri
  ) {
    Valid.all(client, redirectUri);
    // session/destination/unreadable-client: client_id を1つの値として読み取れなければ、UnknownClient の画面にする
    return switch (client) {
      // session/destination/unreadable-redirect-uri: client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする
      case Option.Some(var clientId) -> switch (redirectUri) {
        case Option.Some(var uri) -> Result.ok(new UnverifiedDestination(clientId, uri));
        case Option.None() -> Result.err(PageReason.MISMATCHED_REDIRECT_URI);
      };
      case Option.None() -> Result.err(PageReason.UNKNOWN_CLIENT);
    };
  }

  /** トークンリクエストが、Authorization ヘッダーと本文の認証情報の両方か、本文の2つの方法で認証を試みたか判定する。読み取れない値と、対応しない方法の認証情報も、認証の試みに数える */
  public boolean usesTwoMethods(TokenParams params) {
    Valid.all(params);
    // session/token-request/two-methods: Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする
    return switch (params.header()) {
      case HeaderCredentials.NoHeader() -> params.bodySecret().equals(new BodySecret.CombinedCredentials());
      case HeaderCredentials.UnusableHeader() -> switch (params.bodySecret()) {
        case BodySecret.NoSecret() -> false;
        case BodySecret.UnreadableSecret() -> true;
        case BodySecret.ReadableSecret(var ignored) -> true;
        case BodySecret.UnsupportedCredentials() -> true;
        case BodySecret.CombinedCredentials() -> true;
      };
      case HeaderCredentials.BasicHeader(var ignored) -> switch (params.bodySecret()) {
        case BodySecret.NoSecret() -> false;
        case BodySecret.UnreadableSecret() -> true;
        case BodySecret.ReadableSecret(var ignored_2) -> true;
        case BodySecret.UnsupportedCredentials() -> true;
        case BodySecret.CombinedCredentials() -> true;
      };
    };
  }

  /** Authorization ヘッダーの Basic の client_id と、本文の client_id が、両方あって異なるか判定する */
  public boolean clientIdsDiffer(TokenParams params) {
    Valid.all(params);
    // session/token-request/client-id-mismatch: Authorization ヘッダーの Basic の client_id と本文の client_id が両方あって異なれば、食い違いとする
    return switch (params.header()) {
      case HeaderCredentials.NoHeader() -> false;
      case HeaderCredentials.UnusableHeader() -> false;
      case HeaderCredentials.BasicHeader(var basic) -> switch (params.client()) {
        case Option.Some(var named) -> !named.equals(basic.client());
        case Option.None() -> false;
      };
    };
  }

  /** トークンリクエストから、認証するクライアントと認証情報を1組にして取り出す。Authorization ヘッダーか本文の client_secret を読み取れない場合、対応しない方法の認証情報がある場合、2つの方法を併用した場合、client_id が無い場合は、None を渡す */
  public Option<PresentedClient> presentedClientOf(TokenParams params) {
    Valid.all(params);
    // session/token-request/presented-header: Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない
    return switch (params.header()) {
      case HeaderCredentials.NoHeader() -> switch (params.client()) {
        // session/token-request/presented-body: Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない
        case Option.Some(var named) -> switch (params.bodySecret()) {
          case BodySecret.NoSecret() -> Option.some(new PresentedClient(named, new ClientCredentials.NoCredentials()));
          case BodySecret.UnreadableSecret() -> Option.none();
          case BodySecret.ReadableSecret(var sent) -> Option.some(
            new PresentedClient(named, new ClientCredentials.PostCredentials(sent))
          );
          case BodySecret.UnsupportedCredentials() -> Option.none();
          case BodySecret.CombinedCredentials() -> Option.none();
        };
        case Option.None() -> Option.none();
      };
      case HeaderCredentials.UnusableHeader() -> Option.none();
      // session/token-request/presented-basic: Basic の client_id と client_secret は、本文に認証情報が無い場合だけ認証に使う
      case HeaderCredentials.BasicHeader(var basic) -> switch (params.bodySecret()) {
        case BodySecret.NoSecret() -> Option.some(
          new PresentedClient(basic.client(), new ClientCredentials.BasicCredentials(basic.secret()))
        );
        case BodySecret.UnreadableSecret() -> Option.none();
        case BodySecret.ReadableSecret(var ignored) -> Option.none();
        case BodySecret.UnsupportedCredentials() -> Option.none();
        case BodySecret.CombinedCredentials() -> Option.none();
      };
    };
  }

  /** トークンリクエストのパラメーターとクライアントの認証を確かめ、コードの交換の入力にする。外側の層は、値の無いパラメーターを先に除き、client には本文の client_id だけを渡す。外側の層は、header には、Authorization ヘッダーが無ければ NoHeader を、Basic の client_id と client_secret を読み取れれば BasicHeader を渡し、値が無いか、Basic 以外の方式か、復号できないか、client_id か client_secret が形式に合わなければ UnusableHeader を渡す。外側の層は、方式の名前の大文字と小文字を区別しない。外側の層は、bodySecret には、本文の client_secret が無ければ NoSecret を、形式に合えば ReadableSecret を、形式に合わなければ UnreadableSecret を渡す。外側の層は、本文に client_assertion か client_assertion_type があれば、値を検証せずに UnsupportedCredentials を渡し、client_secret もあれば CombinedCredentials を渡す。外側の層は、対応しない方法の認証情報を、認証情報が無いものとして渡さない。外側の層は、Authorization ヘッダーが2つ以上あるか、同じ名前のパラメーターが2つ以上あるか、本文の client_id、grant_type、code、redirect_uri、code_verifier のどれかが形式に合わなければ、malformed を true にする。外側の層は、形式に合わない値を、値が無いものとして渡さない */
  public Result<TokenRequest, TokenError> checkTokenRequest(TokenParams params) {
    Valid.all(params);
    // session/token-request/malformed: 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする
    if (params.malformed() || params.grantType().equals(GrantTypeParam.of("")) || usesTwoMethods(params)
      || clientIdsDiffer(params)) {
      return Result.err(TokenError.INVALID_REQUEST);
    }
    // session/token-request/grant-type: 対応しない grant_type は、unsupported_grant_type の失敗にする
    if (SUPPORTED_GRANT_TYPES.contains(params.grantType())) {
      return switch (presentedClientOf(params)) {
        case Option.Some(var presented) -> {
          // session/token-request/client-authenticated: クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする
          if (clientAuthenticated(presented.client(), presented.credentials())) {
            // session/token-request/code-missing: code が無ければ、invalid_request の失敗にする
            yield switch (params.code()) {
              // session/token-request/redirect-uri-missing: redirect_uri が無ければ、invalid_request の失敗にする
              case Option.Some(var code) -> switch (params.redirectUri()) {
                case Option.Some(var uri) -> Result.ok(
                  new TokenRequest(
                    codeIdOf(code),
                    new ExchangeInput(presented.client(), presented.credentials(), uri, params.verifier())
                  )
                );
                case Option.None() -> Result.err(TokenError.INVALID_REQUEST);
              };
              case Option.None() -> Result.err(TokenError.INVALID_REQUEST);
            };
          }
          yield Result.err(TokenError.INVALID_CLIENT);
        }
        // session/token-request/client-missing: 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする
        case Option.None() -> Result.err(TokenError.INVALID_CLIENT);
      };
    }
    return Result.err(TokenError.UNSUPPORTED_GRANT_TYPE);
  }

  /** コードの交換の失敗を、トークンエンドポイントのエラーにする。該当するコードが無ければ None を渡す */
  public TokenError tokenErrorOf(Option<ExchangeError> failure) {
    Valid.all(failure);
    return switch (failure) {
      // session/http/exchange-error: 認証の失敗は invalid_client とし、無効なコードと使用済みのコードは区別せず invalid_grant とする
      case Option.Some(var reason) -> switch (reason) {
        case ExchangeError.InvalidClient() -> TokenError.INVALID_CLIENT;
        case ExchangeError.InvalidGrant() -> TokenError.INVALID_GRANT;
        case ExchangeError.CodeReplayed() -> TokenError.INVALID_GRANT;
      };
      // session/http/unknown-code: 存在しないコードは、無効なコードと同じ invalid_grant とする
      case Option.None() -> TokenError.INVALID_GRANT;
    };
  }

  /** トークンエンドポイントのエラーを、状態コードとヘッダーを持つ応答にする */
  public TokenErrorResponse tokenErrorResponse(TokenError error) {
    Valid.all(error);
    // session/http/token-error: トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す
    return switch (error) {
      case INVALID_REQUEST -> new TokenErrorResponse(
        BAD_REQUEST_STATUS,
        ErrorCode.of("invalid_request"),
        Option.none(),
        NO_STORE,
        NO_CACHE
      );
      case INVALID_CLIENT -> new TokenErrorResponse(
        UNAUTHORIZED_STATUS,
        ErrorCode.of("invalid_client"),
        Option.some(CLIENT_CHALLENGE),
        NO_STORE,
        NO_CACHE
      );
      case INVALID_GRANT -> new TokenErrorResponse(
        BAD_REQUEST_STATUS,
        ErrorCode.of("invalid_grant"),
        Option.none(),
        NO_STORE,
        NO_CACHE
      );
      case UNSUPPORTED_GRANT_TYPE -> new TokenErrorResponse(
        BAD_REQUEST_STATUS,
        ErrorCode.of("unsupported_grant_type"),
        Option.none(),
        NO_STORE,
        NO_CACHE
      );
    };
  }

  /** 成功したトークン応答のうち、ID Token の署名を除く部分を作る */
  public TokenResponse tokenResponse(AccessToken accessToken, Token token, long now) {
    Valid.all(accessToken, token, now);
    return new TokenResponse(
      SUCCESS_STATUS,
      accessToken,
      BEARER,
      Ints.sub(token.expiresAt(), now),
      grantedScope(token.scopes()),
      NO_STORE,
      NO_CACHE
    );
  }

  /** OP のメタデータを、設定と、検証に使う定数から作る。組み込むアプリケーションは、このメタデータを返す discovery の成功の応答と、JWK Set の成功の応答に、状態コードとして successStatus を使う */
  public ProviderMetadata providerMetadata() {
    return new ProviderMetadata(
      config.issuer(),
      config.endpoints().authorization(),
      config.endpoints().token(),
      config.endpoints().userInfo(),
      config.endpoints().jwks(),
      SUPPORTED_SCOPES.map(scope -> scopeToken(scope)),
      SUBJECT_CLAIMS.union(ID_TOKEN_CLAIM_NAMES).union(PROFILE_CLAIMS).union(EMAIL_CLAIMS).union(ADDRESS_CLAIMS).union(
        PHONE_CLAIMS
      ).union(
        /* session/discovery/acr-claim */ switch (config.authenticationContext()) {
          case Option.Some(var ignored) -> ValueSet.of(ClaimName.of("acr"));
          case Option.None() -> ValueSet.of();
        }
      ),
      SUPPORTED_RESPONSE_TYPES,
      ValueSet.of(MetadataValue.of("query")),
      SUPPORTED_GRANT_TYPES,
      ValueSet.of(MetadataValue.of("public")),
      SIGNING_ALGORITHMS,
      ValueSet.of(
        MetadataValue.of("client_secret_basic"),
        MetadataValue.of("client_secret_post"),
        MetadataValue.of("none")
      ),
      SUPPORTED_CHALLENGE_METHODS,
      ValueSet.of(
        MetadataValue.of("none"),
        MetadataValue.of("login"),
        MetadataValue.of("consent"),
        MetadataValue.of("select_account"),
        MetadataValue.of("create")
      ),
      REQUEST_OBJECT_SUPPORTED,
      REQUEST_OBJECT_SUPPORTED,
      ISS_IN_RESPONSE_SUPPORTED,
      clientDocumentsEnabled(),
      /* session/discovery/acr-values */ switch (config.authenticationContext()) {
        case Option.Some(var context) -> Option.some(ValueSet.of(context.value()));
        case Option.None() -> Option.none();
      }
    );
  }

  /** 値がある住所のメンバーを加える */
  public ValueMap<AddressMember, AddressText> withAddressMember(
    ValueMap<AddressMember, AddressText> members,
    AddressMember member,
    Option<AddressText> text
  ) {
    Valid.all(members, member, text);
    // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
    return switch (text) {
      case Option.Some(var held) -> members.put(member, held);
      case Option.None() -> members;
    };
  }

  /** 住所の属性から address のクレームの値を作る。値のあるメンバーが無ければ作らない */
  public Option<ClaimValue> addressValueOf(PostalAddress postal) {
    Valid.all(postal);
    ValueMap<AddressMember, AddressText> members = Let.<ValueMap<AddressMember, AddressText>, ValueMap<AddressMember, AddressText>>in(
      withAddressMember(ValueMap.ofEntries(), AddressMember.of("formatted"), postal.formatted()),
      members1 -> {
        ValueMap<AddressMember, AddressText> members2 = withAddressMember(
          members1,
          AddressMember.of("street_address"),
          postal.streetAddress()
        );
        ValueMap<AddressMember, AddressText> members3 = withAddressMember(
          members2,
          AddressMember.of("locality"),
          postal.locality()
        );
        ValueMap<AddressMember, AddressText> members4 = withAddressMember(
          members3,
          AddressMember.of("region"),
          postal.region()
        );
        ValueMap<AddressMember, AddressText> members5 = withAddressMember(
          members4,
          AddressMember.of("postal_code"),
          postal.postalCode()
        );
        ValueMap<AddressMember, AddressText> members6 = withAddressMember(
          members5,
          AddressMember.of("country"),
          postal.country()
        );
        return members6;
      }
    );
    // session/user-info/omit-empty-address: 住所のメンバーがすべて無ければ、address ごと省く
    if (members.keys().size() > 0L) {
      return Option.some(new ClaimValue.Address(members));
    }
    return Option.none();
  }

  /** 値があるクレームを加える */
  public ValueMap<ClaimName, ClaimValue> withClaim(
    ValueMap<ClaimName, ClaimValue> claims,
    ClaimName claimName,
    Option<ClaimValue> value
  ) {
    Valid.all(claims, claimName, value);
    // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
    return switch (value) {
      case Option.Some(var held) -> claims.put(claimName, held);
      case Option.None() -> claims;
    };
  }

  /** 利用者の属性から、値があるクレームをすべて作る。返してよいかは判定しない */
  public ValueMap<ClaimName, ClaimValue> claimValues(AccountClaims attributes) {
    Valid.all(attributes);
    ValueMap<ClaimName, ClaimValue> claims1 = withClaim(
      ValueMap.ofEntries(),
      ClaimName.of("name"),
      /* session/user-info/omit-missing-claim */ switch (attributes.name()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Text(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims2 = withClaim(
      claims1,
      ClaimName.of("family_name"),
      /* session/user-info/omit-missing-claim */ switch (attributes.familyName()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Text(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims3 = withClaim(
      claims2,
      ClaimName.of("given_name"),
      /* session/user-info/omit-missing-claim */ switch (attributes.givenName()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Text(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims4 = withClaim(
      claims3,
      ClaimName.of("middle_name"),
      /* session/user-info/omit-missing-claim */ switch (attributes.middleName()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Text(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims5 = withClaim(
      claims4,
      ClaimName.of("nickname"),
      /* session/user-info/omit-missing-claim */ switch (attributes.nickname()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Text(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims6 = withClaim(
      claims5,
      ClaimName.of("preferred_username"),
      /* session/user-info/omit-missing-claim */ switch (attributes.preferredUsername()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Text(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims7 = withClaim(
      claims6,
      ClaimName.of("profile"),
      /* session/user-info/omit-missing-claim */ switch (attributes.profile()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Link(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims8 = withClaim(
      claims7,
      ClaimName.of("picture"),
      /* session/user-info/omit-missing-claim */ switch (attributes.picture()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Link(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims9 = withClaim(
      claims8,
      ClaimName.of("website"),
      /* session/user-info/omit-missing-claim */ switch (attributes.website()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Link(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims10 = withClaim(
      claims9,
      ClaimName.of("gender"),
      /* session/user-info/omit-missing-claim */ switch (attributes.gender()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Text(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims11 = withClaim(
      claims10,
      ClaimName.of("birthdate"),
      /* session/user-info/omit-missing-claim */ switch (attributes.birthdate()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Date(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims12 = withClaim(
      claims11,
      ClaimName.of("zoneinfo"),
      /* session/user-info/omit-missing-claim */ switch (attributes.zoneinfo()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Zone(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims13 = withClaim(
      claims12,
      ClaimName.of("locale"),
      /* session/user-info/omit-missing-claim */ switch (attributes.locale()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Language(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims14 = withClaim(
      claims13,
      ClaimName.of("updated_at"),
      /* session/user-info/omit-missing-claim */ switch (attributes.updatedAt()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Timestamp(held));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims15 = withClaim(
      claims14,
      ClaimName.of("email"),
      /* session/user-info/omit-missing-claim */ switch (attributes.email()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Email(held.address()));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims16 = withClaim(
      claims15,
      ClaimName.of("email_verified"),
      /* session/user-info/omit-missing-claim */ switch (attributes.email()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Verified(held.verified()));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims17 = withClaim(
      claims16,
      ClaimName.of("address"),
      /* session/user-info/omit-missing-claim */ switch (attributes.address()) {
        case Option.Some(var held) -> addressValueOf(held);
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims18 = withClaim(
      claims17,
      ClaimName.of("phone_number"),
      /* session/user-info/omit-missing-claim */ switch (attributes.phone()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Phone(held.number()));
        case Option.None() -> Option.none();
      }
    );
    ValueMap<ClaimName, ClaimValue> claims19 = withClaim(
      claims18,
      ClaimName.of("phone_number_verified"),
      /* session/user-info/omit-missing-claim */ switch (attributes.phone()) {
        case Option.Some(var held) -> Option.some(new ClaimValue.Verified(held.verified()));
        case Option.None() -> Option.none();
      }
    );
    return claims19;
  }

  /** アクセストークンが失効していないか判定する */
  public boolean tokenActive(Token token) {
    Valid.all(token);
    // session/access-token/not-revoked: 失効したアクセストークンは使えない
    return switch (token.state()) {
      case TokenState.Active() -> true;
      case TokenState.Revoked() -> false;
    };
  }

  /** アクセストークンが有効期限内か判定する */
  public boolean tokenFresh(Token token, long now) {
    Valid.all(token, now);
    // session/access-token/not-expired: 有効期限を過ぎたアクセストークンは使えない
    return now < token.expiresAt();
  }

  /** 同意した scope から、UserInfo で返してよいクレームの名前を決める。sub は含めない */
  public ValueSet<ClaimName> releasedClaims(ValueSet<Scope> scopes) {
    Valid.all(scopes);
    return (/* session/user-info/released-by-profile */ scopes.contains(Scope.PROFILE)
      ? PROFILE_CLAIMS
      : ValueSet.<ClaimName>of()).union(
      /* session/user-info/released-by-email */ scopes.contains(Scope.EMAIL) ? EMAIL_CLAIMS : ValueSet.of()
    ).union(
      /* session/user-info/released-by-address */ scopes.contains(Scope.ADDRESS) ? ADDRESS_CLAIMS : ValueSet.of()
    ).union(/* session/user-info/released-by-phone */ scopes.contains(Scope.PHONE) ? PHONE_CLAIMS : ValueSet.of());
  }

  /** 同意した scope と利用者の属性から、UserInfo で返すクレームの名前と値を決める。sub は含めない */
  public ValueMap<ClaimName, ClaimValue> releasedValues(ValueSet<Scope> scopes, AccountClaims attributes) {
    Valid.all(scopes, attributes);
    ValueMap<ClaimName, ClaimValue> available = claimValues(attributes);
    return releasedClaims(scopes).filter(
      claim -> /* session/user-info/released-with-value */ available.containsKey(claim)
    ).associateWith(claim -> available.get(claim));
  }

  /** UserInfo のリクエストから、アクセストークンの識別子を求める */
  public Result<TokenId, BearerError> checkBearerRequest(BearerParams params) {
    Valid.all(params);
    // session/bearer/malformed: 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする
    if (params.malformed()) {
      return Result.err(BearerError.INVALID_REQUEST);
    }
    return switch (params.token()) {
      // session/bearer/missing: アクセストークンが無ければ、認証されていないリクエストとして扱う
      case PresentedToken.NoToken() -> Result.err(BearerError.UNAUTHENTICATED);
      // session/bearer/unreadable: 形式に合わないアクセストークンは、invalid_token の失敗にする
      case PresentedToken.UnreadableToken() -> Result.err(BearerError.INVALID_TOKEN);
      // session/bearer/digest: アクセストークンは、ダイジェストで探す
      case PresentedToken.ReadableToken(var value) -> Result.ok(tokenIdOf(value));
    };
  }

  /** アクセストークンが使えるか確かめ、返すクレームを決める。該当するトークンが無ければ found に None を、トークンの利用者がいなければ attributes に None を渡す */
  public Result<UserInfo, UserInfoError> userInfo(Option<Token> found, long now, Option<AccountClaims> attributes) {
    Valid.all(found, now, attributes);
    return switch (found) {
      case Option.Some(var token) -> {
        if (tokenActive(token) && tokenFresh(token, now)) {
          yield switch (attributes) {
            case Option.Some(var known) -> {
              // session/user-info/account-mismatch: アクセストークンの利用者と異なる利用者の属性は返さず、組み込む側の不具合として失敗にする
              if (known.account().equals(token.account())) {
                yield Result.ok(
                  new UserInfo(SUCCESS_STATUS, token.account(), releasedValues(token.scopes(), known), NO_STORE)
                );
              }
              yield Result.err(new UserInfoError.AccountMismatch());
            }
            // session/user-info/unknown-account: 利用者がいなくなったアクセストークンは、使えないトークンと同じ invalid_token とする
            case Option.None() -> Result.err(new UserInfoError.Rejected(BearerError.INVALID_TOKEN));
          };
        }
        yield Result.err(new UserInfoError.Rejected(BearerError.INVALID_TOKEN));
      }
      // session/user-info/unknown-token: 発行していないアクセストークンは、使えないトークンと同じ invalid_token とする
      case Option.None() -> Result.err(new UserInfoError.Rejected(BearerError.INVALID_TOKEN));
    };
  }

  /** UserInfo のエラーを、状態コードと WWW-Authenticate を持つ応答にする */
  public BearerErrorResponse bearerErrorResponse(BearerError error) {
    Valid.all(error);
    // session/bearer/error-response: 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない
    return switch (error) {
      case UNAUTHENTICATED -> new BearerErrorResponse(
        UNAUTHORIZED_STATUS,
        HeaderValue.of("Bearer realm=\"op\""),
        NO_STORE
      );
      case INVALID_REQUEST -> new BearerErrorResponse(
        BAD_REQUEST_STATUS,
        HeaderValue.of("Bearer realm=\"op\", error=\"invalid_request\""),
        NO_STORE
      );
      case INVALID_TOKEN -> new BearerErrorResponse(
        UNAUTHORIZED_STATUS,
        HeaderValue.of("Bearer realm=\"op\", error=\"invalid_token\""),
        NO_STORE
      );
    };
  }

  /** UserInfo の失敗を、状態コードと、付ける場合は WWW-Authenticate を持つ応答にする */
  public UserInfoErrorResponse userInfoErrorResponse(UserInfoError error) {
    Valid.all(error);
    // session/user-info/error-response: Bearer の認証の失敗は Bearer のエラー応答で返し、別の利用者の属性を渡された失敗は WWW-Authenticate を付けずに HTTP 500 で返す
    return switch (error) {
      case UserInfoError.Rejected(var failure) -> {
        BearerErrorResponse rejected = bearerErrorResponse(failure);
        yield new UserInfoErrorResponse(rejected.status(), Option.some(rejected.challenge()), rejected.cacheControl());
      }
      case UserInfoError.AccountMismatch() -> new UserInfoErrorResponse(SERVER_ERROR_STATUS, Option.none(), NO_STORE);
    };
  }

  /** 設定で渡すアクセストークンの有効期間が、許す範囲にあるか判定する */
  public boolean accessTokenLifetimeAllowed(Duration lifetime) {
    Valid.all(lifetime);
    // session/config/access-token-lifetime: アクセストークンの有効期間は、1秒以上1時間以下とする
    return lifetime.seconds() > 0L && lifetime.seconds() <= 3600L;
  }

  /** 設定で渡す認可コードの有効期間が、許す範囲にあるか判定する */
  public boolean codeLifetimeAllowed(Duration lifetime) {
    Valid.all(lifetime);
    // session/config/code-lifetime: 認可コードの有効期間は、1秒以上10分以下とする
    return lifetime.seconds() > 0L && lifetime.seconds() <= 600L;
  }

  /** ログインの画面に、認証できるアカウントが決まっていれば必須として、ログイン済みが1つなら候補として渡す */
  public LoginTarget loginTargetOf(Option<AccountId> hint, Option<AccountId> selected, ValueSet<AccountId> loggedIn) {
    Valid.all(hint, selected, loggedIn);
    // session/response/login-required-by-selection: 選択済みのアカウントがあれば、そのアカウントを必須とする
    return switch (selected) {
      case Option.Some(var chosen) -> new LoginTarget.Required(chosen);
      // session/response/login-required-by-hint: 選択済みが無く id_token_hint があれば、そのアカウントを必須とする
      case Option.None() -> switch (hint) {
        case Option.Some(var hinted) -> new LoginTarget.Required(hinted);
        // session/response/login-suggested: 必須のアカウントが無ければ、ログイン済みが1つのときはそのアカウントを候補とし、ほかは指定しない
        case Option.None() -> switch (soleCandidate(loggedIn)) {
          case Option.Some(var only) -> new LoginTarget.Suggested(only);
          case Option.None() -> new LoginTarget.AnyAccount();
        };
      };
    };
  }

  /** 次に必要な操作の画面に、表示に必要な値だけを渡す */
  public Screen interactionScreen(Operation operation, AuthRequest req, PendingState pending, Context ctx) {
    Valid.all(operation, req, pending, ctx);
    // session/response/screen-values: 画面には、操作の種類ごとに、表示に必要な値だけを渡す
    return switch (operation) {
      case CREATE -> new Screen.Create();
      case SELECT_ACCOUNT -> new Screen.SelectAccount(selectableAccounts(req.idTokenHint(), ctx.session().keys()));
      case LOGIN -> new Screen.Login(loginTargetOf(req.idTokenHint(), pending.selected(), ctx.session().keys()));
      case CONSENT -> new Screen.Consent(
        new ConsentScreen(
          soleCandidate(candidates(req.idTokenHint(), pending.selected(), ctx.session().keys())),
          req.scopes()
        )
      );
    };
  }

  /** 失敗したリクエストの応答を決める */
  public AuthorizationResponse failureResponse(AuthRequest req, Failure failure) {
    Valid.all(req, failure);
    return switch (failure) {
      // session/http/redirect-error: リダイレクトで返すと決めた失敗は、エラーを redirect_uri へ返す
      case Failure.Redirected(var error) -> new AuthorizationResponse.Redirect(
        redirectOf(req, new AuthorizationResult.ErrorReturned(errorCodeOf(error)))
      );
      // session/http/no-redirect: 宛先を信頼できない失敗は、リダイレクトせずに返す
      case Failure.NotRedirected(var reason) -> new AuthorizationResponse.ShowError(errorPage(pageReasonOf(reason)));
    };
  }

  /** 応答を決める対象のリクエストを返す。期限を過ぎたリクエストは、存在しないリクエストとして None にする */
  public Option<AuthRequest> availableRequest(Option<AuthRequest> request, long now) {
    Valid.all(request, now);
    return switch (request) {
      case Option.Some(var req) -> {
        // session/response/expired-as-unknown: 期限を過ぎたリクエストへの応答は、リクエストの状態によらず、存在しないリクエストへの応答と同じにする
        if (requestFresh(req, now)) {
          yield Option.some(req);
        }
        yield Option.none();
      }
      case Option.None() -> Option.none();
    };
  }

  /** 操作待ちのリクエストか、失敗をリダイレクトで返すと決めたリクエストで、クライアントが開始時の出どころのまま有効でないか判定する */
  public boolean registrationWithdrawn(AuthRequest req) {
    Valid.all(req);
    // session/response/withdrawn-by-state: 発行済みのリクエストの応答は、クライアントの有効性で変えない
    return switch (req.state()) {
      case RequestState.Pending(var ignored) -> !registrationStillValid(req);
      case RequestState.Issued(var ignored) -> false;
      // session/response/withdrawn-redirect: 失敗のリクエストは、リダイレクトで返すと決めたものだけを、クライアントの有効性で判定する
      case RequestState.Failed(var failure) -> switch (failure) {
        case Failure.Redirected(var ignored) -> !registrationStillValid(req);
        case Failure.NotRedirected(var ignored) -> false;
      };
    };
  }

  /** 認可リクエストの状態と、操作したブラウザから、ブラウザに返す応答を決める。request には、識別子に対応するリクエストが無ければ None を渡す。期限を過ぎたリクエストには、存在しないリクエストと同じ応答を返す。操作待ちか、リダイレクトで返すと決めた失敗のリクエストで、クライアントが開始時の出どころのまま有効でなければ、リダイレクトせずに、理由を UnknownClient とする画面を返す。presented には、ブラウザが送ったリクエストの Cookie の値のダイジェストを渡し、Cookie が無ければ None を渡す。issued には、この操作で発行した認可コードを渡し、refusal には、この操作を拒否した理由を渡す。画面と発行の完了の要求の discovered は、文書で登録したクライアントのときだけ Some になる。discovered の値は clientPresentation が決める */
  public AuthorizationResponse authorizationResponse(AuthorizationResponseInput input) {
    Valid.all(input);
    return switch (availableRequest(input.request(), input.now())) {
      case Option.Some(var req) -> {
        // session/response/same-browser: リクエストの状態に応じた応答は、開始時に発行した Cookie の値を示すブラウザにだけ返し、ほかのブラウザには固定の画面を返す
        if (originMatches(input.presented(), req)) {
          AuthorizationResponse answered = /* session/http/authorization-response */ switch (req.state()) {
            // session/response/next-step: 操作待ちなら、次に必要な操作の画面を返し、必要な操作が済んでいれば、発行の完了を求める
            case RequestState.Pending(var pending) -> switch (nextOperation(
              req,
              pending,
              input.context(),
              input.now()
            )) {
              case Decision.NeedsOperation(var needed) -> new AuthorizationResponse.Interact(
                new InteractionPage(
                  SUCCESS_STATUS,
                  req.client(),
                  clientPresentation(req.client(), req.redirectUri()),
                  interactionScreen(needed, req, pending, input.context()),
                  input.refusal()
                )
              );
              case Decision.Ready(var ignored) -> new AuthorizationResponse.Complete(
                new CompletionPage(clientPresentation(req.client(), req.redirectUri()))
              );
            };
            case RequestState.Issued(var codeId) -> switch (input.issued()) {
              case Option.Some(var code) -> {
                // session/http/issued-code: 返す認可コードは、このリクエストに発行したものに限る
                if (codeIdOf(code).equals(codeId)) {
                  yield new AuthorizationResponse.Redirect(redirectOf(req, new AuthorizationResult.CodeIssued(code)));
                }
                yield new AuthorizationResponse.ShowError(errorPage(PageReason.ALREADY_COMPLETED));
              }
              // session/http/already-completed: 発行した操作の応答でなければ、認可コードを返さず、完了したことを示す
              case Option.None() -> new AuthorizationResponse.ShowError(errorPage(PageReason.ALREADY_COMPLETED));
            };
            case RequestState.Failed(var failure) -> failureResponse(req, failure);
          };
          // session/response/registration-withdrawn: 開始時の出どころでクライアントが有効でないリクエストには、操作の画面も失敗のリダイレクトも返さず、未知のクライアントの画面を返す
          if (registrationWithdrawn(req)) {
            yield new AuthorizationResponse.ShowError(errorPage(PageReason.UNKNOWN_CLIENT));
          }
          yield answered;
        }
        yield new AuthorizationResponse.ShowError(errorPage(PageReason.UNKNOWN_REQUEST));
      }
      // session/response/unknown-request: 存在しないリクエストの識別子には、固定の画面を返す
      case Option.None() -> new AuthorizationResponse.ShowError(errorPage(PageReason.UNKNOWN_REQUEST));
    };
  }

  /** 認可リクエストの開始の応答に含める、リクエストの Cookie の値と Max-Age を決める。リクエストが操作待ちで、値のダイジェストが記録した値と一致すれば、開始を呼び直したときも値を返す。Max-Age は、期限までの残り秒数である */
  public Option<RequestCookie> requestCookieOf(Option<AuthRequest> request, RequestSecret secret, long now) {
    Valid.all(request, secret, now);
    return switch (request) {
      // session/response/request-cookie-max-age: リクエストの Cookie の値を返すときは、期限までの残り秒数を Max-Age として含める
      case Option.Some(var req) -> (/* session/response/request-cookie-pending */ (switch (req.state()) {
        case RequestState.Pending(var ignored) -> true;
        case RequestState.Issued(var ignored) -> false;
        case RequestState.Failed(var ignored) -> false;
      })
        && /* session/response/request-cookie-match */ originMatches(Option.some(requestBindingOf(secret)), req))
        ? Option.some(new RequestCookie(secret, Ints.sub(req.expiresAt(), now)))
        : Option.none();
      // session/response/no-request-cookie-without-request: リクエストが無ければ、リクエストの Cookie の値を返さない
      case Option.None() -> Option.none();
    };
  }

  /** 設定で渡すリクエストの Cookie の本数の上限が、許す範囲にあるか判定する */
  public boolean requestCookieLimitAllowed(long limit) {
    Valid.all(limit);
    // session/config/request-cookie-limit: リクエストの Cookie の本数の上限は、2以上49以下とする
    return limit >= 2L && limit <= 49L;
  }

  /** 識別子に対応するリクエストの記録を返す。記録が無ければ None を返す */
  public Option<AuthRequest> recordedRequest(ValueMap<RequestId, AuthRequest> requests, RequestId rid) {
    Valid.all(requests, rid);
    // session/response/recorded-request: 識別子に対応する記録が無ければ、存在しないリクエストとして扱う
    if (requests.containsKey(rid)) {
      return Option.some(requests.get(rid));
    }
    return Option.none();
  }

  /** ブラウザが送ったリクエストの Cookie を、本数に数えるか判定する。リクエストの続行に使える Cookie だけを数える */
  public boolean requestCookieCounted(Option<AuthRequest> request, Option<RequestBindingId> presented, long now) {
    Valid.all(request, presented, now);
    return switch (request) {
      case Option.Some(var req) -> /* session/response/count-fresh-request-cookie */ requestFresh(req, now)
        && /* session/response/count-matching-request-cookie */ originMatches(presented, req)
        && /* session/response/count-pending-request-cookie */ (switch (req.state()) {
          case RequestState.Pending(var ignored) -> true;
          case RequestState.Issued(var ignored) -> false;
          case RequestState.Failed(var ignored) -> false;
        });
      // session/response/count-recorded-request-cookie: 記録の無いリクエストの Cookie は、本数に数えず、削除の対象にする
      case Option.None() -> false;
    };
  }

  /** ブラウザが送ったリクエストの Cookie のうち、残せる本数を決める。issued には、この開始で発行する Cookie を渡す */
  public long requestCookieCapacity(Option<RequestCookie> issued) {
    Valid.all(issued);
    // session/response/count-issued-request-cookie: この開始で Cookie を発行するときは、発行する1本を含めて上限に収める
    return switch (issued) {
      case Option.Some(var ignored) -> Ints.sub(config.requestCookieLimit(), 1L);
      case Option.None() -> config.requestCookieLimit();
    };
  }

  /** リクエストの期限のうち、最も早いものを求める。first には、比較を始めるリクエストの識別子を渡す */
  public long earliestRequestExpiry(
    ValueMap<RequestId, AuthRequest> requests,
    ValueSet<RequestId> rids,
    RequestId first
  ) {
    Valid.all(requests, rids, first);
    return rids.<Long>fold(
      requests.get(first).expiresAt(),
      (earliest, rid) -> {
        // session/response/earliest-request-expiry: 本数に数える Cookie の新旧は、リクエストの期限で比べる
        if (requests.get(rid).expiresAt() < earliest) {
          return requests.get(rid).expiresAt();
        }
        return earliest;
      }
    );
  }

  /** 残す候補のリクエストの Cookie から、期限が expiry のものをすべて落とし、落とした期限を記録する */
  public RequestCookieRetention dropRequestCookiesAt(
    ValueMap<RequestId, AuthRequest> requests,
    ValueSet<RequestId> held,
    long expiry
  ) {
    Valid.all(requests, held, expiry);
    return new RequestCookieRetention(
      held.<ValueSet<RequestId>>fold(
        held,
        (kept, rid) -> {
          // session/response/drop-request-cookies-of-same-expiry: 期限が同じ Cookie は、識別子で順序を決めず、まとめて落とす
          if (requests.get(rid).expiresAt() == expiry) {
            return kept.exclude(ValueSet.of(rid));
          }
          return kept;
        }
      ),
      Option.some(expiry)
    );
  }

  /** 本数に数えるリクエストの Cookie を1本加えて、残す候補を決め直す。候補が残せる本数を超えたら、期限が最も早い候補を落とす。retention の droppedUntil は、それまでに落とした Cookie の最も遅い期限である */
  public RequestCookieRetention retainRequestCookie(
    ValueMap<RequestId, AuthRequest> requests,
    RequestCookieRetention retention,
    RequestId rid,
    long capacity
  ) {
    Valid.all(requests, retention, rid, capacity);
    ValueSet<RequestId> held = retention.candidates().union(ValueSet.of(rid));
    // session/response/skip-older-request-cookie: 落とした Cookie と期限が同じか、それより早い Cookie は残さない
    if (switch (retention.droppedUntil()) {
      case Option.Some(var dropped) -> requests.get(rid).expiresAt() <= dropped;
      case Option.None() -> false;
    }) {
      return retention;
    }
    // session/response/retain-newer-request-cookie: 候補の数が残せる本数以下なら、候補をすべて残す
    if (held.size() <= capacity) {
      return retention.withCandidates(held);
    }
    return dropRequestCookiesAt(requests, held, earliestRequestExpiry(requests, held, rid));
  }

  /** ブラウザが送ったリクエストの Cookie のうち、ブラウザに残すものの識別子を集める。excluded には、対象から除くリクエストの識別子を渡し、capacity には、残せる本数を渡す。残すのは、本数に数える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものである。結果は、Cookie を調べる順序によらない */
  public ValueSet<RequestId> retainedRequestCookies(
    ValueMap<RequestId, AuthRequest> requests,
    ValueMap<RequestId, Option<RequestBindingId>> requestCookies,
    RequestId excluded,
    long now,
    long capacity
  ) {
    Valid.all(requests, requestCookies, excluded, now, capacity);
    return requestCookies.keys().exclude(ValueSet.of(excluded)).<RequestCookieRetention>fold(
      new RequestCookieRetention(ValueSet.of(), Option.none()),
      (retention, rid) -> requestCookieCounted(recordedRequest(requests, rid), requestCookies.get(rid), now)
        ? retainRequestCookie(requests, retention, rid, capacity)
        : retention
    ).candidates();
  }

  /** 認可リクエストの開始の応答で、ブラウザから削除するリクエストの Cookie の識別子を決める。rid には、この開始のリクエストの識別子を渡す。このリクエストの Cookie と、残す Cookie を除いて、ブラウザが送ったすべてのリクエストの Cookie を削除の対象にする */
  public ValueSet<RequestId> removedRequestCookies(
    ValueMap<RequestId, AuthRequest> requests,
    ValueMap<RequestId, Option<RequestBindingId>> requestCookies,
    RequestId rid,
    long now,
    Option<RequestCookie> issued
  ) {
    Valid.all(requests, requestCookies, rid, now, issued);
    return requestCookies.keys().exclude(ValueSet.of(rid)).exclude(
      retainedRequestCookies(requests, requestCookies, rid, now, requestCookieCapacity(issued))
    );
  }

  /** 認可リクエストの開始の応答を決める。requests には、この開始のリクエストと、requestCookies の識別子に対応するリクエストの記録を渡す。secret には、この開始のために作ったリクエストの Cookie の値を渡し、開始を呼び直すときは同じ値を渡す。requestCookies には、ブラウザが送ったリクエストの Cookie を、Cookie の名前から作った識別子と、値から作ったダイジェストの組で渡す。値を読み取れない Cookie には None を渡す。requestCookie が Some のときだけ、組み込むアプリケーションは、secret を Cookie の値とし、maxAge を Cookie の Max-Age とする。組み込むアプリケーションは、removedCookies の識別子に対応する Cookie を、ブラウザから削除する。名前から識別子を作れないリクエストの Cookie は、渡さずに削除する */
  public StartResponse startResponse(
    ValueMap<RequestId, AuthRequest> requests,
    RequestId rid,
    RequestSecret secret,
    ValueMap<RequestId, Option<RequestBindingId>> requestCookies,
    Context context,
    long now,
    Option<AuthorizationCode> issued,
    Option<Refusal> refusal
  ) {
    Valid.all(requests, rid, secret, requestCookies, context, now, issued, refusal);
    Option<AuthRequest> request = recordedRequest(requests, rid);
    Option<RequestCookie> requestCookie = requestCookieOf(availableRequest(request, now), secret, now);
    return new StartResponse(
      authorizationResponse(
        new AuthorizationResponseInput(request, Option.some(requestBindingOf(secret)), context, now, issued, refusal)
      ),
      requestCookie,
      removedRequestCookies(requests, requestCookies, rid, now, requestCookie)
    );
  }

  /** ログインと新規登録の応答に含める、ログイン状態の Cookie の値を決める。リクエストの Cookie の値が一致し、新しい値のログイン状態に対象のアカウントがあれば、操作を適用しなかった呼び直しでも値を返す */
  public Option<BrowserSecret> loginCookieOf(
    Option<AuthRequest> request,
    Option<RequestBindingId> presented,
    ValueMap<AccountId, Long> renewedSession,
    AccountId account,
    BrowserSecret secret
  ) {
    Valid.all(request, presented, renewedSession, account, secret);
    return switch (request) {
      case Option.Some(var req) -> (/* session/response/login-cookie-request */ originMatches(presented, req)
        && /* session/response/login-cookie-signed-in */ renewedSession.containsKey(account))
        ? Option.some(secret)
        : Option.none();
      // session/response/no-login-cookie-without-request: リクエストが無ければ、ログイン状態の Cookie の値を返さない
      case Option.None() -> Option.none();
    };
  }

  /** ログインと新規登録の応答を決める。context には今の Cookie のログイン状態を渡し、secret には、この操作のために作ったログイン状態の Cookie の値を渡す。呼び直すときは同じ値を渡す。renewedSession には、その値のログイン状態を渡す。loginCookie が Some のときだけ、組み込むアプリケーションはその値を Cookie に保存させる。このとき画面は、新しい値のログイン状態で決める */
  public SignInResponse signInResponse(
    Option<AuthRequest> request,
    Option<RequestBindingId> presented,
    Context context,
    ValueMap<AccountId, Long> renewedSession,
    AccountId account,
    BrowserSecret secret,
    long now,
    Option<Refusal> refusal
  ) {
    Valid.all(request, presented, context, renewedSession, account, secret, now, refusal);
    Option<BrowserSecret> loginCookie = loginCookieOf(
      availableRequest(request, now),
      presented,
      renewedSession,
      account,
      secret
    );
    return new SignInResponse(
      authorizationResponse(
        new AuthorizationResponseInput(
          request,
          presented,
          /* session/response/login-cookie-screen */ switch (loginCookie) {
            case Option.Some(var ignored) -> context.withSession(renewedSession);
            case Option.None() -> context;
          },
          now,
          Option.none(),
          refusal
        )
      ),
      loginCookie
    );
  }

  /** 認可リクエストの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない。アプリケーションは、リクエストの期限を越えて、開始を呼び直さない。記録を消した後に同じ識別子で開始を呼び直すと、saniwa は新しいリクエストを開始する */
  public boolean requestDiscardable(AuthRequest req, long now) {
    Valid.all(req, now);
    // session/discard/expired-request: 認可リクエストの記録は、リクエストの状態によらず、期限を過ぎた後だけ消してよい
    return !requestFresh(req, now);
  }

  /** アクセストークンの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない */
  public boolean tokenDiscardable(Token token, long now) {
    Valid.all(token, now);
    // session/discard/expired-token: アクセストークンの記録は、失効したかによらず、期限を過ぎた後だけ消してよい
    return !tokenFresh(token, now);
  }

  /** 認可コードの記録を消してよいか判定する。tokens には、アクセストークンの記録の Map を渡す。規則は、使用済みのコードに記録した識別子で、発行したトークンの記録を tokens から探す。記録が無ければ、規則はコードの記録を消してよいと判定する。このため、アプリケーションは、すべてのトークンの記録を持つ Map か、規則が参照した記録を保存先から読み込む Map を渡す。一部のトークンの記録だけを、すべての記録を持つ Map として渡してはならない。規則が参照した記録を読み込めなかった場合、アプリケーションは、判定の結果を使わず、コードの記録を消さない。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない */
  public boolean codeDiscardable(Code code, ValueMap<TokenId, Token> tokens, long now) {
    Valid.all(code, tokens, now);
    return switch (code.state()) {
      // session/discard/expired-code: 未使用の認可コードの記録は、コードの期限を過ぎた後だけ消してよい
      case CodeState.Issued() -> !notExpired(code, now);
      case CodeState.Used(var tokenId) -> {
        // session/discard/used-code-without-token: 使用済みの認可コードの記録は、発行したアクセストークンの記録が無ければ消してよい
        if (tokens.containsKey(tokenId)) {
          // session/discard/used-code-with-expired-token: 使用済みの認可コードの記録は、コードの期限によらず、発行したアクセストークンが期限を過ぎた後だけ消してよい
          yield tokenDiscardable(tokens.get(tokenId), now);
        }
        yield true;
      }
    };
  }

  /** startRequestAction の後の状態で、ブラウザに返す応答を決める */
  public StartResponse startRequestActionResponse(
    SessionState state,
    StartRequestActionInput params,
    Option<Refusal> refusal,
    boolean applied
  ) {
    Valid.all(state, params, refusal);
    return startResponse(
      state.requests(),
      params.rid(),
      params.requestSecret(),
      params.requestCookies(),
      new Context(
        state.accounts(),
        state.sessions().containsKey(params.browser()) ? state.sessions().get(params.browser()) : ValueMap.ofEntries(),
        state.consents()
      ),
      state.clock(),
      applied ? Option.some(params.authorizationCode()) : Option.none(),
      refusal
    );
  }

  /** 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む。requestCookies には、ブラウザが送ったリクエストの Cookie の識別子と値のダイジェストを渡す。値を読み取れない Cookie には None を渡す。組み込むアプリケーションは、応答の removedCookies の識別子に対応する Cookie を、ブラウザから削除する。document には、usesMetadataDocument が client について真を返すときだけ、client の URL から取得した応答を渡す。真を返さないときと、応答を受け取れなかったときは None を渡す */
  public StartRequestActionOutcome startRequestAction(SessionState state, StartRequestActionInput params) {
    Valid.all(state, params);
    if (state.requests().containsKey(params.rid())) {
      return new StartRequestActionOutcome.NotApplicable(
        startRequestActionResponse(state, params, Option.none(), false)
      );
    }
    CodeId codeId = codeIdOf(params.authorizationCode());
    RequestBindingId requestBinding = requestBindingOf(params.requestSecret());
    Context ctx = new Context(
      state.accounts(),
      state.sessions().containsKey(params.browser()) ? state.sessions().get(params.browser()) : ValueMap.ofEntries(),
      state.consents()
    );
    StartParams submitted = new StartParams(
      params.browser(),
      params.client(),
      params.uri(),
      params.raw(),
      params.maxAge(),
      params.hint(),
      params.challenge(),
      params.challengeMethod(),
      params.nonce(),
      params.clientState(),
      params.responseType(),
      params.scope(),
      params.requestObject(),
      params.malformed(),
      params.document()
    );
    Started started = startRequest(submitted, ctx, state.clock(), codeId, requestBinding, state.settings());
    return switch (started.code()) {
      case Option.Some(var code) -> {
        if (state.codes().containsKey(codeId)) {
          yield new StartRequestActionOutcome.NotApplicable(
            startRequestActionResponse(state, params, Option.none(), false)
          );
        }
        SessionState nextState = state.withRequests(state.requests().put(params.rid(), started.request())).withCodes(
          state.codes().put(codeId, code)
        );
        yield new StartRequestActionOutcome.Applied(
          new StartRequestActionApplied(nextState, startRequestActionResponse(nextState, params, Option.none(), true))
        );
      }
      case Option.None() -> {
        SessionState nextState = state.withRequests(state.requests().put(params.rid(), started.request()));
        yield new StartRequestActionOutcome.Applied(
          new StartRequestActionApplied(nextState, startRequestActionResponse(nextState, params, Option.none(), true))
        );
      }
    };
  }

  /** selectAccountAction の後の状態で、ブラウザに返す応答を決める */
  public AuthorizationResponse selectAccountActionResponse(
    SessionState state,
    SelectAccountActionInput params,
    Option<Refusal> refusal,
    boolean applied
  ) {
    Valid.all(state, params, refusal);
    return authorizationResponse(
      new AuthorizationResponseInput(
        state.requests().containsKey(params.rid()) ? Option.some(state.requests().get(params.rid())) : Option.none(),
        params.presented(),
        new Context(
          state.accounts(),
          state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
          state.consents()
        ),
        state.clock(),
        Option.none(),
        refusal
      )
    );
  }

  /** ブラウザがログイン済みのアカウントを選択する。開始時と異なるブラウザの操作を含む */
  public SelectAccountActionOutcome selectAccountAction(SessionState state, SelectAccountActionInput params) {
    Valid.all(state, params);
    if (!state.requests().containsKey(params.rid())) {
      return new SelectAccountActionOutcome.NotApplicable(
        selectAccountActionResponse(state, params, Option.none(), false)
      );
    }
    AuthRequest req = state.requests().get(params.rid());
    Context ctx = new Context(
      state.accounts(),
      state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
      state.consents()
    );
    return switch (selectAccount(req, params.presented(), params.account(), ctx, state.clock())) {
      case Result.Ok(var advance) -> {
        SessionState nextState = state.withRequests(state.requests().put(params.rid(), advance.request())).withSessions(
          state.sessions().put(params.actor(), advance.context().session())
        ).withConsents(advance.context().consents()).withAccounts(advance.context().accounts());
        yield new SelectAccountActionOutcome.Applied(
          new SelectAccountActionApplied(nextState, selectAccountActionResponse(nextState, params, Option.none(), true))
        );
      }
      case Result.Err(var error) -> new SelectAccountActionOutcome.Refused(
        new SelectAccountActionRefused(error, selectAccountActionResponse(state, params, Option.some(error), false))
      );
    };
  }

  /** loginAction の後の状態で、ブラウザに返す応答を決める */
  public SignInResponse loginActionResponse(
    SessionState state,
    LoginActionInput params,
    Option<Refusal> refusal,
    boolean applied
  ) {
    Valid.all(state, params, refusal);
    return signInResponse(
      state.requests().containsKey(params.rid()) ? Option.some(state.requests().get(params.rid())) : Option.none(),
      params.presented(),
      new Context(
        state.accounts(),
        state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
        state.consents()
      ),
      state.sessions().containsKey(browserIdOf(params.browserSecret()))
        ? state.sessions().get(browserIdOf(params.browserSecret()))
        : ValueMap.ofEntries(),
      params.account(),
      params.browserSecret(),
      state.clock(),
      refusal
    );
  }

  /** ブラウザがリクエスト内で認証し、ログイン状態の Cookie の値を替える */
  public LoginActionOutcome loginAction(SessionState state, LoginActionInput params) {
    Valid.all(state, params);
    if (!state.requests().containsKey(params.rid())) {
      return new LoginActionOutcome.NotApplicable(loginActionResponse(state, params, Option.none(), false));
    }
    BrowserId renewed = browserIdOf(params.browserSecret());
    AuthRequest req = state.requests().get(params.rid());
    Context ctx = new Context(
      state.accounts(),
      state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
      state.consents()
    );
    return switch (loginAccount(req, params.presented(), params.account(), ctx, state.clock())) {
      case Result.Ok(var advance) -> {
        if (!renewable(params.actor(), renewed, state.sessions())) {
          yield new LoginActionOutcome.NotApplicable(loginActionResponse(state, params, Option.none(), false));
        }
        SessionState nextState = state.withRequests(state.requests().put(params.rid(), advance.request())).withSessions(
          renewSessions(state.sessions(), params.actor(), renewed, advance.context().session())
        ).withConsents(advance.context().consents()).withAccounts(advance.context().accounts());
        yield new LoginActionOutcome.Applied(
          new LoginActionApplied(nextState, loginActionResponse(nextState, params, Option.none(), true))
        );
      }
      case Result.Err(var error) -> new LoginActionOutcome.Refused(
        new LoginActionRefused(error, loginActionResponse(state, params, Option.some(error), false))
      );
    };
  }

  /** consentAction の後の状態で、ブラウザに返す応答を決める */
  public AuthorizationResponse consentActionResponse(
    SessionState state,
    ConsentActionInput params,
    Option<Refusal> refusal,
    boolean applied
  ) {
    Valid.all(state, params, refusal);
    return authorizationResponse(
      new AuthorizationResponseInput(
        state.requests().containsKey(params.rid()) ? Option.some(state.requests().get(params.rid())) : Option.none(),
        params.presented(),
        new Context(
          state.accounts(),
          state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
          state.consents()
        ),
        state.clock(),
        Option.none(),
        refusal
      )
    );
  }

  /** ブラウザがリクエスト内で同意する */
  public ConsentActionOutcome consentAction(SessionState state, ConsentActionInput params) {
    Valid.all(state, params);
    if (!state.requests().containsKey(params.rid())) {
      return new ConsentActionOutcome.NotApplicable(consentActionResponse(state, params, Option.none(), false));
    }
    AuthRequest req = state.requests().get(params.rid());
    Context ctx = new Context(
      state.accounts(),
      state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
      state.consents()
    );
    return switch (giveConsent(req, params.presented(), params.account(), ctx, state.clock())) {
      case Result.Ok(var advance) -> {
        SessionState nextState = state.withRequests(state.requests().put(params.rid(), advance.request())).withSessions(
          state.sessions().put(params.actor(), advance.context().session())
        ).withConsents(advance.context().consents()).withAccounts(advance.context().accounts());
        yield new ConsentActionOutcome.Applied(
          new ConsentActionApplied(nextState, consentActionResponse(nextState, params, Option.none(), true))
        );
      }
      case Result.Err(var error) -> new ConsentActionOutcome.Refused(
        new ConsentActionRefused(error, consentActionResponse(state, params, Option.some(error), false))
      );
    };
  }

  /** registerAction の後の状態で、ブラウザに返す応答を決める */
  public SignInResponse registerActionResponse(
    SessionState state,
    RegisterActionInput params,
    Option<Refusal> refusal,
    boolean applied
  ) {
    Valid.all(state, params, refusal);
    return signInResponse(
      state.requests().containsKey(params.rid()) ? Option.some(state.requests().get(params.rid())) : Option.none(),
      params.presented(),
      new Context(
        state.accounts(),
        state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
        state.consents()
      ),
      state.sessions().containsKey(browserIdOf(params.browserSecret()))
        ? state.sessions().get(browserIdOf(params.browserSecret()))
        : ValueMap.ofEntries(),
      params.account(),
      params.browserSecret(),
      state.clock(),
      refusal
    );
  }

  /** ブラウザがアカウントを新規登録し、ログイン状態の Cookie の値を替える */
  public RegisterActionOutcome registerAction(SessionState state, RegisterActionInput params) {
    Valid.all(state, params);
    if (!state.requests().containsKey(params.rid())) {
      return new RegisterActionOutcome.NotApplicable(registerActionResponse(state, params, Option.none(), false));
    }
    BrowserId renewed = browserIdOf(params.browserSecret());
    AuthRequest req = state.requests().get(params.rid());
    Context ctx = new Context(
      state.accounts(),
      state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
      state.consents()
    );
    return switch (registerAccount(req, params.presented(), params.account(), ctx, state.clock())) {
      case Result.Ok(var advance) -> {
        if (!renewable(params.actor(), renewed, state.sessions())) {
          yield new RegisterActionOutcome.NotApplicable(registerActionResponse(state, params, Option.none(), false));
        }
        SessionState nextState = state.withRequests(state.requests().put(params.rid(), advance.request())).withSessions(
          renewSessions(state.sessions(), params.actor(), renewed, advance.context().session())
        ).withConsents(advance.context().consents()).withAccounts(advance.context().accounts());
        yield new RegisterActionOutcome.Applied(
          new RegisterActionApplied(nextState, registerActionResponse(nextState, params, Option.none(), true))
        );
      }
      case Result.Err(var error) -> new RegisterActionOutcome.Refused(
        new RegisterActionRefused(error, registerActionResponse(state, params, Option.some(error), false))
      );
    };
  }

  /** cancelAction の後の状態で、ブラウザに返す応答を決める */
  public AuthorizationResponse cancelActionResponse(
    SessionState state,
    CancelActionInput params,
    Option<Refusal> refusal,
    boolean applied
  ) {
    Valid.all(state, params, refusal);
    return authorizationResponse(
      new AuthorizationResponseInput(
        state.requests().containsKey(params.rid()) ? Option.some(state.requests().get(params.rid())) : Option.none(),
        params.presented(),
        new Context(
          state.accounts(),
          state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
          state.consents()
        ),
        state.clock(),
        Option.none(),
        refusal
      )
    );
  }

  /** ブラウザが操作を取り消す */
  public CancelActionOutcome cancelAction(SessionState state, CancelActionInput params) {
    Valid.all(state, params);
    if (!state.requests().containsKey(params.rid())) {
      return new CancelActionOutcome.NotApplicable(cancelActionResponse(state, params, Option.none(), false));
    }
    AuthRequest req = state.requests().get(params.rid());
    return switch (cancelRequest(req, params.presented(), state.clock())) {
      case Result.Ok(var cancelled) -> {
        SessionState nextState = state.withRequests(state.requests().put(params.rid(), cancelled));
        yield new CancelActionOutcome.Applied(
          new CancelActionApplied(nextState, cancelActionResponse(nextState, params, Option.none(), true))
        );
      }
      case Result.Err(var error) -> new CancelActionOutcome.Refused(
        new CancelActionRefused(error, cancelActionResponse(state, params, Option.some(error), false))
      );
    };
  }

  /** completeAction の後の状態で、ブラウザに返す応答を決める */
  public AuthorizationResponse completeActionResponse(
    SessionState state,
    CompleteActionInput params,
    Option<Refusal> refusal,
    boolean applied
  ) {
    Valid.all(state, params, refusal);
    return authorizationResponse(
      new AuthorizationResponseInput(
        state.requests().containsKey(params.rid()) ? Option.some(state.requests().get(params.rid())) : Option.none(),
        params.presented(),
        new Context(
          state.accounts(),
          state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
          state.consents()
        ),
        state.clock(),
        applied ? Option.some(params.authorizationCode()) : Option.none(),
        refusal
      )
    );
  }

  /** ブラウザが、必要な操作が済んだリクエストのコードの発行を完了する。開始時と異なるブラウザの操作を含む */
  public CompleteActionOutcome completeAction(SessionState state, CompleteActionInput params) {
    Valid.all(state, params);
    if (!state.requests().containsKey(params.rid())) {
      return new CompleteActionOutcome.NotApplicable(completeActionResponse(state, params, Option.none(), false));
    }
    CodeId codeId = codeIdOf(params.authorizationCode());
    AuthRequest req = state.requests().get(params.rid());
    Context ctx = new Context(
      state.accounts(),
      state.sessions().containsKey(params.actor()) ? state.sessions().get(params.actor()) : ValueMap.ofEntries(),
      state.consents()
    );
    return switch (completeRequest(req, params.presented(), ctx, state.clock(), codeId)) {
      case Result.Ok(var completed) -> switch (completed.code()) {
        case Option.Some(var code) -> {
          if (state.codes().containsKey(codeId)) {
            yield new CompleteActionOutcome.NotApplicable(completeActionResponse(state, params, Option.none(), false));
          }
          SessionState nextState = state.withRequests(
            state.requests().put(params.rid(), completed.request())
          ).withCodes(state.codes().put(codeId, code));
          yield new CompleteActionOutcome.Applied(
            new CompleteActionApplied(nextState, completeActionResponse(nextState, params, Option.none(), true))
          );
        }
        case Option.None() -> new CompleteActionOutcome.NotApplicable(
          completeActionResponse(state, params, Option.none(), false)
        );
      };
      case Result.Err(var error) -> new CompleteActionOutcome.Refused(
        new CompleteActionRefused(error, completeActionResponse(state, params, Option.some(error), false))
      );
    };
  }

  /** ブラウザのアカウントがログアウトする。操作の途中を含む。NotApplicable は、ログアウトが完了したことを意味しない */
  public LogoutActionOutcome logoutAction(SessionState state, LogoutActionInput params) {
    Valid.all(state, params);
    if (!state.sessions().containsKey(params.browser())) {
      return new LogoutActionOutcome.NotApplicable();
    }
    if (!state.sessions().get(params.browser()).containsKey(params.account())) {
      return new LogoutActionOutcome.NotApplicable();
    }
    return new LogoutActionOutcome.Applied(
      state.withSessions(
        state.sessions().put(params.browser(), logoutAccount(state.sessions().get(params.browser()), params.account()))
      )
    );
  }

  /** クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む */
  public ExchangeActionOutcome exchangeAction(SessionState state, ExchangeActionInput params) {
    Valid.all(state, params);
    if (!state.codes().containsKey(params.codeId())) {
      return new ExchangeActionOutcome.NotApplicable();
    }
    ExchangeInput input = new ExchangeInput(params.client(), params.credentials(), params.uri(), params.verifier());
    TokenId tokenId = tokenIdOf(params.accessToken());
    Code code = state.codes().get(params.codeId());
    return switch (exchangeCode(code, input, state.clock(), tokenId, params.codeId())) {
      case Result.Ok(var granted) -> state.tokens().containsKey(tokenId)
        ? new ExchangeActionOutcome.NotApplicable()
        : new ExchangeActionOutcome.Applied(
          state.withCodes(state.codes().put(params.codeId(), granted.code())).withTokens(
            state.tokens().put(tokenId, granted.token())
          )
        );
      case Result.Err(var failure) -> switch (failure) {
        case ExchangeError.InvalidClient() -> new ExchangeActionOutcome.Refused(failure);
        case ExchangeError.InvalidGrant() -> new ExchangeActionOutcome.Refused(failure);
        case ExchangeError.CodeReplayed() -> new ExchangeActionOutcome.AppliedWithError(
          new ExchangeActionFailure(state.withTokens(revokeTokensOf(state.tokens(), code)), failure)
        );
      };
    };
  }

  private AsciiBytes asciiBytes(CodeVerifier text) {
    return Objects.requireNonNull(externs.asciiBytes(text), "asciiBytes");
  }

  private Digest sha256(AsciiBytes input) {
    return Objects.requireNonNull(externs.sha256(input), "sha256");
  }

  private CodeChallenge base64url(Digest digest) {
    return Objects.requireNonNull(externs.base64url(digest), "base64url");
  }

  private Result<UriParts, UriError> interpretUri(RedirectUri uri) {
    return Objects.requireNonNull(externs.interpretUri(uri), "interpretUri");
  }

  private Result<UriParts, UriError> interpretServerUri(ServerUri uri) {
    return Objects.requireNonNull(externs.interpretServerUri(uri), "interpretServerUri");
  }

  private CodeId digestCode(AuthorizationCode text) {
    return Objects.requireNonNull(externs.digestCode(text), "digestCode");
  }

  private TokenId digestToken(AccessToken text) {
    return Objects.requireNonNull(externs.digestToken(text), "digestToken");
  }

  private BrowserId digestBrowser(BrowserSecret text) {
    return Objects.requireNonNull(externs.digestBrowser(text), "digestBrowser");
  }

  private RequestBindingId digestRequest(RequestSecret text) {
    return Objects.requireNonNull(externs.digestRequest(text), "digestRequest");
  }

  private SecretDigest digestClientSecret(ClientSecret text) {
    return Objects.requireNonNull(externs.digestClientSecret(text), "digestClientSecret");
  }

  private Result<UriParts, UriError> interpretClientIdentifier(ClientId client) {
    return Objects.requireNonNull(externs.interpretClientIdentifier(client), "interpretClientIdentifier");
  }
}
