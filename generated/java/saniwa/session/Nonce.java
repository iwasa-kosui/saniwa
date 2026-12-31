// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/nonce/format: nonce は1文字以上512文字以下の ASCII の文字列である */
public record Nonce(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("Nonce", Constraint.charset(Charset.ASCII), Constraint.minLength(1), Constraint.maxLength(512));

  public Nonce {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static Nonce of(String value) {
    return new Nonce(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<Nonce, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, Nonce::new);
  }
}
