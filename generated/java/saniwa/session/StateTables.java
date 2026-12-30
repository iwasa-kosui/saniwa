// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.ValueMap;
import saniwa.storage.Codec;
import saniwa.storage.MapTable;
import saniwa.storage.SetTable;

/** 状態変数ごとの表。集合は要素をキーとし、Map はキーごとに値を持つ */
public final class StateTables {
  public static final SetTable<AccountId> ACCOUNTS =
    new SetTable<>("accounts", StateCodecs.ACCOUNT_ID);

  public static final MapTable<BrowserId, ValueMap<AccountId, Long>> SESSIONS =
    new MapTable<>("sessions", StateCodecs.BROWSER_ID, Codec.map(StateCodecs.ACCOUNT_ID, Codec.integer()));

  public static final SetTable<Consent> CONSENTS =
    new SetTable<>("consents", StateCodecs.CONSENT);

  public static final MapTable<RequestId, AuthRequest> REQUESTS =
    new MapTable<>("requests", StateCodecs.REQUEST_ID, StateCodecs.AUTH_REQUEST);

  public static final MapTable<CodeId, Code> CODES =
    new MapTable<>("codes", StateCodecs.CODE_ID, StateCodecs.CODE);

  public static final MapTable<TokenId, Token> TOKENS =
    new MapTable<>("tokens", StateCodecs.TOKEN_ID, StateCodecs.TOKEN);

  private StateTables() {}
}
