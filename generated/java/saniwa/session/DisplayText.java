// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/display-text: 表示用のクレームの値は1文字以上256文字以下の ASCII の文字列である */
public record DisplayText(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("DisplayText", Constraint.charset(Charset.ASCII), Constraint.minLength(1), Constraint.maxLength(256));

  public DisplayText {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static DisplayText of(String value) {
    return new DisplayText(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<DisplayText, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, DisplayText::new);
  }
}
