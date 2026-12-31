// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record SelectAccountActionApplied(SessionState state, AuthorizationResponse response) {
  public SelectAccountActionApplied {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(response, "response");
  }

  public SelectAccountActionApplied withState(SessionState state) {
    return new SelectAccountActionApplied(state, response);
  }

  public SelectAccountActionApplied withResponse(AuthorizationResponse response) {
    return new SelectAccountActionApplied(state, response);
  }
}
