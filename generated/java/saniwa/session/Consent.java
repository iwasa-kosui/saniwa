// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record Consent(AccountId account, ClientId client, RegistrationSource source, ScopeToken scope) {
  public Consent {
    Objects.requireNonNull(account, "account");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(source, "source");
    Objects.requireNonNull(scope, "scope");
  }

  public Consent withAccount(AccountId account) {
    return new Consent(account, client, source, scope);
  }

  public Consent withClient(ClientId client) {
    return new Consent(account, client, source, scope);
  }

  public Consent withSource(RegistrationSource source) {
    return new Consent(account, client, source, scope);
  }

  public Consent withScope(ScopeToken scope) {
    return new Consent(account, client, source, scope);
  }
}
