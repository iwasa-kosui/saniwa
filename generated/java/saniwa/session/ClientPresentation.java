// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record ClientPresentation(
  UriHost host,
  Option<UriPort> port,
  UriHost redirectHost,
  Option<UriPort> redirectPort,
  UriScheme redirectScheme,
  boolean mayReachLocalApp
) {
  public ClientPresentation {
    Objects.requireNonNull(host, "host");
    Objects.requireNonNull(port, "port");
    Objects.requireNonNull(redirectHost, "redirectHost");
    Objects.requireNonNull(redirectPort, "redirectPort");
    Objects.requireNonNull(redirectScheme, "redirectScheme");
  }

  public ClientPresentation withHost(UriHost host) {
    return new ClientPresentation(host, port, redirectHost, redirectPort, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withPort(Option<UriPort> port) {
    return new ClientPresentation(host, port, redirectHost, redirectPort, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withRedirectHost(UriHost redirectHost) {
    return new ClientPresentation(host, port, redirectHost, redirectPort, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withRedirectPort(Option<UriPort> redirectPort) {
    return new ClientPresentation(host, port, redirectHost, redirectPort, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withRedirectScheme(UriScheme redirectScheme) {
    return new ClientPresentation(host, port, redirectHost, redirectPort, redirectScheme, mayReachLocalApp);
  }

  public ClientPresentation withMayReachLocalApp(boolean mayReachLocalApp) {
    return new ClientPresentation(host, port, redirectHost, redirectPort, redirectScheme, mayReachLocalApp);
  }
}
