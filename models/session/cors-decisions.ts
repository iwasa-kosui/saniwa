import { defineDecision } from "../../src/dsl/core.ts";

export const corsOutsideGeneratedCode = defineDecision({
  id: "saniwa/cors/outside-generated-code",
  title: "CORS の許可の判定とヘッダーは、生成するコードに含めない",
  reason:
    "saniwa は、CORS の許可の判定とヘッダーを生成するコードに含めず、参考実装の HTTP の層に置く。理由は、CORS がブラウザと HTTP の層の間の取り決めで状態と規則の結果に影響せず、生成の対象に HTTP の層がまだ無いためである。この決定により、生成したコードを組み込むアプリケーションは、CORS を自分で実装する必要がある。許可の範囲はアプリケーションごとに異なる可能性がある。参考実装は、Discovery と JWKS を全オリジンに許可する。参考実装は、トークンエンドポイントと UserInfo を特定のオリジンに許可する。そのオリジンは、クライアント認証を使わない登録済みの web クライアントが持つ https のリダイレクト URI のオリジンである。参考実装は、認可エンドポイントでは CORS に対応しない。参考実装は、対象のクライアント全体のオリジンの和集合で許可を判定する。プリフライトの要求には client_id が無い。参考実装は、実際の要求でもオリジンとクライアントの組を照合しない。そのため、あるクライアントのオリジンのページは、別のクライアント宛ての応答も読み取れる。RFC 10017 の6.3.3.4節は、組の照合を可能な方法として説明し、必須としていない。CORS は応答の読み取りを制御する仕組みである。CORS は認可や CSRF の対策ではない。saniwa が確認した標準は、RFC 9700 の2.6節、RFC 10017 の6.3.3.4節、OpenID Connect Core 1.0 の5.3節、OpenID Connect Discovery 1.0 の3章と4章である。saniwa は、RFC 6749、RFC 6750、RFC 6819、RFC 8414 には CORS の記述を見つけていない。",
});
