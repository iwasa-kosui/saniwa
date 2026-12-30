// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CompleteActionInput(RequestId rid, AuthorizationCode authorizationCode) {
  public CompleteActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(authorizationCode, "authorizationCode");
  }

  public CompleteActionInput withRid(RequestId rid) {
    return new CompleteActionInput(rid, authorizationCode);
  }

  public CompleteActionInput withAuthorizationCode(AuthorizationCode authorizationCode) {
    return new CompleteActionInput(rid, authorizationCode);
  }
}
