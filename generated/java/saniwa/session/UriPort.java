// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/port: URI のポートは ASCII の文字列である */
public record UriPort(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("UriPort", Constraint.charset(Charset.ASCII));

  public UriPort {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static UriPort of(String value) {
    return new UriPort(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<UriPort, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, UriPort::new);
  }
}
