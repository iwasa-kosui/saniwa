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
    rq.coreAcrValuesMti,
    "不変条件",
    "モデルの認可リクエストは acr_values を持たない。OP は acr_values を読まないため、指定されてもエラーにならない。指定してもログインが成功することは、参考実装の HTTP のテストで確認する。",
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
    rq.rfcRedirectFragment,
    "不変条件",
    "フラグメントを含まないことは、登録時の規則 (registrationFindings) で確認する。モデルの検査の代表値にフラグメントを含む値は無く、モデル検査の不変条件では確認していない。",
  ),
  unaddressed(
    rq.rfcBasicSupported,
    "不変条件",
    "client_secret_basic で認証した交換が成功できることは、到達確認 (reachBasicExchange) で確認する。checkTokenRequest は、Authorization ヘッダーから読み取った Basic の client_id と client_secret か、読み取れなかったという事実を受け取る。Authorization ヘッダーの解析と、base64、UTF-8、form-urlencoded の復号は、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、HTTP Basic の提供全体は確認していない。",
  ),
  unaddressed(
    rq.rfcPasswordTls,
    "制約と不変条件",
    "モデルに通信の経路が無いため、TLS を求める制約も、確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfcPasswordBruteForce,
    "不変条件",
    "client_secret の形式として、43文字以上の base64url であることだけを検査する。登録にはダイジェストだけを持つため、元の値の長さも乱数で作られたことも検査できない。256ビットの乱数で足りるという根拠は、client_secret を作る側が、暗号用の乱数から256ビットで作ることを前提とする。この前提は、モデルでも確認できない。モデルに推測の確率が無いため、総当たりへの保護を確認する不変条件も無い。",
  ),
  unaddressed(
    rq.rfcCredentialGuessing,
    "不変条件",
    "認可コードとアクセストークンと client_secret の推測は、秘密の値の形式の下限で防ぐ。利用者のパスワードの推測は、参考実装がパスワードの試行回数を制限して防ぐ。試行回数の制限は生成物の外側の処理であり、モデルには含まれない。モデルに推測の確率も無いため、確認する不変条件は無い。",
  ),
  unaddressed(
    rq.rfcCredentialProbability,
    "制約と不変条件",
    "認可コードとアクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。モデルに確率が無いため、制約も不変条件も無い。",
  ),
  unaddressed(
    rq.rfcAccessTokenUnguessable,
    "制約と不変条件",
    "アクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。攻撃者のアクションは、知っている値だけを使い、推測は扱わない。",
  ),
  unaddressed(
    rq.bearerUnguessable,
    "制約と不変条件",
    "アクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。攻撃者のアクションは、知っている値だけを使い、推測は扱わない。",
  ),
  unaddressed(
    rq.rfcAccessTokenConfidential,
    "不変条件",
    "保存する状態に平文のアクセストークンが現れないことは、モデル検査の前の静的検査で確認し、現れたら生成を失敗させる。通信の経路はモデルに無い。",
  ),
  unaddressed(
    rq.coreUserInfoMethods,
    "制約と不変条件",
    "HTTP のメソッドはモデルに無い。GET と POST を受け付けることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.coreUserInfoBearer,
    "制約と不変条件",
    "HTTP のヘッダーはモデルに無い。Bearer のアクセストークンを読み取ることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.coreUserInfoJson,
    "制約と不変条件",
    "応答の本文の形式はモデルに無い。application/json で返すことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.rfc8252SharedSecretPublic,
    "不変条件",
    "ネイティブクライアントの認証情報は、登録時の規則 (registrationFindings) で拒否する。モデル検査の不変条件では確認していない。",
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
    "署名は純粋関数の外側の要求である。モデルは ID Token の内容までを扱い、署名した文字列を持たないため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.coreIdTokenRs256,
    "制約と不変条件",
    "メタデータに載せる署名のアルゴリズムは RS256 とする (signingAlgorithms)。実際の署名は純粋関数の外側の要求であるため、署名の方法についての制約も不変条件も無い。署名を公開鍵で検証することは確認していない。外側の層は未実装で、DSL から設計し直す。",
  ),
  unaddressed(
    rq.rfcParameterEmpty,
    "不変条件",
    "response_type と scope は、空の値を無いものとして扱う (parameterError)。client_id と redirect_uri は、空の値を除いた後に値が無ければ、readDestination がリダイレクトしない失敗にする。client_id と redirect_uri を含むパラメーターの空の値を規則に渡す前に除くことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。パラメーター全体について空の値を検査する不変条件は無い。",
  ),
  unaddressed(
    rq.coreTokenResponseIdToken,
    "制約と不変条件",
    "ID Token の内容は交換の規則が必ず作り、トークンに持たせる。署名した文字列を id_token として応答に含めることは、HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.coreAuthorizationGetPost,
    "制約と不変条件",
    "HTTP のメソッドはモデルに無い。GET と POST を受け付けることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.rfcRedirectQueryRetained,
    "制約と不変条件",
    "規則は、登録と一致した redirect_uri をそのまま宛先として返す。応答のパラメーターをクエリに加える処理は HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.discoveryAuthorizationHttps,
    "不変条件",
    "設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。",
  ),
  unaddressed(
    rq.discoveryTokenHttps,
    "不変条件",
    "設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。",
  ),
  unaddressed(
    rq.discoveryUserInfoHttps,
    "不変条件",
    "設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。",
  ),
  unaddressed(
    rq.discoveryJwksHttps,
    "不変条件",
    "設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。",
  ),
  unaddressed(
    rq.discoveryJwksNoPrivate,
    "制約と不変条件",
    "鍵は純粋関数の外側に置くため、モデルに無い。公開する JWK Set の内容は確認していない。外側の層は未実装で、DSL から設計し直す。",
  ),
  unaddressed(
    rq.discoveryJson,
    "制約と不変条件",
    "メタデータの内容は規則 (providerMetadata) が決める。JSON への書き出しと Content-Type は HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。",
  ),
  unaddressed(
    rq.discoverySuccess,
    "不変条件",
    "状態コードは定数 successStatus が決める。値は定数で状態に依存しないため、不変条件は無い。応答がこの定数を使うことと、application/json の本文を返すことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、確認していない。JSON オブジェクトのメンバーについての部分も、確認していない。",
  ),
  unaddressed(
    rq.rfc9207IssUrl,
    "不変条件",
    "設定の規則 (issuerAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。",
  ),
] as const;
