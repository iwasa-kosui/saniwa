package saniwa.jose;

import java.util.List;
import saniwa.json.Json;
import saniwa.runtime.Option;

/** ID Token の署名。鍵を外に出せない保管庫を使うときは、このインターフェースを実装する。複数のスレッドから呼ばれる。 */
public interface Signer {
  /** 署名のアルゴリズム。OP のメタデータの id_token_signing_alg_values_supported に含まれる値にする。 */
  String algorithm();

  /** claims を JWT として署名する。 */
  String sign(Json.Fields claims);

  /** この OP が署名した JWT なら、内容を返す。有効期限は確かめない。 */
  Option<Json.Fields> verify(String jwt);

  /** 公開する鍵の組。もう署名には使わず、検証のために公開し続ける鍵を含む。 */
  List<PublicJwk> jwks();
}
