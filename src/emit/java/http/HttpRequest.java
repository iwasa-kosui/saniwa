package saniwa.http;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import saniwa.runtime.Option;

/**
 * フレームワークに依存しない HTTP のリクエスト。
 *
 * @param target リクエストターゲット。パスとクエリを、復号せずに持つ
 * @param headers ヘッダー。名前は小文字にして持つ
 * @param body UTF-8 として読んだ本文
 */
public record HttpRequest(String method, String target, Map<String, String> headers, String body) {
  public HttpRequest {
    Objects.requireNonNull(method, "method");
    Objects.requireNonNull(target, "target");
    Objects.requireNonNull(body, "body");
    Map<String, String> copy = new LinkedHashMap<>();
    headers.forEach((name, value) -> {
      if (copy.put(name.toLowerCase(Locale.ROOT), Objects.requireNonNull(value, "value")) != null) {
        throw new IllegalArgumentException("ヘッダーの名前が重複しています");
      }
    });
    headers = Collections.unmodifiableMap(copy);
  }

  public Option<String> header(String name) {
    String found = headers.get(name.toLowerCase(Locale.ROOT));
    return found == null ? Option.none() : Option.some(found);
  }

  /** クエリ、ヘッダー、本文は、認可コードや秘密を含みうるので、出さない。 */
  @Override
  public String toString() {
    int query = target.indexOf('?');
    return "HttpRequest[" + method + " " + (query < 0 ? target : target.substring(0, query)) + "]";
  }
}
