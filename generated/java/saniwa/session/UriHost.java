// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/host: URI のホストは ASCII の文字列である */
public record UriHost(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("UriHost", Constraint.charset(Charset.ASCII));

  public UriHost {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static UriHost of(String value) {
    return new UriHost(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<UriHost, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, UriHost::new);
  }
}
