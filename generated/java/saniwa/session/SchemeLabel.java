// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/uri-parts/scheme-label: スキームを区切った要素は ASCII の文字列である */
public final class SchemeLabel {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("SchemeLabel", Constraint.charset(Charset.ASCII));

  private final String value;

  private SchemeLabel(String value) {
    this.value = value;
  }

  /** 制約に反すれば例外を投げる。 */
  public static SchemeLabel of(String value) {
    return new SchemeLabel(CONSTRAINT.require(value));
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<SchemeLabel, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, SchemeLabel::new);
  }

  /** 文字列を分割した要素を、制約を検査せずに包む。制約に反する要素を受け入れるかは、規則が決める。 */
  static SchemeLabel fromSplit(String part) {
    return new SchemeLabel(part);
  }

  public String value() {
    return value;
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof SchemeLabel that && value.equals(that.value);
  }

  @Override
  public int hashCode() {
    return value.hashCode();
  }

  @Override
  public String toString() {
    return "SchemeLabel[value=" + value + "]";
  }
}
