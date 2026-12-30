package saniwa.runtime;

/** 配備ごとに渡す設定の検査。 */
public final class Setting {
  private Setting() {}

  /** 設定値が条件に反すれば、起動を止める。値は秘密を含みうるので、例外に出さない。 */
  public static void require(String name, boolean allowed) {
    if (!allowed) throw new IllegalArgumentException("設定 " + name + " が条件に反しています");
  }
}
