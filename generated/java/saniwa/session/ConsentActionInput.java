// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record ConsentActionInput(RequestId rid, BrowserId actor, AccountId account) {
  public ConsentActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(account, "account");
  }

  public ConsentActionInput withRid(RequestId rid) {
    return new ConsentActionInput(rid, actor, account);
  }

  public ConsentActionInput withActor(BrowserId actor) {
    return new ConsentActionInput(rid, actor, account);
  }

  public ConsentActionInput withAccount(AccountId account) {
    return new ConsentActionInput(rid, actor, account);
  }
}
