// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CompleteActionApplied(SessionState state, AuthorizationResponse response) {
  public CompleteActionApplied {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(response, "response");
  }

  public CompleteActionApplied withState(SessionState state) {
    return new CompleteActionApplied(state, response);
  }

  public CompleteActionApplied withResponse(AuthorizationResponse response) {
    return new CompleteActionApplied(state, response);
  }
}
