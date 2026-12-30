package saniwa.runtime;

import java.util.Map;

/** 読み込む要素が残っていないことを表す。 */
final class Complete implements EntrySource<Object, Object> {
  private static final Complete INSTANCE = new Complete();

  private Complete() {}

  // 何も返さないので、どの型の要素としても使える
  @SuppressWarnings("unchecked")
  static <K, V> EntrySource<K, V> source() {
    return (EntrySource<K, V>) (EntrySource<?, ?>) INSTANCE;
  }

  static boolean is(EntrySource<?, ?> source) {
    return source == INSTANCE;
  }

  @Override
  public Option<Object> find(Object key) {
    return Option.none();
  }

  @Override
  public Map<Object, Object> findAll() {
    return Map.of();
  }
}
