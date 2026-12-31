// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CompleteActionRefused(Refusal error, AuthorizationResponse response) {
  public CompleteActionRefused {
    Objects.requireNonNull(error, "error");
    Objects.requireNonNull(response, "response");
  }

  public CompleteActionRefused withError(Refusal error) {
    return new CompleteActionRefused(error, response);
  }

  public CompleteActionRefused withResponse(AuthorizationResponse response) {
    return new CompleteActionRefused(error, response);
  }
}
