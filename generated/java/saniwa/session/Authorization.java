// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface Authorization {
  record Waiting(PendingState value) implements Authorization {
    public Waiting {
      Objects.requireNonNull(value, "value");
    }
  }

  record Granted(Code value) implements Authorization {
    public Granted {
      Objects.requireNonNull(value, "value");
    }
  }

  record Rejected(Failure value) implements Authorization {
    public Rejected {
      Objects.requireNonNull(value, "value");
    }
  }
}
