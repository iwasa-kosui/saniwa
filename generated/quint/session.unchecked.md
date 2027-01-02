# session: モデル検査から外れた内容

Quint の検査は、次の抽象を前提にしている。抽象で置き換えた具体定義の内容は、モデル検査では確認していない。

## 確認した範囲

- loopbackHosts: 3 個の値の集合から選ぶ
- supportedResponseTypes: 1 個の値の集合から選ぶ
- supportedChallengeMethods: 1 個の値の集合から選ぶ
- supportedScopes: 5 個の値の集合から選ぶ
- profileClaims: 14 個の値の集合から選ぶ
- emailClaims: 2 個の値の集合から選ぶ
- addressClaims: 1 個の値の集合から選ぶ
- phoneClaims: 2 個の値の集合から選ぶ
- subjectClaims: 1 個の値の集合から選ぶ
- idTokenClaimNames: 7 個の値の集合から選ぶ
- supportedGrantTypes: 1 個の値の集合から選ぶ
- signingAlgorithms: 1 個の値の集合から選ぶ
- sharedSecretMethods: 3 個の値の集合から選ぶ
- documentGrantTypes: 1 個の値の集合から選ぶ
- documentResponseTypes: 1 個の値の集合から選ぶ
- documentClientScopes: 1 個の値の集合から選ぶ
- accountIds: 2 個の値の集合から選ぶ
- browserIds: 6 個の値の集合から選ぶ
- clientCandidates: 7 個の値の集合から選ぶ
- requestIds: 3 個の値の集合から選ぶ
- codeValues: 2 個の値の集合から選ぶ
- tokenValues: 3 個の値の集合から選ぶ
- requestSecrets: 2 個の値の集合から選ぶ
- browserSecrets: 6 個の値の集合から選ぶ
- presentedChoices: 3 個の値の集合から選ぶ
- requestCookieChoices: 64 個の値の集合から選ぶ
- maxAgeChoices: 3 個の値の集合から選ぶ
- hintChoices: 3 個の値の集合から選ぶ
- uriChoices: 12 個の値の集合から選ぶ
- promptChoices: 14 個の値の集合から選ぶ
- verifierChoices: 4 個の値の集合から選ぶ
- credentialChoices: 5 個の値の集合から選ぶ
- pkceChoices: 2 個の値の集合から選ぶ
- scenarioChoices: 7 個の値の集合から選ぶ
- nonceChoices: 3 個の値の集合から選ぶ
- clientStateChoices: 3 個の値の集合から選ぶ
- responseTypeChoices: 3 個の値の集合から選ぶ
- scopeChoices: 7 個の値の集合から選ぶ
- challengeMethodChoices: 3 個の値の集合から選ぶ
- requestObjectChoices: 3 個の値の集合から選ぶ
- malformedChoices: 2 個の値の集合から選ぶ
- documentChoices: 27 個の値の集合から選ぶ
- attackerVerifiers: 2 個の値の集合から選ぶ
- attackerCredentials: 2 個の値の集合から選ぶ
- tabIds: 2 個の値の集合から選ぶ
- userRequestIds: 3 個の値の集合から選ぶ
- initialCookies: 2 個の値の集合から選ぶ
- userAccounts: 1 個の値の集合から選ぶ
- attackerAccounts: 1 個の値の集合から選ぶ
- attackerRequestIds: 3 個の値の集合から選ぶ
- 時刻: 0 から maxTime までの整数。期間は秒を論理時刻の目盛りとして扱う

## 型の抽象

- AcrValue: URI 型 (スキームの制限なし、制約 session/acr-value/format の根拠 oidc-core/id-token/acr-registered-name、saniwa/id-token/acr)を代表値 1 個 (acr_password) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。認証の水準は1つの代表値だけを扱う。設定に値が無い場合は検査していない。
- RedirectUri: URI 型 (スキームの制限なし、制約 session/redirect-uri/absolute の根拠 rfc6749/redirect-endpoint/absolute-uri)を代表値 12 個 (uri_callback、uri_callback_slash、uri_attacker、uri_http、uri_custom、uri_loopback、uri_loopback_port、uri_loopback_path、uri_loopback_host、uri_web_loopback、uri_web_loopback_port、uri_address) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。解釈できない URI (構文に合わない文字列、大文字を含むスキームとホスト、ホストの無い http) と、別表記の URI (大文字小文字、パーセントエンコード、既定のポートの明示、パスの無い URI、IPv6 の別表記) と、userinfo とフラグメントを含む URI は代表値に無く、検査していない。完全一致と、ポート以外の部品の一致だけを扱う。
- UriScheme: 文字列型 (文字集合 ascii、制約 session/uri-parts/scheme の根拠 saniwa/redirect-uri/parts)を代表値 3 個 (scheme_https、scheme_http、scheme_custom) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。スキームは3つの代表値だけを扱う。大文字小文字の違いと、他のスキームは検査していない。
- UriHost: 文字列型 (文字集合 ascii、制約 session/uri-parts/host の根拠 saniwa/redirect-uri/parts)を代表値 8 個 (host_client、host_attacker、host_none、host_v4、host_v6、host_localhost、host_op、host_address) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。ホストは8つの代表値だけを扱う。大文字小文字の違いと、ホストの接尾辞だけが異なる値と、IPv6 の別表記は検査していない。
- UriPath: 文字列型 (文字集合 ascii、制約 session/uri-parts/path の根拠 saniwa/redirect-uri/parts)を代表値 10 個 (path_callback、path_callback_slash、path_other、path_none、path_authorize、path_token、path_jwks、path_userinfo、path_root、path_client_document) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。パスは10個の代表値だけを扱う。パーセントエンコードの違いと、ドット区間を含む値は検査していない。
- UriPort: 文字列型 (文字集合 ascii、制約 session/uri-parts/port の根拠 saniwa/redirect-uri/parts)を代表値 4 個 (port_8080、port_9090、port_8443、port_9443) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。ポートは4つの代表値だけを扱う。既定のポートの明示と、先頭に0を持つ値は検査していない。
- UriUserinfo: 文字列型 (文字集合 ascii、制約 session/uri-parts/userinfo の根拠 saniwa/redirect-uri/parts)を代表値 1 個 (userinfo_user) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。userinfo を持つ代表の URI は無い。userinfo の違いは検査していない。
- UriFragment: 文字列型 (文字集合 ascii、制約 session/uri-parts/fragment の根拠 saniwa/redirect-uri/parts)を代表値 1 個 (fragment_frag) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。フラグメントを持つ代表の URI は無い。フラグメントの違いは検査していない。
- UriQuery: 文字列型 (文字集合 ascii、制約 session/uri-parts/query の根拠 saniwa/redirect-uri/parts)を代表値 1 個 (query_state) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。クエリを持つ代表の URI は無い。クエリの違いは検査していない。
- SecretDigest: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 43 以下、制約 session/secret-digest/format の根拠 saniwa/storage/digest-only)を代表値 2 個 (digest_1、digest_2) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。ダイジェストは、2つの client_secret の代表値に対応する値だけを扱う。
- AuthorizationCode: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 43 以下、制約 session/authorization-code/format の根拠 rfc6749/credentials/no-guessing、saniwa/secret/entropy)を代表値 2 個 (code_1、code_2) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。認可コードは2つの代表値だけを扱う。推測のしにくさは検査していない。
- AccessToken: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 43 以下、制約 session/access-token/format の根拠 rfc6749/credentials/no-guessing、saniwa/secret/entropy)を代表値 3 個 (token_1、token_2、token_3) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。アクセストークンは3つの代表値だけを扱う。推測のしにくさは検査していない。
- BrowserSecret: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 43 以下、制約 session/browser-secret/format の根拠 rfc6749/credentials/no-guessing、saniwa/secret/entropy)を代表値 6 個 (browser_1、browser_2、browser_3、browser_4、browser_5、browser_6) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。ブラウザを識別する Cookie の値は6つの代表値だけを扱う。推測のしにくさは検査していない。
- RequestSecret: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 43 以下、制約 session/request-secret/format の根拠 rfc6749/credentials/no-guessing、saniwa/secret/entropy)を代表値 3 個 (request_1、request_2、request_3) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。認可リクエストごとの Cookie の値は3つの代表値だけを扱う。推測のしにくさは検査していない。
- DisplayText: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 256 以下、制約 session/claim-value/display-text の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (display_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。表示用の文字列は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- EmailAddress: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 254 以下、制約 session/claim-value/email-address の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (email_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。メールアドレスは1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- PhoneNumber: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 32 以下、制約 session/claim-value/phone-number の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (phone_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。電話番号は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- Birthdate: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 10 以下、制約 session/claim-value/birthdate の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (birthdate_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。生年月日は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- TimeZoneName: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 64 以下、制約 session/claim-value/time-zone の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (zone_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。タイムゾーンは1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- LanguageTag: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 64 以下、制約 session/claim-value/language-tag の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (language_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。言語は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- AddressText: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 1024 以下、制約 session/claim-value/address-text の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (address_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。住所の文字列は1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- WebUri: URI 型 (スキーム http、https、制約 session/claim-value/web-uri の根拠 saniwa/userinfo/claim-value-bounds)を代表値 1 個 (web_1) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。profile、picture、website の URIは1つの代表値だけを扱う。値の違い、長さの上限、文字集合と書式は検査していない。
- AddressMember: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 64 以下、制約 session/claim-value/address-member-name の根拠 saniwa/userinfo/claim-value-bounds)を代表値 6 個 (member_formatted、member_street_address、member_locality、member_region、member_postal_code、member_country) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。住所のメンバーの名前は、規則が返す値だけを扱う。
- ClaimName: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 64 以下、制約 session/claim-name/format の根拠 saniwa/discovery/by-rule)を代表値 27 個 (claim_sub、claim_name、claim_family_name、claim_given_name、claim_middle_name、claim_nickname、claim_preferred_username、claim_profile、claim_picture、claim_website、claim_gender、claim_birthdate、claim_zoneinfo、claim_locale、claim_updated_at、claim_email、claim_email_verified、claim_address、claim_phone_number、claim_phone_number_verified、claim_iss、claim_aud、claim_exp、claim_iat、claim_auth_time、claim_nonce、claim_acr) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。クレームの名前は、規則が返す値だけを扱う。
- ClientSecret: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 256 以下、制約 session/client-secret/format の根拠 rfc6749/client-password/brute-force、saniwa/client-secret/bounds、saniwa/secret/entropy)を代表値 2 個 (secret_1、secret_2) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。client_secret は2つの代表値だけを扱う。長さと文字集合、比較にかかる時間は検査していない。
- CodeVerifier: 文字列型 (文字集合 unreserved、長さ 43 以上、長さ 128 以下、制約 session/code-verifier/format の根拠 rfc7636/code-verifier/format)を代表値 3 個 (verifier_rfc、verifier_a、verifier_b) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。code_verifier の形式の検査 (長さ 43 から 128、文字集合) は境界での検証として扱い、モデル検査では確認していない。
- CodeChallenge: 文字列型 (文字集合 base64url、長さ 43 以上、長さ 43 以下、制約 session/code-challenge/format の根拠 rfc7636/s256/definition)を代表値 3 個 (challenge_rfc、challenge_a、challenge_b) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。code_challenge の形式の検査は、モデル検査では確認していない。
- PromptParam: 文字列型 (文字集合 ascii、長さ 64 以下、制約 session/prompt-param/format の根拠 saniwa/prompt/length-bound)を代表値 14 個 (prompt_empty、prompt_none、prompt_login、prompt_consent、prompt_select_account、prompt_create、prompt_none_login、prompt_create_login、prompt_login_consent、prompt_select_account_login、prompt_select_account_login_consent、prompt_unknown、prompt_double_space、prompt_upper) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。prompt の文字列は、代表値以外の文字列と長さの上限をモデル検査では確認していない。
- Nonce: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 512 以下、制約 session/nonce/format の根拠 saniwa/parameter/bounds)を代表値 2 個 (nonce_1、nonce_2) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。nonce は2つの代表値だけを扱う。長さの上限と文字集合は検査していない。
- ScopeParam: 文字列型 (文字集合 ascii、長さ 1024 以下、制約 session/scope-param/format の根拠 saniwa/parameter/bounds)を代表値 7 個 (scope_openid、scope_openid_profile、scope_openid_email、scope_openid_contact、scope_empty、scope_profile、scope_similar) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。scope は5つの代表値だけを扱う。長さの上限と、連続する空白は検査していない。
- ScopeToken: 文字列型 (文字集合 ascii、長さ 1024 以下、制約 session/scope-token/format の根拠 saniwa/parameter/bounds)を代表値 5 個 (scope_token_openid、scope_token_profile、scope_token_email、scope_token_address、scope_token_phone) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。scope の1つの値は、規則が対応する5つだけを扱う。区切った結果は、対応表で検査する。
- GrantedScope: 文字列型 (文字集合 ascii、制約 session/granted-scope/format の根拠 saniwa/token-response/scope)を代表値 32 個 (granted_scope_empty、granted_scope_openid、granted_scope_profile、granted_scope_openid_profile、granted_scope_email、granted_scope_openid_email、granted_scope_profile_email、granted_scope_openid_profile_email、granted_scope_address、granted_scope_openid_address、granted_scope_profile_address、granted_scope_openid_profile_address、granted_scope_email_address、granted_scope_openid_email_address、granted_scope_profile_email_address、granted_scope_openid_profile_email_address、granted_scope_phone、granted_scope_openid_phone、granted_scope_profile_phone、granted_scope_openid_profile_phone、granted_scope_email_phone、granted_scope_openid_email_phone、granted_scope_profile_email_phone、granted_scope_openid_profile_email_phone、granted_scope_address_phone、granted_scope_openid_address_phone、granted_scope_profile_address_phone、granted_scope_openid_profile_address_phone、granted_scope_email_address_phone、granted_scope_openid_email_address_phone、granted_scope_profile_email_address_phone、granted_scope_openid_profile_email_address_phone) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。応答の scope は、与えた scope の32通りの組み合わせの値だけを扱う。
- ResponseTypeParam: 文字列型 (文字集合 ascii、長さ 64 以下、制約 session/response-type/format の根拠 saniwa/parameter/bounds)を代表値 3 個 (response_type_code、response_type_empty、response_type_token) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。response_type は3つの代表値だけを扱う。複数の値を空白で区切った response_type は検査していない。
- ChallengeMethodParam: 文字列型 (文字集合 ascii、長さ 64 以下、制約 session/challenge-method/format の根拠 saniwa/parameter/bounds)を代表値 3 個 (method_s256、method_empty、method_plain) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。code_challenge_method は3つの代表値だけを扱う。
- ClientState: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 2048 以下、制約 session/client-state/format の根拠 saniwa/parameter/bounds)を代表値 2 個 (client_state_1、client_state_2) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。認可リクエストの state は2つの代表値だけを扱う。長さの上限と、クエリへの符号化は検査していない。
- ErrorCode: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 64 以下、制約 session/error-code/format の根拠 rfc6749/error-response/error-code)を代表値 12 個 (error_invalid_request、error_login_required、error_account_selection_required、error_consent_required、error_access_denied、error_unsupported_response_type、error_invalid_scope、error_request_not_supported、error_request_uri_not_supported、error_invalid_client、error_invalid_grant、error_unsupported_grant_type) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。エラーコードは、規則が返す値だけを扱う。
- HeaderValue: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 256 以下、制約 session/header-value/format の根拠 saniwa/response/as-data)を代表値 7 個 (header_basic、header_no_store、header_no_cache、header_bearer、header_bearer_realm、header_bearer_invalid_request、header_bearer_invalid_token) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。応答のヘッダーの値は、規則が返す値だけを扱う。
- GrantTypeParam: 文字列型 (文字集合 ascii、長さ 256 以下、制約 session/grant-type/format の根拠 saniwa/parameter/bounds)を代表値 3 個 (grant_type_code、grant_type_empty、grant_type_refresh) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。grant_type は3つの代表値だけを扱う。
- MetadataValue: 文字列型 (文字集合 ascii、長さ 1 以上、長さ 64 以下、制約 session/metadata-value/format の根拠 saniwa/discovery/by-rule)を代表値 10 個 (metadata_query、metadata_public、metadata_rs256、metadata_client_secret_basic、metadata_client_secret_post、metadata_none、metadata_login、metadata_consent、metadata_select_account、metadata_create) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。メタデータの値は、規則が返す値だけを扱う。
- ServerUri: URI 型 (スキームの制限なし、制約 session/server-uri/absolute の根拠 saniwa/config/server-uris)を代表値 5 個 (server_issuer、server_authorize、server_token、server_userinfo、server_jwks) に抽象。代表値以外の値と、型の制約 (長さ・文字集合・形式) の検査は範囲外。発行者の識別子とエンドポイントは、既定の設定の値だけを扱う。設定の規則に反する値は、評価器の単体テストで確認する。
- Duration: 期間型 (単位 seconds、制約 session/duration/range の根拠 saniwa/duration/range)を整数に抽象。単位の換算と値の範囲の検査は範囲外。期間の単位の換算と、整数の型の上限の検査は範囲外。モデルでは秒を論理時刻の目盛りとして扱う。

