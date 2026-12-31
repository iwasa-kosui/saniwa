// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record Advance(Context context, AuthRequest request) {
  public Advance {
    Objects.requireNonNull(context, "context");
    Objects.requireNonNull(request, "request");
  }

  public Advance withContext(Context context) {
    return new Advance(context, request);
  }

  public Advance withRequest(AuthRequest request) {
    return new Advance(context, request);
  }
}
