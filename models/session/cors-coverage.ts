import { notApplied, unaddressed } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";

const withoutCheck = "モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。";
const generated = "生成するコードは CORS に対応しない。";
const noRegistrationEndpoint = "参考実装に Dynamic Client Registration のエンドポイントは無い。";
const referenceChecked = "TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。";
const authorizationRefused = "TypeScript の参考実装 (examples/typescript-op/http/cors.ts) の手書きのコードは、認可エンドポイントに CORS のヘッダーを付けない。tests/example-cors.test.ts がその動作を確認している。";

export const corsUnaddressed = [
  unaddressed(
    rq.rfc9700CorsAuthorization,
    "制約と不変条件",
    `${withoutCheck}${authorizationRefused}${generated}`,
  ),
  unaddressed(
    rq.rfc10017CorsHeaders,
    "制約と不変条件",
    `${withoutCheck}${referenceChecked}参考実装は Discovery と JWKS を全オリジンに許可する。参考実装はトークンエンドポイントと UserInfo を登録済みの公開 web クライアントのオリジンに許可する。${generated}`,
  ),
] as const;

export const corsNotApplied = [
  notApplied(
    rq.rfc9700CorsClientEndpoints,
    `MAY で OP が主体である。${withoutCheck}${referenceChecked}参考実装が対応するのは、トークンエンドポイント、UserInfo、openid-configuration、jwks_uri である。${noRegistrationEndpoint}${generated}`,
  ),
  notApplied(
    rq.discoveryCorsClientEndpoints,
    `SHOULD で OP が主体である。${withoutCheck}${referenceChecked}参考実装が対応するのは、トークンエンドポイント、UserInfo、jwks_uri、openid-configuration である。${noRegistrationEndpoint}${generated}`,
  ),
  notApplied(
    rq.discoveryCorsAuthorization,
    `NOT RECOMMENDED で OP が主体である。${withoutCheck}${authorizationRefused}${generated}`,
  ),
  notApplied(
    rq.discoveryCorsConfiguration,
    `SHOULD で OP が主体である。${withoutCheck}${referenceChecked}参考実装は openid-configuration を全オリジンに許可する。${generated}`,
  ),
] as const;
