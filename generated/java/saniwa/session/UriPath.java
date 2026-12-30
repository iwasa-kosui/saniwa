// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/path: URI のパスは ASCII の文字列である */
public record UriPath(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("UriPath", Constraint.charset(Charset.ASCII));

  public UriPath {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static UriPath of(String value) {
    return new UriPath(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<UriPath, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, UriPath::new);
  }
}
