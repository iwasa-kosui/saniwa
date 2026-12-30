// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record PendingState(Option<AccountId> selected, ValueSet<Operation> done, Option<Authentication> authenticated) {
  public PendingState {
    Objects.requireNonNull(selected, "selected");
    Objects.requireNonNull(done, "done");
    Objects.requireNonNull(authenticated, "authenticated");
  }

  public PendingState withSelected(Option<AccountId> selected) {
    return new PendingState(selected, done, authenticated);
  }

  public PendingState withDone(ValueSet<Operation> done) {
    return new PendingState(selected, done, authenticated);
  }

  public PendingState withAuthenticated(Option<Authentication> authenticated) {
    return new PendingState(selected, done, authenticated);
  }
}
