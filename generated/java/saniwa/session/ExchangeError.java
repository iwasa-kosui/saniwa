// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

public sealed interface ExchangeError {
  record InvalidClient() implements ExchangeError {}

  record InvalidGrant() implements ExchangeError {}

  record CodeReplayed() implements ExchangeError {}
}
