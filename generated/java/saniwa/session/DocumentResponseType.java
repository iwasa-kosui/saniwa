// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

public record DocumentResponseType(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("DocumentResponseType", Constraint.notEmpty(), Constraint.wellFormed());

  public DocumentResponseType {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static DocumentResponseType of(String value) {
    return new DocumentResponseType(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<DocumentResponseType, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, DocumentResponseType::new);
  }
}
