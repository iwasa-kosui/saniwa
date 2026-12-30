import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;

/**
 * JdbcEntryDb が使う SQL だけを解釈する、代わりのデータベース。
 *
 * <p>始めたときの写しを読み、commit のときに、読んだ行が変わっていれば SQLState 40001 で失敗する。実物の SQL の構文は確かめられない。
 */
final class StubDatabase {
  record Row(String name, String key) {}

  private final Map<Row, String> committed = new HashMap<>();
  private final List<SQLException> commitFailures = new ArrayList<>();
  final AtomicInteger conflicts = new AtomicInteger();
  final AtomicInteger rollbacks = new AtomicInteger();
  final AtomicInteger opened = new AtomicInteger();
  final AtomicInteger open = new AtomicInteger();
  final AtomicInteger restored = new AtomicInteger();
  // 読み出しと commit の間に時間を置き、トランザクションを重ならせる
  volatile long commitDelayMillis = 0;
  private boolean created = false;

  DataSource dataSource() {
    return proxy(DataSource.class, (self, method, args) -> switch (method.getName()) {
      case "getConnection" -> new Session().connection();
      default -> throw new AssertionError("使わないはずのメソッドです: " + method);
    });
  }

  /** 次の commit を失敗させる。 */
  synchronized void failCommit(String state, int times) {
    for (int i = 0; i < times; i += 1) commitFailures.add(new SQLException("失敗", state));
  }

  synchronized Map<Row, String> dump() {
    return Map.copyOf(committed);
  }

  private static <T> T proxy(Class<T> type, InvocationHandler handler) {
    return type.cast(Proxy.newProxyInstance(StubDatabase.class.getClassLoader(), new Class<?>[] {type}, handler));
  }

  private final class Session {
    private boolean autoCommit = true;
    private int isolation = Connection.TRANSACTION_READ_COMMITTED;
    private Map<Row, String> snapshot;
    private final Map<Row, String> writes = new HashMap<>();
    private final Set<Row> removed = new HashSet<>();
    private final Set<Row> read = new HashSet<>();
    private final Set<String> readTables = new HashSet<>();

    Connection connection() {
      opened.incrementAndGet();
      open.incrementAndGet();
      return proxy(Connection.class, (self, method, args) -> {
        switch (method.getName()) {
          case "getAutoCommit" -> {
            return autoCommit;
          }
          case "setAutoCommit" -> autoCommit = (Boolean) args[0];
          case "getTransactionIsolation" -> {
            return isolation;
          }
          case "setTransactionIsolation" -> {
            if (snapshot != null) throw new AssertionError("トランザクションの途中で分離レベルを変えています");
            isolation = (Integer) args[0];
          }
          case "createStatement" -> {
            return statement();
          }
          case "prepareStatement" -> {
            return prepared((String) args[0]);
          }
          case "commit" -> commit();
          case "rollback" -> {
            rollbacks.incrementAndGet();
            end();
          }
          case "close" -> {
            open.decrementAndGet();
            if (autoCommit && isolation == Connection.TRANSACTION_READ_COMMITTED && snapshot == null) restored.incrementAndGet();
          }
          default -> throw new AssertionError("使わないはずのメソッドです: " + method);
        }
        return null;
      });
    }

    private void begin() {
      if (autoCommit || isolation != Connection.TRANSACTION_SERIALIZABLE) throw new AssertionError("SERIALIZABLE のトランザクションではありません");
      synchronized (StubDatabase.this) {
        if (!created) throw new AssertionError("表がありません");
        if (snapshot == null) snapshot = new HashMap<>(committed);
      }
    }

    private void end() {
      snapshot = null;
      writes.clear();
      removed.clear();
      read.clear();
      readTables.clear();
    }

    private void commit() throws SQLException {
      try {
        Thread.sleep(commitDelayMillis);
      } catch (InterruptedException e) {
        throw new IllegalStateException(e);
      }
      synchronized (StubDatabase.this) {
        if (!commitFailures.isEmpty()) throw commitFailures.remove(0);
        if (snapshot == null) return;
        Set<Row> watched = new HashSet<>(read);
        for (Map<Row, String> rows : List.of(snapshot, committed)) rows.keySet().stream().filter(row -> readTables.contains(row.name())).forEach(watched::add);
        for (Row row : watched) {
          if (Objects.equals(snapshot.get(row), committed.get(row))) continue;
          conflicts.incrementAndGet();
          throw new SQLException("直列にできません", "40001");
        }
        committed.keySet().removeAll(removed);
        committed.putAll(writes);
      }
      end();
    }

    private Map<Row, String> visible() {
      Map<Row, String> rows = new HashMap<>(snapshot);
      rows.keySet().removeAll(removed);
      rows.putAll(writes);
      return rows;
    }

    private Statement statement() {
      return proxy(Statement.class, (self, method, args) -> {
        if (method.getName().equals("close")) return null;
        if (!method.getName().equals("execute") || !((String) args[0]).startsWith("CREATE TABLE IF NOT EXISTS entries ")) throw new AssertionError("使わないはずの文です");
        synchronized (StubDatabase.this) {
          created = true;
        }
        return false;
      });
    }

    private PreparedStatement prepared(String sql) {
      Map<Integer, String> parameters = new TreeMap<>();
      return proxy(PreparedStatement.class, (self, method, args) -> switch (method.getName()) {
        case "setString" -> parameters.put((Integer) args[0], (String) args[1]);
        case "executeQuery" -> query(sql, parameters);
        case "executeUpdate" -> update(sql, parameters);
        case "close" -> null;
        default -> throw new AssertionError("使わないはずのメソッドです: " + method);
      });
    }

    private ResultSet query(String sql, Map<Integer, String> parameters) {
      begin();
      String name = parameters.get(1);
      if (sql.equals("SELECT \"key\", \"value\" FROM entries WHERE \"name\" = ?")) {
        readTables.add(name);
        return rows(visible().entrySet().stream().filter(x -> x.getKey().name().equals(name)).map(x -> List.of(x.getKey().key(), x.getValue())).toList());
      }
      if (!sql.equals("SELECT \"value\" FROM entries WHERE \"name\" = ? AND \"key\" = ?")) throw new AssertionError("使わないはずの文です: " + sql);
      Row row = new Row(name, parameters.get(2));
      read.add(row);
      String found = visible().get(row);
      return rows(found == null ? List.of() : List.of(List.of(found)));
    }

    private int update(String sql, Map<Integer, String> parameters) {
      begin();
      Row row = new Row(parameters.get(1), parameters.get(2));
      if (sql.startsWith("INSERT INTO entries (\"name\", \"key\", \"value\") VALUES (?, ?, ?) ON CONFLICT ")) {
        writes.put(row, parameters.get(3));
        removed.remove(row);
      } else if (sql.equals("DELETE FROM entries WHERE \"name\" = ? AND \"key\" = ?")) {
        writes.remove(row);
        removed.add(row);
      } else {
        throw new AssertionError("使わないはずの文です: " + sql);
      }
      return 1;
    }

    private ResultSet rows(List<List<String>> found) {
      Iterator<List<String>> rest = found.iterator();
      List<String> current = new ArrayList<>();
      return proxy(ResultSet.class, (self, method, args) -> switch (method.getName()) {
        case "next" -> {
          current.clear();
          if (rest.hasNext()) current.addAll(rest.next());
          yield !current.isEmpty();
        }
        case "getString" -> current.get((Integer) args[0] - 1);
        case "close" -> null;
        default -> throw new AssertionError("使わないはずのメソッドです: " + method);
      });
    }
  }
}
