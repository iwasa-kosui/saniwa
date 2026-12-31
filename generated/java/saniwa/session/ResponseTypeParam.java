// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.Charset;
import saniwa.runtime.Constraint;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** session/response-type/format: response_type は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す */
public record ResponseTypeParam(String value) {
  private static final Constraint<String> CONSTRAINT =
    Constraint.of("ResponseTypeParam", Constraint.charset(Charset.ASCII), Constraint.maxLength(64));

  public ResponseTypeParam {
    CONSTRAINT.require(value);
  }

  /** 制約に反すれば例外を投げる。 */
  public static ResponseTypeParam of(String value) {
    return new ResponseTypeParam(value);
  }

  /** 制約に反すれば失敗を返す。 */
  public static Result<ResponseTypeParam, ParseError> parse(String value) {
    return CONSTRAINT.parse(value, ResponseTypeParam::new);
  }
}
