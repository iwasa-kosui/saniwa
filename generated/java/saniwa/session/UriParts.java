// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record UriParts(
  UriScheme scheme,
  boolean hasAuthority,
  Option<UriUserinfo> userinfo,
  UriHost host,
  Option<UriPort> port,
  UriPath path,
  Option<UriQuery> query,
  Option<UriFragment> fragment
) {
  public UriParts {
    Objects.requireNonNull(scheme, "scheme");
    Objects.requireNonNull(userinfo, "userinfo");
    Objects.requireNonNull(host, "host");
    Objects.requireNonNull(port, "port");
    Objects.requireNonNull(path, "path");
    Objects.requireNonNull(query, "query");
    Objects.requireNonNull(fragment, "fragment");
  }

  public UriParts withScheme(UriScheme scheme) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }

  public UriParts withHasAuthority(boolean hasAuthority) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }

  public UriParts withUserinfo(Option<UriUserinfo> userinfo) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }

  public UriParts withHost(UriHost host) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }

  public UriParts withPort(Option<UriPort> port) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }

  public UriParts withPath(UriPath path) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }

  public UriParts withQuery(Option<UriQuery> query) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }

  public UriParts withFragment(Option<UriFragment> fragment) {
    return new UriParts(scheme, hasAuthority, userinfo, host, port, path, query, fragment);
  }
}
