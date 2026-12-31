// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record CancelActionInput(RequestId rid, BrowserId actor, Option<RequestBindingId> presented) {
  public CancelActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(presented, "presented");
  }

  public CancelActionInput withRid(RequestId rid) {
    return new CancelActionInput(rid, actor, presented);
  }

  public CancelActionInput withActor(BrowserId actor) {
    return new CancelActionInput(rid, actor, presented);
  }

  public CancelActionInput withPresented(Option<RequestBindingId> presented) {
    return new CancelActionInput(rid, actor, presented);
  }
}
