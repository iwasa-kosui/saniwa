// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/userinfo: URI の userinfo は ASCII の文字列である */
public record UriUserinfo(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("UriUserinfo", Constraint.charset(Charset.ASCII));

  public UriUserinfo {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static UriUserinfo of(String value) {
    return new UriUserinfo(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<UriUserinfo, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, UriUserinfo::new);
  }
}
