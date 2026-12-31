// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record StartResponse(AuthorizationResponse page, Option<RequestSecret> requestCookie) {
  public StartResponse {
    Objects.requireNonNull(page, "page");
    Objects.requireNonNull(requestCookie, "requestCookie");
  }

  public StartResponse withPage(AuthorizationResponse page) {
    return new StartResponse(page, requestCookie);
  }

  public StartResponse withRequestCookie(Option<RequestSecret> requestCookie) {
    return new StartResponse(page, requestCookie);
  }
}
