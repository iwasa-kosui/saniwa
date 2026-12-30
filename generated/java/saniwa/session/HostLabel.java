// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/host-label: ホストを区切った要素は ASCII の文字列である */
public final class HostLabel {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("HostLabel", Constraint.charset(Charset.ASCII));

  private final String value;

  private HostLabel(String value) {
    this.value = value;
  }

  /** 制約に反すれば例外を投げる。 */
  public static HostLabel of(String value) {
    return new HostLabel(CONSTRAINT.require(value));
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<HostLabel, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, HostLabel::new);
  }

  /** 文字列を分割した要素を、制約を検査せずに包む。制約に反する要素を受け入れるかは、規則が決める。 */
  static HostLabel fromSplit(String part) {
    return new HostLabel(part);
  }

  public String value() {
    return value;
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof HostLabel that && value.equals(that.value);
  }

  @Override
  public int hashCode() {
    return value.hashCode();
  }

  @Override
  public String toString() {
    return "HostLabel[value=" + value + "]";
  }
}
