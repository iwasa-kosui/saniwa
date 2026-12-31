// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface LoginActionOutcome {
  record Applied(LoginActionApplied value) implements LoginActionOutcome {
    public Applied {
      Objects.requireNonNull(value, "value");
    }
  }

  record Refused(LoginActionRefused value) implements LoginActionOutcome {
    public Refused {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotApplicable(AuthorizationResponse value) implements LoginActionOutcome {
    public NotApplicable {
      Objects.requireNonNull(value, "value");
    }
  }
}
