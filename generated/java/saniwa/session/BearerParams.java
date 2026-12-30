// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record BearerParams(boolean malformed, PresentedToken token) {
  public BearerParams {
    Objects.requireNonNull(token, "token");
  }

  public BearerParams withMalformed(boolean malformed) {
    return new BearerParams(malformed, token);
  }

  public BearerParams withToken(PresentedToken token) {
    return new BearerParams(malformed, token);
  }
}
