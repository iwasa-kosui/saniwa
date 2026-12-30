// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface ClientCredentials {
  record NoCredentials() implements ClientCredentials {}

  record BasicCredentials(ClientSecret value) implements ClientCredentials {
    public BasicCredentials {
      Objects.requireNonNull(value, "value");
    }
  }

  record PostCredentials(ClientSecret value) implements ClientCredentials {
    public PostCredentials {
      Objects.requireNonNull(value, "value");
    }
  }
}
