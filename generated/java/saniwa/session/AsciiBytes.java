// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Bytes;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

public record AsciiBytes(Bytes value) {
  private static final Constraint<Bytes> CONSTRAINT =
    Constraint.of("AsciiBytes");

  public AsciiBytes {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static AsciiBytes of(Bytes value) {
    return new AsciiBytes(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<AsciiBytes, ParseError> parse(Bytes value) {
    return CONSTRAINT.parse(value, AsciiBytes::new);
  }
}
