// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record Granted(Code code, Token token) {
  public Granted {
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(token, "token");
  }

  public Granted withCode(Code code) {
    return new Granted(code, token);
  }

  public Granted withToken(Token token) {
    return new Granted(code, token);
  }
}
