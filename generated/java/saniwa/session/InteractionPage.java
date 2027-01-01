// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;

public record InteractionPage(
  long status,
  ClientId client,
  Option<ClientPresentation> discovered,
  Screen screen,
  Option<Refusal> refusal
) {
  public InteractionPage {
    Ints.requireSafe(status, "status");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(discovered, "discovered");
    Objects.requireNonNull(screen, "screen");
    Objects.requireNonNull(refusal, "refusal");
  }

  public InteractionPage withStatus(long status) {
    return new InteractionPage(status, client, discovered, screen, refusal);
  }

  public InteractionPage withClient(ClientId client) {
    return new InteractionPage(status, client, discovered, screen, refusal);
  }

  public InteractionPage withDiscovered(Option<ClientPresentation> discovered) {
    return new InteractionPage(status, client, discovered, screen, refusal);
  }

  public InteractionPage withScreen(Screen screen) {
    return new InteractionPage(status, client, discovered, screen, refusal);
  }

  public InteractionPage withRefusal(Option<Refusal> refusal) {
    return new InteractionPage(status, client, discovered, screen, refusal);
  }
}
