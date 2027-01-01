// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;

public record RequestCookie(RequestSecret secret, long maxAge) {
  public RequestCookie {
    Objects.requireNonNull(secret, "secret");
    Ints.requireSafe(maxAge, "maxAge");
  }

  public RequestCookie withSecret(RequestSecret secret) {
    return new RequestCookie(secret, maxAge);
  }

  public RequestCookie withMaxAge(long maxAge) {
    return new RequestCookie(secret, maxAge);
  }
}
