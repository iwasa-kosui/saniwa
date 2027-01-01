// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;

public record UserInfoErrorResponse(long status, Option<HeaderValue> challenge, HeaderValue cacheControl) {
  public UserInfoErrorResponse {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(challenge, "challenge");
    Objects.requireNonNull(cacheControl, "cacheControl");
  }

  public UserInfoErrorResponse withStatus(long status) {
    return new UserInfoErrorResponse(status, challenge, cacheControl);
  }

  public UserInfoErrorResponse withChallenge(Option<HeaderValue> challenge) {
    return new UserInfoErrorResponse(status, challenge, cacheControl);
  }

  public UserInfoErrorResponse withCacheControl(HeaderValue cacheControl) {
    return new UserInfoErrorResponse(status, challenge, cacheControl);
  }
}
