// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface CodeState {
  record Issued() implements CodeState {}

  record Used(TokenId value) implements CodeState {
    public Used {
      Objects.requireNonNull(value, "value");
    }
  }
}
