package saniwa.jose;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.interfaces.RSAPublicKey;
import java.util.Arrays;
import java.util.Objects;
import saniwa.json.Json;
import saniwa.runtime.Bytes;
import saniwa.std.StandardFunctions;

/** 公開する RS256 の鍵。秘密の値が混ざらないように、公開する項目だけを持つ。 */
public record PublicJwk(String modulus, String exponent, String keyId) {
  public PublicJwk {
    Objects.requireNonNull(modulus, "modulus");
    Objects.requireNonNull(exponent, "exponent");
    Objects.requireNonNull(keyId, "keyId");
  }

  /** kid は RFC 7638 のサムプリントとする。 */
  static PublicJwk of(RSAPublicKey key) {
    String modulus = unsigned(key.getModulus());
    String exponent = unsigned(key.getPublicExponent());
    // RFC 7638 Section 3.2: 必須の項目だけを、名前の順に並べる
    Json required = Json.fields(Json.field("e", Json.text(exponent)), Json.field("kty", Json.text("RSA")), Json.field("n", Json.text(modulus)));
    Bytes thumbprint = StandardFunctions.sha256(Bytes.of(required.write().getBytes(StandardCharsets.UTF_8)));
    return new PublicJwk(modulus, exponent, StandardFunctions.base64url(thumbprint));
  }

  public Json toJson() {
    return Json.fields(
        Json.field("kty", Json.text("RSA")),
        Json.field("n", Json.text(modulus)),
        Json.field("e", Json.text(exponent)),
        Json.field("kid", Json.text(keyId)),
        Json.field("use", Json.text("sig")),
        Json.field("alg", Json.text(Rs256Signer.ALGORITHM)));
  }

  // BigInteger は、最上位のビットが立っていれば、符号のために0のバイトを加える
  private static String unsigned(BigInteger value) {
    byte[] bytes = value.toByteArray();
    return StandardFunctions.base64url(Bytes.of(bytes[0] == 0 ? Arrays.copyOfRange(bytes, 1, bytes.length) : bytes));
  }
}
