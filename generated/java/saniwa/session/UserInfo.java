// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.ValueMap;

public record UserInfo(
  long status,
  AccountId subject,
  ValueMap<ClaimName, ClaimValue> claims,
  HeaderValue cacheControl
) {
  public UserInfo {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(subject, "subject");
    Objects.requireNonNull(claims, "claims");
    Objects.requireNonNull(cacheControl, "cacheControl");
  }

  public UserInfo withStatus(long status) {
    return new UserInfo(status, subject, claims, cacheControl);
  }

  public UserInfo withSubject(AccountId subject) {
    return new UserInfo(status, subject, claims, cacheControl);
  }

  public UserInfo withClaims(ValueMap<ClaimName, ClaimValue> claims) {
    return new UserInfo(status, subject, claims, cacheControl);
  }

  public UserInfo withCacheControl(HeaderValue cacheControl) {
    return new UserInfo(status, subject, claims, cacheControl);
  }
}
