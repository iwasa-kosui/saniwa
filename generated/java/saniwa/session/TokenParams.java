// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record TokenParams(
  boolean malformed,
  GrantTypeParam grantType,
  Option<AuthorizationCode> code,
  Option<RedirectUri> redirectUri,
  Option<CodeVerifier> verifier,
  Option<ClientId> client,
  HeaderCredentials header,
  BodySecret bodySecret
) {
  public TokenParams {
    Objects.requireNonNull(grantType, "grantType");
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(redirectUri, "redirectUri");
    Objects.requireNonNull(verifier, "verifier");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(header, "header");
    Objects.requireNonNull(bodySecret, "bodySecret");
  }

  public TokenParams withMalformed(boolean malformed) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }

  public TokenParams withGrantType(GrantTypeParam grantType) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }

  public TokenParams withCode(Option<AuthorizationCode> code) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }

  public TokenParams withRedirectUri(Option<RedirectUri> redirectUri) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }

  public TokenParams withVerifier(Option<CodeVerifier> verifier) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }

  public TokenParams withClient(Option<ClientId> client) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }

  public TokenParams withHeader(HeaderCredentials header) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }

  public TokenParams withBodySecret(BodySecret bodySecret) {
    return new TokenParams(malformed, grantType, code, redirectUri, verifier, client, header, bodySecret);
  }
}
