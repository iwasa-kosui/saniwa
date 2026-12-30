// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.ValueSet;

public record Token(
  CodeId code,
  AccountId account,
  ClientId client,
  ValueSet<ScopeToken> scopes,
  long expiresAt,
  IdTokenClaims idToken,
  TokenState state
) {
  public Token {
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(account, "account");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(scopes, "scopes");
    Ints.requireSafe(expiresAt, "expiresAt");
    Objects.requireNonNull(idToken, "idToken");
    Objects.requireNonNull(state, "state");
  }

  public Token withCode(CodeId code) {
    return new Token(code, account, client, scopes, expiresAt, idToken, state);
  }

  public Token withAccount(AccountId account) {
    return new Token(code, account, client, scopes, expiresAt, idToken, state);
  }

  public Token withClient(ClientId client) {
    return new Token(code, account, client, scopes, expiresAt, idToken, state);
  }

  public Token withScopes(ValueSet<ScopeToken> scopes) {
    return new Token(code, account, client, scopes, expiresAt, idToken, state);
  }

  public Token withExpiresAt(long expiresAt) {
    return new Token(code, account, client, scopes, expiresAt, idToken, state);
  }

  public Token withIdToken(IdTokenClaims idToken) {
    return new Token(code, account, client, scopes, expiresAt, idToken, state);
  }

  public Token withState(TokenState state) {
    return new Token(code, account, client, scopes, expiresAt, idToken, state);
  }
}
