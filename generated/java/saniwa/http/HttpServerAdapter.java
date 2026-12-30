package saniwa.http;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;

/**
 * JDK の com.sun.net.httpserver.HttpServer に、HTTP のプラグインをつなぐ。TLS は、このサーバーの手前で終端する。
 *
 * <p>パス / のコンテキストに登録する。リクエストターゲットが java.net.URI の文法に反すれば、JDK のサーバーが先に 400 を返し、ここには届かない。
 */
public final class HttpServerAdapter implements HttpHandler {
  public static final int DEFAULT_MAX_BODY_BYTES = 65_536;
  // 値を1つしか持てないヘッダー。重複すれば、最初の値を使う
  private static final Set<String> SINGLE = Set.of("authorization", "content-type");

  private final Function<HttpRequest, HttpResponse> handle;
  private final int maxBodyBytes;
  private final Consumer<Throwable> onError;

  /** 本文の上限を 64 KiB とし、応答の作成の失敗を記録しない。 */
  public HttpServerAdapter(Function<HttpRequest, HttpResponse> handle) {
    this(handle, DEFAULT_MAX_BODY_BYTES, failure -> {});
  }

  /**
   * @param maxBodyBytes 読み込む本文のバイト数の上限
   * @param onError 応答の作成の失敗を受け取る。利用者には理由を返さない
   */
  public HttpServerAdapter(Function<HttpRequest, HttpResponse> handle, int maxBodyBytes, Consumer<Throwable> onError) {
    if (maxBodyBytes < 0 || maxBodyBytes == Integer.MAX_VALUE) throw new IllegalArgumentException("本文の上限は、0 以上 " + Integer.MAX_VALUE + " 未満とします");
    this.handle = Objects.requireNonNull(handle, "handle");
    this.maxBodyBytes = maxBodyBytes;
    this.onError = Objects.requireNonNull(onError, "onError");
  }

  @Override
  public void handle(HttpExchange exchange) throws IOException {
    try (exchange) {
      try {
        respond(exchange);
      } catch (IOException | RuntimeException | Error e) {
        onError.accept(e);
        // 応答を書き始めていれば、接続を閉じるだけにする
        if (exchange.getResponseCode() < 0) send(exchange, HttpResponse.text(500, "Internal Server Error").withHeader("Connection", "close"));
      }
    }
  }

  private void respond(HttpExchange exchange) throws IOException {
    byte[] body;
    try {
      body = exchange.getRequestBody().readNBytes(maxBodyBytes + 1);
    } catch (IOException e) {
      // 分割の長さを読めないか、本文の途中で接続が切れた
      send(exchange, HttpResponse.text(400, "Bad Request").withHeader("Connection", "close"));
      return;
    }
    if (body.length > maxBodyBytes) {
      send(exchange, HttpResponse.text(413, "Content Too Large").withHeader("Connection", "close"));
      return;
    }
    send(exchange, handle.apply(new HttpRequest(exchange.getRequestMethod(), exchange.getRequestURI().toString(), headersOf(exchange.getRequestHeaders()), decoded(body))));
  }

  /** UTF-8 でないバイト列を、WHATWG Encoding Standard のとおりの数の置換文字にする。 */
  private static String decoded(byte[] body) {
    // JDK は、サロゲートを符号化した3バイトを1つの置換文字にする。UTF-8 に現れないバイトに変えて、1バイトずつ置き換えさせる
    for (int i = 0; i + 1 < body.length; i += 1) {
      if (body[i] == (byte) 0xed && (body[i + 1] & 0xe0) == 0xa0) body[i] = (byte) 0xff;
    }
    return new String(body, StandardCharsets.UTF_8);
  }

  private static Map<String, String> headersOf(Headers given) {
    Map<String, String> headers = new LinkedHashMap<>();
    given.forEach((name, values) -> headers.put(name.toLowerCase(Locale.ROOT), joined(name.toLowerCase(Locale.ROOT), values)));
    return headers;
  }

  private static String joined(String name, List<String> values) {
    if (SINGLE.contains(name)) return values.get(0);
    return String.join(name.equals("cookie") ? "; " : ", ", values);
  }

  private static void send(HttpExchange exchange, HttpResponse response) throws IOException {
    byte[] body = response.body().getBytes(StandardCharsets.UTF_8);
    Headers headers = exchange.getResponseHeaders();
    headers.clear();
    for (HttpResponse.Header header : response.headers()) headers.add(header.name(), header.value());
    if (exchange.getRequestMethod().equals("HEAD")) headers.set("Content-Length", String.valueOf(body.length));
    boolean empty = body.length == 0 || exchange.getRequestMethod().equals("HEAD");
    exchange.sendResponseHeaders(response.status(), empty ? -1 : body.length);
    if (!empty) exchange.getResponseBody().write(body);
  }
}
