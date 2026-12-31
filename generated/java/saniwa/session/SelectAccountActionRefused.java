// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record SelectAccountActionRefused(Refusal error, AuthorizationResponse response) {
  public SelectAccountActionRefused {
    Objects.requireNonNull(error, "error");
    Objects.requireNonNull(response, "response");
  }

  public SelectAccountActionRefused withError(Refusal error) {
    return new SelectAccountActionRefused(error, response);
  }

  public SelectAccountActionRefused withResponse(AuthorizationResponse response) {
    return new SelectAccountActionRefused(error, response);
  }
}
