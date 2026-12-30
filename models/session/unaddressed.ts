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
    "クライアント認証の失敗は invalid_client で表すが、モデルに HTTP の応答が無いため、401 と WWW-Authenticate を返す制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.pkceUnsupportedTransform,
    "制約と不変条件",
    "モデルは code_challenge_method を持たず、S256 だけを扱う。対応しない変換方法を要求する入力が無いため、invalid_request を返す制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfcBasicSupported,
    "不変条件",
    "HTTP Basic で認証した交換が成功することは、到達確認 (reachBasicExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。Authorization ヘッダーの復号は扱わない。",
  ),
  unaddressed(
    rq.rfcPasswordTls,
    "制約と不変条件",
    "モデルに通信の経路が無いため、TLS を求める制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfcPasswordBruteForce,
    "制約と不変条件",
    "モデルに認証の失敗の回数が無いため、総当たりを防ぐ制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfc8252SharedSecretPublic,
    "不変条件",
    "ネイティブクライアントの認証情報は、登録時の規則 (registrationFindings) で拒否する。モデル検査の不変条件では確認していない。",
  ),
  unaddressed(
    rq.rfc9700PkceSupport,
    "不変条件",
    "PKCE を使った交換が成功することは、到達確認 (reachExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。",
  ),
  unaddressed(
    rq.rfc9700PkceDetect,
    "制約と不変条件",
    "OP のメタデータ (code_challenge_methods_supported) を返す処理がモデルに無いため、制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.coreIdTokenSub,
    "制約",
    "sub は、コードが持つアカウントの識別子の代入で、条件を持たないため、制約は無い。コードを発行した利用者との一致を、不変条件 (idTokenBound) で確認する。",
  ),
  unaddressed(
    rq.coreIdTokenAud,
    "制約",
    "aud は、コードが持つ client_id の代入で、条件を持たないため、制約は無い。交換したクライアントとの一致を、不変条件 (idTokenBound) で確認する。",
  ),
  unaddressed(
    rq.coreIdTokenIat,
    "制約",
    "iat は、交換の時刻の代入で、条件を持たないため、制約は無い。交換の時刻との一致を、不変条件 (idTokenBound) で確認する。",
  ),
  unaddressed(
    rq.coreIdTokenSubLength,
    "制約と不変条件",
    "アカウントの識別子は、OP を組み込む側が作る。識別子の型は長さと文字集合の制約を持てないため、255文字以下の ASCII であることを確かめる制約も不変条件も無い。",
  ),
  unaddressed(
    rq.coreIdTokenSigned,
    "制約と不変条件",
    "署名はプラグインが行う。モデルは ID Token の内容までを扱い、署名した文字列を持たないため、制約も不変条件も無い。",
  ),
  unaddressed(
    rq.coreIdTokenRs256,
    "制約と不変条件",
    "署名はプラグインが行うため、署名のアルゴリズムを定める制約も不変条件も無い。",
  ),
] as const;
