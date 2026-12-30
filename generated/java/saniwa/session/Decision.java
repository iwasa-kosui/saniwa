// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface Decision {
  record NeedsOperation(Operation value) implements Decision {
    public NeedsOperation {
      Objects.requireNonNull(value, "value");
    }
  }

  record Ready(AccountId value) implements Decision {
    public Ready {
      Objects.requireNonNull(value, "value");
    }
  }
}
