// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Bytes;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/digest/length: ダイジェストは SHA-256 の32バイトである */
public record Digest(Bytes value) {
  private static final Constraint<Bytes> CONSTRAINT =
    Constraint.of("Digest", Constraint.byteLength(32));

  public Digest {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static Digest of(Bytes value) {
    return new Digest(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<Digest, ParseError> parse(Bytes value) {
    return CONSTRAINT.parse(value, Digest::new);
  }
}
