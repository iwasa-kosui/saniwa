// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;

public record AuthorizationResponseInput(
  Option<AuthRequest> request,
  Option<RequestBindingId> presented,
  Context context,
  long now,
  Option<AuthorizationCode> issued,
  Option<Refusal> refusal
) {
  public AuthorizationResponseInput {
    Objects.requireNonNull(request, "request");
    Objects.requireNonNull(presented, "presented");
    Objects.requireNonNull(context, "context");
    Ints.requireSafe(now, "now");
    Objects.requireNonNull(issued, "issued");
    Objects.requireNonNull(refusal, "refusal");
  }

  public AuthorizationResponseInput withRequest(Option<AuthRequest> request) {
    return new AuthorizationResponseInput(request, presented, context, now, issued, refusal);
  }

  public AuthorizationResponseInput withPresented(Option<RequestBindingId> presented) {
    return new AuthorizationResponseInput(request, presented, context, now, issued, refusal);
  }

  public AuthorizationResponseInput withContext(Context context) {
    return new AuthorizationResponseInput(request, presented, context, now, issued, refusal);
  }

  public AuthorizationResponseInput withNow(long now) {
    return new AuthorizationResponseInput(request, presented, context, now, issued, refusal);
  }

  public AuthorizationResponseInput withIssued(Option<AuthorizationCode> issued) {
    return new AuthorizationResponseInput(request, presented, context, now, issued, refusal);
  }

  public AuthorizationResponseInput withRefusal(Option<Refusal> refusal) {
    return new AuthorizationResponseInput(request, presented, context, now, issued, refusal);
  }
}
