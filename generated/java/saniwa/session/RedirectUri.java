// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/redirect-uri/absolute: redirect_uri は、絶対 URI として解釈できる文字列である */
public record RedirectUri(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("RedirectUri", Constraint.absoluteUri());

  public RedirectUri {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static RedirectUri of(String value) {
    return new RedirectUri(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<RedirectUri, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, RedirectUri::new);
  }
}
