// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record SelectAccountActionInput(
  RequestId rid,
  BrowserId actor,
  Option<RequestBindingId> presented,
  AccountId account
) {
  public SelectAccountActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(presented, "presented");
    Objects.requireNonNull(account, "account");
  }

  public SelectAccountActionInput withRid(RequestId rid) {
    return new SelectAccountActionInput(rid, actor, presented, account);
  }

  public SelectAccountActionInput withActor(BrowserId actor) {
    return new SelectAccountActionInput(rid, actor, presented, account);
  }

  public SelectAccountActionInput withPresented(Option<RequestBindingId> presented) {
    return new SelectAccountActionInput(rid, actor, presented, account);
  }

  public SelectAccountActionInput withAccount(AccountId account) {
    return new SelectAccountActionInput(rid, actor, presented, account);
  }
}
