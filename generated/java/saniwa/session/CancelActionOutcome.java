// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface CancelActionOutcome {
  record Applied(CancelActionApplied value) implements CancelActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record Refused(CancelActionRefused value) implements CancelActionOutcome {
    public Refused {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable(AuthorizationResponse value) implements CancelActionOutcome {
    public NotApplicable {
      Objects.requireNonNull(value, "value");
    }
  }
}
