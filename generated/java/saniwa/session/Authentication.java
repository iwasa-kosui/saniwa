// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record Authentication(AccountId account, long at) {
  public Authentication {
    Objects.requireNonNull(account, "account");
  }

  public Authentication withAccount(AccountId account) {
    return new Authentication(account, at);
  }

  public Authentication withAt(long at) {
    return new Authentication(account, at);
  }
}
