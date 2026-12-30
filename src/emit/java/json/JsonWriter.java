package saniwa.json;

import java.util.Map;

/** JSON.stringify と同じ文字列を作る。 */
final class JsonWriter {
  private JsonWriter() {}

  static void write(Json json, StringBuilder out) {
    switch (json) {
      case Json.Text(var value) -> quote(value, out);
      case Json.Int(var value) -> out.append(value);
      case Json.Decimal(var literal) -> out.append(literal);
      case Json.Bool(var value) -> out.append(value);
      case Json.Null() -> out.append("null");
      case Json.Items(var values) -> {
        out.append('[');
        String separator = "";
        for (Json value : values) {
          out.append(separator);
          write(value, out);
          separator = ",";
        }
        out.append(']');
      }
      case Json.Fields(var values) -> {
        out.append('{');
        String separator = "";
        for (Map.Entry<String, Json> field : values.entrySet()) {
          out.append(separator);
          quote(field.getKey(), out);
          out.append(':');
          write(field.getValue(), out);
          separator = ",";
        }
        out.append('}');
      }
    }
  }

  private static void quote(String text, StringBuilder out) {
    out.append('"');
    for (int i = 0; i < text.length(); i += 1) {
      char c = text.charAt(i);
      switch (c) {
        case '"' -> out.append("\\\"");
        case '\\' -> out.append("\\\\");
        case '\b' -> out.append("\\b");
        case '\f' -> out.append("\\f");
        case '\n' -> out.append("\\n");
        case '\r' -> out.append("\\r");
        case '\t' -> out.append("\\t");
        default -> {
          boolean paired = Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1));
          if (paired) {
            out.append(c).append(text.charAt(i + 1));
            i += 1;
          } else if (c < 0x20 || Character.isSurrogate(c)) {
            out.append(String.format("\\u%04x", (int) c));
          } else {
            out.append(c);
          }
        }
      }
    }
    out.append('"');
  }
}
