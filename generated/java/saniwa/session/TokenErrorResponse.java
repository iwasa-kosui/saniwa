// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;

public record TokenErrorResponse(
  long status,
  ErrorCode error,
  Option<HeaderValue> challenge,
  HeaderValue cacheControl,
  HeaderValue pragma
) {
  public TokenErrorResponse {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(error, "error");
    Objects.requireNonNull(challenge, "challenge");
    Objects.requireNonNull(cacheControl, "cacheControl");
    Objects.requireNonNull(pragma, "pragma");
  }

  public TokenErrorResponse withStatus(long status) {
    return new TokenErrorResponse(status, error, challenge, cacheControl, pragma);
  }

  public TokenErrorResponse withError(ErrorCode error) {
    return new TokenErrorResponse(status, error, challenge, cacheControl, pragma);
  }

  public TokenErrorResponse withChallenge(Option<HeaderValue> challenge) {
    return new TokenErrorResponse(status, error, challenge, cacheControl, pragma);
  }

  public TokenErrorResponse withCacheControl(HeaderValue cacheControl) {
    return new TokenErrorResponse(status, error, challenge, cacheControl, pragma);
  }

  public TokenErrorResponse withPragma(HeaderValue pragma) {
    return new TokenErrorResponse(status, error, challenge, cacheControl, pragma);
  }
}
