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
    "code_challenge を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。code_challenge_method は保持せず、S256 だけを扱う。交換で照合する不変条件 (exchangeBound) が、code_challenge の紐づけの欠落を間接的に検出する。",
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
  unaddressed(
    rq.rfcRedirectFragment,
    "不変条件",
    "フラグメントを含まないことは、redirect_uri の型の制約で保証する。モデル検査の代表値にフラグメントを含む値が無く、不変条件では確認していない。",
  ),
  unaddressed(
    rq.rfc9700NoUnencrypted,
    "不変条件",
    "認可レスポンスの送信はモデルに無い。宛先の redirect_uri が https であることを型の制約で保証するだけで、暗号化なしの接続で送らないことは、不変条件では確認していない。",
  ),
  unaddressed(
    rq.rfcErrorCodes,
    "制約と不変条件",
    "エラーコードは RedirectError の列挙値で表す。エラー応答の error パラメーターとしての必須と、ASCII の1つのコードであることは、モデルに応答の形式が無いため、制約も不変条件も無い。",
  ),
  unaddressed(
    rq.rfcExchangeRequireClientAuth,
    "制約と不変条件",
    "モデルにクライアントの種別 (機密クライアントと公開クライアント) とクライアント認証情報が無いため、クライアント認証を求める制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfcExchangeAuthenticateClient,
    "制約と不変条件",
    "モデルにクライアント認証が無いため、クライアントを認証する制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.coreTokenValidationClientAuth,
    "制約と不変条件",
    "モデルにクライアント認証情報とクライアント認証の方法が無いため、クライアントを認証する制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.coreTokenValidationOidcRequest,
    "制約と不変条件",
    "モデルのコードは、認可リクエストが OpenID Connect の認証リクエストか OAuth 2.0 の認可リクエストかを区別しない。ID Token も生成しないため、OpenID Connect の認証リクエストに対して発行されたコードかを確認する制約も不変条件も無い。",
  ),
  unaddressed(
    rq.rfcInvalidClient401Must,
    "制約と不変条件",
    "モデルに HTTP の応答とクライアント認証が無いため、401 と WWW-Authenticate を返す制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.pkceMissingChallenge,
    "制約と不変条件",
    "モデルの認可リクエストは code_challenge を必ず持ち、省略する入力が無い。公開クライアントに PKCE を要求するサーバーの設定もモデルに無いため、code_challenge が無いときにエラーを返す制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.pkceUnsupportedTransform,
    "制約と不変条件",
    "モデルは code_challenge_method を持たず、S256 だけを扱う。対応しない変換方法を要求する入力が無いため、invalid_request を返す制約も、確認する不変条件も無い。",
  ),
] as const;
