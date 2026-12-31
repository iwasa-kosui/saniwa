// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record ConsentActionRefused(Refusal error, AuthorizationResponse response) {
  public ConsentActionRefused {
    Objects.requireNonNull(error, "error");
    Objects.requireNonNull(response, "response");
  }

  public ConsentActionRefused withError(Refusal error) {
    return new ConsentActionRefused(error, response);
  }

  public ConsentActionRefused withResponse(AuthorizationResponse response) {
    return new ConsentActionRefused(error, response);
  }
}
