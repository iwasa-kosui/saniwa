package saniwa.std;

import java.util.Objects;
import saniwa.runtime.Option;

/** URI の構成要素。 */
public record UriComponents(
    String scheme,
    boolean hasAuthority,
    Option<String> userinfo,
    String host,
    Option<String> port,
    String path,
    Option<String> query,
    Option<String> fragment) {
  public UriComponents {
    Objects.requireNonNull(scheme, "scheme");
    Objects.requireNonNull(userinfo, "userinfo");
    Objects.requireNonNull(host, "host");
    Objects.requireNonNull(port, "port");
    Objects.requireNonNull(path, "path");
    Objects.requireNonNull(query, "query");
    Objects.requireNonNull(fragment, "fragment");
  }
}
