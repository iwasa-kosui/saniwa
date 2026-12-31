// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record CompleteActionInput(
  RequestId rid,
  BrowserId actor,
  Option<RequestBindingId> presented,
  AuthorizationCode authorizationCode
) {
  public CompleteActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(actor, "actor");
    Objects.requireNonNull(presented, "presented");
    Objects.requireNonNull(authorizationCode, "authorizationCode");
  }

  public CompleteActionInput withRid(RequestId rid) {
    return new CompleteActionInput(rid, actor, presented, authorizationCode);
  }

  public CompleteActionInput withActor(BrowserId actor) {
    return new CompleteActionInput(rid, actor, presented, authorizationCode);
  }

  public CompleteActionInput withPresented(Option<RequestBindingId> presented) {
    return new CompleteActionInput(rid, actor, presented, authorizationCode);
  }

  public CompleteActionInput withAuthorizationCode(AuthorizationCode authorizationCode) {
    return new CompleteActionInput(rid, actor, presented, authorizationCode);
  }
}
