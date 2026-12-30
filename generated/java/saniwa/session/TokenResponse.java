// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;

public record TokenResponse(
  long status,
  TokenId accessToken,
  HeaderValue tokenType,
  ScopeToken scope,
  HeaderValue cacheControl,
  HeaderValue pragma
) {
  public TokenResponse {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(accessToken, "accessToken");
    Objects.requireNonNull(tokenType, "tokenType");
    Objects.requireNonNull(scope, "scope");
    Objects.requireNonNull(cacheControl, "cacheControl");
    Objects.requireNonNull(pragma, "pragma");
  }

  public TokenResponse withStatus(long status) {
    return new TokenResponse(status, accessToken, tokenType, scope, cacheControl, pragma);
  }

  public TokenResponse withAccessToken(TokenId accessToken) {
    return new TokenResponse(status, accessToken, tokenType, scope, cacheControl, pragma);
  }

  public TokenResponse withTokenType(HeaderValue tokenType) {
    return new TokenResponse(status, accessToken, tokenType, scope, cacheControl, pragma);
  }

  public TokenResponse withScope(ScopeToken scope) {
    return new TokenResponse(status, accessToken, tokenType, scope, cacheControl, pragma);
  }

  public TokenResponse withCacheControl(HeaderValue cacheControl) {
    return new TokenResponse(status, accessToken, tokenType, scope, cacheControl, pragma);
  }

  public TokenResponse withPragma(HeaderValue pragma) {
    return new TokenResponse(status, accessToken, tokenType, scope, cacheControl, pragma);
  }
}
