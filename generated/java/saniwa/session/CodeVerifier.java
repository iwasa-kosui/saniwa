// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/code-verifier/format: code_verifier は43から128文字の unreserved 文字である */
public record CodeVerifier(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "CodeVerifier",
      Constraint.charset(Charset.UNRESERVED),
      Constraint.minLength(43),
      Constraint.maxLength(128)
    );

  public CodeVerifier {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static CodeVerifier of(String value) {
    return new CodeVerifier(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<CodeVerifier, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, CodeVerifier::new);
  }
}