## 関数の抽象

- s256Challenge: 具体定義 (S256 の code_challenge を code_verifier から計算する) を、代表値の間の対応を表す抽象本体に置換。外部関数 asciiBytes、sha256、base64url の計算は検査していない。SHA-256 と base64url の計算の正しさは確認していない。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。 代表値以外の code_verifier は存在しないものとして扱う。
- parsePrompt: 具体定義 (prompt を空白区切りで分解し、未知の値があれば拒否する) を、代表値の間の対応を表す抽象本体に置換。具体定義が呼ぶ関数 promptOfTokenは検査していない。空白区切りの分解の一般的な振る舞い (任意の長さと並び) は確認していない。代表値の入力だけを確認する。 代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- parseRedirectUri: 具体定義 (redirect_uri を部品に分ける。解釈できなければ失敗を返す) を、代表値の間の対応を表す抽象本体に置換。外部関数 interpretUri の計算は検査していない。URI の解釈の一般的な振る舞いは確認していない。代表の URI の入力だけを確認する。解釈の失敗は、代表値に無い入力だけで起きるため、検査していない。 代表の URI と部品の対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。
- requestedScopes: 具体定義 (scope の空白で区切った値のうち、対応するものを集める。大文字小文字を区別し、ほかの値は無視する) を、代表値の間の対応を表す抽象本体に置換。具体定義が呼ぶ関数 scopeTokenは検査していない。空白区切りの分解の一般的な振る舞いは確認していない。代表値の入力だけを確認する。 代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- parseRegisteredScopes: 具体定義 (クライアントに登録する scope の空白で区切った値を、集合にする。大文字小文字を区別し、対応しない値があれば失敗を返す) を、代表値の間の対応を表す抽象本体に置換。具体定義が呼ぶ関数 hasUnsupportedScope、requestedScopes、scopeTokenは検査していない。空白区切りの分解の一般的な振る舞いは確認していない。代表値の入力だけを確認する。 代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- grantedScope: 具体定義 (与えた scope を、openid、profile、email、address、phone の順に空白で区切った文字列にする) を、代表値の間の対応を表す抽象本体に置換。具体定義が呼ぶ関数 scopeTokenは検査していない。列の絞り込みと連結の一般的な振る舞いは確認していない。 32通りの対応表が具体定義と一致することは、モデル検査の外で検証する。
- codeIdOf: 具体定義 (認可コードから、保存に使う識別子を求める) を、代表値の間の対応を表す抽象本体に置換。外部関数 digestCode の計算は検査していない。SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。
- tokenIdOf: 具体定義 (アクセストークンから、保存に使う識別子を求める) を、代表値の間の対応を表す抽象本体に置換。外部関数 digestToken の計算は検査していない。SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。
- browserIdOf: 具体定義 (Cookie の値から、ブラウザの識別子を求める) を、代表値の間の対応を表す抽象本体に置換。外部関数 digestBrowser の計算は検査していない。SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。
- requestBindingOf: 具体定義 (認可リクエストごとの Cookie の値から、照合に使う識別子を求める) を、代表値の間の対応を表す抽象本体に置換。外部関数 digestRequest の計算は検査していない。SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。
- secretDigestOf: 具体定義 (client_secret から、登録に使うダイジェストを求める) を、代表値の間の対応を表す抽象本体に置換。外部関数 digestClientSecret の計算は検査していない。SHA-256 の計算の正しさと、異なる値のダイジェストが一致しないことは確認していない。代表値の対応表だけを使う。
- parseServerUri: 具体定義 (発行者の識別子かエンドポイントの URI を部品に分ける。解釈できなければ失敗を返す) を、代表値の間の対応を表す抽象本体に置換。外部関数 interpretServerUri の計算は検査していない。既定の設定の URI の入力だけを確認する。対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。
- parseClientIdentifier: 具体定義 (client_id を URL として部品に分ける。解釈できなければ失敗を返す) を、代表値の間の対応を表す抽象本体に置換。外部関数 interpretClientIdentifier の計算は検査していない。代表の client_id の入力だけを確認する。代表値に無い client_id は、解釈できないものとして扱う。検査では client_id の URL をラベルで表す。ラベルが表す URL の部品が参照実装の解釈と一致することは、モデル検査の外で検証する。
- hasDotSegment: 具体定義 (パスを / で区切った要素に、. か .. を表すものがあるか判定する。ドットを %2e か %2E で書いた要素も対象にする) を、代表値の間の対応を表す抽象本体に置換。パスの代表値の入力だけを確認する。. か .. を表す要素を持つパスは代表値に無く、検査していない。対応表が具体定義と一致することは、モデル検査の外で検証する。
- schemeLabelCount: 具体定義 (スキームをピリオドで区切った要素の数を返す) を、代表値の間の対応を表す抽象本体に置換。スキームの代表値の入力だけを確認する。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- isLocalhostName: 具体定義 (ホストをピリオドで区切った最後の要素が localhost か判定する) を、代表値の間の対応を表す抽象本体に置換。ホストの代表値の入力だけを確認する。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。localhost の下位の名前は代表値に無く、検査していない。
- isAddressHost: 具体定義 (ホストが IP アドレスを表すか判定する。コロンを含むホストは IPv6 の表記、最後の要素が数字を含み xn-- を含まないホストは IPv4 の表記とみなす。0x7f.1 や 2130706433 のような別表記も含む) を、代表値の間の対応を表す抽象本体に置換。具体定義が呼ぶ関数 hasDigitは検査していない。ホストの代表値の入力だけを確認する。対応表が具体定義と一致することは、モデル検査の外で検証する。IP アドレスの別表記は代表値に無く、検査していない。
- requestExpiryAt: 具体定義 (認可リクエストの期限を、開始時刻に設定の有効期間を足して求める) を、代表値の間の対応を表す抽象本体に置換。maxTime を超える期限は、どれも maxTime + 1 として扱う。このため、丸めた期限が設定の有効期間どおりの時刻になることと、丸めた期限から求めた Max-Age の秒数は検査していない。これらは、モデル検査の外で検証する。 異なる時刻に開始したリクエストの期限が、同じ値になる場合がある。maxTime を超える期限どうしの前後関係は検査していない。リクエストの Cookie の本数の規則は、この期限どうしを同じ期限として扱う。

## 検査範囲 (scope)

各 scope は、純粋関数と不変条件の定義を共有する。scope ごとに変えるのは、非決定的に選ぶ値の集合、有効にするアクション、対象の不変条件、到達確認である。

### promptNone

prompt=none。画面を表示せず、操作が必要ならエラーを返す。認証済みか未認証か、max_age と時刻の経過、id_token_hint と複数アカウントを組み合わせる

- accountIds: a1、a2
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_none
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、logoutAction
- 対象の不変条件: nonePendingNever、consentRequired、maxAgeHonored、maxAgeZeroAuthenticated、hintHonored、sessionAtIssuance
- 到達確認: reachNone、reachMaxAge
- 変異: pendingForNone

### promptLogin

prompt=login。認証済みでも、そのリクエスト内で再認証する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance、authTimeCoversRequestLogin、operationProgresses
- 到達確認: reachLogin、reachCancelled、reachLogoutMidway
- 変異: skipLoginPrompt、acceptOlderLogin、forgetDoneOperations

### promptLoginHint

prompt=login と id_token_hint の同時使用。ヒントのアカウントと異なるアカウントのログインと、ヒントのアカウントの再認証を含む

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: なし、a1、a2
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: loginPromptHonored、hintHonored、consentRequired、sessionAtIssuance
- 到達確認: reachLoginHint、reachHintMismatch
- 変異: ignoreHint、skipLoginPrompt

### promptConsent

prompt=consent。既存の同意があっても、そのリクエスト内で同意する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_consent
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: consentPromptHonored、consentRequired、sessionAtIssuance、operationProgresses
- 到達確認: reachConsent、reachCancelled、reachLogoutMidway、reachSignedInIssuance
- 変異: skipConsentPrompt、forgetDoneOperations

### promptSelectAccount

prompt=select_account。ログイン済みのアカウントを、そのリクエスト内で選択する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: なし、h1、h2
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_select_account
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: selectPromptHonored、consentRequired、sessionAtIssuance、foreignBrowserDenied、operationProgresses
- 到達確認: reachSelectAccount、reachCancelled、reachLogoutMidway、reachSignedInIssuance
- 変異: skipSelectPrompt、acceptForeignBrowser、forgetDoneOperations、forgetSelectedAccount

### promptCreate

prompt=create。そのリクエスト内で新規登録し、登録したアカウントだけにコードを発行する。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: なし、h1、h2
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_create
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、registerAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: createPromptHonored、consentRequired、sessionAtIssuance、foreignBrowserDenied、operationProgresses
- 到達確認: reachCreate、reachCancelled、reachLogoutMidway
- 変異: skipCreate、acceptForeignBrowser、forgetDoneOperations

### promptAbsent

prompt の指定なし。未認証なら認証し、同意が無ければ同意を求め、ログイン済みが複数なら選択を求める。操作の途中のログアウトと取り消しを含む

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: consentRequired、sessionAtIssuance、hintHonored、operationProgresses、renewalKeepsAccounts、emptiedCookieStaysEmpty
- 到達確認: reachNoPrompt、reachCancelled、reachLogoutMidway、reachSignedInIssuance
- 変異: skipConsentCheck、reuseConsentOfOtherClient、ignoreLogout、authTimeNow、forgetSelectedAccount、dropOtherAccounts、reuseEmptiedCookie

### promptCombination

許される prompt の併用。login と consent、select_account と login、select_account と login と consent

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login_consent、prompt_select_account_login、prompt_select_account_login_consent
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、cancelAction
- 対象の不変条件: loginPromptHonored、consentPromptHonored、selectPromptHonored、consentRequired
- 到達確認: reachLoginConsent、reachSelectLogin、reachSelectLoginConsent
- 変異: なし

### maxAge

max_age と時刻の経過。max_age=0 は prompt=login と同じ扱いになる。ログインの後に時刻が進んでも、そのリクエスト内の認証で max_age を満たし、同意を経て発行できる

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 3
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
- 到達確認: reachMaxAge、reachMaxAgeStale、reachMaxAgeZero、reachMaxAgeZeroConsent
- 変異: skipMaxAge、maxAgeZeroIgnored

### maxAgeTabs

同じブラウザの2つのタブが max_age=0 で、同じアカウントがそれぞれでログインする。一方のログインが認証時刻を進めても、他方のログインを無効にせず、再ログインなしで両方が発行できる

- accountIds: a1
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: 0 秒
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
- 到達確認: reachMaxAgeZeroTabs
- 変異: なし

### idTokenHint

id_token_hint と複数アカウント。ヒントと異なるアカウントではコードを発行しない。max_age と時刻の経過を同時に指定する

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: hintHonored、maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
- 到達確認: reachHint、reachHintMismatch、reachMaxAgeHint、reachSignedInIssuance
- 変異: ignoreHint、maxAgeZeroIgnored

