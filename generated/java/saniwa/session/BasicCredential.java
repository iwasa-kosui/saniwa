// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record BasicCredential(ClientId client, ClientSecret secret) {
  public BasicCredential {
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(secret, "secret");
  }

  public BasicCredential withClient(ClientId client) {
    return new BasicCredential(client, secret);
  }

  public BasicCredential withSecret(ClientSecret secret) {
    return new BasicCredential(client, secret);
  }
}
