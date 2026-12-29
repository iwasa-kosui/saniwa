import { unaddressed } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";

export const unaddressedRequirements = [
  unaddressed(
    rq.corePromptLoginCannot,
    "不変条件",
    "prompt=login は prompt=none と併用できないため、再認証できない場合に当たるのは利用者が操作を取り消したときだけである。再認証できないことを表す不変条件は無い。",
  ),
  unaddressed(
    rq.corePromptConsentCannot,
    "不変条件",
    "prompt=consent は prompt=none と併用できないため、同意を得られない場合に当たるのは利用者が操作を取り消したときだけである。同意を得られないことを表す不変条件は無い。",
  ),
  unaddressed(
    rq.corePromptSelectAccountCannot,
    "不変条件",
    "prompt=select_account は prompt=none と併用できないため、選択を得られない場合に当たるのは利用者が操作を取り消したときだけである。選択を得られないことを表す不変条件は無い。",
  ),
  unaddressed(
    rq.coreMaxAgeAuthTime,
    "不変条件",
    "ID Token を生成しないため、auth_time が含まれることを確認する不変条件は無い。認可コードに認証時刻を記録することまでを扱う。",
  ),
  unaddressed(
    rq.pkceBinding,
    "制約",
    "code_challenge を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。交換で照合する不変条件が、紐づけの欠落を間接的に検出する。",
  ),
  unaddressed(
    rq.pkceBindingNoExpose,
    "制約と不変条件",
    "code_challenge を他者が取り出せる形でクライアントのリクエストに含めないことは、モデルに通信の経路と第三者が無いため、扱っていない。",
  ),
  unaddressed(
    rq.pkceVerifyContinue,
    "不変条件",
    "一致したときに交換が続行することは、成功の経路に到達できること (到達確認 reachExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。",
  ),
  unaddressed(
    rq.rfc9700NoHttpRedirect,
    "不変条件",
    "http スキームを許さないことは、redirect_uri の型の制約で保証する。モデル検査の代表値に http の値が無く、不変条件では確認していない。",
  ),
] as const;
