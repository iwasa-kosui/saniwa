package saniwa.std;

import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;
import saniwa.runtime.Option;
import saniwa.runtime.Result;

/** RFC 3986 の構文による URI の解釈。値を正規化しない。 */
final class UriParser {
  private record Authority(Option<String> userinfo, String host, Option<String> port) {}

  private static final String UNRESERVED_OR_SUB_DELIMS = "A-Za-z0-9\\-._~!$&'()*+,;=";
  private static final Pattern SCHEME = Pattern.compile("[A-Za-z][A-Za-z0-9+\\-.]*+");
  private static final Pattern USERINFO = percentEncodable(":");
  private static final Pattern REG_NAME = percentEncodable("");
  private static final Pattern PATH = percentEncodable(":@/");
  private static final Pattern QUERY_OR_FRAGMENT = percentEncodable(":@/?");
  private static final Pattern IPV_FUTURE = Pattern.compile("[vV][0-9A-Fa-f]++\\.[" + UNRESERVED_OR_SUB_DELIMS + ":]++");
  private static final Pattern H16 = Pattern.compile("[0-9A-Fa-f]{1,4}");
  private static final Pattern DEC_OCTET = Pattern.compile("0|[1-9][0-9]?|1[0-9]{2}|2[0-4][0-9]|25[0-5]");
  // 先頭の 0 を除き、65535 以下
  private static final Pattern PORT = Pattern.compile("0*+(?:[1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5])?");
  private static final Pattern UPPERCASE = Pattern.compile("[A-Z]");

  private UriParser() {}

  // 繰り返しを強欲 (possessive) にして、長い入力でも再帰せずに照合する
  private static Pattern percentEncodable(String others) {
    return Pattern.compile("(?:[" + UNRESERVED_OR_SUB_DELIMS + others + "]|%[0-9A-Fa-f]{2})*+");
  }

  static Result<UriComponents, UriFailure> parse(String text) {
    int colon = text.indexOf(':');
    if (colon < 0) return unparseable();
    String scheme = text.substring(0, colon);
    if (!matches(SCHEME, scheme)) return unparseable();
    String afterScheme = text.substring(colon + 1);
    String beforeFragment = before(afterScheme, "#");
    Option<String> fragment = after(afterScheme, "#");
    String hierarchy = before(beforeFragment, "?");
    Option<String> query = after(beforeFragment, "?");
    if (!allMatch(QUERY_OR_FRAGMENT, fragment) || !allMatch(QUERY_OR_FRAGMENT, query)) return unparseable();

    boolean hasAuthority = hierarchy.startsWith("//");
    int pathStart = hasAuthority ? hierarchy.indexOf('/', 2) : 0;
    String path = pathStart < 0 ? "" : hierarchy.substring(pathStart);
    if (!matches(PATH, path)) return unparseable();
    Option<Authority> authority = hasAuthority
        ? splitAuthority(hierarchy.substring(2, pathStart < 0 ? hierarchy.length() : pathStart))
        : Option.some(new Authority(Option.none(), "", Option.none()));
    return switch (authority) {
      case Option.None() -> unparseable();
      case Option.Some(Authority(var userinfo, var host, var port)) -> {
        if (host.contains("%")) yield Result.err(UriFailure.PERCENT_ENCODED_HOST);
        if (hasUppercase(scheme) || hasUppercase(host)) yield Result.err(UriFailure.NOT_LOWERCASE);
        if (host.endsWith(".")) yield Result.err(UriFailure.TRAILING_DOT_HOST);
        if ((scheme.equals("http") || scheme.equals("https")) && host.isEmpty()) yield Result.err(UriFailure.MISSING_HOST);
        yield Result.ok(new UriComponents(scheme, hasAuthority, userinfo, host, port, path, query, fragment));
      }
    };
  }

  private static Option<Authority> splitAuthority(String text) {
    int at = text.indexOf('@');
    Option<String> userinfo = at < 0 ? Option.none() : Option.some(text.substring(0, at));
    String hostPort = text.substring(at + 1);
    if (!allMatch(USERINFO, userinfo)) return Option.none();
    if (!hostPort.startsWith("[")) {
      String host = before(hostPort, ":");
      return matches(REG_NAME, host) ? withPort(userinfo, host, hostPort.substring(host.length())) : Option.none();
    }
    int close = hostPort.indexOf(']');
    if (close < 0 || !isIpLiteral(hostPort.substring(1, close))) return Option.none();
    return withPort(userinfo, hostPort.substring(0, close + 1), hostPort.substring(close + 1));
  }

  /** suffix は、ホストの後に続く文字列。空か、: で始まるポート番号でなければならない。 */
  private static Option<Authority> withPort(Option<String> userinfo, String host, String suffix) {
    if (suffix.isEmpty()) return Option.some(new Authority(userinfo, host, Option.none()));
    String port = suffix.substring(1);
    boolean valid = suffix.startsWith(":") && !port.isEmpty() && matches(PORT, port);
    return valid ? Option.some(new Authority(userinfo, host, Option.some(port))) : Option.none();
  }

  private static boolean isIpLiteral(String inner) {
    return isIpv6(inner) || matches(IPV_FUTURE, inner);
  }

  private static boolean isIpv6(String text) {
    int gap = text.indexOf("::");
    if (gap < 0) return groupCount(groups(text)) == 8;
    if (text.indexOf("::", gap + 2) >= 0) return false;
    List<String> head = groups(text.substring(0, gap));
    if (!head.stream().allMatch(group -> matches(H16, group))) return false;
    int tail = groupCount(groups(text.substring(gap + 2)));
    return tail >= 0 && head.size() + tail <= 7;
  }

  private static List<String> groups(String text) {
    return text.isEmpty() ? List.of() : Arrays.asList(text.split(":", -1));
  }

  /** 16ビットの組の数。最後の IPv4 アドレスは2組と数える。不正な組があれば -1 を返す。 */
  private static int groupCount(List<String> groups) {
    int count = 0;
    for (int i = 0; i < groups.size(); i += 1) {
      if (matches(H16, groups.get(i))) count += 1;
      else if (i == groups.size() - 1 && isIpv4(groups.get(i))) count += 2;
      else return -1;
    }
    return count;
  }

  private static boolean isIpv4(String text) {
    List<String> octets = Arrays.asList(text.split("\\.", -1));
    return octets.size() == 4 && octets.stream().allMatch(octet -> matches(DEC_OCTET, octet));
  }

  private static boolean hasUppercase(String text) {
    return UPPERCASE.matcher(text).find();
  }

  private static boolean matches(Pattern pattern, String text) {
    return pattern.matcher(text).matches();
  }

  private static boolean allMatch(Pattern pattern, Option<String> text) {
    return switch (text) {
      case Option.Some(var found) -> matches(pattern, found);
      case Option.None() -> true;
    };
  }

  private static String before(String text, String separator) {
    int found = text.indexOf(separator);
    return found < 0 ? text : text.substring(0, found);
  }

  private static Option<String> after(String text, String separator) {
    int found = text.indexOf(separator);
    return found < 0 ? Option.none() : Option.some(text.substring(found + separator.length()));
  }

  private static Result<UriComponents, UriFailure> unparseable() {
    return Result.err(UriFailure.UNPARSEABLE);
  }
}
