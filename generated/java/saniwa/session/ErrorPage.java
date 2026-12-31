// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;

public record ErrorPage(long status, PageReason reason) {
  public ErrorPage {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(reason, "reason");
  }

  public ErrorPage withStatus(long status) {
    return new ErrorPage(status, reason);
  }

  public ErrorPage withReason(PageReason reason) {
    return new ErrorPage(status, reason);
  }
}
