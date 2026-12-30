package saniwa.runtime;

/** 読み込んでいない要素を、読み込めなくなってから参照した。要素が無いことを意味しない。 */
public final class NotLoadedException extends IllegalStateException {
  private static final long serialVersionUID = 1L;

  public NotLoadedException(String table) {
    super("状態変数 " + table + " の、読み込んでいない要素を参照しました");
  }
}
