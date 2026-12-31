// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record LoginActionInput(RequestId rid, BrowserId actor, AccountId account) {
  public LoginActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(account, "account");
  }

  public LoginActionInput withRid(RequestId rid) {
    return new LoginActionInput(rid, actor, account);
  }

  public LoginActionInput withActor(BrowserId actor) {
    return new LoginActionInput(rid, actor, account);
  }

  public LoginActionInput withAccount(AccountId account) {
    return new LoginActionInput(rid, actor, account);
  }
}
