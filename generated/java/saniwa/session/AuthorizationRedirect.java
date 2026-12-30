// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;

public record AuthorizationRedirect(
  long status,
  RedirectUri destination,
  AuthorizationResult result,
  Option<ClientState> clientState,
  ServerUri issuer
) {
  public AuthorizationRedirect {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(destination, "destination");
    Objects.requireNonNull(result, "result");
    Objects.requireNonNull(clientState, "clientState");
    Objects.requireNonNull(issuer, "issuer");
  }

  public AuthorizationRedirect withStatus(long status) {
    return new AuthorizationRedirect(status, destination, result, clientState, issuer);
  }

  public AuthorizationRedirect withDestination(RedirectUri destination) {
    return new AuthorizationRedirect(status, destination, result, clientState, issuer);
  }

  public AuthorizationRedirect withResult(AuthorizationResult result) {
    return new AuthorizationRedirect(status, destination, result, clientState, issuer);
  }

  public AuthorizationRedirect withClientState(Option<ClientState> clientState) {
    return new AuthorizationRedirect(status, destination, result, clientState, issuer);
  }

  public AuthorizationRedirect withIssuer(ServerUri issuer) {
    return new AuthorizationRedirect(status, destination, result, clientState, issuer);
  }
}
