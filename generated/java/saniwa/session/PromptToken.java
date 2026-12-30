// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/prompt-token/format: prompt の1つの値は ASCII で16文字以下である */
public final class PromptToken {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("PromptToken", Constraint.charset(Charset.ASCII), Constraint.maxLength(16));

  private final String value;

  private PromptToken(String value) {
    this.value = value;
  }

  /** 制約に反すれば例外を投げる。 */
  public static PromptToken of(String value) {
    return new PromptToken(CONSTRAINT.require(value));
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<PromptToken, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, PromptToken::new);
  }

  /** 文字列を分割した要素を、制約を検査せずに包む。制約に反する要素を受け入れるかは、規則が決める。 */
  static PromptToken fromSplit(String part) {
    return new PromptToken(part);
  }

  public String value() {
    return value;
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof PromptToken that && value.equals(that.value);
  }

  @Override
  public int hashCode() {
    return value.hashCode();
  }

  @Override
  public String toString() {
    return "PromptToken[value=" + value + "]";
  }
}
