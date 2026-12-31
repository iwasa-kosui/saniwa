// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface CompleteActionOutcome {
  record Applied(CompleteActionApplied value) implements CompleteActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record Refused(CompleteActionRefused value) implements CompleteActionOutcome {
    public Refused {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable(AuthorizationResponse value) implements CompleteActionOutcome {
    public NotApplicable {
      Objects.requireNonNull(value, "value");
    }
  }
}
