# session: モデル検査から外れた内容

Quint の検査は、次の抽象を前提にしている。抽象で置き換えた具体定義の内容は、モデル検査では確認していない。

## 確認した範囲

- loopbackHosts: 3 個の値の集合から選ぶ
- accountIds: 2 個の値の集合から選ぶ
- browserIds: 2 個の値の集合から選ぶ
- clientCandidates: 5 個の値の集合から選ぶ
- requestIds: 2 個の値の集合から選ぶ
- codeIds: 2 個の値の集合から選ぶ
- tokenIds: 3 個の値の集合から選ぶ
- maxAgeChoices: 3 個の値の集合から選ぶ
- hintChoices: 3 個の値の集合から選ぶ
- uriChoices: 11 個の値の集合から選ぶ
- promptChoices: 14 個の値の集合から選ぶ
- verifierChoices: 3 個の値の集合から選ぶ
- scenarioChoices: 6 個の値の集合から選ぶ
- challengeProvidedChoices: 2 個の値の集合から選ぶ
- challengeMethodChoices: 4 個の値の集合から選ぶ
- verifierGivenChoices: 2 個の値の集合から選ぶ
- presentationChoices: 9 個の値の集合から選ぶ
- 時刻: 0 から maxTime までの整数。期間は秒を論理時刻の目盛りとして扱う

## 型の抽象

- RedirectUri: URI 型 (スキームの制限なし、制約 session/redirect-uri/absolute の根拠 rfc6749/redirect-endpoint/absolute-uri)を代表値 11 個 (uri_callback、uri_callback_slash、uri_attacker、uri_http、uri_custom、uri_loopback、uri_loopback_port、uri_loopback_path、uri_loopback_host、uri_web_loopback、uri_web_loopback_port) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。解釈できない URI (構文に合わない文字列、大文字を含むスキームとホスト、ホストの無い http) と、別表記の URI (大文字小文字、パーセントエンコード、既定のポートの明示、パスの無い URI、IPv6 の別表記) と、userinfo とフラグメントを含む URI は代表値に無く、検査していない。完全一致と、ポート以外の部品の一致だけを扱う。
- UriScheme: 文字列型 (文字集合 ascii、制約 session/uri-parts/scheme の根拠 saniwa/redirect-uri/parts)を代表値 3 個 (scheme_https、scheme_http、scheme_custom) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。スキームは3つの代表値だけを扱う。大文字小文字の違いと、他のスキームは検査していない。
- UriHost: 文字列型 (文字集合 ascii、制約 session/uri-parts/host の根拠 saniwa/redirect-uri/parts)を代表値 6 個 (host_client、host_attacker、host_none、host_v4、host_v6、host_localhost) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。ホストは6つの代表値だけを扱う。大文字小文字の違いと、ホストの接尾辞だけが異なる値と、IPv6 の別表記は検査していない。
- UriPath: 文字列型 (文字集合 ascii、制約 session/uri-parts/path の根拠 saniwa/redirect-uri/parts)を代表値 3 個 (path_callback、path_callback_slash、path_other) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。パスは3つの代表値だけを扱う。パーセントエンコードの違いと、ドット区間を含む値は検査していない。
- UriPort: 文字列型 (文字集合 ascii、制約 session/uri-parts/port の根拠 saniwa/redirect-uri/parts)を代表値 4 個 (port_8080、port_9090、port_8443、port_9443) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。ポートは4つの代表値だけを扱う。既定のポートの明示と、先頭に0を持つ値は検査していない。
- UriUserinfo: 文字列型 (文字集合 ascii、制約 session/uri-parts/userinfo の根拠 saniwa/redirect-uri/parts)を代表値 1 個 (userinfo_user) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。userinfo を持つ代表の URI は無い。userinfo の違いは検査していない。
- UriFragment: 文字列型 (文字集合 ascii、制約 session/uri-parts/fragment の根拠 saniwa/redirect-uri/parts)を代表値 1 個 (fragment_frag) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。フラグメントを持つ代表の URI は無い。フラグメントの違いは検査していない。
- UriQuery: 文字列型 (文字集合 ascii、制約 session/uri-parts/query の根拠 saniwa/redirect-uri/parts)を代表値 1 個 (query_state) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。クエリを持つ代表の URI は無い。クエリの違いは検査していない。
- CodeVerifier: 文字列型 (文字集合 unreserved、長さ 43 以上、長さ 128 以下、制約 session/code-verifier/format の根拠 rfc7636/code-verifier/format)を代表値 3 個 (verifier_rfc、verifier_a、verifier_b) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。code_verifier の形式の検査 (長さ 43 から 128、文字集合) は境界での検証として扱い、モデル検査では確認していない。
- CodeChallenge: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 43 以下、制約 session/code-challenge/format の根拠 rfc7636/s256/definition)を代表値 3 個 (challenge_rfc、challenge_a、challenge_b) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。code_challenge の形式の検査は、モデル検査では確認していない。
- ChallengeMethodParam: 文字列型 (文字集合 ascii、長さ 16 以下、制約 session/challenge-method-param/format の根拠 saniwa/pkce/method-length-bound)を代表値 3 個 (method_s256、method_plain、method_unknown) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。code_challenge_method は S256、plain、未知の方法の代表値 S512 の3つだけを扱う。大文字小文字の違いと、他の文字列は検査していない。
- PromptParam: 文字列型 (文字集合 ascii、長さ 64 以下、制約 session/prompt-param/format の根拠 saniwa/prompt/length-bound)を代表値 14 個 (prompt_empty、prompt_none、prompt_login、prompt_consent、prompt_select_account、prompt_create、prompt_none_login、prompt_create_login、prompt_login_consent、prompt_select_account_login、prompt_select_account_login_consent、prompt_unknown、prompt_double_space、prompt_upper) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。prompt の文字列は、代表値以外の文字列と長さの上限をモデル検査では確認していない。
- Duration: 期間型 (単位 seconds、制約 session/duration/range の根拠 saniwa/duration/range)を整数に抽象。単位の換算と値の範囲の検査は範囲外。期間の単位の換算と上限 (86400 秒) の検査は範囲外。モデルでは秒を論理時刻の目盛りとして扱う。

