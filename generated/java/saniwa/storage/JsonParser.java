package saniwa.storage;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 保存した値に現れる JSON だけを読む。空白、小数、指数、null は、書かないので拒否する。 */
final class JsonParser {
  // 壊れた値で、再帰が深くなりすぎないようにする
  private static final int MAX_DEPTH = 100;

  private final String text;
  private int position = 0;

  private JsonParser(String text) {
    this.text = text;
  }

  static Json parse(String text) {
    JsonParser parser = new JsonParser(text);
    Json value = parser.value(0);
    if (parser.position != text.length()) throw parser.malformed();
    return value;
  }

  private Json value(int depth) {
    if (depth > MAX_DEPTH) throw malformed();
    if (take("{")) return fields(depth);
    if (take("[")) return items(depth);
    if (take("\"")) return Json.text(string());
    if (take("true")) return Json.bool(true);
    if (take("false")) return Json.bool(false);
    return integer();
  }

  private Json fields(int depth) {
    Map<String, Json> found = new LinkedHashMap<>();
    if (take("}")) return new Json.Fields(found);
    do {
      expect("\"");
      String name = string();
      expect(":");
      if (found.put(name, value(depth + 1)) != null) throw malformed();
    } while (take(","));
    expect("}");
    return new Json.Fields(found);
  }

  private Json items(int depth) {
    List<Json> found = new ArrayList<>();
    if (take("]")) return new Json.Items(found);
    do {
      found.add(value(depth + 1));
    } while (take(","));
    expect("]");
    return new Json.Items(found);
  }

  private Json integer() {
    int start = position;
    take("-");
    int digits = position;
    while (position < text.length() && text.charAt(position) >= '0' && text.charAt(position) <= '9') position += 1;
    if (digits == position || (text.charAt(digits) == '0' && position > digits + 1)) throw malformed();
    try {
      return Json.integer(Long.parseLong(text.substring(start, position)));
    } catch (NumberFormatException e) {
      throw malformed();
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

  private boolean take(String token) {
    if (!text.startsWith(token, position)) return false;
    position += token.length();
    return true;
  }

  private void expect(String token) {
    if (!take(token)) throw malformed();
  }

  private StoredValueException malformed() {
    return new StoredValueException("JSON が " + position + " 文字目で壊れています");
  }
}
