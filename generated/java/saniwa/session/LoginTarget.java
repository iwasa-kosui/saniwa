// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface LoginTarget {
  record AnyAccount() implements LoginTarget {}

  record Suggested(AccountId value) implements LoginTarget {
    public Suggested {
      Objects.requireNonNull(value, "value");
    }
  }

  record Required(AccountId value) implements LoginTarget {
    public Required {
      Objects.requireNonNull(value, "value");
    }
  }
}
