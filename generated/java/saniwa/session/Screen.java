// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public sealed interface Screen {
  record Create() implements Screen {}

  record SelectAccount(ValueSet<AccountId> value) implements Screen {
    public SelectAccount {
      Objects.requireNonNull(value, "value");
    }
  }

  record Login(Option<AccountId> value) implements Screen {
    public Login {
      Objects.requireNonNull(value, "value");
    }
  }

  record Consent(ConsentScreen value) implements Screen {
    public Consent {
      Objects.requireNonNull(value, "value");
    }
  }
}
