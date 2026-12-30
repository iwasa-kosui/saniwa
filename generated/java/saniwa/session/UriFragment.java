// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/fragment: URI のフラグメントは ASCII の文字列である */
public record UriFragment(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("UriFragment", Constraint.charset(Charset.ASCII));

  public UriFragment {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static UriFragment of(String value) {
    return new UriFragment(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<UriFragment, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, UriFragment::new);
  }
}