## 関数の抽象

- s256Challenge: 具体定義 (S256 の code_challenge を code_verifier から計算する) を、代表値の間の対応を表す抽象本体に置換。外部関数 asciiBytes、sha256、base64url の計算は検査していない。SHA-256 と base64url の計算の正しさは確認していない。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。 代表値以外の code_verifier は存在しないものとして扱う。
- parsePrompt: 具体定義 (prompt を空白区切りで分解し、未知の値があれば拒否する) を、代表値の間の対応を表す抽象本体に置換。具体定義が呼ぶ関数 promptOfTokenは検査していない。空白区切りの分解の一般的な振る舞い (任意の長さと並び) は確認していない。代表値の入力だけを確認する。 代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- parseRedirectUri: 具体定義 (redirect_uri を部品に分ける。解釈できなければ失敗を返す) を、代表値の間の対応を表す抽象本体に置換。外部関数 interpretUri の計算は検査していない。URI の解釈の一般的な振る舞いは確認していない。代表の URI の入力だけを確認する。解釈の失敗は、代表値に無い入力だけで起きるため、検査していない。 代表の URI と部品の対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。
- schemeLabelCount: 具体定義 (スキームをピリオドで区切った要素の数を返す) を、代表値の間の対応を表す抽象本体に置換。スキームの代表値の入力だけを確認する。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- isLocalhostName: 具体定義 (ホストをピリオドで区切った最後の要素が localhost か判定する) を、代表値の間の対応を表す抽象本体に置換。ホストの代表値の入力だけを確認する。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。localhost の下位の名前は代表値に無く、検査していない。

## 検査範囲 (scope)

各 scope は、純粋関数と不変条件の定義を共有する。scope ごとに変えるのは、非決定的に選ぶ値の集合、有効にするアクション、対象の不変条件、到達確認である。

### promptNone

prompt=none。画面を表示せず、操作が必要ならエラーを返す。認証済みか未認証か、max_age と時刻の経過、id_token_hint と複数アカウントを組み合わせる

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 2
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_none
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、logoutAction
- 対象の不変条件: nonePendingNever、consentRequired、maxAgeHonored、maxAgeZeroAuthenticated、hintHonored、sessionAtIssuance
- 到達確認: reachNone、reachMaxAge
- 変異: pendingForNone

### promptLogin

prompt=login。認証済みでも、そのリクエスト内で再認証する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachLogin、reachCancelled、reachLogoutMidway
- 変異: skipLoginPrompt

### promptLoginHint

prompt=login と id_token_hint の同時使用。ヒントのアカウントと異なるアカウントのログインと、ヒントのアカウントの再認証を含む

- accountIds: a1、a2
- browserIds: b1
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: なし、a1、a2
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: loginPromptHonored、hintHonored、consentRequired、sessionAtIssuance
- 到達確認: reachLoginHint、reachHintMismatch
- 変異: ignoreHint、skipLoginPrompt

### promptConsent

prompt=consent。既存の同意があっても、そのリクエスト内で同意する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_consent
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: consentPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachConsent、reachCancelled、reachLogoutMidway
- 変異: skipConsentPrompt

### promptSelectAccount

prompt=select_account。ログイン済みのアカウントを、そのリクエスト内で選択する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_select_account
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: selectPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachSelectAccount、reachCancelled、reachLogoutMidway
- 変異: skipSelectPrompt

### promptCreate

prompt=create。そのリクエスト内で新規登録し、登録したアカウントだけにコードを発行する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_create
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、registerAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: createPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachCreate、reachCancelled、reachLogoutMidway
- 変異: skipCreate

