// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import java.util.function.Function;
import saniwa.runtime.Option;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;
import saniwa.storage.EntryDb;
import saniwa.storage.MapTable;
import saniwa.storage.SetTable;

/**
 * 必要な要素だけを読み、変わった要素だけを書く保存先。
 *
 * <p>操作の結果に含まれる状態は、読んだ要素だけを持つ。update が終わった後に、読んでいない要素を参照すれば例外を投げる。
 * settings は保存しない。起動するたびに同じ値を渡す。
 */
public final class EntryStore implements Store {
  private final EntryDb db;
  private final OpSettings settings;

  public EntryStore(EntryDb db, OpSettings settings) {
    this.db = Objects.requireNonNull(db, "db");
    this.settings = Objects.requireNonNull(settings, "settings");
  }

  @Override
  public <T> T update(Function<SessionState, Update<T>> run) {
    return db.transaction(tx -> {
      try (
        var accountsRows = StateTables.ACCOUNTS.open(tx);
        var sessionsRows = StateTables.SESSIONS.open(tx);
        var consentsRows = StateTables.CONSENTS.open(tx);
        var requestsRows = StateTables.REQUESTS.open(tx);
        var codesRows = StateTables.CODES.open(tx);
        var tokensRows = StateTables.TOKENS.open(tx)
      ) {
        SessionState current = SessionService.emptyState(settings)
          .withAccounts(accountsRows.current())
          .withSessions(sessionsRows.current())
          .withConsents(consentsRows.current())
          .withRequests(requestsRows.current())
          .withCodes(codesRows.current())
          .withTokens(tokensRows.current());
        Update<T> update = run.apply(current);
        if (update.next() instanceof Option.Some(var next)) {
          save(next, accountsRows, sessionsRows, consentsRows, requestsRows, codesRows, tokensRows);
        }
        return update.value();
      }
    });
  }

  private void save(
    SessionState next,
    SetTable.Opened<AccountId> accountsRows,
    MapTable.Opened<BrowserId, ValueMap<AccountId, Long>> sessionsRows,
    SetTable.Opened<Consent> consentsRows,
    MapTable.Opened<RequestId, AuthRequest> requestsRows,
    MapTable.Opened<CodeId, Code> codesRows,
    MapTable.Opened<TokenId, Token> tokensRows
  ) {
    if (!next.settings().equals(settings)) throw new IllegalStateException("状態変数 settings は、この保存先に保存できません");
    accountsRows.save(next.accounts());
    sessionsRows.save(next.sessions());
    consentsRows.save(next.consents());
    requestsRows.save(next.requests());
    codesRows.save(next.codes());
    tokensRows.save(next.tokens());
  }
}
