// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;
import saniwa.runtime.Secrets;

/** session/authorization-code/format: 認可コードは、256ビットの値を base64url で表した43文字である */
public final class AuthorizationCode {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "AuthorizationCode",
      Constraint.charset(Charset.BASE64URL),
      Constraint.minLength(43),
      Constraint.maxLength(43)
    );

  private final String value;

  private AuthorizationCode(String value) {
    this.value = value;
  }

  /** 制約に反すれば例外を投げる。 */
  public static AuthorizationCode of(String value) {
    return new AuthorizationCode(CONSTRAINT.require(value));
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<AuthorizationCode, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, AuthorizationCode::new);
  }

  /** 秘密の値を取り出す。ログや例外に出さない。 */
  public String reveal() {
    return value;
  }

  /** 最初に異なる文字の位置によって、比較の時間が変わらない。長さの違いは時間に現れる。 */
  @Override
  public boolean equals(Object other) {
    return other instanceof AuthorizationCode that && Secrets.same(value, that.value);
  }

  /** ハッシュから値を推測されないように、どの値でも同じにする。 */
  @Override
  public int hashCode() {
    return 0;
  }

  /** 値を出さない。 */
  @Override
  public String toString() {
    return "AuthorizationCode[秘密]";
  }
}
