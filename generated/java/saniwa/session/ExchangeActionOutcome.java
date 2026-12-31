// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface ExchangeActionOutcome {
  record Applied(SessionState value) implements ExchangeActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record AppliedWithError(ExchangeActionFailure value) implements ExchangeActionOutcome {
    public AppliedWithError {
      Objects.requireNonNull(value, "value");
    }
  }

  record Refused(ExchangeError value) implements ExchangeActionOutcome {
    public Refused {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable() implements ExchangeActionOutcome {}
}
