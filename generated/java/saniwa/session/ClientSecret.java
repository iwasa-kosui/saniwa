// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;
import saniwa.runtime.Secrets;

/** session/client-secret/format: client_secret は43文字以上256文字以下の base64url の文字列である */
public final class ClientSecret {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "ClientSecret",
      Constraint.charset(Charset.BASE64URL),
      Constraint.minLength(43),
      Constraint.maxLength(256)
    );

  private final String value;

  private ClientSecret(String value) {
    this.value = value;
  }

  /** 制約に反すれば例外を投げる。 */
  public static ClientSecret of(String value) {
    return new ClientSecret(CONSTRAINT.require(value));
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ClientSecret, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ClientSecret::new);
  }

  /** 秘密の値を取り出す。ログや例外に出さない。 */
  public String reveal() {
    return value;
  }

  /** 最初に異なる文字の位置によって、比較の時間が変わらない。長さの違いは時間に現れる。 */
  @Override
  public boolean equals(Object other) {
    return other instanceof ClientSecret that && Secrets.same(value, that.value);
  }

  /** ハッシュから値を推測されないように、どの値でも同じにする。 */
  @Override
  public int hashCode() {
    return 0;
  }

  /** 値を出さない。 */
  @Override
  public String toString() {
    return "ClientSecret[秘密]";
  }
}
