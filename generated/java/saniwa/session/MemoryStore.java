// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;
import saniwa.runtime.Option;

/** メモリ上の保存先。プロセスが終われば消える。期限の切れた値も消さない */
public final class MemoryStore implements Store {
  private final ReentrantLock lock = new ReentrantLock();
  private SessionState state;

  public MemoryStore(SessionState initial) {
    this.state = Objects.requireNonNull(initial, "initial");
  }

  public SessionState current() {
    lock.lock();
    try {
      return state;
    } finally {
      lock.unlock();
    }
  }

  @Override
  public <T> T update(Function<SessionState, Update<T>> run) {
    if (lock.isHeldByCurrentThread()) throw new IllegalStateException("update の中で update を呼び出しています");
    lock.lock();
    try {
      Update<T> update = run.apply(state);
      if (update.next() instanceof Option.Some(var next)) state = next;
      return update.value();
    } finally {
      lock.unlock();
    }
  }
}
