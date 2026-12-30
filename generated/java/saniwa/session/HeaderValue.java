// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/header-value/format: 応答のヘッダーの値は1文字以上256文字以下の ASCII の文字列である */
public record HeaderValue(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("HeaderValue", Constraint.charset(Charset.ASCII), Constraint.minLength(1), Constraint.maxLength(256));

  public HeaderValue {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static HeaderValue of(String value) {
    return new HeaderValue(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<HeaderValue, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, HeaderValue::new);
  }
}
