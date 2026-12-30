import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;
import saniwa.runtime.Option;
import saniwa.storage.EntryDb;
import saniwa.storage.EntryTransaction;

/** トランザクションを1つずつ実行し、読み書きを記録する EntryDb。failingTable への書き込みは失敗する。 */
final class InMemoryEntryDb implements EntryDb {
  private final ReentrantLock lock = new ReentrantLock();
  private final Map<String, Map<String, String>> tables = new TreeMap<>();
  private final List<String> log = new ArrayList<>();
  String failingTable = "";

  @Override
  public <T> T transaction(Function<EntryTransaction, T> run) {
    lock.lock();
    Map<String, Map<String, String>> before = new TreeMap<>();
    tables.forEach((name, rows) -> before.put(name, new TreeMap<>(rows)));
    try {
      return run.apply(new Transaction());
    } catch (RuntimeException e) {
      tables.clear();
      tables.putAll(before);
      throw e;
    } finally {
      lock.unlock();
    }
  }

  /** 前に呼んでからの読み書きの記録。 */
  List<String> takeLog() {
    List<String> taken = List.copyOf(log);
    log.clear();
    return taken;
  }

  Map<String, Map<String, String>> dump() {
    Map<String, Map<String, String>> copy = new TreeMap<>();
    tables.forEach((name, rows) -> {
      if (!rows.isEmpty()) copy.put(name, new TreeMap<>(rows));
    });
    return copy;
  }

  private Map<String, String> table(String name) {
    return tables.computeIfAbsent(name, x -> new TreeMap<>());
  }

  private final class Transaction implements EntryTransaction {
    @Override
    public Option<String> read(String table, String key) {
      log.add("read " + table);
      String found = table(table).get(key);
      return found == null ? Option.none() : Option.some(found);
    }

    @Override
    public Map<String, String> readAll(String table) {
      log.add("readAll " + table);
      return new TreeMap<>(table(table));
    }

    @Override
    public void write(String table, String key, String value) {
      log.add("write " + table);
      if (table.equals(failingTable)) throw new IllegalStateException("書けません");
      table(table).put(key, value);
    }

    @Override
    public void remove(String table, String key) {
      log.add("remove " + table);
      table(table).remove(key);
    }
  }
}
