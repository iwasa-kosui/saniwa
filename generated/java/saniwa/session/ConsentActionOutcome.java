// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface ConsentActionOutcome {
  record Applied(ConsentActionApplied value) implements ConsentActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record Refused(ConsentActionRefused value) implements ConsentActionOutcome {
    public Refused {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable(AuthorizationResponse value) implements ConsentActionOutcome {
    public NotApplicable {
      Objects.requireNonNull(value, "value");
    }
  }
}
