// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record StartResponse(
  AuthorizationResponse page,
  Option<RequestCookie> requestCookie,
  ValueSet<RequestId> removedCookies
) {
  public StartResponse {
    Objects.requireNonNull(page, "page");
    Objects.requireNonNull(requestCookie, "requestCookie");
    Objects.requireNonNull(removedCookies, "removedCookies");
  }

  public StartResponse withPage(AuthorizationResponse page) {
    return new StartResponse(page, requestCookie, removedCookies);
  }

  public StartResponse withRequestCookie(Option<RequestCookie> requestCookie) {
    return new StartResponse(page, requestCookie, removedCookies);
  }

  public StartResponse withRemovedCookies(ValueSet<RequestId> removedCookies) {
    return new StartResponse(page, requestCookie, removedCookies);
  }
}
