// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/claim-value/language-tag: 言語は1文字以上64文字以下の ASCII の文字列である */
public record LanguageTag(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("LanguageTag", Constraint.charset(Charset.ASCII), Constraint.minLength(1), Constraint.maxLength(64));

  public LanguageTag {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static LanguageTag of(String value) {
    return new LanguageTag(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<LanguageTag, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, LanguageTag::new);
  }
}
