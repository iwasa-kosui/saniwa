// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface HeaderCredentials {
  record NoHeader() implements HeaderCredentials {}

  record UnusableHeader() implements HeaderCredentials {}

  record BasicHeader(BasicCredential value) implements HeaderCredentials {
    public BasicHeader {
      Objects.requireNonNull(value, "value");
    }
  }
}
