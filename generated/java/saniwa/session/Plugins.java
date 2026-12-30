// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.time.InstantSource;
import java.util.Objects;
import java.util.function.Supplier;
import saniwa.std.StandardFunctions;

/**
 * 実行層が使うプラグイン。
 *
 * @param externs 外部関数
 * @param clock 時計。Unix 時刻の秒を状態に与える
 * @param newId 推測できない、重複しない識別子を作る
 * @param store 状態の保存先
 */
public record Plugins(Externs externs, InstantSource clock, Supplier<String> newId, Store store) {
  public Plugins {
    Objects.requireNonNull(externs, "externs");
    Objects.requireNonNull(clock, "clock");
    Objects.requireNonNull(newId, "newId");
    Objects.requireNonNull(store, "store");
  }

  /** JDK だけを使う標準のプラグイン。保存先だけを渡す */
  public static Plugins standard(Store store) {
    return new Plugins(new StandardExterns(), InstantSource.system(), StandardFunctions::randomId, store);
  }
}
