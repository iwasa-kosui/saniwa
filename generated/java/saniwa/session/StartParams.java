// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record StartParams(
  BrowserId browser,
  ClientId client,
  RedirectUri redirectUri,
  PromptParam prompt,
  Option<Duration> maxAge,
  Option<AccountId> idTokenHint,
  Option<CodeChallenge> codeChallenge
) {
  public StartParams {
    Objects.requireNonNull(browser, "browser");
    Objects.requireNonNull(client, "client");
    Objects.requireNonNull(redirectUri, "redirectUri");
    Objects.requireNonNull(prompt, "prompt");
    Objects.requireNonNull(maxAge, "maxAge");
    Objects.requireNonNull(idTokenHint, "idTokenHint");
    Objects.requireNonNull(codeChallenge, "codeChallenge");
  }

  public StartParams withBrowser(BrowserId browser) {
    return new StartParams(browser, client, redirectUri, prompt, maxAge, idTokenHint, codeChallenge);
  }

  public StartParams withClient(ClientId client) {
    return new StartParams(browser, client, redirectUri, prompt, maxAge, idTokenHint, codeChallenge);
  }

  public StartParams withRedirectUri(RedirectUri redirectUri) {
    return new StartParams(browser, client, redirectUri, prompt, maxAge, idTokenHint, codeChallenge);
  }

  public StartParams withPrompt(PromptParam prompt) {
    return new StartParams(browser, client, redirectUri, prompt, maxAge, idTokenHint, codeChallenge);
  }

  public StartParams withMaxAge(Option<Duration> maxAge) {
    return new StartParams(browser, client, redirectUri, prompt, maxAge, idTokenHint, codeChallenge);
  }

  public StartParams withIdTokenHint(Option<AccountId> idTokenHint) {
    return new StartParams(browser, client, redirectUri, prompt, maxAge, idTokenHint, codeChallenge);
  }

  public StartParams withCodeChallenge(Option<CodeChallenge> codeChallenge) {
    return new StartParams(browser, client, redirectUri, prompt, maxAge, idTokenHint, codeChallenge);
  }
}
