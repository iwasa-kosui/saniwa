package saniwa.json;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/** RFC 8259 の JSON を読む。 */
final class JsonParser {
  // 信頼できない値で、再帰が深くなりすぎないようにする
  private static final int MAX_DEPTH = 100;

  private final String text;
  private int position = 0;

  private JsonParser(String text) {
    this.text = text;
  }

  static Json parse(String text) {
    JsonParser parser = new JsonParser(text);
    Json value = parser.value(0);
    parser.skipSpace();
    if (parser.position != text.length()) throw parser.malformed();
    return value;
  }

  private Json value(int depth) {
    if (depth > MAX_DEPTH) throw malformed();
    skipSpace();
    if (take("{")) return fields(depth);
    if (take("[")) return items(depth);
    if (take("\"")) return Json.text(string());
    if (take("true")) return Json.bool(true);
    if (take("false")) return Json.bool(false);
    if (take("null")) return new Json.Null();
    return number();
  }

  private Json fields(int depth) {
    Map<String, Json> found = new LinkedHashMap<>();
    if (takeAfterSpace("}")) return new Json.Fields(found);
    do {
      expect("\"");
      String name = string();
      expect(":");
      found.put(name, value(depth + 1));
    } while (takeAfterSpace(","));
    expect("}");
    return new Json.Fields(found);
  }

  private Json items(int depth) {
    List<Json> found = new ArrayList<>();
    if (takeAfterSpace("]")) return new Json.Items(found);
    do {
      found.add(value(depth + 1));
    } while (takeAfterSpace(","));
    expect("]");
    return new Json.Items(found);
  }

  private Json number() {
    Matcher matcher = Json.Decimal.NUMBER.matcher(text).region(position, text.length());
    if (!matcher.lookingAt()) throw malformed();
    position = matcher.end();
    String literal = matcher.group();
    try {
      return Json.integer(Long.parseLong(literal));
    } catch (NumberFormatException e) {
      return new Json.Decimal(literal);
    }
  }

  /** 開きの引用符の後から、閉じの引用符までを読む。 */
  private String string() {
    StringBuilder out = new StringBuilder();
    while (true) {
      char c = next();
      if (c == '"') return out.toString();
      if (c < 0x20) throw malformed();
      out.append(c == '\\' ? escaped() : c);
    }
  }

  private char escaped() {
    return switch (next()) {
      case '"' -> '"';
      case '\\' -> '\\';
      case '/' -> '/';
      case 'b' -> '\b';
      case 'f' -> '\f';
      case 'n' -> '\n';
      case 'r' -> '\r';
      case 't' -> '\t';
      case 'u' -> {
        int code = 0;
        for (int i = 0; i < 4; i += 1) {
          char c = next();
          int digit = c < 0x80 ? Character.digit(c, 16) : -1;
          if (digit < 0) throw malformed();
          code = code * 16 + digit;
        }
        yield (char) code;
      }
      default -> throw malformed();
    };
  }

  private char next() {
    if (position >= text.length()) throw malformed();
    position += 1;
    return text.charAt(position - 1);
  }

  private void skipSpace() {
    while (position < text.length() && " \t\n\r".indexOf(text.charAt(position)) >= 0) position += 1;
  }

  private boolean takeAfterSpace(String token) {
    skipSpace();
    return take(token);
  }

  private boolean take(String token) {
    if (!text.startsWith(token, position)) return false;
    position += token.length();
    return true;
  }

  private void expect(String token) {
    if (!takeAfterSpace(token)) throw malformed();
  }

  private JsonException malformed() {
    return new JsonException("JSON が " + position + " 文字目で壊れています");
  }
}
