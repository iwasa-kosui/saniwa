// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CancelActionInput(RequestId rid, BrowserId actor) {
  public CancelActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
  }

  public CancelActionInput withRid(RequestId rid) {
    return new CancelActionInput(rid, actor);
  }

  public CancelActionInput withActor(BrowserId actor) {
    return new CancelActionInput(rid, actor);
  }
}
