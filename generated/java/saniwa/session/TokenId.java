// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

public record TokenId(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("TokenId", Constraint.notEmpty(), Constraint.wellFormed());

  public TokenId {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static TokenId of(String value) {
    return new TokenId(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<TokenId, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, TokenId::new);
  }
}
