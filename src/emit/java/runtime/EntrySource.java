package saniwa.runtime;

import java.util.Map;

/**
 * ValueSet と ValueMap の、必要になったときに読み込む要素。同じキーには、いつも同じ結果を返す。
 *
 * <p>読み込めない要素を、無いと答えてはならない。NotLoadedException を投げる。
 */
public interface EntrySource<K, V> {
  /** 1つの要素を読み込む。無いと確かめたときだけ、無いと答える。 */
  Option<V> find(K key);

  /** すべての要素を読み込む。 */
  Map<K, V> findAll();
}
