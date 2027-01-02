// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Map;
import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;

/**
 * 配備ごとに値を渡す設定。
 *
 * @param codeLifetime session/code/lifetime: 認可コードの有効期間を、最長10分以下の2秒とする
 * @param accessTokenLifetime session/access-token/lifetime: アクセストークンの有効期間を、1時間以下の1秒とする
 * @param requestLifetime session/request/lifetime: 認可リクエストの有効期間を、86400秒以下の4秒とする
 * @param requestCookieLimit session/request/cookie-limit: 1つのブラウザに残すリクエストの Cookie の本数の上限を、2本とする
 * @param issuer session/config/issuer-value: 発行者の識別子を、配備ごとに1つ決める
 * @param idTokenLifetime session/id-token/lifetime: ID Token の有効期間を1時間とする
 * @param authenticationContext session/config/authentication-context: 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める
 * @param registeredClients session/registration/clients: クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する
 * @param endpoints session/config/endpoints-value: エンドポイントの URL を、配備ごとに決める
 * @param clientIdMetadataDocuments session/config/client-id-metadata-documents: クライアントのメタデータ文書による登録を使うかを、配備ごとに決める
 * @param documentClientScopes session/client-document/scopes: 文書で登録するクライアントに許可する scope は openid だけとし、文書の scope の値は使わない
 */
public record Config(
  Duration codeLifetime,
  Duration accessTokenLifetime,
  Duration requestLifetime,
  long requestCookieLimit,
  ServerUri issuer,
  Duration idTokenLifetime,
  Option<AuthenticationContext> authenticationContext,
  ValueMap<ClientId, ClientRegistration> registeredClients,
  Endpoints endpoints,
  ClientIdMetadataDocuments clientIdMetadataDocuments,
  ValueSet<Scope> documentClientScopes
) {
  public Config {
    Objects.requireNonNull(codeLifetime, "codeLifetime");
    Objects.requireNonNull(accessTokenLifetime, "accessTokenLifetime");
    Objects.requireNonNull(requestLifetime, "requestLifetime");
    Ints.requireSafe(requestCookieLimit, "requestCookieLimit");
    Objects.requireNonNull(issuer, "issuer");
    Objects.requireNonNull(idTokenLifetime, "idTokenLifetime");
    Objects.requireNonNull(authenticationContext, "authenticationContext");
    Objects.requireNonNull(registeredClients, "registeredClients");
    Objects.requireNonNull(endpoints, "endpoints");
    Objects.requireNonNull(clientIdMetadataDocuments, "clientIdMetadataDocuments");
    Objects.requireNonNull(documentClientScopes, "documentClientScopes");
  }

  /** モデル検査で使う設定。本番では使わない */
  public static Config forModelChecking() {
    return new Config(
      Duration.of(2L),
      Duration.of(1L),
      Duration.of(4L),
      2L,
      ServerUri.of("https://op.example"),
      Duration.of(3600L),
      Option.some(new AuthenticationContext(AcrValue.of("https://op.example/acr/password"), 1L)),
      ValueMap.ofEntries(
        Map.entry(
          ClientId.of("c1"),
          new ClientRegistration(
            Option.none(),
            ValueSet.of(RedirectUri.of("https://client.example/callback")),
            new ClientAuthentication.SecretBasic(SecretDigest.of("SEo5Oba9s6cF06CdL5Qqorx0wpXIDpia33J-AUzdFwQ")),
            ValueSet.of(Scope.OPENID, Scope.PROFILE, Scope.EMAIL, Scope.ADDRESS, Scope.PHONE)
          )
        ),
        Map.entry(
          ClientId.of("c2"),
          new ClientRegistration(
            Option.some(ApplicationType.WEB),
            ValueSet.of(RedirectUri.of("https://client.example/callback/")),
            new ClientAuthentication.SecretPost(SecretDigest.of("vkQFZd9v6QSgA2ovLfLpPJgAY_JFGmmFAZzWD5ZosZ4")),
            ValueSet.of(Scope.OPENID, Scope.PROFILE)
          )
        ),
        Map.entry(
          ClientId.of("c3"),
          new ClientRegistration(
            Option.some(ApplicationType.NATIVE),
            ValueSet.of(
              RedirectUri.of("com.example.app:/callback"),
              RedirectUri.of("http://127.0.0.1:8080/callback"),
              RedirectUri.of("https://127.0.0.1:8443/callback")
            ),
            new ClientAuthentication.NoAuthentication(),
            ValueSet.of(Scope.OPENID, Scope.PROFILE, Scope.EMAIL, Scope.ADDRESS, Scope.PHONE)
          )
        ),
        Map.entry(
          ClientId.of("c4"),
          new ClientRegistration(
            Option.some(ApplicationType.WEB),
            ValueSet.of(RedirectUri.of("https://127.0.0.1:8443/callback")),
            new ClientAuthentication.NoAuthentication(),
            ValueSet.of(Scope.OPENID, Scope.PROFILE, Scope.EMAIL, Scope.ADDRESS, Scope.PHONE)
          )
        )
      ),
      new Endpoints(
        ServerUri.of("https://op.example/authorize"),
        ServerUri.of("https://op.example/token"),
        ServerUri.of("https://op.example/userinfo"),
        ServerUri.of("https://op.example/jwks")
      ),
      ClientIdMetadataDocuments.ENABLED,
      ValueSet.of(Scope.OPENID)
    );
  }
}
