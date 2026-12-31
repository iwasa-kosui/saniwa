// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record UnverifiedDestination(ClientId client, RedirectUri redirectUri) {
  public UnverifiedDestination {
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(redirectUri, "redirectUri");
  }

  public UnverifiedDestination withClient(ClientId client) {
    return new UnverifiedDestination(client, redirectUri);
  }

  public UnverifiedDestination withRedirectUri(RedirectUri redirectUri) {
    return new UnverifiedDestination(client, redirectUri);
  }
}
