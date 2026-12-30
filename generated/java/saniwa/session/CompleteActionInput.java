// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record CompleteActionInput(RequestId rid, CodeId codeId) {
  public CompleteActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(codeId, "codeId");
  }

  public CompleteActionInput withRid(RequestId rid) {
    return new CompleteActionInput(rid, codeId);
  }

  public CompleteActionInput withCodeId(CodeId codeId) {
    return new CompleteActionInput(rid, codeId);
  }
}
