// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.ValueSet;

public sealed interface DocumentFailure {
  record InvalidClientIdentifier() implements DocumentFailure {}

  record UnexpectedStatus() implements DocumentFailure {}

  record UnreadableDocument() implements DocumentFailure {}

  record ClientIdMismatch() implements DocumentFailure {}

  record SharedSecretIncluded() implements DocumentFailure {}

  record PrivateKeyIncluded() implements DocumentFailure {}

  record BothKeySourcesIncluded() implements DocumentFailure {}

  record SharedSecretMethod() implements DocumentFailure {}

  record MethodNotListed() implements DocumentFailure {}

  record NoSupportedMethod() implements DocumentFailure {}

  record NoSupportedGrantType() implements DocumentFailure {}

  record NoSupportedResponseType() implements DocumentFailure {}

  record AmbiguousRedirectAddress() implements DocumentFailure {}

  record RegistrationRejected(ValueSet<RegistrationRule> value) implements DocumentFailure {
    public RegistrationRejected {
      Objects.requireNonNull(value, "value");
    }
  }
}
