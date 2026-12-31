// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface PresentedToken {
  record NoToken() implements PresentedToken {}

  record UnreadableToken() implements PresentedToken {}

  record ReadableToken(AccessToken value) implements PresentedToken {
    public ReadableToken {
      Objects.requireNonNull(value, "value");
    }
  }
}
