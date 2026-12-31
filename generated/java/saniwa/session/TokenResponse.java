// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.ValueSet;

public record TokenResponse(
  long status,
  AccessToken accessToken,
  HeaderValue tokenType,
  long expiresIn,
  ValueSet<ScopeToken> scope,
  HeaderValue cacheControl,
  HeaderValue pragma
) {
  public TokenResponse {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(accessToken, "accessToken");
    Objects.requireNonNull(tokenType, "tokenType");
    Ints.requireSafe(expiresIn, "expiresIn");
    Objects.requireNonNull(scope, "scope");
    Objects.requireNonNull(cacheControl, "cacheControl");
    Objects.requireNonNull(pragma, "pragma");
  }

  public TokenResponse withStatus(long status) {
    return new TokenResponse(status, accessToken, tokenType, expiresIn, scope, cacheControl, pragma);
  }

  public TokenResponse withAccessToken(AccessToken accessToken) {
    return new TokenResponse(status, accessToken, tokenType, expiresIn, scope, cacheControl, pragma);
  }

  public TokenResponse withTokenType(HeaderValue tokenType) {
    return new TokenResponse(status, accessToken, tokenType, expiresIn, scope, cacheControl, pragma);
  }

  public TokenResponse withExpiresIn(long expiresIn) {
    return new TokenResponse(status, accessToken, tokenType, expiresIn, scope, cacheControl, pragma);
  }

  public TokenResponse withScope(ValueSet<ScopeToken> scope) {
    return new TokenResponse(status, accessToken, tokenType, expiresIn, scope, cacheControl, pragma);
  }

  public TokenResponse withCacheControl(HeaderValue cacheControl) {
    return new TokenResponse(status, accessToken, tokenType, expiresIn, scope, cacheControl, pragma);
  }

  public TokenResponse withPragma(HeaderValue pragma) {
    return new TokenResponse(status, accessToken, tokenType, expiresIn, scope, cacheControl, pragma);
  }
}
