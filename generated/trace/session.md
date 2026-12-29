# session: 規格の要求と制約の対応

- 形式: saniwa-trace/1
- ハッシュ: sha256:7a410b55a0ae164c005b9957baf51de8e4f62be1442f0b16b2966c6f62d24147
- 要求 56 件、設計判断 18 件、制約 67 件、不変条件 16 件、変異 19 件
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
  - session/prompt/create-alone create を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求どおりに適用する
  - session/prompt/none-alone none を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/conflict-rejected none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない [conflictRejected]。要求どおりに適用する
- 検出する変異:
  - acceptConflict: none や create と他の値の併用を拒否しない (不変条件 conflictRejected)

#### oidc-core/auth-request/sub-other-user: 別の利用者のトークンを返さない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: sub を指定した要求。別の利用者に有効なセッションがあっても適用 (原文は「even if they have an active session」と読める。この句は取得結果から)
- 節: 3.1.2.2 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation
- 引用: The Authorization Server MUST NOT reply with an ID Token or Access Token for a different user (原文を取得して照合した)
- 適用する制約:
  - session/hint/subject-mismatch id_token_hint の利用者と異なるアカウントには肯定応答を返さない [条件、関数 hintMismatch]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/hint-honored id_token_hint と異なるアカウントにコードを発行しない [hintHonored]。要求どおりに適用する
- 検出する変異:
  - ignoreHint: id_token_hint と異なるアカウントを拒否しない (不変条件 hintHonored)

#### oidc-core/auth-request/sub-positive-only: sub が指す利用者のときだけ肯定応答を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: ID Token に対して sub が特定の値で要求されたとき
- 節: 3.1.2.2 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation
- 引用: the Authorization Server MUST only send a positive response if the End-User identified by that sub value (原文を取得して照合した)
- 適用する制約:
  - session/hint/subject-mismatch id_token_hint の利用者と異なるアカウントには肯定応答を返さない [条件、関数 hintMismatch]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/hint-honored id_token_hint と異なるアカウントにコードを発行しない [hintHonored]。要求どおりに適用する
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
  - session/authentication/target-not-logged-in 対象アカウントがログインしていなければ、認証を試みる [条件、関数 sessionMissing]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/session-at-issuance 発行時点で、対象アカウントが開始元のブラウザにログインしている [sessionAtIssuance]。要求どおりに適用する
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
  - session/error-code/login-required 再認証できないときは login_required を返す [条件、関数 errorFor]。要求どおりに適用する
  - session/prompt-none/no-waiting prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する [条件、関数 authorize]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/none-never-pending prompt=none のリクエストが操作待ちにならない [nonePendingNever]。要求どおりに適用する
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
  - session/invariant/none-never-pending prompt=none のリクエストが操作待ちにならない [nonePendingNever]。要求どおりに適用する
- 検出する変異:
  - pendingForNone: prompt=none でも操作が必要なら操作待ちにする (不変条件 nonePendingNever)

#### oidc-core/error-code/account-selection-multiple-accounts: 利用者が複数のアカウントで認証済みのことがある

