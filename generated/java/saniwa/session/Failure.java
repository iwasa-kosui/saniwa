// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface Failure {
  record Redirected(RedirectError value) implements Failure {
    public Redirected {
      Objects.requireNonNull(value, "value");
    }
  }

  record NotRedirected(NoRedirectReason value) implements Failure {
    public NotRedirected {
      Objects.requireNonNull(value, "value");
    }
  }
}
