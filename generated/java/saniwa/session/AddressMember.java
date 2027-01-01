// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/address-member-name: 住所のメンバーの名前は1文字以上64文字以下の ASCII の文字列である */
public record AddressMember(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "AddressMember",
      Constraint.charset(Charset.ASCII),
      Constraint.minLength(1),
      Constraint.maxLength(64)
    );

  public AddressMember {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static AddressMember of(String value) {
    return new AddressMember(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<AddressMember, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, AddressMember::new);
  }
}