- 強さ: MAY (任意)
- 主体: 利用者
- 条件: account_selection_required の定義
- 節: 3.1.2.6 https://openid.net/specs/openid-connect-core-1_0.html#AuthError
- 引用: The End-User MAY be authenticated at the Authorization Server with different associated accounts, but the (原文を取得して照合した)
- 適用する制約:
  - なし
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
  - session/error-code/account-selection-required 選択を得られないときは account_selection_required を返す [条件、関数 errorFor]。要求どおりに適用する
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
  - なし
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
  - session/max-age/has-authentication アカウントの最後の認証の記録がある [条件、関数 expiredAuth]。要求どおりに適用する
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
  - session/prompt/value-consent consent を prompt=consent として解釈する [条件、関数 promptOfToken]。要求どおりに適用する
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
- 未対応: 不変条件が無い。理由: prompt=consent は prompt=none と併用できないため、同意を得られない場合に当たるのは利用者が操作を取り消したときだけである。同意を得られないことを表す不変条件は無い。
- 適用する制約:
  - session/error-code/consent-required 同意を得られないときは consent_required を返す [条件、関数 errorFor]。要求どおりに適用する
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
  - session/prompt/value-login login を prompt=login として解釈する [条件、関数 promptOfToken]。要求どおりに適用する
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
- 未対応: 不変条件が無い。理由: prompt=login は prompt=none と併用できないため、再認証できない場合に当たるのは利用者が操作を取り消したときだけである。再認証できないことを表す不変条件は無い。
- 適用する制約:
  - session/error-code/login-required 再認証できないときは login_required を返す [条件、関数 errorFor]。要求どおりに適用する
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
  - なし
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
  - session/prompt/value-none none を prompt=none として解釈する [条件、関数 promptOfToken]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/none-never-pending prompt=none のリクエストが操作待ちにならない [nonePendingNever]。要求どおりに適用する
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
  - session/prompt/value-select-account select_account を prompt=select_account として解釈する [条件、関数 promptOfToken]。要求どおりに適用する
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
- 未対応: 不変条件が無い。理由: prompt=select_account は prompt=none と併用できないため、選択を得られない場合に当たるのは利用者が操作を取り消したときだけである。選択を得られないことを表す不変条件は無い。
- 適用する制約:
  - session/error-code/account-selection-required 選択を得られないときは account_selection_required を返す [条件、関数 errorFor]。要求どおりに適用する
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
  - なし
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
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### oidc-core/redirect-uri/https: 認可コードフローでは https スキームを使う

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: Authorization Code Flow (原文は「When using this flow」)
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: When using this flow, the Redirection URI SHOULD use the https scheme (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/scheme-and-fragment redirect_uri は https のスキームで、フラグメントを含まない [型の制約、型 RedirectUri]。要求より厳しくする。理由: SHOULD を例外なく適用し、https 以外のスキームを許さない。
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
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: The Authorization Server MUST validate the Token Request as follows: (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match 交換の client_id は、コードの発行先の値と一致する [条件、関数 clientMatches]。要求どおりに適用する
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求どおりに適用する
  - session/exchange/verifier-match code_verifier から計算した code_challenge が、保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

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
  - session/prompt/value-create create を prompt=create として解釈する [条件、関数 promptOfToken]。要求どおりに適用する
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

### RFC 6749

- 識別子: rfc6749
- 版: RFC 6749
- URL: https://www.rfc-editor.org/rfc/rfc6749.html
- 強さの語の解釈の宣言: 節 1.9 https://www.rfc-editor.org/rfc/rfc6749.html#section-1.9
  - 引用: are to be interpreted as described in [RFC2119] (原文を取得して照合した)

#### rfc6749/code/reuse-denied: 使用済みの認可コードを拒否する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可コードが2回以上使われたとき
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: If an authorization code is used more than once, the authorization server MUST deny the request (原文を取得して照合した)
- 適用する制約:
  - session/code/replay-denied 使用済みの認可コードの再提示を拒否する [条件、関数 replayDetected]。要求どおりに適用する
  - session/code/used-state 認可コードの使用済みは、コードの状態から読み取る [条件、関数 isUsed]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/single-exchange 1つのコードの交換は最大1回成功する [singleExchange]。要求どおりに適用する
- 検出する変異:
  - allowCodeReuse: 使用済みコードの再提示を拒否しない (不変条件 singleExchange)

#### rfc6749/code/revoke-tokens-on-reuse: 再提示されたコードのトークンを失効させる

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 認可コードが2回以上使われたとき。可能な場合 (when possible)
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: the authorization server MUST deny the request and SHOULD revoke (when possible) all tokens previously issued (原文を取得して照合した)
- 適用する制約:
  - session/code/revoke-tokens 再提示されたコードから発行したトークンを失効させる [条件、関数 revokeTokensOf]。要求より厳しくする。理由: SHOULD を必ず適用する。可能な場合に限る条件を設けず、すべて失効させる。
- 確認する不変条件:
  - session/invariant/replay-revokes-tokens 再提示されたコードのトークンは有効でない [replayRevokesTokens]。要求より厳しくする。理由: SHOULD を必ず適用する。可能な場合に限る条件を設けない。
- 検出する変異:
  - keepTokensOnReplay: 再提示でもトークンを失効させない (不変条件 replayRevokesTokens)

#### rfc6749/error-response/access-denied: access_denied の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: access_denied の定義
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: The resource owner or authorization server denied the request. (原文を取得して照合した)
- 適用する制約:
  - なし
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
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/redirect-endpoint/no-fragment: リダイレクトエンドポイントにフラグメントを含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: なし
- 節: 3.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2
- 引用: The endpoint URI MUST NOT include a fragment component. (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/scheme-and-fragment redirect_uri は https のスキームで、フラグメントを含まない [型の制約、型 RedirectUri]。要求どおりに適用する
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
  - session/registration/redirect-uris クライアントごとに登録済みの redirect_uri を固定する [定数、定数 registeredRedirects]。要求より厳しくする。理由: 登録を求める対象を公開クライアントなどに絞らず、すべてのクライアントに登録を求める。クライアントの種別が未実装のため。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求より厳しくする。理由: 登録を求める対象をすべてのクライアントにする。クライアントの種別が未実装のため。
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc6749/redirect-endpoint/tls: リダイレクトエンドポイントに TLS を求める

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: response type が "code" か "token" のとき、または、リダイレクトが機微な認証情報を開かれたネットワーク上で送るとき
- 節: 3.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2.1
- 引用: The redirection endpoint SHOULD require the use of TLS as described in Section 1.6 (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/scheme-and-fragment redirect_uri は https のスキームで、フラグメントを含まない [型の制約、型 RedirectUri]。要求より厳しくする。理由: SHOULD を例外なく適用し、https 以外のスキームを許さない。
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
  - session/destination/known-client client_id が登録済みでなければ、リダイレクトしない [条件、関数 checkDestination]。要求どおりに適用する
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求どおりに適用する
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc6749/token-request/client-id-match: コードの発行先の client_id を確認する

- 強さ: MUST (必須)
- 主体: OP
- 条件: アクセストークンリクエストを受け取ったとき。リスト項目: 「ensure that the authorization code was issued to the authenticated confidential client, or if the client is public, ensure that the code was issued to "client_id" in the request」
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: The authorization server MUST: (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match 交換の client_id は、コードの発行先の値と一致する [条件、関数 clientMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc6749/token-request/redirect-uri-match: redirect_uri が認可リクエストの値と一致することを確認する

- 強さ: MUST (必須)
- 主体: OP
- 条件: アクセストークンリクエストを受け取ったとき。リスト項目: 「ensure that the "redirect_uri" parameter is present if the "redirect_uri" parameter was included in the initial authorization request as described in Section 4.1.1, and if included ensure that their values are identical」
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: The authorization server MUST: (原文を取得して照合した)
- 適用する制約:
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

### RFC 7636

- 識別子: rfc7636
- 版: RFC 7636
- URL: https://www.rfc-editor.org/rfc/rfc7636.html
- 強さの語の解釈の宣言: 節 2 https://www.rfc-editor.org/rfc/rfc7636.html#section-2
  - 引用: interpreted with their natural language meanings (原文を取得して照合した)

#### rfc7636/code-challenge/bind-to-code: code_challenge を認可コードに紐づける

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可レスポンスで認可コードを発行するとき
- 節: 4.4 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4
- 引用: it MUST associate the "code_challenge" and "code_challenge_method" values with the authorization code (原文を取得して照合した)
- 未対応: 制約が無い。理由: code_challenge を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。交換で照合する不変条件が、紐づけの欠落を間接的に検出する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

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

#### rfc7636/code-verifier/entropy: code_verifier に十分なエントロピーを持たせる

- 強さ: SHOULD (推奨)
- 主体: RP
- 条件: なし (NOTE 内)
- 節: 4.1 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.1
- 引用: The code verifier SHOULD have enough entropy to make it impractical to guess the value (原文を取得して照合した)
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
  - session/model/code-verifier-representatives code_verifier を代表値で検査する [型の抽象 (Quint 向け)、型の抽象 CodeVerifier]。要求の一部だけを適用する。理由: 形式の検査は境界での検証として扱い、検査には代表値だけを使う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/s256/client-must-use: クライアントは S256 を使える限り S256 を使う

- 強さ: MUST (必須)
- 主体: RP
- 条件: S256 を使えるとき
- 節: 4.2 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2
- 引用: If the client is capable of using "S256", it MUST use "S256" (原文を取得して照合した)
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
  - session/code-challenge/format code_challenge は SHA-256 の base64url で43文字である [型の制約、型 CodeChallenge]。要求どおりに適用する
  - session/digest/length ダイジェストは SHA-256 の32バイトである [型の制約、型 Digest]。要求どおりに適用する
  - session/exchange/verifier-match code_verifier から計算した code_challenge が、保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
  - session/model/code-challenge-representatives code_challenge を代表値で検査する [型の抽象 (Quint 向け)、型の抽象 CodeChallenge]。要求の一部だけを適用する。理由: 計算結果の形式の検査は境界での検証として扱い、検査には代表値だけを使う。
  - session/model/s256-table S256 の計算を代表値の対応表に置き換える [関数の抽象 (Quint 向け)、関数の抽象 s256Challenge]。要求の一部だけを適用する。理由: SHA-256 と base64url の計算を、代表値の対応表に置き換える。
  - session/s256/ascii code_verifier を ASCII のバイト列にする [外部の計算、外部関数 asciiBytes]。要求どおりに適用する
  - session/s256/base64url ダイジェストをパディングなしの base64url にする [外部の計算、外部関数 base64url]。要求どおりに適用する
  - session/s256/sha256 バイト列の SHA-256 を計算する [外部の計算、外部関数 sha256]。要求どおりに適用する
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
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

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
  - session/redirect-uri/scheme-and-fragment redirect_uri は https のスキームで、フラグメントを含まない [型の制約、型 RedirectUri]。要求の一部だけを適用する。理由: 認可レスポンスの宛先が https であることだけを保証する。応答の送信はモデルに無い。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc9700/redirect-uri/exact-match: redirect_uri を文字列の完全一致で比較する

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントの redirection URI を登録済みの URI と比較するとき。例外はネイティブアプリの localhost URI のポート番号 (4.1.3 を参照)
- 節: 2.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1
- 引用: authorization servers MUST utilize exact string matching except for port numbers in localhost redirection URIs (原文を取得して照合した)
- 適用する制約:
  - session/model/redirect-uri-representatives redirect_uri を3つの代表値で検査する [型の抽象 (Quint 向け)、型の抽象 RedirectUri]。要求の一部だけを適用する。理由: 完全一致の判定を、3つの代表値の同一性と相違で確認する。
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求より厳しくする。理由: ネイティブアプリの localhost の redirect_uri でポート番号だけを変えてよい例外を設けず、例外なく完全一致にする。クライアントの種別が未実装のため。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる [invalidDestinationNotRedirected]。要求より厳しくする。理由: ネイティブアプリの localhost の redirect_uri の例外を設けず、例外なく完全一致にする。
- 検出する変異:
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)

#### rfc9700/redirect-uri/no-http: http スキームの redirect_uri を許さない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: http スキームの redirection URI。例外は loopback interface redirection を使うネイティブクライアント (RFC 8252 の 7.3)
- 節: 2.6 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.6
- 引用: authorization servers MUST NOT allow redirection URIs that use the http scheme except for native clients (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: http スキームを許さないことは、redirect_uri の型の制約で保証する。モデル検査の代表値に http の値が無く、不変条件では確認していない。
- 適用する制約:
  - session/redirect-uri/scheme-and-fragment redirect_uri は https のスキームで、フラグメントを含まない [型の制約、型 RedirectUri]。要求より厳しくする。理由: クライアントの種別 (ウェブとネイティブ) が未実装のため、ループバックを使うネイティブクライアントの例外を設けず、例外なく拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

## 設計判断

### saniwa/account-selection/required-when-ambiguous: 対象が決まらないとき選択を必須とする

- 理由: ログイン済みが複数あり対象が決まらないとき、prompt が無くても選択を必須とする。prompt が無いときの扱いは確認した節に見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/prompt-select-account/ask
- 根拠にする制約:
  - session/prompt-select-account/ambiguous-target 候補が複数で対象が決まらないなら、prompt が無くても選択を求める
  - session/target/sole-candidate 対象アカウントは、候補がちょうど1つのときだけ決まる
- 根拠にする不変条件:
  - なし

### saniwa/code/lifetime: 認可コードの有効期間を2秒とする

- 理由: 認可コードの有効期間を定める要求は、取得した要求のデータに含まれない。モデル検査の論理時刻で期限切れに到達できるよう、2秒 (論理時刻の2目盛り) と決めた。
- 根拠にする制約:
  - session/code/lifetime 認可コードの有効期間を2秒とする
  - session/exchange/not-expired 有効期限を過ぎた認可コードは交換できない
- 根拠にする不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する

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

### saniwa/login/known-account-only: 登録済みのアカウントだけがログインできる

- 理由: 未登録のアカウントのログインを扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。
- 根拠にする制約:
  - session/login/known-account 登録済みのアカウントだけが認証できる
- 根拠にする不変条件:
  - なし

### saniwa/login/selected-account-only: 選択済みのアカウントだけが認証できる

- 理由: 選択済みのアカウント以外の認証を扱う規定は、確認した節に見当たらないため、saniwa は拒否すると決めた。
- 根拠にする制約:
  - session/login/selected-account 選択済みのアカウントがあれば、そのアカウントだけが認証できる
- 根拠にする不変条件:
  - なし

### saniwa/max-age/reauth-within-request: リクエスト内の再認証で max_age を満たしたとみなす

- 理由: そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた。
- 関係する要求: oidc-core/max-age/reauthenticate
- 根拠にする制約:
  - session/max-age/login-not-older ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である
  - session/max-age/record-of-account リクエスト内の認証の記録は、対象アカウントのものだけを残す
  - session/max-age/request-login-recorded このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている
- 根拠にする不変条件:
  - session/invariant/max-age-honored 発行時点の認証からの経過時間が max_age を超えないか、そのリクエスト内で対象アカウントが認証した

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

### saniwa/operation/order: 操作の順序

- 理由: 操作の順序は create、select_account、login、consent とする。確認した節 (Core 3.1.2.1 から 3.1.2.3 と prompt=create の仕様) に順序の規定が見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/prompt-consent/ask、oidc-core/prompt-select-account/ask、oidc-prompt-create/prompt-create/client-may-request
- 根拠にする制約:
  - session/operation-order/consent login の次に consent を判定する
  - session/operation-order/create create を最初に判定する
  - session/operation-order/login select_account の次に login を判定する
  - session/operation-order/select-account create の次に select_account を判定する
  - session/operation/next-only 次に必要な操作と一致する操作だけを受け付ける
- 根拠にする不変条件:
  - なし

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

### saniwa/redirect-uri/no-custom-scheme: 独自スキームの redirect_uri を許さない

- 理由: 独自スキームの redirect_uri を禁じる要求は、取得した要求に無い。クライアントの種別 (ウェブとネイティブ) が未実装のため、saniwa は今のところ独自スキームを例外なく許さない。
- 関係する要求: rfc6749/redirect-endpoint/tls
- 根拠にする制約:
  - session/redirect-uri/scheme-and-fragment redirect_uri は https のスキームで、フラグメントを含まない
- 根拠にする不変条件:
  - なし

### saniwa/registration/fixed-redirect-uris: 登録済みの redirect_uri を検査用の固定値とする

- 理由: クライアント c1 には https://client.example/callback を、c2 にはその末尾にスラッシュを足した値を登録する。末尾のスラッシュだけが違う値を、完全一致の検査が区別できるようにするため、saniwa が決めた。
- 根拠にする制約:
  - session/registration/redirect-uris クライアントごとに登録済みの redirect_uri を固定する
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

### saniwa/request/same-browser: 開始元のブラウザだけが操作できる

- 理由: 操作をリクエストを開始したブラウザに限る規定は、確認した節に見当たらない。別のブラウザの操作でリクエストが進まないよう、saniwa が決めた。
- 根拠にする制約:
  - session/request/same-browser 操作は、リクエストを開始したブラウザからだけ受け付ける
- 根拠にする不変条件:
  - session/invariant/foreign-browser-denied 開始元と異なるブラウザの操作で、リクエストが進まない

## 未対応の一覧

OP が主体で必須の要求のうち、適用する制約か確認する不変条件が無いものを、理由つきで載せる。

- oidc-core/max-age/auth-time-claim: 不変条件が無い。ID Token を生成しないため、auth_time が含まれることを確認する不変条件は無い。認可コードに認証時刻を記録することまでを扱う。
- oidc-core/prompt-consent/error-if-cannot: 不変条件が無い。prompt=consent は prompt=none と併用できないため、同意を得られない場合に当たるのは利用者が操作を取り消したときだけである。同意を得られないことを表す不変条件は無い。
- oidc-core/prompt-login/error-if-cannot: 不変条件が無い。prompt=login は prompt=none と併用できないため、再認証できない場合に当たるのは利用者が操作を取り消したときだけである。再認証できないことを表す不変条件は無い。
- oidc-core/prompt-select-account/error-if-cannot: 不変条件が無い。prompt=select_account は prompt=none と併用できないため、選択を得られない場合に当たるのは利用者が操作を取り消したときだけである。選択を得られないことを表す不変条件は無い。
- rfc7636/code-challenge/bind-to-code: 制約が無い。code_challenge を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。交換で照合する不変条件が、紐づけの欠落を間接的に検出する。
- rfc7636/code-challenge/no-expose: 制約と不変条件が無い。code_challenge を他者が取り出せる形でクライアントのリクエストに含めないことは、モデルに通信の経路と第三者が無いため、扱っていない。
- rfc7636/verify/continue: 不変条件が無い。一致したときに交換が続行することは、成功の経路に到達できること (到達確認 reachExchange) で確認する。到達確認は不変条件ではないため、確認する不変条件は無い。
- rfc9700/redirect-uri/no-http: 不変条件が無い。http スキームを許さないことは、redirect_uri の型の制約で保証する。モデル検査の代表値に http の値が無く、不変条件では確認していない。

## 判断の例外の一覧

制約の外に判断を持つ関数を、理由つきで許した一覧。

- completeRequest: リクエストの状態が Pending でないときの拒否は、状態の直和型の分岐で決まり、条件式を持たない。発行するかどうかの条件は authorize が持つ。
- eventsOf: 検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、操作の可否は決めない。
- issuanceOf: 検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、発行の可否は決めない。
