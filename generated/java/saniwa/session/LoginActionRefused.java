// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record LoginActionRefused(Refusal error, AuthorizationResponse response) {
  public LoginActionRefused {
    Objects.requireNonNull(error, "error");
    Objects.requireNonNull(response, "response");
  }

  public LoginActionRefused withError(Refusal error) {
    return new LoginActionRefused(error, response);
  }

  public LoginActionRefused withResponse(AuthorizationResponse response) {
    return new LoginActionRefused(error, response);
  }
}
