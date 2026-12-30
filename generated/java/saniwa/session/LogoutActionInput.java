// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;

public record LogoutActionInput(BrowserId browser, AccountId account) {
  public LogoutActionInput {
    Objects.requireNonNull(browser, "browser");
    Objects.requireNonNull(account, "account");
  }

  public LogoutActionInput withBrowser(BrowserId browser) {
    return new LogoutActionInput(browser, account);
  }

  public LogoutActionInput withAccount(AccountId account) {
    return new LogoutActionInput(browser, account);
  }
}
