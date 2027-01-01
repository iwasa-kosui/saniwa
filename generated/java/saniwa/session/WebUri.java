// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/web-uri: profile、picture、website のクレームの値は、スキームが http か https の絶対 URI である */
public record WebUri(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("WebUri", Constraint.absoluteUri(), Constraint.schemes("http", "https"));

  public WebUri {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static WebUri of(String value) {
    return new WebUri(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<WebUri, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, WebUri::new);
  }
}
