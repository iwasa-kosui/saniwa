// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;

public record Code(
  AccountId account,
  ClientId client,
  RegistrationSource source,
  RedirectUri redirectUri,
  Option<CodeChallenge> codeChallenge,
  Option<Nonce> nonce,
  ValueSet<ScopeToken> scopes,
  long authTime,
  long expiresAt,
  CodeState state
) {
  public Code {
    Objects.requireNonNull(account, "account");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(source, "source");
    Objects.requireNonNull(redirectUri, "redirectUri");
    Objects.requireNonNull(codeChallenge, "codeChallenge");
    Objects.requireNonNull(nonce, "nonce");
    Objects.requireNonNull(scopes, "scopes");
    Ints.requireSafe(authTime, "authTime");
    Ints.requireSafe(expiresAt, "expiresAt");
    Objects.requireNonNull(state, "state");
  }

  public Code withAccount(AccountId account) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withClient(ClientId client) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withSource(RegistrationSource source) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withRedirectUri(RedirectUri redirectUri) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withCodeChallenge(Option<CodeChallenge> codeChallenge) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withNonce(Option<Nonce> nonce) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withScopes(ValueSet<ScopeToken> scopes) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withAuthTime(long authTime) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withExpiresAt(long expiresAt) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }

  public Code withState(CodeState state) {
    return new Code(account, client, source, redirectUri, codeChallenge, nonce, scopes, authTime, expiresAt, state);
  }
}
