// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CancelActionApplied(SessionState state, AuthorizationResponse response) {
  public CancelActionApplied {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(response, "response");
  }

  public CancelActionApplied withState(SessionState state) {
    return new CancelActionApplied(state, response);
  }

  public CancelActionApplied withResponse(AuthorizationResponse response) {
    return new CancelActionApplied(state, response);
  }
}
