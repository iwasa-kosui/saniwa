package saniwa.storage;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;

/** Map の状態変数の表。 */
public record MapTable<K, V>(String name, Codec<K> key, Codec<V> value) {
  public MapTable {
    Objects.requireNonNull(name, "name");
    Objects.requireNonNull(key, "key");
    Objects.requireNonNull(value, "value");
  }

  /** トランザクションの間だけ読み書きできる Map を開く。 */
  public Opened<K, V> open(EntryTransaction tx) {
    return new Opened<>(new Rows<>(tx, name, key, value));
  }

  public static final class Opened<K, V> implements AutoCloseable {
    private final Rows<K, V> rows;

    private Opened(Rows<K, V> rows) {
      this.rows = rows;
    }

    /** 参照したキーだけを読み込む Map。 */
    public ValueMap<K, V> current() {
      return ValueMap.lazy(rows);
    }

    /** next との違いだけを書く。current から作っていない Map なら、表の全体を置き換える。 */
    public void save(ValueMap<K, V> next) {
      switch (next.changesTo(rows)) {
        case Option.Some(var written) -> rows.save(written, List.of());
        case Option.None() -> {
          Map<K, V> entries = next.asMap();
          rows.save(entries, rows.findAll().keySet().stream().filter(key -> !entries.containsKey(key)).toList());
        }
      }
    }

    @Override
    public void close() {
      rows.close();
    }
  }
}
