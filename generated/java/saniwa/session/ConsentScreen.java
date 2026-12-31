// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record ConsentScreen(Option<AccountId> account, ValueSet<ScopeToken> scopes) {
  public ConsentScreen {
    Objects.requireNonNull(account, "account");
    Objects.requireNonNull(scopes, "scopes");
  }

  public ConsentScreen withAccount(Option<AccountId> account) {
    return new ConsentScreen(account, scopes);
  }

  public ConsentScreen withScopes(ValueSet<ScopeToken> scopes) {
    return new ConsentScreen(account, scopes);
  }
}
