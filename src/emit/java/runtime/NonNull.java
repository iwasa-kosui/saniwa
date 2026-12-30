package saniwa.runtime;

/** 公開するメソッドの引数に null が無いことを確かめる。 */
public final class NonNull {
  private NonNull() {}

  public static void all(Object... values) {
    for (int i = 0; i < values.length; i += 1) {
      if (values[i] == null) throw new NullPointerException((i + 1) + " 番目の値が null です");
    }
  }
}
