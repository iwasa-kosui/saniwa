package saniwa.storage;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import saniwa.json.Json;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

/** 集合の状態変数の表。要素をキーとし、値は true にする。 */
public record SetTable<T>(String name, Codec<T> item) {
  private static final Codec<Boolean> PRESENT = Codec.of(Json::bool, stored -> {
    if (!stored.asBool()) throw new StoredValueException("集合の要素の値が true ではありません");
    return true;
  });

  public SetTable {
    Objects.requireNonNull(name, "name");
    Objects.requireNonNull(item, "item");
  }

  /** トランザクションの間だけ読み書きできる集合を開く。 */
  public Opened<T> open(EntryTransaction tx) {
    return new Opened<>(new Rows<>(tx, name, item, PRESENT));
  }

  public static final class Opened<T> implements AutoCloseable {
    private final Rows<T, Boolean> rows;

    private Opened(Rows<T, Boolean> rows) {
      this.rows = rows;
    }

    /** 参照した要素だけを読み込む集合。 */
    public ValueSet<T> current() {
      return ValueSet.lazy(rows);
    }

    /** next との違いだけを書く。current から作っていない集合なら、表の全体を置き換える。 */
    public void save(ValueSet<T> next) {
      switch (next.changesTo(rows)) {
        case Option.Some(var changes) -> rows.save(present(changes.added()), changes.removed());
        case Option.None() -> rows.save(present(next.asSet()), ValueSet.copyOf(rows.findAll().keySet()).exclude(next).asSet());
      }
    }

    private static <T> Map<T, Boolean> present(Set<T> items) {
      Map<T, Boolean> entries = new LinkedHashMap<>();
      for (T item : items) entries.put(item, true);
      return entries;
    }

    @Override
    public void close() {
      rows.close();
    }
  }
}
