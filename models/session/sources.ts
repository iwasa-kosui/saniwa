import { design, spec } from "../../src/dsl/core.ts";

export const coreRequestValidation = spec("OpenID Connect Core 1.0", "3.1.2.2", "MUST", "認可リクエストを検証し、不正なら拒否する");
export const corePromptDisplay = spec("OpenID Connect Core 1.0", "3.1.2.1", "SHOULD", "prompt の値に応じて login / consent / select_account の画面を表示する");
export const corePromptNone = spec("OpenID Connect Core 1.0", "3.1.2.1", "MUST", "prompt=none では画面を表示せず、実行できなければエラーを返す");
export const coreNoneCombination = spec("OpenID Connect Core 1.0", "3.1.2.1", "強さの語なし", "prompt=none と他の値の併用はエラーとする");
export const coreErrors = spec("OpenID Connect Core 1.0", "3.1.2.6", "強さの語なし", "login_required / account_selection_required / consent_required などのエラーコード");
export const coreMaxAge = spec("OpenID Connect Core 1.0", "3.1.2.1", "MUST", "max_age を超えた認証は再認証を試みる");
export const coreHint = spec("OpenID Connect Core 1.0", "3.1.2.1", "MUST", "id_token_hint の利用者が認証済みでなければ login_required などのエラーを返す。Core 1.0 errata set 2 で MUST になった。errata set 1 までは SHOULD だった");
export const coreHintSubject = spec("OpenID Connect Core 1.0", "3.1.2.2", "MUST", "id_token_hint または sub の要求で指定された利用者と異なる利用者のトークンを返さない");
export const corePromptLogin = spec("OpenID Connect Core 1.0", "3.1.2.3", "MUST", "prompt=login のときは、認証済みでも再認証する");
export const corePromptNoneError = spec("OpenID Connect Core 1.0", "3.1.2.3", "MUST", "prompt=none のとき、利用者が認証済みでなければエラーを返し、利用者に操作を求めない");
export const coreTokenValidation = spec("OpenID Connect Core 1.0", "3.1.3.2", "MUST", "トークンリクエストを検証する");
export const registrationCreate = spec("Initiating User Registration via OpenID Connect 1.0", "4", "MAY", "クライアントが prompt=create を指定してよいという文である。OP が登録の画面を表示することに強さの語は無い");
export const rfcRedirectError = spec("RFC 6749", "4.1.2.1", "MUST", "redirect_uri か client_id が不正なときは、利用者をリダイレクトしない");
export const rfcErrorCodes = spec("RFC 6749", "4.1.2.1", "MUST", "invalid_request と access_denied のエラーを返す");
export const rfcCodeReuse = spec("RFC 6749", "4.1.2", "MUST", "使用済みの認可コードの再提示を拒否する");
export const rfcCodeRevoke = spec("RFC 6749", "4.1.2", "SHOULD", "再提示されたコードから発行済みのトークンを失効させる");
export const rfcExchange = spec("RFC 6749", "4.1.3", "MUST", "コード交換の client_id は、コード発行時の値と一致する。redirect_uri の一致は、認可リクエストに含まれていた場合に求められる");
export const rfcRedirectFragment = spec("RFC 6749", "3.1.2", "MUST", "リダイレクトエンドポイントの URI にフラグメントを含めない");
export const rfcRedirectTls = spec("RFC 6749", "3.1.2.1", "SHOULD", "response type が code か token のとき、または機微な認証情報が開かれたネットワーク上を送られるとき、リダイレクトエンドポイントに TLS の利用を求める。規格は https 以外のスキームを禁じていない");
export const pkceBinding = spec("RFC 7636", "4.4", "MUST", "code_challenge を認可コードに紐づけて保持する");
export const pkceVerify = spec("RFC 7636", "4.6", "MUST", "code_verifier から code_challenge を計算して照合し、一致しなければ invalid_grant を返す");
export const pkceS256 = spec("RFC 7636", "4.2", "強さの語なし", "S256 は code_challenge = BASE64URL(SHA256(ASCII(code_verifier)))");
export const pkceVerifierFormat = spec("RFC 7636", "4.1", "強さの語なし", "code_verifier は43から128文字の unreserved 文字である");
export const designOrder = design("操作順序", "操作の順序は create、select_account、login、consent とする。確認した節（Core 3.1.2.1 から 3.1.2.3 と prompt=create の仕様）に順序の規定が見当たらないため、saniwa が決めた");
export const designRedirectHttps = design("リダイレクトのスキーム", "リダイレクトエンドポイントの URI には https だけを許す。RFC 6749 3.1.2.1 は TLS の利用を求めるが https 以外のスキームを禁じていないため、saniwa が決めた");
export const designCreateConflict = design("create併用", "create と他の値の併用は規格では非推奨にとどまるが、saniwa は invalid_request で拒否する");
export const designBrowser = design("開始元ブラウザ", "操作はリクエストを開始したブラウザからだけ受け付ける");
export const rfc9700RedirectExact = spec("RFC 9700", "2.1", "MUST", "redirect_uri は登録値と文字列として完全一致したときだけ受理する。正規化も前方一致も行わない。ネイティブアプリの localhost のポート番号だけは規格上の例外だが、このモデルでは扱わない");
export const coreMaxAgeZero = spec("OpenID Connect Core 1.0", "3.1.2.1", "強さの語なし", "max_age=0 は prompt=login と同等である。原文がそう述べている");
export const designCreateAuth = design("登録は認証", "create は登録したアカウントでログインした状態にする。登録は認証を兼ねるが、同意は別に必要とする");
export const designSelectRequired = design("選択必須", "ログイン済みが複数あり対象が決まらないとき、prompt が無くても選択を必須とする");
export const designConsentRequired = design("同意必須", "同意が無ければ prompt が無くても同意を必須とする");

export const designMaxAgeReauth = design("max_age再認証", "そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた");

export const designLogout = design("途中のログアウト", "操作の途中でログアウトされたら発行せず、再認証が必要な状態に戻る");
