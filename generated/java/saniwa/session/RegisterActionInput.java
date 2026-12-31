// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record RegisterActionInput(
  RequestId rid,
  BrowserId actor,
  Option<RequestBindingId> presented,
  AccountId account
) {
  public RegisterActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(presented, "presented");
    Objects.requireNonNull(account, "account");
  }

  public RegisterActionInput withRid(RequestId rid) {
    return new RegisterActionInput(rid, actor, presented, account);
  }

  public RegisterActionInput withActor(BrowserId actor) {
    return new RegisterActionInput(rid, actor, presented, account);
  }

  public RegisterActionInput withPresented(Option<RequestBindingId> presented) {
    return new RegisterActionInput(rid, actor, presented, account);
  }

  public RegisterActionInput withAccount(AccountId account) {
    return new RegisterActionInput(rid, actor, presented, account);
  }
}