### promptAbsent

prompt の指定なし。未認証なら認証し、同意が無ければ同意を求め、ログイン済みが複数なら選択を求める。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: consentRequired、sessionAtIssuance、hintHonored
- 到達確認: reachNoPrompt、reachCancelled、reachLogoutMidway
- 変異: skipConsentCheck、ignoreLogout

### promptCombination

許される prompt の併用。login と consent、select_account と login、select_account と login と consent

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login_consent、prompt_select_account_login、prompt_select_account_login_consent
- verifierChoices: verifier_rfc
- scenarioChoices: 1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、cancelAction
- 対象の不変条件: loginPromptHonored、consentPromptHonored、selectPromptHonored、consentRequired
- 到達確認: reachLoginConsent、reachSelectLogin、reachSelectLoginConsent
- 変異: なし

### maxAge

max_age と時刻の経過。max_age=0 は prompt=login と同じ扱いになる。ログインの後に時刻が進んでも、そのリクエスト内の認証で max_age を満たし、同意を経て発行できる

- accountIds: a1、a2
- browserIds: b1
- clientCandidates: c1
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 3
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1、2
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
- 到達確認: reachMaxAge、reachMaxAgeStale、reachMaxAgeZero、reachMaxAgeZeroConsent
- 変異: skipMaxAge、maxAgeZeroIgnored

### maxAgeTabs

同じブラウザの2つのタブが max_age=0 で、同じアカウントがそれぞれでログインする。一方のログインが認証時刻を進めても、他方のログインを無効にせず、再ログインなしで両方が発行できる

- accountIds: a1
- browserIds: b1
- clientCandidates: c1
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 2
- maxAgeChoices: 0 秒
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
- 到達確認: reachMaxAgeZeroTabs
- 変異: なし

### idTokenHint

id_token_hint と複数アカウント。ヒントと異なるアカウントではコードを発行しない。max_age と時刻の経過を同時に指定する

- accountIds: a1、a2
- browserIds: b1
- clientCandidates: c1
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: hintHonored、maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
- 到達確認: reachHint、reachHintMismatch、reachMaxAgeHint
- 変異: ignoreHint、maxAgeZeroIgnored

### maxAgeHint

max_age=1 と id_token_hint の同時使用と時刻の経過。max_age を超えた認証と、ヒントのアカウントと異なるアカウントのログインを組み合わせる

- accountIds: a1、a2
- browserIds: b1
- clientCandidates: c1
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 3
- maxAgeChoices: 1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: hintHonored、maxAgeHonored、consentRequired、sessionAtIssuance
- 到達確認: reachMaxAgeHint、reachMaxAgeStale
- 変異: skipMaxAge

### concurrentRequests

同じブラウザの2つのリクエストの並行。別のタブでの認証が、他のリクエストの prompt=login を満たさない

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login、prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachTwoRequests、reachLogin
- 変異: なし

### foreignBrowser

開始元と異なるブラウザからの操作。認証、同意、取り消しはリクエストを開始したブラウザからだけ受け付ける

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login、prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 0、1
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: foreignBrowserDenied、loginPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachLogin、reachCancelled
- 変異: acceptForeignBrowser

### exchangeBinding

コードの交換。client_id、redirect_uri、code_verifier、有効期限が、コードに束縛した値と一致しない交換を拒否する

- accountIds: a1、a2
- browserIds: b1
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1、t2、t3
- maxTime: 3
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc、verifier_a、verifier_b
- scenarioChoices: 1、2
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)、(式)
- 有効なアクション: tick、startRequestAction、exchangeAction
- 対象の不変条件: exchangeBound、singleExchange
- 到達確認: reachExchange、reachCodeExpired
- 変異: ignoreClientBinding、ignoreRedirectBinding、ignoreVerifier、ignoreExpiry

### exchangeReplay

コードの再提示と失効。使用済みコードの再提示を拒否し、発行済みのトークンを失効させる

- accountIds: a1、a2
- browserIds: b1
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1、t2、t3
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc、verifier_a
- scenarioChoices: 1、2
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)、(式)
- 有効なアクション: tick、startRequestAction、exchangeAction
- 対象の不変条件: singleExchange、replayRevokesTokens
- 到達確認: reachExchange、reachReplayRevoked
- 変異: allowCodeReuse、keepTokensOnReplay

### invalidRequest

不正なリクエストの受付の判定。値の組み合わせを広く取り、深さは1とする。未登録のクライアントと redirect_uri、prompt の未知の値と併用、max_age、id_token_hint を含む