### maxAgeHint

max_age=1 と id_token_hint の同時使用と時刻の経過。max_age を超えた認証と、ヒントのアカウントと異なるアカウントのログインを組み合わせる

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 3
- maxAgeChoices: 1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、selectAccountAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: hintHonored、maxAgeHonored、consentRequired、sessionAtIssuance
- 到達確認: reachMaxAgeHint、reachMaxAgeStale
- 変異: skipMaxAge

### concurrentRequests

同じブラウザの2つのリクエストの並行。別のタブでの認証が、他のリクエストの prompt=login を満たさない

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login、prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、logoutAction
- 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachTwoRequests、reachLogin
- 変異: なし

### foreignBrowser

リクエストの Cookie の値が一致しない操作。認証、同意、取り消し、コードの発行の完了は、開始時に発行した値を示すブラウザからだけ受け付ける

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1、request_2
- presentedChoices: なし、h1、h2
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 1
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_login、prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction、logoutAction
- 対象の不変条件: foreignBrowserDenied、foreignResponseFixed、loginPromptHonored、consentRequired、sessionAtIssuance
- 到達確認: reachLogin、reachCancelled
- 変異: acceptForeignBrowser、acceptAnyRequestCookie、completeWithoutOriginCheck、answerForeignBrowser

### foreignBrowserHint

id_token_hint と異なるアカウントのログインを、リクエストの Cookie の値が一致しないブラウザから試みる。失敗になる操作も、開始時に発行した値を示すブラウザからだけ受け付ける

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: なし、h1、h2
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし、a2
- uriChoices: uri_callback
- promptChoices: prompt_empty、prompt_login
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: startRequestAction、loginAction、consentAction、completeAction
- 対象の不変条件: foreignBrowserDenied
- 到達確認: reachHintMismatch
- 変異: acceptForeignHintMismatch、acceptForeignBrowser

### exchangeBinding

コードの交換。client_id、redirect_uri、code_verifier、有効期限が、コードに束縛した値と一致しない交換を拒否する

