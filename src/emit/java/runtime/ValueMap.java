package saniwa.runtime;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * 変更できない Map。内容で比較し、null を拒否する。
 *
 * <p>lazy で作った Map は、参照したキーだけを読み込む。全体を使う操作は、すべてのキーを読み込む。
 */
public final class ValueMap<K, V> {
  private final Map<K, V> entries;
  private final EntrySource<K, V> rest;

  private ValueMap(Map<K, V> entries, EntrySource<K, V> rest) {
    this.entries = Collections.unmodifiableMap(entries);
    this.rest = rest;
  }

  /** キーと値を、必要になったときに source から読み込む Map。 */
  public static <K, V> ValueMap<K, V> lazy(EntrySource<K, V> source) {
    return new ValueMap<>(Map.of(), Valid.value(source, "source"));
  }

  /** キーが重複していれば例外を投げる。 */
  @SafeVarargs
  public static <K, V> ValueMap<K, V> ofEntries(Map.Entry<? extends K, ? extends V>... entries) {
    Map<K, V> copy = new LinkedHashMap<>();
    for (Map.Entry<? extends K, ? extends V> entry : entries) {
      if (copy.containsKey(entry.getKey())) throw new IllegalArgumentException("Map のキーが重複しています");
      copy.put(entry.getKey(), entry.getValue());
    }
    return copyOf(copy);
  }

  public static <K, V> ValueMap<K, V> copyOf(Map<? extends K, ? extends V> entries) {
    Map<K, V> copy = new LinkedHashMap<>();
    entries.forEach((key, value) -> copy.put(Valid.value(key, "key"), Valid.value(value, "value")));
    return new ValueMap<>(copy, Complete.source());
  }

  /** この Map が source から作ったものなら、source に書き込むキーと値を返す。 */
  public Option<Map<K, V>> changesTo(EntrySource<K, V> source) {
    return rest == source ? Option.some(entries) : Option.none();
  }

  private Map<K, V> all() {
    if (Complete.is(rest)) return entries;
    Map<K, V> found = new LinkedHashMap<>(rest.findAll());
    found.putAll(entries);
    return Collections.unmodifiableMap(found);
  }

  private Option<V> find(K key) {
    V found = entries.get(Valid.value(key, "key"));
    return found == null ? rest.find(key) : Option.some(found);
  }

  public long size() {
    return all().size();
  }

  public boolean containsKey(K key) {
    return find(key) instanceof Option.Some;
  }

  /** キーが無ければ例外を投げる。 */
  public V get(K key) {
    return switch (find(key)) {
      case Option.Some(var value) -> value;
      case Option.None() -> throw new NoSuchElementException("Map にキーがありません");
    };
  }

  public ValueMap<K, V> put(K key, V value) {
    Map<K, V> copy = new LinkedHashMap<>(entries);
    copy.put(Valid.value(key, "key"), Valid.value(value, "value"));
    return new ValueMap<>(copy, rest);
  }

  public ValueSet<K> keys() {
    if (Complete.is(rest)) return ValueSet.copyOf(entries.keySet());
    return ValueSet.<K>lazy(rest).union(ValueSet.copyOf(entries.keySet()));
  }

  /** 変更できない Map として返す。 */
  public Map<K, V> asMap() {
    return all();
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof ValueMap<?, ?> map && all().equals(map.all());
  }

  @Override
  public int hashCode() {
    return all().hashCode();
  }

  /** 読み込んでいない要素を読み込まずに、残りがあることだけを示す。 */
  @Override
  public String toString() {
    return Complete.is(rest) ? entries.toString() : entries + " と、保存先にある要素";
  }
}