- accountIds: a1、a2
- browserIds: b1、b2
- clientCandidates: c1、c2、cx
- requestIds: q1
- codeIds: k1
- tokenIds: t1
- maxTime: 0
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback、uri_callback_slash、uri_attacker
- promptChoices: prompt_empty、prompt_none、prompt_login、prompt_consent、prompt_select_account、prompt_create、prompt_none_login、prompt_create_login、prompt_login_consent、prompt_select_account_login、prompt_select_account_login_consent、prompt_unknown、prompt_double_space、prompt_upper
- verifierChoices: verifier_rfc、verifier_a、verifier_b
- scenarioChoices: 0、1、2、3
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: startRequestAction
- 対象の不変条件: conflictRejected、invalidDestinationNotRedirected、nonePendingNever、consentRequired、hintHonored、maxAgeHonored、sessionAtIssuance
- 到達確認: reachNoRedirect、reachConflictRejected
- 変異: acceptConflict、looseRedirectMatch

### redirectUriMatch

redirect_uri の照合。登録済みの URI との完全一致と、ネイティブクライアントのループバックでポートだけが異なる場合を許す。スキーム、ホスト、パスの違いと、web のクライアントのポートの違いは拒否する

- accountIds: a1
- browserIds: b1
- clientCandidates: c1、c3、c4
- requestIds: q1
- codeIds: k1
- tokenIds: t1
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_http、uri_custom、uri_loopback、uri_loopback_port、uri_loopback_path、uri_loopback_host、uri_web_loopback、uri_web_loopback_port
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 4
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: startRequestAction
- 対象の不変条件: redirectUriAllowed、webSecureScheme、portVariesOnlyForNativeLoopback、invalidDestinationNotRedirected
- 到達確認: reachCustomScheme
- 変異: webPortException、loopbackAnyScheme、ignoreHostDifference、ignorePathDifference、registerWebHttp

### redirectUriExchange

ネイティブクライアントのループバックで、登録と異なるポートの redirect_uri を使って発行したコードを、同じ URI で交換できる。交換では、認可リクエストの URI とポートまで完全に一致する値だけを受け付ける

- accountIds: a1
- browserIds: b1
- clientCandidates: c3
- requestIds: q1
- codeIds: k1
- tokenIds: t1
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_loopback、uri_loopback_port、uri_custom
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 4
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: startRequestAction、exchangeAction
- 対象の不変条件: exchangeBound、singleExchange、redirectUriAllowed
- 到達確認: reachLoopbackPortExchange
- 変異: exchangePortDifference

### clientAuthentication

コードの交換でのクライアント認証。機密クライアント (client_secret_basic を既定とする c1 と、private_key_jwt を登録した c4) と公開クライアント (c2) が、登録した方法、別の方法、認証情報なし、複数の方法、照合の失敗で交換する。認証に失敗したら、コードとトークンの状態を変えず、正しい認証で同じコードを交換できる。認証に成功した別のクライアントが他のクライアントのコードを提示した場合も含む

- accountIds: a1
- browserIds: b1
- clientCandidates: c1、c2、c4
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1、t2
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash、uri_web_loopback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 5
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)
- challengeMethodChoices: method_s256
- verifierGivenChoices: (式)
- presentationChoices: (式)、(式)、(式)、(式)、(式)、(式)、(式)
- 有効なアクション: startRequestAction、exchangeAction
- 対象の不変条件: confidentialAuthenticated、authFailureKeepsState、exchangeBound、singleExchange、replayRevokesTokens
- 到達確認: reachConfidentialExchange、reachPublicExchange、reachAuthRetry
- 変異: ignoreAuthMethodMatch、acceptConfidentialUnauthenticated、failureConsumesCode、failureRevokesTokens

### pkceExchange

機密クライアントにも PKCE を必須とする方針 (既定) でのコードの交換。公開クライアントのトークンは、すべて PKCE の検証を経る。code_challenge の無いコードは、PKCE を必須としない場合を除いて発行されず、code_challenge を持つコードの交換は code_verifier を求める

- accountIds: a1
- browserIds: b1
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1、t2
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc、verifier_a
- scenarioChoices: 5
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)、(式)
- challengeMethodChoices: method_s256、なし
- verifierGivenChoices: (式)、(式)
- presentationChoices: (式)、(式)
- 有効なアクション: startRequestAction、exchangeAction
- 対象の不変条件: publicClientPkceVerified、pkceDowngradeRejected、pkceRequiredEnforced、exchangeBound
- 到達確認: reachPublicExchange、reachConfidentialExchange
- 変異: allowPublicWithoutPkce、ignoreConfidentialPkcePolicy

### pkceExchangeOptional

機密クライアントに PKCE を必須としない方針でのコードの交換。PKCE を使わない機密クライアントだけが、code_challenge の無いコードを交換できる。code_challenge の無いコードの交換に code_verifier が含まれていたら拒否する

- accountIds: a1
- browserIds: b1
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeIds: k1、k2
- tokenIds: t1、t2
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc、verifier_a
- scenarioChoices: 5
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)、(式)
- challengeMethodChoices: method_s256、なし
- verifierGivenChoices: (式)、(式)
- presentationChoices: (式)、(式)
- 有効なアクション: startRequestAction、exchangeAction
- 対象の不変条件: publicClientPkceVerified、pkceDowngradeRejected、pkceRequiredEnforced、exchangeBound
- 到達確認: reachConfidentialWithoutPkce、reachPublicExchange
- 変異: skipDowngradeCheck

