// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

public record BrowserId(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("BrowserId", Constraint.notEmpty(), Constraint.wellFormed());

  public BrowserId {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static BrowserId of(String value) {
    return new BrowserId(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<BrowserId, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, BrowserId::new);
  }
}
