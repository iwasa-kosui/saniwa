package saniwa.runtime;

/** 成功か、失敗か。 */
public sealed interface Result<T, E> {
  record Ok<T, E>(T value) implements Result<T, E> {
    public Ok {
      Valid.value(value, "value");
    }
  }

  record Err<T, E>(E error) implements Result<T, E> {
    public Err {
      Valid.value(error, "error");
    }
  }

  static <T, E> Result<T, E> ok(T value) {
    return new Ok<>(value);
  }

  static <T, E> Result<T, E> err(E error) {
    return new Err<>(error);
  }
}
