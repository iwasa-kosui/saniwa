// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/scheme: URI のスキームは ASCII の文字列である */
public record UriScheme(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("UriScheme", Constraint.charset(Charset.ASCII));

  public UriScheme {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static UriScheme of(String value) {
    return new UriScheme(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<UriScheme, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, UriScheme::new);
  }
}
