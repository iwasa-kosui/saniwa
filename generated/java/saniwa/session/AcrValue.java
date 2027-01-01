// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/acr-value/format: 認証の水準を表す値は、スキームを持つ絶対 URI である */
public record AcrValue(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("AcrValue", Constraint.absoluteUri());

  public AcrValue {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static AcrValue of(String value) {
    return new AcrValue(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<AcrValue, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, AcrValue::new);
  }
}
