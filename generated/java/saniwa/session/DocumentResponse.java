// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;

public record DocumentResponse(long status, Option<ClientDocument> document) {
  public DocumentResponse {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(document, "document");
  }

  public DocumentResponse withStatus(long status) {
    return new DocumentResponse(status, document);
  }

  public DocumentResponse withDocument(Option<ClientDocument> document) {
    return new DocumentResponse(status, document);
  }
}
