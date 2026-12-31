// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CancelActionRefused(Refusal error, AuthorizationResponse response) {
  public CancelActionRefused {
    Objects.requireNonNull(error, "error");
    Objects.requireNonNull(response, "response");
  }

  public CancelActionRefused withError(Refusal error) {
    return new CancelActionRefused(error, response);
  }

  public CancelActionRefused withResponse(AuthorizationResponse response) {
    return new CancelActionRefused(error, response);
  }
}
