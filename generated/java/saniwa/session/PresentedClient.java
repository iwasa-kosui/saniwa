// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record PresentedClient(ClientId client, ClientCredentials credentials) {
  public PresentedClient {
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(credentials, "credentials");
  }

  public PresentedClient withClient(ClientId client) {
    return new PresentedClient(client, credentials);
  }

  public PresentedClient withCredentials(ClientCredentials credentials) {
    return new PresentedClient(client, credentials);
  }
}
