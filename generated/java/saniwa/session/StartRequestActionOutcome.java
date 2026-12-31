// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface StartRequestActionOutcome {
  record Applied(StartRequestActionApplied value) implements StartRequestActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable(AuthorizationResponse value) implements StartRequestActionOutcome {
    public NotApplicable {
      Objects.requireNonNull(value, "value");
    }
  }
}
