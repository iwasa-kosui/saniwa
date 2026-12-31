// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record AuthorizationDestination(ClientId client, RedirectUri redirectUri) {
  public AuthorizationDestination {
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(redirectUri, "redirectUri");
  }

  public AuthorizationDestination withClient(ClientId client) {
    return new AuthorizationDestination(client, redirectUri);
  }

  public AuthorizationDestination withRedirectUri(RedirectUri redirectUri) {
    return new AuthorizationDestination(client, redirectUri);
  }
}
