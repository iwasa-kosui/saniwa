// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record RegisterActionApplied(SessionState state, AuthorizationResponse response) {
  public RegisterActionApplied {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(response, "response");
  }

  public RegisterActionApplied withState(SessionState state) {
    return new RegisterActionApplied(state, response);
  }

  public RegisterActionApplied withResponse(AuthorizationResponse response) {
    return new RegisterActionApplied(state, response);
  }
}
