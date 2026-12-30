// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface SelectAccountActionOutcome {
  record Applied(SessionState value) implements SelectAccountActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record Refused(Refusal value) implements SelectAccountActionOutcome {
    public Refused {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable() implements SelectAccountActionOutcome {}
}
