// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record AccountEmail(EmailAddress address, boolean verified) {
  public AccountEmail {
    Objects.requireNonNull(address, "address");
  }

  public AccountEmail withAddress(EmailAddress address) {
    return new AccountEmail(address, verified);
  }

  public AccountEmail withVerified(boolean verified) {
    return new AccountEmail(address, verified);
  }
}
