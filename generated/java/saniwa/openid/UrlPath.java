package saniwa.openid;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import saniwa.runtime.Result;
import saniwa.session.ServerUri;
import saniwa.std.StandardFunctions;

/** ブラウザが URL を要求するときの、リクエストターゲットのパス。 */
final class UrlPath {
  private UrlPath() {}

  /** WHATWG URL Standard のとおりに、. と .. の区切りを取り除く。空のパスは / になる。 */
  static String of(ServerUri uri) {
    String path = switch (StandardFunctions.parseUri(uri.value())) {
      case Result.Ok(var parts) -> parts.path();
      case Result.Err(var reason) -> throw new IllegalArgumentException("URI を解釈できません: " + reason);
    };
    String[] segments = path.substring(path.startsWith("/") ? 1 : 0).split("/", -1);
    List<String> kept = new ArrayList<>();
    for (int i = 0; i < segments.length; i += 1) {
      String dots = segments[i].toLowerCase(Locale.ROOT).replace("%2e", ".");
      boolean special = dots.equals(".") || dots.equals("..");
      if (dots.equals("..") && !kept.isEmpty()) kept.remove(kept.size() - 1);
      if (!special) kept.add(segments[i]);
      else if (i == segments.length - 1) kept.add("");
    }
    return "/" + String.join("/", kept);
  }
}
