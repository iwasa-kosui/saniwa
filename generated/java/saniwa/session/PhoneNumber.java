// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/phone-number: 電話番号は1文字以上32文字以下の ASCII の文字列である */
public record PhoneNumber(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("PhoneNumber", Constraint.charset(Charset.ASCII), Constraint.minLength(1), Constraint.maxLength(32));

  public PhoneNumber {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static PhoneNumber of(String value) {
    return new PhoneNumber(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<PhoneNumber, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, PhoneNumber::new);
  }
}
