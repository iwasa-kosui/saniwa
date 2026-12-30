package saniwa.storage;

import java.util.function.Function;

/** 要素ごとの読み書きができるデータベース。 */
public interface EntryDb {
  /**
   * run を1つのトランザクションとして実行し、結果を返す。
   *
   * <p>トランザクションを1つずつ順に実行したときと同じ結果にしなければならない (分離レベル SERIALIZABLE)。同じキーへの書き込みだけでなく、
   * 無いことを確かめたキーや、読んだだけのキーへの、ほかのトランザクションの書き込みも、衝突として扱う。これより弱い分離レベルでは、同じ認可コードを
   * 2回交換できてしまう。
   *
   * <p>run が例外を投げれば、書き込みをすべて取り消し、その例外を投げる。衝突したときは、run を新しいトランザクションで初めから呼び直してよい。
   */
  <T> T transaction(Function<EntryTransaction, T> run);
}
