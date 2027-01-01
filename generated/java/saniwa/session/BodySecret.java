// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface BodySecret {
  record NoSecret() implements BodySecret {}

  record UnreadableSecret() implements BodySecret {}

  record ReadableSecret(ClientSecret value) implements BodySecret {
    public ReadableSecret {
      Objects.requireNonNull(value, "value");
    }
  }

  record UnsupportedCredentials() implements BodySecret {}

  record CombinedCredentials() implements BodySecret {}
}
