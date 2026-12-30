// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record Endpoints(ServerUri authorization, ServerUri token, ServerUri jwks) {
  public Endpoints {
    Objects.requireNonNull(authorization, "authorization");
    Objects.requireNonNull(token, "token");
    Objects.requireNonNull(jwks, "jwks");
  }

  public Endpoints withAuthorization(ServerUri authorization) {
    return new Endpoints(authorization, token, jwks);
  }

  public Endpoints withToken(ServerUri token) {
    return new Endpoints(authorization, token, jwks);
  }

  public Endpoints withJwks(ServerUri jwks) {
    return new Endpoints(authorization, token, jwks);
  }
}
