// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record Consent(AccountId account, ClientId client) {
  public Consent {
    Objects.requireNonNull(account, "account");
    Objects.requireNonNull(client, "client");
  }

  public Consent withAccount(AccountId account) {
    return new Consent(account, client);
  }

  public Consent withClient(ClientId client) {
    return new Consent(account, client);
  }
}
