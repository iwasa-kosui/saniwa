package saniwa.http;

import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import saniwa.runtime.Option;

/**
 * フレームワークに依存しない HTTP の応答。
 *
 * @param headers ヘッダー。同じ名前を複数持てる
 * @param body UTF-8 として書く本文
 */
public record HttpResponse(int status, List<Header> headers, String body) {
  public record Header(String name, String value) {
    public Header {
      Objects.requireNonNull(name, "name");
      Objects.requireNonNull(value, "value");
    }
  }

  public HttpResponse {
    headers = List.copyOf(headers);
    Objects.requireNonNull(body, "body");
  }

  public static HttpResponse text(int status, String body, Header... headers) {
    return of(status, "text/plain; charset=utf-8", body, headers);
  }

  public static HttpResponse json(int status, String body, Header... headers) {
    return of(status, "application/json", body, headers);
  }

  private static HttpResponse of(int status, String contentType, String body, Header... headers) {
    return new HttpResponse(status, Stream.concat(Stream.of(new Header("Content-Type", contentType)), Stream.of(headers)).toList(), body);
  }

  public HttpResponse withHeader(String name, String value) {
    return new HttpResponse(status, Stream.concat(headers.stream(), Stream.of(new Header(name, value))).toList(), body);
  }

  /** 同じ名前のヘッダーが複数あれば、最初の値を返す。 */
  public Option<String> header(String name) {
    for (Header header : headers) if (header.name().equalsIgnoreCase(name)) return Option.some(header.value());
    return Option.none();
  }

  /** ヘッダーと本文は、認可コードやトークンを含みうるので、出さない。 */
  @Override
  public String toString() {
    return "HttpResponse[" + status + "]";
  }
}