### pkceAuthorization

認可リクエストの PKCE の検証。S256 だけを受け付け、plain、未知の方法、省略 (既定は plain)、code_challenge の無い code_challenge_method を invalid_request にする。公開クライアントと、方針が必須のときの機密クライアントに code_challenge を求める。深さは1とする

- accountIds: a1
- browserIds: b1
- clientCandidates: c1、c2
- requestIds: q1
- codeIds: k1
- tokenIds: t1
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- scenarioChoices: 5
- confidentialPkceRequired: (式)
- challengeProvidedChoices: (式)、(式)
- challengeMethodChoices: method_s256、method_plain、method_unknown、なし
- verifierGivenChoices: (式)
- presentationChoices: (式)
- 有効なアクション: startRequestAction
- 対象の不変条件: pkceMethodS256Only、pkceRequiredEnforced
- 到達確認: reachPkceMethodRejected、reachPkceMissingRejected
- 変異: acceptPlainMethod、ignoreConfidentialPkcePolicy

## scope の値の絞り込みで検査から外れるもの (判定に影響する)

- 値の組み合わせ: 各 scope は、その scope が選ぶ値の直積だけを探索する。異なる scope の値をまたぐ組み合わせは、どの scope でも探索していない。
- 個数: アカウント、ブラウザ、クライアント、リクエスト、コード、トークンの個数は、どの scope でも有限である。個数を増やした場合の振る舞いは検査していない。
- presentationChoices: どの scope にも含まれない値 (式)、(式)
- promptNone: prompt=none と他の値の併用は invalidRequest で扱う。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個までを選ぶ
- promptLogin: max_age と id_token_hint は選ばない。id_token_hint との併用は promptLoginHint で扱う。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptLoginHint: max_age は選ばない。コードの交換は扱わない。ブラウザは1個、リクエストは2個、時刻は 0 から 2 までを選ぶ。他の prompt との併用は選ばない
- promptConsent: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptSelectAccount: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptCreate: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptAbsent: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptCombination: create を含む併用は扱わない。禁止された併用は invalidRequest で扱う。max_age と id_token_hint は選ばない
- maxAge: max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 3 まで、max_age は なし、0 秒、1 秒を選ぶ。ブラウザは1個である
- maxAgeTabs: アカウント、ブラウザ、クライアントは1個、max_age は 0 秒だけを選ぶ。max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 2 までである
- idTokenHint: id_token_hint と他の prompt の組み合わせは選ばない。時刻は 0 から 1 までのため、max_age が 1 秒のときの期限切れは選ばない (max_age が 0 秒のときの期限切れは選ぶ)。max_age が 1 秒のときの期限切れと id_token_hint の組み合わせは maxAgeHint で扱う。ブラウザとクライアントは1個、リクエストは2個を選ぶ
- maxAgeHint: max_age なしと max_age が 0 秒のときの id_token_hint との組み合わせは idTokenHint で扱う。id_token_hint と他の prompt の組み合わせは選ばない。ブラウザとクライアントは1個、リクエストは2個、時刻は 0 から 3 までを選ぶ
- concurrentRequests: 3つ以上のリクエストは扱わない。max_age と id_token_hint は選ばない
- foreignBrowser: max_age と id_token_hint は選ばない。ブラウザは2個、リクエストは2個までを選ぶ
- exchangeBinding: コードの発行までの操作 (認証、同意、選択) は扱わない。初期状態でログインと同意が済んでいる。攻撃者の redirect_uri は選ばない。クライアント認証は、登録した方法で照合に成功する提示 (c1) と、認証情報なしの公開クライアント (c2) だけを選び、認証の失敗は clientAuthentication で扱う。code_verifier は必ず提示する
- exchangeReplay: 束縛した値の不一致は exchangeBinding で扱う。コードの発行までの操作は扱わない。攻撃者の redirect_uri と3つ目の code_verifier は選ばない。クライアント認証は、登録した方法で照合に成功する提示 (c1) と、認証情報なしの公開クライアント (c2) だけを選び、認証の失敗は clientAuthentication で扱う。code_verifier は必ず提示する
- invalidRequest: リクエストの開始の1手だけを探索する。開始後の操作と、2つ目のリクエストは扱わない
- redirectUriMatch: リクエストの開始の1手だけを探索する。コードの交換は redirectUriExchange で扱う。クライアントは web (c1 と c4) とネイティブ (c3) の3個、リクエストは1個、redirect_uri は11個の代表値のうち9個を選ぶ。クエリ、userinfo、フラグメント、大文字小文字、パーセントエンコード、ホストの接尾辞、IPv6 の別表記を含む URI は代表値に無い。これらの照合は、評価器の単体テストで確認する
- redirectUriExchange: クライアントはネイティブの c3 の1個、リクエストは1個、redirect_uri は3個の代表値を選ぶ。認可コードの有効期限と再提示は exchangeBinding と exchangeReplay で扱う。クライアント認証は、認証情報なしの公開クライアントだけを選ぶ
- clientAuthentication: client_secret_post と client_secret_jwt の照合に失敗する提示と、client_secret_jwt の提示は選ばない。client_secret_post は、照合に成功する提示だけを選ぶ。照合の結果は、環境が成功と失敗を選ぶ。照合の正しさは外部関数の契約が担保し、モデル検査では扱わない。時刻は 0 に固定し、有効期限は扱わない。認可までの操作 (認証、同意、選択) は扱わず、初期状態でログインと同意が済んでいる。ブラウザは1個、アカウントは1個、リクエストは2個を選ぶ。code_challenge は S256 で、code_verifier は代表値1個だけを選ぶ
- pkceExchange: code_challenge_method は S256 と省略を選び、plain と未知の方法は pkceAuthorization で扱う。クライアント認証は、登録した方法の成功と、認証情報なしを選び、失敗は clientAuthentication で扱う。時刻は 0 に固定する。有効期限と、認可までの操作 (認証、同意、選択) は扱わない。初期状態でログインと同意が済んでいる。ブラウザは1個、アカウントは1個を選ぶ
- pkceExchangeOptional: code_challenge_method は S256 と省略を選び、plain と未知の方法は pkceAuthorization で扱う。クライアント認証は、登録した方法の成功と、認証情報なしを選び、失敗は clientAuthentication で扱う。時刻は 0 に固定する。有効期限と、認可までの操作 (認証、同意、選択) は扱わない。初期状態でログインと同意が済んでいる。ブラウザは1個、アカウントは1個を選ぶ
- pkceAuthorization: リクエストの開始の1手だけを探索する。方針は機密クライアントに PKCE を必須とする値だけを選ぶ。他の値は pkceExchangeOptional で扱う。code_challenge の値は代表値1個、コードの交換は扱わない

