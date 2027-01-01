// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;

public record AuthenticationContext(AcrValue value, long satisfiedByLoginsAfter) {
  public AuthenticationContext {
    Objects.requireNonNull(value, "value");
    Ints.requireSafe(satisfiedByLoginsAfter, "satisfiedByLoginsAfter");
  }

  public AuthenticationContext withValue(AcrValue value) {
    return new AuthenticationContext(value, satisfiedByLoginsAfter);
  }

  public AuthenticationContext withSatisfiedByLoginsAfter(long satisfiedByLoginsAfter) {
    return new AuthenticationContext(value, satisfiedByLoginsAfter);
  }
}
