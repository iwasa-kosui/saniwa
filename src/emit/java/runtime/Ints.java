package saniwa.runtime;

/** 整数の演算。どの言語の実装でも同じ範囲を扱うため、±(2^53 - 1) を超える結果を拒否する。 */
public final class Ints {
  private static final long MAX_SAFE = (1L << 53) - 1;

  private Ints() {}

  public static long add(long left, long right) {
    return safe(Math.addExact(left, right));
  }

  public static long sub(long left, long right) {
    return safe(Math.subtractExact(left, right));
  }

  /** 外から受け取った整数が範囲を超えていれば、例外を投げる。 */
  public static long requireSafe(long n, String name) {
    if (!isSafe(n)) throw new IllegalArgumentException(name + " が安全な整数の範囲を超えています");
    return n;
  }

  static boolean isSafe(long n) {
    return -MAX_SAFE <= n && n <= MAX_SAFE;
  }

  private static long safe(long n) {
    if (!isSafe(n)) throw new ArithmeticException("安全な整数の範囲を超えています: " + n);
    return n;
  }
}
