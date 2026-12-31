// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

public record CodeId(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("CodeId", Constraint.notEmpty(), Constraint.wellFormed());

  public CodeId {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static CodeId of(String value) {
    return new CodeId(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<CodeId, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, CodeId::new);
  }
}
