// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

/** 実行した操作の入力と結果。入力は、作った識別子を含む */
public record Executed<P, O>(P input, O outcome) {
  public Executed {
    Objects.requireNonNull(input, "input");
    Objects.requireNonNull(outcome, "outcome");
  }
}
