// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/granted-scope/format: トークン応答の scope は ASCII の文字列である */
public record GrantedScope(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("GrantedScope", Constraint.charset(Charset.ASCII));

  public GrantedScope {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static GrantedScope of(String value) {
    return new GrantedScope(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<GrantedScope, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, GrantedScope::new);
  }
}