- accountIds: a1、a2
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2、token_3
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 3
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc、verifier_a、verifier_b
- credentialChoices: (式)、(式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1、2
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、exchangeAction
- 対象の不変条件: exchangeBound、singleExchange
- 到達確認: reachExchange、reachCodeExpired
- 変異: ignoreClientBinding、ignoreRedirectBinding、ignoreVerifier、ignoreExpiry

### exchangeReplay

コードの再提示と失効。使用済みコードの再提示を拒否し、発行先のクライアントが再提示したときだけ、発行済みのトークンを失効させる。被害者のクライアントが交換した後に、別のクライアントが認証に成功して提示しても、トークンを失効させない

- accountIds: a1、a2
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2、token_3
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc、verifier_a
- credentialChoices: (式)、(式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1、2
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、exchangeAction、presentForeignCodeAction
- 対象の不変条件: singleExchange、replayRevokesTokens、revokedOnlyByAuthenticated、revokedOnlyByIssuedClient、discardedCodeHasNoUsableToken
- 到達確認: reachExchange、reachPkceExchange、reachReplayRevoked、reachForeignReplayKept
- 変異: allowCodeReuse、keepTokensOnReplay、replayBeforeClientMatch、discardUsedCode

### invalidRequest

不正なリクエストの受付の判定。値の組み合わせを広く取り、深さは1とする。未登録のクライアントと redirect_uri、prompt の未知の値と併用、max_age、id_token_hint を含む

- accountIds: a1、a2
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2、cx
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし、0 秒、1 秒
- hintChoices: なし、a1、a2
- uriChoices: uri_callback、uri_callback_slash、uri_attacker
- promptChoices: prompt_empty、prompt_none、prompt_login、prompt_consent、prompt_select_account、prompt_create、prompt_none_login、prompt_create_login、prompt_login_consent、prompt_select_account_login、prompt_select_account_login_consent、prompt_unknown、prompt_double_space、prompt_upper
- verifierChoices: verifier_rfc、verifier_a、verifier_b
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction
- 対象の不変条件: conflictRejected、invalidDestinationNotRedirected、nonePendingNever、consentRequired、hintHonored、maxAgeHonored、sessionAtIssuance
- 到達確認: reachNoRedirect、reachConflictRejected
- 変異: acceptConflict、looseRedirectMatch

### redirectUriMatch

redirect_uri の照合。登録済みの URI との完全一致と、ネイティブクライアントのループバックでポートだけが異なる場合を許す。スキーム、ホスト、パスの違いと、web のクライアントのポートの違いは拒否する

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c3、c4
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_http、uri_custom、uri_loopback、uri_loopback_port、uri_loopback_path、uri_loopback_host、uri_web_loopback、uri_web_loopback_port
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 4
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction
- 対象の不変条件: redirectUriAllowed、webSecureScheme、portVariesOnlyForNativeLoopback、invalidDestinationNotRedirected
- 到達確認: reachCustomScheme
- 変異: webPortException、loopbackAnyScheme、ignoreHostDifference、ignorePathDifference、registerWebHttp

### redirectUriExchange

ネイティブクライアントのループバックで、登録と異なるポートの redirect_uri を使って発行したコードを、同じ URI で交換できる。交換では、認可リクエストの URI とポートまで完全に一致する値だけを受け付ける

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c3
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_loopback、uri_loopback_port、uri_custom
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 4
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction、exchangeAction
- 対象の不変条件: exchangeBound、singleExchange、redirectUriAllowed
- 到達確認: reachLoopbackPortExchange
- 変異: exchangePortDifference

### clientAuthentication

コードの交換のクライアント認証。機密クライアントの正しい認証、認証情報の欠落、誤った client_secret、登録と異なる方法、公開クライアントの認証情報、未登録のクライアントと、認証に失敗した再提示を含む。被害者のクライアントが交換した後に、公開クライアントなど別のクライアントを名乗って再提示する場合も含む

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2、c4、cx
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash、uri_web_loopback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)、(式)、(式)、(式)、(式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 4
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: startRequestAction、exchangeAction、presentForeignCodeAction
- 対象の不変条件: grantAuthenticated、revokedOnlyByAuthenticated、revokedOnlyByIssuedClient、replayRevokesTokens、exchangeBound、singleExchange
- 到達確認: reachPublicExchange、reachBasicExchange、reachPostExchange、reachReplayRevoked、reachForeignReplayKept
- 変異: skipClientAuthentication、ignoreClientSecret、ignoreAuthenticationMethod、replayBeforeAuthentication、replayBeforeClientMatch

### pkceSettings

PKCE を必須とする対象の設定。code_challenge の欠落、code_verifier の欠落、code_challenge の無いコードに code_verifier を付けた交換を、機密クライアントと公開クライアントで組み合わせる

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c4
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_web_loopback
- promptChoices: prompt_empty
- verifierChoices: なし、verifier_rfc、verifier_a
- credentialChoices: (式)、(式)
- pkceChoices: (式)、(式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、4
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: startRequestAction、exchangeAction
- 対象の不変条件: pkceEnforced、exchangeBound
- 到達確認: reachExchangeWithoutPkce、reachPkceMissing、reachPublicExchange
- 変異: acceptMissingChallenge、publicPkceOptional、acceptMissingVerifier、acceptPkceDowngrade

### idToken

コードの交換で作る ID Token の内容。発行者、利用者、クライアント、認証の時刻、nonce、発行時刻、有効期限が、認証リクエストと交換に対応する。2つのリクエストの nonce と利用者を取り違えない

- accountIds: a1、a2
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: a1、a2
- uriChoices: uri_callback、uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)、(式)
- pkceChoices: (式)
- nonceChoices: なし、nonce_1、nonce_2
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 2
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、exchangeAction
- 対象の不変条件: idTokenBound、singleExchange
- 到達確認: reachIdTokenNonce
- 変異: dropNonce、authTimeFromExchange

### authenticationContext

認証の時刻と ID Token の acr。認証の時刻が設定の時刻より前、同じ、後の場合を扱い、設定の時刻より後の認証にだけ設定の値を返す。返した値はメタデータの公開と食い違わない

- accountIds: a1
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty、prompt_login
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、completeAction、exchangeAction
- 対象の不変条件: acrMatchesLogin、acrAnnounced
- 到達確認: reachAcrReturned、reachAcrOmitted
- 変異: omitAcr、acrForOldLogin、acrForSameSecond、hideAcrValues、hideAcrClaim

### requestParameters

宛先と prompt 以外のパラメーターの検証。形式の誤りと重複、request と request_uri、response_type、scope、code_challenge_method を組み合わせる。深さは1とする

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_attacker
- promptChoices: prompt_empty、prompt_none
- verifierChoices: なし、verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)、(式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_empty、response_type_code、response_type_token
- scopeChoices: scope_openid、scope_openid_profile、scope_empty、scope_profile、scope_similar
- challengeMethodChoices: method_empty、method_plain、method_s256
- requestObjectChoices: (式)、(式)、(式)
- malformedChoices: (式)、(式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction
- 対象の不変条件: unsupportedParametersRejected、pkceEnforced、invalidDestinationNotRedirected
- 到達確認: reachPlainRejected、reachNonOidcRejected
- 変異: acceptPlain、acceptNonOidc、acceptMalformed、acceptUnknownResponseType、ignoreRequestObject

### authorizationResponses

認可エンドポイントの応答とメタデータ。操作待ち、コードの発行、リダイレクトで返す失敗、リダイレクトしない失敗と、state の有無を組み合わせる。深さは1とする

- accountIds: a1
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、cx
- requestIds: q1
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1、request_2
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_attacker
- promptChoices: prompt_empty、prompt_none、prompt_login、prompt_none_login、prompt_unknown
- verifierChoices: なし、verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし、client_state_1、client_state_2
- responseTypeChoices: response_type_code、response_type_token
- scopeChoices: scope_openid、scope_empty
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)、(式)、(式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction
- 対象の不変条件: authorizationResponseBound、metadataConsistent、foreignResponseFixed、requestCookieMatchesRequest
- 到達確認: reachStateReturned、reachErrorWithState
- 変異: dropClientState、redirectWith307、screenWith400、wrongResponseIssuer、hideIssuerSupport、redirectUntrusted、revealIssuedCode、answerForeignBrowser、hideRequestCookie、returnCookieAfterCompletion、returnUnmatchedCookie

### authorizationScreens

操作の後の応答。アカウントの選択、新規登録、ログイン、同意の画面と、発行の完了の要求が、リクエストの状態と一致する

- accountIds: a1、a2
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし、a1、a2
- uriChoices: uri_callback
- promptChoices: prompt_empty、prompt_login、prompt_consent、prompt_select_account、prompt_create
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、2
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction、selectAccountAction、registerAction、loginAction、consentAction、completeAction
- 対象の不変条件: authorizationResponseBound、loginCookieMatchesSession
- 到達確認: reachSelectAccount、reachCreate、reachLogin、reachConsent
- 変異: hideAccountChoices、showLoginForCreate、askCompletionEarly、offerMismatchedAccounts、suggestRequiredAccount、acceptOtherAccountConsent、hideLoginCookie、returnUnrenewedCookie、returnLoginCookieToForeignRequest

### requestExpiry

認可リクエストの期限。開始からログイン、同意、取り消し、発行の完了までの間に時刻が進み、操作待ち、発行済み、失敗のリクエストが期限を過ぎる

- accountIds: a1
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 4
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty、prompt_login
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、loginAction、consentAction、completeAction、cancelAction
- 対象の不変条件: expiredRequestUnavailable、issuedBeforeRequestExpiry、requestCookieExpiresWithRequest、requestCookieMatchesRequest、loginCookieMatchesSession、authorizationResponseBound、operationProgresses、foreignResponseFixed、discardedRequestUnobservable
- 到達確認: reachPendingExpired、reachIssuedExpired、reachFailedExpired、reachSignedInIssuance
- 変異: operateExpiredRequest、cancelExpiredRequest、completeExpiredRequest、issueAfterRequestExpiry、showExpiredRequest、returnExpiredRequestCookie、returnExpiredLoginCookie、fullRequestCookieLifetime、discardFreshRequest

### requestCookies

リクエストの Cookie の本数の上限。3個のリクエストの開始の間に時刻が進み、ブラウザが送る Cookie を、有効な値、一致しない値、読み取れない値、無しからリクエストごとに選ぶ

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2、q3
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1、request_2
- presentedChoices: h1
- requestCookieChoices: (式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)
- requestSecretsOfTabs: (式)
- maxTime: 4
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty、prompt_login、prompt_none_login
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2、q3
- userRequestIds: q1、q2、q3
- initialCookies: なし
- 有効なアクション: tick、startRequestAction
- 対象の不変条件: requestCookiesWithinLimit、requestCookiesKeptWithinLimit、olderRequestCookiesRemovedFirst、retainedRequestCookiesMatchLimit、unusableRequestCookiesRemoved、plantedRequestCookiesHarmless
- 到達確認: reachRequestCookiesOverLimit、reachUnusableRequestCookies
- 変異: ignoreRequestCookieLimit、omitIssuedRequestCookie、removeEveryRequestCookie、removeNewerRequestCookies、keepUnusableRequestCookies、removeStartedRequestCookie、countExpiredRequestCookies、countFinishedRequestCookies、countPlantedRequestCookies、forgetDroppedRequestCookies

### tokenResponses

トークンエンドポイントの応答。到達するコードの状態ごとに、クライアント、認証情報、code_verifier、grant_type、形式の誤り、パラメーターの欠落をすべて組み合わせて、規則を直接確かめる。認証情報の読み取り結果は、Authorization ヘッダー、本文の認証情報、本文の client_id を組み合わせて確かめる

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c3、cx
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_custom
- promptChoices: prompt_empty
- verifierChoices: なし、verifier_rfc
- credentialChoices: (式)、(式)、(式)、(式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 4
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、exchangeAction
- 対象の不変条件: tokenEndpointResponses、tokenRequestChecked、tokenClientRead、metadataConsistent
- 到達確認: reachPublicExchange、reachBasicExchange
- 変異: invalidClientAs400、dropChallenge、cacheableTokens、skipTokenClientAuth、acceptAnyGrantType、ignoreUnusableHeader、acceptTwoAuthMethods、ignoreUnsupportedCredentials、acceptCombinedCredentials、acceptClientIdMismatch、wrongMetadataIssuer

### accessTokenUse

アクセストークンの期限と失効と、UserInfo が返すクレーム。求める scope と同意、時刻の経過、コードの再提示による失効、攻撃者によるアクセストークンの入手を組み合わせる。すべての属性に値がある利用者、値が無い利用者、別の利用者の属性を渡す

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1、token_2
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 2
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid、scope_openid_profile、scope_openid_email、scope_openid_contact
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: tick、startRequestAction、consentAction、completeAction、exchangeAction、leakTokenAction
- 対象の不変条件: disclosureLimited、userInfoClaimsPublished、foreignAttributesWithheld、bearerRequestChecked、tokenEndpointResponses、consentRequired、discardedTokenUnobservable、discardedCodeHasNoUsableToken
- 到達確認: reachUserInfoClaims、reachAccountMismatch、reachTokenExpired、reachStolenToken
- 変異: ignoreTokenExpiry、ignoreTokenRevocation、releaseAllClaims、neverExpiringToken、grantUnrequestedScopes、acceptQueryToken、wrongExpiresIn、discardFreshToken、discardUsedCode、answerWithOtherAccount、hideSupportedClaim

### scopeConsent

scope ごとの同意。同意した範囲と異なる scope を求める2つ目のリクエストで、もう一度同意を求める

- accountIds: a1
- browserIds: b1、b2、b3
- browserSecrets: browser_1、browser_2、browser_3
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty、prompt_none
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid、scope_openid_profile、scope_openid_email
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、1、3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: startRequestAction、loginAction、consentAction、completeAction
- 対象の不変条件: consentRequired
- 到達確認: reachScopeUpgrade、reachSignedInIssuance
- 変異: ignoreScopeConsent、skipConsentCheck

### clientScopes

クライアントの登録内容による scope の制限。openid と profile だけを登録したクライアントが、登録内容に無い email を含む scope と、openid を含まない scope も求める

- accountIds: a1
- browserIds: b1
- browserSecrets: browser_1
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c2
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback_slash
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid、scope_openid_profile、scope_openid_email、scope_profile
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 1
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction、consentAction、completeAction、exchangeAction
- 対象の不変条件: scopesWithinRegistration、consentRequired、tokenEndpointResponses
- 到達確認: reachUnregisteredScopeDropped、reachScopeWithoutOpenidRejected
- 変異: ignoreClientScopes

### stolenCode

攻撃者が認可応答を読み、コードを自分で交換する。被害者のブラウザでは、クライアントが始めたリクエストと、攻撃者が code_challenge を選んだリクエストの両方が起きる。公開クライアント、機密クライアント、攻撃者が運用するクライアントを組み合わせる

- accountIds: a1、a2
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c2、c4
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash、uri_web_loopback
- promptChoices: prompt_empty
- verifierChoices: なし、verifier_rfc、verifier_a
- credentialChoices: (式)
- pkceChoices: (式)、(式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 5
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: startRequestAction、leakResponseAction、attackerExchangeAction
- 対象の不変条件: stolenCodeUseless
- 到達確認: reachAttackerExchange
- 変異: stolenCodeWithoutVerifier、stolenCodeOfAnotherClient、stolenCodeWithoutClientAuth

### codeInjection

攻撃者が知ったコードを、クライアントが応答を待つセッションに注入する。盗んだコードを攻撃者のセッションに入れる場合と、攻撃者のコードを被害者のセッションに入れる場合を、PKCE の有無と組み合わせる

- accountIds: a1、a2
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1、c4
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_web_loopback
- promptChoices: prompt_empty
- verifierChoices: なし、verifier_rfc、verifier_b
- credentialChoices: (式)、(式)
- pkceChoices: (式)、(式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 5
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: startRequestAction、leakResponseAction、injectCodeAction
- 対象の不変条件: injectionPrevented
- 到達確認: reachInjectionWithoutPkce、reachInjectionWithChosenChallenge
- 変異: injectWithoutVerifier

### clientDocument

クライアントのメタデータ文書による登録と、認可リクエストの開始。正直なクライアント、自分の文書を公開する攻撃者のクライアント、登録済みのクライアント、どちらの方法でも登録できない client_id に、正しい文書、無い文書、検証に失敗する文書を組み合わせる。深さは1とする

- accountIds: a1、a2
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: client_document、attacker_document、c1、cx
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash、uri_attacker、uri_http、uri_custom、uri_loopback、uri_loopback_port、uri_loopback_path、uri_web_loopback、uri_address
- promptChoices: prompt_empty、prompt_none、prompt_create、prompt_select_account
- verifierChoices: なし、verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)、(式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)、(式)
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0、3、6
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし
- 有効なアクション: startRequestAction
- 対象の不変条件: documentClientAdmitted、untrustedFailureNotRedirected、registeredDestinationKept、documentFailureScreen、discoveredClientPresented、documentSupportAnnounced、documentClientCodeBound、invalidDestinationNotRedirected、authorizationResponseBound、consentRequired、pkceEnforced
- 到達確認: reachDocumentRejected
- 変異: acceptOtherClientDocument、acceptErrorDocument、acceptSecretInDocument、acceptUnsupportedDocumentMethod、preferDocument、hideDocumentFailure、hideClientHost、hideLoopbackDestination、hideCustomSchemeDestination、redirectFailureToUntrusted、hideDocumentSupport、ignoreDocumentRedirectUri、acceptAddressRedirectUri、ignoreConsentSource、recordWrongCodeSource、rejectTemporaryFailure

### clientDocumentExchange

文書で登録するクライアントのコードの交換。正直なクライアントの文書の redirect_uri が2つのリクエストの間で変わる場合と、攻撃者が自分の文書で登録したクライアントとして、盗んだコードを交換する場合を含む。登録済みの機密クライアントのコードも対象にする

- accountIds: a1、a2
- browserIds: b1、b2
- browserSecrets: browser_1、browser_2
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: client_document、attacker_document、c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1、token_2
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback、uri_callback_slash、uri_attacker
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc、verifier_a
- credentialChoices: (式)、(式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし、(式)、(式)、(式)
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 6
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: startRequestAction、leakResponseAction、attackerExchangeAction、exchangeAction
- 対象の不変条件: documentClientCodeBound、grantAuthenticated、exchangeBound、stolenCodeUseless、singleExchange
- 到達確認: reachDocumentExchange、reachDocumentChangedExchange、reachAttackerDocumentExchange
- 変異: ignoreDocumentRedirectUri、acceptDocumentClientCredentials、documentClientTakesOtherCodes、ignoreClientBinding

### tabsSharingCookie

発行済みの Cookie があるブラウザの2つのタブ。片方のタブのログインで、もう片方のタブの次に必要な操作が変わる

- accountIds: a1
- browserIds: b1、b2、b3、b4、b5、b6
- browserSecrets: browser_1、browser_2、browser_3、browser_4、browser_5、browser_6
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0
- tabIds: t1、t2
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: b1
- 有効なアクション: openTab、receiveResponse、loginTab、consentTab、completeTab
- 対象の不変条件: noStuckTab、consentRequired
- 到達確認: reachTabCompleted、reachTwoTabsCompleted、reachRefusedScreen
- 変異: skipConsentCheck、refusalWithoutScreen

### tabsWithoutCookie

Cookie の無いブラウザで同時に開いた2つのタブ。認可の開始ごとに別のログイン状態の Cookie を発行し、後の応答が先の値を上書きする。リクエストごとの Cookie は、リクエストごとに残る

- accountIds: a1
- browserIds: b1、b2、b3、b4、b5、b6
- browserSecrets: browser_1、browser_2、browser_3、browser_4、browser_5、browser_6
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_login_consent
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0
- tabIds: t1、t2
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: なし
- 有効なアクション: openTab、receiveResponse、loginTab、consentTab、completeTab
- 対象の不変条件: noStuckTab、loginPromptHonored、consentPromptHonored
- 到達確認: reachTabCompleted、reachTwoTabsCompleted、reachRefusedScreen
- 変異: skipLoginPrompt、skipConsentPrompt、refusalWithoutScreen、denyStartingBrowser、sharedRequestCookie、removeOtherTabCookies

### tabsControl

発行済みの Cookie があるブラウザの2つのタブで、どちらのリクエストも、そのリクエスト内の認証と同意を求める。2つの行き止まりの原因が無い対照

- accountIds: a1
- browserIds: b1、b2、b3、b4、b5、b6
- browserSecrets: browser_1、browser_2、browser_3、browser_4、browser_5、browser_6
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_login_consent
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0
- tabIds: t1、t2
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2
- userRequestIds: q1、q2
- initialCookies: b1
- 有効なアクション: openTab、receiveResponse、loginTab、consentTab、completeTab
- 対象の不変条件: noStuckTab、loginPromptHonored、consentPromptHonored
- 到達確認: reachTabCompleted、reachTwoTabsCompleted
- 変異: denyStartingBrowser、skipLoginPrompt、skipConsentPrompt

### plantedCookie

攻撃者が自分で発行を受けた Cookie を被害者のブラウザに植え付け、被害者がその Cookie のままログインする

- accountIds: a1
- browserIds: b1、b2、b3、b4、b5、b6
- browserSecrets: browser_1、browser_2、browser_3、browser_4、browser_5、browser_6
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2、q3
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2、q3
- userRequestIds: q1、q2、q3
- initialCookies: なし
- 有効なアクション: obtainCookie、authorizeWithKnownCookie、openTab、receiveResponse、loginTab、consentTab、completeTab、plantCookie
- 対象の不変条件: attackerCookieNeverSignsInVictim、consentRequired
- 到達確認: reachVictimSignsInWithPlantedCookie、reachTabCompleted
- 変異: skipConsentCheck、keepCookieOnLogin、keepOldSession

### cookieWithoutPlanting

攻撃者と被害者がそれぞれの Cookie で認可を進め、Cookie の植え付けが起きない対照

- accountIds: a1
- browserIds: b1、b2、b3、b4、b5、b6
- browserSecrets: browser_1、browser_2、browser_3、browser_4、browser_5、browser_6
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2、q3
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 0
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1、q2、q3
- userRequestIds: q1、q2、q3
- initialCookies: なし
- 有効なアクション: obtainCookie、authorizeWithKnownCookie、openTab、receiveResponse、loginTab、consentTab、completeTab
- 対象の不変条件: attackerCookieNeverSignsInVictim、consentRequired
- 到達確認: reachVictimLoginBesideAttacker、reachTabCompleted
- 変異: shareBrowserIdentity、skipConsentCheck

### plantedRequest

攻撃者が、自分が始めたリクエストの Cookie と画面を被害者のブラウザに植え付け、攻撃者と被害者が同じリクエストを操作する。ログイン状態の Cookie の植え付けも組み合わせる

- accountIds: a1、a2
- browserIds: b1、b2、b3、b4、b5、b6
- browserSecrets: browser_1、browser_2、browser_3、browser_4、browser_5、browser_6
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1
- codeValues: code_1
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty、prompt_login、prompt_consent、prompt_select_account
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q1
- initialCookies: なし、b1
- 有効なアクション: obtainCookie、authorizeWithKnownCookie、openTab、receiveResponse、loginTab、consentTab、completeTab、selectTab、loginAsAttacker、selectAsAttacker、consentAsAttacker、completeAsAttacker、cancelAsAttacker、plantCookie、plantRequest
- 対象の不変条件: attackerNeverReceivesVictimCode、attackerCookieNeverSignsInVictim、consentRequired
- 到達確認: reachAttackerReceivesOwnCode、reachAttackerLearnsVictimAccount、reachVictimConsentsToAttackerRequest
- 変異: deliverCodeWithoutLogin、deliverCodeThroughKeptCookie

### plantedRequestBesideOwn

被害者が自分で始めた認可と並行して、攻撃者が、自分が始めたリクエストの Cookie と画面を被害者のブラウザに植え付ける

- accountIds: a1、a2
- browserIds: b1、b2、b3、b4、b5、b6
- browserSecrets: browser_1、browser_2、browser_3、browser_4、browser_5、browser_6
- startBrowsersOfTabs: (式)
- loginSecretsOfRenewals: (式)
- clientCandidates: c1
- requestIds: q1、q2
- codeValues: code_1、code_2
- tokenValues: token_1
- requestSecrets: request_1
- presentedChoices: h1
- requestCookieChoices: (式)
- requestSecretsOfTabs: (式)
- maxTime: 0
- maxAgeChoices: なし
- hintChoices: なし
- uriChoices: uri_callback
- promptChoices: prompt_empty
- verifierChoices: verifier_rfc
- credentialChoices: (式)
- pkceChoices: (式)
- nonceChoices: なし
- clientStateChoices: なし
- responseTypeChoices: response_type_code
- scopeChoices: scope_openid
- challengeMethodChoices: method_s256
- requestObjectChoices: (式)
- malformedChoices: (式)
- documentChoices: なし
- attackerVerifiers: なし、verifier_a
- attackerCredentials: (式)、(式)
- scenarioChoices: 3
- tabIds: t1
- userAccounts: a1
- attackerAccounts: a2
- attackerRequestIds: q1
- userRequestIds: q2
- initialCookies: なし、b1
- 有効なアクション: obtainCookie、authorizeWithKnownCookie、openTab、receiveResponse、loginTab、consentTab、completeTab、selectTab、loginAsAttacker、selectAsAttacker、consentAsAttacker、completeAsAttacker、cancelAsAttacker、plantCookie、plantRequest
- 対象の不変条件: attackerNeverReceivesVictimCode、consentRequired
- 到達確認: reachAttackerReceivesOwnCode、reachTabCompleted
- 変異: deliverCodeThroughKeptCookie

## scope の値の絞り込みで検査から外れるもの (判定に影響する)

- 値の組み合わせ: 各 scope は、その scope が選ぶ値の直積だけを探索する。異なる scope の値をまたぐ組み合わせは、どの scope でも探索していない。
- 個数: アカウント、ブラウザ、クライアント、リクエスト、コード、トークンの個数は、どの scope でも有限である。個数を増やした場合の振る舞いは検査していない。
- promptNone: prompt=none と他の値の併用は invalidRequest で扱う。コードの交換は扱わない。ブラウザとクライアントは2個、リクエストは2個までを選ぶ
- promptLogin: max_age と id_token_hint は選ばない。id_token_hint との併用は promptLoginHint で扱う。コードの交換は扱わない。クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptLoginHint: max_age は選ばない。コードの交換は扱わない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む。リクエストは2個、時刻は 0 から 2 までを選ぶ。他の prompt との併用は選ばない
- promptConsent: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptSelectAccount: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptCreate: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptAbsent: max_age と id_token_hint は選ばない。コードの交換は扱わない。ブラウザの識別子は3個、クライアントは2個、リクエストは2個、時刻は 0 から 1 までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。他の prompt との併用は promptCombination と invalidRequest で扱う
- promptCombination: create を含む併用は扱わない。禁止された併用は invalidRequest で扱う。max_age と id_token_hint は選ばない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む
- maxAge: max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 3 まで、max_age は なし、0 秒、1 秒を選ぶ。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む
- maxAgeTabs: アカウントとクライアントは1個、利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む。max_age は 0 秒だけを選ぶ。max_age と他の prompt の組み合わせ、id_token_hint は選ばない。時刻は 0 から 2 までである
- idTokenHint: id_token_hint と他の prompt の組み合わせは選ばない。時刻は 0 から 1 までのため、max_age が 1 秒のときの期限切れは選ばない (max_age が 0 秒のときの期限切れは選ぶ)。max_age が 1 秒のときの期限切れと id_token_hint の組み合わせは maxAgeHint で扱う。クライアントは1個、リクエストは2個を選ぶ。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む
- maxAgeHint: max_age なしと max_age が 0 秒のときの id_token_hint との組み合わせは idTokenHint で扱う。id_token_hint と他の prompt の組み合わせは選ばない。クライアントは1個、リクエストは2個、時刻は 0 から 3 までを選ぶ。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む
- concurrentRequests: 3つ以上のリクエストは扱わない。max_age と id_token_hint は選ばない。ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである
- foreignBrowser: max_age と id_token_hint は選ばない。ブラウザの識別子は3個、リクエストは2個、リクエストの Cookie の値は2個までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである
- foreignBrowserHint: max_age は選ばない。アカウントの選択、新規登録、取り消し、ログアウトは扱わない。クライアントは1個、ブラウザの識別子は3個、リクエストは2個までを選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである
- exchangeBinding: 認証情報は、各クライアントの正しい値だけを選ぶ。認証の失敗は clientAuthentication で扱う。コードの発行までの操作 (認証、同意、選択) は扱わない。初期状態でログインと同意が済んでいる。攻撃者の redirect_uri は選ばない
- exchangeReplay: 認証情報は、各クライアントの正しい値だけを選ぶ。認証の失敗は clientAuthentication で扱う。束縛した値の不一致は exchangeBinding で扱う。コードの発行までの操作は扱わない。攻撃者の redirect_uri と3つ目の code_verifier は選ばない。認可コードとアクセストークンの記録を消す操作は、モデルに含めない。記録を消した後の状態遷移は確認していない。認可コードの有効期間は2、アクセストークンの有効期間は1のため、トークンはコードの期限より長く残らない。このため、使用済みのコードの記録をコードの期限だけで消してよいとする誤りは、検出できない。この誤りと、未使用のコードの記録を消してよい時期は、評価器の単体テストで確認する
- invalidRequest: リクエストの開始の1手だけを探索する。開始後の操作と、2つ目のリクエストは扱わない
- redirectUriMatch: リクエストの開始の1手だけを探索する。コードの交換は redirectUriExchange で扱う。クライアントは web (c1 と c4) とネイティブ (c3) の3個、リクエストは1個、redirect_uri は12個の代表値のうち9個を選ぶ。クエリ、userinfo、フラグメント、大文字小文字、パーセントエンコード、ホストの接尾辞、IPv6 の別表記を含む URI は代表値に無い。これらの照合は、評価器の単体テストで確認する
- redirectUriExchange: クライアントはネイティブの c3 の1個、リクエストは1個、redirect_uri は3個の代表値を選ぶ。認可コードの有効期限と再提示は exchangeBinding と exchangeReplay で扱う
- clientAuthentication: クライアントは client_secret_basic (c1)、client_secret_post (c2)、公開 (c4)、未登録 (cx) の4個、リクエストは2個、code_verifier は1個を選ぶ。時刻は進めない。ネイティブクライアントの交換は redirectUriExchange で扱う
- pkceSettings: クライアントは client_secret_basic (c1) と公開 (c4) の2個、リクエストは2個を選ぶ。OP の設定は開始時に決まり、途中で変わらない。認証と同意の操作は扱わない。code_challenge_method は S256 だけを選び、ほかの値は requestParameters で扱う
- idToken: 署名と JWT の符号化は扱わない。リクエスト内の認証は選ばず、初期状態の認証だけを使う。認証の時刻をコードに記録することは maxAge などの検査範囲で確認する。code_verifier は1個、時刻は 0 から 2 までを選ぶ
- authenticationContext: 認証の水準を設定していない場合は、単体テストで確認する。複数のアカウントとリクエストは扱わない。利用者は a1、クライアントは c1 とする。a1 は時刻 0 でログイン済みで、同意済みである。時刻は 0 から 2 まで、設定の時刻は 1 とする。同意、アカウントの選択、新規登録、取り消し、ログアウトは扱わない
- requestParameters: リクエストの開始の1手だけを探索する。値の形式の検査と重複の検出は、HTTP の層の要求であり、HTTP の層は未実装で、DSL から設計し直すため確認していない。ここでは検出した結果だけを選ぶ。max_age と id_token_hint は選ばない
- authorizationResponses: リクエストの開始の1手だけを探索する。操作の後の応答は authorizationScreens で扱う。クエリへの符号化は HTTP の層の要求であり、HTTP の層は未実装で、DSL から設計し直すため確認していない。access_denied と account_selection_required の応答は、ここでは選ばない
- authorizationScreens: max_age は選ばない。prompt=none と prompt の併用は選ばない。コードの交換、取り消し、ログアウトは扱わないため、操作の後のエラーの応答は確認していない。アカウントは2個、クライアントとリクエストは1個とし、時刻は進めない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む
- requestExpiry: リクエスト、アカウント、クライアントは1個、リクエストの有効期間は4、時刻は 0 から 4 までとする。このため、期限を過ぎるのは、時刻 0 に開始したリクエストだけで、期限の時刻ちょうどだけを探索する。期限より後の時刻は、評価器の単体テストで確認する。アカウントの選択と新規登録は、期限を過ぎたリクエストが拒否することだけを確認する。max_age、id_token_hint、prompt=none は選ばない。期限の異なる複数のリクエストは、評価器の単体テストで確認する。ブラウザが Max-Age を過ぎた Cookie を送らなくなることは、モデルに含めない。コードの交換は扱わない。リクエストの記録を消す操作は、モデルに含めない。消してよいと判定した記録がある場合と無い場合の応答を、到達した状態ごとに比べる。記録を消した後の状態遷移は確認していない。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインは2回までである
- requestCookies: リクエストは3個、上限は2本、リクエストの有効期間は4、時刻は 0 から 4 までとする。アカウント、クライアント、ブラウザは1個とし、操作はリクエストの開始だけを選ぶ。期限は、時刻 0 に開始したリクエストと、時刻 1 以後に開始したリクエストの2種類になる。時刻 1 以後に開始したリクエストどうしの新旧は区別しない。3種類以上の期限、3以上の上限、4本以上の Cookie は、評価器の単体テストで確認する。送られた Cookie を調べる順序は1通りだけを探索する。順序によらず結果が同じになることも、評価器の単体テストで確認する。リクエストの Cookie の値は2種類とし、2個以上のリクエストが同じ値を持つ場合も含む。送られる Cookie は、ブラウザの状態によらずに選ぶ。削除の指示に従ったブラウザが次の開始で送る Cookie と、同時に送った開始で一時的に上限を超えることは、モデルに含めない
- tokenResponses: 該当するコードの無い交換は、評価器の単体テストで確認する。JSON への書き出しと ID Token の署名は扱わない
- accessTokenUse: アカウント、ブラウザ、クライアント、リクエストは1個とする。アクセストークンの有効期間は1、時刻は 0 から 2 までとする。クレームの値は種類ごとに1つの代表値とし、値の違いは確認していない。属性は、すべてに値がある場合と、すべてに値が無い場合だけを渡す。一部の属性に値がある場合と、アカウントの削除は確認していない。認可コードとアクセストークンの記録を消す操作は、モデルに含めない。記録を消した後の状態遷移は確認していない。認可コードの有効期間は2、アクセストークンの有効期間は1のため、トークンはコードの期限より長く残らない。このため、使用済みのコードの記録をコードの期限だけで消してよいとする誤りは、検出できない。この誤りと、未使用のコードの記録を消してよい時期は、評価器の単体テストで確認する。HTTP の層は未実装で、DSL から設計し直す
- scopeConsent: アカウントとクライアントは1個とする。利用者のブラウザは1個を想定し、ログインで値を替えるため、ブラウザの識別子は3個を選ぶ。使った値は移し先にしないため、1回の実行で探索するログインと新規登録は、合わせて2回までである。古い値で操作する場合も含む。時刻は進めない。一部の scope だけに同意する操作は無い
- clientScopes: アカウント、ブラウザ、クライアント、リクエスト、コード、トークンは1個とする。時刻は進めない。openid が残らない要求は profile だけを選ぶ。登録内容の変更は扱わない。登録した全クライアントの scope が openid を含むことは、定数だけを読むためモデル検査では確認せず、単体テストで確認する
- stolenCode: 被害者 (a1、b1) と攻撃者 (a2、b2) はログイン済みで、同意も済んでいる。攻撃者が運用するクライアントは c2 で、攻撃者は c2 の client_secret だけを知っている。時刻は進めない。クライアントの code_verifier は漏れないとする
- codeInjection: 被害者 (a1、b1) と攻撃者 (a2、b2) はログイン済みで、同意も済んでいる。クライアントは、応答を待つセッションの code_verifier と自分の認証情報で交換する。state と nonce によるクライアント側の検証は、モデルに含めない。時刻は進めない
- clientDocument: リクエストの開始の1手だけを探索する。コードの交換は clientDocumentExchange で扱う。client_id の URL は正しい2個の代表値だけを選ぶ。登録済みの client_id は、URL でない c1 だけを選ぶ。URL の条件、URL の client_id を登録した場合、文書の読み取りの上限、IP アドレスの別表記は、評価器の単体テストで確認する。文書の取得、名前の解決、TLS、キャッシュは外側の層の要求であり、確認していない。設定は Enabled だけを選ぶ。Disabled の場合は、評価器の単体テストで確認する。設定と登録内容はモデルの定数のため、認可の開始の後に設定か登録内容が変わる場合はモデルで検査せず、評価器の単体テストで確認する。正直なクライアントの client_id を名乗る文書に、攻撃者の redirect_uri は選ばない
- clientDocumentExchange: 被害者 (a1、b1) と攻撃者 (a2、b2) はログイン済みである。正直なクライアントと c1 には2人が同意し、攻撃者のクライアントの文書には攻撃者だけが同意している。a1 は、攻撃者のクライアントの client_id に、事前の登録の出どころの同意を持つ。同意の操作は扱わない。時刻は進めない。ループバックの redirect_uri の交換は redirectUriExchange で扱う。設定と登録内容はモデルの定数のため、発行の後に設定か登録内容が変わる交換は、モデルで検査しない。登録の取り消しと、文書から登録への切り替えは、単体テストで確認する。発行の後に設定を変える交換は確認していない
- tabsSharingCookie: アカウントとクライアントは1個、タブとリクエストは2個、Cookie は発行済みの b1 だけを選ぶ。時刻は進めない。ブラウザの識別子は6個とする。Cookie の値は再利用しないため、ログインでの値の入れ替えは5回まで探索する。prompt は指定しない。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。上限を超えたときに続けられなくなるタブは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。
- tabsWithoutCookie: アカウントとクライアントは1個、タブとリクエストは2個、最初の Cookie は無い状態だけを選ぶ。時刻は進めない。ブラウザの識別子は6個とする。Cookie の値は再利用しないため、ログインでの値の入れ替えは4回まで探索する。別のタブの操作で次に必要な操作が変わらないように、prompt は login consent だけを選ぶ。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。上限を超えたときに続けられなくなるタブは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。
- tabsControl: アカウントとクライアントは1個、タブとリクエストは2個、Cookie は発行済みの b1 だけを選ぶ。時刻は進めない。ブラウザの識別子は6個とする。Cookie の値は再利用しないため、ログインでの値の入れ替えは5回まで探索する。prompt は login consent だけを選ぶ。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。上限を超えたときに続けられなくなるタブは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。
- plantedCookie: アカウントとクライアントとタブは1個、リクエストは3個とする。ブラウザの識別子は6個とし、開始で発行する値とログインで替える値に3個ずつ使う。Cookie の値は再利用しないため、ログインでの値の入れ替えは3回まで探索する。被害者はログインしておらず、最初の Cookie を持たない。攻撃者は、ログインと同意の操作を行わない。Cookie の値とそのダイジェストは区別しない。時刻は進めない。prompt は指定しない。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。攻撃者が始めたリクエストを被害者が操作することと、攻撃者が画面を送信して発行を完了することは、この範囲では扱わない。この2つは plantedRequest と plantedRequestBesideOwn で扱う。攻撃者は、開始でリクエストの Cookie を送らない。リクエストの Cookie の植え付けで、被害者の手続きの Cookie が削除の対象になることは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。
- cookieWithoutPlanting: アカウントとクライアントとタブは1個、リクエストは3個とする。ブラウザの識別子は6個とし、開始で発行する値とログインで替える値に3個ずつ使う。Cookie の値は再利用しないため、ログインでの値の入れ替えは3回まで探索する。被害者はログインしておらず、最初の Cookie を持たない。攻撃者は、ログインと同意の操作を行わない。Cookie の値とそのダイジェストは区別しない。時刻は進めない。prompt は指定しない。取り消し、アカウントの選択、新規登録、エラー応答は扱わない。攻撃者が始めたリクエストを被害者が操作することと、攻撃者が画面を送信して発行を完了することは、この範囲では扱わない。この2つは plantedRequest と plantedRequestBesideOwn で扱う。攻撃者は、開始でリクエストの Cookie を送らない。リクエストの Cookie の植え付けで、被害者の手続きの Cookie が削除の対象になることは確認していない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。
- plantedRequest: アカウントは2個、クライアントとタブとリクエストは1個とする。被害者がログインできるのは a1 だけ、攻撃者がログインできるのは a2 だけとする。被害者の最初の状態は、a1 でログイン済みの Cookie を持つか、ログイン状態の Cookie を持たないかのどちらかとする。Cookie を持たない場合も、どの登場人物も知らない識別子 b1 に、a1 のログインが残る。リクエストは1個のため、被害者自身の手続きが並行する場合は plantedRequestBesideOwn で扱う。ブラウザの識別子は6個とする。開始で発行する値とログインで替える値の割り当てを固定する。Cookie の値は再利用しないため、ログインでの値の入れ替えは4回まで探索する。割り当ての順序による動作の違いは確認していない。prompt は、指定なし、login、consent、select_account のどれか1つを選び、値の併用は扱わない。攻撃者が被害者のタブに開かせる画面は、攻撃者がそのリクエストで最後に受け取った画面とする。OP が、被害者のタブが開いた時点の状態で画面を決める動作は確認していない。開かせた画面が古ければ、OP は被害者の操作を拒否し、次の画面を返す。応答を待つタブには、画面を開かせない。攻撃者が操作するのは、自分が始めたリクエストだけとする。被害者が始めたリクエストの識別子と Cookie を攻撃者が知る場合は、確認していない。攻撃者は、開始でリクエストの Cookie を送らない。認可コードの行き先は、OP が応答を返したブラウザだけで判定する。被害者のブラウザからクライアントに認可コードが届いた後の経路は、検査しない。攻撃者が運用するクライアントが被害者の認可コードを受け取る場合も、検査しない。攻撃者が自分のアカウントでログインした Cookie を植え付け、被害者に攻撃者のアカウントで認可を完了させる攻撃には、不変条件を定めていない。Cookie の値とそのダイジェストは区別しない。時刻は進めないため、期限を過ぎたリクエストの操作は確認していない。id_token_hint と max_age は指定しない。開始の失敗、新規登録、ログアウト、被害者による取り消しは扱わない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。
- plantedRequestBesideOwn: アカウントとリクエストは2個、クライアントとタブは1個とする。被害者がログインできるのは a1 だけ、攻撃者がログインできるのは a2 だけとする。被害者の最初の状態は、a1 でログイン済みの Cookie を持つか、ログイン状態の Cookie を持たないかのどちらかとする。Cookie を持たない場合も、どの登場人物も知らない識別子 b1 に、a1 のログインが残る。状態数を抑えるため、q1 は攻撃者だけが始め、q2 は被害者だけが始めるように固定する。このため、攻撃者が2つのリクエストを使う場合と、被害者が2つのリクエストを始める場合は、この範囲では確認していない。タブは1個のため、被害者が自分の手続きの途中で攻撃者の画面を開くと、自分の手続きの画面には戻らない。ブラウザの識別子は6個とする。開始で発行する値とログインで替える値の割り当てを固定する。Cookie の値は再利用しないため、ログインでの値の入れ替えは3回まで探索する。割り当ての順序による動作の違いは確認していない。prompt は指定しない。攻撃者が知る Cookie の値が被害者のログインを指さないことは、この範囲では判定しない。plantedCookie と plantedRequest で判定する。変異 deliverCodeWithoutLogin は、prompt を指定しないとログインの画面が表示されず、認可が進まないため、plantedRequest で検出する。リクエストは2個のため、リクエストの Cookie は本数の上限を超えない。植え付けで被害者の手続きの Cookie が削除の対象になることは確認していない。攻撃者が被害者のタブに開かせる画面は、攻撃者がそのリクエストで最後に受け取った画面とする。OP が、被害者のタブが開いた時点の状態で画面を決める動作は確認していない。開かせた画面が古ければ、OP は被害者の操作を拒否し、次の画面を返す。応答を待つタブには、画面を開かせない。攻撃者が操作するのは、自分が始めたリクエストだけとする。被害者が始めたリクエストの識別子と Cookie を攻撃者が知る場合は、確認していない。攻撃者は、開始でリクエストの Cookie を送らない。認可コードの行き先は、OP が応答を返したブラウザだけで判定する。被害者のブラウザからクライアントに認可コードが届いた後の経路は、検査しない。攻撃者が運用するクライアントが被害者の認可コードを受け取る場合も、検査しない。攻撃者が自分のアカウントでログインした Cookie を植え付け、被害者に攻撃者のアカウントで認可を完了させる攻撃には、不変条件を定めていない。Cookie の値とそのダイジェストは区別しない。時刻は進めないため、期限を過ぎたリクエストの操作は確認していない。id_token_hint と max_age は指定しない。開始の失敗、新規登録、ログアウト、被害者による取り消しは扱わない。組み込むアプリケーションがリクエストごとの Cookie を取り違えることは確認していない。

## 実装へ生成しない操作

- startAuthorization: Cookie の発行と画面の表示は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う
- submitLogin: ログイン画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う
- submitSelection: アカウントの選択画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う
- submitConsent: 同意画面は組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う
- submitCompletion: 発行の完了の呼び出しは組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う
- submitCancellation: 操作の取り消しの呼び出しは組み込むアプリケーションが担うため、ブラウザの振る舞いを検査するときにだけ使う

## 影響錐の縮約で除いたもの (判定に影響しない)

scope ごとに、不変条件と到達確認を影響錐が近いものにまとめ、まとめた対象の判定に影響しない要素を、検査用の Quint から除く。値の集合は絞らないので、値の組み合わせは失われない。全体のモデル session.qnt は縮約しない。

除くのは、対象の式が読まない状態変数と、その状態変数への代入、錐の中の状態変数を変えないアクション、使われなくなった選択、束縛、定数、関数である。錐の中の状態変数を変えるアクションのガードが読む状態変数は、除かずに錐へ加える。選択は、空の集合から選ぶと実行できなくなるため、定数の集合から選び、空でないと分かるものだけを除く。

状態変数の中のレコードは、縮約後の式のどこからも読まれず、その値が読まれる項目の値にも影響しない項目を除く。レコード全体を比較する型、Set の要素の数や有無を調べる型、Map のキーになる型の項目は、同一性に関わるため除かない。すべての項目が不要になったレコードは、常に true の項目 present を 1 個だけ持たせる。

### promptNone

- 生成物: session.promptNone.1.qnt
  - 対象の不変条件: consentRequired、maxAgeHonored、maxAgeZeroAuthenticated、hintHonored、sessionAtIssuance
  - 対象の到達確認: reachNone、reachMaxAge
  - 残した状態変数: sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: accounts、tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、nonce、clientState、expiresAt、state、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Context の accounts、Event の presented、replacedExpired、Issuance の browser、presented、code、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptNone.2.qnt
  - 対象の不変条件: nonePendingNever
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、redirectUri、codeChallenge、nonce、clientState、expiresAt、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### promptLogin

- 生成物: session.promptLogin.1.qnt
  - 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance、authTimeCoversRequestLogin
  - 対象の到達確認: reachLogin
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、selectAccount、registerAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、at、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptLogin.2.qnt
  - 対象の不変条件: operationProgresses
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations、settings
  - 除いた状態変数: tokens、events、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated

### promptLoginHint

- 生成物: session.promptLoginHint.1.qnt
  - 対象の不変条件: loginPromptHonored、hintHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachLoginHint
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authenticationFor、selectAccount、registerAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、at、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptLoginHint.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachHintMismatch
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、failedOperations
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、FailedOperation の presented、RegistrationFindings の warnings、unevaluated

### promptConsent

- 生成物: session.promptConsent.1.qnt
  - 対象の不変条件: consentPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachConsent、reachSignedInIssuance
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、selectAccount、registerAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、at、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptConsent.2.qnt
  - 対象の不変条件: operationProgresses
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations、settings
  - 除いた状態変数: tokens、events、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated

### promptSelectAccount

- 生成物: session.promptSelectAccount.1.qnt
  - 対象の不変条件: foreignBrowserDenied
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、cancellations、issuances、settings、failedOperations
  - 除いた状態変数: tokens、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Event の kind、account、replacedExpired、Cancellation の browser、FailedOperation の browser、Issuance の browser、account、code、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptSelectAccount.2.qnt
  - 対象の不変条件: selectPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachSelectAccount、reachSignedInIssuance
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registerAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、at、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptSelectAccount.3.qnt
  - 対象の不変条件: operationProgresses
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations、settings
  - 除いた状態変数: tokens、events、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated

### promptCreate

- 生成物: session.promptCreate.1.qnt
  - 対象の不変条件: foreignBrowserDenied
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、cancellations、issuances、settings、failedOperations
  - 除いた状態変数: tokens、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Event の kind、account、replacedExpired、Cancellation の browser、FailedOperation の browser、Issuance の browser、account、code、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptCreate.2.qnt
  - 対象の不変条件: createPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachCreate
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authenticationFor、selectAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、at、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptCreate.3.qnt
  - 対象の不変条件: operationProgresses
  - 対象の到達確認: reachCancelled、reachLogoutMidway
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations、settings
  - 除いた状態変数: tokens、events、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated

### promptAbsent

- 生成物: session.promptAbsent.1.qnt
  - 対象の不変条件: consentRequired、sessionAtIssuance、hintHonored、operationProgresses、renewalKeepsAccounts
  - 対象の到達確認: reachNoPrompt、reachLogoutMidway、reachSignedInIssuance
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Issuance の browser、presented、code、at、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptAbsent.2.qnt
  - 対象の不変条件: emptiedCookieStaysEmpty
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、emptiedCookies
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated
- 生成物: session.promptAbsent.3.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachCancelled
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations、settings
  - 除いた状態変数: tokens、events、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated

### promptCombination

- 生成物: session.promptCombination.qnt
  - 対象の不変条件: loginPromptHonored、consentPromptHonored、selectPromptHonored、consentRequired
  - 対象の到達確認: reachLoginConsent、reachSelectLogin、reachSelectLoginConsent
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、logoutAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated

### maxAge

- 生成物: session.maxAge.qnt
  - 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachMaxAge、reachMaxAgeStale、reachMaxAgeZero、reachMaxAgeZeroConsent
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authenticationFor、selectAccount、registerAccount、cancelRequest、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、Issuance の browser、presented、code、authenticatedAt、RegistrationFindings の warnings、unevaluated

### maxAgeTabs

- 生成物: session.maxAgeTabs.qnt
  - 対象の不変条件: maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachMaxAgeZeroTabs
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、selectAccount、registerAccount、cancelRequest、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の presented、code、RegistrationFindings の warnings、unevaluated

### idTokenHint

- 生成物: session.idTokenHint.1.qnt
  - 対象の不変条件: hintHonored、maxAgeHonored、maxAgeZeroAuthenticated、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachHint、reachMaxAgeHint、reachSignedInIssuance
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registerAccount、cancelRequest、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、RegistrationFindings の warnings、unevaluated
- 生成物: session.idTokenHint.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachHintMismatch
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、failedOperations
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、cancelRequest、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、FailedOperation の presented、RegistrationFindings の warnings、unevaluated

### maxAgeHint

- 生成物: session.maxAgeHint.qnt
  - 対象の不変条件: hintHonored、maxAgeHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachMaxAgeHint、reachMaxAgeStale
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registerAccount、cancelRequest、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、Issuance の browser、presented、code、authenticatedAt、RegistrationFindings の warnings、unevaluated

### concurrentRequests

- 生成物: session.concurrentRequests.qnt
  - 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachTwoRequests、reachLogin
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authenticationFor、selectAccount、registerAccount、cancelRequest、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、at、authenticatedAt、RegistrationFindings の warnings、unevaluated

### foreignBrowser

- 生成物: session.foreignBrowser.1.qnt
  - 対象の不変条件: foreignBrowserDenied
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、cancellations、issuances、settings、failedOperations
  - 除いた状態変数: tokens、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Event の kind、account、replacedExpired、Cancellation の browser、FailedOperation の browser、Issuance の browser、account、code、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.foreignBrowser.2.qnt
  - 対象の不変条件: loginPromptHonored、consentRequired、sessionAtIssuance
  - 対象の到達確認: reachLogin
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authenticationFor、selectAccount、registerAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、at、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.foreignBrowser.3.qnt
  - 対象の不変条件: foreignResponseFixed
  - 対象の到達確認: reachCancelled
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、cancellations、settings
  - 除いた状態変数: tokens、events、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 3 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、StartParams の browser、nonce、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated

### foreignBrowserHint

- 生成物: session.foreignBrowserHint.1.qnt
  - 対象の不変条件: foreignBrowserDenied
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、cancellations、issuances、settings、failedOperations
  - 除いた状態変数: tokens、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Event の kind、account、replacedExpired、Cancellation の browser、FailedOperation の browser、Issuance の browser、account、code、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.foreignBrowserHint.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachHintMismatch
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、failedOperations
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、FailedOperation の presented、RegistrationFindings の warnings、unevaluated

### exchangeBinding

- 生成物: session.exchangeBinding.qnt
  - 対象の不変条件: exchangeBound、singleExchange
  - 対象の到達確認: reachExchange、reachCodeExpired
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、idToken、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### exchangeReplay

- 生成物: session.exchangeReplay.1.qnt
  - 対象の不変条件: singleExchange、discardedCodeHasNoUsableToken
  - 対象の到達確認: reachExchange、reachPkceExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: presentForeignCodeAction
  - 除いた定数: requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable
  - 除いた選択と束縛: 8 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の account、client、scopes、idToken、Context の accounts、RegistrationFindings の warnings、unevaluated
- 生成物: session.exchangeReplay.2.qnt
  - 対象の不変条件: replayRevokesTokens、revokedOnlyByAuthenticated、revokedOnlyByIssuedClient
  - 対象の到達確認: reachReplayRevoked、reachForeignReplayKept
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、replayed、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、grants、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の account、scopes、expiresAt、idToken、Context の accounts、RegistrationFindings の warnings、unevaluated

### invalidRequest

- 生成物: session.invalidRequest.1.qnt
  - 対象の不変条件: consentRequired、hintHonored、maxAgeHonored、sessionAtIssuance
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、clock、events、issuances、settings
  - 除いた状態変数: accounts、tokens、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、maxTime、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、nonce、clientState、expiresAt、state、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、expiresAt、state、Context の accounts、Event の presented、replacedExpired、Issuance の browser、presented、code、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.invalidRequest.2.qnt
  - 対象の不変条件: conflictRejected、invalidDestinationNotRedirected、nonePendingNever
  - 対象の到達確認: reachNoRedirect、reachConflictRejected
  - 残した状態変数: sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、maxTime、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、codeChallenge、nonce、clientState、expiresAt、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### redirectUriMatch

- 生成物: session.redirectUriMatch.qnt
  - 対象の不変条件: redirectUriAllowed、webSecureScheme、portVariesOnlyForNativeLoopback、invalidDestinationNotRedirected
  - 対象の到達確認: reachCustomScheme
  - 残した状態変数: sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、maxTime、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、codeChallenge、nonce、clientState、expiresAt、StartParams の browser、nonce、clientState、Code の account、source、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### redirectUriExchange

- 生成物: session.redirectUriExchange.qnt
  - 対象の不変条件: exchangeBound、singleExchange、redirectUriAllowed
  - 対象の到達確認: reachLoopbackPortExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、idToken、state、Context の accounts、Grant の credentials、RegistrationFindings の warnings、unevaluated

### clientAuthentication

- 生成物: session.clientAuthentication.1.qnt
  - 対象の不変条件: grantAuthenticated、exchangeBound、singleExchange
  - 対象の到達確認: reachPublicExchange、reachBasicExchange、reachPostExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: presentForeignCodeAction
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 8 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、idToken、state、Context の accounts、RegistrationFindings の warnings、unevaluated
- 生成物: session.clientAuthentication.2.qnt
  - 対象の不変条件: revokedOnlyByAuthenticated、revokedOnlyByIssuedClient、replayRevokesTokens
  - 対象の到達確認: reachReplayRevoked、reachForeignReplayKept
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、replayed、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、grants、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の account、scopes、expiresAt、idToken、Context の accounts、RegistrationFindings の warnings、unevaluated

### pkceSettings

- 生成物: session.pkceSettings.qnt
  - 対象の不変条件: pkceEnforced、exchangeBound
  - 対象の到達確認: reachExchangeWithoutPkce、reachPkceMissing、reachPublicExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、idToken、state、Context の accounts、Grant の token、RegistrationFindings の warnings、unevaluated

### idToken

- 生成物: session.idToken.qnt
  - 対象の不変条件: idTokenBound、singleExchange
  - 対象の到達確認: reachIdTokenNonce
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、issuances、grants、settings
  - 除いた状態変数: accounts、events、cancellations、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、acrOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 3 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の clientState、expiresAt、state、StartParams の clientState、Code の scopes、Token の code、account、client、scopes、expiresAt、state、Context の accounts、Issuance の browser、presented、at、sessionAt、authenticatedAt、Grant の credentials、redirectUri、verifier、IdTokenClaims の acr、RegistrationFindings の warnings、unevaluated

### authenticationContext

- 生成物: session.authenticationContext.qnt
  - 対象の不変条件: acrMatchesLogin、acrAnnounced
  - 対象の到達確認: reachAcrReturned、reachAcrOmitted
  - 残した状態変数: accounts、sessions、consents、requests、codes、tokens、clock、grants、settings
  - 除いた状態変数: events、cancellations、issuances、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestCookieLimit、idTokenLifetime、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authenticationFor、selectAccount、giveConsent、registerAccount、cancelRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、Token の code、account、client、scopes、expiresAt、state、Grant の code、client、credentials、redirectUri、verifier、at、IdTokenClaims の issuer、subject、audience、expiresAt、issuedAt、nonce、ProviderMetadata の issuer、authorizationEndpoint、tokenEndpoint、userinfoEndpoint、jwksUri、scopesSupported、responseTypesSupported、responseModesSupported、grantTypesSupported、subjectTypesSupported、idTokenSigningAlgValuesSupported、tokenEndpointAuthMethodsSupported、codeChallengeMethodsSupported、promptValuesSupported、requestParameterSupported、requestUriParameterSupported、authorizationResponseIssParameterSupported、clientIdMetadataDocumentSupported、RegistrationFindings の warnings、unevaluated

### requestParameters

- 生成物: session.requestParameters.qnt
  - 対象の不変条件: unsupportedParametersRejected、pkceEnforced、invalidDestinationNotRedirected
  - 対象の到達確認: reachPlainRejected、reachNonOidcRejected
  - 残した状態変数: sessions、consents、requests、codes、clock、settings、submissions
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、maxTime、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### authorizationResponses

- 生成物: session.authorizationResponses.1.qnt
  - 対象の不変条件: metadataConsistent
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings、submissions
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、hintMismatch、authTimeOf、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Token の code、account、client、scopes、expiresAt、state、Context の accounts、Grant の code、client、credentials、redirectUri、verifier、at、IdTokenClaims の subject、audience、expiresAt、issuedAt、authTime、nonce、acr、AuthorizationRedirect の status、destination、clientState、ErrorPage の status、reason、ProviderMetadata の authorizationEndpoint、tokenEndpoint、userinfoEndpoint、jwksUri、claimsSupported、responseModesSupported、grantTypesSupported、subjectTypesSupported、tokenEndpointAuthMethodsSupported、promptValuesSupported、requestParameterSupported、requestUriParameterSupported、clientIdMetadataDocumentSupported、acrValuesSupported、InteractionPage の status、client、discovered、screen、refusal、CompletionPage の discovered、AuthorizationResponseInput の refusal、RegistrationFindings の warnings、unevaluated
- 生成物: session.authorizationResponses.2.qnt
  - 対象の不変条件: authorizationResponseBound
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 3 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、StartParams の nonce、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Advance の context、Issuance の browser、presented、account、authTime、at、sessionAt、authenticatedAt、InteractionPage の discovered、CompletionPage の discovered、RegistrationFindings の warnings、unevaluated
- 生成物: session.authorizationResponses.3.qnt
  - 対象の不変条件: foreignResponseFixed、requestCookieMatchesRequest
  - 対象の到達確認: reachStateReturned、reachErrorWithState
  - 残した状態変数: sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、browserIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、hintMismatch、authTimeOf、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 3 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、StartParams の browser、nonce、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、RequestCookie の maxAge、StartResponse の page、removedCookies、RegistrationFindings の warnings、unevaluated

### authorizationScreens

- 生成物: session.authorizationScreens.1.qnt
  - 対象の不変条件: authorizationResponseBound
  - 対象の到達確認: reachSelectAccount、reachCreate、reachLogin、reachConsent
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、cancelRequest、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 3 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、StartParams の nonce、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、account、authTime、at、sessionAt、authenticatedAt、InteractionPage の discovered、CompletionPage の discovered、RegistrationFindings の warnings、unevaluated
- 生成物: session.authorizationScreens.2.qnt
  - 対象の不変条件: loginCookieMatchesSession
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、cancelRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、SignInResponse の page、RegistrationFindings の warnings、unevaluated

### requestExpiry

- 生成物: session.requestExpiry.1.qnt
  - 対象の不変条件: issuedBeforeRequestExpiry、authorizationResponseBound
  - 対象の到達確認: reachSignedInIssuance
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、StartParams の nonce、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、account、authTime、sessionAt、InteractionPage の discovered、CompletionPage の discovered、RegistrationFindings の warnings、unevaluated
- 生成物: session.requestExpiry.2.qnt
  - 対象の不変条件: expiredRequestUnavailable、requestCookieExpiresWithRequest、requestCookieMatchesRequest、loginCookieMatchesSession、operationProgresses、foreignResponseFixed、discardedRequestUnobservable
  - 対象の到達確認: reachPendingExpired、reachIssuedExpired、reachFailedExpired
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、StartParams の browser、nonce、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、RegistrationFindings の warnings、unevaluated

### requestCookies

- 生成物: session.requestCookies.qnt
  - 対象の不変条件: requestCookiesWithinLimit、requestCookiesKeptWithinLimit、olderRequestCookiesRemovedFirst、retainedRequestCookiesMatchLimit、unusableRequestCookiesRemoved、plantedRequestCookiesHarmless
  - 対象の到達確認: reachRequestCookiesOverLimit、reachUnusableRequestCookies
  - 残した状態変数: sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、registrationWithdrawn、authorizationResponse、requestCookieLimitAllowed、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の redirectUri、codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、RequestCookie の secret、maxAge、StartResponse の page、RegistrationFindings の warnings、unevaluated

### tokenResponses

- 生成物: session.tokenResponses.1.qnt
  - 対象の不変条件: metadataConsistent
  - 対象の到達確認: reachPublicExchange、reachBasicExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings、submissions
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、hintMismatch、authTimeOf、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、state、Context の accounts、Grant の code、client、redirectUri、verifier、at、IdTokenClaims の subject、audience、expiresAt、issuedAt、authTime、nonce、acr、AuthorizationRedirect の status、destination、clientState、ErrorPage の status、reason、ProviderMetadata の authorizationEndpoint、tokenEndpoint、userinfoEndpoint、jwksUri、claimsSupported、responseModesSupported、grantTypesSupported、subjectTypesSupported、tokenEndpointAuthMethodsSupported、promptValuesSupported、requestParameterSupported、requestUriParameterSupported、clientIdMetadataDocumentSupported、acrValuesSupported、InteractionPage の status、client、discovered、screen、refusal、CompletionPage の discovered、AuthorizationResponseInput の refusal、RegistrationFindings の warnings、unevaluated
- 生成物: session.tokenResponses.2.qnt
  - 対象の不変条件: tokenEndpointResponses、tokenRequestChecked、tokenClientRead
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、settings
  - 除いた状態変数: accounts、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、serverErrorStatus、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、authTime、Token の code、account、client、idToken、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### accessTokenUse

- 生成物: session.accessTokenUse.1.qnt
  - 対象の不変条件: disclosureLimited
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、tokens、clock、issuances、grants、settings、submissions
  - 除いた状態変数: events、cancellations、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: leakTokenAction
  - 除いた定数: requestCookieLimit、idTokenLifetime、authenticationContext、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、browserSecrets、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、loginAccount、registerAccount、cancelRequest、logoutAccount、renewable、renewSessions、doneOf、eventsOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、checkBearerRequest、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、StartParams の nonce、clientState、Code の nonce、authTime、Token の code、client、idToken、Issuance の browser、presented、authTime、at、sessionAt、authenticatedAt、Grant の client、credentials、redirectUri、verifier、RegistrationFindings の warnings、unevaluated
- 生成物: session.accessTokenUse.2.qnt
  - 対象の不変条件: userInfoClaimsPublished、foreignAttributesWithheld、bearerRequestChecked、tokenEndpointResponses、consentRequired、discardedTokenUnobservable、discardedCodeHasNoUsableToken
  - 対象の到達確認: reachUserInfoClaims、reachAccountMismatch、reachTokenExpired
  - 残した状態変数: accounts、sessions、consents、requests、codes、tokens、clock、issuances、settings
  - 除いた状態変数: events、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: leakTokenAction
  - 除いた定数: requestCookieLimit、idTokenLifetime、redirectStatus、serverErrorStatus、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、browserSecrets、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、authTimeOf、authenticationFor、selectAccount、loginAccount、registerAccount、cancelRequest、logoutAccount、renewable、renewSessions、doneOf、eventsOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable
  - 除いた選択と束縛: 5 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、StartParams の nonce、clientState、Code の nonce、authTime、Token の client、idToken、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、ProviderMetadata の issuer、authorizationEndpoint、tokenEndpoint、userinfoEndpoint、jwksUri、scopesSupported、responseTypesSupported、responseModesSupported、grantTypesSupported、subjectTypesSupported、idTokenSigningAlgValuesSupported、tokenEndpointAuthMethodsSupported、codeChallengeMethodsSupported、promptValuesSupported、requestParameterSupported、requestUriParameterSupported、authorizationResponseIssParameterSupported、clientIdMetadataDocumentSupported、acrValuesSupported、RegistrationFindings の warnings、unevaluated
- 生成物: session.accessTokenUse.3.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachStolenToken
  - 残した状態変数: accounts、sessions、consents、requests、codes、tokens、clock、settings、knownTokens
  - 除いた状態変数: events、cancellations、issuances、grants、replayed、submissions、knownCodes、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: requestCookieLimit、idTokenLifetime、authenticationContext、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、browserSecrets、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、loginAccount、registerAccount、cancelRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、checkBearerRequest、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、StartParams の browser、nonce、clientState、Code の nonce、authTime、Token の code、client、idToken、UserInfo の status、subject、cacheControl、RegistrationFindings の warnings、unevaluated

### scopeConsent

- 生成物: session.scopeConsent.qnt
  - 対象の不変条件: consentRequired
  - 対象の到達確認: reachScopeUpgrade、reachSignedInIssuance
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、selectAccount、registerAccount、cancelRequest、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、code、authTime、at、sessionAt、RegistrationFindings の warnings、unevaluated

### clientScopes

- 生成物: session.clientScopes.1.qnt
  - 対象の不変条件: scopesWithinRegistration、consentRequired、tokenEndpointResponses
  - 対象の到達確認: reachScopeWithoutOpenidRejected
  - 残した状態変数: accounts、sessions、consents、requests、codes、tokens、clock、issuances、settings
  - 除いた状態変数: events、cancellations、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、serverErrorStatus、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、browserSecrets、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、authTimeOf、authenticationFor、selectAccount、loginAccount、registerAccount、cancelRequest、logoutAccount、renewable、renewSessions、doneOf、eventsOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、StartParams の nonce、clientState、Code の nonce、authTime、Token の code、account、idToken、state、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.clientScopes.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachUnregisteredScopeDropped
  - 残した状態変数: accounts、sessions、consents、requests、codes、tokens、clock、settings、submissions
  - 除いた状態変数: events、cancellations、issuances、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、browserSecrets、requestCookieChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、loginAccount、registerAccount、cancelRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、idToken、state、RegistrationFindings の warnings、unevaluated

### stolenCode

- 生成物: session.stolenCode.qnt
  - 対象の不変条件: stolenCodeUseless
  - 対象の到達確認: reachAttackerExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、issuances、settings、submissions、knownCodes、attackerGrants
  - 除いた状態変数: accounts、events、cancellations、grants、replayed、knownTokens、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、credentialChoices、nonceChoices、clientStateChoices、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、expiresAt、state、StartParams の nonce、clientState、Code の account、nonce、scopes、authTime、Token の account、scopes、expiresAt、idToken、state、Context の accounts、Issuance の presented、account、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated

### codeInjection

- 生成物: session.codeInjection.qnt
  - 対象の不変条件: injectionPrevented
  - 対象の到達確認: reachInjectionWithoutPkce、reachInjectionWithChosenChallenge
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、issuances、settings、submissions、knownCodes、clientLogins
  - 除いた状態変数: accounts、events、cancellations、grants、replayed、knownTokens、attackerGrants、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、expiresAt、state、StartParams の nonce、clientState、Code の nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、idToken、state、Context の accounts、Issuance の presented、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated

### clientDocument

- 生成物: session.clientDocument.1.qnt
  - 対象の不変条件: untrustedFailureNotRedirected
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、clock、cancellations、settings、submissions、failedOperations
  - 除いた状態変数: accounts、tokens、events、issuances、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、hintMismatch、authTimeOf、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、Cancellation の browser、presented、FailedOperation の browser、presented、AuthorizationRedirect の status、destination、result、clientState、issuer、ErrorPage の status、reason、InteractionPage の status、client、discovered、screen、refusal、CompletionPage の discovered、AuthorizationResponseInput の refusal、RegistrationFindings の warnings、unevaluated
- 生成物: session.clientDocument.2.qnt
  - 対象の不変条件: documentClientAdmitted、registeredDestinationKept、documentFailureScreen、discoveredClientPresented、documentSupportAnnounced、documentClientCodeBound、authorizationResponseBound、consentRequired
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、browserIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 3 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、StartParams の nonce、Code の nonce、scopes、authTime、expiresAt、state、Advance の context、Issuance の browser、presented、authTime、at、sessionAt、authenticatedAt、ProviderMetadata の issuer、authorizationEndpoint、tokenEndpoint、userinfoEndpoint、jwksUri、scopesSupported、claimsSupported、responseTypesSupported、responseModesSupported、grantTypesSupported、subjectTypesSupported、idTokenSigningAlgValuesSupported、tokenEndpointAuthMethodsSupported、codeChallengeMethodsSupported、promptValuesSupported、requestParameterSupported、requestUriParameterSupported、authorizationResponseIssParameterSupported、acrValuesSupported、RegistrationFindings の warnings、unevaluated
- 生成物: session.clientDocument.3.qnt
  - 対象の不変条件: invalidDestinationNotRedirected、pkceEnforced
  - 対象の到達確認: reachDocumentRejected
  - 残した状態変数: sessions、consents、requests、codes、clock、settings
  - 除いた状態変数: accounts、tokens、events、cancellations、issuances、grants、replayed、submissions、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、browserSecrets、presentedChoices、requestCookieChoices、maxTime、credentialChoices、nonceChoices、clientStateChoices、attackerVerifiers、attackerCredentials、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、tokenIdOf、browserIdOf、secretDigestOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、StartParams の browser、nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### clientDocumentExchange

- 生成物: session.clientDocumentExchange.1.qnt
  - 対象の不変条件: documentClientCodeBound、stolenCodeUseless
  - 対象の到達確認: なし
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、issuances、settings、submissions、knownCodes、attackerGrants
  - 除いた状態変数: accounts、events、cancellations、grants、replayed、knownTokens、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の nonce、clientState、expiresAt、state、StartParams の nonce、clientState、Code の account、nonce、scopes、authTime、Token の account、scopes、expiresAt、idToken、state、Context の accounts、Issuance の browser、presented、account、authTime、at、sessionAt、authenticatedAt、RegistrationFindings の warnings、unevaluated
- 生成物: session.clientDocumentExchange.2.qnt
  - 対象の不変条件: grantAuthenticated、exchangeBound、singleExchange
  - 対象の到達確認: reachDocumentExchange、reachDocumentChangedExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、grants、settings、submissions、knownCodes
  - 除いた状態変数: accounts、events、cancellations、issuances、replayed、knownTokens、attackerGrants、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、client、scopes、expiresAt、idToken、state、Context の accounts、RegistrationFindings の warnings、unevaluated
- 生成物: session.clientDocumentExchange.3.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachAttackerDocumentExchange
  - 残した状態変数: sessions、consents、requests、codes、tokens、clock、settings、knownCodes、attackerGrants
  - 除いた状態変数: accounts、events、cancellations、issuances、grants、replayed、submissions、knownTokens、clientLogins、failedOperations、renewedCookies、emptiedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: accessTokenLifetime、requestLifetime、requestCookieLimit、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、successStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、browserSecrets、presentedChoices、requestCookieChoices、maxTime、nonceChoices、clientStateChoices、tabIds、userRequestIds、initialCookies、requestSecretsOfTabs、startBrowsersOfTabs、loginSecretsOfRenewals、userAccounts、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、requestExpiryAt、browserIdOf、isLocalhostName、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、presentationOf、clientPresentation、documentReadLimit、documentClientScopesAllowed、hasUnsupportedScope、parseRegisteredScopes、grantedScope、registrationStillValid、hintMismatch、authTimeOf、startFailureOf、originMatches、requestFresh、acceptOperation、settle、authenticationFor、selectAccount、loginAccount、giveConsent、registerAccount、cancelRequest、completeRequest、logoutAccount、renewable、renewSessions、doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf、endpointsAllowed、errorCodeOf、echoedState、redirectOf、errorPage、pageReasonOf、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、loginTargetOf、interactionScreen、failureResponse、availableRequest、registrationWithdrawn、authorizationResponse、requestCookieOf、requestCookieLimitAllowed、recordedRequest、requestCookieCounted、requestCookieCapacity、earliestRequestExpiry、dropRequestCookiesAt、retainRequestCookie、retainedRequestCookies、removedRequestCookies、startResponse、loginCookieOf、signInResponse、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 4 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の binding、nonce、clientState、expiresAt、state、StartParams の browser、nonce、clientState、Code の account、nonce、scopes、authTime、Token の code、account、scopes、expiresAt、idToken、state、Context の accounts、RegistrationFindings の warnings、unevaluated

### tabsSharingCookie

- 生成物: session.tabsSharingCookie.qnt
  - 対象の不変条件: noStuckTab、consentRequired
  - 対象の到達確認: reachTabCompleted、reachTwoTabsCompleted、reachRefusedScreen
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerVerifiers、attackerCredentials、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 2 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated

### tabsWithoutCookie

- 生成物: session.tabsWithoutCookie.1.qnt
  - 対象の不変条件: loginPromptHonored、consentPromptHonored
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs
  - 除いた状態変数: tokens、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerVerifiers、attackerCredentials、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 2 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated
- 生成物: session.tabsWithoutCookie.2.qnt
  - 対象の不変条件: noStuckTab
  - 対象の到達確認: reachTabCompleted、reachTwoTabsCompleted、reachRefusedScreen
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerVerifiers、attackerCredentials、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 2 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated

### tabsControl

- 生成物: session.tabsControl.1.qnt
  - 対象の不変条件: loginPromptHonored、consentPromptHonored
  - 対象の到達確認: なし
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、events、issuances、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs
  - 除いた状態変数: tokens、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerVerifiers、attackerCredentials、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 2 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Event の presented、replacedExpired、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated
- 生成物: session.tabsControl.2.qnt
  - 対象の不変条件: noStuckTab
  - 対象の到達確認: reachTabCompleted、reachTwoTabsCompleted
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerKnownCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerVerifiers、attackerCredentials、attackerAccounts、attackerRequestIds
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 2 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated

### plantedCookie

- 生成物: session.plantedCookie.qnt
  - 対象の不変条件: attackerCookieNeverSignsInVictim、consentRequired
  - 対象の到達確認: reachVictimSignsInWithPlantedCookie、reachTabCompleted
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerCredentials、attackerAccounts
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 6 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated

### cookieWithoutPlanting

- 生成物: session.cookieWithoutPlanting.qnt
  - 対象の不変条件: attackerCookieNeverSignsInVictim、consentRequired
  - 対象の到達確認: reachVictimLoginBesideAttacker、reachTabCompleted
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerCompletedCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerCredentials、attackerAccounts
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、authenticationFor、selectAccount、registerAccount、cancelRequest、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 6 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated

### plantedRequest

- 生成物: session.plantedRequest.1.qnt
  - 対象の不変条件: attackerNeverReceivesVictimCode、consentRequired
  - 対象の到達確認: reachAttackerReceivesOwnCode
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerCompletedCookies
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerCredentials
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 6 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated
- 生成物: session.plantedRequest.2.qnt
  - 対象の不変条件: attackerCookieNeverSignsInVictim
  - 対象の到達確認: reachAttackerLearnsVictimAccount、reachVictimConsentsToAttackerRequest
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerCompletedCookies、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerCredentials
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 6 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated

### plantedRequestBesideOwn

- 生成物: session.plantedRequestBesideOwn.1.qnt
  - 対象の不変条件: attackerNeverReceivesVictimCode、consentRequired
  - 対象の到達確認: reachAttackerReceivesOwnCode
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、issuances、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages、attackerCodeReceivedRequests
  - 除いた状態変数: tokens、events、cancellations、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerCompletedCookies
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerCredentials
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、logoutAccount、doneOf、eventsOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 6 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、Issuance の browser、presented、code、authTime、at、sessionAt、authenticatedAt、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated
- 生成物: session.plantedRequestBesideOwn.2.qnt
  - 対象の不変条件: なし
  - 対象の到達確認: reachTabCompleted
  - 残した状態変数: accounts、sessions、consents、requests、codes、clock、settings、submissions、renewedCookies、browserJar、browserRequestJar、browserTabs、attackerKnownCookies、attackerKnownRequestCookies、attackerKnownAccounts、attackerReceivedPages
  - 除いた状態変数: tokens、events、cancellations、issuances、grants、replayed、knownCodes、knownTokens、attackerGrants、clientLogins、failedOperations、emptiedCookies、attackerCompletedCookies、attackerCodeReceivedRequests
  - 除いたアクション: なし
  - 除いた定数: codeLifetime、accessTokenLifetime、idTokenLifetime、authenticationContext、profileClaims、emailClaims、addressClaims、phoneClaims、subjectClaims、idTokenClaimNames、redirectStatus、badRequestStatus、unauthorizedStatus、serverErrorStatus、clientChallenge、noStore、noCache、bearer、supportedGrantTypes、signingAlgorithms、issInResponseSupported、requestObjectSupported、endpoints、maxDocumentBytes、accountIds、tokenValues、requestSecrets、browserSecrets、presentedChoices、requestCookieChoices、credentialChoices、nonceChoices、clientStateChoices、documentChoices、attackerCredentials
  - 除いた関数: requestLifetimeAllowed、tokenIdOf、secretDigestOf、registeredClientsAllowed、plainHttpsUri、issuerAllowed、idTokenLifetimeAllowed、nonceClaimOf、acrOf、idTokenClaimsOf、documentReadLimit、documentClientScopesAllowed、credentialsMatch、discoveredClientAuthenticated、clientAuthenticated、hasUnsupportedScope、parseRegisteredScopes、grantedScope、authTimeOf、registerAccount、logoutAccount、doneOf、authenticatedOf、eventsOf、issuanceOf、isUsed、replayDetected、clientMatches、redirectMatches、verifierMatches、codeSourceMatches、notExpired、exchangeCode、revokeTokensOf、grantOf、endpointsAllowed、echoedState、readDestination、usesTwoMethods、clientIdsDiffer、presentedClientOf、checkTokenRequest、tokenErrorOf、tokenErrorResponse、tokenResponse、providerMetadata、withAddressMember、addressValueOf、withClaim、claimValues、tokenActive、tokenFresh、releasedClaims、releasedValues、checkBearerRequest、userInfo、bearerErrorResponse、userInfoErrorResponse、accessTokenLifetimeAllowed、codeLifetimeAllowed、requestCookieLimitAllowed、requestDiscardable、tokenDiscardable、codeDiscardable
  - 除いた選択と束縛: 6 個 (除いたアクションのものを含む)
  - 除いたレコードの項目: AuthRequest の codeChallenge、nonce、clientState、StartParams の nonce、clientState、Code の account、client、source、redirectUri、codeChallenge、nonce、scopes、authTime、expiresAt、state、AuthorizationRedirect の status、destination、clientState、issuer、ErrorPage の status、CompletionPage の discovered、RequestCookie の maxAge、RegistrationFindings の warnings、unevaluated
