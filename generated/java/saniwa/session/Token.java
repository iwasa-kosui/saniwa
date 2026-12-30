// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record Token(CodeId code, AccountId account, ClientId client, TokenState state) {
  public Token {
    Objects.requireNonNull(code, "code");
    Objects.requireNonNull(account, "account");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(state, "state");
  }

  public Token withCode(CodeId code) {
    return new Token(code, account, client, state);
  }

  public Token withAccount(AccountId account) {
    return new Token(code, account, client, state);
  }

  public Token withClient(ClientId client) {
    return new Token(code, account, client, state);
  }

  public Token withState(TokenState state) {
    return new Token(code, account, client, state);
  }
}
