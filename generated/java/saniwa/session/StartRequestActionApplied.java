// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record StartRequestActionApplied(SessionState state, AuthorizationResponse response) {
  public StartRequestActionApplied {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(response, "response");
  }

  public StartRequestActionApplied withState(SessionState state) {
    return new StartRequestActionApplied(state, response);
  }

  public StartRequestActionApplied withResponse(AuthorizationResponse response) {
    return new StartRequestActionApplied(state, response);
  }
}
