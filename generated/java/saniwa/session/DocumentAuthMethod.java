// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

public record DocumentAuthMethod(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("DocumentAuthMethod", Constraint.notEmpty(), Constraint.wellFormed());

  public DocumentAuthMethod {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static DocumentAuthMethod of(String value) {
    return new DocumentAuthMethod(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<DocumentAuthMethod, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, DocumentAuthMethod::new);
  }
}
