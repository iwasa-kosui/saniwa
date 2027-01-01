// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public sealed interface AuthorizationResponse {
  record Interact(InteractionPage value) implements AuthorizationResponse {
    public Interact {
      Objects.requireNonNull(value, "value");
    }
  }

  record Complete(CompletionPage value) implements AuthorizationResponse {
    public Complete {
      Objects.requireNonNull(value, "value");
    }
  }

  record Redirect(AuthorizationRedirect value) implements AuthorizationResponse {
    public Redirect {
      Objects.requireNonNull(value, "value");
    }
  }

  record ShowError(ErrorPage value) implements AuthorizationResponse {
    public ShowError {
      Objects.requireNonNull(value, "value");
    }
  }
}
