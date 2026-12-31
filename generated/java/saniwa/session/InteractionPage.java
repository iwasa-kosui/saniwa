// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record InteractionPage(ClientId client, Screen screen, Option<Refusal> refusal) {
  public InteractionPage {
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(screen, "screen");
    Objects.requireNonNull(refusal, "refusal");
  }

  public InteractionPage withClient(ClientId client) {
    return new InteractionPage(client, screen, refusal);
  }

  public InteractionPage withScreen(Screen screen) {
    return new InteractionPage(client, screen, refusal);
  }

  public InteractionPage withRefusal(Option<Refusal> refusal) {
    return new InteractionPage(client, screen, refusal);
  }
}
