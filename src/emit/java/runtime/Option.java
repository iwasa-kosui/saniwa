package saniwa.runtime;

import java.util.Objects;

/** 値があるか、無いか。 */
public sealed interface Option<T> {
  record Some<T>(T value) implements Option<T> {
    public Some {
      Objects.requireNonNull(value, "value");
    }
  }

  record None<T>() implements Option<T> {}

  static <T> Option<T> some(T value) {
    return new Some<>(value);
  }

  static <T> Option<T> none() {
    return new None<>();
  }
}
