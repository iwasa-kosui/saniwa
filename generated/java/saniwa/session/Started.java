// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record Started(AuthRequest request, Option<Code> code) {
  public Started {
    Objects.requireNonNull(request, "request");
    Objects.requireNonNull(code, "code");
  }

  public Started withRequest(AuthRequest request) {
    return new Started(request, code);
  }

  public Started withCode(Option<Code> code) {
    return new Started(request, code);
  }
}
