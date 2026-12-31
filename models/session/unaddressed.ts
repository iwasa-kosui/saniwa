import { unaddressed } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";

export const unaddressedRequirements = [
  unaddressed(
    rq.corePromptLoginCannot,
    "不変条件",
    "再認証できない場合のうち、利用者の取り消しは access_denied で失敗にし (cancelRequest)、id_token_hint と異なるアカウントでのログインは login_required で失敗にする (hintMismatch と settle)。prompt=login は prompt=none と併用できず、この併用は invalid_request で拒否する。これらの失敗を確認する不変条件は無く、到達確認 (reachCancelled、reachHintMismatch、reachConflictRejected) で到達できることだけを確認する。",
  ),
  unaddressed(
    rq.corePromptConsentCannot,
    "不変条件",
    "同意を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=consent は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。",
  ),
  unaddressed(
    rq.corePromptSelectAccountCannot,
    "不変条件",
    "選択を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=select_account は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。",
  ),
  unaddressed(
    rq.coreMaxAgeAuthTime,
    "不変条件",
    "ID Token を生成しないため、auth_time が含まれることを確認する不変条件は無い。認可コードに認証時刻を記録することまでを扱う。",
  ),
  unaddressed(
    rq.pkceBinding,
    "制約",
    "code_challenge と code_challenge_method を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。code_challenge_method は認可リクエストに保持するが、S256 だけを受け付けるため、認可コードには S256 を保持する。交換で照合する不変条件 (exchangeBound) が、code_challenge の紐づけの欠落を間接的に検出する。",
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
    rq.rfcRedirectFragment,
    "不変条件",
    "フラグメントを含まないことは、登録時の規則 (registrationFindings) で確認する。モデルの検査の代表値にフラグメントを含む値は無く、モデル検査の不変条件では確認していない。",
  ),
  unaddressed(
    rq.rfcErrorCodes,
    "制約と不変条件",
    "エラーコードは RedirectError の列挙値で表す。エラー応答の error パラメーターとしての必須と、ASCII の1つのコードであることは、モデルに応答の形式が無いため、制約も不変条件も無い。",
  ),
  unaddressed(
    rq.coreTokenValidationOidcRequest,
    "制約と不変条件",
    "モデルのコードは、認可リクエストが OpenID Connect の認証リクエストか OAuth 2.0 の認可リクエストかを区別しない。ID Token も生成しないため、OpenID Connect の認証リクエストに対して発行されたコードかを確認する制約も不変条件も無い。",
  ),
  unaddressed(
    rq.rfcInvalidClient401Must,
    "制約と不変条件",
    "クライアント認証の失敗は ClientAuthError (invalid_client に当たる) で表すが、モデルに HTTP の応答が無いため、401 と WWW-Authenticate を返す制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfcClientPasswordBasicSupport,
    "不変条件",
    "client_secret_basic で提示した認証が、機密クライアントの交換を成功させることは、到達確認 (reachConfidentialExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。HTTP Basic の Authorization ヘッダーの解釈は、モデルに HTTP が無いため扱わない。",
  ),
  unaddressed(
    rq.rfcClientPasswordBruteForce,
    "制約と不変条件",
    "クライアントパスワードを使うエンドポイントを総当たり攻撃から保護することは、試行の回数や間隔と、アカウントのロックなどの対策がモデルに無いため、制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfcClientPasswordNotInUri,
    "制約と不変条件",
    "クライアント認証のパラメーターをリクエスト URI に含めないことは、モデルに HTTP のリクエストの形式が無いため、制約も、確認する不変条件も無い。認証情報の提示は、認証方法と照合の結果だけを持つ。",
  ),
] as const;
