// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record ExchangeInput(
  ClientId client,
  ClientCredentials credentials,
  RedirectUri redirectUri,
  Option<CodeVerifier> verifier
) {
  public ExchangeInput {
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(credentials, "credentials");
    Objects.requireNonNull(redirectUri, "redirectUri");
    Objects.requireNonNull(verifier, "verifier");
  }

  public ExchangeInput withClient(ClientId client) {
    return new ExchangeInput(client, credentials, redirectUri, verifier);
  }

  public ExchangeInput withCredentials(ClientCredentials credentials) {
    return new ExchangeInput(client, credentials, redirectUri, verifier);
  }

  public ExchangeInput withRedirectUri(RedirectUri redirectUri) {
    return new ExchangeInput(client, credentials, redirectUri, verifier);
  }

  public ExchangeInput withVerifier(Option<CodeVerifier> verifier) {
    return new ExchangeInput(client, credentials, redirectUri, verifier);
  }
}
