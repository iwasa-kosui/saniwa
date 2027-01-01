// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record CompletionPage(Option<ClientPresentation> discovered) {
  public CompletionPage {
    Objects.requireNonNull(discovered, "discovered");
  }

  public CompletionPage withDiscovered(Option<ClientPresentation> discovered) {
    return new CompletionPage(discovered);
  }
}
