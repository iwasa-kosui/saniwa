package saniwa.storage;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;
import javax.sql.DataSource;
import saniwa.runtime.Option;

/**
 * JDBC のデータベース。すべての状態変数を、1つの表 entries に置く。
 *
 * <p>トランザクションごとに接続を1つ使う。認可コードとトークンの識別子を平文で保存するので、データベースの読み取りを制限する。
 */
public final class JdbcEntryDb implements EntryDb {
  private static final int MAX_ATTEMPTS = 20;
  private static final long MAX_PAUSE_MILLIS = 100;
  private static final String READ = "SELECT \"value\" FROM entries WHERE \"name\" = ? AND \"key\" = ?";
  private static final String READ_ALL = "SELECT \"key\", \"value\" FROM entries WHERE \"name\" = ?";
  private static final String REMOVE = "DELETE FROM entries WHERE \"name\" = ? AND \"key\" = ?";

  private final DataSource dataSource;
  private final JdbcDialect dialect;

  public JdbcEntryDb(DataSource dataSource, JdbcDialect dialect) {
    this.dataSource = Objects.requireNonNull(dataSource, "dataSource");
    this.dialect = Objects.requireNonNull(dialect, "dialect");
  }

  /** 表が無ければ作る。 */
  public void createTable() {
    try (Connection connection = dataSource.getConnection(); Statement statement = connection.createStatement()) {
      statement.execute(dialect.createTable());
    } catch (SQLException e) {
      throw new StorageException(e);
    }
  }

  /** 衝突すれば、回数の上限まで初めからやり直す。 */
  @Override
  public <T> T transaction(Function<EntryTransaction, T> run) {
    for (int attempt = 1; ; attempt += 1) {
      try {
        return attempt(run);
      } catch (StorageException e) {
        if (attempt == MAX_ATTEMPTS || !dialect.isConflict(e.failure())) throw e;
        pause(attempt, e);
      }
    }
  }

  private static void pause(int attempt, StorageException conflict) {
    try {
      Thread.sleep(ThreadLocalRandom.current().nextLong(Math.min(MAX_PAUSE_MILLIS, 1L << attempt)));
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw conflict;
    }
  }

  private <T> T attempt(Function<EntryTransaction, T> run) {
    try {
      Connection connection = dataSource.getConnection();
      try {
        return committed(connection, run);
      } finally {
        close(connection);
      }
    } catch (SQLException e) {
      throw new StorageException(e);
    }
  }

  private <T> T committed(Connection connection, Function<EntryTransaction, T> run) throws SQLException {
    boolean autoCommit = connection.getAutoCommit();
    int isolation = connection.getTransactionIsolation();
    connection.setTransactionIsolation(Connection.TRANSACTION_SERIALIZABLE);
    connection.setAutoCommit(false);
    T result;
    try {
      dialect.begin(connection);
      result = run.apply(new Transaction(connection));
      connection.commit();
    } catch (Throwable e) {
      // 取り消せなければ、接続の設定を戻さない。自動 commit に戻すと、途中の書き込みを保存してしまう
      if (rolledBack(connection, e)) restore(connection, autoCommit, isolation);
      throw e;
    }
    restore(connection, autoCommit, isolation);
    return result;
  }

  private static boolean rolledBack(Connection connection, Throwable cause) {
    try {
      connection.rollback();
      return true;
    } catch (SQLException e) {
      cause.addSuppressed(e);
      return false;
    }
  }

  // 接続を使い回す DataSource のために、設定を戻す。結果は決まっているので、失敗しても操作の失敗にしない
  private static void restore(Connection connection, boolean autoCommit, int isolation) {
    try {
      connection.setAutoCommit(autoCommit);
      connection.setTransactionIsolation(isolation);
    } catch (SQLException ignored) {
      // 壊れた接続は、DataSource が捨てる
    }
  }

  private static void close(Connection connection) {
    try {
      connection.close();
    } catch (SQLException ignored) {
      // commit か取り消しは終わっている
    }
  }

  private interface Query<T> {
    T run(PreparedStatement statement) throws SQLException;
  }

  private final class Transaction implements EntryTransaction {
    private final Connection connection;

    private Transaction(Connection connection) {
      this.connection = connection;
    }

    @Override
    public Option<String> read(String table, String key) {
      return query(READ, statement -> {
        try (ResultSet rows = statement.executeQuery()) {
          return rows.next() ? Option.some(rows.getString(1)) : Option.none();
        }
      }, table, key);
    }

    @Override
    public Map<String, String> readAll(String table) {
      return query(READ_ALL, statement -> {
        Map<String, String> found = new LinkedHashMap<>();
        try (ResultSet rows = statement.executeQuery()) {
          while (rows.next()) found.put(rows.getString(1), rows.getString(2));
        }
        return found;
      }, table);
    }

    @Override
    public void write(String table, String key, String value) {
      query(dialect.upsert(), PreparedStatement::executeUpdate, table, key, value);
    }

    @Override
    public void remove(String table, String key) {
      query(REMOVE, PreparedStatement::executeUpdate, table, key);
    }

    private <T> T query(String sql, Query<T> query, String... parameters) {
      try (PreparedStatement statement = connection.prepareStatement(sql)) {
        for (int i = 0; i < parameters.length; i += 1) statement.setString(i + 1, parameters[i]);
        return query.run(statement);
      } catch (SQLException e) {
        throw new StorageException(e);
      }
    }
  }
}
