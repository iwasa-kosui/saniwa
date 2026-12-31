// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/query: URI のクエリは ASCII の文字列である */
public record UriQuery(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("UriQuery", Constraint.charset(Charset.ASCII));

  public UriQuery {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static UriQuery of(String value) {
    return new UriQuery(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<UriQuery, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, UriQuery::new);
  }
}
