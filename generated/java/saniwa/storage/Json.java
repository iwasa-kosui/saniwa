package saniwa.storage;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** 保存する値の JSON。文字列にすると、JavaScript の JSON.stringify と同じ文字列になる。 */
public sealed interface Json {
  record Text(String value) implements Json {
    public Text {
      Objects.requireNonNull(value, "value");
    }
  }

  record Int(long value) implements Json {}

  record Bool(boolean value) implements Json {}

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
  static Json fields(Map.Entry<String, Json>... fields) {
    Map<String, Json> values = new LinkedHashMap<>();
    for (Map.Entry<String, Json> field : fields) values.put(field.getKey(), field.getValue());
    return new Fields(values);
  }

  static Json parse(String text) {
    return JsonParser.parse(text);
  }

  default String asText() {
    if (this instanceof Text(var value)) return value;
    throw new StoredValueException("文字列ではありません");
  }

  default long asInteger() {
    if (this instanceof Int(var value)) return value;
    throw new StoredValueException("整数ではありません");
  }

  default boolean asBool() {
    if (this instanceof Bool(var value)) return value;
    throw new StoredValueException("真偽値ではありません");
  }

  default List<Json> asItems() {
    if (this instanceof Items(var values)) return values;
    throw new StoredValueException("列ではありません");
  }

  default Json field(String name) {
    if (!(this instanceof Fields(var values))) throw new StoredValueException("レコードではありません");
    Json found = values.get(name);
    if (found == null) throw new StoredValueException("フィールド " + name + " がありません");
    return found;
  }

  /** 列の要素。無ければ例外を投げる。 */
  default Json item(int index) {
    List<Json> values = asItems();
    if (index >= values.size()) throw new StoredValueException("列の要素が足りません");
    return values.get(index);
  }

  default String write() {
    StringBuilder out = new StringBuilder();
    JsonWriter.write(this, out);
    return out.toString();
  }
}
