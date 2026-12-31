// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record LoginActionInput(RequestId rid, BrowserId actor, Option<RequestBindingId> presented, AccountId account) {
  public LoginActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(presented, "presented");
    Objects.requireNonNull(account, "account");
  }

  public LoginActionInput withRid(RequestId rid) {
    return new LoginActionInput(rid, actor, presented, account);
  }

  public LoginActionInput withActor(BrowserId actor) {
    return new LoginActionInput(rid, actor, presented, account);
  }

  public LoginActionInput withPresented(Option<RequestBindingId> presented) {
    return new LoginActionInput(rid, actor, presented, account);
  }

  public LoginActionInput withAccount(AccountId account) {
    return new LoginActionInput(rid, actor, presented, account);
  }
}
