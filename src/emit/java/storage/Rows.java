package saniwa.storage;

import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import saniwa.runtime.EntrySource;
import saniwa.runtime.NotLoadedException;
import saniwa.runtime.Option;

/**
 * 1つのトランザクションで、1つの表から読んだ要素。
 *
 * <p>JDBC の読み出しは結果を待って返るので、状態遷移の途中で、参照した要素をそのまま読める。足りない要素を例外で知らせて初めから計算し直す方法と比べ、
 * 計算が1回で済み、例外を制御に使わない。同じ要素は1回だけ読む。
 *
 * <p>トランザクションが終わった後は読めない。読んでいない要素の参照には、無いと答えずに例外を投げる。
 */
final class Rows<K, V> implements EntrySource<K, V> {
  private record Row<V>(String text, V value) {}

  private final EntryTransaction tx;
  private final String table;
  private final Codec<K> keys;
  private final Codec<V> values;
  private final Map<K, Option<Row<V>>> known = new HashMap<>();
  private boolean all = false;
  private boolean closed = false;

  Rows(EntryTransaction tx, String table, Codec<K> keys, Codec<V> values) {
    this.tx = tx;
    this.table = table;
    this.keys = keys;
    this.values = values;
  }

  @Override
  public Option<V> find(K key) {
    Option<Row<V>> found = known.get(key);
    if (found == null) {
      if (all) return Option.none();
      requireOpen();
      found = tx.read(table, keys.write(key)).map(this::row);
      known.put(key, found);
    }
    return found.map(Row::value);
  }

  @Override
  public Map<K, V> findAll() {
    if (!all) {
      requireOpen();
      tx.readAll(table).forEach((key, value) -> known.putIfAbsent(keys.read(key), Option.some(row(value))));
      all = true;
    }
    Map<K, V> found = new LinkedHashMap<>();
    known.forEach((key, row) -> {
      if (row instanceof Option.Some(var present)) found.put(key, present.value());
    });
    return found;
  }

  /** 読んだ値と違う要素だけを書き、無いと分かっていない要素だけを除く。 */
  void save(Map<K, V> written, Collection<K> removed) {
    requireOpen();
    written.forEach((key, value) -> {
      String text = values.write(value);
      boolean same = known.get(key) instanceof Option.Some(var row) && row.text().equals(text);
      if (!same) tx.write(table, keys.write(key), text);
    });
    for (K key : removed) {
      Option<Row<V>> found = known.get(key);
      boolean absent = found == null ? all : found instanceof Option.None;
      if (!absent) tx.remove(table, keys.write(key));
    }
  }

  void close() {
    closed = true;
  }

  private Row<V> row(String text) {
    return new Row<>(text, values.read(text));
  }

  private void requireOpen() {
    if (closed) throw new NotLoadedException(table);
  }
}
