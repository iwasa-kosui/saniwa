package saniwa.runtime;

import java.util.Objects;

/** 値を受け取る場所で、null と、どの言語でも同じに扱える範囲を超える整数を拒否する。 */
public final class Valid {
  private Valid() {}

  /** 公開するメソッドの引数を確かめる。 */
  public static void all(Object... values) {
    for (int i = 0; i < values.length; i += 1) value(values[i], (i + 1) + " 番目の値");
  }

  static <T> T value(T value, String name) {
    Objects.requireNonNull(value, name);
    if (value instanceof Long n) Ints.requireSafe(n, name);
    return value;
  }
}
