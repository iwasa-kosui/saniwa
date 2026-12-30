package saniwa.runtime;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** 秘密の文字列の比較。 */
public final class Secrets {
  private Secrets() {}

  /** 最初に異なる文字の位置によって、比較の時間が変わらない。長さの違いは時間に現れる。 */
  public static boolean same(String left, String right) {
    return MessageDigest.isEqual(left.getBytes(StandardCharsets.UTF_8), right.getBytes(StandardCharsets.UTF_8));
  }
}