## 影響錐の縮約で除いたもの (判定に影響しない)

scope ごとに、不変条件と到達確認を影響錐が近いものにまとめ、まとめた対象の判定に影響しない要素を、検査用の Quint から除く。値の集合は絞らないので、値の組み合わせは失われない。全体のモデル session.qnt は縮約しない。

除くのは、対象の式が読まない状態変数と、その状態変数への代入、錐の中の状態変数を変えないアクション、使われなくなった選択、束縛、定数、関数である。錐の中の状態変数を変えるアクションのガードが読む状態変数は、除かずに錐へ加える。選択は、空の集合から選ぶと実行できなくなるため、定数の集合から選び、空でないと分かるものだけを除く。

状態変数の中のレコードは、縮約後の式のどこからも読まれず、その値が読まれる項目の値にも影響しない項目を除く。レコード全体を比較する型、Set の要素の数や有無を調べる型、Map のキーになる型の項目は、同一性に関わるため除かない。すべての項目が不要になったレコードは、常に true の項目 present を 1 個だけ持たせる。

### promptNone

- 生成物: session.promptNone.1.qnt
  - 対象の不変条件: consentRequired、maxAgeHonored、maxAgeZeroAuthenticated、hintHonored、sessionAtIssuance
  - 対象の到達確認: reachNone、reachMaxAge
  - 残した状態変数: sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: accounts、tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、doneOf、authenticatedOf、eventsOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、redirectUri、codeChallenge、codeChallengeMethod、pkce、state、StartParams の browser、Code の client、redirectUri、pkce、expiresAt、state、Context の accounts、Event の browser、replacedExpired、Issuance の code、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.promptNone.2.qnt
  - 対象の不変条件: nonePendingNever
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、clock
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、redirectUri、codeChallenge、codeChallengeMethod、pkce、StartParams の browser、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Context の accounts、Pkce の challenge、method、UriParts の port

### promptLogin

- 生成物: session.promptLogin.1.qnt
  - 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachLogin
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.promptLogin.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations
  - 除いた状態変数: tokens、events、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Pkce の challenge、method、UriParts の port

### promptLoginHint

- 生成物: session.promptLoginHint.1.qnt
  - 対象の不変条件: loginPromptHonored、hintHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachLoginHint
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.promptLoginHint.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachHintMismatch
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Pkce の challenge、method、UriParts の port

### promptConsent

- 生成物: session.promptConsent.1.qnt
  - 対象の不変条件: consentPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachConsent
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.promptConsent.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations
  - 除いた状態変数: tokens、events、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Pkce の challenge、method、UriParts の port

### promptSelectAccount

