// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/path-segment: パスを区切った要素は ASCII の文字列である */
public final class PathSegment {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("PathSegment", Constraint.charset(Charset.ASCII));

  private final String value;

  private PathSegment(String value) {
    this.value = value;
  }

  /** 制約に反すれば例外を投げる。 */
  public static PathSegment of(String value) {
    return new PathSegment(CONSTRAINT.require(value));
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<PathSegment, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, PathSegment::new);
  }

  /** 文字列を分割した要素を、制約を検査せずに包む。制約に反する要素を受け入れるかは、規則が決める。 */
  static PathSegment fromSplit(String part) {
    return new PathSegment(part);
  }

  public String value() {
    return value;
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof PathSegment that && value.equals(that.value);
  }

  @Override
  public int hashCode() {
    return value.hashCode();
  }

  @Override
  public String toString() {
    return "PathSegment[value=" + value + "]";
  }
}
