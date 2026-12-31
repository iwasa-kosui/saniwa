// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/server-uri/absolute: 発行者の識別子とエンドポイントは、絶対 URI として解釈できる文字列である */
public record ServerUri(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("ServerUri", Constraint.absoluteUri());

  public ServerUri {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static ServerUri of(String value) {
    return new ServerUri(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ServerUri, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ServerUri::new);
  }
}
