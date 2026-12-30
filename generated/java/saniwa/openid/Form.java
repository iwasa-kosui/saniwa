package saniwa.openid;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import saniwa.runtime.Option;
import saniwa.runtime.ParseError;
import saniwa.runtime.Result;

/** application/x-www-form-urlencoded のパラメーターの読み取り。重複と、読めない値を記録する。 */
final class Form {
  private final Map<String, List<Option<String>>> values = new HashMap<>();
  private boolean malformed = false;

  Form(String encoded) {
    for (String part : encoded.split("&")) {
      if (part.isEmpty()) continue;
      int at = part.indexOf('=');
      Option<String> value = decode(at < 0 ? "" : part.substring(at + 1));
      switch (decode(at < 0 ? part : part.substring(0, at))) {
        case Option.Some(var name) -> {
          List<Option<String>> given = values.computeIfAbsent(name, x -> new ArrayList<>());
          given.add(value);
          if (given.size() > 1 || value instanceof Option.None) malformed = true;
        }
        case Option.None() -> malformed = true;
      }
    }
  }

  /** 値の無いパラメーターは、無いものとして扱う。重複したパラメーターは、どの値も使わない。 */
  Option<String> raw(String name) {
    List<Option<String>> found = values.getOrDefault(name, List.of());
    return found.size() == 1 && found.get(0) instanceof Option.Some(var value) && !value.isEmpty() ? Option.some(value) : Option.none();
  }

  /** 値を読めないものも含めて、その名前のパラメーターがあるか。 */
  boolean has(String name) {
    return values.containsKey(name);
  }

  <T> Option<T> read(String name, Function<String, Result<T, ParseError>> parse) {
    if (!(raw(name) instanceof Option.Some(var value))) return Option.none();
    return switch (parse.apply(value)) {
      case Result.Ok(var parsed) -> Option.some(parsed);
      case Result.Err(var ignored) -> {
        malformed = true;
        yield Option.none();
      }
    };
  }

  /** 空文字列が「無い」を表す型を読む。 */
  <T> T readOr(String name, Function<String, Result<T, ParseError>> parse, T absent) {
    return read(name, parse) instanceof Option.Some(var value) ? value : absent;
  }

  void reject() {
    malformed = true;
  }

  boolean malformed() {
    return malformed;
  }

  /** 符号化を戻す。% の並びが UTF-8 として正しくなければ、値を返さない。JDK の URLDecoder は、正しくないバイト列を置き換えてしまう。 */
  static Option<String> decode(String encoded) {
    StringBuilder out = new StringBuilder();
    int position = 0;
    while (position < encoded.length()) {
      char c = encoded.charAt(position);
      if (c != '%') {
        out.append(c == '+' ? ' ' : c);
        position += 1;
        continue;
      }
      ByteArrayOutputStream bytes = new ByteArrayOutputStream();
      for (; position < encoded.length() && encoded.charAt(position) == '%'; position += 3) {
        int high = hexAt(encoded, position + 1);
        int low = hexAt(encoded, position + 2);
        if (high < 0 || low < 0) return Option.none();
        bytes.write(high * 16 + low);
      }
      try {
        out.append(StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes.toByteArray())));
      } catch (CharacterCodingException e) {
        return Option.none();
      }
    }
    return Option.some(out.toString());
  }

  private static int hexAt(String text, int position) {
    char c = position < text.length() ? text.charAt(position) : 0;
    return c < 0x80 ? Character.digit(c, 16) : -1;
  }
}