- 生成物: session.promptSelectAccount.1.qnt
  - 対象の不変条件: selectPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachSelectAccount
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、registerAccount、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.promptSelectAccount.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations
  - 除いた状態変数: tokens、events、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Pkce の challenge、method、UriParts の port

### promptCreate

- 生成物: session.promptCreate.1.qnt
  - 対象の不変条件: createPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachCreate
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.promptCreate.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations
  - 除いた状態変数: tokens、events、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Pkce の challenge、method、UriParts の port

### promptAbsent

- 生成物: session.promptAbsent.1.qnt
  - 対象の不変条件: consentRequired、sessionAtIssuance、hintHonored
  - 対象の到達確認: reachNoPrompt、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、registerAccount、doneOf、eventsOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.promptAbsent.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachCancelled
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations
  - 除いた状態変数: tokens、events、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Pkce の challenge、method、UriParts の port

### promptCombination

- 生成物: session.promptCombination.qnt
  - 対象の不変条件: loginPromptHonored、consentPromptHonored、selectPromptHonored、consentRequired
  - 対象の到達確認: reachLoginConsent、reachSelectLogin、reachSelectLoginConsent
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、registerAccount、logoutAccount、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、hadSession、authenticatedAt、Pkce の challenge、method、UriParts の port

### maxAge

- 生成物: session.maxAge.qnt
  - 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachMaxAge、reachMaxAgeStale、reachMaxAgeZero、reachMaxAgeZeroConsent
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authenticationFor、selectAccount、registerAccount、cancelRequest、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、expiresAt、state、Event の browser、Issuance の code、authenticatedAt、Pkce の challenge、method、UriParts の port

### maxAgeTabs

- 生成物: session.maxAgeTabs.qnt
  - 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachMaxAgeZeroTabs
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、selectAccount、registerAccount、cancelRequest、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、expiresAt、state、Event の browser、replacedExpired、Issuance の code、Pkce の challenge、method、UriParts の port

### idTokenHint

- 生成物: session.idTokenHint.1.qnt
  - 対象の不変条件: hintHonored、maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachHint、reachMaxAgeHint
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、registerAccount、cancelRequest、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.idTokenHint.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachHintMismatch
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、registerAccount、cancelRequest、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Pkce の challenge、method、UriParts の port

### maxAgeHint

- 生成物: session.maxAgeHint.qnt
  - 対象の不変条件: hintHonored、maxAgeHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachMaxAgeHint、reachMaxAgeStale
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、registerAccount、cancelRequest、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、expiresAt、state、Event の browser、Issuance の code、authenticatedAt、Pkce の challenge、method、UriParts の port

### concurrentRequests

- 生成物: session.concurrentRequests.qnt
  - 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachTwoRequests、reachLogin
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port

### foreignBrowser

- 生成物: session.foreignBrowser.1.qnt
  - 対象の不変条件: foreignBrowserDenied
  - 対象の到達確認: reachCancelled
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、cancellations
  - 除いた状態変数: tokens、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、authenticatedOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Event の kind、account、replacedExpired、Pkce の challenge、method、UriParts の port
- 生成物: session.foreignBrowser.2.qnt
  - 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachLogin
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、tokenIds、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、authTimeOf、authenticationFor、selectAccount、registerAccount、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、codeChallengeMethod、pkce、Code の client、redirectUri、pkce、authTime、expiresAt、state、Event の browser、replacedExpired、Issuance の code、authTime、at、authenticatedAt、Pkce の challenge、method、UriParts の port

### exchangeBinding

- 生成物: session.exchangeBinding.qnt
  - 対象の不変条件: exchangeBound、singleExchange
  - 対象の到達確認: reachExchange、reachCodeExpired
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: accountIds
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、state、StartParams の browser、Code の account、authTime、Token の account、client、state、Context の accounts、Pkce の method、AuthenticatedClient の method、UriParts の port

### exchangeReplay

- 生成物: session.exchangeReplay.1.qnt
  - 対象の不変条件: singleExchange
  - 対象の到達確認: reachExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: accountIds
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、state、StartParams の browser、Code の account、authTime、Token の account、client、state、Context の accounts、Pkce の method、AuthenticatedClient の method、UriParts の port
- 生成物: session.exchangeReplay.2.qnt
  - 対象の不変条件: replayRevokesTokens
  - 対象の到達確認: reachReplayRevoked
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、replayed
  - 除いた状態変数: accounts、events、cancellations、issuances、grants、lastRejection
  - 除いたアクション: なし
  - 除いた定数: accountIds
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、identityClient、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、state、StartParams の browser、Code の account、authTime、Token の account、client、Context の accounts、Pkce の method、AuthenticatedClient の method、UriParts の port

### invalidRequest

