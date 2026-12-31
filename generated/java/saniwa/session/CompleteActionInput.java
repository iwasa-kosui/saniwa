// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CompleteActionInput(RequestId rid, BrowserId actor, AuthorizationCode authorizationCode) {
  public CompleteActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(authorizationCode, "authorizationCode");
  }

  public CompleteActionInput withRid(RequestId rid) {
    return new CompleteActionInput(rid, actor, authorizationCode);
  }

  public CompleteActionInput withActor(BrowserId actor) {
    return new CompleteActionInput(rid, actor, authorizationCode);
  }

  public CompleteActionInput withAuthorizationCode(AuthorizationCode authorizationCode) {
    return new CompleteActionInput(rid, actor, authorizationCode);
  }
}
