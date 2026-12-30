package saniwa.storage;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * データベースごとの違い。
 *
 * <p>データベースの SERIALIZABLE が、直列に実行したときと同じ結果を保証することを確かめてから実装する。スナップショット分離を SERIALIZABLE
 * と呼ぶデータベースでは使えない。
 */
public interface JdbcDialect {
  /** 表が無ければ作る。列は name、key、value で、name と key を主キーにする。 */
  String createTable();

  /** name、key、value の順に引数を受け取り、書き込むか書き換える。 */
  String upsert();

  /** トランザクションの初めに行うこと。 */
  default void begin(Connection connection) throws SQLException {}

  /** ほかのトランザクションとの衝突で失敗したので、やり直せるか。 */
  default boolean isConflict(SQLException failure) {
    String state = failure.getSQLState();
    return state != null && state.startsWith("40");
  }

  /** PostgreSQL。 */
  JdbcDialect POSTGRESQL =
      new JdbcDialect() {
        @Override
        public String createTable() {
          return "CREATE TABLE IF NOT EXISTS entries (\"name\" TEXT NOT NULL, \"key\" TEXT NOT NULL, \"value\" TEXT NOT NULL, PRIMARY KEY (\"name\", \"key\"))";
        }

        @Override
        public String upsert() {
          return "INSERT INTO entries (\"name\", \"key\", \"value\") VALUES (?, ?, ?) ON CONFLICT (\"name\", \"key\") DO UPDATE SET \"value\" = excluded.\"value\"";
        }
      };

  /** SQLite。TypeScript の sqlite.ts と同じファイルを使える。待つ時間 (busy_timeout) は DataSource に設定する。 */
  JdbcDialect SQLITE =
      new JdbcDialect() {
        private static final int SQLITE_BUSY = 5;

        @Override
        public String createTable() {
          return POSTGRESQL.createTable() + " STRICT, WITHOUT ROWID";
        }

        @Override
        public String upsert() {
          return POSTGRESQL.upsert();
        }

        // 読んでから書く権利を取ると、待っても成功しない衝突になる。何も消さない DELETE で、先に権利を取る
        @Override
        public void begin(Connection connection) throws SQLException {
          try (Statement statement = connection.createStatement()) {
            statement.executeUpdate("DELETE FROM entries WHERE \"name\" IS NULL");
          }
        }

        // ドライバーは SQLState を返さない。下位の8ビットが、エラーの種類を表す
        @Override
        public boolean isConflict(SQLException failure) {
          return (failure.getErrorCode() & 0xff) == SQLITE_BUSY || JdbcDialect.super.isConflict(failure);
        }
      };
}
