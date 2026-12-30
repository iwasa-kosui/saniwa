// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record StartRequestActionInput(
  RequestId rid,
  BrowserId browser,
  ClientId client,
  RedirectUri uri,
  PromptParam raw,
  Option<Duration> maxAge,
  Option<AccountId> hint,
  Option<CodeChallenge> challenge,
  CodeId codeId
) {
  public StartRequestActionInput {
    Objects.requireNonNull(rid, "rid");
    Objects.requireNonNull(browser, "browser");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(uri, "uri");
    Objects.requireNonNull(raw, "raw");
    Objects.requireNonNull(maxAge, "maxAge");
    Objects.requireNonNull(hint, "hint");
    Objects.requireNonNull(challenge, "challenge");
    Objects.requireNonNull(codeId, "codeId");
  }

  public StartRequestActionInput withRid(RequestId rid) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withBrowser(BrowserId browser) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withClient(ClientId client) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withUri(RedirectUri uri) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withRaw(PromptParam raw) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withMaxAge(Option<Duration> maxAge) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withHint(Option<AccountId> hint) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withChallenge(Option<CodeChallenge> challenge) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }

  public StartRequestActionInput withCodeId(CodeId codeId) {
    return new StartRequestActionInput(rid, browser, client, uri, raw, maxAge, hint, challenge, codeId);
  }
}
