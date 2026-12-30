// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record OpSettings(PkceRequirement pkce) {
  public OpSettings {
    Objects.requireNonNull(pkce, "pkce");
  }

  public OpSettings withPkce(PkceRequirement pkce) {
    return new OpSettings(pkce);
  }
}
