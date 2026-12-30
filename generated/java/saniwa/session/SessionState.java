// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.ValueMap;
import saniwa.runtime.ValueSet;

public record SessionState(
  ValueSet<AccountId> accounts,
  ValueMap<BrowserId, ValueMap<AccountId, Long>> sessions,
  ValueSet<Consent> consents,
  ValueMap<RequestId, AuthRequest> requests,
  ValueMap<CodeId, Code> codes,
  ValueMap<TokenId, Token> tokens,
  long clock,
  OpSettings settings
) {
  public SessionState {
    Objects.requireNonNull(accounts, "accounts");
    Objects.requireNonNull(sessions, "sessions");
    Objects.requireNonNull(consents, "consents");
    Objects.requireNonNull(requests, "requests");
    Objects.requireNonNull(codes, "codes");
    Objects.requireNonNull(tokens, "tokens");
    Ints.requireSafe(clock, "clock");
    Objects.requireNonNull(settings, "settings");
  }

  public SessionState withAccounts(ValueSet<AccountId> accounts) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }

  public SessionState withSessions(ValueMap<BrowserId, ValueMap<AccountId, Long>> sessions) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }

  public SessionState withConsents(ValueSet<Consent> consents) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }

  public SessionState withRequests(ValueMap<RequestId, AuthRequest> requests) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }

  public SessionState withCodes(ValueMap<CodeId, Code> codes) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }

  public SessionState withTokens(ValueMap<TokenId, Token> tokens) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }

  public SessionState withClock(long clock) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }

  public SessionState withSettings(OpSettings settings) {
    return new SessionState(accounts, sessions, consents, requests, codes, tokens, clock, settings);
  }
}
