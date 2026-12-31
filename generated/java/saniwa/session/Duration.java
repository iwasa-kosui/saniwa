// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/duration/range: 期間は、0秒以上 2^53−1 秒以下の整数である */
public record Duration(long seconds) {
  private static final Constraint<Long> CONSTRAINT =
    Constraint.of("Duration", Constraint.safeInteger(), Constraint.atLeast(0L));

  public Duration {
    CONSTRAINT.require(seconds);
  }

  /** 制約に反すれば例外を投げる。 */
  public static Duration of(long seconds) {
    return new Duration(seconds);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<Duration, ParseError> parse(long seconds) {
    return CONSTRAINT.parse(seconds, Duration::new);
  }
}
