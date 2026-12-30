import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.UncheckedIOException;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentLinkedQueue;
import javax.sql.DataSource;

/**
 * Node.js の SQLite を使う DataSource。接続ごとに sqlite-bridge.ts のプロセスを1つ使い、閉じた接続のプロセスを使い回す。
 *
 * <p>SQLite と SQL は実物だが、JDBC のドライバーは実物ではない。自動 commit をやめた接続は、最初の文の前に BEGIN を送る。
 */
final class SqliteBridge implements AutoCloseable {
  private final List<String> command;
  private final ConcurrentLinkedQueue<Session> idle = new ConcurrentLinkedQueue<>();
  private final ConcurrentLinkedQueue<Session> all = new ConcurrentLinkedQueue<>();

  SqliteBridge(String node, String script, String location) {
    this.command = List.of(node, script, location);
  }

  DataSource dataSource() {
    return proxy(DataSource.class, (self, method, args) -> switch (method.getName()) {
      case "getConnection" -> {
        Session session = idle.poll();
        yield (session == null ? new Session() : session).connection();
      }
      default -> throw new AssertionError("使わないはずのメソッドです: " + method);
    });
  }

  @Override
  public void close() {
    for (Session session : all) session.stop();
  }

  private static <T> T proxy(Class<T> type, InvocationHandler handler) {
    return type.cast(Proxy.newProxyInstance(SqliteBridge.class.getClassLoader(), new Class<?>[] {type}, handler));
  }

  private final class Session {
    private final Process process;
    private final BufferedWriter requests;
    private final BufferedReader responses;
    private boolean autoCommit = true;
    private int isolation = Connection.TRANSACTION_SERIALIZABLE;
    private boolean begun = false;

    Session() {
      try {
        this.process = new ProcessBuilder(command).redirectError(ProcessBuilder.Redirect.DISCARD).start();
      } catch (IOException e) {
        throw new UncheckedIOException(e);
      }
      this.requests = new BufferedWriter(new OutputStreamWriter(process.getOutputStream(), StandardCharsets.UTF_8));
      this.responses = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8));
      all.add(this);
    }

    void stop() {
      try {
        requests.close();
        process.waitFor();
      } catch (IOException | InterruptedException e) {
        process.destroy();
      }
    }

    private List<List<Object>> send(String sql, List<Object> parameters) throws SQLException {
      try {
        requests.write(Harness.Json.write(Map.of("sql", sql, "args", parameters)));
        requests.newLine();
        requests.flush();
        String line = responses.readLine();
        if (line == null) throw new AssertionError("SQLite のプロセスが終わりました");
        Map<String, Object> response = Harness.object(Harness.Json.parse(line));
        if (response.get("error") instanceof String error) throw new SQLException(error, null, error.contains("database is locked") ? 5 : 1);
        return Harness.array(response.get("rows")).stream().map(Harness::array).toList();
      } catch (IOException e) {
        throw new UncheckedIOException(e);
      }
    }

    private List<List<Object>> run(String sql, List<Object> parameters) throws SQLException {
      if (!autoCommit && !begun) {
        send("BEGIN", List.of());
        begun = true;
      }
      return send(sql, parameters);
    }

    private void end(String sql) throws SQLException {
      if (begun) send(sql, List.of());
      begun = false;
    }

    Connection connection() {
      return proxy(Connection.class, (self, method, args) -> {
        switch (method.getName()) {
          case "getAutoCommit" -> {
            return autoCommit;
          }
          case "setAutoCommit" -> autoCommit = (Boolean) args[0];
          case "getTransactionIsolation" -> {
            return isolation;
          }
          case "setTransactionIsolation" -> isolation = (Integer) args[0];
          case "createStatement" -> {
            return statement();
          }
          case "prepareStatement" -> {
            return prepared((String) args[0]);
          }
          case "commit" -> end("COMMIT");
          case "rollback" -> end("ROLLBACK");
          case "close" -> {
            if (begun || !autoCommit) throw new AssertionError("トランザクションを終えずに閉じています");
            idle.add(this);
          }
          default -> throw new AssertionError("使わないはずのメソッドです: " + method);
        }
        return null;
      });
    }

    private Statement statement() {
      return proxy(Statement.class, (self, method, args) -> switch (method.getName()) {
        case "execute" -> !run((String) args[0], List.of()).isEmpty();
        case "executeUpdate" -> run((String) args[0], List.of()).size();
        case "close" -> null;
        default -> throw new AssertionError("使わないはずのメソッドです: " + method);
      });
    }

    private PreparedStatement prepared(String sql) {
      Object[] parameters = new Object[(int) sql.chars().filter(c -> c == '?').count()];
      return proxy(PreparedStatement.class, (self, method, args) -> switch (method.getName()) {
        case "setString" -> parameters[(Integer) args[0] - 1] = args[1];
        case "executeQuery" -> rows(run(sql, Arrays.asList(parameters)));
        case "executeUpdate" -> run(sql, Arrays.asList(parameters)).size();
        case "close" -> null;
        default -> throw new AssertionError("使わないはずのメソッドです: " + method);
      });
    }

    private static ResultSet rows(List<List<Object>> found) {
      Iterator<List<Object>> rest = found.iterator();
      List<Object> current = new ArrayList<>();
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
