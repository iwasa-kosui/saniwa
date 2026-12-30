// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record ExchangeActionFailure(SessionState state, ExchangeError error) {
  public ExchangeActionFailure {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(error, "error");
  }

  public ExchangeActionFailure withState(SessionState state) {
    return new ExchangeActionFailure(state, error);
  }

  public ExchangeActionFailure withError(ExchangeError error) {
    return new ExchangeActionFailure(state, error);
  }
}
