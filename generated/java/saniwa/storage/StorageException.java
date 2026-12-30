package saniwa.storage;

import java.sql.SQLException;
import java.util.Objects;

/** データベースの操作が失敗した。書き込みは取り消した。commit の応答を受け取れなかったときだけは、保存されたか分からない。 */
public final class StorageException extends RuntimeException {
  private static final long serialVersionUID = 1L;

  private final SQLException failure;

  public StorageException(SQLException failure) {
    super("データベースの操作に失敗しました: SQLState " + failure.getSQLState(), Objects.requireNonNull(failure, "failure"));
    this.failure = failure;
  }

  public SQLException failure() {
    return failure;
  }
}
