package saniwa.std;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import saniwa.runtime.Bytes;
import saniwa.runtime.Result;

/** 標準プラグインの部品。JDK だけを使う。 */
public final class StandardFunctions {
  private static final int ID_BYTES = 32;
  private static final SecureRandom RANDOM = new SecureRandom();

  private StandardFunctions() {}

  public static Bytes asciiBytes(String text) {
    if (text.chars().anyMatch(c -> c > 127)) throw new IllegalArgumentException("ASCII ではありません");
    return Bytes.of(text.getBytes(StandardCharsets.US_ASCII));
  }

  public static Bytes sha256(Bytes input) {
    try {
      return Bytes.of(MessageDigest.getInstance("SHA-256").digest(input.toByteArray()));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("すべての JDK が持つはずの SHA-256 がありません", e);
    }
  }

  public static String base64url(Bytes input) {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(input.toByteArray());
  }

  /** 秘密の値の代わりに保存する、SHA-256 のダイジェスト。 */
  public static String digest(String text) {
    return base64url(sha256(asciiBytes(text)));
  }

  /** URI を解釈する。契約は tests/vectors/uri-interpretation.json で確かめる。 */
  public static Result<UriComponents, UriFailure> parseUri(String text) {
    return UriParser.parse(text);
  }

  /** 暗号用の乱数から作る、256ビットの識別子。 */
  public static String randomId() {
    byte[] content = new byte[ID_BYTES];
    RANDOM.nextBytes(content);
    return base64url(Bytes.of(content));
  }
}
