import { abstractFn1, byDecision, durationSeconds, ifElse, int } from "../../src/dsl/core.ts";
import { requestExpiryClamp } from "./decisions.ts";
import { requestExpiryAt, requestLifetime } from "./rules.ts";
import { maxTime } from "./world.ts";

export const requestExpiryAbstraction = abstractFn1(
  requestExpiryAt,
  [
    "maxTime を超える期限は、どれも maxTime + 1 として扱う。このため、丸めた期限が設定の有効期間どおりの時刻になることと、丸めた期限から求めた Max-Age の秒数は検査していない。これらは、モデル検査の外で検証する。",
    "異なる時刻に開始したリクエストの期限が、同じ値になる場合がある。maxTime を超える期限どうしの前後関係は検査していない。リクエストの Cookie の本数の規則は、この期限どうしを同じ期限として扱う。",
  ],
  {
    id: "session/model/request-expiry-clamp",
    title: "モデルの最大の時刻を超える認可リクエストの期限を、1つの値にまとめる",
    basis: [byDecision(requestExpiryClamp)],
  },
  (startedAt) => {
    const expiresAt = startedAt.add(durationSeconds(requestLifetime));
    return ifElse(expiresAt.gt(maxTime), maxTime.add(int(1)), expiresAt);
  },
);
