// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/birthdate: 生年月日は1文字以上10文字以下の ASCII の文字列である */
public record Birthdate(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("Birthdate", Constraint.charset(Charset.ASCII), Constraint.minLength(1), Constraint.maxLength(10));

  public Birthdate {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static Birthdate of(String value) {
    return new Birthdate(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<Birthdate, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, Birthdate::new);
  }
}
