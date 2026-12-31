// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record ConsentActionInput(
  RequestId rid,
  BrowserId actor,
  Option<RequestBindingId> presented,
  AccountId account
) {
  public ConsentActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(presented, "presented");
    Objects.requireNonNull(account, "account");
  }

  public ConsentActionInput withRid(RequestId rid) {
    return new ConsentActionInput(rid, actor, presented, account);
  }

  public ConsentActionInput withActor(BrowserId actor) {
    return new ConsentActionInput(rid, actor, presented, account);
  }

  public ConsentActionInput withPresented(Option<RequestBindingId> presented) {
    return new ConsentActionInput(rid, actor, presented, account);
  }

  public ConsentActionInput withAccount(AccountId account) {
    return new ConsentActionInput(rid, actor, presented, account);
  }
}
