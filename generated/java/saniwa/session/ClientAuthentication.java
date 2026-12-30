// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface ClientAuthentication {
  record NoAuthentication() implements ClientAuthentication {}

  record SecretBasic(ClientSecret value) implements ClientAuthentication {
    public SecretBasic {
      Objects.requireNonNull(value, "value");
    }
  }

  record SecretPost(ClientSecret value) implements ClientAuthentication {
    public SecretPost {
      Objects.requireNonNull(value, "value");
    }
  }
}
