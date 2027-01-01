// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/email-address: メールアドレスは1文字以上254文字以下の ASCII の文字列である */
public record EmailAddress(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "EmailAddress",
      Constraint.charset(Charset.ASCII),
      Constraint.minLength(1),
      Constraint.maxLength(254)
    );

  public EmailAddress {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static EmailAddress of(String value) {
    return new EmailAddress(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<EmailAddress, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, EmailAddress::new);
  }
}
