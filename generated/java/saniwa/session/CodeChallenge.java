// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/code-challenge/format: code_challenge は SHA-256 の base64url で43文字である */
public record CodeChallenge(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "CodeChallenge",
      Constraint.charset(Charset.BASE64URL),
      Constraint.minLength(43),
      Constraint.maxLength(43)
    );

  public CodeChallenge {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static CodeChallenge of(String value) {
    return new CodeChallenge(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<CodeChallenge, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, CodeChallenge::new);
  }
}
