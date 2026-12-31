// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/challenge-method/format: code_challenge_method は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
public record ChallengeMethodParam(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("ChallengeMethodParam", Constraint.charset(Charset.ASCII), Constraint.maxLength(64));

  public ChallengeMethodParam {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static ChallengeMethodParam of(String value) {
    return new ChallengeMethodParam(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ChallengeMethodParam, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ChallengeMethodParam::new);
  }
}
