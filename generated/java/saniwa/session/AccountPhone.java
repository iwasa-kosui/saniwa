// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record AccountPhone(PhoneNumber number, boolean verified) {
  public AccountPhone {
    Objects.requireNonNull(number, "number");
  }

  public AccountPhone withNumber(PhoneNumber number) {
    return new AccountPhone(number, verified);
  }

  public AccountPhone withVerified(boolean verified) {
    return new AccountPhone(number, verified);
  }
}
