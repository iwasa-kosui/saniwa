package saniwa.runtime;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Objects;

/** 変更できない Map。内容で比較し、null を拒否する。 */
public final class ValueMap<K, V> {
  private final Map<K, V> entries;

  private ValueMap(Map<K, V> entries) {
    this.entries = Collections.unmodifiableMap(entries);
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
    entries.forEach((key, value) -> copy.put(Objects.requireNonNull(key, "key"), Objects.requireNonNull(value, "value")));
    return new ValueMap<>(copy);
  }

  public long size() {
    return entries.size();
  }

  public boolean containsKey(K key) {
    return entries.containsKey(Objects.requireNonNull(key, "key"));
  }

  /** キーが無ければ例外を投げる。 */
  public V get(K key) {
    V found = entries.get(Objects.requireNonNull(key, "key"));
    if (found == null) throw new NoSuchElementException("Map にキーがありません");
    return found;
  }

  public ValueMap<K, V> put(K key, V value) {
    Map<K, V> copy = new LinkedHashMap<>(entries);
    copy.put(Objects.requireNonNull(key, "key"), Objects.requireNonNull(value, "value"));
    return new ValueMap<>(copy);
  }

  public ValueSet<K> keys() {
    return ValueSet.copyOf(entries.keySet());
  }

  /** 変更できない Map として返す。 */
  public Map<K, V> asMap() {
    return entries;
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof ValueMap<?, ?> map && entries.equals(map.entries);
  }

  @Override
  public int hashCode() {
    return entries.hashCode();
  }

  @Override
  public String toString() {
    return entries.toString();
  }
}
