// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record ClientPresentation(
  UriHost host,
  UriHost redirectHost,
  UriScheme redirectScheme,
  boolean mayReachLocalApp
) {
  public ClientPresentation {
    Objects.requireNonNull(host, "host");
    Objects.requireNonNull(redirectHost, "redirectHost");
    Objects.requireNonNull(redirectScheme, "redirectScheme");
  }

  public ClientPresentation withHost(UriHost host) {
    return new ClientPresentation(host, redirectHost, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withRedirectHost(UriHost redirectHost) {
    return new ClientPresentation(host, redirectHost, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withRedirectScheme(UriScheme redirectScheme) {
    return new ClientPresentation(host, redirectHost, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withMayReachLocalApp(boolean mayReachLocalApp) {
    return new ClientPresentation(host, redirectHost, redirectScheme, mayReachLocalApp);
  }
}
