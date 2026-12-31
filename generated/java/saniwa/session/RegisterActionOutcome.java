// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface RegisterActionOutcome {
  record Applied(RegisterActionApplied value) implements RegisterActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record Refused(RegisterActionRefused value) implements RegisterActionOutcome {
    public Refused {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable(AuthorizationResponse value) implements RegisterActionOutcome {
    public NotApplicable {
      Objects.requireNonNull(value, "value");
    }
  }
}
