package saniwa.openid;

import java.util.Objects;
import saniwa.session.AuthRequest;
import saniwa.session.Operation;
import saniwa.session.RequestId;

/** 利用者に求める操作。画面は Host が作る。 */
public record Interaction(RequestId requestId, Operation operation, AuthRequest request) {
  public Interaction {
    Objects.requireNonNull(requestId, "requestId");
    Objects.requireNonNull(operation, "operation");
    Objects.requireNonNull(request, "request");
  }
}
