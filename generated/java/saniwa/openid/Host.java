package saniwa.openid;

import saniwa.http.HttpResponse;
import saniwa.json.Json;
import saniwa.runtime.Option;
import saniwa.runtime.ValueSet;
import saniwa.session.AccountId;
import saniwa.session.ClaimName;
import saniwa.session.ErrorPage;
import saniwa.session.SessionProvider;

/** OP を組み込む側が用意するもの。複数のスレッドから呼ばれる。 */
public interface Host {
  /**
   * 操作の画面を返す。画面から操作の結果を受け取ったら、OpenIdProvider の login などを呼ぶ。
   *
   * <p>画面のフォームには、CSRF を防ぐ値を付ける。
   */
  HttpResponse interact(Interaction interaction);

  /**
   * UserInfo で返すクレームの値を渡す。アカウントがもう無ければ none を返す。アクセストークンは使えなくなる。
   *
   * @param names 利用者が同意した範囲のクレーム。ほかの名前の値は、渡しても返さない。値の無いクレームは省く
   */
  Option<Json.Fields> claims(AccountId account, ValueSet<ClaimName> names);

  /** リダイレクトできない失敗の画面。 */
  default HttpResponse showError(ErrorPage page) {
    String reason = switch (page.reason()) {
      case UNKNOWN_CLIENT -> "UnknownClient";
      case MISMATCHED_REDIRECT_URI -> "MismatchedRedirectUri";
      case ALREADY_COMPLETED -> "AlreadyCompleted";
    };
    return HttpResponse.text(Math.toIntExact(page.status()), "認可リクエストを処理できません: " + reason)
        .withHeader("Cache-Control", SessionProvider.NO_STORE.value());
  }

  /** 予期しない失敗の記録。利用者には理由を返さない。 */
  default void onError(RuntimeException failure) {}
}
