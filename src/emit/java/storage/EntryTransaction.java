package saniwa.storage;

import java.util.Map;
import saniwa.runtime.Option;

/** 1つのトランザクションの中の、要素ごとの読み書き。key と value は JSON の文字列。 */
public interface EntryTransaction {
  Option<String> read(String table, String key);

  /** 表のすべてのキーと値。 */
  Map<String, String> readAll(String table);

  /** 既にあれば書き換える。 */
  void write(String table, String key, String value);

  void remove(String table, String key);
}
