// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/scope-param/format: scope は1024文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
public record ScopeParam(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("ScopeParam", Constraint.charset(Charset.ASCII), Constraint.maxLength(1024));

  public ScopeParam {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static ScopeParam of(String value) {
    return new ScopeParam(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ScopeParam, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ScopeParam::new);
  }
}
