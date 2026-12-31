// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record RegisterActionRefused(Refusal error, AuthorizationResponse response) {
  public RegisterActionRefused {
    Objects.requireNonNull(error, "error");
    Objects.requireNonNull(response, "response");
  }

  public RegisterActionRefused withError(Refusal error) {
    return new RegisterActionRefused(error, response);
  }

  public RegisterActionRefused withResponse(AuthorizationResponse response) {
    return new RegisterActionRefused(error, response);
  }
}
