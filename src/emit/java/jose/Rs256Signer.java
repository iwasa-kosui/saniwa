package saniwa.jose;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.InvalidKeyException;
import java.security.Key;
import java.security.KeyFactory;
import java.security.NoSuchAlgorithmException;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.security.SignatureException;
import java.security.interfaces.RSAKey;
import java.security.interfaces.RSAPrivateCrtKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import saniwa.json.Json;
import saniwa.json.JsonException;
import saniwa.runtime.Bytes;
import saniwa.runtime.Option;
import saniwa.std.StandardFunctions;

/** RS256 の署名。JDK だけを使う。 */
public final class Rs256Signer implements Signer {
  static final String ALGORITHM = "RS256";
  private static final int MIN_MODULUS_BITS = 2048;

  private record PublishedKey(PublicJwk jwk, RSAPublicKey key) {
    PublishedKey(RSAPublicKey key) {
      this(PublicJwk.of(key), key);
    }
  }

  private final PrivateKey signingKey;
  private final String keyId;
  private final List<PublishedKey> published;

  public Rs256Signer(PrivateKey current) {
    this(current, List.of());
  }

  /**
   * 署名に使う鍵と、もう署名には使わず、検証のために公開し続ける鍵を渡す。
   *
   * @throws IllegalArgumentException 2048 ビット以上の RSA の鍵でないとき
   */
  public Rs256Signer(PrivateKey current, List<? extends PublicKey> retired) {
    PublishedKey signing = new PublishedKey(publicKeyOf(current));
    this.signingKey = current;
    this.keyId = signing.jwk().keyId();
    this.published = Stream.concat(Stream.of(signing), retired.stream().map(key -> new PublishedKey(rsaKey(key, RSAPublicKey.class)))).toList();
  }

  @Override
  public String algorithm() {
    return ALGORITHM;
  }

  @Override
  public String sign(Json.Fields claims) {
    Json header = Json.fields(Json.field("alg", Json.text(ALGORITHM)), Json.field("typ", Json.text("JWT")), Json.field("kid", Json.text(keyId)));
    String input = encoded(header) + "." + encoded(claims);
    try {
      Signature signature = signature();
      signature.initSign(signingKey);
      signature.update(input.getBytes(StandardCharsets.US_ASCII));
      return input + "." + StandardFunctions.base64url(Bytes.of(signature.sign()));
    } catch (InvalidKeyException | SignatureException e) {
      throw new IllegalStateException("ID Token に署名できません", e);
    }
  }

  @Override
  public Option<Json.Fields> verify(String jwt) {
    String[] parts = jwt.split("\\.", -1);
    if (parts.length != 3) return Option.none();
    if (!(fieldsOf(parts[0]) instanceof Option.Some(var header)) || !(decoded(parts[2]) instanceof Option.Some(var signature))) return Option.none();
    Map<String, Json> given = header.values();
    if (!Json.text(ALGORITHM).equals(given.get("alg")) || given.containsKey("crit")) return Option.none();
    for (PublishedKey candidate : published) {
      if (!Json.text(candidate.jwk().keyId()).equals(given.get("kid"))) continue;
      return verified(candidate.key(), parts[0] + "." + parts[1], signature) ? fieldsOf(parts[1]) : Option.none();
    }
    return Option.none();
  }

  @Override
  public List<PublicJwk> jwks() {
    return published.stream().map(PublishedKey::jwk).toList();
  }

  private static boolean verified(RSAPublicKey key, String input, byte[] given) {
    Signature signature = signature();
    try {
      signature.initVerify(key);
      signature.update(input.getBytes(StandardCharsets.US_ASCII));
    } catch (InvalidKeyException | SignatureException e) {
      throw new IllegalStateException("署名を検証できません", e);
    }
    try {
      return signature.verify(given);
    } catch (SignatureException e) {
      // 長さなどが、署名の形式に合わない
      return false;
    }
  }

  private static Signature signature() {
    try {
      return Signature.getInstance("SHA256withRSA");
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("すべての JDK が持つはずの SHA256withRSA がありません", e);
    }
  }

  private static RSAPublicKey publicKeyOf(PrivateKey key) {
    // 公開鍵を求めるには、公開指数も持つ秘密鍵が必要になる
    RSAPrivateCrtKey current = rsaKey(key, RSAPrivateCrtKey.class);
    try {
      return (RSAPublicKey) KeyFactory.getInstance("RSA").generatePublic(new RSAPublicKeySpec(current.getModulus(), current.getPublicExponent()));
    } catch (GeneralSecurityException e) {
      throw new IllegalArgumentException("秘密鍵から公開鍵を求められません", e);
    }
  }

  // RFC 7518 Section 3.3: 2048 ビット以上の鍵を使う
  private static <K extends RSAKey> K rsaKey(Key key, Class<K> type) {
    if (!key.getAlgorithm().equals("RSA") || !type.isInstance(key) || type.cast(key).getModulus().bitLength() < MIN_MODULUS_BITS) {
      throw new IllegalArgumentException("RS256 の鍵は 2048 ビット以上の RSA の鍵でなければなりません");
    }
    return type.cast(key);
  }

  private static String encoded(Json value) {
    return StandardFunctions.base64url(Bytes.of(value.write().getBytes(StandardCharsets.UTF_8)));
  }

  // base64url は同じバイト列を1通りにだけ書く。読めない文字や余りのビットを無視しない
  private static Option<byte[]> decoded(String text) {
    try {
      byte[] bytes = Base64.getUrlDecoder().decode(text);
      return StandardFunctions.base64url(Bytes.of(bytes)).equals(text) ? Option.some(bytes) : Option.none();
    } catch (IllegalArgumentException e) {
      return Option.none();
    }
  }

  private static Option<Json.Fields> fieldsOf(String encoded) {
    if (!(decoded(encoded) instanceof Option.Some(var bytes))) return Option.none();
    try {
      String text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
      return Json.parse(text) instanceof Json.Fields fields ? Option.some(fields) : Option.none();
    } catch (CharacterCodingException | JsonException e) {
      return Option.none();
    }
  }
}
