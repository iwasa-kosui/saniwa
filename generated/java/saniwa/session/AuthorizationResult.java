// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface AuthorizationResult {
  record CodeIssued(AuthorizationCode value) implements AuthorizationResult {
    public CodeIssued {
      Objects.requireNonNull(value, "value");
    }
  }

  record ErrorReturned(ErrorCode value) implements AuthorizationResult {
    public ErrorReturned {
      Objects.requireNonNull(value, "value");
    }
  }
}
