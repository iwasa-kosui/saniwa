# session: 規格の要求と制約の対応

- 形式: saniwa-trace/3
- ハッシュ: sha256:cbfbec81cc85eac4294e5d61021537ab9827a32138674bafee638d776d5e0606
- 要求 157 件、設計判断 58 件、制約 156 件、不変条件 25 件、変異 33 件
- 引用は、原文を取得して照合した結果を quoteVerified に記録している

## 要求

### OpenID Connect Core 1.0

- 識別子: oidc-core
- 版: errata set 2 (2023-12-15)
- URL: https://openid.net/specs/openid-connect-core-1_0.html
- 強さの語の解釈の宣言: 節 1.1 https://openid.net/specs/openid-connect-core-1_0.html#rnc
  - 引用: in this document are to be interpreted as described in RFC 2119 (原文を取得して照合した)

#### oidc-core/auth-request/error-response: 検証で誤りを見つけたらエラー応答を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: 検証中にエラーを検出したとき
- 節: 3.1.2.2 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation
- 引用: If the Authorization Server encounters any error, it MUST return an error response (原文を取得して照合した)
- 適用する制約:
  - session/prompt/create-alone create を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、prompt の値の併用だけを扱う。
  - session/prompt/none-alone none を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、prompt の値の併用だけを扱う。
  - session/start/prompt-rejected prompt を分解できなければ、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、理解できない prompt の値だけを扱う。
- 確認する不変条件:
  - session/invariant/conflict-rejected none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない [conflictRejected]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、prompt の値の併用だけを扱う。
- 検出する変異:
  - acceptConflict: none や create と他の値の併用を拒否しない (不変条件 conflictRejected)

#### oidc-core/auth-request/sub-other-user: 別の利用者のトークンを返さない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: sub を指定した要求。別の利用者に有効なセッションがあっても適用 (原文は「even if they have an active session」と読める。この句は取得結果から)
- 節: 3.1.2.2 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation
- 引用: The Authorization Server MUST NOT reply with an ID Token or Access Token for a different user (原文を取得して照合した)
- 適用する制約:
  - session/hint/subject-mismatch id_token_hint の利用者と異なるアカウントには肯定応答を返さない [条件、関数 hintMismatch]。要求の一部だけを適用する。理由: sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。
- 確認する不変条件:
  - session/invariant/hint-honored id_token_hint と異なるアカウントにコードを発行しない [hintHonored]。要求の一部だけを適用する。理由: sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。
- 検出する変異:
  - ignoreHint: id_token_hint と異なるアカウントを拒否しない (不変条件 hintHonored)

#### oidc-core/auth-request/sub-positive-only: sub が指す利用者のときだけ肯定応答を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: ID Token に対して sub が特定の値で要求されたとき
- 節: 3.1.2.2 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation
- 引用: the Authorization Server MUST only send a positive response if the End-User identified by that sub value (原文を取得して照合した)
- 適用する制約:
  - session/hint/subject-mismatch id_token_hint の利用者と異なるアカウントには肯定応答を返さない [条件、関数 hintMismatch]。要求の一部だけを適用する。理由: sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。
- 確認する不変条件:
  - session/invariant/hint-honored id_token_hint と異なるアカウントにコードを発行しない [hintHonored]。要求の一部だけを適用する。理由: sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。
- 検出する変異:
  - ignoreHint: id_token_hint と異なるアカウントを拒否しない (不変条件 hintHonored)

#### oidc-core/auth-request/validate: 認可リクエストを検証する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可リクエストを受け取ったとき
- 節: 3.1.2.2 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation
- 引用: The Authorization Server MUST validate the request received as follows: (原文を取得して照合した)
- 適用する制約:
  - session/destination/known-client client_id が登録済みでなければ、リダイレクトしない [条件、関数 checkDestination]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。
  - session/start/destination-rejected 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### oidc-core/authenticate/attempt-cases: 未認証か prompt=login のとき認証を試みる

- 強さ: MUST (必須)
- 主体: OP
- 条件: リスト項目の場合 (利用者が未認証、または prompt=login)
- 節: 3.1.2.3 https://openid.net/specs/openid-connect-core-1_0.html#Authenticates
- 引用: The Authorization Server MUST attempt to Authenticate the End-User in the following cases (原文を取得して照合した)
- 適用する制約:
  - session/authentication/target-not-logged-in 対象アカウントがログインしていなければ、認証を試みる [条件、関数 sessionMissing]。要求の一部だけを適用する。理由: 利用者が未認証の場合だけを扱う。prompt=login の場合は別の制約が扱う。
- 確認する不変条件:
  - session/invariant/session-at-issuance 発行時点で、対象アカウントが開始元のブラウザにログインしている [sessionAtIssuance]。要求の一部だけを適用する。理由: 利用者が未認証の場合だけを扱う。prompt=login の場合は別の不変条件が扱う。
- 検出する変異:
  - ignoreLogout: 対象アカウントがログインしていなくても発行する (不変条件 sessionAtIssuance)

#### oidc-core/authenticate/prompt-login-always: prompt=login は認証済みでも再認証する

- 強さ: MUST (必須)
- 主体: OP
- 条件: prompt=login
- 節: 3.1.2.3 https://openid.net/specs/openid-connect-core-1_0.html#Authenticates
- 引用: the Authorization Server MUST reauthenticate the End-User even if the End-User is already authenticated (原文を取得して照合した)
- 適用する制約:
  - session/prompt-login/pending prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める [条件、関数 promptedLogin]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/login-prompt-honored prompt=login のとき、そのリクエスト内の認証なしにコードを発行しない [loginPromptHonored]。要求どおりに適用する
- 検出する変異:
  - skipLoginPrompt: prompt=login でもリクエスト内の認証を求めない (不変条件 loginPromptHonored)

#### oidc-core/authenticate/prompt-none-error: prompt=none で認証できなければエラーを返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: prompt=none
- 節: 3.1.2.3 https://openid.net/specs/openid-connect-core-1_0.html#Authenticates
- 引用: MUST return an error if an End-User is not already Authenticated or could not be silently Authenticated (原文を取得して照合した)
- 適用する制約:
  - session/error-code/login-required prompt=none で認証が必要なときは login_required を返す [条件、関数 errorFor]。要求どおりに適用する
  - session/prompt-none/no-waiting prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する [条件、関数 authorize]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/none-never-pending prompt=none のリクエストは操作待ちにならず、失敗するときは操作の取り消しではなくエラーコードを返す [nonePendingNever]。要求の一部だけを適用する。理由: 失敗するときに、利用者の取り消しの access_denied ではなくエラーコードを返すことまでを確認する。操作が必要だったリクエストが失敗になることは、確認しない。
- 検出する変異:
  - pendingForNone: prompt=none でも操作が必要なら操作待ちにする (不変条件 nonePendingNever)

#### oidc-core/authenticate/prompt-none-no-interaction: prompt=none では利用者と対話しない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: リスト項目の場合 (prompt=none)
- 節: 3.1.2.3 https://openid.net/specs/openid-connect-core-1_0.html#Authenticates
- 引用: The Authorization Server MUST NOT interact with the End-User in the following case: (原文を取得して照合した)
- 適用する制約:
  - session/prompt-none/no-waiting prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する [条件、関数 authorize]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/none-never-pending prompt=none のリクエストは操作待ちにならず、失敗するときは操作の取り消しではなくエラーコードを返す [nonePendingNever]。要求どおりに適用する
- 検出する変異:
  - pendingForNone: prompt=none でも操作が必要なら操作待ちにする (不変条件 nonePendingNever)

#### oidc-core/client-auth/client-secret-basic: client_secret_basic の認証

- 強さ: 語なし (記述)
- 主体: RP
- 条件: client_secret_basic
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: Clients that have received a client_secret value from the Authorization Server authenticate with the Authorization Server (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/presented-method-registered-form 提示された認証方法を、同じ名前の登録の認証方法に対応づける [match 全体、関数 registeredFor]。要求の一部だけを適用する。理由: client_secret_basic を提示する方法として扱うことだけを扱う。
  - session/client-auth/verify-secret 提示された client_secret を、登録済みの秘密と、比較の時間から値を推測されない方法で照合する [外部の計算、外部関数 verifyClientSecret]。外部関数の契約により担保する (条項 secret-match)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: client_secret_basic の認証のうち、client_secret の照合だけを外部関数が担う。Authorization ヘッダーの組み立てと分解は、外部関数の外にある。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/client-secret-jwt: client_secret_jwt の認証

- 強さ: 語なし (記述)
- 主体: RP
- 条件: client_secret_jwt
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: Clients that have received a client_secret value from the Authorization Server create a JWT using an HMAC SHA algorithm (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/presented-method-registered-form 提示された認証方法を、同じ名前の登録の認証方法に対応づける [match 全体、関数 registeredFor]。要求の一部だけを適用する。理由: client_secret_jwt を提示する方法として扱うことだけを扱う。
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-signature、assertion-method)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: client_secret_jwt の認証のうち、登録済みの client_secret を鍵にした HMAC SHA の署名の検証を、外部関数が担う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/client-secret-post: client_secret_post の認証

- 強さ: 語なし (記述)
- 主体: RP
- 条件: client_secret_post
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: Clients that have received a client_secret value from the Authorization Server, authenticate with the Authorization Server (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/presented-method-registered-form 提示された認証方法を、同じ名前の登録の認証方法に対応づける [match 全体、関数 registeredFor]。要求の一部だけを適用する。理由: client_secret_post を提示する方法として扱うことだけを扱う。
  - session/client-auth/verify-secret 提示された client_secret を、登録済みの秘密と、比較の時間から値を推測されない方法で照合する [外部の計算、外部関数 verifyClientSecret]。外部関数の契約により担保する (条項 secret-match)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: client_secret_post の認証のうち、client_secret の照合だけを外部関数が担う。リクエストボディの分解は、外部関数の外にある。
  - session/registration/client-secret-post-warned 認証方法に client_secret_post を選ばない。推奨されないが許す [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: client_secret_post を認証方法として定めることだけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/default-basic: 認証方法を登録していなければ client_secret_basic とする

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: クライアントが認証方法を登録していないとき
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: If no method is registered, the default method is client_secret_basic. (原文を取得して照合した)
- 適用する制約:
  - session/registration/auth-method-default 認証方法が省略されていれば client_secret_basic とする [分岐の腕、関数 effectiveAuthMethod]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/jwt-aud: JWT の aud は認可サーバーを識別する

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: client_secret_jwt または private_key_jwt の JWT
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: REQUIRED. Audience. The aud (audience) Claim. Value that identifies the Authorization Server (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-audience)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: aud が認可サーバーを識別することの検証を、外部関数が担う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/jwt-aud-token-endpoint: JWT の aud はトークンエンドポイントの URL にする

- 強さ: SHOULD (推奨)
- 主体: RP
- 条件: client_secret_jwt または private_key_jwt の JWT の aud
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: The Audience SHOULD be the URL of the Authorization Server's Token Endpoint. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-audience)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: aud がトークンエンドポイントの URL を含むことを、SHOULD ではなく必須として、外部関数が検証する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/jwt-claims: 認証の JWT は必須のクレームを含む

- 強さ: MUST (必須)
- 主体: RP
- 条件: client_secret_jwt または private_key_jwt の JWT を作るとき
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: The JWT MUST contain the following REQUIRED Claim Values and MAY contain the following OPTIONAL Claim Values: (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-required-claims)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: 必須のクレーム (iss、sub、aud、jti、exp) が揃わない JWT の拒否を、外部関数が担う。必須でないクレームは扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/jwt-exp: JWT の exp 以降は受け付けない

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: client_secret_jwt または private_key_jwt の JWT
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: REQUIRED. Expiration time on or after which the JWT MUST NOT be accepted for processing. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-expiry)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: exp 以降の JWT を受け付けないことを、外部関数が担う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/jwt-iss: JWT の iss はクライアントの client_id

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: client_secret_jwt または private_key_jwt の JWT
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: REQUIRED. Issuer. This MUST contain the client_id of the OAuth Client. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-client)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: iss が client_id と等しいことの検証を、外部関数が担う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/jwt-jti: JWT の jti はトークンの再使用を防ぐ識別子

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: client_secret_jwt または private_key_jwt の JWT
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: REQUIRED. JWT ID. A unique identifier for the token, which can be used to prevent reuse of the token. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-jti-present、assertion-jti-unused)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: jti の存在と、再使用の検出を、外部関数が担う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/jwt-sub: JWT の sub はクライアントの client_id

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: client_secret_jwt または private_key_jwt の JWT
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: REQUIRED. Subject. This MUST contain the client_id of the OAuth Client. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-client)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: sub が client_id と等しいことの検証を、外部関数が担う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/none: none (トークンエンドポイントで認証しない)

