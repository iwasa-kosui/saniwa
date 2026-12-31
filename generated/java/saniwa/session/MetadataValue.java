// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/metadata-value/format: メタデータの値は1文字以上64文字以下の ASCII の文字列である */
public record MetadataValue(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "MetadataValue",
      Constraint.charset(Charset.ASCII),
      Constraint.minLength(1),
      Constraint.maxLength(64)
    );

  public MetadataValue {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static MetadataValue of(String value) {
    return new MetadataValue(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<MetadataValue, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, MetadataValue::new);
  }
}
