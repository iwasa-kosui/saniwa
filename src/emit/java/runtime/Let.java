package saniwa.runtime;

import java.util.function.Function;

/** 式の途中で、値に名前や型を付ける。 */
public final class Let {
  private Let() {}

  public static <A, B> B in(A value, Function<? super A, ? extends B> body) {
    return body.apply(value);
  }

  /** 値を、より狭い型ではなく T の値として扱う。 */
  public static <T> T as(T value) {
    return value;
  }
}
