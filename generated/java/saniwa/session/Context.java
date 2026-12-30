// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;

public record Context(ValueSet<AccountId> accounts, ValueMap<AccountId, Long> session, ValueSet<Consent> consents) {
  public Context {
    Objects.requireNonNull(accounts, "accounts");
    Objects.requireNonNull(session, "session");
    Objects.requireNonNull(consents, "consents");
  }

  public Context withAccounts(ValueSet<AccountId> accounts) {
    return new Context(accounts, session, consents);
  }

  public Context withSession(ValueMap<AccountId, Long> session) {
    return new Context(accounts, session, consents);
  }

  public Context withConsents(ValueSet<Consent> consents) {
    return new Context(accounts, session, consents);
  }
}
