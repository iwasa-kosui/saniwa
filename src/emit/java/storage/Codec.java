package saniwa.storage;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.function.LongFunction;
import java.util.function.ToLongFunction;
import saniwa.json.Json;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;

/**
 * 値と、保存する JSON の変換。
 *
 * <p>1つの値を表す文字列は1つだけで、どの言語の実装でも同じになる。集合と Map は、要素の文字列を UTF-16 の符号の順に並べる。
 */
public interface Codec<T> {
  Json encode(T value);

  /** 宣言した型の値として正しくなければ、例外を投げる。 */
  T decode(Json stored);

  default String write(T value) {
    return encode(value).write();
  }

  /** 値を検査して読む。write が作る文字列と違う書き方も拒否する。 */
  default T read(String text) {
    T value;
    try {
      value = decode(Json.parse(text));
    } catch (IllegalArgumentException e) {
      throw new StoredValueException(e.getMessage(), e);
    }
    if (!write(value).equals(text)) throw new StoredValueException("余分なフィールドがあるか、順序や書き方が決まりと違います");
    return value;
  }

  static <T> Codec<T> of(Function<T, Json> encode, Function<Json, T> decode) {
    Objects.requireNonNull(encode, "encode");
    Objects.requireNonNull(decode, "decode");
    return new Codec<>() {
      @Override
      public Json encode(T value) {
        return encode.apply(value);
      }

      @Override
      public T decode(Json stored) {
        return decode.apply(stored);
      }
    };
  }

  static Codec<Long> integer() {
    return of(Json::integer, Json::asInteger);
  }

  static Codec<Boolean> bool() {
    return of(Json::bool, Json::asBool);
  }

  static <T> Codec<T> text(Function<String, T> of, Function<T, String> value) {
    return of(x -> Json.text(value.apply(x)), stored -> of.apply(stored.asText()));
  }

  static <T> Codec<T> seconds(LongFunction<T> of, ToLongFunction<T> value) {
    return of(x -> Json.integer(value.applyAsLong(x)), stored -> of.apply(stored.asInteger()));
  }

  /** 値が無ければ空の列、あれば1つの要素の列にする。 */
  static <T> Codec<Option<T>> option(Codec<T> inner) {
    return of(
        value -> switch (value) {
          case Option.Some(var found) -> Json.items(inner.encode(found));
          case Option.None() -> Json.items();
        },
        stored -> stored.asItems().isEmpty() ? Option.none() : Option.some(inner.decode(stored.item(0))));
  }

  static <T> Codec<ValueSet<T>> set(Codec<T> item) {
    return of(
        value -> sorted(value.asSet().stream().map(item::encode).toList()),
        stored -> ValueSet.copyOf(stored.asItems().stream().map(item::decode).toList()));
  }

  static <K, V> Codec<ValueMap<K, V>> map(Codec<K> key, Codec<V> value) {
    return of(
        map -> {
          List<Json> entries = new ArrayList<>();
          map.asMap().forEach((k, v) -> entries.add(Json.items(key.encode(k), value.encode(v))));
          return sorted(entries);
        },
        stored -> {
          Map<K, V> entries = new LinkedHashMap<>();
          for (Json entry : stored.asItems()) entries.put(key.decode(entry.item(0)), value.decode(entry.item(1)));
          return ValueMap.copyOf(entries);
        });
  }

  private static Json sorted(List<Json> items) {
    record Written(String text, Json json) {}
    return new Json.Items(
        items.stream().map(json -> new Written(json.write(), json)).sorted((a, b) -> a.text().compareTo(b.text())).map(Written::json).toList());
  }
}
