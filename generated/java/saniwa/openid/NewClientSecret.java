package saniwa.openid;

import java.util.Objects;
import java.util.function.Supplier;
import saniwa.session.ClientSecret;
import saniwa.session.Externs;
import saniwa.session.SecretDigest;

/**
 * 新しい client_secret。
 *
 * @param secret クライアントに1回だけ渡す値。保存しない
 * @param digest 登録に使うダイジェスト
 */
public record NewClientSecret(ClientSecret secret, SecretDigest digest) {
  public NewClientSecret {
    Objects.requireNonNull(secret, "secret");
    Objects.requireNonNull(digest, "digest");
  }

  /** externs と newId には、Plugins に渡すものと同じものを使う。 */
  public static NewClientSecret create(Externs externs, Supplier<String> newId) {
    ClientSecret secret = ClientSecret.of(newId.get());
    return new NewClientSecret(secret, externs.digestClientSecret(secret));
  }
}
