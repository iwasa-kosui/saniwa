// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record TokenRequest(CodeId code, ExchangeInput input) {
  public TokenRequest {
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(input, "input");
  }

  public TokenRequest withCode(CodeId code) {
    return new TokenRequest(code, input);
  }

  public TokenRequest withInput(ExchangeInput input) {
    return new TokenRequest(code, input);
  }
}
