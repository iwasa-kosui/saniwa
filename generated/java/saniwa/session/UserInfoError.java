// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface UserInfoError {
  record Rejected(BearerError value) implements UserInfoError {
    public Rejected {
      Objects.requireNonNull(value, "value");
    }
  }

  record AccountMismatch() implements UserInfoError {}
}
