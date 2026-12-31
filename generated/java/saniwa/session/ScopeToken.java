// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/scope-token/format: scope の1つの値は1024文字以下の ASCII の文字列である */
public final class ScopeToken {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("ScopeToken", Constraint.charset(Charset.ASCII), Constraint.maxLength(1024));

  private final String value;

  private ScopeToken(String value) {
    this.value = value;
  }

  /** 制約に反すれば例外を投げる。 */
  public static ScopeToken of(String value) {
    return new ScopeToken(CONSTRAINT.require(value));
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ScopeToken, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ScopeToken::new);
  }

  /** 文字列を分割した要素を、制約を検査せずに包む。制約に反する要素を受け入れるかは、規則が決める。 */
  static ScopeToken fromSplit(String part) {
    return new ScopeToken(part);
  }

  public String value() {
    return value;
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof ScopeToken that && value.equals(that.value);
  }

  @Override
  public int hashCode() {
    return value.hashCode();
  }

  @Override
  public String toString() {
    return "ScopeToken[value=" + value + "]";
  }
}