- 強さ: 語なし (記述)
- 主体: RP
- 条件: none
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: The Client does not authenticate itself at the Token Endpoint, either because it uses only the Implicit Flow (原文を取得して照合した)
- 適用する制約:
  - session/registration/public-client-no-authentication 公開クライアントのトークンエンドポイントの認証方法は none である [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: 認証方法 none の定義のうち、トークンエンドポイントで認証しないことだけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/private-key-jwt: private_key_jwt の認証

- 強さ: 語なし (記述)
- 主体: RP
- 条件: private_key_jwt
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html
- 引用: Clients that have registered a public key sign a JWT using that key. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/presented-method-registered-form 提示された認証方法を、同じ名前の登録の認証方法に対応づける [match 全体、関数 registeredFor]。要求の一部だけを適用する。理由: private_key_jwt を提示する方法として扱うことだけを扱う。
  - session/client-auth/verify-assertion クライアント認証の JWT の署名と必須のクレームと有効期限を検証し、jti の再使用を検出する [外部の計算、外部関数 verifyClientAssertion]。外部関数の契約により担保する (条項 assertion-signature、assertion-method)。照合の正しさはモデル検査の対象外で、契約とテストベクターが担う。理由: private_key_jwt の認証のうち、登録済みの公開鍵による署名の検証を、外部関数が担う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/error-code/account-selection-multiple-accounts: 利用者が複数のアカウントで認証済みのことがある

- 強さ: MAY (任意)
- 主体: 利用者
- 条件: account_selection_required の定義
- 節: 3.1.2.6 https://openid.net/specs/openid-connect-core-1_0.html#AuthError
- 引用: The End-User MAY be authenticated at the Authorization Server with different associated accounts, but the (原文を取得して照合した)
- 適用する制約:
  - session/prompt-select-account/ambiguous-target 候補が複数で対象が決まらないなら、prompt が無くても選択を求める [条件、関数 needsSelect]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/error-code/account-selection-required: 利用者はアカウントを選択する必要がある

- 強さ: REQUIRED (必須)
- 主体: 利用者
- 条件: account_selection_required の定義
- 節: 3.1.2.6 https://openid.net/specs/openid-connect-core-1_0.html#AuthError
- 引用: The End-User is REQUIRED to select a session at the Authorization Server (原文を取得して照合した)
- 適用する制約:
  - session/error-code/account-selection-required prompt=none で選択が必要なときは account_selection_required を返す [条件、関数 errorFor]。要求どおりに適用する
  - session/prompt-select-account/ambiguous-target 候補が複数で対象が決まらないなら、prompt が無くても選択を求める [条件、関数 needsSelect]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/error-code/none-may-return: prompt=none で完了できないときにエラーコードを返してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: prompt=none で、画面表示なしには完了できないとき。interaction_required、login_required、account_selection_required、consent_required の各定義に同じ文がある
- 節: 3.1.2.6 https://openid.net/specs/openid-connect-core-1_0.html#AuthError
- 引用: This error MAY be returned when the prompt parameter value in the Authentication Request is none (原文を取得して照合した)
- 適用する制約:
  - session/error-code/account-selection-required prompt=none で選択が必要なときは account_selection_required を返す [条件、関数 errorFor]。要求どおりに適用する
  - session/error-code/consent-required prompt=none で同意が必要なときは consent_required を返す [条件、関数 errorFor]。要求どおりに適用する
  - session/error-code/login-required prompt=none で認証が必要なときは login_required を返す [条件、関数 errorFor]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/id-token-hint/error-if-other-user: id_token_hint の利用者でなければエラーを返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: id_token_hint の利用者が、すでにログイン済みでも、このリクエストでログインしたのでもないとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: then the Authorization Server returns a positive response; otherwise, it MUST return an error, such as login_required. (原文を取得して照合した)
- 適用する制約:
  - session/hint/subject-mismatch id_token_hint の利用者と異なるアカウントには肯定応答を返さない [条件、関数 hintMismatch]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/hint-honored id_token_hint と異なるアカウントにコードを発行しない [hintHonored]。要求どおりに適用する
- 検出する変異:
  - ignoreHint: id_token_hint と異なるアカウントを拒否しない (不変条件 hintHonored)

#### oidc-core/max-age/auth-time-claim: max_age を使うとき ID Token に auth_time を含める

- 強さ: MUST (必須)
- 主体: OP
- 条件: max_age を使うとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: When max_age is used, the ID Token returned MUST include an auth_time Claim Value (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: ID Token を生成しないため、auth_time が含まれることを確認する不変条件は無い。認可コードに認証時刻を記録することまでを扱う。
- 適用する制約:
  - session/auth-time/recorded 最後の認証の時刻を認可コードに記録する [条件、関数 authTimeOf]。要求の一部だけを適用する。理由: 認可コードに認証時刻を記録するだけで、ID Token の auth_time は生成しない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/max-age/reauthenticate: max_age を超えたら再認証を試みる

- 強さ: MUST (必須)
- 主体: OP
- 条件: max_age を指定され、前回の能動的な認証からの経過時間がその値を超えるとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: If the elapsed time is greater than this value, the OP MUST attempt to actively re-authenticate the End-User (原文を取得して照合した)
- 適用する制約:
  - session/max-age/expired 最後の認証からの経過時間が max_age を超えたら、再認証を試みる [条件、関数 expiredAuth]。要求どおりに適用する
  - session/max-age/has-authentication アカウントの最後の認証の記録がある [条件、関数 expiredAuth]。要求の一部だけを適用する。理由: 経過時間を測れる認証の記録があるときだけを扱う。
- 確認する不変条件:
  - session/invariant/max-age-honored 発行時点の認証からの経過時間が max_age を超えないか、そのリクエスト内で対象アカウントが認証した [maxAgeHonored]。要求どおりに適用する
- 検出する変異:
  - skipMaxAge: max_age の超過を判定しない (不変条件 maxAgeHonored)

#### oidc-core/max-age/zero-is-login: max_age=0 は prompt=login と同等

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: max_age=0
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: Note that max_age=0 is equivalent to prompt=login (原文を取得して照合した)
- 適用する制約:
  - session/max-age/zero-is-login max_age=0 を prompt=login と同じ扱いにする [条件、関数 effectivePrompts]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/max-age-zero-authenticated max_age=0 のとき、そのリクエスト内の認証なしにコードを発行しない [maxAgeZeroAuthenticated]。要求どおりに適用する
- 検出する変異:
  - maxAgeZeroIgnored: max_age=0 を prompt=login と同じ扱いにしない (不変条件 maxAgeZeroAuthenticated)

#### oidc-core/prompt-consent/ask: prompt=consent で同意を求める

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: prompt=consent
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: The Authorization Server SHOULD prompt the End-User for consent before returning information to the Client. (原文を取得して照合した)
- 適用する制約:
  - session/prompt-consent/pending prompt=consent のリクエスト内の同意が未実施なら、同意を求める [条件、関数 consentPrompted]。要求より厳しくする。理由: SHOULD を必ず適用する。
  - session/prompt/value-consent consent を prompt=consent として解釈する [条件、関数 promptOfToken]。要求の一部だけを適用する。理由: prompt の値の文字列を列挙値に変換するだけで、その値に対する動作は別の制約が扱う。
- 確認する不変条件:
  - session/invariant/consent-prompt-honored prompt=consent のとき、そのリクエスト内の同意なしにコードを発行しない [consentPromptHonored]。要求より厳しくする。理由: SHOULD を必ず適用する。
- 検出する変異:
  - skipConsentPrompt: prompt=consent でもリクエスト内の同意を求めない (不変条件 consentPromptHonored)

#### oidc-core/prompt-consent/error-if-cannot: 同意を得られなければエラーを返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: prompt=consent で同意を得られないとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: If it cannot obtain consent, it MUST return an error, typically consent_required. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 同意を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=consent は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。
- 適用する制約:
  - session/cancel/access-denied 利用者が取り消したら、access_denied で失敗にする [分岐の腕、関数 cancelRequest]。要求の一部だけを適用する。理由: 利用者が操作を取り消した場合だけを扱う。規格は login_required などを typically と例示するだけで特定のコードを義務づけないため、取り消しには access_denied を返す。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/prompt-login/ask: prompt=login で再認証を求める

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: prompt=login
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: The Authorization Server SHOULD prompt the End-User for reauthentication (原文を取得して照合した)
- 適用する制約:
  - session/prompt-login/pending prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める [条件、関数 promptedLogin]。要求より厳しくする。理由: SHOULD を必ず適用する。
  - session/prompt/value-login login を prompt=login として解釈する [条件、関数 promptOfToken]。要求の一部だけを適用する。理由: prompt の値の文字列を列挙値に変換するだけで、その値に対する動作は別の制約が扱う。
- 確認する不変条件:
  - session/invariant/login-prompt-honored prompt=login のとき、そのリクエスト内の認証なしにコードを発行しない [loginPromptHonored]。要求より厳しくする。理由: SHOULD を必ず適用する。
- 検出する変異:
  - skipLoginPrompt: prompt=login でもリクエスト内の認証を求めない (不変条件 loginPromptHonored)

#### oidc-core/prompt-login/error-if-cannot: 再認証できなければエラーを返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: prompt=login で再認証できないとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: If it cannot reauthenticate the End-User, it MUST return an error, typically login_required (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 再認証できない場合のうち、利用者の取り消しは access_denied で失敗にし (cancelRequest)、id_token_hint と異なるアカウントでのログインは login_required で失敗にする (hintMismatch と settle)。prompt=login は prompt=none と併用できず、この併用は invalid_request で拒否する。これらの失敗を確認する不変条件は無く、到達確認 (reachCancelled、reachHintMismatch、reachConflictRejected) で到達できることだけを確認する。
- 適用する制約:
  - session/cancel/access-denied 利用者が取り消したら、access_denied で失敗にする [分岐の腕、関数 cancelRequest]。要求の一部だけを適用する。理由: 利用者が操作を取り消した場合だけを扱う。規格は login_required などを typically と例示するだけで特定のコードを義務づけないため、取り消しには access_denied を返す。
  - session/hint/subject-mismatch id_token_hint の利用者と異なるアカウントには肯定応答を返さない [条件、関数 hintMismatch]。要求の一部だけを適用する。理由: id_token_hint の利用者でログインできず、別のアカウントでログインした場合だけを扱う。利用者が操作を取り消した場合は、取り消しの処理が扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/prompt-none/combination-error: none と他の値を併用したらエラーにする

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: prompt に none と他の値を併用したとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: If this parameter contains none with any other value, an error is returned (原文を取得して照合した)
- 適用する制約:
  - session/prompt/none-alone none を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/conflict-rejected none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない [conflictRejected]。要求どおりに適用する
- 検出する変異:
  - acceptConflict: none や create と他の値の併用を拒否しない (不変条件 conflictRejected)

#### oidc-core/prompt-none/error-sentence: prompt=none で未認証ならエラーを返す (受動態の記述)

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: prompt=none
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: An error is returned if an End-User is not already authenticated or the Client does not have pre-configured (原文を取得して照合した)
- 適用する制約:
  - session/prompt-none/no-waiting prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する [条件、関数 authorize]。要求の一部だけを適用する。理由: 利用者が未認証の場合と、同意が無い場合にエラーを返す。クライアントに事前設定された同意が無い場合と、その他の処理の条件は扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/prompt-none/no-ui: prompt=none では認証と同意の画面を表示しない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: prompt=none
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: The Authorization Server MUST NOT display any authentication or consent user interface pages (原文を取得して照合した)
- 適用する制約:
  - session/prompt-none/no-waiting prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する [条件、関数 authorize]。要求どおりに適用する
  - session/prompt/value-none none を prompt=none として解釈する [条件、関数 promptOfToken]。要求の一部だけを適用する。理由: prompt の値の文字列を列挙値に変換するだけで、その値に対する動作は別の制約が扱う。
- 確認する不変条件:
  - session/invariant/none-never-pending prompt=none のリクエストは操作待ちにならず、失敗するときは操作の取り消しではなくエラーコードを返す [nonePendingNever]。要求どおりに適用する
- 検出する変異:
  - pendingForNone: prompt=none でも操作が必要なら操作待ちにする (不変条件 nonePendingNever)

#### oidc-core/prompt-select-account/ask: prompt=select_account でアカウントの選択を求める

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: prompt=select_account
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: The Authorization Server SHOULD prompt the End-User to select a user account. (原文を取得して照合した)
- 適用する制約:
  - session/prompt-select-account/pending prompt=select_account のリクエスト内の選択が未実施で、ログイン済みのアカウントがあるなら、選択を求める [条件、関数 needsSelect]。要求より厳しくする。理由: SHOULD を必ず適用する。
  - session/prompt/value-select-account select_account を prompt=select_account として解釈する [条件、関数 promptOfToken]。要求の一部だけを適用する。理由: prompt の値の文字列を列挙値に変換するだけで、その値に対する動作は別の制約が扱う。
  - session/select-account/logged-in 選択できるのは、開始元のブラウザにログイン済みのアカウントだけである [条件、関数 selectAccount]。要求より厳しくする。理由: SHOULD を必ず適用し、選択できるアカウントを開始元のブラウザにログイン済みのものに限る。
- 確認する不変条件:
  - session/invariant/select-prompt-honored prompt=select_account のとき、そのリクエスト内の選択なしにコードを発行しない [selectPromptHonored]。要求より厳しくする。理由: SHOULD を必ず適用する。
- 検出する変異:
  - skipSelectPrompt: prompt=select_account でも選択を求めない。候補が複数のときだけ選択を求める (不変条件 selectPromptHonored)

#### oidc-core/prompt-select-account/error-if-cannot: アカウントの選択を得られなければエラーを返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: prompt=select_account で利用者がアカウントを選択しなかったとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: it MUST return an error, typically account_selection_required. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 選択を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=select_account は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。
- 適用する制約:
  - session/cancel/access-denied 利用者が取り消したら、access_denied で失敗にする [分岐の腕、関数 cancelRequest]。要求の一部だけを適用する。理由: 利用者が操作を取り消した場合だけを扱う。規格は login_required などを typically と例示するだけで特定のコードを義務づけないため、取り消しには access_denied を返す。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/prompt/unknown-value: 理解できない prompt の値はエラーか無視にする

- 強さ: MAY (任意)
- 主体: OP
- 条件: 未定義の prompt 値を受け取ったとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: If an OP receives a prompt value outside the set defined above that it does not understand, it MAY return (原文を取得して照合した)
- 適用する制約:
  - session/prompt/unknown-value-rejected 理解できない prompt の値は、無視せずエラーにする [match 全体、関数 parsePrompt]。要求どおりに適用する
  - session/start/prompt-rejected prompt を分解できなければ、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/redirect-uri/alternate-scheme: redirect_uri は、ネイティブアプリへのコールバックなどの別のスキームを使ってよい

- 強さ: MAY (任意)
- 主体: 明示なし
- 条件: なし
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: The Redirection URI MAY use an alternate scheme, such as one that is intended to identify a callback into a native application. (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-scheme-has-period ネイティブクライアントの独自スキームは、ピリオドを含む [条件、関数 redirectUriFindings]。要求の一部だけを適用する。理由: ネイティブクライアントに独自スキームを許す点だけを扱う。
  - session/registration/web-no-custom-scheme web クライアントは独自スキームの redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: MAY を web クライアントには適用しない。独自スキームはネイティブクライアントにだけ許す。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/redirect-uri/exact-match: redirect_uri は登録値のいずれかと完全に一致させる

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: なし。文は『with the matching performed as described in Section 6.2.1 of [RFC3986] (Simple String Comparison)』と続くと見られる (この続きは未照合)
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: This URI MUST exactly match one of the Redirection URI values for the Client pre-registered at the OpenID Provider (原文を取得して照合した)
- 適用する制約:
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求どおりに適用する
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求どおりに適用する
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求どおりに適用する
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### oidc-core/redirect-uri/http-confidential: 機密クライアントは、OP が許せば http の redirect_uri を使ってよい

- 強さ: MAY (任意)
- 主体: 明示なし
- 条件: Client Type が confidential で、OP がこの場合の http Redirection URI を許可するとき (原文『provided the OP allows the use of http Redirection URIs in this case』)
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: it MAY use the http scheme, provided that the Client Type is confidential (原文を取得して照合した)
- 適用する制約:
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: MAY を適用せず、機密クライアントにも http を許さない。RFC 9700 に従う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/redirect-uri/https: 認可コードフローでは https スキームを使う

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: Authorization Code Flow (原文は「When using this flow」)
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: When using this flow, the Redirection URI SHOULD use the https scheme (原文を取得して照合した)
- 適用する制約:
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: SHOULD を例外なく適用し、web クライアントに https だけを許す。
- 確認する不変条件:
  - session/invariant/web-secure-scheme web のクライアントに、https 以外のスキーム (http と独自スキーム) の redirect_uri でコードを発行しない [webSecureScheme]。要求より厳しくする。理由: SHOULD を例外なく適用し、web クライアントに https だけを許す。
- 検出する変異:
  - registerWebHttp: 登録時の規則を通らない登録として、web のクライアントに http の redirect_uri が登録されている (不変条件 webSecureScheme)

#### oidc-core/redirect-uri/native-http: ネイティブアプリは localhost かループバックの IP リテラルで http を使ってよい

- 強さ: MAY (任意)
- 主体: RP
- 条件: クライアントがネイティブアプリのとき。ホスト名は localhost か IP の loopback リテラル 127.0.0.1、[::1]
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: Also, if the Client is a native application, it MAY use the http scheme with localhost (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/http-loopback redirect_uri のスキームが http で、ホストが、ループバックのホストである [条件、関数 isHttpLoopbackUri]。要求どおりに適用する
  - session/redirect-uri/loopback-hosts ループバックのホストは 127.0.0.1、[::1]、localhost とする [定数、定数 loopbackHosts]。要求どおりに適用する
  - session/registration/native-http-loopback-only ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る [条件、関数 redirectUriFindings]。要求の一部だけを適用する。理由: http を許すホストを、localhost と loopback の IP リテラルに限る点だけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/redirect-uri/required: 認可リクエストに redirect_uri を含める

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: 認可リクエストの redirect_uri パラメーター
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: REQUIRED. Redirection URI to which the response will be sent. (原文を取得して照合した)
- 適用しない。理由: RP が主体である。モデルの認可リクエストは redirect_uri を必ず持つ。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/token-request/client-auth: クライアント認証情報を発行されたクライアントを認証する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: クライアント認証情報を発行されたとき、または別のクライアント認証の方法を使うとき。リスト項目 (1 つ目)
- 強さが掛かる元の文 (saniwa の読み): oidc-core/token-request/validate。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The Authorization Server MUST validate the Token Request as follows:
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: Authenticate the Client if it was issued Client Credentials or if it uses another Client Authentication method (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/credential-verified 認証情報の照合に成功したときだけ、クライアントを認証済みとする。失敗したらクライアント認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求の一部だけを適用する。理由: クライアントを認証する判定を、外部関数の照合の結果を受け取って行う。照合そのものは、外部関数の契約が担保する。
- 確認する不変条件:
  - session/invariant/auth-failure-keeps-state コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない [authFailureKeepsState]。要求の一部だけを適用する。理由: 認証の失敗でコードとトークンの状態が変わらないことだけを扱う。
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求の一部だけを適用する。理由: 認証の成功を、外部関数の照合の結果に基づいて確認する。照合の正しさは、外部関数の契約が担保する。
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - failureConsumesCode: クライアント認証の失敗でも、コードを使用済みにする (不変条件 authFailureKeepsState)
  - failureRevokesTokens: クライアント認証の失敗でも、コードから発行したトークンを失効させる (不変条件 authFailureKeepsState)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

#### oidc-core/token-request/client-must-authenticate: 機密クライアントはトークンエンドポイントで認証する

- 強さ: MUST (必須)
- 主体: RP
- 条件: クライアントが Confidential Client のとき
- 節: 3.1.3.1 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequest
- 引用: If the Client is a Confidential Client, then it MUST authenticate to the Token Endpoint using the authentication method (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/method-matches-registration 提示した認証方法は、クライアントが登録した認証方法と一致する。一致しなければクライアント認証に失敗する (invalid_client) [条件、関数 presentedMatches]。要求の一部だけを適用する。理由: 機密クライアントが登録した方法で認証する義務を、認可サーバーが登録と異なる方法を拒否することで強制する。
  - session/registration/confidential-client-authenticates 機密クライアントのトークンエンドポイントの認証方法は none ではない [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: 機密クライアントに登録した方法での認証を求める要求に対し、登録で none を許さないことだけを扱う。認証の判定は authenticateClient が扱う。
- 確認する不変条件:
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求どおりに適用する
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

#### oidc-core/token-request/code-issued-to-client: 認可コードが認証されたクライアントに発行されたことを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: リスト項目 (2 つ目)
- 強さが掛かる元の文 (saniwa の読み): oidc-core/token-request/validate。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The Authorization Server MUST validate the Token Request as follows:
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: Ensure the Authorization Code was issued to the authenticated Client. (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match コードは、認証済みのクライアントに発行されたものである [条件、関数 clientMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: コードが発行された client_id との一致だけを扱う。認証されたクライアントへの発行かは confidentialAuthenticated が確認する。
- 検出する変異:
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### oidc-core/token-request/code-unused: 可能なら認可コードが以前に使われていないことを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: 可能な場合 (If possible)。リスト項目 (4 つ目)
- 強さが掛かる元の文 (saniwa の読み): oidc-core/token-request/validate。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The Authorization Server MUST validate the Token Request as follows:
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: If possible, verify that the Authorization Code has not been previously used. (原文を取得して照合した)
- 適用する制約:
  - session/code/replay-denied 使用済みの認可コードの再提示を拒否する [条件、関数 replayDetected]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/single-exchange 1つのコードの交換は最大1回成功する [singleExchange]。要求どおりに適用する
- 検出する変異:
  - allowCodeReuse: 使用済みコードの再提示を拒否しない (不変条件 singleExchange)

#### oidc-core/token-request/code-valid: 認可コードが有効であることを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: リスト項目 (3 つ目)
- 強さが掛かる元の文 (saniwa の読み): oidc-core/token-request/validate。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The Authorization Server MUST validate the Token Request as follows:
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: Verify that the Authorization Code is valid. (原文を取得して照合した)
- 適用する制約:
  - session/code/replay-denied 使用済みの認可コードの再提示を拒否する [条件、関数 replayDetected]。要求の一部だけを適用する。理由: 有効性のうち、使用済みでないことだけを扱う。
  - session/exchange/not-expired 有効期限を過ぎた認可コードは交換できない [条件、関数 notExpired]。要求の一部だけを適用する。理由: 有効性のうち、有効期限内であることだけを扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: 有効性のうち、有効期限内であることだけを扱う。
  - session/invariant/single-exchange 1つのコードの交換は最大1回成功する [singleExchange]。要求の一部だけを適用する。理由: 有効性のうち、使用済みでないことだけを扱う。
- 検出する変異:
  - allowCodeReuse: 使用済みコードの再提示を拒否しない (不変条件 singleExchange)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### oidc-core/token-request/oidc-request: 認可コードが OpenID Connect の認証リクエストに対して発行されたことを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: リスト項目 (6 つ目)
- 強さが掛かる元の文 (saniwa の読み): oidc-core/token-request/validate。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The Authorization Server MUST validate the Token Request as follows:
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: Verify that the Authorization Code used was issued in response to an OpenID Connect Authentication Request (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: モデルのコードは、認可リクエストが OpenID Connect の認証リクエストか OAuth 2.0 の認可リクエストかを区別しない。ID Token も生成しないため、OpenID Connect の認証リクエストに対して発行されたコードかを確認する制約も不変条件も無い。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/token-request/redirect-uri: redirect_uri が認可リクエストの値と同一であることを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: リスト項目 (5 つ目)
- 強さが掛かる元の文 (saniwa の読み): oidc-core/token-request/validate。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The Authorization Server MUST validate the Token Request as follows:
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: Ensure that the redirect_uri parameter value is identical to the redirect_uri parameter value (原文を取得して照合した)
- 適用する制約:
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### oidc-core/token-request/redirect-uri-omitted: redirect_uri が未指定のときはエラーにしても続行してもよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: redirect_uri が未指定で、登録された redirect_uri が 1 つだけのとき
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: the Authorization Server MAY return an error (since the Client should have included the parameter) (原文を取得して照合した)
- 適用しない。理由: MAY で、モデルの交換は redirect_uri を必ず持つため、未指定の場合を扱わない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/token-request/validate: トークンリクエストを検証する

- 強さ: MUST (必須)
- 主体: OP
- 条件: トークンリクエストを受け取ったとき
- 強さが掛かる項目: oidc-core/token-request/client-auth、oidc-core/token-request/code-issued-to-client、oidc-core/token-request/code-unused、oidc-core/token-request/code-valid、oidc-core/token-request/oidc-request、oidc-core/token-request/redirect-uri。この要求自体の検査は、各項目で行う
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: The Authorization Server MUST validate the Token Request as follows: (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

### OpenID Connect Dynamic Client Registration 1.0

- 識別子: oidc-dcr
- 版: errata set 2 (2023-12-15)
- URL: https://openid.net/specs/openid-connect-registration-1_0.html
- 強さの語の解釈の宣言: 節 1.1 https://openid.net/specs/openid-connect-registration-1_0.html#rnc
  - 引用: in this document are to be interpreted as described in RFC 2119 (原文を取得して照合した)

#### oidc-dcr/application-type/default-web: application_type を省略したときの既定は web とする

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: application_type が省略されたとき
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: The default, if omitted, is web. (原文を取得して照合した)
- 適用する制約:
  - session/registration/application-type-default application_type が省略されていれば web とする [分岐の腕、関数 effectiveApplicationType]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/application-type/native-extra-constraints: 認可サーバーはネイティブクライアントに追加の制約を課してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: Native Client
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: Authorization Servers MAY place additional constraints on Native Clients (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-scheme-has-period ネイティブクライアントの独自スキームは、ピリオドを含む [条件、関数 redirectUriFindings]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/application-type/native-schemes: ネイティブクライアントは独自スキームか http のループバックだけを登録する

- 強さ: MUST (必須)
- 主体: RP
- 条件: application_type が native のとき。loopback URL のホスト名は localhost か 127.0.0.1、[::1]
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: Native Clients MUST only register redirect_uris using custom URI schemes or loopback URLs using the http scheme (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/loopback-hosts ループバックのホストは 127.0.0.1、[::1]、localhost とする [定数、定数 loopbackHosts]。要求の一部だけを適用する。理由: loopback URL のホスト名だけを扱う。スキームは別の規則が扱う。
  - session/registration/native-http-loopback-only ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る [条件、関数 redirectUriFindings]。要求の一部だけを適用する。理由: http はループバックに限る点だけを扱う。https を許す点は設計判断による。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/application-type/reject-http: 認可サーバーは http の redirect_uri を拒否してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: Native Client の loopback の場合を除く (原文『other than the loopback case for Native Clients』)
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: Authorization Servers MAY reject Redirection URI values using the http scheme (原文を取得して照合した)
- 適用する制約:
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/application-type/verify-constraints: 認可サーバーは登録された redirect_uris がすべて制約に適合することを確認する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 登録された全 redirect_uris に対して。constraints は直前の application_type の制約
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: The Authorization Server MUST verify that all the registered redirect_uris conform to these constraints (原文を取得して照合した)
- 適用する制約:
  - session/registration/no-fragment redirect_uri はフラグメントを含まない [条件、関数 redirectUriFindings]。要求どおりに適用する
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ [match 全体、関数 redirectUriFindings]。要求の一部だけを適用する。理由: 登録する redirect_uri を判定できる形に解釈できることだけを扱う。
- 確認する不変条件:
  - session/invariant/web-secure-scheme web のクライアントに、https 以外のスキーム (http と独自スキーム) の redirect_uri でコードを発行しない [webSecureScheme]。要求の一部だけを適用する。理由: 登録済みの redirect_uri のうち、スキームの制約を確認する。
- 検出する変異:
  - registerWebHttp: 登録時の規則を通らない登録として、web のクライアントに http の redirect_uri が登録されている (不変条件 webSecureScheme)

#### oidc-dcr/application-type/web-https: Implicit Grant を使う web クライアントは https の redirect_uri だけを登録する

- 強さ: MUST (必須)
- 主体: RP
- 条件: application_type が web で、OAuth Implicit Grant を使うとき
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: Web Clients using the OAuth Implicit Grant Type MUST only register URLs using the https scheme as redirect_uris (原文を取得して照合した)
- 適用する制約:
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: Implicit Grant を使う web クライアントに限る要求を、すべての web クライアントに適用する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/application-type/web-no-localhost: Implicit Grant を使う web クライアントは localhost をホスト名に使わない

- 強さ: MUST NOT (必須)
- 主体: RP
- 条件: 同上 (Implicit Grant を使う web クライアント)
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: they MUST NOT use localhost as the hostname (原文を取得して照合した)
- 適用しない。理由: Implicit Grant を使う web クライアントに限る要求で、RP が主体である。モデルにグラント種別が無いため適用しない。web クライアントのホスト名の localhost は、設計判断により制限しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/redirect-uris/exact-match: 登録した redirect_uri は、認可リクエストの redirect_uri と完全に一致させる

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 各認可リクエスト。登録値のうち1つが一致する
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: registered Redirection URI values MUST exactly match the redirect_uri parameter value used in each Authorization Request (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求どおりに適用する
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)

#### oidc-dcr/redirect-uris/required: redirect_uris を登録する

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: redirect_uris メタデータ
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html#ClientMetadata
- 引用: REQUIRED. Array of Redirection URI values used by the Client (原文を取得して照合した)
- 適用する制約:
  - session/registration/redirect-uris-present redirect_uri を1つ以上登録する [条件、関数 registrationFindings]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/token-endpoint-auth-method/default-basic: 認証方法を省略すれば client_secret_basic とする

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: token_endpoint_auth_method が省略されたとき
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html
- 引用: If omitted, the default is client_secret_basic -- the HTTP Basic Authentication Scheme specified in Section 2.3.1 (原文を取得して照合した)
- 適用する制約:
  - session/registration/auth-method-default 認証方法が省略されていれば client_secret_basic とする [分岐の腕、関数 effectiveAuthMethod]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/token-endpoint-auth-method/extensions: 拡張が他の認証方法を定めてよい

- 強さ: MAY (任意)
- 主体: 明示なし
- 条件: token_endpoint_auth_method の選択肢
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html
- 引用: Other authentication methods MAY be defined by extensions. (原文を取得して照合した)
- 適用しない。理由: MAY で、拡張が他の認証方法を定めてよいという許可である。モデルの認証方法は5つに限る (設計判断 fiveAuthMethods)。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-dcr/token-endpoint-auth-method/optional: トークンエンドポイントのクライアント認証の方法を登録できる

- 強さ: OPTIONAL (任意)
- 主体: RP
- 条件: token_endpoint_auth_method メタデータ
- 節: 2 https://openid.net/specs/openid-connect-registration-1_0.html
- 引用: OPTIONAL. Requested Client Authentication method for the Token Endpoint. (原文を取得して照合した)
- 適用する制約:
  - session/registration/auth-method-default 認証方法が省略されていれば client_secret_basic とする [分岐の腕、関数 effectiveAuthMethod]。要求の一部だけを適用する。理由: 認証方法を省略できる点だけを扱う。
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求の一部だけを適用する。理由: トークンエンドポイントの認証方法を登録内容に持ち、省略できることだけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

### Initiating User Registration via OpenID Connect 1.0

- 識別子: oidc-prompt-create
- 版: Final (2022-12-02)、版番号の記載なし
- URL: https://openid.net/specs/openid-connect-prompt-create-1_0.html
- 強さの語の解釈の宣言: 節 2 https://openid.net/specs/openid-connect-prompt-create-1_0.html#name-requirements-notation-and-c
  - 引用: are to be interpreted as described in RFC 2119. (原文を取得して照合した)

#### oidc-prompt-create/prompt-create/client-may-request: クライアントは prompt=create で登録画面を要求してよい

- 強さ: MAY (任意)
- 主体: RP
- 条件: OP への認可リクエストで
- 節: 4 https://openid.net/specs/openid-connect-prompt-create-1_0.html#name-prompt-parameter
- 引用: a client MAY indicate that the desired user experience is for the user to immediately see the user account creation UI (原文を取得して照合した)
- 適用する制約:
  - session/prompt-create/pending prompt=create のリクエスト内の登録が未実施なら、登録を求める [条件、関数 needsCreate]。要求より厳しくする。理由: クライアントが要求してよいというだけの記述に対して、prompt=create を受けたら登録の操作を必ず求める。
  - session/prompt/value-create create を prompt=create として解釈する [条件、関数 promptOfToken]。要求の一部だけを適用する。理由: prompt の値の文字列を列挙値に変換するだけで、その値に対する動作は別の制約が扱う。
- 確認する不変条件:
  - session/invariant/create-prompt-honored prompt=create のとき、そのリクエスト内で登録したアカウント以外にコードを発行しない [createPromptHonored]。要求より厳しくする。理由: クライアントが要求してよいというだけの記述に対して、prompt=create を受けたら登録を必ず求める。
- 検出する変異:
  - skipCreate: prompt=create でも登録を求めない (不変条件 createPromptHonored)

#### oidc-prompt-create/prompt-create/no-combination: create を他の値と併用しないことが推奨される

- 強さ: RECOMMENDED (推奨)
- 主体: 明示なし
- 条件: create と他の prompt 値を併用するとき
- 節: 4 https://openid.net/specs/openid-connect-prompt-create-1_0.html#name-prompt-parameter
- 引用: it is RECOMMENDED that create not be combined with any other values. (原文を取得して照合した)
- 適用する制約:
  - session/prompt/create-alone create を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求より厳しくする。理由: 併用しないことが推奨されるにとどまる要求を必須として扱い、併用を invalid_request で拒否する。
- 確認する不変条件:
  - session/invariant/conflict-rejected none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない [conflictRejected]。要求より厳しくする。理由: 併用しないことが推奨されるにとどまる要求を必須として扱い、併用を拒否する。
- 検出する変異:
  - acceptConflict: none や create と他の値の併用を拒否しない (不変条件 conflictRejected)

### RFC 3986

- 識別子: rfc3986
- 版: RFC 3986
- URL: https://www.rfc-editor.org/rfc/rfc3986.html
- 強さの語の解釈の宣言: 宣言なし https://www.rfc-editor.org/rfc/rfc3986.html
  - 確認結果: 全文を確認し、強さの語を RFC 2119 で解釈するという宣言は無い。小文字の must と should は、強さの語として扱わない

#### rfc3986/comparison/simple-string-codepoint: 文字列の比較はコードポイントごとに行う

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 文字ごとの比較を行うとき (Simple String Comparison)
- 節: 6.2.1 https://www.rfc-editor.org/rfc/rfc3986.html#section-6.2.1
- 引用: In practical terms, character-by-character comparisons should be done codepoint-by-codepoint (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求の一部だけを適用する。理由: 文字列の等価判定だけを扱う。比較の単位は、実行時の言語の文字列の等価比較に委ねる。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc3986/comparison/simple-string-identical: 文字列として同一の URI は同等である

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 2つの URI を文字列として比べるとき (Simple String Comparison)
- 節: 6.2.1 https://www.rfc-editor.org/rfc/rfc3986.html#section-6.2.1
- 引用: If two URIs, when considered as character strings, are identical, then it is safe to conclude that they are equivalent. (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc3986/host/case-insensitive: ホストは大文字小文字を区別しない

- 強さ: 語なし (記述)
- 主体: その他
- 条件: なし
- 節: 3.2.2 https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.2
- 引用: The host subcomponent is case-insensitive. (原文を取得して照合した)
- 適用する制約:
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ [match 全体、関数 redirectUriFindings]。要求より厳しくする。理由: 大文字小文字を区別しない扱いを採らない。大文字を含むホストを、小文字のホストと同じ送り先とみなさず、登録で拒否し、照合では文字列として区別する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc3986/host/lowercase-producers: ホストの登録名と16進アドレスは小文字で生成する

- 強さ: 語なし (記述)
- 主体: その他
- 条件: ホストの登録名と16進アドレスを生成・正規化するとき
- 節: 3.2.2 https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.2
- 引用: Although host is case-insensitive, producers and normalizers should use lowercase for registered names and hexadecimal (原文を取得して照合した)
- 適用する制約:
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ [match 全体、関数 redirectUriFindings]。要求の一部だけを適用する。理由: 小文字を使うことを、大文字を含むホストの拒否として扱う。生成と正規化はしない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc3986/scheme/lowercase-canonical: スキームの正規形は小文字である

- 強さ: 語なし (記述)
- 主体: その他
- 条件: スキームを定める文書
- 節: 3.1 https://www.rfc-editor.org/rfc/rfc3986.html#section-3.1
- 引用: the canonical form is lowercase and documents that specify schemes must do so with lowercase letters. (原文を取得して照合した)
- 適用する制約:
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ [match 全体、関数 redirectUriFindings]。要求の一部だけを適用する。理由: スキームの正規形が小文字であることに合わせ、小文字のスキームだけを受け入れる。スキームを定める文書への要求は扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc3986/userinfo/user-password-deprecated: userinfo の user:password 形式は非推奨である

- 強さ: 語なし (記述)
- 主体: その他
- 条件: userinfo に user:password 形式を使うとき
- 節: 3.2.1 https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.1
- 引用: Use of the format "user:password" in the userinfo field is deprecated. (原文を取得して照合した)
- 適用する制約:
  - session/registration/no-userinfo redirect_uri は userinfo を含まない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: user:password の形式だけでなく、userinfo そのものを拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

### RFC 6749

- 識別子: rfc6749
- 版: RFC 6749
- URL: https://www.rfc-editor.org/rfc/rfc6749.html
- 強さの語の解釈の宣言: 節 1.9 https://www.rfc-editor.org/rfc/rfc6749.html#section-1.9
  - 引用: are to be interpreted as described in [RFC2119] (原文を取得して照合した)

#### rfc6749/client-auth/any-form: 認可サーバーは安全性の要件を満たす形式の認証を受け付けてよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: なし
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3
- 引用: The authorization server MAY accept any form of client authentication meeting its security requirements. (原文を取得して照合した)
- 適用しない。理由: MAY で認可サーバーが主体だが、モデルが扱う認証方法は OpenID Connect が定める5つに限る (設計判断 fiveAuthMethods)。他の形式の認証は受け付けない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-auth/confidential-establish: 機密クライアントはクライアント認証の方法を定める

- 強さ: 語なし (記述)
- 主体: その他
- 条件: クライアント種別が機密のとき
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3
- 引用: If the client type is confidential, the client and authorization server establish a client authentication method (原文を取得して照合した)
- 適用する制約:
  - session/registration/confidential-client-authenticates 機密クライアントのトークンエンドポイントの認証方法は none ではない [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: 認証方法を定めることだけを扱う。認証方法が認可サーバーの安全性の要件に適するかは扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-auth/one-method: 1つのリクエストで複数の認証方法を使わない

- 強さ: MUST NOT (必須)
- 主体: RP
- 条件: 1つのリクエストで
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3
- 引用: The client MUST NOT use more than one authentication method in each request. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/multiple-methods 1つのリクエストで複数の認証方法が提示されたら、クライアント認証に失敗する (invalid_client) [分岐の腕、関数 authenticateClient]。要求の一部だけを適用する。理由: クライアントの禁止事項を、認可サーバーが複数の方法を提示したリクエストを拒否することで強制する。
- 確認する不変条件:
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求の一部だけを適用する。理由: 認可サーバーが複数の方法を提示したリクエストを拒否することを、トークンの発行に使われた提示が1つだけであることで確認する。
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

#### rfc6749/client-auth/public-may-establish: 認可サーバーは公開クライアントとクライアント認証の方法を定めてよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: 公開クライアントとの間で
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3
- 引用: The authorization server MAY establish a client authentication method with public clients. (原文を取得して照合した)
- 適用しない。理由: MAY で認可サーバーが主体だが、saniwa は公開クライアントに認証方法を定めない (設計判断 publicClientsUseNone)。公開クライアントの認証方法は none に限る。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-auth/public-no-rely: 公開クライアントの認証をクライアントの識別に使わない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: 公開クライアントの認証を行う場合 (直前の文の MAY を受ける)
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3
- 引用: However, the authorization server MUST NOT rely on public client authentication for the purpose of identifying the client. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/confidential-requires-credentials 公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。機密クライアントは認証情報なしでは認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求どおりに適用する
  - session/registration/public-client-no-authentication 公開クライアントのトークンエンドポイントの認証方法は none である [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: 公開クライアントの認証を識別に使わないことを、認証方法を none に限ることで満たす。
- 確認する不変条件:
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求どおりに適用する
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

#### rfc6749/client-password/basic-support: HTTP Basic 認証に対応する

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントパスワードを発行したクライアントを認証するとき
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: The authorization server MUST support the HTTP Basic authentication scheme (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_secret_basic で提示した認証が、機密クライアントの交換を成功させることは、到達確認 (reachConfidentialExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。HTTP Basic の Authorization ヘッダーの解釈は、モデルに HTTP が無いため扱わない。
- 適用する制約:
  - session/client-auth/presented-method-registered-form 提示された認証方法を、同じ名前の登録の認証方法に対応づける [match 全体、関数 registeredFor]。要求の一部だけを適用する。理由: HTTP Basic 認証を client_secret_basic の提示として受け付けることだけを扱う。Authorization ヘッダーの解釈は扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-password/body-not-recommended: リクエストボディで認証情報を送ることは推奨されない

- 強さ: NOT RECOMMENDED (推奨)
- 主体: 明示なし
- 条件: リクエストボディの2つのパラメーターで認証情報を送るとき
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: Including the client credentials in the request-body using the two parameters is NOT RECOMMENDED (原文を取得して照合した)
- 適用する制約:
  - session/registration/client-secret-post-warned 認証方法に client_secret_post を選ばない。推奨されないが許す [条件、関数 registrationFindings]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-password/brute-force: クライアントパスワードのエンドポイントを総当たり攻撃から保護する

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントパスワードの認証方法を使うエンドポイント
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: the authorization server MUST protect any endpoint utilizing it against brute force attacks. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: クライアントパスワードを使うエンドポイントを総当たり攻撃から保護することは、試行の回数や間隔と、アカウントのロックなどの対策がモデルに無いため、制約も、確認する不変条件も無い。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-password/not-in-uri: 認証情報をリクエスト URI に含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: クライアント認証のパラメーターを送るとき
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: The parameters can only be transmitted in the request-body and MUST NOT be included in the request URI. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: クライアント認証のパラメーターをリクエスト URI に含めないことは、モデルに HTTP のリクエストの形式が無いため、制約も、確認する不変条件も無い。認証情報の提示は、認証方法と照合の結果だけを持つ。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-type/confidential: 機密クライアントの定義

- 強さ: 語なし (記述)
- 主体: その他
- 条件: なし
- 節: 2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.1
- 引用: Clients capable of maintaining the confidentiality of their credentials (原文を取得して照合した)
- 適用する制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求の一部だけを適用する。理由: 機密クライアントの定義を、client type の値 Confidential として登録内容に持つことだけを扱う。
  - session/registration/confidential-client-authenticates 機密クライアントのトークンエンドポイントの認証方法は none ではない [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: 機密クライアントが認証情報の秘密を保てることを、認証方法を必須とする根拠として扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-type/no-assumption: 認可サーバーはクライアントの種別を仮定しない

- 強さ: SHOULD NOT (推奨)
- 主体: OP
- 条件: なし
- 節: 2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.1
- 引用: The authorization server SHOULD NOT make assumptions about the client type. (原文を取得して照合した)
- 適用する制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-type/public: 公開クライアントの定義

- 強さ: 語なし (記述)
- 主体: その他
- 条件: なし
- 節: 2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.1
- 引用: Clients incapable of maintaining the confidentiality of their credentials (原文を取得して照合した)
- 適用する制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求の一部だけを適用する。理由: 公開クライアントの定義を、client type の値 Public として登録内容に持つことだけを扱う。
  - session/registration/public-client-no-authentication 公開クライアントのトークンエンドポイントの認証方法は none である [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: 公開クライアントが認証情報の秘密を保てないことを、認証方法を none に限る根拠として扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/code/bound-to-client-and-redirect: 認可コードはクライアント識別子とリダイレクト URI に束縛される

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: 認可コード
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: The authorization code is bound to the client identifier and redirection URI. (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match コードは、認証済みのクライアントに発行されたものである [条件、関数 clientMatches]。要求の一部だけを適用する。理由: クライアント識別子への束縛だけを扱う。リダイレクト URI への束縛は redirectMatches が扱う。
  - session/exchange/public-client-id-match コードは、公開クライアントが提示した client_id に発行されたものである [条件、関数 clientMatches]。要求の一部だけを適用する。理由: クライアント識別子への束縛だけを扱う。リダイレクト URI への束縛は redirectMatches が扱う。
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求の一部だけを適用する。理由: リダイレクト URI への束縛だけを扱う。クライアント識別子への束縛は clientMatches が扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc6749/code/expire-shortly: 認可コードを発行後まもなく失効させる

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 認可コードを発行したとき
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: The authorization code MUST expire shortly after it is issued to mitigate the risk of leaks. (原文を取得して照合した)
- 適用する制約:
  - session/code/lifetime 認可コードの有効期間を、最長10分以下の2秒とする [定数、定数 codeLifetime]。要求どおりに適用する
  - session/exchange/not-expired 有効期限を過ぎた認可コードは交換できない [条件、関数 notExpired]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc6749/code/max-lifetime: 認可コードの有効期間は最長10分を推奨する

- 強さ: RECOMMENDED (推奨)
- 主体: 明示なし
- 条件: 認可コードの有効期間
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: A maximum authorization code lifetime of 10 minutes is RECOMMENDED. (原文を取得して照合した)
- 適用する制約:
  - session/code/lifetime 認可コードの有効期間を、最長10分以下の2秒とする [定数、定数 codeLifetime]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/code/reuse-denied: 使用済みの認可コードを拒否する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可コードが2回以上使われたとき
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: If an authorization code is used more than once, the authorization server MUST deny the request (原文を取得して照合した)
- 適用する制約:
  - session/code/replay-denied 使用済みの認可コードの再提示を拒否する [条件、関数 replayDetected]。要求どおりに適用する
  - session/code/used-state 認可コードの使用済みは、コードの状態から読み取る [条件、関数 isUsed]。要求の一部だけを適用する。理由: 使用済みかの判定だけを扱う。再提示の拒否は replayDetected と exchangeCode が扱う。
- 確認する不変条件:
  - session/invariant/auth-failure-keeps-state コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない [authFailureKeepsState]。要求の一部だけを適用する。理由: 使用済みになるのは、交換が成功したコードだけであることを扱う。再提示の拒否は singleExchange が扱う。
  - session/invariant/single-exchange 1つのコードの交換は最大1回成功する [singleExchange]。要求どおりに適用する
- 検出する変異:
  - allowCodeReuse: 使用済みコードの再提示を拒否しない (不変条件 singleExchange)
  - failureConsumesCode: クライアント認証の失敗でも、コードを使用済みにする (不変条件 authFailureKeepsState)
  - failureRevokesTokens: クライアント認証の失敗でも、コードから発行したトークンを失効させる (不変条件 authFailureKeepsState)

#### rfc6749/code/revoke-tokens-on-reuse: 再提示されたコードのトークンを失効させる

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 認可コードが2回以上使われたとき。可能な場合 (when possible)
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: the authorization server MUST deny the request and SHOULD revoke (when possible) all tokens previously issued (原文を取得して照合した)
- 適用する制約:
  - session/code/revoke-tokens 再提示されたコードから発行したトークンを失効させる [条件、関数 revokeTokensOf]。要求より厳しくする。理由: SHOULD を必ず適用する。可能な場合に限る条件を設けず、すべて失効させる。
- 確認する不変条件:
  - session/invariant/auth-failure-keeps-state コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない [authFailureKeepsState]。要求の一部だけを適用する。理由: 失効するのは、クライアント認証を通過した再提示のコードだけであることを扱う。失効することは replayRevokesTokens が扱う。
  - session/invariant/replay-revokes-tokens 再提示されたコードのトークンは有効でない [replayRevokesTokens]。要求より厳しくする。理由: SHOULD を必ず適用する。可能な場合に限る条件を設けない。
- 検出する変異:
  - failureConsumesCode: クライアント認証の失敗でも、コードを使用済みにする (不変条件 authFailureKeepsState)
  - failureRevokesTokens: クライアント認証の失敗でも、コードから発行したトークンを失効させる (不変条件 authFailureKeepsState)
  - keepTokensOnReplay: 再提示でもトークンを失効させない (不変条件 replayRevokesTokens)

#### rfc6749/error-response/access-denied: access_denied の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: access_denied の定義
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: The resource owner or authorization server denied the request. (原文を取得して照合した)
- 適用する制約:
  - session/cancel/access-denied 利用者が取り消したら、access_denied で失敗にする [分岐の腕、関数 cancelRequest]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/error-response/error-code: エラー応答に error コードを含める

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: エラーレスポンスの error パラメーター
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: REQUIRED. A single ASCII [USASCII] error code from the following: (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: エラーコードは RedirectError の列挙値で表す。エラー応答の error パラメーターとしての必須と、ASCII の1つのコードであることは、モデルに応答の形式が無いため、制約も不変条件も無い。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/error-response/invalid-request: invalid_request の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_request の定義
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: The request is missing a required parameter, includes an invalid parameter value, (原文を取得して照合した)
- 適用する制約:
  - session/start/pkce-rejected PKCE のパラメーターが不正なら、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: invalid_request の定義のうち、必須のパラメーターの欠落と、不正なパラメーターの値だけを扱う。
  - session/start/prompt-rejected prompt を分解できなければ、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: invalid_request の定義のうち、不正なパラメーターの値だけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/redirect-endpoint/absolute-uri: リダイレクトエンドポイントの URI は絶対 URI とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: なし
- 節: 3.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2
- 引用: The redirection endpoint URI MUST be an absolute URI as defined by [RFC3986] Section 4.3. (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/absolute redirect_uri は、絶対 URI として解釈できる文字列である [型の制約、型 RedirectUri]。要求の一部だけを適用する。理由: スキームを持つ URI の構文だけを扱う。フラグメントを含まない点は、登録時の規則が扱う。
  - session/redirect-uri/interpretation 解釈できない redirect_uri は、失敗として返す [match 全体、関数 parseRedirectUri]。要求の一部だけを適用する。理由: スキームを持つ URI の構文に合わない文字列を、失敗として返すことだけを扱う。フラグメントを含まない点は、登録時の規則が扱う。
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ [match 全体、関数 redirectUriFindings]。要求の一部だけを適用する。理由: スキームを持つ URI の構文に合うことだけを扱う。フラグメントを含まない点は、NoFragment の規則が扱う。
- 確認する不変条件:
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求の一部だけを適用する。理由: 発行したコードの redirect_uri が、絶対 URI として解釈できることだけを、登録済みの URI との部品の一致を通じて確認する。
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)

#### rfc6749/redirect-endpoint/no-fragment: リダイレクトエンドポイントにフラグメントを含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: なし
- 節: 3.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2
- 引用: The endpoint URI MUST NOT include a fragment component. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: フラグメントを含まないことは、登録時の規則 (registrationFindings) で確認する。モデルの検査の代表値にフラグメントを含む値は無く、モデル検査の不変条件では確認していない。
- 適用する制約:
  - session/registration/no-fragment redirect_uri はフラグメントを含まない [条件、関数 redirectUriFindings]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/redirect-endpoint/registration-required: 公開クライアントなどにリダイレクトエンドポイントの登録を求める

- 強さ: MUST (必須)
- 主体: OP
- 条件: public client と、implicit を使う confidential client
- 節: 3.1.2.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2.2
- 引用: The authorization server MUST require the following clients to register their redirection endpoint (原文を取得して照合した)
- 適用する制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求より厳しくする。理由: 登録を求める対象を公開クライアントなどに絞らず、すべてのクライアントに redirect_uri の登録を求める。client type (機密か公開か) は application_type とは別に持つ。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求より厳しくする。理由: 登録を求める対象をすべてのクライアントにする。client type (機密か公開か) にかかわらず登録を求める。
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc6749/redirect-endpoint/tls: リダイレクトエンドポイントに TLS を求める

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: response type が "code" か "token" のとき、または、リダイレクトが機微な認証情報を開かれたネットワーク上で送るとき
- 節: 3.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2.1
- 引用: The redirection endpoint SHOULD require the use of TLS as described in Section 1.6 (原文を取得して照合した)
- 適用する制約:
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: SHOULD を例外なく適用し、web クライアントに TLS を使う https だけを許す。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/redirect-endpoint/warn-without-tls: TLS が無ければリダイレクトの前に警告する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: TLS を使えないとき。リダイレクトの前に警告する
- 節: 3.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2.1
- 引用: If TLS is not available, the authorization server SHOULD warn the resource owner about the insecure endpoint (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、TLS を使えないときの警告は、画面の表示であり、ヘッドレスなモデルの範囲外である。redirect_uri は型の制約で https だけに限る。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/redirect-error/inform-owner: 宛先の誤りを資源所有者に知らせる

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 同上
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: the authorization server SHOULD inform the resource owner of the error and MUST NOT automatically redirect (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、資源所有者にエラーを知らせる画面の表示は、画面を持たないヘッドレスなモデルの範囲外である。リダイレクトを伴わない失敗は、失敗の状態として呼び出し側に返す。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/redirect-error/no-automatic-redirect: 不正な宛先へ自動でリダイレクトしない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: redirect_uri が欠落・不正・不一致のとき、または client_id が欠落・不正のとき
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: the authorization server SHOULD inform the resource owner of the error and MUST NOT automatically redirect (原文を取得して照合した)
- 適用する制約:
  - session/destination/known-client client_id が登録済みでなければ、リダイレクトしない [条件、関数 checkDestination]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。
  - session/start/destination-rejected 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc6749/token-endpoint/client-authenticate: 機密クライアントなどはトークンエンドポイントで認証する

- 強さ: MUST (必須)
- 主体: RP
- 条件: 機密クライアント、またはクライアント認証情報を発行されたクライアントが、トークンエンドポイントへリクエストするとき
- 節: 3.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.2.1
- 引用: Confidential clients or other clients issued client credentials MUST authenticate with the authorization server as (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/confidential-requires-credentials 公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。機密クライアントは認証情報なしでは認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求の一部だけを適用する。理由: 機密クライアントが認証しなければならないことを、認証情報の無いリクエストを拒否することで強制する。
- 確認する不変条件:
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求の一部だけを適用する。理由: 機密クライアントの認証の義務を、トークンの発行が認証の成功に基づくことで確認する。
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

#### rfc6749/token-error/invalid-client: invalid_client の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_client の定義
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: Client authentication failed (e.g., unknown client, no client authentication included, (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/confidential-requires-credentials 公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。機密クライアントは認証情報なしでは認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求の一部だけを適用する。理由: invalid_client の例のうち、認証情報が含まれない場合だけを扱う。HTTP の応答は扱わない。
  - session/client-auth/credential-verified 認証情報の照合に成功したときだけ、クライアントを認証済みとする。失敗したらクライアント認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求の一部だけを適用する。理由: invalid_client の例のうち、認証情報が認証に失敗した場合を扱う。HTTP の応答は扱わない。
  - session/client-auth/method-matches-registration 提示した認証方法は、クライアントが登録した認証方法と一致する。一致しなければクライアント認証に失敗する (invalid_client) [条件、関数 presentedMatches]。要求の一部だけを適用する。理由: invalid_client の例のうち、登録と異なる認証方法だけを扱う。HTTP の応答は扱わない。
  - session/client-auth/multiple-methods 1つのリクエストで複数の認証方法が提示されたら、クライアント認証に失敗する (invalid_client) [分岐の腕、関数 authenticateClient]。要求の一部だけを適用する。理由: invalid_client の例のうち、認証方法が一意に決まらない場合を扱う。HTTP の応答は扱わない。
  - session/client-auth/unknown-client 登録されていない client_id は、クライアント認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求の一部だけを適用する。理由: invalid_client の例のうち、未登録のクライアントだけを扱う。HTTP の応答は扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-error/invalid-client-401-may: invalid_client で HTTP 401 を返してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: invalid_client のとき
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: The authorization server MAY return an HTTP 401 (Unauthorized) status code to indicate (原文を取得して照合した)
- 適用しない。理由: MAY で、HTTP の応答がモデルに無いため、401 を返す処理が無い。クライアント認証の失敗は ClientAuthError で表す。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-error/invalid-client-401-must: Authorization ヘッダーで認証を試みたクライアントに HTTP 401 を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: invalid_client で、クライアントが Authorization リクエストヘッダーフィールドで認証を試みたとき
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: the authorization server MUST respond with an HTTP 401 (Unauthorized) status code (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: クライアント認証の失敗は ClientAuthError (invalid_client に当たる) で表すが、モデルに HTTP の応答が無いため、401 と WWW-Authenticate を返す制約も、確認する不変条件も無い。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-error/invalid-grant: invalid_grant の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_grant の定義
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: is invalid, expired, revoked, does not match the redirection URI used in the authorization request, (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match コードは、認証済みのクライアントに発行されたものである [条件、関数 clientMatches]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
  - session/exchange/not-expired 有効期限を過ぎた認可コードは交換できない [条件、関数 notExpired]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
  - session/exchange/public-client-id-match コードは、公開クライアントが提示した client_id に発行されたものである [条件、関数 clientMatches]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-request/authenticate-client: クライアント認証が含まれていれば認証する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: クライアント認証が含まれているとき。リスト項目 (2 つ目)
- 強さが掛かる元の文 (saniwa の読み): rfc6749/token-request/lead-in。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The authorization server MUST:
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: authenticate the client if client authentication is included, (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/credential-verified 認証情報の照合に成功したときだけ、クライアントを認証済みとする。失敗したらクライアント認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求の一部だけを適用する。理由: クライアントを認証する判定を、外部関数の照合の結果を受け取って行う。照合そのものは、外部関数の契約が担保する。
- 確認する不変条件:
  - session/invariant/auth-failure-keeps-state コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない [authFailureKeepsState]。要求の一部だけを適用する。理由: 認証の失敗でコードとトークンの状態が変わらないことだけを扱う。認証の成功の確認は confidentialAuthenticated が扱う。
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求の一部だけを適用する。理由: 認証の成功を、外部関数の照合の結果に基づいて確認する。照合の正しさは、外部関数の契約が担保する。
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - failureConsumesCode: クライアント認証の失敗でも、コードを使用済みにする (不変条件 authFailureKeepsState)
  - failureRevokesTokens: クライアント認証の失敗でも、コードから発行したトークンを失効させる (不変条件 authFailureKeepsState)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

#### rfc6749/token-request/client-id-match: コードの発行先の client_id を確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: アクセストークンリクエストを受け取ったとき。リスト項目
- 強さが掛かる元の文 (saniwa の読み): rfc6749/token-request/lead-in。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The authorization server MUST:
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: ensure that the authorization code was issued to the authenticated confidential client, or if the client is public, ensure that the code was issued to "client_id" in the request (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match コードは、認証済みのクライアントに発行されたものである [条件、関数 clientMatches]。要求の一部だけを適用する。理由: 認証済みの機密クライアントへの発行だけを扱う。公開クライアントは public-client-id-match が扱う。
  - session/exchange/public-client-id-match コードは、公開クライアントが提示した client_id に発行されたものである [条件、関数 clientMatches]。要求の一部だけを適用する。理由: 公開クライアントの client_id への発行だけを扱う。認証済みのクライアントは client-id-match が扱う。
- 確認する不変条件:
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求の一部だけを適用する。理由: 認証済みの機密クライアントへの発行と、公開クライアントの client_id への発行を扱う。コードの発行先との一致は exchangeBound が確認する。
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: コードが発行された client_id との一致だけを扱う。認証されたクライアントへの発行かは confidentialAuthenticated が確認する。
  - session/invariant/public-client-pkce-verified 公開クライアントに発行したトークンは、すべて PKCE の検証を経ている。コードが code_challenge を持ち、交換が code_verifier を提示し、その S256 が一致する [publicClientPkceVerified]。要求の一部だけを適用する。理由: 公開クライアントの client_id への発行だけを扱う。
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - allowPublicWithoutPkce: 公開クライアントのリクエストに、PKCE を必須としない (不変条件 publicClientPkceVerified)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc6749/token-request/code-valid: 認可コードが有効であることを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: アクセストークンリクエストを受け取ったとき。リスト項目 (4 つ目)
- 強さが掛かる元の文 (saniwa の読み): rfc6749/token-request/lead-in。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The authorization server MUST:
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: verify that the authorization code is valid, and (原文を取得して照合した)
- 適用する制約:
  - session/code/replay-denied 使用済みの認可コードの再提示を拒否する [条件、関数 replayDetected]。要求の一部だけを適用する。理由: 有効性のうち、使用済みでないことだけを扱う。
  - session/exchange/not-expired 有効期限を過ぎた認可コードは交換できない [条件、関数 notExpired]。要求の一部だけを適用する。理由: 有効性のうち、有効期限内であることだけを扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: 有効性のうち、有効期限内であることだけを扱う。
  - session/invariant/single-exchange 1つのコードの交換は最大1回成功する [singleExchange]。要求の一部だけを適用する。理由: 有効性のうち、使用済みでないことだけを扱う。
- 検出する変異:
  - allowCodeReuse: 使用済みコードの再提示を拒否しない (不変条件 singleExchange)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc6749/token-request/lead-in: アクセストークンリクエストで次の項目を行う (リスト冒頭)

- 強さ: MUST (必須)
- 主体: OP
- 条件: アクセストークンリクエストを受け取ったとき
- 強さが掛かる項目: rfc6749/token-request/authenticate-client、rfc6749/token-request/client-id-match、rfc6749/token-request/code-valid、rfc6749/token-request/redirect-uri-match、rfc6749/token-request/require-client-auth。この要求自体の検査は、各項目で行う
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: The authorization server MUST: (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-request/redirect-uri-match: redirect_uri が認可リクエストの値と一致することを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: アクセストークンリクエストを受け取ったとき。リスト項目
- 強さが掛かる元の文 (saniwa の読み): rfc6749/token-request/lead-in。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The authorization server MUST:
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: ensure that the "redirect_uri" parameter is present if the "redirect_uri" parameter was included in the initial authorization request as described in Section 4.1.1, and if included ensure that their values are identical (原文を取得して照合した)
- 適用する制約:
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求の一部だけを適用する。理由: 値の一致だけを扱う。モデルの交換は redirect_uri を必ず持つため、欠落の検査は無い。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: 値の一致だけを扱う。モデルの交換は redirect_uri を必ず持つため、欠落の検査は無い。
- 検出する変異:
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc6749/token-request/require-client-auth: 機密クライアントなどにクライアント認証を求める

- 強さ: 語なし (必須)
- 主体: OP
- 条件: 機密クライアント、または認証情報を発行されたクライアント。リスト項目 (1 つ目)
- 強さが掛かる元の文 (saniwa の読み): rfc6749/token-request/lead-in。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The authorization server MUST:
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: require client authentication for confidential clients or for any client that was issued client credentials (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/confidential-requires-credentials 公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。機密クライアントは認証情報なしでは認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求どおりに適用する
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

### RFC 7636

- 識別子: rfc7636
- 版: RFC 7636
- URL: https://www.rfc-editor.org/rfc/rfc7636.html
- 強さの語の解釈の宣言: 節 2 https://www.rfc-editor.org/rfc/rfc7636.html#section-2
  - 引用: interpreted with their natural language meanings (原文を取得して照合した)

#### rfc7636/code-challenge-method/default: code_challenge_method は省略でき、既定は plain

- 強さ: OPTIONAL (任意)
- 主体: RP
- 条件: code_challenge_method パラメーター (認可リクエスト)
- 節: 4.3 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.3
- 引用: OPTIONAL, defaults to "plain" if not present in the request. (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-omitted code_challenge_method が省略されたリクエストは、既定の plain として拒否する [分岐の腕、関数 validatePkce]。要求の一部だけを適用する。理由: 省略したときの既定が plain であることだけを扱う。
- 確認する不変条件:
  - session/invariant/pkce-method-s256-only 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない [pkceMethodS256Only]。要求どおりに適用する
- 検出する変異:
  - acceptPlainMethod: code_challenge_method が S256 以外でも、code_challenge を受け付ける (不変条件 pkceMethodS256Only)

#### rfc7636/code-challenge-method/plain-permitted: S256 に対応できないときだけ plain を使ってよい

- 強さ: 語なし (記述)
- 主体: RP
- 条件: S256 に対応できないとき
- 節: 4.2 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2
- 引用: Clients are permitted to use "plain" only if they cannot support "S256" for some technical reason (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-s256 code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する [条件、関数 validatePkce]。要求より厳しくする。理由: S256 に対応できないときに plain を許す扱いを設けず、plain を拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/code-challenge-method/plain-should-not: plain を使わない

- 強さ: SHOULD NOT (推奨)
- 主体: 明示なし
- 条件: なし
- 節: 7.2 https://www.rfc-editor.org/rfc/rfc7636.html#section-7.2
- 引用: Because of this, "plain" SHOULD NOT be used and exists only for compatibility with deployed implementations (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-s256 code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する [条件、関数 validatePkce]。要求より厳しくする。理由: SHOULD NOT を、S256 に対応できないクライアントのための例外を設けずに、必ず拒否する。
- 確認する不変条件:
  - session/invariant/pkce-method-s256-only 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない [pkceMethodS256Only]。要求より厳しくする。理由: SHOULD NOT を、S256 に対応できないクライアントのための例外を設けずに、必ず拒否する。
- 検出する変異:
  - acceptPlainMethod: code_challenge_method が S256 以外でも、code_challenge を受け付ける (不変条件 pkceMethodS256Only)

#### rfc7636/code-challenge-method/s256-mandatory: PKCE に対応するサーバーは S256 に対応する

- 強さ: 語なし (記述)
- 主体: OP
- 条件: PKCE に対応するサーバー
- 節: 7.2 https://www.rfc-editor.org/rfc/rfc7636.html#section-7.2
- 引用: Servers that support PKCE are required to support "S256" (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-s256 code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する [条件、関数 validatePkce]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/pkce-method-s256-only 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない [pkceMethodS256Only]。要求どおりに適用する
- 検出する変異:
  - acceptPlainMethod: code_challenge_method が S256 以外でも、code_challenge を受け付ける (不変条件 pkceMethodS256Only)

#### rfc7636/code-challenge-method/unsupported-error: 対応しない変換方法には invalid_request を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: PKCE に対応するサーバーが、要求された変換方法に対応しないとき
- 節: 4.4.1 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4.1
- 引用: the authorization endpoint MUST return the authorization error response with "error" value set to "invalid_request". (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-omitted code_challenge_method が省略されたリクエストは、既定の plain として拒否する [分岐の腕、関数 validatePkce]。要求の一部だけを適用する。理由: 対応しない変換方法かの判定だけを扱う。invalid_request の応答は session/start/pkce-rejected が扱う。
  - session/pkce/method-s256 code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する [条件、関数 validatePkce]。要求の一部だけを適用する。理由: 対応しない変換方法かの判定だけを扱う。invalid_request の応答は session/start/pkce-rejected が扱う。
  - session/start/pkce-rejected PKCE のパラメーターが不正なら、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/pkce-method-s256-only 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない [pkceMethodS256Only]。要求どおりに適用する
- 検出する変異:
  - acceptPlainMethod: code_challenge_method が S256 以外でも、code_challenge を受け付ける (不変条件 pkceMethodS256Only)

#### rfc7636/code-challenge/bind-to-code: code_challenge を認可コードに紐づける

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可レスポンスで認可コードを発行するとき
- 節: 4.4 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4
- 引用: it MUST associate the "code_challenge" and "code_challenge_method" values with the authorization code (原文を取得して照合した)
- 未対応: 制約が無い。理由: code_challenge と code_challenge_method を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。code_challenge_method は認可リクエストに保持するが、S256 だけを受け付けるため、認可コードには S256 を保持する。交換で照合する不変条件 (exchangeBound) が、code_challenge の紐づけの欠落を間接的に検出する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: 認可コードが持つ code_challenge と、交換で提示した code_verifier の照合だけを扱う。code_challenge を認可コードに紐づける操作の確認は扱わない。
- 検出する変異:
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc7636/code-challenge/missing-error: PKCE を要求するときに code_challenge が無ければ invalid_request を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: サーバーが公開クライアントに PKCE を要求し、クライアントがリクエストに code_challenge を送らなかったとき
- 節: 4.4.1 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4.1
- 引用: the authorization endpoint MUST return the authorization error response with the "error" value set to "invalid_request". (原文を取得して照合した)
- 適用する制約:
  - session/pkce/challenge-required PKCE を必須とするクライアントのリクエストに code_challenge が無ければ拒否し、必須でなければ PKCE なしで受け付ける [分岐の腕、関数 validatePkce]。要求の一部だけを適用する。理由: PKCE を必須とするクライアントに code_challenge が無いかの判定だけを扱う。invalid_request の応答は session/start/pkce-rejected が扱う。
  - session/start/pkce-rejected PKCE のパラメーターが不正なら、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/pkce-required-enforced 受け付けたリクエストは、公開クライアントのとき、機密クライアントで PKCE を必須とする方針のとき、code_challenge を送っている。交換に成功したコードも、同じ場合に code_challenge を持つ [pkceRequiredEnforced]。要求どおりに適用する
  - session/invariant/public-client-pkce-verified 公開クライアントに発行したトークンは、すべて PKCE の検証を経ている。コードが code_challenge を持ち、交換が code_verifier を提示し、その S256 が一致する [publicClientPkceVerified]。要求の一部だけを適用する。理由: code_challenge の無いリクエストの拒否を、公開クライアントのコードが code_challenge を持つことで確認する。
- 検出する変異:
  - allowPublicWithoutPkce: 公開クライアントのリクエストに、PKCE を必須としない (不変条件 publicClientPkceVerified)
  - ignoreConfidentialPkcePolicy: 機密クライアントに PKCE を必須とする方針が真でも、PKCE を必須としない (不変条件 pkceRequiredEnforced)

#### rfc7636/code-challenge/no-expose: code_challenge を他者が取り出せる形で含めない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: なし
- 節: 4.4 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4
- 引用: The server MUST NOT include the "code_challenge" value in client requests in a form that other entities can extract (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: code_challenge を他者が取り出せる形でクライアントのリクエストに含めないことは、モデルに通信の経路と第三者が無いため、扱っていない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/code-challenge/required: 認可リクエストに code_challenge を含める

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: code_challenge パラメーター (認可リクエスト)
- 節: 4.3 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.3
- 引用: REQUIRED. Code challenge. (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-without-challenge code_challenge が無いのに code_challenge_method があるリクエストを拒否する [分岐の腕、関数 validatePkce]。要求の一部だけを適用する。理由: PKCE を使うなら code_challenge が必須であることを、code_challenge が無いリクエストの拒否に使う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/code-verifier/entropy: code_verifier に十分なエントロピーを持たせる

- 強さ: SHOULD (推奨)
- 主体: RP
- 条件: なし (NOTE 内)
- 節: 4.1 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.1
- 引用: The code verifier SHOULD have enough entropy to make it impractical to guess the value (原文を取得して照合した)
- 適用しない。理由: SHOULD で RP が主体である。code_verifier の生成はモデルに無く、代表値だけで検査する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/code-verifier/format: code_verifier は43から128文字の unreserved 文字

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: なし
- 節: 4.1 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.1
- 引用: with a minimum length of 43 characters and a maximum length of 128 characters (原文を取得して照合した)
- 適用する制約:
  - session/code-verifier/format code_verifier は43から128文字の unreserved 文字である [型の制約、型 CodeVerifier]。要求どおりに適用する
- 適用とみなさない制約 (Quint 用の抽象、不変条件・到達確認・初期状態の式の中の条件、どこからも呼ばれない関数の中の制約):
  - session/model/code-verifier-representatives code_verifier を代表値で検査する [型の抽象 (Quint 向け)、型の抽象 CodeVerifier]。要求の一部だけを適用する。理由: 形式の検査は境界での検証として扱い、検査には代表値だけを使う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/compatibility/accept-non-pkce: PKCE に対応しないクライアントを受け付けてよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: PKCE に対応していない OAuth 2.0 クライアント
- 節: 5 https://www.rfc-editor.org/rfc/rfc7636.html#section-5
- 引用: Server implementations of this specification MAY accept OAuth2.0 clients that do not implement this extension. (原文を取得して照合した)
- 適用する制約:
  - session/pkce/challenge-required PKCE を必須とするクライアントのリクエストに code_challenge が無ければ拒否し、必須でなければ PKCE なしで受け付ける [分岐の腕、関数 validatePkce]。要求の一部だけを適用する。理由: PKCE を必須としない場合に、PKCE を使わないクライアントを受け付けることだけを扱う。
  - session/pkce/confidential-policy 機密クライアントの認可リクエストに PKCE を必須とするかは、方針の定数が決める [条件、関数 pkceRequiredFor]。要求の一部だけを適用する。理由: 方針の定数が偽のときに、PKCE を使わないクライアントを受け付けることだけを扱う。
- 確認する不変条件:
  - session/invariant/pkce-required-enforced 受け付けたリクエストは、公開クライアントのとき、機密クライアントで PKCE を必須とする方針のとき、code_challenge を送っている。交換に成功したコードも、同じ場合に code_challenge を持つ [pkceRequiredEnforced]。要求の一部だけを適用する。理由: 方針の定数が偽のときに、PKCE を使わないクライアントを受け付けることだけを扱う。
- 検出する変異:
  - ignoreConfidentialPkcePolicy: 機密クライアントに PKCE を必須とする方針が真でも、PKCE を必須としない (不変条件 pkceRequiredEnforced)

#### rfc7636/s256/client-must-use: クライアントは S256 を使える限り S256 を使う

- 強さ: MUST (必須)
- 主体: RP
- 条件: S256 を使えるとき
- 節: 4.2 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2
- 引用: If the client is capable of using "S256", it MUST use "S256" (原文を取得して照合した)
- 適用しない。理由: RP が主体で、クライアントの義務である。認可サーバーの動作は、S256 以外の code_challenge_method を拒否する制約が扱う。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/s256/definition: S256 の code_challenge の計算式

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: code_challenge_method が S256 のとき
- 節: 4.2 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2
- 引用: code_challenge = BASE64URL-ENCODE(SHA256(ASCII(code_verifier))) (原文を取得して照合した)
- 適用する制約:
  - session/code-challenge/format code_challenge は SHA-256 の base64url で43文字である [型の制約、型 CodeChallenge]。要求の一部だけを適用する。理由: 計算結果の形式 (長さと文字集合) だけを扱う。計算そのものは外部関数が扱う。
  - session/digest/length ダイジェストは SHA-256 の32バイトである [型の制約、型 Digest]。要求の一部だけを適用する。理由: ダイジェストの長さだけを扱う。計算そのものは外部関数が扱う。
  - session/exchange/verifier-match code_verifier から計算した code_challenge が、保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
  - session/s256/ascii code_verifier を ASCII のバイト列にする [外部の計算、外部関数 asciiBytes]。要求どおりに適用する
  - session/s256/base64url ダイジェストをパディングなしの base64url にする [外部の計算、外部関数 base64url]。要求どおりに適用する
  - session/s256/sha256 バイト列の SHA-256 を計算する [外部の計算、外部関数 sha256]。要求どおりに適用する
- 適用とみなさない制約 (Quint 用の抽象、不変条件・到達確認・初期状態の式の中の条件、どこからも呼ばれない関数の中の制約):
  - session/model/code-challenge-representatives code_challenge を代表値で検査する [型の抽象 (Quint 向け)、型の抽象 CodeChallenge]。要求の一部だけを適用する。理由: 計算結果の形式の検査は境界での検証として扱い、検査には代表値だけを使う。
  - session/model/s256-table S256 の計算を代表値の対応表に置き換える [関数の抽象 (Quint 向け)、関数の抽象 s256Challenge]。要求の一部だけを適用する。理由: SHA-256 と base64url の計算を、代表値の対応表に置き換える。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/verify/continue: 一致すれば通常どおり処理を続ける

- 強さ: MUST (必須)
- 主体: OP
- 条件: 値が等しいとき
- 節: 4.6 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6
- 引用: If the values are equal, the token endpoint MUST continue processing as normal (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 一致したときに交換が続行することは、成功の経路に到達できること (到達確認 reachExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。
- 適用する制約:
  - session/exchange/verifier-match code_verifier から計算した code_challenge が、保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/verify/invalid-grant: code_verifier が一致しなければ invalid_grant を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: code_verifier から計算した値が、保持した code_challenge と等しくないとき
- 節: 4.6 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6
- 引用: an error response indicating "invalid_grant" as described in Section 5.2 of [RFC6749] MUST be returned (原文を取得して照合した)
- 適用する制約:
  - session/exchange/verifier-match code_verifier から計算した code_challenge が、保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
  - session/exchange/verifier-required code_challenge を持つコードの交換で code_verifier が無ければ、invalid_grant を返す [分岐の腕、関数 verifierMatches]。要求の一部だけを適用する。理由: code_verifier を提示しない交換を、保持した値と一致しない場合として扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
  - session/invariant/public-client-pkce-verified 公開クライアントに発行したトークンは、すべて PKCE の検証を経ている。コードが code_challenge を持ち、交換が code_verifier を提示し、その S256 が一致する [publicClientPkceVerified]。要求どおりに適用する
- 検出する変異:
  - allowPublicWithoutPkce: 公開クライアントのリクエストに、PKCE を必須としない (不変条件 publicClientPkceVerified)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

### RFC 8252

- 識別子: rfc8252
- 版: RFC 8252
- URL: https://www.rfc-editor.org/rfc/rfc8252.html
- 強さの語の解釈の宣言: 節 2 https://www.rfc-editor.org/rfc/rfc8252.html#section-2
  - 引用: BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### rfc8252/claimed-https/prefer: 可能なら claimed https を使う

- 強さ: SHOULD (推奨)
- 主体: RP
- 条件: 可能な場合 (where possible)。claimed https スキーム URI を使える場合
- 節: 7.2 https://www.rfc-editor.org/rfc/rfc8252.html#section-7.2
- 引用: native apps SHOULD use them over the other options where possible (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-http-loopback-only ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る [条件、関数 redirectUriFindings]。要求の一部だけを適用する。理由: https の redirect_uri を許す点だけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/claimed-https/record-client-type: claimed https の URI だけでは種別を区別できないため、登録時にクライアントの種別を記録する

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: redirect URI だけでは public native app client と confidential web client を区別できないため
- 節: 7.2 https://www.rfc-editor.org/rfc/rfc8252.html#section-7.2
- 引用: it is REQUIRED in Section 8.4 that the client type be recorded during client registration (原文を取得して照合した)
- 適用する制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求の一部だけを適用する。理由: 登録内容に application_type を記録することだけを扱う。
- 確認する不変条件:
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求の一部だけを適用する。理由: 登録した application_type を使って照合の結果を判定することだけを扱う。
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)

#### rfc8252/loopback/any-port: ループバックの redirect URI で任意のポートを許す

- 強さ: MUST (必須)
- 主体: OP
- 条件: loopback IP の redirect URI
- 節: 7.3 https://www.rfc-editor.org/rfc/rfc8252.html#section-7.3
- 引用: The authorization server MUST allow any port to be specified at the time of the request for loopback IP redirect URIs (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/http-loopback redirect_uri のスキームが http で、ホストが、ループバックのホストである [条件、関数 isHttpLoopbackUri]。要求の一部だけを適用する。理由: loopback IP の IP リテラルを扱う。localhost は設計判断による。
  - session/redirect-uri/loopback-hosts ループバックのホストは 127.0.0.1、[::1]、localhost とする [定数、定数 loopbackHosts]。要求の一部だけを適用する。理由: loopback IP の IP リテラルを扱う。localhost は設計判断による。
  - session/redirect-uri/loopback-port-exception ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする [条件、関数 redirectUriMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/port-varies-only-native-loopback 発行したコードの redirect_uri が、登録済みの redirect_uri とポートだけ異なるのは、ネイティブクライアントの http のループバックのときだけである [portVariesOnlyForNativeLoopback]。要求どおりに適用する
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求どおりに適用する
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)
  - loopbackAnyScheme: ポート番号だけを無視する例外を、http に限らず、スキームに関係なくホストがループバックの URI に適用する (不変条件 portVariesOnlyForNativeLoopback)
  - webPortException: ポート番号だけを無視する例外を、ネイティブクライアントに限らず web のクライアントにも適用する。登録時の規則を通らない登録として、web のクライアントに http のループバックの redirect_uri が登録されている (不変条件 portVariesOnlyForNativeLoopback)

#### rfc8252/loopback/bind-both: クライアントは IPv4 と IPv6 の両方でループバックへの束縛を試みる

- 強さ: RECOMMENDED (推奨)
- 主体: RP
- 条件: なし。文は使える方を使う、と続く
- 節: 7.3 https://www.rfc-editor.org/rfc/rfc8252.html#section-7.3
- 引用: It is RECOMMENDED that clients attempt to bind to the loopback interface using both IPv4 and IPv6 (原文を取得して照合した)
- 適用しない。理由: RECOMMENDED で RP が主体である。ループバックへの束縛はクライアントの動作で、OP の動作ではない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/loopback/ip-version: クライアントは特定の IP のバージョンを仮定しない

- 強さ: SHOULD NOT (推奨)
- 主体: RP
- 条件: なし
- 節: 7.3 https://www.rfc-editor.org/rfc/rfc8252.html#section-7.3
- 引用: Clients SHOULD NOT assume that the device supports a particular version of the Internet Protocol (原文を取得して照合した)
- 適用しない。理由: SHOULD NOT で RP が主体である。クライアントが IP のバージョンを仮定しないことはクライアントの動作で、OP の動作ではない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/loopback/listen-only-loopback: ループバックのインターフェースだけで待ち受ける

- 強さ: 語なし (記述)
- 主体: RP
- 条件: loopback redirect
- 節: 8.3 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.3
- 引用: Clients should listen on the loopback network interface only, in order to avoid interference by other network actors. (原文を取得して照合した)
- 適用しない。理由: 語なしで RP が主体である。ループバックのインターフェースだけで待ち受けることはクライアントの動作で、OP の動作ではない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/loopback/localhost-discouraged: localhost を redirect URI に使うことは推奨しない

- 強さ: NOT RECOMMENDED (推奨)
- 主体: 明示なし
- 条件: redirect URI に localhost を使うとき (loopback IP リテラルとの比較)
- 節: 8.3 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.3
- 引用: the use of localhost is NOT RECOMMENDED (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/localhost-name ホストの最後の要素が localhost である [条件、関数 isLocalhostName]。要求どおりに適用する
  - session/registration/native-localhost-warned ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す [条件、関数 redirectUriFindings]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/native/registered-as-native: ネイティブアプリはネイティブとして登録する

- 強さ: MUST (必須)
- 主体: RP
- 条件: ネイティブアプリは public client に分類される。ただしインスタンスごとの秘密を払い出す Dynamic Client Registration のような仕組みを使う場合を除く
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4
- 引用: they MUST be registered with the authorization server as such (原文を取得して照合した)
- 適用する制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求の一部だけを適用する。理由: ネイティブクライアントを公開クライアントとして登録内容に記録することを扱う。インスタンスごとの秘密を払い出す仕組みを使う場合の例外は扱わない。
  - session/registration/native-client-is-public ネイティブのクライアントは公開クライアントとして登録する [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: ネイティブアプリを公開クライアントとして登録することを、application_type が native のクライアントに適用する。インスタンスごとの秘密を払い出す仕組みを使う場合の例外は扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/private-use-scheme/reverse-domain: 独自スキームは、管理するドメイン名を逆順にしたものにする

- 強さ: MUST (必須)
- 主体: RP
- 条件: アプリに対応づける URI スキームを選ぶとき (文頭は『When choosing a URI scheme to associate with the app,』)
- 節: 7.1 https://www.rfc-editor.org/rfc/rfc8252.html#section-7.1
- 引用: apps MUST use a URI scheme based on a domain name under their control, expressed in reverse order (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-scheme-has-period ネイティブクライアントの独自スキームは、ピリオドを含む [条件、関数 redirectUriFindings]。要求の一部だけを適用する。理由: ピリオドを含むことだけを確認する。管理するドメイン名を逆順にしたものかは確認しない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/registration/complete-redirect-uri: 認可サーバーはパスを含む完全な redirect URI の登録を求める

- 強さ: MUST (必須)
- 主体: OP
- 条件: 登録済みと完全一致しない redirect URI の認可リクエストは拒否する。例外は loopback redirect (ポートだけ可変)
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4
- 引用: Authorization servers MUST require clients to register their complete redirect URI (including the path component) (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求の一部だけを適用する。理由: 完全一致の判定だけを扱う。ループバックの例外は redirectUriMatches が扱う。
  - session/redirect-uri/loopback-port-exception ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする [条件、関数 redirectUriMatches]。要求の一部だけを適用する。理由: ループバックの例外の対象だけを扱う。
- 確認する不変条件:
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求どおりに適用する
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)

#### rfc8252/registration/enforce-reverse-domain: 独自スキームが逆順のドメイン名であることを強制する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 独自 (private-use) URI スキームの redirect
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4
- 引用: authorization servers SHOULD enforce the requirement in Section 7.1 that clients use schemes (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-scheme-has-period ネイティブクライアントの独自スキームは、ピリオドを含む [条件、関数 redirectUriFindings]。要求より厳しくする。理由: SHOULD を必ず適用する。ただし、ドメイン名を逆順にしたものかは確認せず、ピリオドの有無だけを確認する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/registration/loopback-exact-except-port: ループバックはポート以外が完全一致であること

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: loopback redirect
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4
- 引用: the exception is loopback redirects, where an exact match is required except for the port URI component. (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/equal-except-port ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない [条件、関数 uriPartsEqualExceptPort]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/port-varies-only-native-loopback 発行したコードの redirect_uri が、登録済みの redirect_uri とポートだけ異なるのは、ネイティブクライアントの http のループバックのときだけである [portVariesOnlyForNativeLoopback]。要求どおりに適用する
- 検出する変異:
  - loopbackAnyScheme: ポート番号だけを無視する例外を、http に限らず、スキームに関係なくホストがループバックの URI に適用する (不変条件 portVariesOnlyForNativeLoopback)
  - webPortException: ポート番号だけを無視する例外を、ネイティブクライアントに限らず web のクライアントにも適用する。登録時の規則を通らない登録として、web のクライアントに http のループバックの redirect_uri が登録されている (不変条件 portVariesOnlyForNativeLoopback)

#### rfc8252/registration/platform-info: OS 固有の識別情報の登録を求めてよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: OS がそうした識別機能を持つ場合 (条件は要約由来で原文未照合)
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4
- 引用: Authorization servers MAY request the inclusion of other platform-specific information (原文を取得して照合した)
- 適用しない。理由: MAY で OP が主体だが、OS 固有の識別情報の登録はモデルに無い。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/registration/record-client-type: 認可サーバーは登録内容にクライアントの種別を記録する

- 強さ: MUST (必須)
- 主体: OP
- 条件: なし。目的は要求を種類に応じて処理するため
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4
- 引用: Authorization servers MUST record the client type in the client registration details (原文を取得して照合した)
- 適用する制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する [定数、定数 registeredClients]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求の一部だけを適用する。理由: 登録した application_type を使って照合の結果を判定することだけを扱う。
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)

#### rfc8252/registration/reject-scheme-without-period: ピリオドを含まない独自スキームを拒否する

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: 独自スキームにピリオドが無いとき (At a minimum)
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.4
- 引用: any private-use URI scheme that doesn't contain a period character (".") SHOULD be rejected (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-scheme-has-period ネイティブクライアントの独自スキームは、ピリオドを含む [条件、関数 redirectUriFindings]。要求より厳しくする。理由: SHOULD を必ず適用し、ピリオドを含まない独自スキームを例外なく拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

### RFC 9110

- 識別子: rfc9110
- 版: RFC 9110
- URL: https://www.rfc-editor.org/rfc/rfc9110.html
- 強さの語の解釈の宣言: 節 2.2 https://www.rfc-editor.org/rfc/rfc9110.html#section-2.2
  - 引用: when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### rfc9110/userinfo/recipient-treat-as-error: 受信者は userinfo の存在を誤りとして扱う

- 強さ: SHOULD (推奨)
- 主体: その他
- 条件: 信頼できない出所の http / https の URI 参照を使う前
- 節: 4.2.4 https://www.rfc-editor.org/rfc/rfc9110.html#section-4.2.4
- 引用: a recipient SHOULD parse for userinfo and treat its presence as an error; (原文を取得して照合した)
- 適用する制約:
  - session/registration/no-userinfo redirect_uri は userinfo を含まない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: http と https に限らず、すべてのスキームの URI で、信頼できない出所かを問わず、userinfo を誤りとして扱う。SHOULD を例外なく適用する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9110/userinfo/sender-must-not-generate: 送信者は http と https の URI に userinfo を生成しない

- 強さ: MUST NOT (必須)
- 主体: その他
- 条件: http / https の URI 参照をメッセージ内で生成するとき
- 節: 4.2.4 https://www.rfc-editor.org/rfc/rfc9110.html#section-4.2.4
- 引用: A sender MUST NOT generate the userinfo subcomponent (and its "@" delimiter) when an "http" or "https" URI reference (原文を取得して照合した)
- 適用しない。理由: 主体が送信者で、OP への要求ではない。OP は redirect_uri を受け取る側であり、登録と照合で userinfo を拒否する。この拒否は、userinfo を拒否する設計判断が扱う。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9110/userinfo/user-password-deprecated: http と https の URI の user:password 形式は非推奨である

- 強さ: 語なし (記述)
- 主体: その他
- 条件: http / https の URI の userinfo に user:password 形式を使うとき
- 節: 4.2.4 https://www.rfc-editor.org/rfc/rfc9110.html#section-4.2.4
- 引用: the use of the format "user:password" is deprecated. (原文を取得して照合した)
- 適用する制約:
  - session/registration/no-userinfo redirect_uri は userinfo を含まない [条件、関数 redirectUriFindings]。要求より厳しくする。理由: user:password の形式だけでなく、userinfo そのものを拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

### RFC 9700

- 識別子: rfc9700
- 版: RFC 9700
- URL: https://www.rfc-editor.org/rfc/rfc9700.html
- 強さの語の解釈の宣言: 節 1.2 https://www.rfc-editor.org/rfc/rfc9700.html#section-1.2
  - 引用: when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### rfc9700/authorization-response/no-unencrypted: 認可レスポンスを暗号化なしの接続で送らない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: なし
- 節: 2.6 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.6
- 引用: Authorization responses MUST NOT be transmitted over unencrypted network connections. (原文を取得して照合した)
- 適用する制約:
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求の一部だけを適用する。理由: 認可レスポンスの宛先が https であることだけを保証する。応答の送信はモデルに無い。
- 確認する不変条件:
  - session/invariant/web-secure-scheme web のクライアントに、https 以外のスキーム (http と独自スキーム) の redirect_uri でコードを発行しない [webSecureScheme]。要求の一部だけを適用する。理由: 認可レスポンスの宛先が https であることだけを確認する。応答の送信はモデルに無い。
- 検出する変異:
  - registerWebHttp: 登録時の規則を通らない登録として、web のクライアントに http の redirect_uri が登録されている (不変条件 webSecureScheme)

#### rfc9700/client-auth/asymmetric-recommended: クライアント認証に非対称の暗号を使うことを推奨する

- 強さ: RECOMMENDED (推奨)
- 主体: 明示なし
- 条件: クライアント認証を行うとき
- 節: 2.5 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.5
- 引用: It is RECOMMENDED to use asymmetric cryptography for client authentication, such as mutual TLS for OAuth 2.0 (原文を取得して照合した)
- 適用する制約:
  - session/registration/symmetric-secret-warned 機密クライアントの認証方法に、非対称の暗号を使う private_key_jwt を選ぶ。推奨されるが、共有の秘密を使う方法も許す [条件、関数 registrationFindings]。要求の一部だけを適用する。理由: 非対称の暗号を使う認証方法のうち、private_key_jwt だけを扱う。相互 TLS は認証方法に無い。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9700/client-auth/enforce: クライアント認証を実施できるなら実施する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアント認証情報の発行・登録の手順を設け、秘密を保てるデプロイのとき
- 節: 2.5 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.5
- 引用: Authorization servers SHOULD enforce client authentication if it is feasible, in the particular deployment, (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/confidential-requires-credentials 公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。機密クライアントは認証情報なしでは認証に失敗する (invalid_client) [条件、関数 authenticateClient]。要求より厳しくする。理由: SHOULD を、実施できるかにかかわらず適用する。機密クライアントの認証情報なしの要求は、必ず拒否する。
  - session/registration/confidential-client-authenticates 機密クライアントのトークンエンドポイントの認証方法は none ではない [条件、関数 registrationFindings]。要求より厳しくする。理由: SHOULD を、実施できるかにかかわらず適用する。機密クライアントには必ず認証方法を定め、none を許さない。
- 確認する不変条件:
  - session/invariant/confidential-authenticated 機密クライアントに発行したトークンは、そのクライアントが登録した認証方法で、1つだけ提示した認証情報の照合の成功に基づく。公開クライアントに発行したトークンは、認証情報の提示に基づかず、client_id の提示だけで識別している [confidentialAuthenticated]。要求より厳しくする。理由: SHOULD を、実施できるかにかかわらず適用する。
- 検出する変異:
  - acceptConfidentialUnauthenticated: 機密クライアントが認証情報を提示しなくても、client_id の提示だけで識別して通す (不変条件 confidentialAuthenticated)
  - ignoreAuthMethodMatch: 提示した認証方法が登録と異なっていても、照合に成功すれば認証済みとする (不変条件 confidentialAuthenticated)

#### rfc9700/pkce/confidential-recommended: 機密クライアントにも PKCE の使用を推奨する

- 強さ: RECOMMENDED (推奨)
- 主体: RP
- 条件: 機密クライアント
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: For confidential clients, the use of PKCE [RFC7636] is RECOMMENDED, as it provides strong protection (原文を取得して照合した)
- 適用する制約:
  - session/pkce/confidential-policy 機密クライアントの認可リクエストに PKCE を必須とするかは、方針の定数が決める [条件、関数 pkceRequiredFor]。要求より厳しくする。理由: RECOMMENDED を、方針の定数が真のときは必須として適用する。
- 確認する不変条件:
  - session/invariant/pkce-required-enforced 受け付けたリクエストは、公開クライアントのとき、機密クライアントで PKCE を必須とする方針のとき、code_challenge を送っている。交換に成功したコードも、同じ場合に code_challenge を持つ [pkceRequiredEnforced]。要求より厳しくする。理由: RECOMMENDED を、方針の定数が真のときは必須として確認する。
- 検出する変異:
  - ignoreConfidentialPkcePolicy: 機密クライアントに PKCE を必須とする方針が真でも、PKCE を必須としない (不変条件 pkceRequiredEnforced)

#### rfc9700/pkce/downgrade-mitigation: code_verifier を含むトークンリクエストは、code_challenge があったときだけ受け付ける

- 強さ: MUST (必須)
- 主体: OP
- 条件: トークンリクエストに code_verifier が含まれるとき
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: Authorization servers MUST mitigate PKCE downgrade attacks by ensuring that a token request (原文を取得して照合した)
- 適用する制約:
  - session/exchange/no-verifier-without-challenge code_challenge を持たないコードの交換に code_verifier が含まれていれば、拒否する [条件、関数 noDowngrade]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/pkce-downgrade-rejected code_challenge を持たないコードの交換に、code_verifier が提示されていない [pkceDowngradeRejected]。要求どおりに適用する
- 検出する変異:
  - skipDowngradeCheck: code_challenge を持たないコードの交換に code_verifier が含まれていても拒否しない (不変条件 pkceDowngradeRejected)

#### rfc9700/pkce/downgrade-reject: code_challenge が無ければ、code_verifier を含むトークンリクエストを拒否する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可リクエストに code_challenge が無かったとき
- 節: 4.8.2 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.8.2
- 引用: Beyond this, to prevent PKCE downgrade attacks, the authorization server MUST ensure that if there (原文を取得して照合した)
- 適用する制約:
  - session/exchange/no-verifier-without-challenge code_challenge を持たないコードの交換に code_verifier が含まれていれば、拒否する [条件、関数 noDowngrade]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/pkce-downgrade-rejected code_challenge を持たないコードの交換に、code_verifier が提示されていない [pkceDowngradeRejected]。要求どおりに適用する
- 検出する変異:
  - skipDowngradeCheck: code_challenge を持たないコードの交換に code_verifier が含まれていても拒否しない (不変条件 pkceDowngradeRejected)

#### rfc9700/pkce/public-clients-must: 公開クライアントは PKCE を使う

- 強さ: MUST (必須)
- 主体: RP
- 条件: 公開クライアント
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: Public clients MUST use PKCE [RFC7636] to this end, as motivated in Section 4.5.3.1. (原文を取得して照合した)
- 適用する制約:
  - session/pkce/challenge-required PKCE を必須とするクライアントのリクエストに code_challenge が無ければ拒否し、必須でなければ PKCE なしで受け付ける [分岐の腕、関数 validatePkce]。要求の一部だけを適用する。理由: 公開クライアントが PKCE を使う義務を、認可サーバーが PKCE の無いリクエストを拒否することで強制する。
  - session/pkce/public-required 公開クライアントの認可リクエストには PKCE を必須とする [条件、関数 pkceRequiredFor]。要求の一部だけを適用する。理由: 公開クライアントが PKCE を使う義務を、認可サーバーが PKCE の無いリクエストを拒否することで強制する。
- 確認する不変条件:
  - session/invariant/pkce-required-enforced 受け付けたリクエストは、公開クライアントのとき、機密クライアントで PKCE を必須とする方針のとき、code_challenge を送っている。交換に成功したコードも、同じ場合に code_challenge を持つ [pkceRequiredEnforced]。要求の一部だけを適用する。理由: 公開クライアントが PKCE を使う義務を、認可サーバーが PKCE の無いリクエストを拒否することで確認する。
  - session/invariant/public-client-pkce-verified 公開クライアントに発行したトークンは、すべて PKCE の検証を経ている。コードが code_challenge を持ち、交換が code_verifier を提示し、その S256 が一致する [publicClientPkceVerified]。要求の一部だけを適用する。理由: 公開クライアントが PKCE を使う義務を、トークンの発行が PKCE の検証を経ることで確認する。
- 検出する変異:
  - allowPublicWithoutPkce: 公開クライアントのリクエストに、PKCE を必須としない (不変条件 publicClientPkceVerified)
  - ignoreConfidentialPkcePolicy: 機密クライアントに PKCE を必須とする方針が真でも、PKCE を必須としない (不変条件 pkceRequiredEnforced)

#### rfc9700/pkce/server-support: 認可サーバーは PKCE に対応する

- 強さ: MUST (必須)
- 主体: OP
- 条件: なし
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: Authorization servers MUST support PKCE [RFC7636]. (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-s256 code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する [条件、関数 validatePkce]。要求の一部だけを適用する。理由: PKCE に対応する範囲のうち、S256 を受け付けることだけを扱う。
- 確認する不変条件:
  - session/invariant/pkce-method-s256-only 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない [pkceMethodS256Only]。要求の一部だけを適用する。理由: PKCE に対応する範囲のうち、S256 だけを受け付けることを扱う。
  - session/invariant/public-client-pkce-verified 公開クライアントに発行したトークンは、すべて PKCE の検証を経ている。コードが code_challenge を持ち、交換が code_verifier を提示し、その S256 が一致する [publicClientPkceVerified]。要求の一部だけを適用する。理由: PKCE に対応する範囲のうち、S256 の検証を経た発行だけを扱う。
- 検出する変異:
  - acceptPlainMethod: code_challenge_method が S256 以外でも、code_challenge を受け付ける (不変条件 pkceMethodS256Only)
  - allowPublicWithoutPkce: 公開クライアントのリクエストに、PKCE を必須としない (不変条件 publicClientPkceVerified)

#### rfc9700/redirect-uri/exact-equal: 登録済みの URI と認可リクエストの URI が等しいことを確認する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 登録済み URI と認可リクエストの URI の比較
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.1.3
- 引用: the authorization server MUST ensure that the two URIs are equal (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求どおりに適用する
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求どおりに適用する
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc9700/redirect-uri/exact-match: redirect_uri を文字列の完全一致で比較する

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントの redirection URI を登録済みの URI と比較するとき。例外はネイティブアプリの localhost URI のポート番号 (4.1.3 を参照)
- 節: 2.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1
- 引用: authorization servers MUST utilize exact string matching except for port numbers in localhost redirection URIs (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求の一部だけを適用する。理由: ポート番号の例外を除く完全一致を扱う。例外は redirectUriMatches が扱う。
  - session/redirect-uri/loopback-port-exception ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする [条件、関数 redirectUriMatches]。要求の一部だけを適用する。理由: 例外の対象だけを扱う。例外を除く完全一致は uriExactMatch が扱う。
- 適用とみなさない制約 (Quint 用の抽象、不変条件・到達確認・初期状態の式の中の条件、どこからも呼ばれない関数の中の制約):
  - session/model/redirect-uri-representatives redirect_uri を11個の代表値で検査する [型の抽象 (Quint 向け)、型の抽象 RedirectUri]。要求の一部だけを適用する。理由: 完全一致と、ポート番号だけを無視する照合の判定を、11個の代表値の同一性と相違で確認する。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求の一部だけを適用する。理由: 例外を含む照合の結果を、登録内容と部品から確認する。
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求の一部だけを適用する。理由: 例外を含む照合の結果を、登録内容と部品から確認する。
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc9700/redirect-uri/localhost-port: ネイティブアプリの localhost の URI は、可変のポート番号を許す

- 強さ: MUST (必須)
- 主体: OP
- 条件: ネイティブアプリが localhost の URI を使うとき
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.1.3
- 引用: the authorization server MUST allow variable port numbers as described in Section 7.3 (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/equal-except-port ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない [条件、関数 uriPartsEqualExceptPort]。要求の一部だけを適用する。理由: ポート以外が一致することだけを扱う。ポートを無視してよい対象は redirectUriMatches が決める。
  - session/redirect-uri/loopback-port-exception ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする [条件、関数 redirectUriMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/port-varies-only-native-loopback 発行したコードの redirect_uri が、登録済みの redirect_uri とポートだけ異なるのは、ネイティブクライアントの http のループバックのときだけである [portVariesOnlyForNativeLoopback]。要求どおりに適用する
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求どおりに適用する
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)
  - loopbackAnyScheme: ポート番号だけを無視する例外を、http に限らず、スキームに関係なくホストがループバックの URI に適用する (不変条件 portVariesOnlyForNativeLoopback)
  - webPortException: ポート番号だけを無視する例外を、ネイティブクライアントに限らず web のクライアントにも適用する。登録時の規則を通らない登録として、web のクライアントに http のループバックの redirect_uri が登録されている (不変条件 portVariesOnlyForNativeLoopback)

#### rfc9700/redirect-uri/no-http: http スキームの redirect_uri を許さない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: http スキームの redirection URI。例外は loopback interface redirection を使うネイティブクライアント (RFC 8252 の 7.3)
- 節: 2.6 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.6
- 引用: authorization servers MUST NOT allow redirection URIs that use the http scheme except for native clients (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-http-loopback-only ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る [条件、関数 redirectUriFindings]。要求どおりに適用する
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [条件、関数 redirectUriFindings]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/web-secure-scheme web のクライアントに、https 以外のスキーム (http と独自スキーム) の redirect_uri でコードを発行しない [webSecureScheme]。要求どおりに適用する
- 検出する変異:
  - registerWebHttp: 登録時の規則を通らない登録として、web のクライアントに http の redirect_uri が登録されている (不変条件 webSecureScheme)

## 設計判断

### saniwa/account-selection/required-when-ambiguous: 対象が決まらないとき選択を必須とする

- 理由: ログイン済みが複数あり対象が決まらないとき、prompt が無くても選択を必須とする。prompt が無いときの扱いは確認した節に見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/prompt-select-account/ask
- 根拠にする制約:
  - session/prompt-select-account/ambiguous-target 候補が複数で対象が決まらないなら、prompt が無くても選択を求める
  - session/target/sole-candidate 対象アカウントは、候補がちょうど1つのときだけ決まる
- 根拠にする不変条件:
  - なし

### saniwa/authorize/grant-when-ready: 必要な操作が残っていなければコードを発行する

- 理由: 必要な操作が残っていなければコードを発行し、操作が残っていれば発行しない。ログアウトや認証の期限切れで操作が必要になったときに、発行せず操作待ちに戻す扱いも含む。この条件を定める規定は、確認した節に見当たらないため、saniwa が決めた。
- 根拠にする制約:
  - session/authorize/grant-when-ready 必要な操作が残っていなければ、コードを発行する
  - session/complete/grant-only-when-ready 必要な操作が残っていなければコードを発行し、残っていれば発行しない
- 根拠にする不変条件:
  - なし

### saniwa/cancel/access-denied: 利用者が取り消したら access_denied を返す

- 理由: 再認証、同意、選択を得られないときに返すエラーとして、Core 3.1.2.1 は login_required、consent_required、account_selection_required を typically と例示するだけで、特定のコードを義務づけない。利用者が操作を取り消したときは、RFC 6749 4.1.2.1 が資源所有者が要求を拒否したときのコードと定める access_denied を返すと、saniwa が決めた。
- 関係する要求: oidc-core/prompt-consent/error-if-cannot、oidc-core/prompt-login/error-if-cannot、oidc-core/prompt-select-account/error-if-cannot、rfc6749/error-response/access-denied
- 根拠にする制約:
  - session/cancel/access-denied 利用者が取り消したら、access_denied で失敗にする
- 根拠にする不変条件:
  - なし

### saniwa/client-auth/asymmetric-recommended-warned: 非対称の暗号を使わないクライアント認証を、許容して警告にする

- 理由: RFC 9700 の 2.5 は、クライアント認証に非対称の暗号を使うことを RECOMMENDED とする。5つの認証方法のうち非対称の暗号を使うのは private_key_jwt だけで、client_secret_basic、client_secret_post、client_secret_jwt は共有の秘密を使う。client_secret_basic は認可サーバーが対応する MUST の方式で、省略時の既定値でもあるため、違反にはできない。saniwa は、機密クライアントの認証方法が private_key_jwt でなければ警告にする。相互 TLS (tls_client_auth) はモデルの認証方法に無く、扱わない。
- 関係する要求: rfc9700/client-auth/asymmetric-recommended
- 根拠にする制約:
  - session/registration/symmetric-secret-warned 機密クライアントの認証方法に、非対称の暗号を使う private_key_jwt を選ぶ。推奨されるが、共有の秘密を使う方法も許す
- 根拠にする不変条件:
  - なし

### saniwa/client-auth/client-secret-post-warned: client_secret_post を許容して警告にする

- 理由: RFC 6749 の 2.3.1 は、認証情報をリクエストボディの2つのパラメーターで送ることを NOT RECOMMENDED とする。一方で OpenID Connect Core 1.0 の 9 は client_secret_post を認証方法として定める。NOT RECOMMENDED は禁止ではないため、saniwa は client_secret_post の登録を許容し、警告にする。
- 関係する要求: oidc-core/client-auth/client-secret-post、rfc6749/client-password/body-not-recommended
- 根拠にする制約:
  - session/registration/client-secret-post-warned 認証方法に client_secret_post を選ばない。推奨されないが許す
- 根拠にする不変条件:
  - なし

### saniwa/client-auth/constant-time-secret: 秘密の比較は、比較の時間から値を推測されない方法で行う

- 理由: client_secret の比較に、異なる位置で打ち切る比較を使うと、比較の時間の差から登録済みの秘密を1文字ずつ推測できる。取得した要求に、比較の方法を定める文は無い。saniwa は、外部関数 verifyClientSecret の契約に、比較の時間から登録済みの秘密を推測できない方法 (定数時間の比較) を条項として書く。長さの異なる値の比較にも同じ方法を使う。
- 根拠にする制約:
  - session/client-auth/verify-secret 提示された client_secret を、登録済みの秘密と、比較の時間から値を推測されない方法で照合する
- 根拠にする不変条件:
  - なし

### saniwa/client-auth/five-methods: 認証方法を OpenID Connect が定める5つに限る

- 理由: RFC 6749 の 2.3 は、認可サーバーが安全性の要件を満たす形式のクライアント認証を受け付けてよい (MAY) とし、OpenID Connect Dynamic Client Registration 1.0 の 2 は、拡張が他の認証方法を定めてよい (MAY) とする。saniwa は、client_secret_basic、client_secret_post、client_secret_jwt、private_key_jwt、none の5つに限る。相互 TLS などの他の認証方法は、必要になったときに加える。
- 関係する要求: oidc-dcr/token-endpoint-auth-method/extensions、rfc6749/client-auth/any-form
- 根拠にする制約:
  - session/registration/auth-method-default 認証方法が省略されていれば client_secret_basic とする
- 根拠にする不変条件:
  - なし

### saniwa/client-auth/native-is-public: ネイティブのクライアントは公開クライアントに限り、機密クライアントとの組み合わせを登録の違反にする

- 理由: RFC 8252 の 8.4 は、ネイティブアプリを公開クライアントに分類し、そのように登録することを MUST で求める。例外として、インスタンスごとの秘密を払い出す仕組み (Dynamic Client Registration など) を使う場合があるが、モデルにその仕組みは無い。saniwa は例外を扱わず、application_type が native で client type が confidential の登録を違反にする。インスタンスごとの秘密を払い出すネイティブアプリは、この仕組みをモデルに加えるまで登録できない。
- 関係する要求: rfc8252/native/registered-as-native
- 根拠にする制約:
  - session/registration/native-client-is-public ネイティブのクライアントは公開クライアントとして登録する
- 根拠にする不変条件:
  - なし

### saniwa/client-auth/public-none-only: 公開クライアントの認証方法は none だけにする

- 理由: RFC 6749 の 2.3 は、認可サーバーが公開クライアントとクライアント認証の方法を定めてよい (MAY) とし、その認証をクライアントの識別に使うこと (MUST NOT) を禁じる。公開クライアントは認証情報の秘密を保てない。saniwa は公開クライアントに認証方法を定めず、トークンエンドポイントの認証方法を none に限る。公開クライアントは client_id の提示だけで識別し、認証されたとは扱わない。
- 関係する要求: oidc-core/client-auth/none、rfc6749/client-auth/public-may-establish、rfc6749/client-auth/public-no-rely
- 根拠にする制約:
  - session/registration/public-client-no-authentication 公開クライアントのトークンエンドポイントの認証方法は none である
- 根拠にする不変条件:
  - なし

### saniwa/client/application-type-not-client-type: application_type を client type と混ぜない

- 理由: application_type (web、native) は、クライアントのアプリの種類である。RFC 6749 の機密クライアントと公開クライアントの区別 (client type) とは別の概念である。2つを同じ値で表すと、公開クライアントの web アプリを表せない。saniwa は2つを混ぜず、application_type と client type の両方を登録内容に持つ。ネイティブアプリが機密クライアントになる組み合わせの扱いは、nativeClientsArePublic が決める。
- 関係する要求: oidc-dcr/application-type/native-schemes
- 根拠にする制約:
  - session/registration/application-type-default application_type が省略されていれば web とする
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する
- 根拠にする不変条件:
  - なし

### saniwa/code/lifetime: 認可コードの有効期間を2秒とする

- 理由: 規格は、認可コードを短時間で失効させること (RFC 6749 4.1.2) と、最長10分を推奨することだけを定め、具体的な値は定めない。モデル検査の論理時刻で期限切れに到達できるよう、10分以下の値として2秒 (論理時刻の2目盛り) と決めた。
- 関係する要求: rfc6749/code/expire-shortly、rfc6749/code/max-lifetime
- 根拠にする制約:
  - session/code/lifetime 認可コードの有効期間を、最長10分以下の2秒とする
- 根拠にする不変条件:
  - なし

### saniwa/consent/required-without-record: 同意が無ければ同意を必須とする

- 理由: 同意が無ければ prompt が無くても同意を必須とする。prompt が無いときの同意の扱いは確認した節に見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/prompt-consent/ask
- 根拠にする制約:
  - session/consent/missing 対象アカウントとクライアントの組の同意が無ければ、prompt が無くても同意を求める
- 根拠にする不変条件:
  - session/invariant/consent-required 必要な同意なしにコードを発行しない。発行したアカウントとクライアントの組の同意が記録されている

### saniwa/duration/range: 期間の範囲を0秒から86400秒とする

- 理由: max_age と有効期間の範囲を定める要求は取得したデータに無い。モデルでは期間を有限の秒数にするため、0秒以上86400秒以下 (1日) と決めた。
- 根拠にする制約:
  - session/duration/range 期間は0秒以上86400秒以下である
- 根拠にする不変条件:
  - なし

### saniwa/exchange/authenticate-before-code: クライアント認証をコードの検査より先に行い、失敗したら状態を変えない

- 理由: RFC 6749 の 4.1.3 の項目の順序は、クライアント認証とコードの検査のどちらを先に行うかを定めない。client_id は秘密ではないため、認証より先にコードを検査すると、第三者が client_id とコードを提示して、正規のクライアントのコードを使用済みにしたり、トークンを失効させたりできる。saniwa はクライアント認証を先に行い、失敗したらコードとトークンの状態を一切変えない。その代わりに、認証に失敗した利用者は、コードの有効性にかかわらず invalid_client を受け取る。
- 関係する要求: oidc-core/token-request/client-must-authenticate、rfc6749/code/reuse-denied、rfc6749/code/revoke-tokens-on-reuse
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/auth-failure-keeps-state コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない

### saniwa/exchange/foreign-code: 認証に成功した別のクライアントが提示した他のクライアントのコードを拒否する

- 理由: 認証に成功したクライアントが、他のクライアントに発行したコードを提示したときは、使用済みかどうかで扱いを分ける。未使用のコードは、RFC 6749 の 5.2 の invalid_grant (別のクライアントに発行された) として拒否し、コードもトークンも変えない。正規のクライアントはそのコードをまだ交換できる。使用済みのコードは、提示したクライアントにかかわらず再提示として扱い、拒否してトークンを失効させる。コードの値を知らない第三者は提示できないため、別のクライアントが使用済みのコードを提示することは、コードの漏えいを示す。RFC 6749 の 4.1.2 は、漏えいに備えて失効させることを SHOULD で求める。その代わりに、コードを漏らされた正規のクライアントのトークンは、登録済みの別のクライアントの提示によっても失効する。
- 関係する要求: rfc6749/code/reuse-denied、rfc6749/code/revoke-tokens-on-reuse、rfc6749/token-error/invalid-grant
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/auth-failure-keeps-state コードを使用済みにするのは交換の成功だけで、トークンを失効させるのは、クライアント認証を通過した使用済みコードの再提示だけである。クライアント認証の失敗は、コードとトークンの状態を変えない

### saniwa/login/known-account-only: 登録済みのアカウントだけがログインできる

- 理由: 未登録のアカウントのログインを扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。
- 根拠にする制約:
  - session/login/known-account 登録済みのアカウントだけが認証できる
- 根拠にする不変条件:
  - なし

### saniwa/login/selected-account-only: 選択済みのアカウントだけが認証できる

- 理由: 選択済みのアカウント以外の認証を扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。
- 根拠にする制約:
  - session/login/no-selection-any-account 選択済みのアカウントが無ければ、登録済みのどのアカウントも認証できる
  - session/login/selected-account 選択済みのアカウントがあれば、そのアカウントだけが認証できる
- 根拠にする不変条件:
  - なし

### saniwa/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする

- 理由: 選択済みのアカウントが無いままログインしたときは、ログインしたアカウントを選択済みとして扱い、選択の操作も済んだことにする。ログインと選択の関係を定める規定は、確認した節に見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/prompt-select-account/ask
- 根拠にする制約:
  - session/login/selects-account 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
- 根拠にする不変条件:
  - なし

### saniwa/max-age/reauth-within-request: リクエスト内の再認証で max_age を満たしたとみなす

- 理由: そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた。
- 関係する要求: oidc-core/max-age/reauthenticate
- 根拠にする制約:
  - session/max-age/login-not-older ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である
  - session/max-age/no-request-authentication リクエスト内の認証の記録が無ければ、認証していないとする
  - session/max-age/record-of-account リクエスト内の認証の記録は、対象アカウントのものだけを残す
  - session/max-age/request-login-recorded このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている
- 根拠にする不変条件:
  - session/invariant/max-age-honored 発行時点の認証からの経過時間が max_age を超えないか、そのリクエスト内で対象アカウントが認証した

### saniwa/model/challenge-method-representatives: code_challenge_method の文字列を代表値で検査する

- 理由: Quint は文字列の比較を代表値の同一性で扱うため、検査には S256、plain、未知の方法の3つの代表値を使う。代表値以外の文字列は検査していない。
- 根拠にする制約:
  - session/model/challenge-method-representatives code_challenge_method を代表値で検査する
- 根拠にする不変条件:
  - なし

### saniwa/model/credential-verdict-from-environment: 認証情報の照合の結果を、環境が選ぶ値として検査する

- 理由: 秘密の比較、JWT の署名と必須クレームの検証、jti の再使用の検出は、各言語のプラグインが持つ外部関数であり、Quint では計算しない。モデル検査では、外部関数が返す照合の結果 (成功か失敗か) を、アクションが任意に選ぶ。純粋関数は、提示された認証方法と照合の結果を受け取って判定する。外部関数が契約どおりに照合することは、モデル検査ではなく、契約の条項とテストベクターが担う。
- 根拠にする制約:
  - session/client-auth/credential-verified 認証情報の照合に成功したときだけ、クライアントを認証済みとする。失敗したらクライアント認証に失敗する (invalid_client)
- 根拠にする不変条件:
  - なし

### saniwa/model/logical-time: 期間を論理時刻の目盛りとして扱う

- 理由: Quint では期間を整数として扱う。秒の単位の換算と値の範囲は検査しない。
- 根拠にする制約:
  - session/model/duration-integer 期間を整数の論理時刻で扱う
- 根拠にする不変条件:
  - なし

### saniwa/model/prompt-representatives: prompt の文字列を代表値で検査する

- 理由: Quint は文字列の分解を直接表せないため、検査には代表値の入力と結果の対応表を使う。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- 根拠にする制約:
  - session/model/prompt-param-representatives prompt の文字列を代表値で検査する
  - session/model/prompt-parse-table prompt の分解を代表値の対応表に置き換える
- 根拠にする不変条件:
  - なし

### saniwa/model/uri-parts-representatives: redirect_uri の解釈を代表の値と部品の対応表で検査する

- 理由: Quint は URI の解釈を直接表せないため、検査には代表の redirect_uri と、その部品 (スキーム、ホスト、ポート、パス、クエリ) の対応表を使う。対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。
- 根拠にする制約:
  - session/model/localhost-name-table localhost の名前の判定を、ホストの代表値の対応表に置き換える
  - session/model/scheme-label-count-table スキームの要素の数を、代表値の対応表に置き換える
  - session/model/uri-fragment-representatives URI のフラグメントを代表値で検査する
  - session/model/uri-host-representatives URI のホストを代表値で検査する
  - session/model/uri-parse-table redirect_uri の解釈を、代表の URI と部品の対応表に置き換える
  - session/model/uri-path-representatives URI のパスを代表値で検査する
  - session/model/uri-port-representatives URI のポートを代表値で検査する
  - session/model/uri-query-representatives URI のクエリを代表値で検査する
  - session/model/uri-scheme-representatives URI のスキームを代表値で検査する
  - session/model/uri-userinfo-representatives URI の userinfo を代表値で検査する
- 根拠にする不変条件:
  - なし

### saniwa/operation/order: 操作の順序

- 理由: 操作の順序は create、select_account、login、consent とする。確認した節 (Core 3.1.2.1 から 3.1.2.3 と prompt=create の仕様) に順序の規定が見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/prompt-consent/ask、oidc-core/prompt-select-account/ask、oidc-prompt-create/prompt-create/client-may-request
- 根拠にする制約:
  - session/consent/target-required 対象アカウントが決まらないうちは、同意を受け付けない
  - session/operation-order/consent login の次に consent を判定する
  - session/operation-order/create create を最初に判定する
  - session/operation-order/login select_account の次に login を判定する
  - session/operation-order/select-account create の次に select_account を判定する
  - session/operation/next-only 次に必要な操作と一致する操作だけを受け付ける
  - session/operation/none-when-ready 必要な操作が残っていなければ、操作を受け付けない
  - session/target/ready-or-login 必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める
- 根拠にする不変条件:
  - なし

### saniwa/parameter/absent-not-applied: 省略できるパラメーターが無いときは、それに基づく規則を適用しない

- 理由: max_age や id_token_hint など省略できるパラメーターが無いときは、そのパラメーターに基づく規則を適用しない。規格は、パラメーターが指定された場合の挙動だけを定めているため。
- 関係する要求: oidc-core/id-token-hint/error-if-other-user、oidc-core/max-age/reauthenticate
- 根拠にする制約:
  - session/hint/absent-no-mismatch id_token_hint が無ければ、不一致としない
  - session/max-age/absent-keeps-prompts max_age が無ければ、prompt を変えない
  - session/max-age/absent-not-expired max_age が無ければ、期限切れとしない
- 根拠にする不変条件:
  - なし

### saniwa/pkce/confidential-default-required: 機密クライアントの PKCE を、方針の定数が必須にする。既定は必須とする

- 理由: RFC 9700 の 2.1.1 は、機密クライアントの PKCE の使用を RECOMMENDED とし、公開クライアントには MUST で求める。RFC 7636 の 5 は、PKCE に対応しないクライアントを受け付けてよい (MAY) とする。saniwa は、機密クライアントに PKCE を必須とするかを、モデルの方針の定数 confidentialPkceRequired に置き、既定を必須とする。検査は両方の値を扱う。この方針は、IdP の設定項目に移す予定である。
- 関係する要求: rfc7636/compatibility/accept-non-pkce、rfc9700/pkce/confidential-recommended
- 根拠にする制約:
  - session/pkce/confidential-policy 機密クライアントの認可リクエストに PKCE を必須とするかは、方針の定数が決める
- 根拠にする不変条件:
  - session/invariant/pkce-required-enforced 受け付けたリクエストは、公開クライアントのとき、機密クライアントで PKCE を必須とする方針のとき、code_challenge を送っている。交換に成功したコードも、同じ場合に code_challenge を持つ

### saniwa/pkce/method-length-bound: code_challenge_method の文字列の長さに上限を置く

- 理由: code_challenge_method の文字列の長さの上限を定める要求は取得したデータに無い。検査する入力の大きさを抑えるため、16文字までと決めた。
- 根拠にする制約:
  - session/challenge-method-param/format code_challenge_method の文字列は ASCII で16文字以下である
- 根拠にする不変条件:
  - なし

### saniwa/pkce/method-needs-challenge: code_challenge が無いリクエストの code_challenge_method を拒否する

- 理由: RFC 7636 は、code_challenge_method だけを送り code_challenge を送らないリクエストの扱いを定めない。code_challenge が無ければ変換する対象が無い。saniwa は、PKCE を使うなら code_challenge を必須とする規定 (4.3) に合わせ、code_challenge が無いのに code_challenge_method があるリクエストを invalid_request にする。
- 関係する要求: rfc7636/code-challenge/required
- 根拠にする制約:
  - session/pkce/method-without-challenge code_challenge が無いのに code_challenge_method があるリクエストを拒否する
- 根拠にする不変条件:
  - session/invariant/pkce-method-s256-only 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない

### saniwa/pkce/missing-verifier-rejected: code_challenge があるコードの交換で code_verifier が無ければ拒否する

- 理由: RFC 7636 の 4.6 は、code_verifier から計算した値が保持した code_challenge と等しくないときに invalid_grant を返すことを定める。code_verifier を提示しない交換が、この「等しくないとき」に当たるかを定める文は、取得した要求に無い。saniwa は、code_verifier が無ければ計算できず、保持した code_challenge と等しいとは言えないため、invalid_grant で拒否する。
- 関係する要求: rfc7636/verify/invalid-grant
- 根拠にする制約:
  - session/exchange/verifier-required code_challenge を持つコードの交換で code_verifier が無ければ、invalid_grant を返す
- 根拠にする不変条件:
  - なし

### saniwa/pkce/s256-only: code_challenge_method は S256 だけに対応し、plain と未知の方法を拒否する

- 理由: RFC 7636 は、S256 に対応できないときだけ plain を使ってよいとし (4.2)、plain を使わないことを SHOULD NOT で求め (7.2)、PKCE に対応するサーバーに S256 への対応を求める (7.2)。code_challenge_method を省略したときの既定は plain である (4.3)。saniwa は S256 だけに対応し、plain と未知の方法を invalid_request にする。code_challenge があって code_challenge_method が無いリクエストは、既定の plain の要求として拒否する。
- 関係する要求: rfc7636/code-challenge-method/default、rfc7636/code-challenge-method/plain-permitted、rfc7636/code-challenge-method/plain-should-not、rfc7636/code-challenge-method/s256-mandatory
- 根拠にする制約:
  - session/pkce/method-omitted code_challenge_method が省略されたリクエストは、既定の plain として拒否する
  - session/pkce/method-s256 code_challenge_method が S256 のリクエストだけを受け付け、plain と未知の方法を拒否する
- 根拠にする不変条件:
  - session/invariant/pkce-method-s256-only 受け付けたリクエストは、PKCE を使わないか、code_challenge と S256 の code_challenge_method を送っている。plain と未知の方法、省略 (既定は plain) と、code_challenge の無い code_challenge_method は受け付けない

### saniwa/prompt-create/no-duplicate-account: 登録済みのアカウントを再登録しない

- 理由: 登録済みのアカウントの再登録を扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。
- 関係する要求: oidc-prompt-create/prompt-create/client-may-request
- 根拠にする制約:
  - session/registration/new-account 登録済みのアカウントは再登録しない
- 根拠にする不変条件:
  - なし

### saniwa/prompt-create/registration-authenticates: 登録は認証を兼ねる

- 理由: create は登録したアカウントでログインした状態にする。登録は認証を兼ねるが、同意は別に必要とする。prompt=create の仕様に登録後のログイン状態と同意の扱いの規定が見当たらないため、saniwa が決めた。
- 関係する要求: oidc-prompt-create/prompt-create/client-may-request
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/create-prompt-honored prompt=create のとき、そのリクエスト内で登録したアカウント以外にコードを発行しない

### saniwa/prompt/length-bound: prompt の文字列の長さに上限を置く

- 理由: prompt の文字列の長さの上限を定める要求は取得したデータに無い。検査する入力の大きさを抑えるため、全体を64文字、1つの値を16文字までと決めた。
- 根拠にする制約:
  - session/prompt-param/format prompt の文字列は ASCII で64文字以下である
  - session/prompt-token/format prompt の1つの値は ASCII で16文字以下である
- 根拠にする不変条件:
  - なし

### saniwa/prompt/reject-unknown-value: 理解できない prompt の値はエラーにする

- 理由: Core 3.1.2.1 は、理解できない prompt の値に対して、エラーを返すか無視するかを MAY で選ばせている。無視すると、利用者が求めた画面の動作が黙って落ちるため、saniwa はエラー (invalid_request) を返すと決めた。
- 関係する要求: oidc-core/prompt/unknown-value
- 根拠にする制約:
  - session/prompt/unknown-value-rejected 理解できない prompt の値は、無視せずエラーにする
  - session/start/prompt-rejected prompt を分解できなければ、invalid_request の失敗にする
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/http-follow-rfc9700: http の redirect_uri は、より厳しい RFC 9700 に従って許さない

- 理由: OpenID Connect Core 1.0 の 3.1.2.1 は、機密クライアントに、OP が許せば http の redirect_uri を MAY で認める。RFC 9700 の 2.6 は、ネイティブクライアントのループバックを除いて、http スキームの redirect_uri を許すことを MUST NOT で禁じる。2つは食い違う。saniwa は、より厳しい RFC 9700 に従い、機密クライアントにも http を許さない。
- 関係する要求: oidc-core/redirect-uri/http-confidential、rfc9700/redirect-uri/no-http
- 根拠にする制約:
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/http-requires-host: http と https の redirect_uri は、権限部とホストを持つものに限る

- 理由: https:/callback や https:///callback は、RFC 3986 の構文では正しい URI である。しかし http と https の URI は、権限部のホストが送り先を決める。ホストが無いと、ループバックの判定とポートの照合の対象が定まらず、利用者のブラウザが別の送り先に読み替える恐れがある。saniwa は、http と https で権限部かホストが無い URI を、解釈できない URI として拒否する。独自スキームは、権限部やホストが無くてもよい。
- 根拠にする制約:
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/localhost-allowed-with-warning: ネイティブクライアントの localhost を許し、警告として集める

- 理由: RFC 8252 の 8.3 は localhost の使用を NOT RECOMMENDED とし、OpenID Connect Core 1.0 の 3.1.2.1 と OpenID Connect Dynamic Client Registration 1.0 の 2 は localhost を明示的に認める。推奨しないが認められているため、saniwa は登録を拒否せず、違反と区別した警告として集める。
- 関係する要求: oidc-core/redirect-uri/native-http、oidc-dcr/application-type/native-schemes、rfc8252/loopback/localhost-discouraged
- 根拠にする制約:
  - session/registration/native-localhost-warned ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/localhost-names-warned: 末尾の要素が localhost の名前も、localhost と同じ警告として集める

- 理由: *.localhost の名前 (app.localhost など) は、localhost の下位の名前として、ブラウザがループバックに解決する場合がある。ホストが localhost と等しいときだけ警告すると、app.localhost で警告を回避できる。saniwa は、ホストをピリオドで区切った最後の要素が localhost のときも、localhost と同じ警告として集める。ネイティブクライアントの http では、これらをループバックの表記に含めないため、登録を拒否する。https と独自スキームでは、ポートの例外の対象にならず、完全一致だけで照合する。
- 関係する要求: rfc8252/loopback/any-port、rfc8252/loopback/localhost-discouraged
- 根拠にする制約:
  - session/redirect-uri/localhost-name ホストの最後の要素が localhost である
  - session/registration/native-localhost-warned ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/localhost-port-exception: localhost にもポート番号の例外を適用する

- 理由: RFC 9700 の 2.1 と 4.1.3 は、ポート番号を無視してよい対象を localhost の URI と書き、RFC 8252 の 7.3 は、任意のポートを許す対象を loopback IP の redirect URI と書く。saniwa は、この2つを合わせて、ネイティブクライアントの http の redirect_uri で、ホストが loopback の IP リテラル (127.0.0.1、[::1]) か localhost のどれかであるものに、ポート番号の例外を適用すると読む。ポートの有無の違いも、ポートの違いとして扱う。スキームを限る理由は、ポートの例外を http のループバックだけに適用する判断が扱う。
- 関係する要求: rfc8252/loopback/any-port、rfc8252/loopback/localhost-discouraged、rfc9700/redirect-uri/exact-match、rfc9700/redirect-uri/localhost-port
- 根拠にする制約:
  - session/redirect-uri/http-loopback redirect_uri のスキームが http で、ホストが、ループバックのホストである
  - session/redirect-uri/loopback-hosts ループバックのホストは 127.0.0.1、[::1]、localhost とする
  - session/redirect-uri/loopback-port-exception ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする
- 根拠にする不変条件:
  - session/invariant/port-varies-only-native-loopback 発行したコードの redirect_uri が、登録済みの redirect_uri とポートだけ異なるのは、ネイティブクライアントの http のループバックのときだけである

### saniwa/redirect-uri/loopback-exception-http-only: ポートの例外は、登録側と要求側の両方が http のループバックのときだけ適用する

- 理由: RFC 8252 の 7.3 が任意のポートを許す loopback interface redirection は、http のリダイレクトである。ホストだけを見る判定は、https://127.0.0.1:8443/callback のようなネイティブクライアントの https の登録に、ポートの例外を広げてしまう。saniwa は、ポートの例外を、application_type が native で、登録側と要求側の両方のスキームが http で、ホストがループバックのときだけ適用する。登録時の規則は、https と独自スキームのホストがループバックでも、登録を拒否しない。これらは通常の URI として、ポートまで完全一致で照合する。登録を拒否しないのは、web クライアントが https://127.0.0.1:8443/callback を使う開発の構成と、独自スキームの権限部の使い方を、取得した要求に、これらを禁じるものが無いためである。
- 関係する要求: rfc8252/loopback/any-port、rfc8252/registration/loopback-exact-except-port、rfc9700/redirect-uri/localhost-port、rfc9700/redirect-uri/no-http
- 根拠にする制約:
  - session/redirect-uri/http-loopback redirect_uri のスキームが http で、ホストが、ループバックのホストである
  - session/redirect-uri/loopback-port-exception ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする
- 根拠にする不変条件:
  - session/invariant/port-varies-only-native-loopback 発行したコードの redirect_uri が、登録済みの redirect_uri とポートだけ異なるのは、ネイティブクライアントの http のループバックのときだけである
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される

### saniwa/redirect-uri/loopback-literal-hosts: ループバックは 127.0.0.1、[::1]、localhost の表記に限り、別表記は扱わない

- 理由: 127.1、2130706433、0x7f.0.0.1 などの IPv4 の別表記と、0:0:0:0:0:0:0:1 や ::ffff:127.0.0.1 などの IPv6 の別表記は、ブラウザが 127.0.0.1 や ::1 と解釈する場合がある。しかし RFC 3986 の構文では、IPv4 の別表記は登録名で、元の文字列は 127.0.0.1 と異なる。saniwa は正規化しないため、これらをループバックとして扱わず、ポートの例外の対象にしない。ネイティブクライアントが http で登録すると、ループバック以外の http として拒否する。
- 関係する要求: rfc3986/comparison/simple-string-identical、rfc8252/loopback/any-port
- 根拠にする制約:
  - session/redirect-uri/http-loopback redirect_uri のスキームが http で、ホストが、ループバックのホストである
  - session/redirect-uri/loopback-hosts ループバックのホストは 127.0.0.1、[::1]、localhost とする
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/lowercase-scheme-and-host: 大文字を含むスキームとホストの redirect_uri を登録で拒否する

- 理由: RFC 3986 は、スキームとホストが大文字小文字を区別せず、正規形は小文字で、生成する側は小文字を使うべきだとする。照合は文字列で行うため、大文字を含む表記は、同じ送り先を指す小文字の表記と一致しない。saniwa は大文字を小文字に正規化しない。大文字を含む表記を登録できると、同じ送り先を指す2つの登録が別の値として並び、一致しない要求が登録済みのクライアントから出る。このため、スキームかホストに ASCII の大文字を含む URI は、登録で拒否する。パスとクエリと userinfo の大文字は対象にしない。ホストのパーセントエンコードは、別の判断が拒否する。構文として正しい URI の解釈の失敗とは別の失敗の種類として返し、後続の規則は小文字のスキームとホストだけを比べればよいものとする。
- 関係する要求: rfc3986/host/case-insensitive、rfc3986/host/lowercase-producers、rfc3986/scheme/lowercase-canonical
- 根拠にする制約:
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/native-allows-https: ネイティブクライアントにも https の redirect_uri を許す

- 理由: OpenID Connect Dynamic Client Registration 1.0 の 2 は、ネイティブクライアントが登録できる redirect_uri を、独自スキームか http のループバックと書き、https を含まない。RFC 8252 の 7.2 は、claimed https スキームの URI を、可能なら他の方法より使うことを勧める。この食い違いについて、saniwa は、https の redirect_uri をネイティブクライアントにも許すと決めた。
- 関係する要求: oidc-dcr/application-type/native-schemes、rfc8252/claimed-https/prefer
- 根拠にする制約:
  - session/registration/native-http-loopback-only ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/no-custom-scheme: web クライアントには独自スキームの redirect_uri を許さない

- 理由: web クライアントが独自スキームの redirect_uri を登録することを禁じる要求は、取得した要求に無い。OpenID Connect Core 1.0 の 3.1.2.1 は別のスキームの使用を MAY で許し、OpenID Connect Dynamic Client Registration 1.0 の 2 は Implicit Grant を使う web クライアントに https だけを求める。独自スキームは端末上のアプリへ制御を戻すための仕組みであり、web クライアントは https のエンドポイントを使える。saniwa は、web クライアントには https だけを許し、独自スキームはネイティブクライアントにだけ許すと決めた。
- 関係する要求: oidc-core/redirect-uri/alternate-scheme、oidc-dcr/application-type/web-https、rfc6749/redirect-endpoint/tls
- 根拠にする制約:
  - session/registration/web-no-custom-scheme web クライアントは独自スキームの redirect_uri を登録しない
- 根拠にする不変条件:
  - session/invariant/web-secure-scheme web のクライアントに、https 以外のスキーム (http と独自スキーム) の redirect_uri でコードを発行しない

### saniwa/redirect-uri/no-percent-encoded-host: ホストにパーセントエンコードを含む redirect_uri を、すべてのスキームで拒否する

- 理由: ホストのパーセントエンコードは、RFC 3986 の構文では登録名の一部として正しい。しかしブラウザは、復号した名前に接続する。https://%6Cocalhost:8443/callback は、文字列として localhost と異なるため localhost の警告が出ず、https://%43lient.example/callback は、大文字を拒否する規則を回避する。saniwa は復号も正規化もしないため、文字列の比較では、復号した名前と別の URI になり、同じ送り先を指す複数の表記が並ぶ。このため、ホストにパーセントエンコードを含む URI は、すべてのスキームで解釈の失敗として拒否する。国際化ドメイン名は、xn-- で始まる ASCII の表記で登録する。userinfo、パス、クエリ、フラグメントのパーセントエンコードは、今までどおり受け入れる。失敗の種類は、構文の誤りと大文字の誤りとは別に持つ。登録では違反とし、照合では一致としない。
- 関係する要求: rfc3986/comparison/simple-string-identical、rfc3986/host/case-insensitive
- 根拠にする制約:
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/no-trailing-dot-host: ホストが末尾のドットで終わる redirect_uri を、すべてのスキームで拒否する

- 理由: RFC 3986 の構文では、client.example. や localhost. は登録名として正しい。しかしブラウザは、末尾のドットを無視して localhost. を localhost と同じ名前に、127.0.0.1. を 127.0.0.1 に解決する。saniwa は正規化しないため、これらはループバックの表記にも localhost の警告の対象にも当たらず、規則を回避できる。このため、ホストが末尾のドットで終わる URI は、すべてのスキームで解釈の失敗として拒否する。先頭のドット (.localhost) と、途中の空の要素 (a..b) は、末尾のドットを使った規則の回避にならないため、拒否しない。
- 関係する要求: rfc3986/comparison/simple-string-identical、rfc8252/loopback/any-port
- 根拠にする制約:
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/no-userinfo: userinfo を含む redirect_uri を許さない

- 理由: userinfo (user:password@ の部分) を含む URI は、ホストを読み誤らせるために使える (例は http://127.0.0.1@attacker.example/ で、ホストは attacker.example になる)。RFC 3986 の 3.2.1 と RFC 9110 の 4.2.4 は、userinfo の user:password の形式を deprecated とする。RFC 9110 の 4.2.4 は、http と https の URI を生成する送信者に userinfo を MUST NOT で禁じ、受信者に userinfo の存在を誤りとして扱うことを SHOULD で求める。送信者への禁止は OP に課す要求ではないが、受信者への要求は、OP が redirect_uri を受け取る立場に当てはまる。saniwa は、登録時に userinfo を含む URI を拒否し、照合では userinfo を含む URI を一致とみなさない。
- 関係する要求: rfc3986/userinfo/user-password-deprecated、rfc9110/userinfo/recipient-treat-as-error、rfc9110/userinfo/sender-must-not-generate、rfc9110/userinfo/user-password-deprecated
- 根拠にする制約:
  - session/redirect-uri/equal-except-port ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない
  - session/registration/no-userinfo redirect_uri は userinfo を含まない
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/parts: redirect_uri を権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメントに分けて判定する

- 理由: redirect_uri の規則は、文字列の前方一致や正規表現で判定せず、解釈した部品 (スキーム、権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメント) で判定する。解釈は外部関数に委ね、失敗を返せるものとする。
- 根拠にする制約:
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
  - session/uri-parts/fragment URI のフラグメントは ASCII の文字列である
  - session/uri-parts/host URI のホストは ASCII の文字列である
  - session/uri-parts/host-label ホストを区切った要素は ASCII の文字列である
  - session/uri-parts/path URI のパスは ASCII の文字列である
  - session/uri-parts/port URI のポートは ASCII の文字列である
  - session/uri-parts/query URI のクエリは ASCII の文字列である
  - session/uri-parts/scheme URI のスキームは ASCII の文字列である
  - session/uri-parts/scheme-label スキームを区切った要素は ASCII の文字列である
  - session/uri-parts/userinfo URI の userinfo は ASCII の文字列である
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/verbatim-text: redirect_uri を正規化せず、元の文字列の部分文字列に分ける

- 理由: RFC 3986 の 6.2.1 は、2つの URI が文字列として同一なら同等と結論してよいとし、文字ごとの比較をコードポイントごとに行うよう勧める。逆に、文字列が異なる URI が同等かは、正規化の規則に依存する。URI を部品に分けて比べるとき、正規化 (大文字小文字、パーセントエンコード、既定のポートの省略、パスのドットの除去、IP の別表記の統一) を行うと、元の文字列が異なる URI が同じ部品になり、完全一致の規則が崩れる。saniwa は正規化せず、各部品を元の文字列の部分文字列とし、部品を組み立て直すと元の文字列に戻るものとする。構文に合う URI は、パスの無い URI、既定のポートを明示した URI、クエリにアポストロフィを含む URI も含めて、解釈できる。別の表記の URI は、別の文字列として一致しない。
- 関係する要求: rfc3986/comparison/simple-string-codepoint、rfc3986/comparison/simple-string-identical
- 根拠にする制約:
  - session/redirect-uri/equal-except-port ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
  - session/redirect-uri/interpretation 解釈できない redirect_uri は、失敗として返す
  - session/redirect-uri/unparseable-no-match 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
- 根拠にする不変条件:
  - なし

### saniwa/registration/fixed-clients: 登録済みのクライアントを検査用の固定値とする

- 理由: クライアント c1 は application_type を省略し (web になる)、機密クライアントで、認証方法を省略し (client_secret_basic になる)、https://client.example/callback を登録する。c2 は web の公開クライアントで、認証方法は none とし、その末尾にスラッシュを足した値を登録する。c3 はネイティブの公開クライアントで、認証方法は none とし、独自スキームの com.example.app:/callback と http://127.0.0.1:8080/callback と https://127.0.0.1:8443/callback を登録する。c4 は web の機密クライアントで、認証方法は private_key_jwt とし、https://127.0.0.1:8443/callback を登録する。末尾のスラッシュだけが違う値、独自スキーム、ループバックのポートだけが違う値、web のクライアントの loopback のホストと、ネイティブクライアントの https の loopback のホスト (ポートの例外の対象にならない) を、完全一致の検査が区別できるようにするため、saniwa が決めた。機密クライアントと公開クライアント、既定の認証方法と明示した認証方法、対称の方式と非対称の方式を、クライアント認証の検査が区別できるようにするためにも、この組み合わせを決めた。
- 根拠にする制約:
  - session/registration/clients クライアントごとに application_type と client type と認証方法と登録済みの redirect_uri を固定する
- 根拠にする不変条件:
  - なし

### saniwa/request/authorization-outcome: 認可の結果をリクエストの状態に対応づける

- 理由: 認可の結果のうち、操作待ちは操作待ちの状態に、発行はコードの発行済みの状態に、拒否は失敗の状態に対応づける。結果と状態の対応を定める規定は、確認した節に見当たらないため、saniwa が決めた。
- 根拠にする制約:
  - session/exchange/downgrade-challenge-present code_challenge を持つコードは、ダウングレードの検査の対象にならない。code_verifier の照合は verifierMatches が扱う
  - session/exchange/no-challenge-nothing-to-verify code_challenge を持たないコードは、照合する値が無い。code_verifier の扱いは noDowngrade が決める
  - session/start/authorization-outcome 認可の結果を、リクエストの状態に対応づける
- 根拠にする不変条件:
  - なし

### saniwa/request/initial-state: リクエストの開始時は操作も選択も無い状態とする

- 理由: リクエストの開始時は、選択済みのアカウントも完了した操作も認証の記録も無い状態とする。開始時の状態を定める要求は取得したデータに無いため、saniwa が決めた。
- 根拠にする制約:
  - session/request/initial-state リクエストの開始時は操作も選択も無い状態とする
- 根拠にする不変条件:
  - なし

### saniwa/request/logout-midway: 途中のログアウトでは発行しない

- 理由: 操作の途中でログアウトされたら発行せず、再認証が必要な状態に戻る。途中のログアウトの扱いは確認した節に見当たらないため、saniwa が決めた。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/session-at-issuance 発行時点で、対象アカウントが開始元のブラウザにログインしている

### saniwa/request/pending-only: 操作の受け付け、取り消し、発行の完了は、操作待ちのリクエストだけに許す

- 理由: 発行済みか失敗のリクエストを、操作、取り消し、発行の完了で進める規定は、確認した節に見当たらない。saniwa は、操作待ちのリクエストだけを進めると決めた。
- 根拠にする制約:
  - session/cancel/pending-only 取り消せるのは、操作待ちのリクエストだけである
  - session/complete/pending-only 発行を完了できるのは、操作待ちのリクエストだけである
  - session/operation/pending-only 操作は、操作待ちのリクエストだけが受け付ける
- 根拠にする不変条件:
  - なし

### saniwa/request/same-browser: 開始元のブラウザだけが操作できる

- 理由: 操作をリクエストを開始したブラウザに限る規定は、確認した節に見当たらない。別のブラウザの操作でリクエストが進まないよう、saniwa が決めた。
- 根拠にする制約:
  - session/request/same-browser 操作は、リクエストを開始したブラウザからだけ受け付ける
- 根拠にする不変条件:
  - session/invariant/foreign-browser-denied 開始元と異なるブラウザの操作で、リクエストが進まない

### saniwa/target/candidate-priority: 対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める

- 理由: 対象アカウントの候補は、選択済みのアカウントがあればそれだけ、無ければ id_token_hint のアカウント、それも無ければログイン済みのアカウントとする。候補の優先順位を定める規定は、確認した節に見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/id-token-hint/error-if-other-user、oidc-core/prompt-select-account/ask
- 根拠にする制約:
  - session/target/candidates-hint-before-logged-in 選択済みが無ければ、id_token_hint のアカウントをログイン済みのアカウントより先に候補にする
  - session/target/candidates-selected-first 選択済みのアカウントがあれば、それだけを候補にする
- 根拠にする不変条件:
  - なし

### saniwa/target/undetermined-needs-login: 対象アカウントが決まらないときは、認証と同意が必要な状態として扱う

- 理由: 対象アカウントが決まっていないときは、認証も同意も必要な状態として扱い、次に必要な操作は認証とする。対象が決まらない状態の扱いは、確認した節に見当たらないため、saniwa が決めた。
- 根拠にする制約:
  - session/authentication/undetermined-needs-login 対象アカウントが決まらなければ、認証が必要とする
  - session/consent/undetermined-needs-consent 対象アカウントが決まらなければ、同意が必要とする
  - session/max-age/no-target-not-stale 対象アカウントが決まらなければ、期限切れの判定をしない
  - session/target/ready-or-login 必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める
- 根拠にする不変条件:
  - なし

## 違反と警告を集める規則

規則ごとに、制約の識別子、対象の項目、違反か警告かを示す。違反の値は制約の識別子で表し、名称と根拠は制約の定義から引く。前提の規則が成り立たないとき、その前提に依存する規則は「評価できない」として集め、成立にも違反にもしない。

### redirectUriFindings

- 規則の識別子の型: RegistrationRule
- 集まりの型: RegistrationFindings
- 前提の規則: UriInterpretable
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ [UriInterpretable、対象の項目 redirectUris、違反]
  - session/registration/no-fragment redirect_uri はフラグメントを含まない [NoFragment、対象の項目 redirectUris、違反、前提に依存]
  - session/registration/no-userinfo redirect_uri は userinfo を含まない [NoUserinfo、対象の項目 redirectUris、違反、前提に依存]
  - session/registration/web-no-http web クライアントは http の redirect_uri を登録しない [WebNoHttp、対象の項目 redirectUris、違反、前提に依存]
  - session/registration/web-no-custom-scheme web クライアントは独自スキームの redirect_uri を登録しない [WebNoCustomScheme、対象の項目 redirectUris、違反、前提に依存]
  - session/registration/native-http-loopback-only ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る [NativeHttpLoopbackOnly、対象の項目 redirectUris、違反、前提に依存]
  - session/registration/native-scheme-has-period ネイティブクライアントの独自スキームは、ピリオドを含む [NativeSchemeHasPeriod、対象の項目 redirectUris、違反、前提に依存]
  - session/registration/native-localhost-warned ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す [NativeLocalhostWarned、対象の項目 redirectUris、警告、前提に依存]

### registrationFindings

- 規則の識別子の型: RegistrationRule
- 集まりの型: RegistrationFindings
- 前提の規則: なし
  - session/registration/redirect-uris-present redirect_uri を1つ以上登録する [RedirectUrisPresent、対象の項目 redirectUris、違反]
  - session/registration/public-client-no-authentication 公開クライアントのトークンエンドポイントの認証方法は none である [PublicClientNoAuthentication、対象の項目 tokenEndpointAuthMethod、違反]
  - session/registration/confidential-client-authenticates 機密クライアントのトークンエンドポイントの認証方法は none ではない [ConfidentialClientAuthenticates、対象の項目 tokenEndpointAuthMethod、違反]
  - session/registration/native-client-is-public ネイティブのクライアントは公開クライアントとして登録する [NativeClientIsPublic、対象の項目 clientType、違反]
  - session/registration/client-secret-post-warned 認証方法に client_secret_post を選ばない。推奨されないが許す [ClientSecretPostWarned、対象の項目 tokenEndpointAuthMethod、警告]
  - session/registration/symmetric-secret-warned 機密クライアントの認証方法に、非対称の暗号を使う private_key_jwt を選ぶ。推奨されるが、共有の秘密を使う方法も許す [SymmetricSecretWarned、対象の項目 tokenEndpointAuthMethod、警告]

## モデルの外から呼ぶ関数と数えない制約

どのアクション、定数、不変条件からも呼ばれない関数の中の制約は、適用済みと数えない。モデルの外から呼ぶ関数は、公開する関数として宣言し、宣言したものは数える。

- 公開する関数:
  - registrationFindings
- 数えなくなった制約:
  - なし

## 未対応の一覧

OP が主体か主体が明示されていない必須の要求のうち、適用する制約か確認する不変条件が無いものを、理由つきで載せる。

- oidc-core/max-age/auth-time-claim: 不変条件が無い。ID Token を生成しないため、auth_time が含まれることを確認する不変条件は無い。認可コードに認証時刻を記録することまでを扱う。
- oidc-core/prompt-consent/error-if-cannot: 不変条件が無い。同意を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=consent は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。
- oidc-core/prompt-login/error-if-cannot: 不変条件が無い。再認証できない場合のうち、利用者の取り消しは access_denied で失敗にし (cancelRequest)、id_token_hint と異なるアカウントでのログインは login_required で失敗にする (hintMismatch と settle)。prompt=login は prompt=none と併用できず、この併用は invalid_request で拒否する。これらの失敗を確認する不変条件は無く、到達確認 (reachCancelled、reachHintMismatch、reachConflictRejected) で到達できることだけを確認する。
- oidc-core/prompt-select-account/error-if-cannot: 不変条件が無い。選択を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=select_account は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。
- oidc-core/token-request/oidc-request: 制約と不変条件が無い。モデルのコードは、認可リクエストが OpenID Connect の認証リクエストか OAuth 2.0 の認可リクエストかを区別しない。ID Token も生成しないため、OpenID Connect の認証リクエストに対して発行されたコードかを確認する制約も不変条件も無い。
- rfc6749/client-password/basic-support: 不変条件が無い。client_secret_basic で提示した認証が、機密クライアントの交換を成功させることは、到達確認 (reachConfidentialExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。HTTP Basic の Authorization ヘッダーの解釈は、モデルに HTTP が無いため扱わない。
- rfc6749/client-password/brute-force: 制約と不変条件が無い。クライアントパスワードを使うエンドポイントを総当たり攻撃から保護することは、試行の回数や間隔と、アカウントのロックなどの対策がモデルに無いため、制約も、確認する不変条件も無い。
- rfc6749/client-password/not-in-uri: 制約と不変条件が無い。クライアント認証のパラメーターをリクエスト URI に含めないことは、モデルに HTTP のリクエストの形式が無いため、制約も、確認する不変条件も無い。認証情報の提示は、認証方法と照合の結果だけを持つ。
- rfc6749/error-response/error-code: 制約と不変条件が無い。エラーコードは RedirectError の列挙値で表す。エラー応答の error パラメーターとしての必須と、ASCII の1つのコードであることは、モデルに応答の形式が無いため、制約も不変条件も無い。
- rfc6749/redirect-endpoint/no-fragment: 不変条件が無い。フラグメントを含まないことは、登録時の規則 (registrationFindings) で確認する。モデルの検査の代表値にフラグメントを含む値は無く、モデル検査の不変条件では確認していない。
- rfc6749/token-error/invalid-client-401-must: 制約と不変条件が無い。クライアント認証の失敗は ClientAuthError (invalid_client に当たる) で表すが、モデルに HTTP の応答が無いため、401 と WWW-Authenticate を返す制約も、確認する不変条件も無い。
- rfc7636/code-challenge/bind-to-code: 制約が無い。code_challenge と code_challenge_method を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。code_challenge_method は認可リクエストに保持するが、S256 だけを受け付けるため、認可コードには S256 を保持する。交換で照合する不変条件 (exchangeBound) が、code_challenge の紐づけの欠落を間接的に検出する。
- rfc7636/code-challenge/no-expose: 制約と不変条件が無い。code_challenge を他者が取り出せる形でクライアントのリクエストに含めないことは、モデルに通信の経路と第三者が無いため、扱っていない。
- rfc7636/verify/continue: 不変条件が無い。一致したときに交換が続行することは、成功の経路に到達できること (到達確認 reachExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。

## 適用しない要求の一覧

OP が主体でない要求と、任意の要求のうち、どの制約も不変条件も参照しないものを、理由つきで載せる。

- oidc-core/redirect-uri/required: RP が主体である。モデルの認可リクエストは redirect_uri を必ず持つ。
- oidc-core/token-request/redirect-uri-omitted: MAY で、モデルの交換は redirect_uri を必ず持つため、未指定の場合を扱わない。
- oidc-dcr/application-type/web-no-localhost: Implicit Grant を使う web クライアントに限る要求で、RP が主体である。モデルにグラント種別が無いため適用しない。web クライアントのホスト名の localhost は、設計判断により制限しない。
- oidc-dcr/token-endpoint-auth-method/extensions: MAY で、拡張が他の認証方法を定めてよいという許可である。モデルの認証方法は5つに限る (設計判断 fiveAuthMethods)。
- rfc6749/client-auth/any-form: MAY で認可サーバーが主体だが、モデルが扱う認証方法は OpenID Connect が定める5つに限る (設計判断 fiveAuthMethods)。他の形式の認証は受け付けない。
- rfc6749/client-auth/public-may-establish: MAY で認可サーバーが主体だが、saniwa は公開クライアントに認証方法を定めない (設計判断 publicClientsUseNone)。公開クライアントの認証方法は none に限る。
- rfc6749/redirect-endpoint/warn-without-tls: SHOULD で OP が主体だが、TLS を使えないときの警告は、画面の表示であり、ヘッドレスなモデルの範囲外である。redirect_uri は型の制約で https だけに限る。
- rfc6749/redirect-error/inform-owner: SHOULD で OP が主体だが、資源所有者にエラーを知らせる画面の表示は、画面を持たないヘッドレスなモデルの範囲外である。リダイレクトを伴わない失敗は、失敗の状態として呼び出し側に返す。
- rfc6749/token-error/invalid-client-401-may: MAY で、HTTP の応答がモデルに無いため、401 を返す処理が無い。クライアント認証の失敗は ClientAuthError で表す。
- rfc7636/code-verifier/entropy: SHOULD で RP が主体である。code_verifier の生成はモデルに無く、代表値だけで検査する。
- rfc7636/s256/client-must-use: RP が主体で、クライアントの義務である。認可サーバーの動作は、S256 以外の code_challenge_method を拒否する制約が扱う。
- rfc8252/loopback/bind-both: RECOMMENDED で RP が主体である。ループバックへの束縛はクライアントの動作で、OP の動作ではない。
- rfc8252/loopback/ip-version: SHOULD NOT で RP が主体である。クライアントが IP のバージョンを仮定しないことはクライアントの動作で、OP の動作ではない。
- rfc8252/loopback/listen-only-loopback: 語なしで RP が主体である。ループバックのインターフェースだけで待ち受けることはクライアントの動作で、OP の動作ではない。
- rfc8252/registration/platform-info: MAY で OP が主体だが、OS 固有の識別情報の登録はモデルに無い。
- rfc9110/userinfo/sender-must-not-generate: 主体が送信者で、OP への要求ではない。OP は redirect_uri を受け取る側であり、登録と照合で userinfo を拒否する。この拒否は、userinfo を拒否する設計判断が扱う。

## 判断の例外の一覧

制約の外に判断を持つ関数を、理由つきで許した一覧。

- eventsOf: 検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、操作の可否は決めない。
- issuanceOf: 検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、発行の可否は決めない。
