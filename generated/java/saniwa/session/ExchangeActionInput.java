// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record ExchangeActionInput(
  CodeId codeId,
  ClientId client,
  ClientCredentials credentials,
  RedirectUri uri,
  Option<CodeVerifier> verifier,
  TokenId tokenId
) {
  public ExchangeActionInput {
    Objects.requireNonNull(codeId, "codeId");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(credentials, "credentials");
    Objects.requireNonNull(uri, "uri");
    Objects.requireNonNull(verifier, "verifier");
    Objects.requireNonNull(tokenId, "tokenId");
  }

  public ExchangeActionInput withCodeId(CodeId codeId) {
    return new ExchangeActionInput(codeId, client, credentials, uri, verifier, tokenId);
  }

  public ExchangeActionInput withClient(ClientId client) {
    return new ExchangeActionInput(codeId, client, credentials, uri, verifier, tokenId);
  }

  public ExchangeActionInput withCredentials(ClientCredentials credentials) {
    return new ExchangeActionInput(codeId, client, credentials, uri, verifier, tokenId);
  }

  public ExchangeActionInput withUri(RedirectUri uri) {
    return new ExchangeActionInput(codeId, client, credentials, uri, verifier, tokenId);
  }

  public ExchangeActionInput withVerifier(Option<CodeVerifier> verifier) {
    return new ExchangeActionInput(codeId, client, credentials, uri, verifier, tokenId);
  }

  public ExchangeActionInput withTokenId(TokenId tokenId) {
    return new ExchangeActionInput(codeId, client, credentials, uri, verifier, tokenId);
  }
}
