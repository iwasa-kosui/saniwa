// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/address-text: 住所の文字列は1文字以上1024文字以下の ASCII の文字列である */
public record AddressText(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "AddressText",
      Constraint.charset(Charset.ASCII),
      Constraint.minLength(1),
      Constraint.maxLength(1024)
    );

  public AddressText {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static AddressText of(String value) {
    return new AddressText(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<AddressText, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, AddressText::new);
  }
}
