// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/prompt-param/format: prompt の文字列は ASCII で64文字以下である */
public record PromptParam(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("PromptParam", Constraint.charset(Charset.ASCII), Constraint.maxLength(64));

  public PromptParam {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static PromptParam of(String value) {
    return new PromptParam(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<PromptParam, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, PromptParam::new);
  }
}
