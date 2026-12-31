// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/grant-type/format: grant_type は256文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
public record GrantTypeParam(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("GrantTypeParam", Constraint.charset(Charset.ASCII), Constraint.maxLength(256));

  public GrantTypeParam {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static GrantTypeParam of(String value) {
    return new GrantTypeParam(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<GrantTypeParam, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, GrantTypeParam::new);
  }
}
