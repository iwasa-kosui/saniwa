package saniwa.runtime;

import java.util.function.Function;

/** 値があるか、無いか。 */
public sealed interface Option<T> {
  record Some<T>(T value) implements Option<T> {
    public Some {
      Valid.value(value, "value");
    }
  }

  record None<T>() implements Option<T> {}

  static <T> Option<T> some(T value) {
    return new Some<>(value);
  }

  static <T> Option<T> none() {
    return new None<>();
  }

  default <U> Option<U> map(Function<? super T, ? extends U> convert) {
    return switch (this) {
      case Some<T>(var value) -> some(convert.apply(value));
      case None<T>() -> none();
    };
  }
}
