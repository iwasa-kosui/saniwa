// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface RequestState {
  record Pending(PendingState value) implements RequestState {
    public Pending {
      Objects.requireNonNull(value, "value");
    }
  }

  record Issued(CodeId value) implements RequestState {
    public Issued {
      Objects.requireNonNull(value, "value");
    }
  }

  record Failed(Failure value) implements RequestState {
    public Failed {
      Objects.requireNonNull(value, "value");
    }
  }
}
