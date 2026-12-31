// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record LoginActionApplied(SessionState state, AuthorizationResponse response) {
  public LoginActionApplied {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(response, "response");
  }

  public LoginActionApplied withState(SessionState state) {
    return new LoginActionApplied(state, response);
  }

  public LoginActionApplied withResponse(AuthorizationResponse response) {
    return new LoginActionApplied(state, response);
  }
}
