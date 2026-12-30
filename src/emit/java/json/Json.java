package saniwa.json;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

/** JSON の値。Decimal を除き、文字列にすると JavaScript の JSON.stringify と同じ文字列になる。 */
public sealed interface Json {
  record Text(String value) implements Json {
    public Text {
      Objects.requireNonNull(value, "value");
    }
  }

  record Int(long value) implements Json {}

  /** long で表せない数。書いてあるとおりに持つ。 */
  record Decimal(String literal) implements Json {
    static final Pattern NUMBER = Pattern.compile("-?+(?:0|[1-9][0-9]*+)(?:\\.[0-9]++)?+(?:[eE][+-]?+[0-9]++)?+");

    public Decimal {
      if (!NUMBER.matcher(literal).matches()) throw new JsonException("数ではありません");
    }
  }

  record Bool(boolean value) implements Json {}

  record Null() implements Json {}

  record Items(List<Json> values) implements Json {
    public Items {
      values = List.copyOf(values);
    }
  }

  /** フィールドの順序を保つ。 */
  record Fields(Map<String, Json> values) implements Json {
    public Fields {
      values = Collections.unmodifiableMap(new LinkedHashMap<>(values));
    }
  }

  static Json text(String value) {
    return new Text(value);
  }

  static Json integer(long value) {
    return new Int(value);
  }

  static Json bool(boolean value) {
    return new Bool(value);
  }

  static Json items(Json... values) {
    return new Items(List.of(values));
  }

  static Map.Entry<String, Json> field(String name, Json value) {
    return Map.entry(name, value);
  }

  @SafeVarargs
  static Fields fields(Map.Entry<String, Json>... fields) {
    Map<String, Json> values = new LinkedHashMap<>();
    for (Map.Entry<String, Json> field : fields) values.put(field.getKey(), field.getValue());
    return new Fields(values);
  }

  /** JSON の文法に従う文字列をすべて読む。同じ名前のフィールドがあれば、最後の値を使う。 */
  static Json parse(String text) {
    return JsonParser.parse(text);
  }

  default String asText() {
    if (this instanceof Text(var value)) return value;
    throw new JsonException("文字列ではありません");
  }

  default long asInteger() {
    if (this instanceof Int(var value)) return value;
    throw new JsonException("整数ではありません");
  }

  default boolean asBool() {
    if (this instanceof Bool(var value)) return value;
    throw new JsonException("真偽値ではありません");
  }

  default List<Json> asItems() {
    if (this instanceof Items(var values)) return values;
    throw new JsonException("列ではありません");
  }

  default Json field(String name) {
    if (!(this instanceof Fields(var values))) throw new JsonException("レコードではありません");
    Json found = values.get(name);
    if (found == null) throw new JsonException("フィールド " + name + " がありません");
    return found;
  }

  /** 列の要素。無ければ例外を投げる。 */
  default Json item(int index) {
    List<Json> values = asItems();
    if (index >= values.size()) throw new JsonException("列の要素が足りません");
    return values.get(index);
  }

  default String write() {
    StringBuilder out = new StringBuilder();
    JsonWriter.write(this, out);
    return out.toString();
  }
}