- 生成物: session.invalidRequest.1.qnt
  - 対象の不変条件: consentRequired、hintHonored、maxAgeHonored、sessionAtIssuance
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、clock、events、issuances
  - 除いた状態変数: accounts、tokens、cancellations、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accountIds、tokenIds、maxTime、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、redirectUri、codeChallenge、codeChallengeMethod、pkce、state、StartParams の browser、Code の client、redirectUri、pkce、expiresAt、state、Context の accounts、Event の browser、replacedExpired、Issuance の code、authenticatedAt、Pkce の challenge、method、UriParts の port
- 生成物: session.invalidRequest.2.qnt
  - 対象の不変条件: conflictRejected、invalidDestinationNotRedirected、nonePendingNever
  - 対象の到達確認: reachNoRedirect、reachConflictRejected
  - 残した状態変数: sessions、consents、requests、codes、clock
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accountIds、tokenIds、maxTime、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、pkce、StartParams の browser、Code の account、client、redirectUri、pkce、authTime、expiresAt、state、Context の accounts、Pkce の challenge、method

### redirectUriMatch

- 生成物: session.redirectUriMatch.qnt
  - 対象の不変条件: redirectUriAllowed、webSecureScheme、portVariesOnlyForNativeLoopback、invalidDestinationNotRedirected
  - 対象の到達確認: reachCustomScheme
  - 残した状態変数: sessions、consents、requests、codes、clock
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accountIds、tokenIds、maxTime、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、pkce、StartParams の browser、Code の account、pkce、authTime、expiresAt、state、Context の accounts、Pkce の challenge、method

### redirectUriExchange

- 生成物: session.redirectUriExchange.qnt
  - 対象の不変条件: exchangeBound、singleExchange、redirectUriAllowed
  - 対象の到達確認: reachLoopbackPortExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: accountIds、maxTime
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、state、StartParams の browser、Code の account、authTime、Token の account、client、state、Context の accounts、Grant の presentation、Pkce の method、AuthenticatedClient の method

### clientAuthentication

- 生成物: session.clientAuthentication.1.qnt
  - 対象の不変条件: confidentialAuthenticated、authFailureKeepsState、exchangeBound、singleExchange、replayRevokesTokens
  - 対象の到達確認: reachConfidentialExchange、reachPublicExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、replayed
  - 除いた状態変数: accounts、events、cancellations、issuances、lastRejection
  - 除いたアクション: なし
  - 除いた定数: accountIds、maxTime
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、state、StartParams の browser、Code の account、authTime、Token の account、Context の accounts、Pkce の method、AuthenticatedClient の method、UriParts の port
- 生成物: session.clientAuthentication.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachAuthRetry
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、lastRejection
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed
  - 除いたアクション: なし
  - 除いた定数: accountIds、maxTime
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallenge、codeChallengeMethod、state、StartParams の browser、Code の account、authTime、Token の account、client、state、Context の accounts、Grant の token、redirectUri、verifier、presentation、at、Pkce の method、AuthenticatedClient の method、UriParts の port

### pkceExchange

- 生成物: session.pkceExchange.qnt
  - 対象の不変条件: publicClientPkceVerified、pkceDowngradeRejected、pkceRequiredEnforced、exchangeBound
  - 対象の到達確認: reachPublicExchange、reachConfidentialExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: accountIds、maxTime
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallengeMethod、StartParams の browser、Code の account、authTime、Token の account、state、Context の accounts、Grant の presentation、AuthenticatedClient の method、UriParts の port

### pkceExchangeOptional

- 生成物: session.pkceExchangeOptional.qnt
  - 対象の不変条件: publicClientPkceVerified、pkceDowngradeRejected、pkceRequiredEnforced、exchangeBound
  - 対象の到達確認: reachConfidentialWithoutPkce、reachPublicExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: accountIds、maxTime
  - 除いた関数: schemeLabelCount、isLocalhostName、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、codeChallengeMethod、StartParams の browser、Code の account、authTime、Token の account、state、Context の accounts、Grant の presentation、AuthenticatedClient の method、UriParts の port

### pkceAuthorization

- 生成物: session.pkceAuthorization.qnt
  - 対象の不変条件: pkceMethodS256Only、pkceRequiredEnforced
  - 対象の到達確認: reachPkceMethodRejected、reachPkceMissingRejected
  - 残した状態変数: sessions、consents、requests、codes、clock、grants
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、replayed、lastRejection
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accountIds、tokenIds、maxTime、verifierGivenChoices、presentationChoices
  - 除いた関数: schemeLabelCount、isLocalhostName、effectiveAuthMethod、mergeFindings、redirectUriFindings、registrationFindings、hintMismatch、authTimeOf、originMatches、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、registeredFor、presentedMatches、authenticateClient、identityClient、clientMatches、redirectMatches、verifierMatches、noDowngrade、notExpired、exchangeCode、revokeTokensOf、grantOf、rejectionOf
  - 除いた選択と束縛: 0 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の browser、redirectUri、StartParams の browser、Code の account、client、redirectUri、authTime、expiresAt、state、Context の accounts、Grant の token、redirectUri、verifier、presentation、at、UriParts の port
