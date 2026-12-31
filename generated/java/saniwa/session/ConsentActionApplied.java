// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record ConsentActionApplied(SessionState state, AuthorizationResponse response) {
  public ConsentActionApplied {
    Objects.requireNonNull(state, "state");
    Objects.requireNonNull(response, "response");
  }

  public ConsentActionApplied withState(SessionState state) {
    return new ConsentActionApplied(state, response);
  }

  public ConsentActionApplied withResponse(AuthorizationResponse response) {
    return new ConsentActionApplied(state, response);
  }
}
