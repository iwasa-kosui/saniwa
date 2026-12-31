// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/error-code/format: エラーコードは1文字以上64文字以下の ASCII の文字列である */
public record ErrorCode(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("ErrorCode", Constraint.charset(Charset.ASCII), Constraint.minLength(1), Constraint.maxLength(64));

  public ErrorCode {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static ErrorCode of(String value) {
    return new ErrorCode(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ErrorCode, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ErrorCode::new);
  }
}
