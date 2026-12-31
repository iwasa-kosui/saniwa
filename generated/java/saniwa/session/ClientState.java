// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/client-state/format: 認可リクエストの state は1文字以上2048文字以下の ASCII の文字列である */
public record ClientState(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of(
      "ClientState",
      Constraint.charset(Charset.ASCII),
      Constraint.minLength(1),
      Constraint.maxLength(2048)
    );

  public ClientState {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static ClientState of(String value) {
    return new ClientState(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ClientState, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ClientState::new);
  }
}
