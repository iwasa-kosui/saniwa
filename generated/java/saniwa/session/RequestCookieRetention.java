// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record RequestCookieRetention(ValueSet<RequestId> candidates, Option<Long> droppedUntil) {
  public RequestCookieRetention {
    Objects.requireNonNull(candidates, "candidates");
    Objects.requireNonNull(droppedUntil, "droppedUntil");
  }

  public RequestCookieRetention withCandidates(ValueSet<RequestId> candidates) {
    return new RequestCookieRetention(candidates, droppedUntil);
  }

  public RequestCookieRetention withDroppedUntil(Option<Long> droppedUntil) {
    return new RequestCookieRetention(candidates, droppedUntil);
  }
}
