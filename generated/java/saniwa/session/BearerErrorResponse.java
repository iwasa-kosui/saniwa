// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;

public record BearerErrorResponse(long status, HeaderValue challenge, HeaderValue cacheControl) {
  public BearerErrorResponse {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(challenge, "challenge");
    Objects.requireNonNull(cacheControl, "cacheControl");
  }

  public BearerErrorResponse withStatus(long status) {
    return new BearerErrorResponse(status, challenge, cacheControl);
  }

  public BearerErrorResponse withChallenge(HeaderValue challenge) {
    return new BearerErrorResponse(status, challenge, cacheControl);
  }

  public BearerErrorResponse withCacheControl(HeaderValue cacheControl) {
    return new BearerErrorResponse(status, challenge, cacheControl);
  }
}
