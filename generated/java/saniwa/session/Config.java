// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Map;
import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;

/**
 * 配備ごとに値を渡す設定。
 *
 * @param codeLifetime session/code/lifetime: 認可コードの有効期間を、最長10分以下の2秒とする
 * @param registeredClients session/registration/clients: クライアントごとに application_type、登録済みの redirect_uri、認証の方法を固定する
 */
public record Config(Duration codeLifetime, ValueMap<ClientId, ClientRegistration> registeredClients) {
  public Config {
    Objects.requireNonNull(codeLifetime, "codeLifetime");
    Objects.requireNonNull(registeredClients, "registeredClients");
  }

  /** モデル検査で使う設定。本番では使わない */
  public static Config forModelChecking() {
    return new Config(
      Duration.of(2L),
      ValueMap.ofEntries(
        Map.entry(
          ClientId.of("c1"),
          new ClientRegistration(
            Option.none(),
            ValueSet.of(RedirectUri.of("https://client.example/callback")),
            new ClientAuthentication.SecretBasic(ClientSecret.of("secret-of-client-1"))
          )
        ),
        Map.entry(
          ClientId.of("c2"),
          new ClientRegistration(
            Option.some(ApplicationType.WEB),
            ValueSet.of(RedirectUri.of("https://client.example/callback/")),
            new ClientAuthentication.SecretPost(ClientSecret.of("secret-of-client-2"))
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
            new ClientAuthentication.NoAuthentication()
          )
        ),
        Map.entry(
          ClientId.of("c4"),
          new ClientRegistration(
            Option.some(ApplicationType.WEB),
            ValueSet.of(RedirectUri.of("https://127.0.0.1:8443/callback")),
            new ClientAuthentication.NoAuthentication()
          )
        )
      )
    );
  }
}
