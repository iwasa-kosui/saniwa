// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import java.util.function.Function;
import java.util.function.UnaryOperator;
import saniwa.runtime.Option;

/** 状態の保存先 */
public interface Store {
  /**
   * 状態を読み出して run に渡し、run が返した次の状態を保存する。
   *
   * <p>読み出しから保存までを、ほかの update と重ならないように行う。次の状態が無いか、run が例外を投げれば、保存しない。競合したときは、
   * run を新しい状態でやり直してよい。
   */
  <T> T update(Function<SessionState, Update<T>> run);

  /** 運用者が用意する値 (利用者のアカウントなど) を加える */
  default void seed(UnaryOperator<SessionState> change) {
    update(state -> new Update<>(Option.some(change.apply(state)), true));
  }

  /** 保存する状態と、update の呼び出し元に返す値 */
  record Update<T>(Option<SessionState> next, T value) {
    public Update {
      Objects.requireNonNull(next, "next");
      Objects.requireNonNull(value, "value");
    }
  }
}
