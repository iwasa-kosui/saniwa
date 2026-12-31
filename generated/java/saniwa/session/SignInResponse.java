// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record SignInResponse(AuthorizationResponse page, Option<BrowserSecret> loginCookie) {
  public SignInResponse {
    Objects.requireNonNull(page, "page");
    Objects.requireNonNull(loginCookie, "loginCookie");
  }

  public SignInResponse withPage(AuthorizationResponse page) {
    return new SignInResponse(page, loginCookie);
  }

  public SignInResponse withLoginCookie(Option<BrowserSecret> loginCookie) {
    return new SignInResponse(page, loginCookie);
  }
}
