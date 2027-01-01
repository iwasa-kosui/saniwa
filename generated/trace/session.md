# session: 規格の要求と制約の対応

- 形式: saniwa-trace/3
- ハッシュ: sha256:5c1d7b9fc4175fa20abaa5b5d06fec9a21110dbd999765f169109a99d88a14ae
- 要求 318 件、設計判断 148 件、制約 425 件、不変条件 68 件、変異 150 件
- 引用は、原文を取得して照合した結果を quoteVerified に記録している

## 要求

### OAuth Client ID Metadata Document

- 識別子: oauth-cimd
- 版: draft-ietf-oauth-client-id-metadata-document-03 (2026-11-02)
- URL: https://www.ietf.org/archive/id/draft-ietf-oauth-client-id-metadata-document-03.txt
- 強さの語の解釈の宣言: 節 2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-2
  - 引用: BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### oauth-cimd/authorization-response/iss: 認可応答に iss を含める

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 認可応答を返すとき
- 節: 7 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-7
- 引用: The authorization response MUST include the iss parameter, as defined in [RFC9207]. (原文を取得して照合した)
- 適用する制約:
  - session/config/issuer-value 発行者の識別子を、配備ごとに1つ決める [定数、定数 issuer]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない [authorizationResponseBound]。要求どおりに適用する
- 検出する変異:
  - acceptOtherAccountConsent: 表示したアカウントと異なる対象の同意を受け付ける (不変条件 authorizationResponseBound)
  - askCompletionEarly: 必要な操作が残っていても、発行の完了を求める (不変条件 authorizationResponseBound)
  - dropClientState: 認可応答に state を含めない (不変条件 authorizationResponseBound)
  - hideAccountChoices: アカウントの選択の画面に、選べるアカウントを渡さない (不変条件 authorizationResponseBound)
  - offerMismatchedAccounts: 選択の画面に、id_token_hint と異なるアカウントも出す (不変条件 authorizationResponseBound)
  - redirectUntrusted: 宛先を信頼できない失敗を、リダイレクトで返す (不変条件 authorizationResponseBound)
  - redirectWith307: 認可応答を HTTP 307 で返す (不変条件 authorizationResponseBound)
  - revealIssuedCode: 別のリクエストに発行したコードを、認可応答で返す (不変条件 authorizationResponseBound)
  - screenWith400: 操作の画面を HTTP 400 で返す (不変条件 authorizationResponseBound)
  - showLoginForCreate: 新規登録の代わりに、ログインの画面を返す (不変条件 authorizationResponseBound)
  - suggestRequiredAccount: 必須のアカウントを、候補として渡す (不変条件 authorizationResponseBound)
  - wrongResponseIssuer: 認可応答の iss に、発行者ではない URL を入れる (不変条件 authorizationResponseBound)

#### oauth-cimd/cache/http-headers: HTTP のキャッシュのヘッダーに従う

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアントのメタデータをキャッシュするとき
- 節: 6.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.2
- 引用: The authorization server SHOULD respect HTTP cache headers [RFC9111] when caching client metadata. (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、HTTP のヘッダーの読み取りは外側の層の要求である。文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/cache/maximum: キャッシュの期間に上限を設ける

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアントのメタデータをキャッシュするとき
- 節: 6.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.2
- 引用: The authorization server SHOULD enforce a maximum effective cache duration regardless of the cache directives in the response (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、上限を設ける。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/cache/minimum: 指示が無ければ、キャッシュの期間に下限を設ける

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 応答にキャッシュの期間の指示が無いとき
- 節: 6.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.2
- 引用: The authorization server SHOULD also enforce a minimum effective cache duration when none is otherwise indicated. (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、下限を設ける。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/cache/no-errors: エラーの応答をキャッシュしない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: クライアントのメタデータをキャッシュするとき
- 節: 6.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.2
- 引用: The authorization server MUST NOT cache error responses. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。 この処理は外側の層の要求であり、規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/cache/no-invalid-documents: 不正な文書をキャッシュしない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: クライアントのメタデータをキャッシュするとき
- 節: 6.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.2
- 引用: The authorization server also MUST NOT cache documents which are invalid or malformed. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。 この処理は外側の層の要求であり、規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/cache/rate-limit: 繰り返しの取得を避けるため、回数を制限してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 6.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.2
- 引用: The authorization server MAY implement rate limiting or other measures to avoid repeatedly fetching (原文を取得して照合した)
- 適用しない。理由: MAY で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/client-auth/abort-unsupported: 対応する方式が1つも無ければ、認可リクエストとトークンリクエストを invalid_client で中止する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 文書が宣言した認証の方式に、認可サーバーが1つも対応していないとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: the authorization server MUST abort the authorization request and token requests with invalid_client. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/none-selectable 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない [条件、関数 documentAuthenticationFailure]。要求の一部だけを適用する。理由: 文書を拒否することだけを扱う。認可リクエストの中止は discoveredRegistrationOf が扱う。草案は、認可エンドポイントで invalid_client を返す方法を定めないため、利用者に画面を返す。
  - session/destination/document-rejected 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない [分岐の腕、関数 discoveredRegistrationOf]。要求の一部だけを適用する。理由: 認可リクエストの中止だけを扱う。
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求の一部だけを適用する。理由: 認可リクエストの中止だけを扱う。認可エンドポイントは invalid_client を返さず、画面を返す。
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/client-auth/ignore-unsupported: 対応しない方式が残っていても誤りとしない

- 強さ: SHOULD NOT (推奨)
- 主体: OP
- 条件: 文書の token_endpoint_auth_methods_supported に、対応する方式としない方式があるとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: that it supports, and SHOULD NOT consider it an error that it does not support the remaining values (原文を取得して照合した)
- 適用する制約:
  - session/client-document/none-selectable 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない [条件、関数 documentAuthenticationFailure]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/client-auth/method-listed: token_endpoint_auth_method の値を、token_endpoint_auth_methods_supported に含める

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 文書に2つの項目がどちらもあるとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: then the value in token_endpoint_auth_method MUST be included within token_endpoint_auth_methods_supported (原文を取得して照合した)
- 適用する制約:
  - session/client-document/auth-method-listed 認証の方式を示す項目が2つともあれば、token_endpoint_auth_method の値は token_endpoint_auth_methods_supported に含まれる [条件、関数 singleAuthMethodListed]。要求どおりに適用する
  - session/client-document/single-auth-method token_endpoint_auth_method があれば、その値を、宣言した認証の方式として扱う [分岐の腕、関数 singleAuthMethod]。要求の一部だけを適用する。理由: token_endpoint_auth_method の値を取り出すことだけを扱う。
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/client-auth/no-registration-default: token_endpoint_auth_method に RFC 7591 の既定値を使わない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: 文書に token_endpoint_auth_method が無いとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: Authorization servers MUST NOT apply the default value of token_endpoint_auth_method defined in Section 2 of [RFC7591], (原文を取得して照合した)
- 適用する制約:
  - session/client-document/auth-method-absent 認証の方式を示す項目がどちらも無ければ、none だけを候補とする [条件、関数 declaredAuthMethods]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/client-auth/none-assumed: 認証の方式を示す項目がどちらも無ければ、none とみなす

- 強さ: MUST (必須)
- 主体: OP
- 条件: 文書に token_endpoint_auth_method も token_endpoint_auth_methods_supported も無いとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: the authorization server MUST assume the token endpoint authentication method of none. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/auth-method-absent 認証の方式を示す項目がどちらも無ければ、none だけを候補とする [条件、関数 declaredAuthMethods]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/client-auth/recognize-list: token_endpoint_auth_methods_supported の有無を認識する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 文書を読み取るとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: Authorization servers MUST recognise the presence of the token_endpoint_auth_methods_supported property, even if they do not (原文を取得して照合した)
- 適用する制約:
  - session/client-document/auth-methods-listed token_endpoint_auth_methods_supported があれば、その値を候補とする [分岐の腕、関数 declaredAuthMethods]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/client-auth/reject-credentials: none のクライアントが認証情報を送ったら invalid_client で拒否する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認証の方式が none と決まったクライアントが、トークンリクエストに認証情報を付けたとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: the authorization server MUST reject the request with invalid_client. (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/document-client 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする [条件、関数 discoveredClientAuthenticated]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う [grantAuthenticated]。要求どおりに適用する
- 検出する変異:
  - acceptDocumentClientCredentials: 文書で登録するクライアントが、認証情報を付けた交換も受け付ける (不変条件 grantAuthenticated)
  - ignoreAuthenticationMethod: client_secret が一致すれば、登録と異なる認証の方法も受け付ける (不変条件 grantAuthenticated)
  - ignoreClientSecret: 認証の方法だけを確認し、client_secret の値を照合しない (不変条件 grantAuthenticated)
  - skipClientAuthentication: クライアント認証の結果を確認しない (不変条件 grantAuthenticated)

#### oauth-cimd/client-auth/select-supported: クライアントが挙げた方式から、対応する方式を選ぶ

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 文書に token_endpoint_auth_methods_supported があるとき
- 節: 5 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-5
- 引用: An authorization server SHOULD select one of the values in token_endpoint_auth_methods_supported that it supports (原文を取得して照合した)
- 適用する制約:
  - session/client-document/none-selectable 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない [条件、関数 documentAuthenticationFailure]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/discovery-error/abort: 文書の取得に失敗したら認可リクエストを中止する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 文書の取得を試みて失敗したとき
- 節: 6.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.1
- 引用: SHOULD abort the authorization request (原文を取得して照合した)
- 適用する制約:
  - session/destination/document-rejected 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない [分岐の腕、関数 discoveredRegistrationOf]。要求どおりに適用する
  - session/destination/document-unavailable 文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない [分岐の腕、関数 discoveredRegistrationOf]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/discovery-error/inform-user: 文書を取得できないか不正なら、利用者にエラーを知らせる

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得できないか、文書が不正なとき
- 節: 6.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.1
- 引用: and SHOULD inform the user of the error. (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、利用者にエラーを知らせる画面の表示は、画面を持たないヘッドレスなモデルの範囲外である。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/discovery-error/keep-cached: 一時的な失敗では、キャッシュした正しいメタデータを捨てない

- 強さ: SHOULD NOT (推奨)
- 主体: OP
- 条件: 文書の取得が一時的に失敗したとき
- 節: 6.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.1
- 引用: An authorization server SHOULD NOT discard previously cached valid client metadata on transient failures. (原文を取得して照合した)
- 適用しない。理由: SHOULD NOT で OP が主体だが、キャッシュの保存は外側の層の要求である。文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/discovery-error/no-redirect: 文書を取得できないか不正なら、クライアントへリダイレクトしない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得できないか、文書が不正なとき
- 節: 6.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.1
- 引用: MUST NOT redirect the user agent to the client (原文を取得して照合した)
- 適用する制約:
  - session/destination/document-rejected 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない [分岐の腕、関数 discoveredRegistrationOf]。要求どおりに適用する
  - session/destination/document-unavailable 文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない [分岐の腕、関数 discoveredRegistrationOf]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
  - session/invariant/document-failure-screen リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無いか取得が一時的に失敗した場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、信頼しない宛先への失敗をリダイレクトで返さない場合、どちらの方法でも登録できない client_id の場合で異なる [documentFailureScreen]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)
  - hideDocumentFailure: 文書の検証に失敗したことを、未登録のクライアントとして画面に示す (不変条件 documentFailureScreen)
  - rejectTemporaryFailure: 文書の取得の一時的な失敗を、文書を受け入れない場合と同じ理由にする (不変条件 documentFailureScreen)

#### oauth-cimd/discovery-error/token-endpoint: トークンエンドポイントでは invalid_client を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得できないか、文書が不正なとき
- 節: 6.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6.1
- 引用: At the token endpoint or pushed authorization request endpoint, the authorization server MUST return an invalid_client error, (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 認可コードの交換では文書を取得しないため、取得の失敗は起きない。文書で登録できない client_id の交換は、discoveredClientAuthenticated が失敗とし、invalid_client を返す。取得の失敗を表す入力がモデルに無いため、不変条件は無い。
- 適用する制約:
  - session/client-auth/document-client 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする [条件、関数 discoveredClientAuthenticated]。要求の一部だけを適用する。理由: トークンエンドポイントでは文書を取得しないため、取得の失敗は起きない。文書で登録できない client_id に invalid_client を返すことだけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/discovery/accept-header: 文書の取得で application/json の Accept ヘッダーを送る

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6
- 引用: The Authorization Server SHOULD send an Accept header of application/json as described in Section 12.5.1 of [RFC9110] (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/discovery/empty-intersection: grant_types か response_types の共通部分が空なら拒否する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 文書の grant_types か response_types に、対応する値が無いとき
- 節: 6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6
- 引用: If the intersection of either of these two properties is empty, the Authorization Server MUST reject the request with (原文を取得して照合した)
- 適用する制約:
  - session/client-document/grant-types 文書の grant_types は、OP が対応する値を1つ以上含む [条件、関数 supportsDeclaredGrantType]。要求の一部だけを適用する。理由: grant_types だけを扱う。文書を拒否することだけを扱う。認可リクエストの中止は discoveredRegistrationOf が扱う。草案は、認可エンドポイントで invalid_client を返す方法を定めないため、利用者に画面を返す。
  - session/client-document/response-types 文書の response_types は、OP が対応する値を1つ以上含む [条件、関数 supportsDeclaredResponseType]。要求の一部だけを適用する。理由: response_types だけを扱う。文書を拒否することだけを扱う。認可リクエストの中止は discoveredRegistrationOf が扱う。草案は、認可エンドポイントで invalid_client を返す方法を定めないため、利用者に画面を返す。
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求の一部だけを適用する。理由: リクエストの拒否だけを扱う。認可エンドポイントは invalid_client を返さず、画面を返す。
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/discovery/fetch: Client Identifier URL から文書を自動で取得する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: client_id が Client Identifier URL であるとき
- 節: 6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6
- 引用: Authorization servers SHOULD automatically fetch the Client ID Metadata Document at the Client Identifier URL to retrieve (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/discovery/intersection: grant_types と response_types を、対応する値との共通部分に絞る

- 強さ: MUST (必須)
- 主体: OP
- 条件: 文書を読み取るとき
- 節: 6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6
- 引用: The Authorization Server MUST filter the grant_types and response_types array-valued fields and find the intersection (原文を取得して照合した)
- 適用する制約:
  - session/client-document/grant-types 文書の grant_types は、OP が対応する値を1つ以上含む [条件、関数 supportsDeclaredGrantType]。要求の一部だけを適用する。理由: grant_types の共通部分が空かどうかだけを扱う。
  - session/client-document/response-types 文書の response_types は、OP が対応する値を1つ以上含む [条件、関数 supportsDeclaredResponseType]。要求の一部だけを適用する。理由: response_types の共通部分が空かどうかだけを扱う。
  - session/client-document/supported-grant-types 文書の grant_types のうち対応する値は、トークンエンドポイントが対応する grant_type と同じとする [定数、定数 documentGrantTypes]。要求の一部だけを適用する。理由: grant_types の、OP が対応する値だけを決める。
  - session/client-document/supported-response-types 文書の response_types のうち対応する値は、認可リクエストで対応する response_type と同じとする [定数、定数 documentResponseTypes]。要求の一部だけを適用する。理由: response_types の、OP が対応する値だけを決める。
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/discovery/no-redirect-following: 文書の取得で HTTP のリダイレクトを自動で追従しない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6
- 引用: The authorization server MUST NOT automatically follow HTTP redirects when fetching the Client ID Metadata Document. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 規則は、3xx を含む 200 以外の状態コードを拒否する。外側の層は、リダイレクトを追従せず、受け取った状態コードを規則に渡す。 この処理は外側の層の要求であり、規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/discovery/other-status: 200 以外の状態コードをエラーの応答として扱う

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6
- 引用: The authorization server MUST treat all other HTTP status codes as an error response, as described in Section 6.1. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/status 文書の応答の状態コードは 200 である [条件、関数 readDocument]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/discovery/refetch: 文書を定期的に取得し直す

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアントのメタデータをキャッシュするとき
- 節: 6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-6
- 引用: Authorization servers SHOULD periodically re-fetch the Client ID Metadata Document as the contents may change over time. (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/display/hostname: 認可の画面に client_id のホスト名を表示する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 認可の画面を表示するとき
- 節: 10.6 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.6
- 引用: The authorization server SHOULD display the hostname of the client_id on the authorization interface, (原文を取得して照合した)
- 適用する制約:
  - session/client-document/presented 文書で登録するクライアントには、client_id のホスト名とポートと、redirect_uri のホスト名、ポート、スキームを、画面に渡す [条件、関数 clientPresentation]。要求の一部だけを適用する。理由: 画面に渡すことだけを扱う。表示は外側の層の要求である。
- 確認する不変条件:
  - session/invariant/discovered-client-presented 文書で登録するクライアントのリクエストのすべての操作の画面と発行の完了の要求は、client_id のホスト名とポート、redirect_uri のホスト名、ポート、スキーム、利用者の端末のアプリに届く可能性を含む。登録済みのクライアントの画面と発行の完了の要求は、これらを含まない [discoveredClientPresented]。要求の一部だけを適用する。理由: 画面に渡すことだけを扱う。表示は外側の層の要求である。
- 検出する変異:
  - hideClientHost: 文書で登録するクライアントの画面に、ホスト名を渡さない (不変条件 discoveredClientPresented)
  - hideCustomSchemeDestination: 独自スキームの redirect_uri を、端末のアプリに届かない宛先と示す (不変条件 discoveredClientPresented)
  - hideLoopbackDestination: https のループバックの redirect_uri を、端末のアプリに届かない宛先と示す (不変条件 discoveredClientPresented)

#### oauth-cimd/document-size/limit: 読み取って処理するデータの量を制限する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 10.11 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.11
- 引用: Instead, authorization servers SHOULD limit the amount of data they read and process when fetching a Client ID Metadata Document (原文を取得して照合した)
- 適用する制約:
  - session/client-document/maximum-bytes クライアントのメタデータ文書として読み取る上限を5120バイトとする [定数、定数 maxDocumentBytes]。要求の一部だけを適用する。理由: 上限の値だけを決める。読み取りを打ち切る処理は、外側の層の要求である。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/document-size/recommended: 読み取る大きさの上限として5キロバイトを勧める

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 10.11 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.11
- 引用: The recommended maximum size to read is 5 kilobytes (原文を取得して照合した)
- 適用する制約:
  - session/client-document/maximum-bytes クライアントのメタデータ文書として読み取る上限を5120バイトとする [定数、定数 maxDocumentBytes]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/document/client-id: 文書の client_id を Client Identifier URL と一致させる

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を公開するとき
- 節: 4 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4
- 引用: MUST contain a client_id property whose value MUST match the Client Identifier URL (原文を取得して照合した)
- 適用する制約:
  - session/client-document/client-id 文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する [条件、関数 documentIdentityFailure]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/document/fetched-url: 文書の client_id を、文書の取得に使った URL と一致させる

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 4 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4
- 引用: which MUST also match the URL that the authorization server used to fetch the document; (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 規則は、文書の client_id をリクエストの client_id と比べる。外側の層は、client_id の文字列を変えずに取得先の URL とする。 この処理は外側の層の要求であり、規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/document/status-ok: 文書を HTTP 200 で返す

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を公開するとき
- 節: 4 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4
- 引用: The Client ID Metadata Document MUST be served with a 200 OK HTTP status code. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/status 文書の応答の状態コードは 200 である [条件、関数 readDocument]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/prior-decision/scope: 保存した認可の判断を、Client Identifier URL と resource の組ごとに分ける

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 以前の認可の判断を保存するか、再利用するとき
- 節: 10.12 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.12
- 引用: Any mechanism an authorization server uses to persist or reuse a prior authorization decision for a client MUST be scoped (原文を取得して照合した)
- 適用する制約:
  - session/consent/missing 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める [条件、関数 consentMissing]。要求の一部だけを適用する。理由: 同意をクライアントごとに記録することだけを扱う。resource パラメーターには対応していない。
- 確認する不変条件:
  - session/invariant/consent-required 必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウント、クライアント、登録内容の出どころの組の同意が記録されている [consentRequired]。要求の一部だけを適用する。理由: 同意をクライアントごとに記録することだけを扱う。resource パラメーターには対応していない。
- 検出する変異:
  - ignoreConsentSource: 登録内容の出どころが異なる同意も、同意として使う (不変条件 consentRequired)
  - ignoreScopeConsent: openid だけに同意していれば、ほかの scope の同意を求めない (不変条件 consentRequired)
  - reuseConsentOfOtherClient: どのクライアントのリクエストでも、クライアント c1 への同意があれば同意を求めない (不変条件 consentRequired)
  - skipConsentCheck: 既存の同意が無くても同意を求めない (不変条件 consentRequired)

#### oauth-cimd/privacy/no-user-information: 文書の取得で、Cookie、利用者の情報、不要なヘッダーを送らない

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: クライアントのメタデータ文書を取得するとき
- 節: 11.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-11.1
- 引用: Authorization servers SHOULD avoid sending cookies, user-specific information, or unnecessary request headers when (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/redirect/exact-match: 認可リクエストの redirect_uri を、登録した値と文字列として比べる

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可リクエストを受け取ったとき
- 節: 4.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.2
- 引用: and MUST ensure that the redirect URL in an authorization request is an exact match (using simple string comparison) of a registered redirect URL. (原文を取得して照合した)
- 適用する制約:
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/redirect/loopback-exception: ループバックの redirect_uri では、ポートの違いを許す

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: redirect_uri がループバックのインターフェースを指すとき
- 節: 4.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.2
- 引用: An exception is made for redirect URIs on the loopback network interface, which allow for randomly assigned ports. (原文を取得して照合した)
- 適用する制約:
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/redirect/registration-required: 認可サーバーは redirect_uri の登録を求める

- 強さ: MUST (必須)
- 主体: OP
- 条件: redirect_uri を使うグラントのとき
- 節: 4.2 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.2
- 引用: According to [RFC9700], the authorization server MUST require registration of redirect URLs (原文を取得して照合した)
- 適用する制約:
  - session/client-document/registration 文書から作った登録内容は、登録時の規則に適合する [条件、関数 acceptedRegistration]。要求の一部だけを適用する。理由: 文書が redirect_uri を1つ以上持つことだけを扱う。認可リクエストの redirect_uri と登録内容の照合は checkDestination が扱う。
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/restrictions/auth-methods: 認証の方式を示す2つの項目に、禁じられた方式を含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を公開するとき
- 強さが掛かる項目: oauth-cimd/restrictions/shared-secret-methods。この要求自体の検査は、各項目で行う
- 節: 4.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.1
- 引用: the token_endpoint_auth_method and token_endpoint_auth_methods_supported properties MUST NOT include (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/restrictions/no-client-secret: 文書に client_secret と client_secret_expires_at を含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を公開するとき
- 節: 4.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.1
- 引用: the client_secret and client_secret_expires_at properties MUST NOT be used (原文を取得して照合した)
- 適用する制約:
  - session/client-document/no-client-secret 文書に client_secret か client_secret_expires_at があれば、受け入れない [条件、関数 documentCredentialFailure]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/restrictions/no-private-key: 文書に秘密鍵を含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を公開するとき
- 節: 4.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.1
- 引用: private key material MUST NOT be included in the Client ID Metadata Document; (原文を取得して照合した)
- 適用する制約:
  - session/client-document/no-private-key 文書に秘密鍵があれば、受け入れない [条件、関数 documentCredentialFailure]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/restrictions/one-key-source: jwks_uri と jwks を併記しない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を公開するとき
- 節: 4.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.1
- 引用: The "jwks_uri" and "jwks" parameters MUST NOT both be present in the same request or response, as described in [RFC7591] (原文を取得して照合した)
- 適用する制約:
  - session/client-document/one-key-source 文書に jwks と jwks_uri がどちらもあれば、受け入れない [条件、関数 documentCredentialFailure]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求どおりに適用する
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/restrictions/shared-secret-methods: 共有の秘密を使うすべての方式を禁じる

- 強さ: 語なし (必須)
- 主体: 明示なし
- 条件: クライアントのメタデータ文書を公開するとき
- 強さが掛かる元の文 (saniwa の読み): oauth-cimd/restrictions/auth-methods。元の文の語: MUST NOT。この項目自体の語: 語なし
  - 元の文の引用: the token_endpoint_auth_method and token_endpoint_auth_methods_supported properties MUST NOT include
- 節: 4.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-4.1
- 引用: or any other method based around a shared symmetric secret (原文を取得して照合した)
- 適用する制約:
  - session/client-document/no-shared-secret-method 文書が共有の秘密を使う認証の方式を1つでも宣言すれば、受け入れない [条件、関数 documentAuthenticationFailure]。要求の一部だけを適用する。理由: 草案が名前を挙げた3つの方式だけを扱う。
  - session/client-document/shared-secret-methods 共有の秘密を使う認証の方式は、client_secret_basic、client_secret_post、client_secret_jwt とする [定数、定数 sharedSecretMethods]。要求の一部だけを適用する。理由: 草案が名前を挙げた3つの方式だけを扱う。ほかの方式が共有の秘密を使うかを、saniwa は名前から判定できない。
  - session/client-document/single-auth-method token_endpoint_auth_method があれば、その値を、宣言した認証の方式として扱う [分岐の腕、関数 singleAuthMethod]。要求の一部だけを適用する。理由: token_endpoint_auth_method の値を、調べる対象に含めることだけを扱う。
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求の一部だけを適用する。理由: 草案が名前を挙げた3つの方式だけを扱う。
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

#### oauth-cimd/server-metadata/support: 対応していることを認可サーバーのメタデータで示す

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可サーバーのメタデータを公開するとき
- 節: 8 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-8
- 引用: Authorization servers that publish Authorization Server Metadata [RFC8414] MUST include the following property to signal (原文を取得して照合した)
- 適用する制約:
  - session/client-document/enabled 設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す [条件、関数 clientDocumentsEnabled]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-support-announced 登録済みでないクライアントに、操作を求めるか、コードを発行するなら、メタデータは文書による登録への対応を示す [documentSupportAnnounced]。要求どおりに適用する
- 検出する変異:
  - hideDocumentSupport: 文書による登録を使う設定でも、メタデータで対応を否定する (不変条件 documentSupportAnnounced)

#### oauth-cimd/ssrf/no-loopback-in-production: ループバックからの取得を許す例外を、本番の配備で使わない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: 本番に配備するとき
- 節: 10.7 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.7
- 引用: Authorization servers MUST NOT apply this exception in production deployments, since doing so would allow (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 外側の層は、ループバックからの取得を許す開発用の例外を、本番の配備で使わない。 この処理は外側の層の要求であり、規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/ssrf/special-use-addresses: 特別用途の IP アドレスに解決する URL から取得しない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: 文書の URL か、文書に含まれる URL が、特別用途の IP アドレスに解決するとき
- 節: 10.7 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.7
- 引用: Authorization servers MUST NOT fetch a Client ID Metadata Document URL or any URLs contained within (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: client_id の URL の判定 (isClientIdentifierUrl) は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレスには接続しない。 この処理は外側の層の要求であり、規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/client-normalizes: クライアントは自分の Client Identifier URL を正規化する

- 強さ: SHOULD (推奨)
- 主体: RP
- 条件: クライアントが Client Identifier URL を決めるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: The client SHOULD normalize its Client Identifier URL as described in Sections 6.2.2 and 6.2.3 of [RFC3986], (原文を取得して照合した)
- 適用しない。理由: SHOULD で RP が主体である。OP は、client_id を正規化せずに文字列として比べる。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/confusion: ほかの主体の識別子と等しい Client Identifier URL を拒否する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: client_id が Client Identifier URL であるとき
- 節: 10.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.1
- 引用: To prevent token confusion attacks, an authorization server SHOULD reject a Client Identifier URL that is equal, using simple (原文を取得して照合した)
- 適用する制約:
  - session/client-identifier/not-issuer client_id は、自分の発行者の識別子と異なる [条件、関数 differsFromIssuer]。要求の一部だけを適用する。理由: 自分の発行者の識別子との比較だけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/confusion-targets: 比べる相手は、自分の発行者の識別子と、信頼する主体の識別子とする

- 強さ: 語なし (記述)
- 主体: OP
- 条件: client_id が Client Identifier URL であるとき
- 節: 10.1 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-10.1
- 引用: to its own issuer identifier, or to the identifier of any authorization server (原文を取得して照合した)
- 適用する制約:
  - session/client-identifier/not-issuer client_id は、自分の発行者の識別子と異なる [条件、関数 differsFromIssuer]。要求の一部だけを適用する。理由: 自分の発行者の識別子だけを扱う。saniwa は、信頼するほかの認可サーバーとリソースサーバーの識別子を知らない。これらと等しい client_id の文書を使わないことは、外側の層の要求であり、規則では確認していない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/https-scheme: Client Identifier URL のスキームを https とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: client_id が Client Identifier URL であるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: MUST use the https URL scheme (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- 適用する制約:
  - session/client-identifier/https client_id の URL は https である [条件、関数 clientIdentifierPartsAllowed]。要求どおりに適用する
  - session/client-identifier/interpretation URL として解釈できない client_id は、失敗として返す [match 全体、関数 parseClientIdentifier]。要求より厳しくする。理由: https の URL でも、大文字を含むホスト、パーセントエンコードを含むホスト、末尾がドットのホストは、失敗とする。
  - session/client-identifier/uninterpretable URL として解釈できない client_id は、クライアントのメタデータ文書の URL ではない [分岐の腕、関数 isClientIdentifierUrl]。要求の一部だけを適用する。理由: URL として解釈できない client_id を拒否することだけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/no-dot-segments: Client Identifier URL のパスに . と .. の要素を含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: client_id が Client Identifier URL であるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: MUST NOT contain single-dot or double-dot path components (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- 適用する制約:
  - session/client-identifier/dot-segment パスの要素が . か .. を表す。ドットは %2e か %2E でもよい [条件、関数 hasDotSegment]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/no-fragment: Client Identifier URL にフラグメントを含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: client_id が Client Identifier URL であるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: MUST NOT contain a fragment component (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- 適用する制約:
  - session/client-identifier/no-fragment client_id の URL はフラグメントを含まない [条件、関数 clientIdentifierPartsAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/no-normalization: 認可サーバーは Client Identifier URL を正規化せずに比べる

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: Client Identifier URL を比べるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: as the Authorization Server MUST NOT normalize Client Identifier URLs when performing comparison. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 規則は、client_id を正規化せずに文字列として比べる。表記だけが異なる client_id は代表値に無いため、不変条件では確認していない。評価器の単体テストで確認する。
- 適用する制約:
  - session/client-document/client-id 文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する [条件、関数 documentIdentityFailure]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/no-query: Client Identifier URL にクエリを含めない

- 強さ: SHOULD NOT (推奨)
- 主体: 明示なし
- 条件: client_id が Client Identifier URL であるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: SHOULD NOT contain a query component (原文を取得して照合した)
- 適用する制約:
  - session/client-identifier/no-query client_id の URL はクエリを含まない [条件、関数 clientIdentifierPartsAllowed]。要求より厳しくする。理由: SHOULD NOT を例外なく適用し、クエリを含む client_id を拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/no-userinfo: Client Identifier URL に userinfo を含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: client_id が Client Identifier URL であるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: MUST NOT contain a userinfo component defined by [RFC3986] (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- 適用する制約:
  - session/client-identifier/no-userinfo client_id の URL は userinfo を含まない [条件、関数 clientIdentifierPartsAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/path-required: Client Identifier URL に / 以外のパスを含める

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: client_id が Client Identifier URL であるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: MUST contain a path component other than / (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- 適用する制約:
  - session/client-identifier/path client_id の URL は、空でも / でもないパスを持つ [条件、関数 clientIdentifierPartsAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/port-allowed: Client Identifier URL にポートを含めてよい

- 強さ: MAY (任意)
- 主体: 明示なし
- 条件: client_id が Client Identifier URL であるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: MAY contain a port (原文を取得して照合した)
- 適用する制約:
  - session/client-identifier/parts 解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない [分岐の腕、関数 isClientIdentifierUrl]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oauth-cimd/url/simple-comparison: Client Identifier URL を文字列として比べる

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: Client Identifier URL を比べるとき
- 節: 3 https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03#section-3
- 引用: Client Identifier URLs MUST be compared using simple string comparison, as defined in Section 6.2.1 of [RFC3986]. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/client-id 文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する [条件、関数 documentIdentityFailure]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない [documentClientAdmitted]。要求の一部だけを適用する。理由: client_id が文字列として異なる文書を拒否することだけを扱う。
- 検出する変異:
  - acceptAddressRedirectUri: 127.0.0.1 と [::1] 以外の IP アドレスの redirect_uri を持つ文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptErrorDocument: 状態コードが 200 でない応答の文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptOtherClientDocument: 文書の client_id が、リクエストの client_id と異なっていても受け入れる (不変条件 documentClientAdmitted)
  - acceptSecretInDocument: client_secret を含む文書を受け入れる (不変条件 documentClientAdmitted)
  - acceptUnsupportedDocumentMethod: 認証の方式に none の無い文書を受け入れる (不変条件 documentClientAdmitted)

### OpenID Connect Core 1.0

- 識別子: oidc-core
- 版: errata set 2 (2023-12-15)
- URL: https://openid.net/specs/openid-connect-core-1_0.html
- 強さの語の解釈の宣言: 節 1.1 https://openid.net/specs/openid-connect-core-1_0.html#rnc
  - 引用: in this document are to be interpreted as described in RFC 2119 (原文を取得して照合した)

#### oidc-core/access-token/short-lifetime: アクセストークンの有効期間を短くする

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: アクセストークンを発行するとき
- 節: 16.18 https://openid.net/specs/openid-connect-core-1_0.html#TokenLifetime
- 引用: Access Token lifetimes SHOULD therefore be kept to single use or very short lifetimes. (原文を取得して照合した)
- 適用する制約:
  - session/config/access-token-lifetime アクセストークンの有効期間は、1秒以上1時間以下とする [条件、関数 accessTokenLifetimeAllowed]。要求の一部だけを適用する。理由: 短いとみなす長さを、RFC 6750 が勧める1時間以下とする。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/acr/session-value: 任意の acr の要求には、現在のセッションの acr を返す

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: acr が任意のクレームで、要求された値を返せないとき
- 節: 5.5.1.1 https://openid.net/specs/openid-connect-core-1_0.html#acrSemantics
- 引用: the Authorization Server SHOULD return the session's current acr as the value of the acr Claim. (原文を取得して照合した)
- 適用する制約:
  - session/config/authentication-context 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める [定数、定数 authenticationContext]。要求の一部だけを適用する。理由: 設定に値がある場合は、要求された値にかかわらず、認証の時刻が設定の時刻より後のログインにその値を返す。値が無い場合と、認証の時刻が設定の時刻以前の場合は、返せる認証の水準が無いため、acr を返さない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/auth-request/acr-values-voluntary: acr_values は、acr を任意のクレームとして要求する

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: acr_values パラメーター
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: The acr Claim is requested as a Voluntary Claim by this parameter. (原文を取得して照合した)
- 適用する制約:
  - session/config/authentication-context 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める [定数、定数 authenticationContext]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/auth-request/error-response: 検証で誤りを見つけたらエラー応答を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: 検証中にエラーを検出したとき
- 節: 3.1.2.2 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequestValidation
- 引用: If the Authorization Server encounters any error, it MUST return an error response (原文を取得して照合した)
- 適用する制約:
  - session/prompt/create-alone create を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、prompt の値の併用だけを扱う。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
  - session/prompt/none-alone none を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、prompt の値の併用だけを扱う。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
  - session/start/parameter-rejected 宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーの失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、形式、response_type、scope、request、request_uri、code_challenge_method の誤りだけを扱う。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
  - session/start/prompt-rejected prompt を分解できなければ、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、理解できない prompt の値だけを扱う。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/conflict-rejected none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない [conflictRejected]。要求の一部だけを適用する。理由: 検証で見つけるエラーのうち、prompt の値の併用だけを扱う。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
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
  - session/target/selectable-hinted id_token_hint があれば、そのアカウントがログイン済みのときに限り、それだけを選択できる [条件、関数 selectableAccounts]。要求の一部だけを適用する。理由: sub の指定は無く、id_token_hint の利用者を sub が指す利用者として扱う。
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
  - session/destination/known-client client_id が登録済みでなく、文書でも登録できなければ、リダイレクトしない [条件、関数 discoveredRegistrationOf]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。
  - session/start/destination-rejected 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。他のパラメーターの検証は未対応。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う [invalidDestinationNotRedirected]。要求の一部だけを適用する。理由: client_id と redirect_uri だけを検証する。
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
  - session/invariant/session-at-issuance 発行時点で、対象アカウントが操作したブラウザにログインしていて、その認証時刻がコードの認証時刻と等しい [sessionAtIssuance]。要求の一部だけを適用する。理由: 利用者が未認証の場合だけを扱う。prompt=login の場合は別の不変条件が扱う。
- 検出する変異:
  - authTimeNow: 認可コードの認証時刻を、最後の認証の時刻ではなく現在時刻にする (不変条件 sessionAtIssuance)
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
  - session/error-code/login-required prompt=none で認証が必要なときは login_required を返す [条件、関数 errorFor]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
  - session/prompt-none/no-waiting prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する [条件、関数 authorize]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/none-never-pending prompt=none のリクエストは操作待ちにならず、失敗するときは操作の取り消しではなくエラーコードを返す [nonePendingNever]。要求の一部だけを適用する。理由: 失敗するときに、利用者の取り消しの access_denied ではなくエラーコードを返すことまでを確認する。操作が必要だったリクエストが失敗になることは、確認しない。エラーコードを返すのは、登録済みのクライアントだけである。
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

#### oidc-core/authorization-endpoint/get-and-post: 認可エンドポイントで GET と POST を受け付ける

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可エンドポイント
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: Authorization Servers MUST support the use of the HTTP GET and POST methods (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: HTTP のメソッドはモデルに無い。GET と POST を受け付けることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/claims/email-syntax: email の値は RFC 5322 の addr-spec の構文に従う

- 強さ: MUST (必須)
- 主体: OP
- 条件: email のクレームを返すとき
- 節: 5.1 https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims
- 引用: Its value MUST conform to the RFC 5322 [RFC5322] addr-spec syntax. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: EmailAddress は文字集合と長さだけを検査し、addr-spec の構文を検査しない。値は組み込む側が登録する。組み込む側は、この要求を満たす値だけを渡す。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/claims/picture-image: picture の URL は画像ファイルを指す

- 強さ: MUST (必須)
- 主体: OP
- 条件: picture のクレームを返すとき
- 節: 5.1 https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims
- 引用: This URL MUST refer to an image file (for example, a PNG, JPEG, or GIF image file), rather than to a Web page containing an image. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: WebUri はスキームと URI の文字だけを検査し、参照先が画像であるかを検査しない。値は組み込む側が登録する。組み込む側は、この要求を満たす値だけを渡す。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/claims/verified-phone-format: 確認済みの電話番号は E.164 の形式で表し、内線は RFC 3966 の形式で表す

- 強さ: MUST (必須)
- 主体: OP
- 条件: phone_number_verified が true のとき
- 節: 5.1 https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims
- 引用: When true, the phone_number Claim MUST be in E.164 format and any extensions MUST be represented in RFC 3966 format. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: PhoneNumber は文字集合と長さだけを検査し、確認済みの場合も E.164 と RFC 3966 の形式を検査しない。値は組み込む側が登録する。組み込む側は、この要求を満たす値だけを渡す。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/client-auth/default-basic: 認証の方法を登録しなければ client_secret_basic とする

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: クライアントが認証の方法を登録しなかったとき
- 節: 9 https://openid.net/specs/openid-connect-core-1_0.html#ClientAuthentication
- 引用: If no method is registered, the default method is client_secret_basic (原文を取得して照合した)
- 適用しない。理由: 登録の入力で認証の方法を省略した場合の既定値である。モデルの登録内容は認証の方法を必ず持ち、省略を表さない。
- 適用する制約:
  - なし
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
  - session/hint/subject-mismatch id_token_hint の利用者と異なるアカウントには肯定応答を返さない [条件、関数 hintMismatch]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/hint-honored id_token_hint と異なるアカウントにコードを発行しない [hintHonored]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 検出する変異:
  - ignoreHint: id_token_hint と異なるアカウントを拒否しない (不変条件 hintHonored)

#### oidc-core/id-token/acr: acr は、行った認証が満たした認証の水準を示す

- 強さ: OPTIONAL (任意)
- 主体: 明示なし
- 条件: acr クレーム
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: OPTIONAL. Authentication Context Class Reference. String specifying an Authentication Context Class Reference value that identifies the Authentication Context Class that the authentication performed satisfied. (原文を取得して照合した)
- 適用する制約:
  - session/config/authentication-context 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める [定数、定数 authenticationContext]。要求どおりに適用する
  - session/id-token/acr-after-switch 認証の時刻が設定の時刻より後の場合だけ、設定の値を acr にする [条件、関数 acrOf]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/acr-announced 交換で作る ID Token の acr は、メタデータの acr_values_supported に含まれ、その場合の claims_supported は acr を含む。認証の水準を設定していなければ、acr_values_supported は省き、claims_supported は acr を含まない [acrAnnounced]。要求どおりに適用する
  - session/invariant/acr-matches-login 交換で作るすべての ID Token の acr は、認証の時刻が設定の時刻より後なら設定の値で、そうでなければ省く。認証の水準を設定していなければ省く [acrMatchesLogin]。要求どおりに適用する
- 検出する変異:
  - acrForOldLogin: 認証の時刻にかかわらず、設定の値を acr にする (不変条件 acrMatchesLogin)
  - acrForSameSecond: 認証の時刻が設定の時刻以後なら、設定の値を acr にする (不変条件 acrMatchesLogin)
  - hideAcrClaim: メタデータの claims_supported に acr を載せない (不変条件 acrAnnounced)
  - hideAcrValues: メタデータで acr_values_supported を公開しない (不変条件 acrAnnounced)
  - omitAcr: ID Token に acr を含めない (不変条件 acrMatchesLogin)

#### oidc-core/id-token/acr-registered-meaning: 登録名を、登録と違う意味で使わない

- 強さ: MUST NOT (必須)
- 主体: その他
- 条件: 登録名を acr の値に使う者
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: registered names MUST NOT be used with a different meaning than that which is registered. (原文を取得して照合した)
- 適用しない。理由: OP は登録名を受け付けないため、登録名を別の意味で使うことは無い。組み込む側が IANA に登録済みの URI を設定する場合は、登録された意味を満たす責任が組み込む側にある。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/id-token/acr-registered-name: acr の値には、絶対 URI か登録名を使う

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: acr の値を決めるとき
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: registered name SHOULD be used as the acr value (原文を取得して照合した)
- 適用する制約:
  - session/acr-value/format 認証の水準を表す値は、スキームを持つ URI である [型の制約、型 AcrValue]。要求より厳しくする。理由: 登録名を受け付けず、スキームを持つ URI だけを受け付ける。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/id-token/aud: aud に、要求したクライアントの client_id を含める

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: ID Token の aud
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: It MUST contain the OAuth 2.0 client_id of the Relying Party as an audience value. (原文を取得して照合した)
- 未対応: 制約が無い。理由: aud は、コードが持つ client_id の代入で、条件を持たないため、制約は無い。交換したクライアントとの一致を、不変条件 (idTokenBound) で確認する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/auth-time: auth_time は利用者を認証した時刻とする

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: max_age を使うか、auth_time を必須の Claim として要求したとき
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: When a max_age request is made or when auth_time is requested as an Essential Claim, then this Claim is REQUIRED; otherwise, its inclusion is OPTIONAL. (原文を取得して照合した)
- 適用する制約:
  - session/auth-time/recorded 最後の認証の時刻を認可コードに記録する [条件、関数 authTimeOf]。要求の一部だけを適用する。理由: 認可コードに記録する認証時刻だけを扱う。ID Token へ写すのは idTokenClaimsOf である。
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/exp: ID Token に有効期限を含める

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: ID Token の exp
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: REQUIRED. Expiration time on or after which the ID Token MUST NOT be accepted (原文を取得して照合した)
- 適用する制約:
  - session/id-token/lifetime ID Token の有効期間を1時間とする [定数、定数 idTokenLifetime]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/iat: ID Token に発行時刻を含める

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: ID Token の iat
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: REQUIRED. Time at which the JWT was issued. (原文を取得して照合した)
- 未対応: 制約が無い。理由: iat は、交換の時刻の代入で、条件を持たないため、制約は無い。交換の時刻との一致を、不変条件 (idTokenBound) で確認する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/iss: ID Token に発行者の識別子を含める

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: ID Token の iss
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: REQUIRED. Issuer Identifier for the Issuer of the response. (原文を取得して照合した)
- 適用する制約:
  - session/config/issuer-value 発行者の識別子を、配備ごとに1つ決める [定数、定数 issuer]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/iss-url: iss は https の URL で、クエリとフラグメントを含まない

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: ID Token の iss
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: The iss value is a case-sensitive URL using the https scheme that contains scheme, host, and optionally, port number and path components and no query or fragment components. (原文を取得して照合した)
- 適用する制約:
  - session/config/issuer 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない [条件、関数 issuerAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/id-token/nonce: 認証リクエストの nonce を ID Token に含める

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認証リクエストに nonce があるとき
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: If present in the Authentication Request, Authorization Servers MUST include a nonce Claim in the ID Token with the Claim Value being the nonce value sent in the Authentication Request. (原文を取得して照合した)
- 適用する制約:
  - session/id-token/nonce 認証リクエストに nonce があれば、同じ値を ID Token に含める [分岐の腕、関数 nonceClaimOf]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/nonce-untouched: nonce の値に他の処理をしない

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: nonce を受け取ったとき
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: Authorization Servers SHOULD perform no other processing on nonce values used. (原文を取得して照合した)
- 適用する制約:
  - session/id-token/nonce 認証リクエストに nonce があれば、同じ値を ID Token に含める [分岐の腕、関数 nonceClaimOf]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/signed: ID Token に署名する

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: ID Token を発行するとき
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: ID Tokens MUST be signed using JWS (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 署名は純粋関数の外側の要求である。モデルは ID Token の内容までを扱い、署名した文字列を持たないため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/id-token/sub: ID Token に利用者の識別子を含める

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: ID Token の sub
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: REQUIRED. Subject Identifier. (原文を取得して照合した)
- 未対応: 制約が無い。理由: sub は、コードが持つアカウントの識別子の代入で、条件を持たないため、制約は無い。コードを発行した利用者との一致を、不変条件 (idTokenBound) で確認する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

#### oidc-core/id-token/sub-length: sub は255文字以下の ASCII とする

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: ID Token の sub
- 節: 2 https://openid.net/specs/openid-connect-core-1_0.html#IDToken
- 引用: It MUST NOT exceed 255 ASCII (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: アカウントの識別子は、OP を組み込む側が作る。識別子の型は長さと文字集合の制約を持てないため、255文字以下の ASCII であることを確かめる制約も不変条件も無い。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/max-age/auth-time-claim: max_age を使うとき ID Token に auth_time を含める

- 強さ: MUST (必須)
- 主体: OP
- 条件: max_age を使うとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: When max_age is used, the ID Token returned MUST include an auth_time Claim Value (原文を取得して照合した)
- 適用する制約:
  - session/auth-time/recorded 最後の認証の時刻を認可コードに記録する [条件、関数 authTimeOf]。要求の一部だけを適用する。理由: 認可コードに記録する認証時刻だけを扱う。ID Token へ写すのは idTokenClaimsOf である。
- 確認する不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である [idTokenBound]。要求どおりに適用する
- 検出する変異:
  - authTimeFromExchange: ID Token の auth_time を、認証の時刻ではなく交換の時刻にする (不変条件 idTokenBound)
  - dropNonce: 認証リクエストに nonce があっても、ID Token に含めない (不変条件 idTokenBound)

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

#### oidc-core/op/rs256: RS256 での署名に対応する

- 強さ: MUST (必須)
- 主体: OP
- 条件: ID Token に署名しない登録だけを許す OP を除く
- 節: 15.1 https://openid.net/specs/openid-connect-core-1_0.html#ServerMTI
- 引用: OPs MUST support signing ID Tokens with the RSA SHA-256 algorithm (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: メタデータに載せる署名のアルゴリズムは RS256 とする (signingAlgorithms)。実際の署名は純粋関数の外側の要求であるため、署名の方法についての制約も不変条件も無い。署名を公開鍵で検証することは確認していない。外側の層は未実装で、DSL から設計し直す。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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
  - session/prompt/none-alone none を他の値と併用したらエラーにする [条件、関数 hasPromptConflict]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/conflict-rejected none または create を他の値と併用したリクエストは、操作待ちにもコード発行済みにもならない [conflictRejected]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 検出する変異:
  - acceptConflict: none や create と他の値の併用を拒否しない (不変条件 conflictRejected)

#### oidc-core/prompt-none/error-sentence: prompt=none で未認証ならエラーを返す (受動態の記述)

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: prompt=none
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: An error is returned if an End-User is not already authenticated or the Client does not have pre-configured (原文を取得して照合した)
- 適用する制約:
  - session/prompt-none/no-waiting prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する [条件、関数 authorize]。要求の一部だけを適用する。理由: 利用者が未認証の場合と、同意が無い場合にエラーを返す。クライアントに事前設定された同意が無い場合と、その他の処理の条件は扱わない。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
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
  - session/prompt-select-account/pending prompt=select_account のリクエスト内の選択が未実施で、選択できるアカウントがあるなら、選択を求める [条件、関数 needsSelect]。要求より厳しくする。理由: SHOULD を必ず適用する。
  - session/prompt/value-select-account select_account を prompt=select_account として解釈する [条件、関数 promptOfToken]。要求の一部だけを適用する。理由: prompt の値の文字列を列挙値に変換するだけで、その値に対する動作は別の制約が扱う。
  - session/select-account/logged-in 選択できるのは、操作したブラウザにログイン済みのアカウントだけである [条件、関数 selectAccount]。要求より厳しくする。理由: SHOULD を必ず適用し、選択できるアカウントを操作したブラウザにログイン済みのものに限る。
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
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う [invalidDestinationNotRedirected]。要求どおりに適用する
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

#### oidc-core/request-object/request-not-supported: request パラメーターに対応しなければ request_not_supported を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: 対応しない request パラメーターを受け取ったとき
- 節: 6.1 https://openid.net/specs/openid-connect-core-1_0.html#RequestObject
- 引用: Should an OP not support this parameter and an RP uses it, the OP MUST return the request_not_supported error. (原文を取得して照合した)
- 適用する制約:
  - session/http/authorization-error-code 認可応答の error は、規格が定める1つのコードとする [match 全体、関数 errorCodeOf]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
  - session/parameter/request-object request パラメーターがあれば、request_not_supported の失敗にする [条件、関数 parameterError]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

#### oidc-core/request-object/request-uri-not-supported: request_uri パラメーターに対応しなければ request_uri_not_supported を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: 対応しない request_uri パラメーターを受け取ったとき
- 節: 6.2 https://openid.net/specs/openid-connect-core-1_0.html#RequestUriParameter
- 引用: Should an OP not support this parameter and an RP uses it, the OP MUST return the request_uri_not_supported error. (原文を取得して照合した)
- 適用する制約:
  - session/http/authorization-error-code 認可応答の error は、規格が定める1つのコードとする [match 全体、関数 errorCodeOf]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
  - session/parameter/request-uri request_uri パラメーターがあれば、request_uri_not_supported の失敗にする [条件、関数 parameterError]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

#### oidc-core/scope/address: address の scope で、住所のクレームを求める

- 強さ: OPTIONAL (任意)
- 主体: 明示なし
- 条件: scope に address があるとき
- 節: 5.4 https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims
- 引用: OPTIONAL. This scope value requests access to the address Claim. (原文を取得して照合した)
- 適用する制約:
  - session/user-info/address-claims address の scope で返してよいクレームを、address とする [定数、定数 addressClaims]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### oidc-core/scope/email: email の scope で、メールアドレスのクレームを求める

- 強さ: OPTIONAL (任意)
- 主体: 明示なし
- 条件: scope に email があるとき
- 節: 5.4 https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims
- 引用: OPTIONAL. This scope value requests access to the email and email_verified Claims. (原文を取得して照合した)
- 適用する制約:
  - session/user-info/email-claims email の scope で返してよいクレームを、email と email_verified とする [定数、定数 emailClaims]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### oidc-core/scope/openid: 認証リクエストに openid の scope を含める

- 強さ: MUST (必須)
- 主体: RP
- 条件: 認証リクエストを送るとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: OpenID Connect requests MUST contain the openid scope value. (原文を取得して照合した)
- 適用する制約:
  - session/scope/openid 認可リクエストの scope は openid を含む [条件、関数 includesOpenid]。要求より厳しくする。理由: RP の義務を、OP が拒否することで強制する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/scope/phone: phone の scope で、電話番号のクレームを求める

- 強さ: OPTIONAL (任意)
- 主体: 明示なし
- 条件: scope に phone があるとき
- 節: 5.4 https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims
- 引用: OPTIONAL. This scope value requests access to the phone_number and phone_number_verified Claims. (原文を取得して照合した)
- 適用する制約:
  - session/user-info/phone-claims phone の scope で返してよいクレームを、phone_number と phone_number_verified とする [定数、定数 phoneClaims]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### oidc-core/scope/profile: profile の scope で、プロフィールのクレームを求める

- 強さ: OPTIONAL (任意)
- 主体: 明示なし
- 条件: scope に profile があるとき
- 節: 5.4 https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims
- 引用: OPTIONAL. This scope value requests access to the End-User's default profile Claims, which are: name, family_name, given_name, middle_name, nickname, preferred_username, profile, picture, website, gender, birthdate, zoneinfo, locale, and updated_at. (原文を取得して照合した)
- 適用する制約:
  - session/user-info/profile-claims profile の scope で返してよいクレームを、Core が定める14個とする [定数、定数 profileClaims]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### oidc-core/scope/unknown-ignored: 理解しない scope の値を無視する

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: 理解しない scope の値を受け取ったとき
- 節: 3.1.2.1 https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest
- 引用: Scope values used that are not understood by an implementation SHOULD be ignored. (原文を取得して照合した)
- 適用する制約:
  - session/scope/understood 認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する [条件、関数 requestedScopes]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/server-mti/acr-values: acr_values による認証の水準の要求に対応する

- 強さ: MUST (必須)
- 主体: OP
- 条件: acr_values で値を指定されたとき。このパラメーターで最低限必要な対応は、指定されてもエラーにしないことである
- 節: 15.1 https://openid.net/specs/openid-connect-core-1_0.html#ServerMTI
- 引用: OPs MUST support requests for specific Authentication Context Class Reference values via the acr_values parameter (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: モデルの認可リクエストは acr_values を持たない。OP は acr_values を読まないため、指定されてもエラーにならない。指定してもログインが成功することは、参考実装の HTTP のテストで確認する。
- 適用する制約:
  - session/config/authentication-context 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める [定数、定数 authenticationContext]。要求どおりに適用する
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
  - session/client-auth/basic client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: client_secret_basic を登録したクライアントだけを扱う。
  - session/client-auth/post client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: client_secret_post を登録したクライアントだけを扱う。
  - session/exchange/client-authenticated 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す [条件、関数 exchangeCode]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う [grantAuthenticated]。要求どおりに適用する
- 検出する変異:
  - acceptDocumentClientCredentials: 文書で登録するクライアントが、認証情報を付けた交換も受け付ける (不変条件 grantAuthenticated)
  - ignoreAuthenticationMethod: client_secret が一致すれば、登録と異なる認証の方法も受け付ける (不変条件 grantAuthenticated)
  - ignoreClientSecret: 認証の方法だけを確認し、client_secret の値を照合しない (不変条件 grantAuthenticated)
  - skipClientAuthentication: クライアント認証の結果を確認しない (不変条件 grantAuthenticated)

#### oidc-core/token-request/client-must-authenticate: 機密クライアントはトークンエンドポイントで認証する

- 強さ: MUST (必須)
- 主体: RP
- 条件: クライアントが Confidential Client のとき
- 節: 3.1.3.1 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequest
- 引用: If the Client is a Confidential Client, then it MUST authenticate to the Token Endpoint using the authentication method (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/basic client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: client_secret_basic を登録したクライアントだけを扱う。
  - session/client-auth/post client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: client_secret_post を登録したクライアントだけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/token-request/code-issued-to-client: 認可コードが認証されたクライアントに発行されたことを確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: リスト項目 (2 つ目)
- 強さが掛かる元の文 (saniwa の読み): oidc-core/token-request/validate。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The Authorization Server MUST validate the Token Request as follows:
- 節: 3.1.3.2 https://openid.net/specs/openid-connect-core-1_0.html#TokenRequestValidation
- 引用: Ensure the Authorization Code was issued to the authenticated Client. (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match 交換の client_id は、コードの発行先の値と一致する [条件、関数 clientMatches]。要求の一部だけを適用する。理由: コードが発行された client_id との一致だけを扱う。その client_id のクライアントを認証することは clientAuthenticated が扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: コードが発行された client_id との一致だけを扱う。クライアント認証は grantAuthenticated が確認する。
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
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
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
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
- 適用する制約:
  - session/scope/openid 認可リクエストの scope は openid を含む [条件、関数 includesOpenid]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求どおりに適用する
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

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
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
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
- 適用しない。理由: MAY で、redirect_uri の無い交換を受け付けない。checkTokenRequest が invalid_request で拒否する。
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

#### oidc-core/token-response/id-token: トークン応答に ID Token を含める

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 成功したトークン応答
- 節: 3.1.3.3 https://openid.net/specs/openid-connect-core-1_0.html#TokenResponse
- 引用: the following parameters MUST be included in the response: (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: ID Token の内容は交換の規則が必ず作り、トークンに持たせる。署名した文字列を id_token として応答に含めることは、HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/token-response/no-store: 秘密を含むトークン応答をキャッシュさせない

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: トークンや秘密を含むトークン応答
- 節: 3.1.3.3 https://openid.net/specs/openid-connect-core-1_0.html#TokenResponse
- 引用: All Token Responses that contain tokens, secrets, or other sensitive information MUST include the following HTTP response header fields and values: (原文を取得して照合した)
- 適用する制約:
  - session/http/no-store トークンエンドポイントの応答をキャッシュさせない [定数、定数 noStore]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### oidc-core/token-response/token-type: token_type を Bearer とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 成功したトークン応答で、クライアントと別の種類を取り決めていないとき
- 節: 3.1.3.3 https://openid.net/specs/openid-connect-core-1_0.html#TokenResponse
- 引用: response parameter value MUST be Bearer (原文を取得して照合した)
- 適用する制約:
  - session/http/token-type アクセストークンの種類を Bearer とする [定数、定数 bearer]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### oidc-core/userinfo/bearer: UserInfo エンドポイントで Bearer のアクセストークンを受け付ける

- 強さ: MUST (必須)
- 主体: OP
- 条件: UserInfo エンドポイント
- 節: 5.3 https://openid.net/specs/openid-connect-core-1_0.html#UserInfo
- 引用: The UserInfo Endpoint MUST accept Access Tokens as OAuth 2.0 Bearer Token Usage (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: HTTP のヘッダーはモデルに無い。Bearer のアクセストークンを読み取ることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/userinfo/content-type: UserInfo の応答を application/json で返す

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: UserInfo の応答が JSON のとき
- 節: 5.3.2 https://openid.net/specs/openid-connect-core-1_0.html#UserInfoResponse
- 引用: The content-type of the HTTP response MUST be application/json if the response body is a text JSON object (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 応答の本文の形式はモデルに無い。application/json で返すことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/userinfo/cors: UserInfo エンドポイントで CORS に対応する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: UserInfo エンドポイント
- 節: 5.3 https://openid.net/specs/openid-connect-core-1_0.html#UserInfo
- 引用: The UserInfo Endpoint SHOULD support the use of Cross-Origin Resource Sharing (CORS) (原文を取得して照合した)
- 適用しない。理由: モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで UserInfo エンドポイントの CORS に対応し、tests/example-cors.test.ts がその動作を確認している。生成するコードは CORS に対応しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/userinfo/error: UserInfo のエラーを Bearer のエラー応答で返す

- 強さ: 語なし (記述)
- 主体: OP
- 条件: UserInfo エンドポイントでエラーが起きたとき
- 節: 5.3.3 https://openid.net/specs/openid-connect-core-1_0.html#UserInfoError
- 引用: When an error condition occurs, the UserInfo Endpoint returns an Error Response as defined in Section 3 of OAuth 2.0 Bearer Token Usage (原文を取得して照合した)
- 適用する制約:
  - session/bearer/error-response 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない [match 全体、関数 bearerErrorResponse]。要求どおりに適用する
  - session/user-info/error-response Bearer の認証の失敗は Bearer のエラー応答で返し、別の利用者の属性を渡された失敗は WWW-Authenticate を付けずに HTTP 500 で返す [match 全体、関数 userInfoErrorResponse]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す [bearerRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptQueryToken: 2つ以上の方法や URL で送られたアクセストークンも受け付ける (不変条件 bearerRequestChecked)

#### oidc-core/userinfo/methods: UserInfo エンドポイントで GET と POST を受け付ける

- 強さ: MUST (必須)
- 主体: OP
- 条件: UserInfo エンドポイント
- 節: 5.3 https://openid.net/specs/openid-connect-core-1_0.html#UserInfo
- 引用: The UserInfo Endpoint MUST support the use of the HTTP GET and HTTP POST methods (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: HTTP のメソッドはモデルに無い。GET と POST を受け付けることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-core/userinfo/omit-missing: 返さないクレームの名前を、応答から省く

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: クレームを返さないとき
- 節: 5.3.2 https://openid.net/specs/openid-connect-core-1_0.html#UserInfoResponse
- 引用: If a Claim is not returned, that Claim Name SHOULD be omitted from the JSON object representing the Claims (原文を取得して照合した)
- 適用する制約:
  - session/user-info/omit-empty-address 住所のメンバーがすべて無ければ、address ごと省く [条件、関数 addressValueOf]。要求どおりに適用する
  - session/user-info/omit-missing-claim 値の無いクレームは、応答から省く [match 全体、関数 withAddressMember]。要求どおりに適用する
  - session/user-info/released-with-value 返してよいクレームのうち、値があるものだけを返す [条件、関数 releasedValues]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/user-info-claims-published UserInfo で返すクレームと sub の名前は、メタデータの claims_supported に含まれる。値の無い属性からは、sub のほかにクレームを返さない [userInfoClaimsPublished]。要求どおりに適用する
- 検出する変異:
  - hideSupportedClaim: claims_supported から email を外す (不変条件 userInfoClaimsPublished)

#### oidc-core/userinfo/sub: UserInfo の応答に sub を必ず含める

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: UserInfo の応答を返すとき
- 節: 5.3.2 https://openid.net/specs/openid-connect-core-1_0.html#UserInfoResponse
- 引用: The sub (subject) Claim MUST always be returned in the UserInfo Response. (原文を取得して照合した)
- 適用する制約:
  - session/user-info/subject-claim scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する [定数、定数 subjectClaims]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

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

### OpenID Connect Discovery 1.0

- 識別子: oidc-discovery
- 版: errata set 2 (2023-12-15)
- URL: https://openid.net/specs/openid-connect-discovery-1_0.html
- 強さの語の解釈の宣言: 節 1.1 https://openid.net/specs/openid-connect-discovery-1_0.html#rnc
  - 引用: document are to be interpreted as described in RFC 2119 (原文を取得して照合した)

#### oidc-discovery/configuration/json: メタデータを application/json で返す

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: /.well-known/openid-configuration
- 節: 4 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfig
- 引用: MUST point to a JSON document compliant with this specification and MUST be returned using the application/json content type. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: メタデータの内容は規則 (providerMetadata) が決める。JSON への書き出しと Content-Type は HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/configuration/success-response: メタデータの成功の応答は、HTTP 200 で JSON オブジェクトを返す

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: /.well-known/openid-configuration の成功の応答
- 節: 4.2 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfigurationResponse
- 引用: A successful response MUST use the 200 OK HTTP status code and return a JSON object using the application/json content type that contains a set of Claims as its members that are a subset of the Metadata values defined in Section 3 (OpenID Provider Metadata). (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 状態コードは定数 successStatus が決める。値は定数で状態に依存しないため、不変条件は無い。応答がこの定数を使うことと、application/json の本文を返すことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、確認していない。JSON オブジェクトのメンバーについての部分も、確認していない。
- 適用する制約:
  - session/http/success-status 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う [定数、定数 successStatus]。要求の一部だけを適用する。理由: 状態コードを 200 とする部分だけを扱う。application/json の Content-Type と、JSON オブジェクトのメンバーについての部分は扱わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/cors/authorization-endpoint: 認可エンドポイントで CORS を使わない

- 強さ: NOT RECOMMENDED (推奨)
- 主体: OP
- 条件: 認可エンドポイント
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: The use of CORS at the Authorization Endpoint is NOT RECOMMENDED as it is redirected to by the client and not directly accessed. (原文を取得して照合した)
- 適用しない。理由: NOT RECOMMENDED で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) の手書きのコードは、認可エンドポイントに CORS のヘッダーを付けない。tests/example-cors.test.ts がその動作を確認している。生成するコードは CORS に対応しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/cors/client-accessed-endpoints: クライアントが直接呼ぶエンドポイントで CORS に対応する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: トークン、UserInfo、jwks_uri、Dynamic Client Registration などのエンドポイント
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: The Token Endpoint, UserInfo Endpoint, jwks_uri endpoint, Dynamic Client Registration Endpoint, and any other endpoints directly accessed by Clients SHOULD support the use of Cross-Origin Resource Sharing (CORS) (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装が対応するのは、トークンエンドポイント、UserInfo、jwks_uri、openid-configuration である。参考実装に Dynamic Client Registration のエンドポイントは無い。生成するコードは CORS に対応しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/cors/openid-configuration: openid-configuration のエンドポイントで CORS に対応する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: openid-configuration のエンドポイント
- 節: 4 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfig
- 引用: The openid-configuration endpoint SHOULD support the use of Cross-Origin Resource Sharing (CORS) (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装は openid-configuration を全オリジンに許可する。生成するコードは CORS に対応しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/metadata/acr-values-supported: 対応する認証の水準を、メタデータで示す

- 強さ: OPTIONAL (任意)
- 主体: 明示なし
- 条件: acr_values_supported
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: OPTIONAL. JSON array containing a list of the Authentication Context Class References that this OP supports. (原文を取得して照合した)
- 適用する制約:
  - session/config/authentication-context 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める [定数、定数 authenticationContext]。要求どおりに適用する
  - session/discovery/acr-values 認証の水準を設定した場合だけ、その値を acr_values_supported で公開する [match 全体、関数 providerMetadata]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/acr-announced 交換で作る ID Token の acr は、メタデータの acr_values_supported に含まれ、その場合の claims_supported は acr を含む。認証の水準を設定していなければ、acr_values_supported は省き、claims_supported は acr を含まない [acrAnnounced]。要求どおりに適用する
- 検出する変異:
  - hideAcrClaim: メタデータの claims_supported に acr を載せない (不変条件 acrAnnounced)
  - hideAcrValues: メタデータで acr_values_supported を公開しない (不変条件 acrAnnounced)

#### oidc-discovery/metadata/authorization-endpoint-https: 認可エンドポイントを https とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: authorization_endpoint
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: This URL MUST use the https scheme and MAY contain port, path, and query parameter components. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- 適用する制約:
  - session/config/endpoints エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない [条件、関数 endpointsAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/metadata/claims-supported: 値を返しうるクレームの名前を、メタデータで示す

- 強さ: RECOMMENDED (推奨)
- 主体: 明示なし
- 条件: claims_supported
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: RECOMMENDED. JSON array containing a list of the Claim Names of the Claims that the OpenID Provider MAY be able to supply values for. (原文を取得して照合した)
- 適用する制約:
  - session/user-info/id-token-claims ID Token に含めるクレームの名前を、メタデータで公開する [定数、定数 idTokenClaimNames]。要求どおりに適用する
  - session/user-info/subject-claim scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する [定数、定数 subjectClaims]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/acr-announced 交換で作る ID Token の acr は、メタデータの acr_values_supported に含まれ、その場合の claims_supported は acr を含む。認証の水準を設定していなければ、acr_values_supported は省き、claims_supported は acr を含まない [acrAnnounced]。要求どおりに適用する
  - session/invariant/user-info-claims-published UserInfo で返すクレームと sub の名前は、メタデータの claims_supported に含まれる。値の無い属性からは、sub のほかにクレームを返さない [userInfoClaimsPublished]。要求どおりに適用する
- 検出する変異:
  - hideAcrClaim: メタデータの claims_supported に acr を載せない (不変条件 acrAnnounced)
  - hideAcrValues: メタデータで acr_values_supported を公開しない (不変条件 acrAnnounced)
  - hideSupportedClaim: claims_supported から email を外す (不変条件 userInfoClaimsPublished)

#### oidc-discovery/metadata/issuer-identical: メタデータの issuer を、ID Token の iss と同じ値にする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: issuer
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: This also MUST be identical to the iss Claim value in ID Tokens issued from this Issuer. (原文を取得して照合した)
- 適用する制約:
  - session/config/issuer-value 発行者の識別子を、配備ごとに1つ決める [定数、定数 issuer]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある [metadataConsistent]。要求どおりに適用する
- 検出する変異:
  - hideIssuerSupport: iss への対応を、メタデータで否定する (不変条件 metadataConsistent)
  - wrongMetadataIssuer: メタデータの issuer を、ID Token の iss と異なる値にする (不変条件 metadataConsistent)

#### oidc-discovery/metadata/jwks-no-private-key: JWK Set に秘密の鍵を含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: jwks_uri の JWK Set
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: The JWK Set MUST NOT contain private or symmetric key values. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 鍵は純粋関数の外側に置くため、モデルに無い。公開する JWK Set の内容は確認していない。外側の層は未実装で、DSL から設計し直す。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/metadata/jwks-uri-https: jwks_uri を https とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: jwks_uri
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: document, which MUST use the https scheme. This contains the signing key(s) (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- 適用する制約:
  - session/config/endpoints エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない [条件、関数 endpointsAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/metadata/request-uri-default: request_uri_parameter_supported の既定値は true である

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: request_uri_parameter_supported を省略したとき
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: If omitted, the default value is true. (原文を取得して照合した)
- 適用する制約:
  - session/support/request-object request と request_uri に対応しないことを、メタデータで明示する [定数、定数 requestObjectSupported]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/metadata/rs256: ID Token の署名のアルゴリズムに RS256 を含める

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: id_token_signing_alg_values_supported
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: The algorithm RS256 MUST be included. (原文を取得して照合した)
- 適用する制約:
  - session/support/signing-algorithms ID Token の署名のアルゴリズムを RS256 だけとする [定数、定数 signingAlgorithms]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある [metadataConsistent]。要求どおりに適用する
- 検出する変異:
  - hideIssuerSupport: iss への対応を、メタデータで否定する (不変条件 metadataConsistent)
  - wrongMetadataIssuer: メタデータの issuer を、ID Token の iss と異なる値にする (不変条件 metadataConsistent)

#### oidc-discovery/metadata/scope-openid: openid の scope に対応する

- 強さ: MUST (必須)
- 主体: OP
- 条件: scopes_supported
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: The server MUST support the openid scope value. (原文を取得して照合した)
- 適用する制約:
  - session/support/scopes 対応する scope を openid、profile、email、address、phone とし、メタデータで公開する [定数、定数 supportedScopes]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある [metadataConsistent]。要求どおりに適用する
- 検出する変異:
  - hideIssuerSupport: iss への対応を、メタデータで否定する (不変条件 metadataConsistent)
  - wrongMetadataIssuer: メタデータの issuer を、ID Token の iss と異なる値にする (不変条件 metadataConsistent)

#### oidc-discovery/metadata/token-endpoint-https: トークンエンドポイントを https とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: token_endpoint
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: This is REQUIRED unless only the Implicit Flow is used. This URL MUST use the https scheme (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- 適用する制約:
  - session/config/endpoints エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない [条件、関数 endpointsAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### oidc-discovery/metadata/userinfo-endpoint-https: UserInfo エンドポイントを https とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: userinfo_endpoint
- 節: 3 https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
- 引用: This URL MUST use the https scheme and MAY contain port, path, and query parameter components. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- 適用する制約:
  - session/config/endpoints エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない [条件、関数 endpointsAllowed]。要求どおりに適用する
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

### OWASP Application Security Verification Standard

- 識別子: owasp-asvs
- 版: 5.0.0 (May 2025)
- URL: https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/en
- 強さの語の解釈の宣言: 宣言なし https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x03-What-is-the-ASVS.md
  - 確認結果: 使い方を説明する章に、強さの語を RFC 2119 で解釈するという宣言は見当たらない。ほかの章は確認していない

#### owasp-asvs/session/renew-on-authentication: 認証のたびに新しいセッショントークンを発行し、今のトークンを終了する

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: 利用者を認証したとき。再認証を含む
- 節: 7.2.4 https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x16-V7-Session-Management.md
- 引用: Verify that the application generates a new session token on user authentication, including re-authentication, and terminates the current session token. (原文を取得して照合した)
- 適用する制約:
  - session/login-cookie/renewed-value 替えた後の値は、今の値と異なる [条件、関数 renewable]。要求の一部だけを適用する。理由: ログインと新規登録で新しい値を使うことだけを扱う。値の作り方は、組み込むアプリケーションが担う。
- 確認する不変条件:
  - session/invariant/renewal-keeps-accounts ログインと新規登録で Cookie の値を替えると、新しい値は、認証したアカウントと、前の値でログイン済みだったすべてのアカウントを持つ。前の値は空になり、ほかの値は変わらない [renewalKeepsAccounts]。要求の一部だけを適用する。理由: 今の値からログイン状態を外すことを扱う。別のアカウントの引き継ぎと、新規登録を対象に含めることは、設計判断による。
- 検出する変異:
  - dropOtherAccounts: 新しい値には認証したアカウントだけを移し、ログイン済みの別のアカウントを引き継がない (不変条件 renewalKeepsAccounts)

### RFC 10017

- 識別子: rfc10017
- 版: RFC 10017
- URL: https://www.rfc-editor.org/rfc/rfc10017.html
- 強さの語の解釈の宣言: 節 2 https://www.rfc-editor.org/rfc/rfc10017.html#section-2
  - 引用: when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### rfc10017/cors/necessary-headers: ブラウザのアプリケーションに必要な CORS のヘッダーを返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: ブラウザのアプリケーションが認可サーバーかリソースサーバーを別のオリジンから呼ぶとき
- 節: 6.3.3.4 https://www.rfc-editor.org/rfc/rfc10017.html#section-6.3.3.4
- 引用: The authorization server and the resource server MUST send necessary CORS headers (defined in [Fetch]) to enable the application to make the necessary cross-origin requests. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装は Discovery と JWKS を全オリジンに許可する。参考実装はトークンエンドポイントと UserInfo を登録済みの公開 web クライアントのオリジンに許可する。生成するコードは CORS に対応しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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

### RFC 6265

- 識別子: rfc6265
- 版: RFC 6265
- URL: https://www.rfc-editor.org/rfc/rfc6265.html
- 強さの語の解釈の宣言: 節 2.1 https://www.rfc-editor.org/rfc/rfc6265.html#section-2.1
  - 引用: in this document are to be interpreted as described in [RFC2119]. (原文を取得して照合した)

#### rfc6265/session/fixation: session fixation の脆弱性を避ける

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: セッションの識別子を Cookie に保存するとき
- 節: 8.4 https://www.rfc-editor.org/rfc/rfc6265.html#section-8.4
- 引用: For example, the server SHOULD take care to avoid "session fixation" vulnerabilities. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/attacker-cookie-without-victim-login 攻撃者が知っているどの Cookie も、被害者がログインしたセッションを指さない。攻撃者自身のアカウントでのログインは数えない [attackerCookieNeverSignsInVictim]。要求の一部だけを適用する。理由: 手段の指定は無い。ログインと新規登録で値を替える手段は、設計判断による。
- 検出する変異:
  - keepCookieOnLogin: ログインと新規登録の移し先を今の値にして、Cookie の値を替えない (不変条件 attackerCookieNeverSignsInVictim)
  - keepOldSession: 古い値を空にせず、新しい値と同じログイン状態を残す (不変条件 attackerCookieNeverSignsInVictim)
  - shareBrowserIdentity: ブラウザを区別せず、ログイン状態を同じブラウザの識別子に書き込み、どの操作もリクエストの Cookie を照合せずに受け付ける (不変条件 attackerCookieNeverSignsInVictim)

### RFC 6749

- 識別子: rfc6749
- 版: RFC 6749
- URL: https://www.rfc-editor.org/rfc/rfc6749.html
- 強さの語の解釈の宣言: 節 1.9 https://www.rfc-editor.org/rfc/rfc6749.html#section-1.9
  - 引用: are to be interpreted as described in [RFC2119] (原文を取得して照合した)

#### rfc6749/access-token/confidential: アクセストークンを、通信でも保存でも秘密に保つ

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: アクセストークンを扱うとき
- 節: 10.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-10.3
- 引用: MUST be kept confidential in transit and storage (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 保存する状態に平文のアクセストークンが現れないことは、モデル検査の前の静的検査で確認し、現れたら生成を失敗させる。通信の経路はモデルに無い。
- 適用する制約:
  - session/storage/token-digest アクセストークンは、ダイジェストで識別して保存する [外部の計算、外部関数 digestToken]。要求の一部だけを適用する。理由: 保存での秘密だけを扱う。通信での秘密は、エンドポイントを https に限ることで守る。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/access-token/unguessable: アクセストークンを、偽造も推測もできない値にする

- 強さ: MUST (必須)
- 主体: OP
- 条件: アクセストークンを発行するとき
- 節: 10.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-10.3
- 引用: The authorization server MUST ensure that access tokens cannot be generated, modified, or guessed to produce valid access tokens by unauthorized parties. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: アクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。攻撃者のアクションは、知っている値だけを使い、推測は扱わない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/authorization-endpoint/empty-as-omitted: 値の無いパラメーターを、無いものとして扱う

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 値の無いパラメーターを受け取ったとき
- 節: 3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1
- 引用: Parameters sent without a value MUST be treated as if they were omitted from the request. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: response_type と scope は、空の値を無いものとして扱う (parameterError)。client_id と redirect_uri は、空の値を除いた後に値が無ければ、readDestination がリダイレクトしない失敗にする。client_id と redirect_uri を含むパラメーターの空の値を規則に渡す前に除くことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。パラメーター全体について空の値を検査する不変条件は無い。
- 適用する制約:
  - session/destination/unreadable-client client_id を1つの値として読み取れなければ、UnknownClient の画面にする [match 全体、関数 readDestination]。要求の一部だけを適用する。理由: 値の無い client_id を除いた結果が None である場合だけを扱う。値の無いパラメーターを除くのは外側の層である。
  - session/destination/unreadable-redirect-uri client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする [match 全体、関数 readDestination]。要求の一部だけを適用する。理由: 値の無い redirect_uri を除いた結果が None である場合だけを扱う。値の無いパラメーターを除くのは外側の層である。
  - session/parameter/response-type-missing response_type が無ければ、invalid_request の失敗にする [条件、関数 parameterError]。要求の一部だけを適用する。理由: response_type の空の値だけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/authorization-endpoint/parameter-once: パラメーターを2回以上含めない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: 認可エンドポイントのリクエストと応答
- 節: 3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1
- 引用: Request and response parameters MUST NOT be included more than once. (原文を取得して照合した)
- 適用する制約:
  - session/destination/unreadable-client client_id を1つの値として読み取れなければ、UnknownClient の画面にする [match 全体、関数 readDestination]。要求の一部だけを適用する。理由: client_id の重複だけを扱う。
  - session/destination/unreadable-redirect-uri client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする [match 全体、関数 readDestination]。要求の一部だけを適用する。理由: redirect_uri の重複だけを扱う。
  - session/parameter/malformed 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする [条件、関数 parameterError]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求どおりに適用する
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

#### rfc6749/authorization-response/state: リクエストの state を、応答にそのまま含める

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: 認可リクエストに state があったときの、成功と失敗の応答 (4.1.2.1 に同じ文がある)
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: REQUIRED if the "state" parameter was present in the client authorization request. The exact value received from the client. (原文を取得して照合した)
- 適用する制約:
  - session/http/state-echo 認可リクエストに state があれば、同じ値を応答に含める [分岐の腕、関数 echoedState]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない [authorizationResponseBound]。要求どおりに適用する
- 検出する変異:
  - acceptOtherAccountConsent: 表示したアカウントと異なる対象の同意を受け付ける (不変条件 authorizationResponseBound)
  - askCompletionEarly: 必要な操作が残っていても、発行の完了を求める (不変条件 authorizationResponseBound)
  - dropClientState: 認可応答に state を含めない (不変条件 authorizationResponseBound)
  - hideAccountChoices: アカウントの選択の画面に、選べるアカウントを渡さない (不変条件 authorizationResponseBound)
  - offerMismatchedAccounts: 選択の画面に、id_token_hint と異なるアカウントも出す (不変条件 authorizationResponseBound)
  - redirectUntrusted: 宛先を信頼できない失敗を、リダイレクトで返す (不変条件 authorizationResponseBound)
  - redirectWith307: 認可応答を HTTP 307 で返す (不変条件 authorizationResponseBound)
  - revealIssuedCode: 別のリクエストに発行したコードを、認可応答で返す (不変条件 authorizationResponseBound)
  - screenWith400: 操作の画面を HTTP 400 で返す (不変条件 authorizationResponseBound)
  - showLoginForCreate: 新規登録の代わりに、ログインの画面を返す (不変条件 authorizationResponseBound)
  - suggestRequiredAccount: 必須のアカウントを、候補として渡す (不変条件 authorizationResponseBound)
  - wrongResponseIssuer: 認可応答の iss に、発行者ではない URL を入れる (不変条件 authorizationResponseBound)

#### rfc6749/client-auth/public-not-relied: 公開クライアントの認証を、クライアントの識別の根拠にしない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: 公開クライアントに認証の方法を設けたとき
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3
- 引用: the authorization server MUST NOT rely on public client authentication for the purpose of identifying the client (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/public 公開クライアントは、認証情報を付けない場合だけ受け付ける [条件、関数 credentialsMatch]。要求より厳しくする。理由: 公開クライアントには認証の方法を設けず、提示された認証情報を識別の根拠にもしない。
- 確認する不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う [grantAuthenticated]。要求より厳しくする。理由: 公開クライアントには認証の方法を設けない。
- 検出する変異:
  - acceptDocumentClientCredentials: 文書で登録するクライアントが、認証情報を付けた交換も受け付ける (不変条件 grantAuthenticated)
  - ignoreAuthenticationMethod: client_secret が一致すれば、登録と異なる認証の方法も受け付ける (不変条件 grantAuthenticated)
  - ignoreClientSecret: 認証の方法だけを確認し、client_secret の値を照合しない (不変条件 grantAuthenticated)
  - skipClientAuthentication: クライアント認証の結果を確認しない (不変条件 grantAuthenticated)

#### rfc6749/client-auth/single-method: 1つのリクエストで複数の認証の方法を使わない

- 強さ: MUST NOT (必須)
- 主体: RP
- 条件: リクエストごと
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3
- 引用: The client MUST NOT use more than one authentication method in each request. (原文を取得して照合した)
- 適用する制約:
  - session/token-request/malformed 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする [条件、関数 checkTokenRequest]。要求より厳しくする。理由: クライアントの義務を、OP が2つの方法を使うリクエストを拒否することで強制する。
  - session/token-request/presented-basic Basic の client_id と client_secret は、本文に認証情報が無い場合だけ認証に使う [match 全体、関数 presentedClientOf]。要求より厳しくする。理由: 2つの方法を使うリクエストでは、どちらの認証情報も使わない。
  - session/token-request/two-methods Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする [条件、関数 usesTwoMethods]。要求より厳しくする。理由: クライアントの義務を、OP が2つの方法を使うリクエストを拒否することで強制する。
- 確認する不変条件:
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる [tokenClientRead]。要求より厳しくする。理由: クライアントの義務を、OP が2つの方法を使うリクエストを拒否することで強制する。
- 検出する変異:
  - acceptClientIdMismatch: ヘッダーと本文の client_id の食い違いを、invalid_request で拒否しない (不変条件 tokenClientRead)
  - acceptCombinedCredentials: client_secret と対応しない方法の認証情報の併用を、invalid_request で拒否しない (不変条件 tokenClientRead)
  - acceptTwoAuthMethods: Authorization ヘッダーと本文の client_secret の併用を、invalid_request で拒否しない (不変条件 tokenClientRead)
  - ignoreUnsupportedCredentials: 対応しない方法の認証情報を、認証情報が無いものとして扱う (不変条件 tokenClientRead)
  - ignoreUnusableHeader: 読み取れない Authorization ヘッダーを、ヘッダーが無いものとして扱う (不変条件 tokenClientRead)

#### rfc6749/client-id/not-alone: client_id だけではクライアント認証としない

- 強さ: MUST NOT (必須)
- 主体: 明示なし
- 条件: クライアント識別子を扱うとき
- 節: 2.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.2
- 引用: it is exposed to the resource owner and MUST NOT be used alone for client authentication (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-authenticated 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す [条件、関数 exchangeCode]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う [grantAuthenticated]。要求どおりに適用する
- 検出する変異:
  - acceptDocumentClientCredentials: 文書で登録するクライアントが、認証情報を付けた交換も受け付ける (不変条件 grantAuthenticated)
  - ignoreAuthenticationMethod: client_secret が一致すれば、登録と異なる認証の方法も受け付ける (不変条件 grantAuthenticated)
  - ignoreClientSecret: 認証の方法だけを確認し、client_secret の値を照合しない (不変条件 grantAuthenticated)
  - skipClientAuthentication: クライアント認証の結果を確認しない (不変条件 grantAuthenticated)

#### rfc6749/client-impersonation/repeated-requests: クライアントを確かめずに、繰り返しの認可リクエストを自動で処理しない

- 強さ: SHOULD NOT (推奨)
- 主体: OP
- 条件: 同じクライアントを名乗る認可リクエストが繰り返されたとき
- 節: 10.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-10.2
- 引用: The authorization server SHOULD NOT process repeated authorization requests automatically (without active resource owner interaction) without authenticating the client or relying on other measures to ensure that the repeated request comes from the original client and not an impersonator. (原文を取得して照合した)
- 適用する制約:
  - session/consent/missing 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める [条件、関数 consentMissing]。要求の一部だけを適用する。理由: 登録に対する同意を、文書で登録するクライアントのリクエストに使わない。文書で登録するクライアントと、登録済みの公開クライアントは認証しないが、同じ出どころの以前の同意があれば、画面を出さずに認可コードを返す。
- 確認する不変条件:
  - session/invariant/consent-required 必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウント、クライアント、登録内容の出どころの組の同意が記録されている [consentRequired]。要求の一部だけを適用する。理由: 登録に対する同意を、文書で登録するクライアントのリクエストに使わない。文書で登録するクライアントと、登録済みの公開クライアントは認証しないが、同じ出どころの以前の同意があれば、画面を出さずに認可コードを返す。
- 検出する変異:
  - ignoreConsentSource: 登録内容の出どころが異なる同意も、同意として使う (不変条件 consentRequired)
  - ignoreScopeConsent: openid だけに同意していれば、ほかの scope の同意を求めない (不変条件 consentRequired)
  - reuseConsentOfOtherClient: どのクライアントのリクエストでも、クライアント c1 への同意があれば同意を求めない (不変条件 consentRequired)
  - skipConsentCheck: 既存の同意が無くても同意を求めない (不変条件 consentRequired)

#### rfc6749/client-password/basic-supported: クライアントのパスワードの認証に HTTP Basic を提供する

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントのパスワードを発行したとき
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: The authorization server MUST support the HTTP Basic authentication scheme for authenticating clients that were issued a client password. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_secret_basic で認証した交換が成功できることは、到達確認 (reachBasicExchange) で確認する。checkTokenRequest は、Authorization ヘッダーから読み取った Basic の client_id と client_secret か、読み取れなかったという事実を受け取る。Authorization ヘッダーの解析と、base64、UTF-8、form-urlencoded の復号は、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、HTTP Basic の提供全体は確認していない。
- 適用する制約:
  - session/client-auth/basic client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-password/brute-force: パスワードによる認証のエンドポイントを総当たりから守る

- 強さ: MUST (必須)
- 主体: OP
- 条件: パスワードによる認証を使うエンドポイント
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: the authorization server MUST protect any endpoint utilizing it against brute force attacks (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: client_secret の形式として、43文字以上の base64url であることだけを検査する。登録にはダイジェストだけを持つため、元の値の長さも乱数で作られたことも検査できない。256ビットの乱数で足りるという根拠は、client_secret を作る側が、暗号用の乱数から256ビットで作ることを前提とする。この前提は、モデルでも確認できない。モデルに推測の確率が無いため、総当たりへの保護を確認する不変条件も無い。
- 適用する制約:
  - session/client-secret/format client_secret は43文字以上256文字以下の base64url の文字列である [型の制約、型 ClientSecret]。要求の一部だけを適用する。理由: 256ビットの乱数から作れる長さを求める。乱数で作る処理は純粋関数の外側に置く。この外側の層は未実装で、DSL から設計し直す。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-password/request-body: リクエスト本文の認証情報を受け付けてよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: クライアントのパスワードを発行したとき
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: the authorization server MAY support including the client credentials in the request-body (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/post client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求どおりに適用する
  - session/token-request/presented-body Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない [match 全体、関数 presentedClientOf]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/client-password/tls: パスワードによる認証に TLS を求める

- 強さ: MUST (必須)
- 主体: OP
- 条件: パスワードによる認証を使うリクエストを送るとき
- 節: 2.3.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-2.3.1
- 引用: The authorization server MUST require the use of TLS (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: モデルに通信の経路が無いため、TLS を求める制約も、確認する不変条件も無い。
- 適用する制約:
  - なし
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
  - session/exchange/client-id-match 交換の client_id は、コードの発行先の値と一致する [条件、関数 clientMatches]。要求の一部だけを適用する。理由: クライアント識別子への束縛だけを扱う。リダイレクト URI への束縛は redirectMatches が扱う。
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求の一部だけを適用する。理由: リダイレクト URI への束縛だけを扱う。クライアント識別子への束縛は clientMatches が扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う [stolenCodeUseless]。要求の一部だけを適用する。理由: 攻撃者が、自分の運用するクライアントとして、ほかのクライアントのコードを交換できないことだけを確認する。
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
  - documentClientTakesOtherCodes: 攻撃者が文書で登録したクライアントは、ほかのクライアントに発行されたコードも交換できる (不変条件 stolenCodeUseless)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)
  - stolenCodeOfAnotherClient: 攻撃者が、自分の運用するクライアントとして認証し、ほかのクライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutClientAuth: クライアントの認証を省き、攻撃者が選んだ code_challenge の機密クライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutVerifier: 攻撃者が盗んだコードを、code_verifier を知らなくても交換できる (不変条件 stolenCodeUseless)

#### rfc6749/code/expire-shortly: 認可コードを発行後まもなく失効させる

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 認可コードを発行したとき
- 節: 4.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2
- 引用: The authorization code MUST expire shortly after it is issued to mitigate the risk of leaks. (原文を取得して照合した)
- 適用する制約:
  - session/code/lifetime 認可コードの有効期間を、最長10分以下の2秒とする [定数、定数 codeLifetime]。要求どおりに適用する
  - session/config/code-lifetime 認可コードの有効期間は、1秒以上10分以下とする [条件、関数 codeLifetimeAllowed]。要求どおりに適用する
  - session/exchange/not-expired 有効期限を過ぎた認可コードは交換できない [条件、関数 notExpired]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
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
  - session/config/code-lifetime 認可コードの有効期間は、1秒以上10分以下とする [条件、関数 codeLifetimeAllowed]。要求より厳しくする。理由: RECOMMENDED の上限を、超えれば起動しない上限とする。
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
  - session/access-token/not-revoked 失効したアクセストークンは使えない [条件、関数 tokenActive]。要求より厳しくする。理由: SHOULD を必ず適用する。失効は、次のリクエストから効く。
  - session/code/revoke-tokens 再提示されたコードから発行したトークンを失効させる [条件、関数 revokeTokensOf]。要求の一部だけを適用する。理由: SHOULD のうち、発行先のクライアントが、出どころの変わらないコードを再提示したときだけ失効させる。発行先と異なるクライアントの提示で失効させると、攻撃者が別のクライアントのトークンを失効させられるため、適用しない。出どころが変わったコードの提示で失効させると、認証情報を持たない第三者が正規のトークンを失効させられるため、適用しない。
- 確認する不変条件:
  - session/invariant/replay-revokes-tokens 認証に成功した発行先のクライアントが再提示したコードのトークンは有効でない [replayRevokesTokens]。要求の一部だけを適用する。理由: 出どころの変わらないコードを、発行先のクライアントが認証に成功して再提示した場合だけを扱い、その場合は必ず失効させる。認証に失敗した再提示と、発行先と異なるクライアントの提示では失効させない。
- 検出する変異:
  - keepTokensOnReplay: 再提示でもトークンを失効させない (不変条件 replayRevokesTokens)

#### rfc6749/credentials/no-guessing: 認証に使う値を推測できなくする

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認証に使う値を発行するとき
- 節: 10.10 https://www.rfc-editor.org/rfc/rfc6749.html#section-10.10
- 引用: The authorization server MUST prevent attackers from guessing access tokens, authorization codes, refresh tokens, resource owner passwords, and client credentials. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 認可コードとアクセストークンと client_secret の推測は、秘密の値の形式の下限で防ぐ。利用者のパスワードの推測は、参考実装がパスワードの試行回数を制限して防ぐ。試行回数の制限は生成物の外側の処理であり、モデルには含まれない。モデルに推測の確率も無いため、確認する不変条件は無い。
- 適用する制約:
  - session/access-token/format アクセストークンは、256ビットの値を base64url で表した43文字である [型の制約、型 AccessToken]。要求の一部だけを適用する。理由: 256ビットの乱数を表せる長さと文字集合だけを扱う。乱数で作る処理は純粋関数の外側に置く。この外側の層は未実装で、DSL から設計し直す。
  - session/authorization-code/format 認可コードは、256ビットの値を base64url で表した43文字である [型の制約、型 AuthorizationCode]。要求の一部だけを適用する。理由: 256ビットの乱数を表せる長さと文字集合だけを扱う。乱数で作る処理は純粋関数の外側に置く。この外側の層は未実装で、DSL から設計し直す。
  - session/browser-secret/format ブラウザを識別する Cookie の値は、256ビットの値を base64url で表した43文字である [型の制約、型 BrowserSecret]。要求の一部だけを適用する。理由: 256ビットの乱数を表せる長さと文字集合だけを扱う。乱数で作る処理は純粋関数の外側に置く。この外側の層は未実装で、DSL から設計し直す。
  - session/request-secret/format 認可リクエストごとの Cookie の値は、256ビットの値を base64url で表した43文字である [型の制約、型 RequestSecret]。要求の一部だけを適用する。理由: 256ビットの乱数を表せる長さと文字集合だけを扱う。乱数で作る処理は純粋関数の外側に置く。この外側の層は未実装で、DSL から設計し直す。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/credentials/probability: 生成した値を推測できる確率を 2^(-128) 以下にする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 利用者が扱わない値を生成するとき
- 節: 10.10 https://www.rfc-editor.org/rfc/rfc6749.html#section-10.10
- 引用: MUST be less than or equal to 2^(-128) and SHOULD be less than or equal to 2^(-160) (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 認可コードとアクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。モデルに確率が無いため、制約も不変条件も無い。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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
- 適用する制約:
  - session/error-code/format エラーコードは1文字以上64文字以下の ASCII の文字列である [型の制約、型 ErrorCode]。要求どおりに適用する
  - session/http/authorization-error-code 認可応答の error は、規格が定める1つのコードとする [match 全体、関数 errorCodeOf]。要求どおりに適用する
  - session/http/redirect-error リダイレクトで返すと決めた失敗は、エラーを redirect_uri へ返す [分岐の腕、関数 failureResponse]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない [authorizationResponseBound]。要求どおりに適用する
- 検出する変異:
  - acceptOtherAccountConsent: 表示したアカウントと異なる対象の同意を受け付ける (不変条件 authorizationResponseBound)
  - askCompletionEarly: 必要な操作が残っていても、発行の完了を求める (不変条件 authorizationResponseBound)
  - dropClientState: 認可応答に state を含めない (不変条件 authorizationResponseBound)
  - hideAccountChoices: アカウントの選択の画面に、選べるアカウントを渡さない (不変条件 authorizationResponseBound)
  - offerMismatchedAccounts: 選択の画面に、id_token_hint と異なるアカウントも出す (不変条件 authorizationResponseBound)
  - redirectUntrusted: 宛先を信頼できない失敗を、リダイレクトで返す (不変条件 authorizationResponseBound)
  - redirectWith307: 認可応答を HTTP 307 で返す (不変条件 authorizationResponseBound)
  - revealIssuedCode: 別のリクエストに発行したコードを、認可応答で返す (不変条件 authorizationResponseBound)
  - screenWith400: 操作の画面を HTTP 400 で返す (不変条件 authorizationResponseBound)
  - showLoginForCreate: 新規登録の代わりに、ログインの画面を返す (不変条件 authorizationResponseBound)
  - suggestRequiredAccount: 必須のアカウントを、候補として渡す (不変条件 authorizationResponseBound)
  - wrongResponseIssuer: 認可応答の iss に、発行者ではない URL を入れる (不変条件 authorizationResponseBound)

#### rfc6749/error-response/invalid-request: invalid_request の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_request の定義
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: The request is missing a required parameter, includes an invalid parameter value, (原文を取得して照合した)
- 適用する制約:
  - session/parameter/malformed 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする [条件、関数 parameterError]。要求の一部だけを適用する。理由: invalid_request の定義のうち、不正な値と、パラメーターの重複だけを扱う。
  - session/parameter/response-type-missing response_type が無ければ、invalid_request の失敗にする [条件、関数 parameterError]。要求の一部だけを適用する。理由: invalid_request の定義のうち、必須のパラメーターの欠落だけを扱う。
  - session/start/pkce-missing PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする [条件、関数 startRequest]。要求の一部だけを適用する。理由: invalid_request の定義のうち、必須のパラメーターの欠落だけを扱う。
  - session/start/prompt-rejected prompt を分解できなければ、invalid_request の失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: invalid_request の定義のうち、不正なパラメーターの値だけを扱う。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/error-response/invalid-scope: invalid_scope の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_scope の定義
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: The requested scope is invalid, unknown, or malformed. (原文を取得して照合した)
- 適用する制約:
  - session/http/authorization-error-code 認可応答の error は、規格が定める1つのコードとする [match 全体、関数 errorCodeOf]。要求どおりに適用する
  - session/parameter/scope-openid scope に openid が無ければ、invalid_scope の失敗にする [条件、関数 parameterError]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求どおりに適用する
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

#### rfc6749/error-response/unsupported-response-type: unsupported_response_type の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: unsupported_response_type の定義
- 節: 4.1.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2.1
- 引用: The authorization server does not support obtaining an authorization code using this method. (原文を取得して照合した)
- 適用する制約:
  - session/http/authorization-error-code 認可応答の error は、規格が定める1つのコードとする [match 全体、関数 errorCodeOf]。要求どおりに適用する
  - session/parameter/response-type-code response_type が code でなければ、unsupported_response_type の失敗にする [条件、関数 parameterError]。要求どおりに適用する
  - session/support/response-types 対応する response_type を code だけとする [定数、定数 supportedResponseTypes]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求どおりに適用する
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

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
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する [定数、定数 registeredClients]。要求より厳しくする。理由: 登録を求める対象を公開クライアントなどに絞らず、すべてのクライアントに redirect_uri の登録を求める。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う [invalidDestinationNotRedirected]。要求より厳しくする。理由: 登録を求める対象をすべてのクライアントにする。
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
- 適用しない。理由: SHOULD で OP が主体だが、TLS を使えないときの警告は、画面の表示であり、ヘッドレスなモデルの範囲外である。redirect_uri は、web クライアントには https だけを許す。ネイティブクライアントには、https のほか、http のループバックと独自スキームも許し、この2つは TLS を使わない。いずれの場合も警告は出さない。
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
  - session/destination/known-client client_id が登録済みでなく、文書でも登録できなければ、リダイレクトしない [条件、関数 discoveredRegistrationOf]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、重複と、形式が不正な場合は、readDestination が扱う。
  - session/destination/registered-uri redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない [条件、関数 checkDestination]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、重複と、形式が不正な場合は、readDestination が扱う。
  - session/destination/unreadable-client client_id を1つの値として読み取れなければ、UnknownClient の画面にする [match 全体、関数 readDestination]。要求の一部だけを適用する。理由: client_id が欠落するか、形式が不正な場合だけを扱う。登録の有無は registrationOf が扱う。
  - session/destination/unreadable-redirect-uri client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする [match 全体、関数 readDestination]。要求の一部だけを適用する。理由: redirect_uri が欠落するか、形式が不正な場合だけを扱う。登録値との一致は checkDestination が扱う。
  - session/http/no-redirect 宛先を信頼できない失敗は、リダイレクトせずに返す [分岐の腕、関数 failureResponse]。要求どおりに適用する
  - session/start/destination-rejected 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする [分岐の腕、関数 startRequest]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、重複と、形式が不正な場合は、readDestination が扱う。
- 確認する不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない [authorizationResponseBound]。要求どおりに適用する
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う [invalidDestinationNotRedirected]。要求の一部だけを適用する。理由: client_id と redirect_uri が登録値と一致しない場合だけを扱う。欠落と、形式が不正な場合は、入力に含まれない。
- 検出する変異:
  - acceptOtherAccountConsent: 表示したアカウントと異なる対象の同意を受け付ける (不変条件 authorizationResponseBound)
  - askCompletionEarly: 必要な操作が残っていても、発行の完了を求める (不変条件 authorizationResponseBound)
  - dropClientState: 認可応答に state を含めない (不変条件 authorizationResponseBound)
  - hideAccountChoices: アカウントの選択の画面に、選べるアカウントを渡さない (不変条件 authorizationResponseBound)
  - looseRedirectMatch: redirect_uri が登録値と異なっていても受理する (不変条件 invalidDestinationNotRedirected)
  - offerMismatchedAccounts: 選択の画面に、id_token_hint と異なるアカウントも出す (不変条件 authorizationResponseBound)
  - redirectUntrusted: 宛先を信頼できない失敗を、リダイレクトで返す (不変条件 authorizationResponseBound)
  - redirectWith307: 認可応答を HTTP 307 で返す (不変条件 authorizationResponseBound)
  - revealIssuedCode: 別のリクエストに発行したコードを、認可応答で返す (不変条件 authorizationResponseBound)
  - screenWith400: 操作の画面を HTTP 400 で返す (不変条件 authorizationResponseBound)
  - showLoginForCreate: 新規登録の代わりに、ログインの画面を返す (不変条件 authorizationResponseBound)
  - suggestRequiredAccount: 必須のアカウントを、候補として渡す (不変条件 authorizationResponseBound)
  - wrongResponseIssuer: 認可応答の iss に、発行者ではない URL を入れる (不変条件 authorizationResponseBound)

#### rfc6749/redirect-uri/query-retained: redirect_uri にあるクエリを残して、応答のパラメーターを加える

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: redirect_uri がクエリを含むとき
- 節: 3.1.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.2
- 引用: which MUST be retained when adding additional query parameters. (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 規則は、登録と一致した redirect_uri をそのまま宛先として返す。応答のパラメーターをクエリに加える処理は HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/response-type/missing-or-unknown: response_type が無いか理解できなければエラー応答を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: response_type が無いか理解できないとき
- 節: 3.1.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.1.1
- 引用: If an authorization request is missing the "response_type" parameter, or if the response type is not understood, the authorization server MUST return an error response as described in Section 4.1.2.1. (原文を取得して照合した)
- 適用する制約:
  - session/parameter/response-type-code response_type が code でなければ、unsupported_response_type の失敗にする [条件、関数 parameterError]。要求の一部だけを適用する。理由: response_type を理解できない場合だけを扱う。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
  - session/parameter/response-type-missing response_type が無ければ、invalid_request の失敗にする [条件、関数 parameterError]。要求の一部だけを適用する。理由: response_type が無い場合だけを扱う。利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

#### rfc6749/scope/client-identity: 要求された scope の扱いを決めるときに、クライアントの身元を考慮する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: アクセストークンを発行するとき
- 節: 10.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-10.3
- 引用: The authorization server SHOULD take the client identity into account when choosing how to honor the requested scope and MAY issue an access token with less rights than requested. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/scopes 文書で登録するクライアントに許可する scope は openid だけとし、文書の scope の値は使わない [定数、定数 documentClientScopes]。要求どおりに適用する
  - session/start/registered-scope 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く [条件、関数 startRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/scopes-within-registration 認可リクエスト、認可コード、アクセストークンの scope は、クライアントの登録内容に含まれる [scopesWithinRegistration]。要求どおりに適用する
- 検出する変異:
  - ignoreClientScopes: クライアントの登録内容に無い scope も与える (不変条件 scopesWithinRegistration)

#### rfc6749/scope/may-ignore: 認可サーバーの方針に基づいて、要求された scope の一部か全部を無視してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: クライアントが scope を要求するとき
- 節: 3.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.3
- 引用: The authorization server MAY fully or partially ignore the scope requested by the client, based on the authorization server policy or the resource owner's instructions. (原文を取得して照合した)
- 適用する制約:
  - session/start/registered-scope 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く [条件、関数 startRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/scopes-within-registration 認可リクエスト、認可コード、アクセストークンの scope は、クライアントの登録内容に含まれる [scopesWithinRegistration]。要求どおりに適用する
- 検出する変異:
  - ignoreClientScopes: クライアントの登録内容に無い scope も与える (不変条件 scopesWithinRegistration)

#### rfc6749/token-endpoint/client-authenticate: 機密クライアントなどはトークンエンドポイントで認証する

- 強さ: MUST (必須)
- 主体: RP
- 条件: 機密クライアント、またはクライアント認証情報を発行されたクライアントが、トークンエンドポイントへリクエストするとき
- 節: 3.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.2.1
- 引用: Confidential clients or other clients issued client credentials MUST authenticate with the authorization server as (原文を取得して照合した)
- 適用しない。理由: クライアントが主体で、OP の動作ではない。OP が認証を求めることは、rfc6749/token-request/require-client-auth で扱う。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-endpoint/unauthenticated-client-id: 認証しないクライアントは client_id を送る

- 強さ: MUST (必須)
- 主体: RP
- 条件: authorization_code のトークンリクエストで、クライアントが認証しないとき
- 節: 3.2.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-3.2.1
- 引用: unauthenticated client MUST send its "client_id" to prevent itself (原文を取得して照合した)
- 適用しない。理由: RP が主体である。モデルの交換は client_id を必ず持つ。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-error/invalid-client: invalid_client の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_client の定義
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: Client authentication failed (e.g., unknown client, no client authentication included, or unsupported authentication method). (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/basic client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: 認証に失敗したことの判定だけを扱う。invalid_client を返すのは exchangeCode である。
  - session/client-auth/document-client 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする [条件、関数 discoveredClientAuthenticated]。要求の一部だけを適用する。理由: 認証に失敗したことの判定だけを扱う。invalid_client を返すのは exchangeCode である。
  - session/client-auth/known-client 登録済みのクライアントは、文書で登録できる client_id でも、登録内容で認証する [条件、関数 clientAuthenticated]。要求の一部だけを適用する。理由: 認証に失敗したことの判定だけを扱う。invalid_client を返すのは exchangeCode である。
  - session/client-auth/post client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: 認証に失敗したことの判定だけを扱う。invalid_client を返すのは exchangeCode である。
  - session/exchange/client-authenticated 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す [条件、関数 exchangeCode]。要求どおりに適用する
  - session/http/exchange-error 認証の失敗は invalid_client とし、無効なコードと使用済みのコードは区別せず invalid_grant とする [match 全体、関数 tokenErrorOf]。要求どおりに適用する
  - session/token-request/client-authenticated クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする [条件、関数 checkTokenRequest]。要求どおりに適用する
  - session/token-request/client-missing 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする [分岐の腕、関数 checkTokenRequest]。要求どおりに適用する
  - session/token-request/presented-body Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない [match 全体、関数 presentedClientOf]。要求どおりに適用する
  - session/token-request/presented-header Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない [match 全体、関数 presentedClientOf]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる [tokenClientRead]。要求どおりに適用する
  - session/invariant/token-request-checked コードを調べるのは、形式が正しく、grant_type が authorization_code で、クライアントを認証でき、code と redirect_uri があるトークンリクエストだけである。認証の失敗は、ほかの誤りが無ければ invalid_client になる [tokenRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptAnyGrantType: authorization_code 以外の grant_type を受け付ける (不変条件 tokenRequestChecked)
  - acceptClientIdMismatch: ヘッダーと本文の client_id の食い違いを、invalid_request で拒否しない (不変条件 tokenClientRead)
  - acceptCombinedCredentials: client_secret と対応しない方法の認証情報の併用を、invalid_request で拒否しない (不変条件 tokenClientRead)
  - acceptTwoAuthMethods: Authorization ヘッダーと本文の client_secret の併用を、invalid_request で拒否しない (不変条件 tokenClientRead)
  - ignoreUnsupportedCredentials: 対応しない方法の認証情報を、認証情報が無いものとして扱う (不変条件 tokenClientRead)
  - ignoreUnusableHeader: 読み取れない Authorization ヘッダーを、ヘッダーが無いものとして扱う (不変条件 tokenClientRead)
  - skipTokenClientAuth: トークンリクエストの検証で、クライアントを認証しない (不変条件 tokenRequestChecked)

#### rfc6749/token-error/invalid-client-401-may: invalid_client で HTTP 401 を返してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: invalid_client のとき
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: The authorization server MAY return an HTTP 401 (Unauthorized) status code to indicate (原文を取得して照合した)
- 適用する制約:
  - session/http/token-error トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す [match 全体、関数 tokenErrorResponse]。要求どおりに適用する
  - session/http/unauthorized-status クライアントの認証の失敗には HTTP 401 を使う [定数、定数 unauthorizedStatus]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### rfc6749/token-error/invalid-client-401-must: Authorization ヘッダーで認証を試みたクライアントに HTTP 401 を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: invalid_client で、クライアントが Authorization リクエストヘッダーフィールドで認証を試みたとき
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: the authorization server MUST respond with an HTTP 401 (Unauthorized) status code (原文を取得して照合した)
- 適用する制約:
  - session/http/token-error トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す [match 全体、関数 tokenErrorResponse]。要求どおりに適用する
  - session/http/unauthorized-status クライアントの認証の失敗には HTTP 401 を使う [定数、定数 unauthorizedStatus]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### rfc6749/token-error/invalid-client-challenge: Authorization ヘッダーで認証を試みたクライアントに、使った方式に合う WWW-Authenticate を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: invalid_client で、クライアントが Authorization リクエストヘッダーフィールドで認証を試みたとき
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: the authorization server MUST respond with an HTTP 401 (Unauthorized) status code and include the "WWW-Authenticate" response header field matching the authentication scheme used by the client. (原文を取得して照合した)
- 適用する制約:
  - session/http/client-challenge 401 の応答に、Basic の WWW-Authenticate を付ける [定数、定数 clientChallenge]。要求の一部だけを適用する。理由: クライアントが Basic で認証を試みた場合だけを満たす。ほかの方式で試みた場合も、saniwa が対応する Basic の WWW-Authenticate を返す。
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求の一部だけを適用する。理由: クライアントが Basic で認証を試みた場合だけを満たす。ほかの方式で試みた場合も、saniwa が対応する Basic の WWW-Authenticate を返す。
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### rfc6749/token-error/invalid-grant: invalid_grant の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_grant の定義
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: is invalid, expired, revoked, does not match the redirection URI used in the authorization request, (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match 交換の client_id は、コードの発行先の値と一致する [条件、関数 clientMatches]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
  - session/exchange/not-expired 有効期限を過ぎた認可コードは交換できない [条件、関数 notExpired]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
  - session/exchange/registration-source 認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する [条件、関数 codeSourceMatches]。要求の一部だけを適用する。理由: invalid_grant を返す場合のうち、この不一致だけを扱う。コードが無効な場合と失効済みの場合は扱わない。
  - session/http/exchange-error 認証の失敗は invalid_client とし、無効なコードと使用済みのコードは区別せず invalid_grant とする [match 全体、関数 tokenErrorOf]。要求どおりに適用する
  - session/http/unknown-code 存在しないコードは、無効なコードと同じ invalid_grant とする [分岐の腕、関数 tokenErrorOf]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6749/token-error/invalid-request: トークンエンドポイントの invalid_request の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: invalid_request の定義
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: repeats a parameter, includes multiple credentials, utilizes more than one mechanism for authenticating the client, or is otherwise malformed. (原文を取得して照合した)
- 適用する制約:
  - session/token-request/code-missing code が無ければ、invalid_request の失敗にする [match 全体、関数 checkTokenRequest]。要求どおりに適用する
  - session/token-request/malformed 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする [条件、関数 checkTokenRequest]。要求どおりに適用する
  - session/token-request/redirect-uri-missing redirect_uri が無ければ、invalid_request の失敗にする [match 全体、関数 checkTokenRequest]。要求どおりに適用する
  - session/token-request/two-methods Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする [条件、関数 usesTwoMethods]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる [tokenClientRead]。要求どおりに適用する
  - session/invariant/token-request-checked コードを調べるのは、形式が正しく、grant_type が authorization_code で、クライアントを認証でき、code と redirect_uri があるトークンリクエストだけである。認証の失敗は、ほかの誤りが無ければ invalid_client になる [tokenRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptAnyGrantType: authorization_code 以外の grant_type を受け付ける (不変条件 tokenRequestChecked)
  - acceptClientIdMismatch: ヘッダーと本文の client_id の食い違いを、invalid_request で拒否しない (不変条件 tokenClientRead)
  - acceptCombinedCredentials: client_secret と対応しない方法の認証情報の併用を、invalid_request で拒否しない (不変条件 tokenClientRead)
  - acceptTwoAuthMethods: Authorization ヘッダーと本文の client_secret の併用を、invalid_request で拒否しない (不変条件 tokenClientRead)
  - ignoreUnsupportedCredentials: 対応しない方法の認証情報を、認証情報が無いものとして扱う (不変条件 tokenClientRead)
  - ignoreUnusableHeader: 読み取れない Authorization ヘッダーを、ヘッダーが無いものとして扱う (不変条件 tokenClientRead)
  - skipTokenClientAuth: トークンリクエストの検証で、クライアントを認証しない (不変条件 tokenRequestChecked)

#### rfc6749/token-error/status: トークンエンドポイントのエラーを HTTP 400 で返す

- 強さ: 語なし (記述)
- 主体: OP
- 条件: トークンエンドポイントのエラー応答
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: The authorization server responds with an HTTP 400 (Bad Request) status code (unless specified otherwise) (原文を取得して照合した)
- 適用する制約:
  - session/http/bad-request-status リダイレクトできない認可リクエストと、トークンエンドポイントのエラーには HTTP 400 を使う [定数、定数 badRequestStatus]。要求どおりに適用する
  - session/http/token-error トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す [match 全体、関数 tokenErrorResponse]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### rfc6749/token-error/unsupported-grant-type: unsupported_grant_type の定義

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: unsupported_grant_type の定義
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.2
- 引用: The authorization grant type is not supported by the authorization server. (原文を取得して照合した)
- 適用する制約:
  - session/support/grant-types 対応する grant_type を authorization_code だけとする [定数、定数 supportedGrantTypes]。要求どおりに適用する
  - session/token-request/grant-type 対応しない grant_type は、unsupported_grant_type の失敗にする [条件、関数 checkTokenRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-request-checked コードを調べるのは、形式が正しく、grant_type が authorization_code で、クライアントを認証でき、code と redirect_uri があるトークンリクエストだけである。認証の失敗は、ほかの誤りが無ければ invalid_client になる [tokenRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptAnyGrantType: authorization_code 以外の grant_type を受け付ける (不変条件 tokenRequestChecked)
  - skipTokenClientAuth: トークンリクエストの検証で、クライアントを認証しない (不変条件 tokenRequestChecked)

#### rfc6749/token-request/authenticate-client: クライアント認証が含まれていれば認証する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: クライアント認証が含まれているとき。リスト項目 (2 つ目)
- 強さが掛かる元の文 (saniwa の読み): rfc6749/token-request/lead-in。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The authorization server MUST:
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: authenticate the client if client authentication is included, (原文を取得して照合した)
- 適用する制約:
  - session/client-auth/basic client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: client_secret_basic を登録したクライアントだけを扱う。
  - session/client-auth/post client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける [条件、関数 credentialsMatch]。要求の一部だけを適用する。理由: client_secret_post を登録したクライアントだけを扱う。
  - session/exchange/client-authenticated 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す [条件、関数 exchangeCode]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う [grantAuthenticated]。要求どおりに適用する
- 検出する変異:
  - acceptDocumentClientCredentials: 文書で登録するクライアントが、認証情報を付けた交換も受け付ける (不変条件 grantAuthenticated)
  - ignoreAuthenticationMethod: client_secret が一致すれば、登録と異なる認証の方法も受け付ける (不変条件 grantAuthenticated)
  - ignoreClientSecret: 認証の方法だけを確認し、client_secret の値を照合しない (不変条件 grantAuthenticated)
  - skipClientAuthentication: クライアント認証の結果を確認しない (不変条件 grantAuthenticated)

#### rfc6749/token-request/client-id-match: コードの発行先の client_id を確認する

- 強さ: 語なし (必須)
- 主体: OP
- 条件: アクセストークンリクエストを受け取ったとき。リスト項目
- 強さが掛かる元の文 (saniwa の読み): rfc6749/token-request/lead-in。元の文の語: MUST。この項目自体の語: 語なし
  - 元の文の引用: The authorization server MUST:
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: ensure that the authorization code was issued to the authenticated confidential client, or if the client is public, ensure that the code was issued to "client_id" in the request (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-id-match 交換の client_id は、コードの発行先の値と一致する [条件、関数 clientMatches]。要求の一部だけを適用する。理由: コードが発行された client_id との一致だけを扱う。その client_id のクライアントを認証することは clientAuthenticated が扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: コードが発行された client_id との一致だけを扱う。クライアント認証は grantAuthenticated が確認する。
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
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
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
  - allowCodeReuse: 使用済みコードの再提示を拒否しない (不変条件 singleExchange)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc6749/token-request/grant-type: grant_type を authorization_code とする

- 強さ: REQUIRED (必須)
- 主体: RP
- 条件: 認可コードの交換
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.3
- 引用: REQUIRED. Value MUST be set to "authorization_code". (原文を取得して照合した)
- 適用しない。理由: RP が主体である。authorization_code 以外の grant_type は、checkTokenRequest が unsupported_grant_type で拒否する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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
  - session/exchange/redirect-uri-match 交換の redirect_uri は、認可リクエストの値と一致する [条件、関数 redirectMatches]。要求の一部だけを適用する。理由: 値の一致だけを扱う。欠落は checkTokenRequest が扱う。
  - session/token-request/redirect-uri-missing redirect_uri が無ければ、invalid_request の失敗にする [match 全体、関数 checkTokenRequest]。要求の一部だけを適用する。理由: 欠落だけを扱う。値の一致は redirectMatches が扱う。
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: 値の一致だけを扱う。欠落は checkTokenRequest が扱う。
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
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
  - session/exchange/client-authenticated 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す [条件、関数 exchangeCode]。要求どおりに適用する
  - session/token-request/client-authenticated クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする [条件、関数 checkTokenRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う [grantAuthenticated]。要求どおりに適用する
  - session/invariant/token-request-checked コードを調べるのは、形式が正しく、grant_type が authorization_code で、クライアントを認証でき、code と redirect_uri があるトークンリクエストだけである。認証の失敗は、ほかの誤りが無ければ invalid_client になる [tokenRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptAnyGrantType: authorization_code 以外の grant_type を受け付ける (不変条件 tokenRequestChecked)
  - acceptDocumentClientCredentials: 文書で登録するクライアントが、認証情報を付けた交換も受け付ける (不変条件 grantAuthenticated)
  - ignoreAuthenticationMethod: client_secret が一致すれば、登録と異なる認証の方法も受け付ける (不変条件 grantAuthenticated)
  - ignoreClientSecret: 認証の方法だけを確認し、client_secret の値を照合しない (不変条件 grantAuthenticated)
  - skipClientAuthentication: クライアント認証の結果を確認しない (不変条件 grantAuthenticated)
  - skipTokenClientAuth: トークンリクエストの検証で、クライアントを認証しない (不変条件 tokenRequestChecked)

#### rfc6749/token-response/expires-in: アクセストークンの有効期間を知らせる

- 強さ: RECOMMENDED (推奨)
- 主体: 明示なし
- 条件: 成功したトークン応答
- 節: 5.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1
- 引用: RECOMMENDED. The lifetime in seconds of the access token. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求より厳しくする。理由: RECOMMENDED を必ず適用する。
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### rfc6749/token-response/no-store: 秘密を含む応答に Cache-Control と Pragma を付ける

- 強さ: MUST (必須)
- 主体: OP
- 条件: トークン、認証情報、秘密の情報を含む応答
- 節: 5.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1
- 引用: The authorization server MUST include the HTTP "Cache-Control" response header field [RFC2616] with a value of "no-store" in any response containing tokens, credentials, or other sensitive information, as well as the "Pragma" response header field [RFC2616] with a value of "no-cache". (原文を取得して照合した)
- 適用する制約:
  - session/http/no-cache トークンエンドポイントの応答に、HTTP/1.0 のためのキャッシュの禁止も付ける [定数、定数 noCache]。要求どおりに適用する
  - session/http/no-store トークンエンドポイントの応答をキャッシュさせない [定数、定数 noStore]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### rfc6749/token-response/scope: 要求と異なる scope を与えたら、応答の scope で知らせる

- 強さ: REQUIRED (必須)
- 主体: 明示なし
- 条件: 成功したトークン応答
- 節: 5.1 https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1
- 引用: OPTIONAL, if identical to the scope requested by the client; otherwise, REQUIRED. (原文を取得して照合した)
- 適用する制約:
  - session/token-response/scope トークン応答の scope は、与えた scope の値をすべて含み、ほかの値を含まない [条件、関数 grantedScope]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

### RFC 6750

- 識別子: rfc6750
- 版: RFC 6750
- URL: https://www.rfc-editor.org/rfc/rfc6750.html
- 強さの語の解釈の宣言: 節 1.1 https://www.rfc-editor.org/rfc/rfc6750.html#section-1.1
  - 引用: in this document are to be interpreted as described in (原文を取得して照合した)

#### rfc6750/challenge/error: アクセストークンの認証に失敗したら error を含める

- 強さ: SHOULD (推奨)
- 主体: その他
- 条件: アクセストークンを含むリクエストの認証に失敗したとき
- 節: 3 https://www.rfc-editor.org/rfc/rfc6750.html#section-3
- 引用: If the protected resource request included an access token and failed authentication, the resource server SHOULD include the "error" attribute (原文を取得して照合した)
- 適用する制約:
  - session/bearer/error-response 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない [match 全体、関数 bearerErrorResponse]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す [bearerRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptQueryToken: 2つ以上の方法や URL で送られたアクセストークンも受け付ける (不変条件 bearerRequestChecked)

#### rfc6750/challenge/include: 認証できないリクエストに WWW-Authenticate を返す

- 強さ: MUST (必須)
- 主体: その他
- 条件: 認証情報が無いか、アクセストークンが利用を許さないとき
- 節: 3 https://www.rfc-editor.org/rfc/rfc6750.html#section-3
- 引用: the resource server MUST include the HTTP "WWW-Authenticate" response header field (原文を取得して照合した)
- 適用する制約:
  - session/bearer/error-response 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない [match 全体、関数 bearerErrorResponse]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す [bearerRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptQueryToken: 2つ以上の方法や URL で送られたアクセストークンも受け付ける (不変条件 bearerRequestChecked)

#### rfc6750/challenge/scheme: WWW-Authenticate の方式を Bearer とする

- 強さ: MUST (必須)
- 主体: その他
- 条件: WWW-Authenticate を返すとき
- 節: 3 https://www.rfc-editor.org/rfc/rfc6750.html#section-3
- 引用: All challenges defined by this specification MUST use the auth-scheme value "Bearer". (原文を取得して照合した)
- 適用する制約:
  - session/bearer/error-response 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない [match 全体、関数 bearerErrorResponse]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す [bearerRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptQueryToken: 2つ以上の方法や URL で送られたアクセストークンも受け付ける (不変条件 bearerRequestChecked)

#### rfc6750/error/invalid-request: 形式の誤りに invalid_request と HTTP 400 を返す

- 強さ: SHOULD (推奨)
- 主体: その他
- 条件: リクエストの形式が正しくないとき
- 節: 3.1 https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1
- 引用: uses more than one method for including an access token, or is otherwise malformed. The resource server SHOULD respond with the HTTP 400 (Bad Request) status code. (原文を取得して照合した)
- 適用する制約:
  - session/bearer/error-response 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない [match 全体、関数 bearerErrorResponse]。要求どおりに適用する
  - session/bearer/malformed 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする [条件、関数 checkBearerRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す [bearerRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptQueryToken: 2つ以上の方法や URL で送られたアクセストークンも受け付ける (不変条件 bearerRequestChecked)

#### rfc6750/error/invalid-token: 使えないアクセストークンに invalid_token と HTTP 401 を返す

- 強さ: SHOULD (推奨)
- 主体: その他
- 条件: アクセストークンが期限切れ、失効済み、形式の誤りのいずれかのとき
- 節: 3.1 https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1
- 引用: The access token provided is expired, revoked, malformed, or invalid for other reasons. The resource SHOULD respond with the HTTP 401 (Unauthorized) status code. (原文を取得して照合した)
- 適用する制約:
  - session/access-token/not-expired 有効期限を過ぎたアクセストークンは使えない [条件、関数 tokenFresh]。要求の一部だけを適用する。理由: 期限切れだけを扱う。失効は tokenActive が扱う。
  - session/access-token/not-revoked 失効したアクセストークンは使えない [条件、関数 tokenActive]。要求の一部だけを適用する。理由: 失効だけを扱う。期限は tokenFresh が扱う。
  - session/bearer/error-response 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない [match 全体、関数 bearerErrorResponse]。要求どおりに適用する
  - session/bearer/unreadable 形式に合わないアクセストークンは、invalid_token の失敗にする [分岐の腕、関数 checkBearerRequest]。要求の一部だけを適用する。理由: 形式の誤りだけを扱う。
  - session/user-info/unknown-account 利用者がいなくなったアクセストークンは、使えないトークンと同じ invalid_token とする [分岐の腕、関数 userInfo]。要求の一部だけを適用する。理由: 利用者がいないトークンだけを扱う。
  - session/user-info/unknown-token 発行していないアクセストークンは、使えないトークンと同じ invalid_token とする [分岐の腕、関数 userInfo]。要求の一部だけを適用する。理由: 発行していない値だけを扱う。
- 確認する不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す [bearerRequestChecked]。要求どおりに適用する
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - acceptQueryToken: 2つ以上の方法や URL で送られたアクセストークンも受け付ける (不変条件 bearerRequestChecked)
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### rfc6750/error/no-information: 認証情報が無ければエラーコードを返さない

- 強さ: SHOULD NOT (推奨)
- 主体: その他
- 条件: リクエストに認証情報が無いとき
- 節: 3.1 https://www.rfc-editor.org/rfc/rfc6750.html#section-3.1
- 引用: the resource server SHOULD NOT include an error code or other error information (原文を取得して照合した)
- 適用する制約:
  - session/bearer/error-response 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない [match 全体、関数 bearerErrorResponse]。要求どおりに適用する
  - session/bearer/missing アクセストークンが無ければ、認証されていないリクエストとして扱う [分岐の腕、関数 checkBearerRequest]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す [bearerRequestChecked]。要求どおりに適用する
- 検出する変異:
  - acceptQueryToken: 2つ以上の方法や URL で送られたアクセストークンも受け付ける (不変条件 bearerRequestChecked)

#### rfc6750/request/form-body: 本文の access_token を受け付けてよい

- 強さ: MAY (任意)
- 主体: その他
- 条件: 本文が application/x-www-form-urlencoded のとき
- 節: 2.2 https://www.rfc-editor.org/rfc/rfc6750.html#section-2.2
- 引用: Resource servers MAY support this method. (原文を取得して照合した)
- 適用しない。理由: MAY で RP が主体である。OP は、POST の本文のアクセストークンも受け付ける。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6750/request/header: Authorization ヘッダーのアクセストークンを受け付ける

- 強さ: MUST (必須)
- 主体: その他
- 条件: アクセストークンを受け取るとき
- 節: 2.1 https://www.rfc-editor.org/rfc/rfc6750.html#section-2.1
- 引用: Resource servers MUST support this method. (原文を取得して照合した)
- 適用しない。理由: RP が主体である。OP は、Authorization ヘッダーのアクセストークンを受け付ける。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6750/request/one-method: アクセストークンを送る方法を1つに限る

- 強さ: MUST NOT (必須)
- 主体: RP
- 条件: アクセストークンを送るとき
- 節: 2 https://www.rfc-editor.org/rfc/rfc6750.html#section-2
- 引用: Clients MUST NOT use more than one method to transmit the token in each request. (原文を取得して照合した)
- 適用する制約:
  - session/bearer/malformed 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする [条件、関数 checkBearerRequest]。要求より厳しくする。理由: クライアントの義務を、拒否することで強制する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6750/token/lifetime-limited: アクセストークンの有効期間を限る

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: アクセストークンを発行するとき
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6750.html#section-5.2
- 引用: the lifetime of the token MUST be limited (原文を取得して照合した)
- 適用する制約:
  - session/access-token/lifetime アクセストークンの有効期間を、1時間以下の1秒とする [定数、定数 accessTokenLifetime]。要求どおりに適用する
  - session/access-token/not-expired 有効期限を過ぎたアクセストークンは使えない [条件、関数 tokenFresh]。要求どおりに適用する
  - session/config/access-token-lifetime アクセストークンの有効期間は、1秒以上1時間以下とする [条件、関数 accessTokenLifetimeAllowed]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### rfc6750/token/no-url: アクセストークンを URL で渡さない

- 強さ: SHOULD NOT (推奨)
- 主体: 明示なし
- 条件: アクセストークンを渡すとき
- 節: 5.3 https://www.rfc-editor.org/rfc/rfc6750.html#section-5.3
- 引用: Bearer tokens SHOULD NOT be passed in page URLs (原文を取得して照合した)
- 適用する制約:
  - session/bearer/malformed 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする [条件、関数 checkBearerRequest]。要求より厳しくする。理由: SHOULD NOT を例外なく適用し、URL で送られた値は使わない。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6750/token/short-lived: アクセストークンの有効期間を1時間以下にする

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: アクセストークンを発行するとき
- 節: 5.3 https://www.rfc-editor.org/rfc/rfc6750.html#section-5.3
- 引用: Token servers SHOULD issue short-lived (one hour or less) bearer tokens (原文を取得して照合した)
- 適用する制約:
  - session/access-token/lifetime アクセストークンの有効期間を、1時間以下の1秒とする [定数、定数 accessTokenLifetime]。要求どおりに適用する
  - session/config/access-token-lifetime アクセストークンの有効期間は、1秒以上1時間以下とする [条件、関数 accessTokenLifetimeAllowed]。要求より厳しくする。理由: SHOULD の上限を、超えれば起動しない上限とする。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc6750/token/unguessable: 参照として使うアクセストークンを推測できない値にする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: アクセストークンが、認可の情報への参照であるとき
- 節: 5.2 https://www.rfc-editor.org/rfc/rfc6750.html#section-5.2
- 引用: Such references MUST be infeasible for an attacker to guess (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: アクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。攻撃者のアクションは、知っている値だけを使い、推測は扱わない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

### RFC 7591

- 識別子: rfc7591
- 版: RFC 7591
- URL: https://www.rfc-editor.org/rfc/rfc7591.html
- 強さの語の解釈の宣言: 節 1.1 https://www.rfc-editor.org/rfc/rfc7591.html#section-1.1
  - 引用: document are to be interpreted as described in [RFC2119]. (原文を取得して照合した)

#### rfc7591/metadata/grant-types-default: grant_types の省略は authorization_code だけを表す

- 強さ: 語なし (記述)
- 主体: RP
- 条件: クライアントのメタデータに grant_types が無いとき
- 節: 2 https://www.rfc-editor.org/rfc/rfc7591.html#section-2
- 引用: If omitted, the default behavior is that the client will use only the "authorization_code" Grant Type. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/grant-types-default 文書に grant_types が無ければ、authorization_code だけを使うものとする [分岐の腕、関数 declaredGrantTypes]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7591/metadata/response-types-default: response_types の省略は code だけを表す

- 強さ: 語なし (記述)
- 主体: RP
- 条件: クライアントのメタデータに response_types が無いとき
- 節: 2 https://www.rfc-editor.org/rfc/rfc7591.html#section-2
- 引用: If omitted, the default is that the client will use only the "code" response type. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/response-types-default 文書に response_types が無ければ、code だけを使うものとする [分岐の腕、関数 declaredResponseTypes]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7591/metadata/unknown-ignored: 理解できないメタデータを無視する

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントが、認可サーバーの理解できないメタデータを送ったとき
- 節: 2 https://www.rfc-editor.org/rfc/rfc7591.html#section-2
- 引用: The authorization server MUST ignore any client metadata sent by the client that it does not understand (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: 草案は、この要求を文書に適用すると書いていない。saniwa は、設計判断として同じ扱いを選ぶ。文書の型 (ClientDocument) は規則が使う項目だけを持ち、外側の層がほかの項目を除く。 この処理は外側の層の要求であり、規則では確認していない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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
  - session/pkce/method-supported code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない [条件、関数 challengeMethodSupported]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc7636/code-challenge-method/unsupported-error: 対応しない変換方法には invalid_request を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: PKCE に対応するサーバーが、要求された変換方法に対応しないとき
- 節: 4.4.1 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4.1
- 引用: the authorization endpoint MUST return the authorization error response with "error" value set to "invalid_request". (原文を取得して照合した)
- 適用する制約:
  - session/pkce/method-supported code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない [条件、関数 challengeMethodSupported]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する [unsupportedParametersRejected]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 検出する変異:
  - acceptMalformed: 形式に合わないか重複したパラメーターがあっても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptNonOidc: scope に openid が無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptPlain: code_challenge_method が plain か無くても、リクエストを受け付ける (不変条件 unsupportedParametersRejected)
  - acceptUnknownResponseType: code 以外の response_type を受け付ける (不変条件 unsupportedParametersRejected)
  - ignoreRequestObject: request パラメーターを無視して、リクエストを受け付ける (不変条件 unsupportedParametersRejected)

#### rfc7636/code-challenge/bind-to-code: code_challenge を認可コードに紐づける

- 強さ: MUST (必須)
- 主体: OP
- 条件: 認可レスポンスで認可コードを発行するとき
- 節: 4.4 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.4
- 引用: it MUST associate the "code_challenge" and "code_challenge_method" values with the authorization code (原文を取得して照合した)
- 未対応: 制約が無い。理由: code_challenge を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。code_challenge_method は保持せず、S256 だけを扱う。交換で照合する不変条件 (exchangeBound) が、code_challenge の紐づけの欠落を間接的に検出する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求の一部だけを適用する。理由: code_challenge の保持と照合だけを扱う。code_challenge_method を保持せず、S256 だけを扱う。
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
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
  - session/start/pkce-missing PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする [条件、関数 startRequest]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 確認する不変条件:
  - session/invariant/pkce-enforced PKCE が必須のクライアントに、code_challenge なしで操作を求めず、コードも発行しない [pkceEnforced]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗でエラーを redirect_uri へ返すのは、登録済みのクライアントのリクエストだけである。文書で登録するクライアントのリクエストが利用者の操作の前に失敗すると、画面を返す。
- 検出する変異:
  - acceptMissingChallenge: code_challenge が無くても、リクエストを拒否しない (不変条件 pkceEnforced)
  - publicPkceOptional: 公開クライアントの PKCE も、設定によって省略できる (不変条件 pkceEnforced)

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
- 適用しない。理由: RP が主体である。OP が code_challenge の無いリクエストを拒否する条件は、rfc7636/code-challenge/missing-error と設定が扱う。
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

#### rfc7636/s256/client-must-use: クライアントは S256 を使える限り S256 を使う

- 強さ: MUST (必須)
- 主体: RP
- 条件: S256 を使えるとき
- 節: 4.2 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2
- 引用: If the client is capable of using "S256", it MUST use "S256" (原文を取得して照合した)
- 適用しない。理由: RP が主体である。モデルのクライアントは、code_challenge を送るときは S256 だけを使う。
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
  - session/exchange/verifier-match code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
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
- 適用する制約:
  - session/exchange/verifier-match code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 確認する到達確認:
  - reachPkceExchange code_verifier が一致し、コードの交換が成功する。一致したあとに処理を続けることは、一致した交換が成功まで進めることで確認できる。
- 検出する変異:
  - なし

#### rfc7636/verify/invalid-grant: code_verifier が一致しなければ invalid_grant を返す

- 強さ: MUST (必須)
- 主体: OP
- 条件: code_verifier から計算した値が、保持した code_challenge と等しくないとき
- 節: 4.6 https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6
- 引用: an error response indicating "invalid_grant" as described in Section 5.2 of [RFC6749] MUST be returned (原文を取得して照合した)
- 適用する制約:
  - session/exchange/verifier-match code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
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
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する [定数、定数 registeredClients]。要求の一部だけを適用する。理由: 登録内容に application_type を記録することだけを扱う。
- 確認する不変条件:
  - session/invariant/redirect-uri-allowed 発行したコードの redirect_uri は、クライアントの登録済みの redirect_uri のどれかと、部品がすべて一致する。ポートの違いは、ネイティブクライアントの http のループバックだけが許される [redirectUriAllowed]。要求の一部だけを適用する。理由: 登録した application_type を使って照合の結果を判定することだけを扱う。
- 検出する変異:
  - ignoreHostDifference: ポート以外の照合で、ホストの違いを無視する (不変条件 redirectUriAllowed)
  - ignorePathDifference: ポート以外の照合で、パスの違いを無視する (不変条件 redirectUriAllowed)

#### rfc8252/client-auth/no-shared-secret: ネイティブアプリに共有の秘密による認証を求めない

- 強さ: NOT RECOMMENDED (推奨)
- 主体: OP
- 条件: 公開クライアントであるネイティブアプリ
- 節: 8.5 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.5
- 引用: NOT RECOMMENDED for authorization servers to require client authentication of public native apps clients using a shared secret (原文を取得して照合した)
- 適用する制約:
  - session/registration/native-public-client ネイティブクライアントは、認証情報を登録しない [条件、関数 registrationFindings]。要求より厳しくする。理由: NOT RECOMMENDED を例外なく適用し、共有の秘密による認証を拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc8252/client-auth/shared-secret-as-public: 共有の秘密を持つネイティブアプリを公開クライアントとして扱う

- 強さ: MUST (必須)
- 主体: OP
- 条件: ネイティブアプリに、静的に含まれる共有の秘密を求めるとき
- 節: 8.5 https://www.rfc-editor.org/rfc/rfc8252.html#section-8.5
- 引用: secret for native app clients MUST treat the client as a public client (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: ネイティブクライアントの認証情報は、登録時の規則 (registrationFindings) で拒否する。モデル検査の不変条件では確認していない。
- 適用する制約:
  - session/registration/native-public-client ネイティブクライアントは、認証情報を登録しない [条件、関数 registrationFindings]。要求より厳しくする。理由: 共有の秘密を持つネイティブクライアントを公開クライアントとして扱う代わりに、登録を拒否する。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する [定数、定数 registeredClients]。要求の一部だけを適用する。理由: ネイティブクライアントの登録内容に application_type の native を記録することだけを扱う。公開クライアントへの分類は、認証情報の登録を拒否する規則が扱う。
  - session/registration/native-public-client ネイティブクライアントは、認証情報を登録しない [条件、関数 registrationFindings]。要求より厳しくする。理由: インスタンスごとの秘密を払い出す場合の例外を設けず、すべてのネイティブクライアントを公開クライアントに限る。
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
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する [定数、定数 registeredClients]。要求どおりに適用する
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

### RFC 8414

- 識別子: rfc8414
- 版: RFC 8414
- URL: https://www.rfc-editor.org/rfc/rfc8414.html
- 強さの語の解釈の宣言: 節 1.1 https://www.rfc-editor.org/rfc/rfc8414.html#section-1.1
  - 引用: when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### rfc8414/metadata/code-challenge-methods: 対応する code_challenge_method を公開する

- 強さ: OPTIONAL (任意)
- 主体: 明示なし
- 条件: メタデータ
- 節: 2 https://www.rfc-editor.org/rfc/rfc8414.html#section-2
- 引用: OPTIONAL. JSON array containing a list of Proof Key for Code Exchange (PKCE) [RFC7636] code challenge methods supported by this authorization server. (原文を取得して照合した)
- 適用する制約:
  - session/support/challenge-methods 対応する code_challenge_method を S256 だけとし、メタデータで公開する [定数、定数 supportedChallengeMethods]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある [metadataConsistent]。要求どおりに適用する
- 検出する変異:
  - hideIssuerSupport: iss への対応を、メタデータで否定する (不変条件 metadataConsistent)
  - wrongMetadataIssuer: メタデータの issuer を、ID Token の iss と異なる値にする (不変条件 metadataConsistent)

### RFC 9110

- 識別子: rfc9110
- 版: RFC 9110
- URL: https://www.rfc-editor.org/rfc/rfc9110.html
- 強さの語の解釈の宣言: 節 2.2 https://www.rfc-editor.org/rfc/rfc9110.html#section-2.2
  - 引用: when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### rfc9110/authentication/www-authenticate: 401 の応答に WWW-Authenticate を付ける

- 強さ: MUST (必須)
- 主体: OP
- 条件: 401 を返すとき
- 節: 11.6.1 https://www.rfc-editor.org/rfc/rfc9110.html#section-11.6.1
- 引用: A server generating a 401 (Unauthorized) response MUST send a WWW-Authenticate header field containing at least one challenge. (原文を取得して照合した)
- 適用する制約:
  - session/http/client-challenge 401 の応答に、Basic の WWW-Authenticate を付ける [定数、定数 clientChallenge]。要求どおりに適用する
  - session/http/token-error トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す [match 全体、関数 tokenErrorResponse]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない [tokenEndpointResponses]。要求どおりに適用する
- 検出する変異:
  - cacheableTokens: トークン応答の Cache-Control を no-cache にする (不変条件 tokenEndpointResponses)
  - dropChallenge: HTTP 401 の応答に WWW-Authenticate を付けない (不変条件 tokenEndpointResponses)
  - invalidClientAs400: クライアントの認証の失敗を HTTP 400 で返す (不変条件 tokenEndpointResponses)
  - wrongExpiresIn: expires_in に、アクセストークンの期限の時刻を入れる (不変条件 tokenEndpointResponses)

#### rfc9110/status/ok: 200 (OK) はリクエストの成功を示す

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: 200 を返すとき
- 節: 15.3.1 https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.1
- 引用: The 200 (OK) status code indicates that the request has succeeded. (原文を取得して照合した)
- 適用する制約:
  - session/http/success-status 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う [定数、定数 successStatus]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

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

### RFC 9207

- 識別子: rfc9207
- 版: RFC 9207
- URL: https://www.rfc-editor.org/rfc/rfc9207.html
- 強さの語の解釈の宣言: 節 1.1 https://www.rfc-editor.org/rfc/rfc9207.html#section-1.1
  - 引用: when, and only when, they appear in all capitals, as shown here. (原文を取得して照合した)

#### rfc9207/iss/https-url: iss を、クエリとフラグメントを含まない https の URL とする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: 認可応答の iss
- 節: 2 https://www.rfc-editor.org/rfc/rfc9207.html#section-2
- 引用: Its value MUST be a URL that uses the "https" scheme without any query or fragment components. (原文を取得して照合した)
- 未対応: 不変条件が無い。理由: 設定の規則 (issuerAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- 適用する制約:
  - session/config/issuer 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない [条件、関数 issuerAllowed]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9207/iss/included: 認可応答に iss を含める

- 強さ: MUST (必須)
- 主体: OP
- 条件: 成功と失敗の認可応答
- 節: 2 https://www.rfc-editor.org/rfc/rfc9207.html#section-2
- 引用: an authorization server supporting this specification MUST indicate its identity by including the iss parameter in the response. (原文を取得して照合した)
- 適用する制約:
  - session/config/issuer-value 発行者の識別子を、配備ごとに1つ決める [定数、定数 issuer]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない [authorizationResponseBound]。要求どおりに適用する
- 検出する変異:
  - acceptOtherAccountConsent: 表示したアカウントと異なる対象の同意を受け付ける (不変条件 authorizationResponseBound)
  - askCompletionEarly: 必要な操作が残っていても、発行の完了を求める (不変条件 authorizationResponseBound)
  - dropClientState: 認可応答に state を含めない (不変条件 authorizationResponseBound)
  - hideAccountChoices: アカウントの選択の画面に、選べるアカウントを渡さない (不変条件 authorizationResponseBound)
  - offerMismatchedAccounts: 選択の画面に、id_token_hint と異なるアカウントも出す (不変条件 authorizationResponseBound)
  - redirectUntrusted: 宛先を信頼できない失敗を、リダイレクトで返す (不変条件 authorizationResponseBound)
  - redirectWith307: 認可応答を HTTP 307 で返す (不変条件 authorizationResponseBound)
  - revealIssuedCode: 別のリクエストに発行したコードを、認可応答で返す (不変条件 authorizationResponseBound)
  - screenWith400: 操作の画面を HTTP 400 で返す (不変条件 authorizationResponseBound)
  - showLoginForCreate: 新規登録の代わりに、ログインの画面を返す (不変条件 authorizationResponseBound)
  - suggestRequiredAccount: 必須のアカウントを、候補として渡す (不変条件 authorizationResponseBound)
  - wrongResponseIssuer: 認可応答の iss に、発行者ではない URL を入れる (不変条件 authorizationResponseBound)

#### rfc9207/metadata/iss-supported: iss への対応をメタデータで示す

- 強さ: MUST (必須)
- 主体: OP
- 条件: メタデータを公開するとき
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc9207.html#section-2.3
- 引用: The server MUST indicate its support for the iss parameter by setting the metadata parameter authorization_response_iss_parameter_supported, defined in Section 3, to true. (原文を取得して照合した)
- 適用する制約:
  - session/support/iss-parameter 認可応答の iss への対応を、メタデータで示す [定数、定数 issInResponseSupported]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある [metadataConsistent]。要求どおりに適用する
- 検出する変異:
  - hideIssuerSupport: iss への対応を、メタデータで否定する (不変条件 metadataConsistent)
  - wrongMetadataIssuer: メタデータの issuer を、ID Token の iss と異なる値にする (不変条件 metadataConsistent)

#### rfc9207/metadata/issuer-identical: メタデータの issuer を、iss と同じ値にする

- 強さ: MUST (必須)
- 主体: 明示なし
- 条件: メタデータを公開するとき
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc9207.html#section-2.3
- 引用: issuer MUST be identical to the iss parameter's value. (原文を取得して照合した)
- 適用する制約:
  - session/config/issuer-value 発行者の識別子を、配備ごとに1つ決める [定数、定数 issuer]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある [metadataConsistent]。要求どおりに適用する
- 検出する変異:
  - hideIssuerSupport: iss への対応を、メタデータで否定する (不変条件 metadataConsistent)
  - wrongMetadataIssuer: メタデータの issuer を、ID Token の iss と異なる値にする (不変条件 metadataConsistent)

### RFC 9470

- 識別子: rfc9470
- 版: RFC 9470
- URL: https://www.rfc-editor.org/rfc/rfc9470.html
- 強さの語の解釈の宣言: 節 1.1 https://www.rfc-editor.org/rfc/rfc9470.html#section-1.1
  - 引用: are to be interpreted as described in BCP 14 (原文を取得して照合した)

#### rfc9470/acr-values/necessary: 要求された acr を、要求の成功に必要な条件として扱う

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: アクセストークンのために acr_values で認証の水準を要求されたとき
- 節: 5 https://www.rfc-editor.org/rfc/rfc9470.html#section-5
- 引用: the authorization server SHOULD consider the requested acr value as necessary for successfully fulfilling the request (原文を取得して照合した)
- 適用しない。理由: SHOULD で OP が主体だが、対象はアクセストークンで、saniwa のアクセストークンは acr を運ばない。エラーにすると、acr_values を希望として送る既存のクライアントのログインが失敗する。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9470/metadata/honor-signal: acr_values_supported の公開は、acr_values と max_age に従う合図である

- 強さ: 語なし (記述)
- 主体: 明示なし
- 条件: acr_values_supported を公開するとき
- 節: 7 https://www.rfc-editor.org/rfc/rfc9470.html#section-7
- 引用: signals that the authorization server will understand and honor the acr_values and max_age parameters (原文を取得して照合した)
- 適用しない。理由: saniwa は RFC 9470 に対応していない。acr_values_supported の公開は、Discovery の任意の項目として行う。
- 適用する制約:
  - なし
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

#### rfc9700/access-token/minimum-privilege: アクセストークンの権限を必要な範囲に限る

- 強さ: SHOULD (推奨)
- 主体: 明示なし
- 条件: アクセストークンを発行するとき
- 節: 2.3 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.3
- 引用: The privileges associated with an access token SHOULD be restricted to the minimum required for the particular application or use case. (原文を取得して照合した)
- 適用する制約:
  - session/client-document/scopes 文書で登録するクライアントに許可する scope は openid だけとし、文書の scope の値は使わない [定数、定数 documentClientScopes]。要求どおりに適用する
  - session/start/registered-scope 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く [条件、関数 startRequest]。要求どおりに適用する
  - session/user-info/released-by-address address の scope があるときだけ、対応するクレームを返す [条件、関数 releasedClaims]。要求より厳しくする。理由: SHOULD を例外なく適用し、求められていない範囲のクレームを返さない。
  - session/user-info/released-by-email email の scope があるときだけ、対応するクレームを返す [条件、関数 releasedClaims]。要求より厳しくする。理由: SHOULD を例外なく適用し、求められていない範囲のクレームを返さない。
  - session/user-info/released-by-phone phone の scope があるときだけ、対応するクレームを返す [条件、関数 releasedClaims]。要求より厳しくする。理由: SHOULD を例外なく適用し、求められていない範囲のクレームを返さない。
  - session/user-info/released-by-profile profile の scope があるときだけ、対応するクレームを返す [条件、関数 releasedClaims]。要求より厳しくする。理由: SHOULD を例外なく適用し、求められていない範囲のクレームを返さない。
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
  - session/invariant/scopes-within-registration 認可リクエスト、認可コード、アクセストークンの scope は、クライアントの登録内容に含まれる [scopesWithinRegistration]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreClientScopes: クライアントの登録内容に無い scope も与える (不変条件 scopesWithinRegistration)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### rfc9700/access-token/no-plaintext: アクセストークンを平文で保存しない

- 強さ: MUST (必須)
- 主体: その他
- 条件: アクセストークンを保存するか渡すとき
- 節: 4.9.3 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.9.3
- 引用: The resource server MUST treat access tokens like other sensitive secrets and not store or transfer them in plaintext. (原文を取得して照合した)
- 適用する制約:
  - session/storage/token-digest アクセストークンは、ダイジェストで識別して保存する [外部の計算、外部関数 digestToken]。要求どおりに適用する
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9700/attacker/access-token: 攻撃者は、アクセストークンを入手する

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 攻撃者 A5
- 節: 3 https://www.rfc-editor.org/rfc/rfc9700.html#section-3
- 引用: Attackers that can acquire an access token issued by an authorization server. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない [disclosureLimited]。要求どおりに適用する
- 検出する変異:
  - grantUnrequestedScopes: 求められた scope によらず、対応するすべての scope を与える (不変条件 disclosureLimited)
  - ignoreTokenExpiry: 有効期限を過ぎたアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - ignoreTokenRevocation: 失効したアクセストークンでも、UserInfo を返す (不変条件 disclosureLimited)
  - neverExpiringToken: アクセストークンの期限を、設定した有効期間より1日長くする (不変条件 disclosureLimited)
  - releaseAllClaims: scope によらず、プロフィールのクレームを UserInfo で返す (不変条件 disclosureLimited)

#### rfc9700/attacker/all-types: 起こりうるすべての種類の攻撃者を考慮する

- 強さ: MUST (必須)
- 主体: その他
- 条件: OAuth を実装するとき
- 節: 3 https://www.rfc-editor.org/rfc/rfc9700.html#section-3
- 引用: Implementers MUST take into account all possible types of attackers in the environment of their OAuth implementations. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う [stolenCodeUseless]。要求の一部だけを適用する。理由: A1、A3、A5 を扱う。A2 と A4 は、設計判断で扱う。
- 検出する変異:
  - documentClientTakesOtherCodes: 攻撃者が文書で登録したクライアントは、ほかのクライアントに発行されたコードも交換できる (不変条件 stolenCodeUseless)
  - stolenCodeOfAnotherClient: 攻撃者が、自分の運用するクライアントとして認証し、ほかのクライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutClientAuth: クライアントの認証を省き、攻撃者が選んだ code_challenge の機密クライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutVerifier: 攻撃者が盗んだコードを、code_verifier を知らなくても交換できる (不変条件 stolenCodeUseless)

#### rfc9700/attacker/authorization-response: 攻撃者は、認可応答の内容を読む

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 攻撃者 A3
- 節: 3 https://www.rfc-editor.org/rfc/rfc9700.html#section-3
- 引用: Attackers that can read, but not modify, the contents of the authorization response (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う [stolenCodeUseless]。要求どおりに適用する
- 検出する変異:
  - documentClientTakesOtherCodes: 攻撃者が文書で登録したクライアントは、ほかのクライアントに発行されたコードも交換できる (不変条件 stolenCodeUseless)
  - stolenCodeOfAnotherClient: 攻撃者が、自分の運用するクライアントとして認証し、ほかのクライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutClientAuth: クライアントの認証を省き、攻撃者が選んだ code_challenge の機密クライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutVerifier: 攻撃者が盗んだコードを、code_verifier を知らなくても交換できる (不変条件 stolenCodeUseless)

#### rfc9700/attacker/web: 攻撃者は、自分の認証情報と、知った秘密を使う

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 攻撃者 A1
- 節: 3 https://www.rfc-editor.org/rfc/rfc9700.html#section-3
- 引用: Web attackers can use their own user credentials to create new messages as well as any secrets they learned previously. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う [stolenCodeUseless]。要求どおりに適用する
- 検出する変異:
  - documentClientTakesOtherCodes: 攻撃者が文書で登録したクライアントは、ほかのクライアントに発行されたコードも交換できる (不変条件 stolenCodeUseless)
  - stolenCodeOfAnotherClient: 攻撃者が、自分の運用するクライアントとして認証し、ほかのクライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutClientAuth: クライアントの認証を省き、攻撃者が選んだ code_challenge の機密クライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutVerifier: 攻撃者が盗んだコードを、code_verifier を知らなくても交換できる (不変条件 stolenCodeUseless)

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

#### rfc9700/client-auth/enforce: 可能ならクライアント認証を強制する

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 認証情報の発行か登録の手順を設け、機密性を保てるとき
- 節: 2.5 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.5
- 引用: Authorization servers SHOULD enforce client authentication if it is feasible (原文を取得して照合した)
- 適用する制約:
  - session/exchange/client-authenticated 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す [条件、関数 exchangeCode]。要求より厳しくする。理由: SHOULD を例外なく適用し、認証情報を登録したクライアントすべてに認証を求める。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9700/code-injection/limitation: 攻撃者が被害者のリクエストの code_challenge を変えられれば、PKCE では防げない

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 攻撃者が、被害者の認可リクエストの内容を選べるとき
- 節: 4.5.4 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.5.4
- 引用: An attacker can circumvent the countermeasures described above if they can modify the nonce or code_challenge values that are used in the victim's authorization request. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/injection-prevented クライアントが、ほかのブラウザに発行されたコードで利用者をログインさせるのは、2つのブラウザの認可リクエストの code_challenge が同じか、どちらにも無いときだけである。リクエストごとに code_verifier を作るクライアントには、コードを注入できない [injectionPrevented]。要求どおりに適用する
- 検出する変異:
  - injectWithoutVerifier: code_verifier を照合せず、盗んだコードを別のセッションに注入できる (不変条件 injectionPrevented)

#### rfc9700/code-injection/stolen-code: code_verifier を知らない攻撃者は、盗んだコードを交換できない

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 公開クライアントに発行したコードを、攻撃者が盗んだとき
- 節: 4.5.3.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.5.3.1
- 引用: PKCE ensures that an attacker cannot redeem a stolen authorization code at the token endpoint of the authorization server without knowledge of the code_verifier. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う [stolenCodeUseless]。要求どおりに適用する
- 検出する変異:
  - documentClientTakesOtherCodes: 攻撃者が文書で登録したクライアントは、ほかのクライアントに発行されたコードも交換できる (不変条件 stolenCodeUseless)
  - stolenCodeOfAnotherClient: 攻撃者が、自分の運用するクライアントとして認証し、ほかのクライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutClientAuth: クライアントの認証を省き、攻撃者が選んだ code_challenge の機密クライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutVerifier: 攻撃者が盗んだコードを、code_verifier を知らなくても交換できる (不変条件 stolenCodeUseless)

#### rfc9700/code-injection/verifier-mismatch: 注入したコードは、クライアントの code_verifier と一致しない

- 強さ: 語なし (記述)
- 主体: その他
- 条件: 盗んだコードを、攻撃者が自分のセッションに注入したとき
- 節: 4.5.3.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.5.3.1
- 引用: the client uses its correct verifier, but the code is associated with a code_challenge that does not match this verifier. (原文を取得して照合した)
- 適用する制約:
  - なし
- 確認する不変条件:
  - session/invariant/injection-prevented クライアントが、ほかのブラウザに発行されたコードで利用者をログインさせるのは、2つのブラウザの認可リクエストの code_challenge が同じか、どちらにも無いときだけである。リクエストごとに code_verifier を作るクライアントには、コードを注入できない [injectionPrevented]。要求どおりに適用する
- 検出する変異:
  - injectWithoutVerifier: code_verifier を照合せず、盗んだコードを別のセッションに注入できる (不変条件 injectionPrevented)

#### rfc9700/cors/authorization-endpoint: 認可エンドポイントで CORS に対応しない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: 認可エンドポイント
- 節: 2.6 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.6
- 引用: CORS MUST NOT be supported at the authorization endpoint, as the client does not access this endpoint directly (原文を取得して照合した)
- 未対応: 制約と不変条件が無い。理由: モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) の手書きのコードは、認可エンドポイントに CORS のヘッダーを付けない。tests/example-cors.test.ts がその動作を確認している。生成するコードは CORS に対応しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9700/cors/client-accessed-endpoints: クライアントが直接呼ぶエンドポイントで CORS に対応してよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: トークン、メタデータ、jwks_uri、Dynamic Client Registration のエンドポイント
- 節: 2.6 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.6
- 引用: endpoints directly accessed by such clients including the Token Endpoint, Authorization Server Metadata Endpoint, jwks_uri Endpoint, and Dynamic Client Registration Endpoint MAY support the use of Cross-Origin Resource Sharing (CORS) (原文を取得して照合した)
- 適用しない。理由: MAY で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装が対応するのは、トークンエンドポイント、UserInfo、openid-configuration、jwks_uri である。参考実装に Dynamic Client Registration のエンドポイントは無い。生成するコードは CORS に対応しない。
- 適用する制約:
  - なし
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9700/open-redirector/authenticate-first: リダイレクトの前に利用者を認証し、silent authentication を除いて必要なら認証情報の入力を求める

- 強さ: MUST (必須)
- 主体: OP
- 条件: 利用者をリダイレクトするとき
- 節: 4.11.2 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2
- 引用: The authorization server MUST always authenticate the user first and, with the exception of the silent authentication use case, prompt the user for credentials when needed, before redirecting the user. (原文を取得して照合した)
- 適用する制約:
  - session/start/trusted-destination 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである [条件、関数 startFailureOf]。要求の一部だけを適用する。理由: 文書で登録するクライアントの開始の失敗だけを扱う。登録済みのクライアントでは、prompt=none の失敗を含む開始の失敗を、利用者の認証の前にリダイレクトする。ログインの前の取り消しでは、登録済みのクライアントと文書で登録するクライアントのどちらでも、認証の前にリダイレクトする。
- 確認する不変条件:
  - session/invariant/untrusted-failure-not-redirected 文書で登録するクライアントのリクエストが、利用者の操作なしに失敗したとき、応答はリダイレクトしない [untrustedFailureNotRedirected]。要求の一部だけを適用する。理由: 文書で登録するクライアントの開始の失敗だけを扱う。登録済みのクライアントでは、prompt=none の失敗を含む開始の失敗を、利用者の認証の前にリダイレクトする。ログインの前の取り消しでは、登録済みのクライアントと文書で登録するクライアントのどちらでも、認証の前にリダイレクトする。
- 検出する変異:
  - redirectFailureToUntrusted: 文書で登録するクライアントの開始の失敗を、redirect_uri へのリダイレクトで返す (不変条件 untrustedFailureNotRedirected)

#### rfc9700/open-redirector/inform-user: 信頼しない redirect_uri であることを利用者に知らせ、判断を任せてよい

- 強さ: MAY (任意)
- 主体: OP
- 条件: redirect_uri を信頼しないとき
- 節: 4.11.2 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2
- 引用: If the URI is not trusted, the authorization server MAY inform the user and rely on the user to make the correct decision. (原文を取得して照合した)
- 適用する制約:
  - session/start/trusted-destination 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである [条件、関数 startFailureOf]。要求の一部だけを適用する。理由: 失敗したことを画面で知らせることだけを扱う。画面から redirect_uri へ進む選択は設けない。
- 確認する不変条件:
  - session/invariant/document-failure-screen リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無いか取得が一時的に失敗した場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、信頼しない宛先への失敗をリダイレクトで返さない場合、どちらの方法でも登録できない client_id の場合で異なる [documentFailureScreen]。要求の一部だけを適用する。理由: 失敗したことを画面で知らせることだけを扱う。
- 検出する変異:
  - hideDocumentFailure: 文書の検証に失敗したことを、未登録のクライアントとして画面に示す (不変条件 documentFailureScreen)
  - rejectTemporaryFailure: 文書の取得の一時的な失敗を、文書を受け入れない場合と同じ理由にする (不変条件 documentFailureScreen)

#### rfc9700/open-redirector/precautions: 攻撃者の宛先へのリダイレクトの脅威に予防策を取る

- 強さ: MUST (必須)
- 主体: OP
- 条件: 攻撃者が、自分の redirect_uri を登録したクライアントで認可リクエストを送るとき
- 節: 4.11.2 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2
- 引用: The authorization server MUST take precautions to prevent these threats. (原文を取得して照合した)
- 適用する制約:
  - session/start/trusted-destination 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである [条件、関数 startFailureOf]。要求の一部だけを適用する。理由: 文書で登録するクライアントの開始の失敗だけを扱う。
- 確認する不変条件:
  - session/invariant/untrusted-failure-not-redirected 文書で登録するクライアントのリクエストが、利用者の操作なしに失敗したとき、応答はリダイレクトしない [untrustedFailureNotRedirected]。要求の一部だけを適用する。理由: 文書で登録するクライアントの開始の失敗だけを扱う。
- 検出する変異:
  - redirectFailureToUntrusted: 文書で登録するクライアントの開始の失敗を、redirect_uri へのリダイレクトで返す (不変条件 untrustedFailureNotRedirected)

#### rfc9700/open-redirector/trusted-only: 信頼する redirect_uri にだけ自動でリダイレクトする

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 利用者の操作なしにリダイレクトするとき
- 節: 4.11.2 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.11.2
- 引用: The authorization server SHOULD only automatically redirect the user agent if it trusts the redirection URI. (原文を取得して照合した)
- 適用する制約:
  - session/start/trusted-destination 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである [条件、関数 startFailureOf]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗にだけ適用する。ログイン済みで同意済みの利用者には、信頼しない宛先にも、操作なしで認可コードをリダイレクトで返す。
- 確認する不変条件:
  - session/invariant/untrusted-failure-not-redirected 文書で登録するクライアントのリクエストが、利用者の操作なしに失敗したとき、応答はリダイレクトしない [untrustedFailureNotRedirected]。要求の一部だけを適用する。理由: 利用者が操作する前の失敗にだけ適用する。ログイン済みで同意済みの利用者には、信頼しない宛先にも、操作なしで認可コードをリダイレクトで返す。
- 検出する変異:
  - redirectFailureToUntrusted: 文書で登録するクライアントの開始の失敗を、redirect_uri へのリダイレクトで返す (不変条件 untrustedFailureNotRedirected)

#### rfc9700/pkce/confidential-clients: 機密クライアントにも PKCE を推奨する

- 強さ: RECOMMENDED (推奨)
- 主体: RP
- 条件: 機密クライアントが認可コードを使うとき
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: For confidential clients, the use of PKCE [RFC7636] is RECOMMENDED (原文を取得して照合した)
- 適用する制約:
  - session/pkce/all-required 設定がすべてのクライアントを対象とするなら、機密クライアントにも PKCE を必須とする [条件、関数 pkceRequired]。要求より厳しくする。理由: RECOMMENDED を、設定で選んだときに必須とする。
- 確認する不変条件:
  - なし
- 検出する変異:
  - なし

#### rfc9700/pkce/detect-support: PKCE への対応を検出する手段を提供する

- 強さ: MUST (必須)
- 主体: OP
- 条件: なし
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: Authorization servers MUST provide a way to detect their support for PKCE (原文を取得して照合した)
- 適用する制約:
  - session/support/challenge-methods 対応する code_challenge_method を S256 だけとし、メタデータで公開する [定数、定数 supportedChallengeMethods]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある [metadataConsistent]。要求どおりに適用する
- 検出する変異:
  - hideIssuerSupport: iss への対応を、メタデータで否定する (不変条件 metadataConsistent)
  - wrongMetadataIssuer: メタデータの issuer を、ID Token の iss と異なる値にする (不変条件 metadataConsistent)

#### rfc9700/pkce/downgrade: code_challenge が無かったコードに、code_verifier を付けた交換を拒否する

- 強さ: MUST (必須)
- 主体: OP
- 条件: トークンリクエストが code_verifier を含むとき
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: Authorization servers MUST mitigate PKCE downgrade attacks by ensuring that a token request containing a code_verifier parameter is accepted only if a code_challenge parameter was present in the authorization request (原文を取得して照合した)
- 適用する制約:
  - session/exchange/no-pkce-downgrade code_challenge の無い認可リクエストで発行したコードは、code_verifier を付けた交換を拒否する [条件、関数 verifierMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)

#### rfc9700/pkce/enforce-verifier: code_challenge があれば code_verifier の正しい使用を強制する

- 強さ: MUST (必須)
- 主体: OP
- 条件: クライアントが有効な code_challenge を認可リクエストで送ったとき
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: the authorization server MUST enforce the correct usage of code_verifier at the token endpoint (原文を取得して照合した)
- 適用する制約:
  - session/exchange/verifier-match code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/exchange-bound 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する [exchangeBound]。要求どおりに適用する
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う [stolenCodeUseless]。要求どおりに適用する
- 検出する変異:
  - acceptMissingVerifier: code_challenge があるコードを、code_verifier なしで交換できる (不変条件 exchangeBound)
  - acceptPkceDowngrade: code_challenge の無いコードを、code_verifier を付けて交換できる (不変条件 exchangeBound)
  - documentClientTakesOtherCodes: 攻撃者が文書で登録したクライアントは、ほかのクライアントに発行されたコードも交換できる (不変条件 stolenCodeUseless)
  - exchangePortDifference: コードの交換で、認可リクエストの redirect_uri とポートだけが異なる値を許す (不変条件 exchangeBound)
  - ignoreClientBinding: 交換の client_id の一致を照合しない (不変条件 exchangeBound)
  - ignoreExpiry: コードの有効期限を照合しない (不変条件 exchangeBound)
  - ignoreRedirectBinding: 交換の redirect_uri の一致を照合しない (不変条件 exchangeBound)
  - ignoreVerifier: 交換の code_verifier を照合しない (不変条件 exchangeBound)
  - stolenCodeOfAnotherClient: 攻撃者が、自分の運用するクライアントとして認証し、ほかのクライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutClientAuth: クライアントの認証を省き、攻撃者が選んだ code_challenge の機密クライアントのコードを交換できる (不変条件 stolenCodeUseless)
  - stolenCodeWithoutVerifier: 攻撃者が盗んだコードを、code_verifier を知らなくても交換できる (不変条件 stolenCodeUseless)

#### rfc9700/pkce/public-clients: 公開クライアントは PKCE を使う

- 強さ: MUST (必須)
- 主体: RP
- 条件: 公開クライアントが認可コードを使うとき
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: Public clients MUST use PKCE (原文を取得して照合した)
- 適用する制約:
  - session/pkce/public-required 公開クライアントには、設定によらず PKCE を必須とする [条件、関数 pkceRequired]。要求の一部だけを適用する。理由: クライアントの義務を、OP が code_challenge の無いリクエストを拒否することで強制する。
- 確認する不変条件:
  - session/invariant/pkce-enforced PKCE が必須のクライアントに、code_challenge なしで操作を求めず、コードも発行しない [pkceEnforced]。要求の一部だけを適用する。理由: クライアントの義務を、OP が拒否することで強制する。
- 検出する変異:
  - acceptMissingChallenge: code_challenge が無くても、リクエストを拒否しない (不変条件 pkceEnforced)
  - publicPkceOptional: 公開クライアントの PKCE も、設定によって省略できる (不変条件 pkceEnforced)

#### rfc9700/pkce/support: PKCE に対応する

- 強さ: MUST (必須)
- 主体: OP
- 条件: なし
- 節: 2.1.1 https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1
- 引用: Authorization servers MUST support PKCE (原文を取得して照合した)
- 適用する制約:
  - session/exchange/verifier-match code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す [条件、関数 verifierMatches]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/injection-prevented クライアントが、ほかのブラウザに発行されたコードで利用者をログインさせるのは、2つのブラウザの認可リクエストの code_challenge が同じか、どちらにも無いときだけである。リクエストごとに code_verifier を作るクライアントには、コードを注入できない [injectionPrevented]。要求どおりに適用する
- 確認する到達確認:
  - reachPkceExchange code_verifier が一致し、コードの交換が成功する。PKCE に対応することは、PKCE を使った交換が成功できることで確認できる。
- 検出する変異:
  - injectWithoutVerifier: code_verifier を照合せず、盗んだコードを別のセッションに注入できる (不変条件 injectionPrevented)

#### rfc9700/redirect-uri/exact-equal: 登録済みの URI と認可リクエストの URI が等しいことを確認する

- 強さ: MUST (必須)
- 主体: OP
- 条件: 登録済み URI と認可リクエストの URI の比較
- 節: 4.1.3 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.1.3
- 引用: the authorization server MUST ensure that the two URIs are equal (原文を取得して照合した)
- 適用する制約:
  - session/redirect-uri/exact-match redirect_uri は文字列として完全に一致する [条件、関数 uriExactMatch]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う [invalidDestinationNotRedirected]。要求どおりに適用する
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
  - session/model/redirect-uri-representatives redirect_uri を12個の代表値で検査する [型の抽象 (Quint 向け)、型の抽象 RedirectUri]。要求の一部だけを適用する。理由: 完全一致と、ポート番号だけを無視する照合の判定を、12個の代表値の同一性と相違で確認する。
- 確認する不変条件:
  - session/invariant/invalid-destination-not-redirected client_id か redirect_uri が不正なリクエストは、リダイレクトを伴わない失敗になる。文書で登録するクライアントは、別の不変条件が扱う [invalidDestinationNotRedirected]。要求の一部だけを適用する。理由: 例外を含む照合の結果を、登録内容と部品から確認する。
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

#### rfc9700/redirect/no-307: 認可の応答で HTTP 307 を使わない

- 強さ: MUST NOT (必須)
- 主体: OP
- 条件: 利用者の認証情報を含みうるリクエストをリダイレクトするとき
- 節: 4.12 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.12
- 引用: Authorization servers that redirect a request that potentially contains the user's credentials therefore MUST NOT use the HTTP 307 status code for redirection. (原文を取得して照合した)
- 適用する制約:
  - session/http/redirect-status 認可応答のリダイレクトには HTTP 303 を使う [定数、定数 redirectStatus]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない [authorizationResponseBound]。要求どおりに適用する
- 検出する変異:
  - acceptOtherAccountConsent: 表示したアカウントと異なる対象の同意を受け付ける (不変条件 authorizationResponseBound)
  - askCompletionEarly: 必要な操作が残っていても、発行の完了を求める (不変条件 authorizationResponseBound)
  - dropClientState: 認可応答に state を含めない (不変条件 authorizationResponseBound)
  - hideAccountChoices: アカウントの選択の画面に、選べるアカウントを渡さない (不変条件 authorizationResponseBound)
  - offerMismatchedAccounts: 選択の画面に、id_token_hint と異なるアカウントも出す (不変条件 authorizationResponseBound)
  - redirectUntrusted: 宛先を信頼できない失敗を、リダイレクトで返す (不変条件 authorizationResponseBound)
  - redirectWith307: 認可応答を HTTP 307 で返す (不変条件 authorizationResponseBound)
  - revealIssuedCode: 別のリクエストに発行したコードを、認可応答で返す (不変条件 authorizationResponseBound)
  - screenWith400: 操作の画面を HTTP 400 で返す (不変条件 authorizationResponseBound)
  - showLoginForCreate: 新規登録の代わりに、ログインの画面を返す (不変条件 authorizationResponseBound)
  - suggestRequiredAccount: 必須のアカウントを、候補として渡す (不変条件 authorizationResponseBound)
  - wrongResponseIssuer: 認可応答の iss に、発行者ではない URL を入れる (不変条件 authorizationResponseBound)

#### rfc9700/redirect/use-303: 認可の応答で HTTP 303 を使う

- 強さ: SHOULD (推奨)
- 主体: OP
- 条件: 利用者の認証情報を含みうるリクエストをリダイレクトするとき
- 節: 4.12 https://www.rfc-editor.org/rfc/rfc9700.html#section-4.12
- 引用: server SHOULD use HTTP status code 303 (See Other). (原文を取得して照合した)
- 適用する制約:
  - session/http/redirect-status 認可応答のリダイレクトには HTTP 303 を使う [定数、定数 redirectStatus]。要求どおりに適用する
- 確認する不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない [authorizationResponseBound]。要求どおりに適用する
- 検出する変異:
  - acceptOtherAccountConsent: 表示したアカウントと異なる対象の同意を受け付ける (不変条件 authorizationResponseBound)
  - askCompletionEarly: 必要な操作が残っていても、発行の完了を求める (不変条件 authorizationResponseBound)
  - dropClientState: 認可応答に state を含めない (不変条件 authorizationResponseBound)
  - hideAccountChoices: アカウントの選択の画面に、選べるアカウントを渡さない (不変条件 authorizationResponseBound)
  - offerMismatchedAccounts: 選択の画面に、id_token_hint と異なるアカウントも出す (不変条件 authorizationResponseBound)
  - redirectUntrusted: 宛先を信頼できない失敗を、リダイレクトで返す (不変条件 authorizationResponseBound)
  - redirectWith307: 認可応答を HTTP 307 で返す (不変条件 authorizationResponseBound)
  - revealIssuedCode: 別のリクエストに発行したコードを、認可応答で返す (不変条件 authorizationResponseBound)
  - screenWith400: 操作の画面を HTTP 400 で返す (不変条件 authorizationResponseBound)
  - showLoginForCreate: 新規登録の代わりに、ログインの画面を返す (不変条件 authorizationResponseBound)
  - suggestRequiredAccount: 必須のアカウントを、候補として渡す (不変条件 authorizationResponseBound)
  - wrongResponseIssuer: 認可応答の iss に、発行者ではない URL を入れる (不変条件 authorizationResponseBound)

## 設計判断

### saniwa/access-token/lifetime: アクセストークンの有効期間を設定で渡し、1時間を上限とする

- 理由: RFC 6750 は、有効期間を限ることを求め、1時間以下を勧める。1時間を超える設定では起動しない。リフレッシュトークンは発行しないため、期限が切れたら、クライアントは認可リクエストからやり直す。
- 関係する要求: oidc-core/access-token/short-lifetime、rfc6750/token/lifetime-limited、rfc6750/token/short-lived
- 根拠にする制約:
  - session/access-token/lifetime アクセストークンの有効期間を、1時間以下の1秒とする
  - session/access-token/not-expired 有効期限を過ぎたアクセストークンは使えない
  - session/config/access-token-lifetime アクセストークンの有効期間は、1秒以上1時間以下とする
- 根拠にする不変条件:
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない

### saniwa/account-selection/required-when-ambiguous: 対象が決まらないとき選択を必須とする

- 理由: ログイン済みが複数あり対象が決まらないとき、prompt が無くても選択を必須とする。prompt が無いときの扱いは確認した節に見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/prompt-select-account/ask
- 根拠にする制約:
  - session/prompt-select-account/ambiguous-target 候補が複数で対象が決まらないなら、prompt が無くても選択を求める
  - session/target/sole-candidate 対象アカウントは、候補がちょうど1つのときだけ決まる
- 根拠にする不変条件:
  - なし

### saniwa/attacker/boundary: 通信路の攻撃者と、ブラウザやサーバーを乗っ取る攻撃者は、モデルに入れない

- 理由: 通信路の攻撃者 (A2) は、TLS で防ぐ。エンドポイントを https に限り、Cookie に Secure と __Host- を付けることを、組み込むアプリケーションに求める。saniwa の中核は、付いたことを確認できない。付いていない場合に Cookie を植え付けられる脅威は、別の設計判断 saniwa/attacker/planted-cookie で扱う。その脅威のうち saniwa が防がない危険は、別の設計判断 saniwa/attacker/planted-request-limits に記す。認可リクエストを読む攻撃者 (A4) が知るのは code_challenge で、code_verifier は求められない。知った code_challenge を自分のリクエストに写すことは、攻撃者が選ぶリクエストに含まれる。保存先を読む攻撃者が得るのはダイジェストだけで、モデルのどの操作にも使えない。利用者の端末、OP のサーバー、署名の鍵を乗っ取る攻撃者には対策しない。
- 関係する要求: rfc6749/access-token/confidential、rfc9700/attacker/all-types
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - なし

### saniwa/attacker/lured-public-client: 攻撃者が選んだリクエストの認可応答も漏れるとき、公開クライアントのコードは守れない

- 理由: 攻撃者が自分の code_challenge で被害者のブラウザに認可リクエストを開始させ、その認可応答も読めるなら、公開クライアントのコードは交換できてしまう。攻撃者は code_verifier を知っており、公開クライアントは認証を持たないためである。RFC 9700 も、この条件では PKCE と nonce を破れると記す。機密クライアントのコードは、認証によって守られる。この結果に到達することを、モデル検査で確認する。
- 関係する要求: rfc9700/code-injection/limitation、rfc9700/code-injection/stolen-code
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う

### saniwa/attacker/model: RFC 9700 の攻撃者を、知った値だけを使う主体としてモデルに入れる

- 理由: 攻撃者は、自分のブラウザとアカウントを持ち、登録済みのクライアントを1つ運用する (A1)。被害者のブラウザに、攻撃者が選んだ認可リクエストを開始させられる。認可応答を読み (A3)、発行されたアクセストークンを入手する (A5)。攻撃者がコードの交換と注入に使うのは、漏えいで知った認可コードと、自分の code_verifier と、自分の認証情報だけである。漏えいはいつでも起きるとし、認可コードとアクセストークンのどれが漏れるかを制限しない。ログイン状態の Cookie の値と認可リクエストごとの Cookie の値は、漏えいの対象に含めない。Cookie を植え付ける能力は、別の設計判断 saniwa/attacker/planted-cookie で加える。攻撃者は、自分が始めた認可リクエストに、アカウントの選択、ログイン、同意、発行の完了、取り消しを自分のブラウザから送信する。攻撃者がログインできるのは、自分のアカウントだけである。攻撃者は、受け取った画面からアカウント識別子を知り、知っている識別子を選択と同意の送信に使う。モデル検査では、OP が攻撃者への応答で渡す認可コードが、被害者のアカウントに発行したものではないことを確認する。この確認は、OP が応答を返したブラウザだけを調べる。認可コードがクライアントに届いた後の経路は含めない。攻撃者が運用するクライアントが、被害者の認可コードを受け取る場合は、検査していない。
- 関係する要求: rfc9700/attacker/access-token、rfc9700/attacker/all-types、rfc9700/attacker/authorization-response、rfc9700/attacker/web
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/attacker-without-victim-code 攻撃者への応答で認可コードを渡したどのリクエストも、発行先のアカウントは被害者ではない
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない
  - session/invariant/injection-prevented クライアントが、ほかのブラウザに発行されたコードで利用者をログインさせるのは、2つのブラウザの認可リクエストの code_challenge が同じか、どちらにも無いときだけである。リクエストごとに code_verifier を作るクライアントには、コードを注入できない
  - session/invariant/stolen-code-useless 攻撃者が交換できるのは、攻撃者が選んだ code_challenge の認可リクエストに発行されたコードで、しかも公開クライアントか、攻撃者が運用するクライアントに発行されたものだけである。クライアントが始めたリクエストのコードと、ほかの機密クライアントのコードは、盗んでも交換できない。文書で登録するクライアントは、公開クライアントとして扱う

### saniwa/attacker/planted-cookie: 攻撃者は、自分が知る Cookie を被害者のブラウザに植え付けられると想定する

- 理由: 攻撃者は、自分で認可を開始すると、OP が発行するブラウザの Cookie の値を知る。saniwa は、攻撃者がこの値を被害者のブラウザに保存させられると想定する。Cookie の名前と属性は、組み込むアプリケーションが決める。__Host- の接頭辞を持つ Cookie は、別のホストから設定できないため、植え付けが難しい。しかし saniwa の中核は、アプリケーションが接頭辞を付けたかを確認できない。このため saniwa の中核は、接頭辞を防御の前提にしない。アプリケーションに __Host- を求める設計判断 saniwa/attacker/boundary は、変えない。この能力は、設計判断 saniwa/attacker/model の攻撃者の能力に加える。攻撃者は、被害者のブラウザに認可リクエストを開始させることと、植え付けを組み合わせられる。植え付けの能力には、被害者の Cookie の値を読むことを含めない。モデルは、Cookie の値とそのダイジェストを区別しない。このため、保存先を読む攻撃者は、このモデルでは検査しない。実際の構成で植え付けがどの程度起きるかは、確認していない。認可リクエストごとの Cookie も、攻撃者が植え付けられる値である。攻撃者が始めたリクエストの値を植え付けると、被害者がそのリクエストを操作しうる。モデルでは、攻撃者が、自分が始めたリクエストの Cookie を被害者のブラウザに保存させると同時に、そのリクエストの画面を被害者のタブに開かせる。攻撃者は、ログイン状態の Cookie の植え付けも組み合わせられる。攻撃者が自分のブラウザから発行を完了しても、対象アカウントがそのブラウザにログインしていなければ、OP はコードを発行しない。モデル検査では、OP が被害者の認可コードを攻撃者への応答で渡さないことを確認した。ログイン状態の Cookie の植え付けには、ログインと新規登録で値を替えて対処する (saniwa/request/renew-login-cookie)。認可リクエストごとの Cookie の植え付けで起きる、被害者のアカウント識別子の漏えいと同意の記録は、規則では防がず、受け入れる (saniwa/attacker/planted-request-limits)。組み込むアプリケーションが Cookie を取り違える誤りも、モデル検査していない。
- 根拠にする制約:
  - session/exposure/planted-cookie 攻撃者が、知っている Cookie を被害者のブラウザに植え付ける
  - session/exposure/planted-request 攻撃者が、自分が始めたリクエストの Cookie を被害者のブラウザに植え付け、そのリクエストの画面を被害者のタブに開かせる
- 根拠にする不変条件:
  - session/invariant/attacker-cookie-without-victim-login 攻撃者が知っているどの Cookie も、被害者がログインしたセッションを指さない。攻撃者自身のアカウントでのログインは数えない
  - session/invariant/attacker-without-victim-code 攻撃者への応答で認可コードを渡したどのリクエストも、発行先のアカウントは被害者ではない

### saniwa/attacker/planted-request-limits: 認可リクエストの Cookie の植え付けで残る2つの危険を、受け入れる

- 理由: 攻撃者が、自分が始めた認可リクエストの Cookie を被害者のブラウザに植え付け、そのリクエストの画面を被害者に開かせると、被害者はそのリクエストを操作できる。saniwa は、このとき起きる次の2つの危険を防がず、受け入れると決めた。1つ目の危険は、攻撃者が被害者のアカウント識別子を知ることである。被害者がそのリクエストでログイン、アカウントの選択、同意のどれかを行うと、リクエストの対象アカウントが被害者に決まる。その後に攻撃者が同じリクエストを自分のブラウザから操作すると、OP はログインの画面を返し、認証できるアカウントとして被害者のアカウント識別子を渡す。2つ目の危険は、被害者の同意が、攻撃者が選んだクライアントと scope に記録されることである。記録された同意は、後のリクエストでも使われる。開始時のログイン状態の Cookie とも照合すれば、2つの危険を防げる場合がある。しかし、攻撃者が両方の Cookie を植え付けると、照合しても防げない。照合すると、Cookie の無いブラウザで開いた2つのタブの片方も操作できなくなる。このため saniwa は、この照合を採らなかった。どちらの危険でも、OP は被害者の認可コードを攻撃者への応答で渡さない。モデル検査では、認可コードを渡さないことと、2つの危険に到達することを確認した。RFC 6265 の 8.4 は、識別子を Cookie で植え付ける攻撃を、session fixation として3つの手順で書いている。攻撃者が自分の識別子を被害者のブラウザに移し、被害者がその識別子で操作し、攻撃者が同じ識別子でサーバーを操作する、という手順である。この節は、この脆弱性を避けることを推奨するが、対策の手段を定めていない。saniwa は、ログイン状態の Cookie では値を替えてこの推奨に従い (saniwa/request/renew-login-cookie)、認可リクエストの Cookie では従っていない。従わない理由は、上に書いた照合の欠点である。ログイン、新規登録、アカウントの選択のときに認可リクエストの Cookie の値も替える対策は、1つ目の危険を防げる見込みがあるが、まだ検査していない。OAuth と OpenID Connect の規格では、認可リクエストの Cookie を植え付ける手口の記述は、確認した範囲に見つからなかった。確認したのは、RFC 9700 の 2.1、4.7、4.11、4.16、RFC 6749 の 10.2、10.6、10.12、10.13、10.15、RFC 6819 の 4.2.3、4.2.4、4.4.1、5.3.5、OpenID Connect Core 1.0 の 3.1.2.1 から 3.1.2.6 と 16 の各節である。RFC 6749 の 10.12 は、認可エンドポイントの CSRF への対策を求めるが、認可の手続きをブラウザに結び付ける方法を定めていない。組み込むアプリケーションが Cookie の名前に __Host- の接頭辞を付けると、植え付けは難しくなる (saniwa/attacker/boundary)。
- 関係する要求: rfc6265/session/fixation
- 根拠にする制約:
  - session/exposure/planted-request 攻撃者が、自分が始めたリクエストの Cookie を被害者のブラウザに植え付け、そのリクエストの画面を被害者のタブに開かせる
- 根拠にする不変条件:
  - なし

### saniwa/authorize/grant-when-ready: 必要な操作が残っていなければコードを発行する

- 理由: 必要な操作が残っていなければコードを発行し、操作が残っていれば発行しない。ログアウトや認証の期限切れで操作が必要になったときに、発行せず操作待ちに戻す扱いも含む。この条件を定める規定は、確認した節に見当たらないため、saniwa が決めた。
- 根拠にする制約:
  - session/authorize/grant-when-ready 必要な操作が残っていなければ、コードを発行する
  - session/complete/grant-only-when-ready 必要な操作が残っていなければコードを発行し、残っていれば発行しない
- 根拠にする不変条件:
  - なし

### saniwa/browser/multiple-tabs: 利用者が複数のタブで認可を進めても、どのタブでも操作を続けられる

- 理由: 利用者は、複数のタブで認可を並行して始めることがある。別のタブの操作や応答のために画面の操作が拒否され、次の行動も示されないと、利用者はそのタブの認可を完了できない。saniwa は、この行き止まりを許さないと決めた。拒否した操作にも次の画面を返して、行き止まりを避ける (saniwa/response/next-step)。後の応答がログイン状態の Cookie を上書きしても、先のタブは自分のリクエストの Cookie を送るため、操作を続けられる (saniwa/request/cookie)。ログインと新規登録はログイン状態の Cookie の値を替えるため、応答が届く前に別のタブが古い値で送ると、ログインの画面になる (saniwa/request/renew-login-cookie)。ただし、先のタブがログインした後に上書きされた場合は、上書き後の Cookie でログインしていないため、利用者はもう一度ログインする。リクエストの期限を過ぎたタブは、操作を続けられない (saniwa/response/expired-request)。期限はリクエストごとに数えるため、あるタブの期限切れは、ほかのタブに影響しない。リクエストの Cookie が本数の上限を超えると、最も古い手続きの Cookie から削除の対象になる (saniwa/request/cookie-limit)。Cookie を削除されたタブは、操作を続けられない。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/no-stuck-tab 利用者が複数のタブで認可を進めても、どのタブも、操作を拒否されて次の行動が無い状態にならない
  - session/invariant/request-cookies-kept-within-limit ほかのリクエストの続行に使える Cookie と、今回発行する Cookie の合計が上限以下なら、開始の応答は、続行に使える Cookie の削除を指示しない

### saniwa/cancel/access-denied: 利用者が取り消したら access_denied を返す

- 理由: 再認証、同意、選択を得られないときに返すエラーとして、Core 3.1.2.1 は login_required、consent_required、account_selection_required を typically と例示するだけで、特定のコードを義務づけない。利用者が操作を取り消したときは、RFC 6749 4.1.2.1 が資源所有者が要求を拒否したときのコードと定める access_denied を返すと、saniwa が決めた。
- 関係する要求: oidc-core/prompt-consent/error-if-cannot、oidc-core/prompt-login/error-if-cannot、oidc-core/prompt-select-account/error-if-cannot、rfc6749/error-response/access-denied
- 根拠にする制約:
  - session/cancel/access-denied 利用者が取り消したら、access_denied で失敗にする
- 根拠にする不変条件:
  - なし

### saniwa/client-auth/public-without-credentials: 公開クライアントの認証情報を受け付けない

- 理由: 公開クライアントが認証情報を付けたリクエストは invalid_client で拒否する。検証できない認証情報を無視して続けると、認証に成功したとクライアントに誤解させる。
- 関係する要求: rfc6749/client-auth/public-not-relied
- 根拠にする制約:
  - session/client-auth/public 公開クライアントは、認証情報を付けない場合だけ受け付ける
  - session/token-request/client-missing 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする
  - session/token-request/presented-header Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない
- 根拠にする不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる

### saniwa/client-auth/registered-method-only: 登録した認証の方法だけを受け付ける

- 理由: 認証の方法は、クライアントごとに1つだけ登録する。client_secret が正しくても、登録と異なる方法で送られたら拒否する。登録に無い方法を受け付けると、リクエスト本文に秘密を載せるような、クライアントが選んでいない弱い送り方を許してしまう。
- 関係する要求: oidc-core/token-request/client-must-authenticate、rfc6749/client-password/request-body
- 根拠にする制約:
  - session/client-auth/basic client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける
  - session/client-auth/post client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける
- 根拠にする不変条件:
  - session/invariant/grant-authenticated 登録した方法と client_secret で認証した機密クライアントか、認証情報を付けない公開クライアントだけが、コードを交換できる。文書で登録するクライアントは、公開クライアントとして扱う

### saniwa/client-auth/unreadable-credentials: 読み取れないクライアントの認証情報は、クライアントの認証の失敗とする

- 理由: saniwa は、値の無い Authorization ヘッダー、Basic 以外の方式、復号できない Basic、形式に合わない client_secret を持つトークンリクエストを、invalid_client で拒否する。認証を試みた事実を無視すると、公開クライアントが認証情報を付けたリクエストを受け付けてしまう。クライアントが認証を試みて失敗した場合であるため、400 の invalid_request ではなく 401 の invalid_client を返す。client_secret の長さと文字集合は saniwa の制約であり、形式に合わない値は、規格の上では登録と一致しない値である。
- 関係する要求: rfc6749/token-error/invalid-client
- 根拠にする制約:
  - session/token-request/client-missing 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする
  - session/token-request/presented-body Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない
  - session/token-request/presented-header Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない
  - session/token-request/two-methods Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする
- 根拠にする不変条件:
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる

### saniwa/client-auth/unsupported-credentials: 対応しない方法の認証情報は、クライアントの認証の失敗とする

- 理由: saniwa は、client_assertion を使う JWT の認証に対応しない。client_assertion か client_assertion_type を無視すると、公開クライアントの認証の試みを、認証情報の無いリクエストとして受け付けてしまう。外側の層は、値を検証せず、対応しない方法の認証情報があることを規則に伝える。規則は、登録済みの公開クライアントを含むすべてのクライアントで、invalid_client を返す。Authorization ヘッダーか client_secret を併用したリクエストは、2つの認証の方法の併用として invalid_request にする。
- 関係する要求: oauth-cimd/client-auth/reject-credentials、rfc6749/token-error/invalid-client
- 根拠にする制約:
  - session/token-request/presented-body Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない
  - session/token-request/two-methods Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする
- 根拠にする不変条件:
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる

### saniwa/client-document/application-type-inferred: 文書に application_type が無ければ、redirect_uri から種別を決める

- 理由: 登録時の規則は、application_type の省略を web とみなし、web のクライアントに http の redirect_uri を許さない。このままでは、http のループバックだけを載せた端末のアプリの文書を拒否する。saniwa は、http のループバックの redirect_uri が1つでもあればネイティブ、無ければ web とする。文書に application_type があれば、saniwa はその値を変えない。この推定は、文書で登録するクライアントだけに使う。
- 関係する要求: oidc-dcr/application-type/default-web
- 根拠にする制約:
  - session/client-document/application-type 文書に application_type が無く、http のループバックの redirect_uri があれば、ネイティブクライアントとする
- 根拠にする不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない

### saniwa/client-document/at-start: 文書は認可の開始の入力として渡し、コードの交換では取得しない

- 理由: 文書を状態に保存すると、認証していないリクエストが、保存する記録を増やせる。saniwa は、文書を開始の入力として検証し、受け入れた結果を、認可リクエストと認可コードが持つ client_id、redirect_uri、code_challenge に残す。文書で登録するクライアントとして始めたリクエストの認可コードは、開始で文書を受け入れたときだけ存在する。交換は、認可コードに束縛した値と照合し、文書を取得しない。この結果、一度も使われていない client_id で交換すると、invalid_client でなく invalid_grant になる。クライアントが文書を変更しても、進行中のリクエストは、開始のときに受け入れた redirect_uri で続く。文書から削除した redirect_uri は、認可リクエストと認可コードの期限までは使われる。文書による登録を使う配備では、認可リクエストの有効期間を600秒程度にする。
- 関係する要求: oauth-cimd/client-auth/reject-credentials、oauth-cimd/discovery-error/token-endpoint
- 根拠にする制約:
  - session/client-auth/document-client 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする
- 根拠にする不変条件:
  - session/invariant/document-client-code-bound 認可コードの出どころは、登録済みの client_id では事前の登録であり、ほかの client_id では文書である。文書で登録するクライアントの認可コードは、開始で文書を受け入れたリクエストに発行したものだけである。この認可コードは、そのリクエストの client_id、redirect_uri、code_challenge に束縛され、code_challenge を必ず持つ

### saniwa/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗だけを返す

- 理由: documentRegistration は、client_id が文書の URL として正しいか、応答の状態コード、読み取りの可否、文書の client_id との一致、秘密と鍵、認証の方式、グラントと応答の種類、redirect_uri の IP アドレスの表記、登録時の規則の順に調べる。草案は順序を定めない。client_id の URL を最初に調べるのは、文書の URL になりえない client_id に、文書の内容によらず登録内容を返さないためである。外側の層が isClientIdentifierUrl を呼ばずに文書を取得しても、規則が拒否する。応答と文書の client_id を次に調べるのは、別の URL の文書の内容を理由として返さないためである。失敗の理由は、ログと、クライアントの開発者の調査に使う。組み込むアプリケーションは、失敗の理由を利用者の画面に表示しない。
- 根拠にする制約:
  - session/client-document/check-order 文書の検証は順に行い、最初に見つけた失敗を返す
  - session/client-document/redirect-address-uninterpretable 解釈できない redirect_uri は、登録時の規則が拒否する
  - session/client-document/registration 文書から作った登録内容は、登録時の規則に適合する
  - session/client-document/status 文書の応答の状態コードは 200 である
- 根拠にする不変条件:
  - なし

### saniwa/client-document/deregistered-client-codes: 認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する

- 理由: client_id が URL の機密クライアントの登録を取り消すと、saniwa はその client_id を、文書で登録するクライアントとして扱う。取り消しの前に発行した認可コードは、有効期限まで残る。文書で登録するクライアントは、認証情報なしで認証に成功する。saniwa は以前、code_challenge の無いコードだけを拒否していた。この規則は、盗んだコードだけを持つ者は code_verifier を知らないという前提に立っていた。この前提は、攻撃者が code_challenge を選ぶ場合に成り立たない。攻撃者は、自分の code_challenge を付けた認可の URL を被害者に開かせることができる。登録がある間は、攻撃者は漏れたコードを得ても、client_secret が無いので交換できない。登録が取り消されると、攻撃者は認証情報なしで認証を通り、自分の code_verifier でコードを交換できる。このため saniwa は、認可コードに発行元のリクエストの出どころを記録する。saniwa は、交換のときのクライアントの出どころと一致しないコードを、invalid_grant で拒否する。saniwa は、この拒否の応答を、コードに束縛した値の不一致と同じにする。saniwa は、登録の取り消しの前に発行した認可コードを交換しない。文書で登録するクライアントを事前に登録した場合も、saniwa は登録の前に発行した認可コードを交換しない。RFC 6819 の 5.2.3.6 は、クライアントの秘密を失効させて、発行済みの認可コードを無効にする対策を書いている。saniwa は、登録の取り消しでも、取り消しの前の認可コードを無効にする。文書で始めるリクエストには code_challenge が必須なので、文書の出どころの認可コードは必ず code_challenge を持つ。このため saniwa は、交換のときに、文書で登録するクライアントの code_challenge の有無を別に確認しない。残る動作がある。発行済みのアクセストークンは、登録の取り消しの後も、有効期限まで使える。saniwa は、出どころの確認を、使用済みかの判定より前に行う。このため、登録の取り消しの後に使用済みのコードを提示する者がいても、saniwa は invalid_grant を返し、そのコードから発行したトークンを失効させない。RFC 6749 の 4.1.2 は、認可コードが2回以上使われたときに、発行済みのトークンを失効させることを SHOULD で求める。saniwa は、出どころが異なるコードの再提示には、この失効を適用しない。登録の取り消しの後は、認証情報を持たない第三者も認証を通るので、この失効を適用すると、第三者が正規のトークンを失効させられるためである。この代わりに saniwa は、正規の利用者の漏れたコードが登録の取り消しの後に再提示されても、トークンを失効させない。運営者が登録を残したまま認証の方式を公開クライアントに変えると、出どころは変わらないので、saniwa は変更の前の認可コードを拒否しない。
- 根拠にする制約:
  - session/code/revoke-tokens 再提示されたコードから発行したトークンを失効させる
  - session/exchange/issued-client-before-replay 使用済みかを調べる前に、コードの発行先のクライアントと出どころを確認し、どちらかが異なれば invalid_grant を返してコードもトークンも変えない
  - session/exchange/registration-source 認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する
- 根拠にする不変条件:
  - session/invariant/document-client-code-bound 認可コードの出どころは、登録済みの client_id では事前の登録であり、ほかの client_id では文書である。文書で登録するクライアントの認可コードは、開始で文書を受け入れたリクエストに発行したものだけである。この認可コードは、そのリクエストの client_id、redirect_uri、code_challenge に束縛され、code_challenge を必ず持つ

### saniwa/client-document/encoded-dot-segments: パーセントエンコードしたドットも、パスのドットの要素として拒否する

- 理由: 草案は . と .. の要素を禁じるが、%2e の表記に触れない。HTTP のライブラリが %2e%2e を .. と解釈すると、外側の層が取得する URL は client_id と異なる URL になる。このため saniwa は、. の全部か一部を %2e か %2E で書いた要素も拒否する。
- 関係する要求: oauth-cimd/url/no-dot-segments
- 根拠にする制約:
  - session/client-identifier/dot-segment パスの要素が . か .. を表す。ドットは %2e か %2E でもよい
- 根拠にする不変条件:
  - なし

### saniwa/client-document/fetch-conditions: 文書の取得を安全に行うことは、外側の層の要求とする

- 理由: 認可の開始は認証なしで呼べるため、誰でも外側の層に URL を取得させられる。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレスに接続しない。確認と接続で名前を別々に解決すると、その間に答えを変えられる。IPv4 のアドレスを埋め込んだ IPv6 のアドレスも確認する。外側の層は、要求に Cookie、利用者の情報、Referer を付けず、TLS の証明書を検証し、取得の時間に上限を設ける。外側の層は、送信元と取得先ごとに取得の回数を制限し、同じ URL の同時の取得を1回にまとめ、取得を状態の保存のトランザクションの外で行う。規則は通信しないため、これらの条件を確認していない。
- 関係する要求: oauth-cimd/discovery/no-redirect-following、oauth-cimd/ssrf/no-loopback-in-production、oauth-cimd/ssrf/special-use-addresses
- 根拠にする制約:
  - session/client-identifier/parts 解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない
- 根拠にする不変条件:
  - なし

### saniwa/client-document/given-by-host: 外側の層が文書を取得し、規則は応答の状態コードと読み取った項目を検証する

- 理由: 規則は純粋関数であり、通信できない。外側の層は、client_id の文字列を変えずに取得先の URL とし、リダイレクトを追従せず、受け取った状態コードをそのまま規則に渡す。外側の層は、本文を JSON のオブジェクトとして読めないか、本文が maxDocumentBytes を超えるか、規則が使う項目の型か形式が合わなければ、文書を読み取れなかったと規則に伝える。外側の層が、形式に合わない項目を、項目が無いものとして渡してはならない。規則は、無い認証の方式を none とみなし、無い application_type を redirect_uri から決めるため、誤った文書を受け入れるおそれがある。
- 関係する要求: oauth-cimd/discovery/no-redirect-following、oauth-cimd/discovery/other-status、oauth-cimd/document/fetched-url
- 根拠にする制約:
  - session/client-document/readable 外側の層が読み取れなかった文書は、受け入れない
  - session/client-document/status 文書の応答の状態コードは 200 である
- 根拠にする不変条件:
  - なし

### saniwa/client-document/maximum-bytes: 読み取る文書の上限の5キロバイトを、5120バイトとする

- 理由: 草案は5キロバイトを勧めるが、1キロバイトが1000バイトか1024バイトかを定めない。saniwa は、受け入れる文書の多い1024バイトを選ぶ。規則は文書の大きさを測らない。外側の層が上限を読み、超えた文書を読み取れなかったものとして規則に渡す。
- 関係する要求: oauth-cimd/document-size/limit、oauth-cimd/document-size/recommended
- 根拠にする制約:
  - session/client-document/maximum-bytes クライアントのメタデータ文書として読み取る上限を5120バイトとする
- 根拠にする不変条件:
  - なし

### saniwa/client-document/presentation: 文書で登録したクライアントの操作の画面と発行の完了の要求に、client_id のホスト名と redirect_uri の宛先を渡す

- 理由: 文書の名前とロゴは、クライアントの自己申告である。ホスト名は、文書を公開できる者を示す。saniwa は、画面の応答にホスト名を含め、自己申告の名前を渡さない。同意の画面だけでなく、ログイン、アカウントの選択、新規登録の画面にも渡す。利用者が認証情報を入力する前に、相手を示すためである。組み込むアプリケーションは、発行の完了の要求を受けて、確認の画面を表示する場合がある。このため saniwa は、発行の完了の要求にも、同じ値を含める。client_id と redirect_uri は、ポートを持てる。利用者は、同じホストの別のポートで文書を公開する者を、ホスト名だけでは区別できない。このため saniwa は、client_id と redirect_uri の URL に書かれたポートを渡し、ポートがあれば組み込むアプリケーションが表示する。CIMD の 10.6 は、client_id のホスト名の表示を SHOULD で求めるが、ポートの表示を求めない。ポートを渡すことは、saniwa の設計判断である。saniwa は URI を正規化しないので、URL に既定の 443 が書かれていれば 443 を渡し、ポートが書かれていなければ None を渡す。redirect_uri が利用者の端末のアプリに届くなら、端末の別のアプリが、ほかのクライアントの client_id を使って認可コードを受け取れる。このため saniwa は、端末のアプリに届く可能性を渡し、組み込むアプリケーションが警告を表示する。可能性があるとするのは、https 以外のスキームと、ループバックのホストである。独自スキームは端末のアプリを起動し、https のループバックも端末にコードを送る。https の名前がループバックのアドレスに解決されるかと、端末のアプリが https の URL を引き受けるかは、規則では判定できない。必要な操作が無いリクエストでは、画面を出さずに認可コードをリダイレクトで返す。利用者がログイン済みで、同意を記録済みの場合である。この場合、利用者はホスト名も警告も見ない。国際化ドメイン名は xn-- の表記のまま渡す。登録済みのクライアントの表示名は、組み込むアプリケーションが持つ。
- 関係する要求: oauth-cimd/display/hostname
- 根拠にする制約:
  - session/client-document/loopback-destination redirect_uri のホストが 127.0.0.1、[::1]、localhost か、末尾の要素が localhost の名前なら、スキームによらず、利用者の端末のアプリに届く可能性があると示す
  - session/client-document/non-https-destination redirect_uri のスキームが https でなければ、利用者の端末のアプリに届く可能性があると示す
  - session/client-document/presented 文書で登録するクライアントには、client_id のホスト名とポートと、redirect_uri のホスト名、ポート、スキームを、画面に渡す
  - session/client-document/presented-parts 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
- 根拠にする不変条件:
  - session/invariant/discovered-client-presented 文書で登録するクライアントのリクエストのすべての操作の画面と発行の完了の要求は、client_id のホスト名とポート、redirect_uri のホスト名、ポート、スキーム、利用者の端末のアプリに届く可能性を含む。登録済みのクライアントの画面と発行の完了の要求は、これらを含まない

### saniwa/client-document/public-client-only: 文書で登録するクライアントの認証の方式は none だけとする

- 理由: saniwa は、公開鍵によるクライアント認証に対応していない。文書は誰でも読めるため、共有の秘密も使えない。このため saniwa は、none を選べる文書だけを受け入れ、クライアントを公開クライアントとして扱う。private_key_jwt だけを挙げた文書は、対応する方式が無いものとして拒否する。
- 関係する要求: oauth-cimd/client-auth/abort-unsupported、oauth-cimd/client-auth/select-supported
- 根拠にする制約:
  - session/client-auth/document-client 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする
  - session/client-document/none-selectable 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない
- 根拠にする不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない
  - session/invariant/document-client-code-bound 認可コードの出どころは、登録済みの client_id では事前の登録であり、ほかの client_id では文書である。文書で登録するクライアントの認可コードは、開始で文書を受け入れたリクエストに発行したものだけである。この認可コードは、そのリクエストの client_id、redirect_uri、code_challenge に束縛され、code_challenge を必ず持つ

### saniwa/client-document/redirect-address-notation: 文書の https の redirect_uri では、127.0.0.1 と [::1] 以外の IP アドレスを受け入れない

- 理由: ブラウザは、127.1、2130706433、0x7f.0.0.1、[0:0:0:0:0:0:0:1]、[::ffff:127.0.0.1] をループバックのアドレスと解釈する。127.0.0.2 のような 127.0.0.0/8 のほかのアドレスも、利用者の端末を指す。表記を1つずつ判定すると、漏れた表記で、端末のアプリに届くことを利用者に示せない。このため saniwa は、表記を判定する代わりに、文書に IP アドレスの redirect_uri があれば文書を拒否する。インターネット上の IP アドレスを使う https の redirect_uri も拒否する。正しい表記の 127.0.0.1 と [::1] は受け入れ、端末のアプリに届く可能性があると示す。IPv4 の表記は、ホストの最後の要素が数字を含むかで見分ける。公開の最上位ドメインの名前で数字を含むのは、xn-- で始まる国際化ドメイン名だけであるため、xn-- を含む要素は除く。この判定は、最後の要素に数字を含むホスト名を、IP アドレスでなくても拒否する。app1 のような1要素のホスト名と、独自の最上位ドメインが該当する。CIMD の文書は公開のホスト名を使う前提のため、saniwa はこの制限を受け入れる。https でない redirect_uri は、表記によらず、端末のアプリに届く可能性があると示す。この条件は、文書で登録するクライアントだけに使う。
- 根拠にする制約:
  - session/client-document/loopback-destination redirect_uri のホストが 127.0.0.1、[::1]、localhost か、末尾の要素が localhost の名前なら、スキームによらず、利用者の端末のアプリに届く可能性があると示す
  - session/client-document/redirect-address 文書の https の redirect_uri のホストは、127.0.0.1 と [::1] を除き、IP アドレスの表記でない
  - session/client-document/redirect-addresses 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記が1つでもあれば、受け入れない
  - session/redirect-uri/address-host ホストがコロンを含むか、最後の要素が数字を含み xn-- を含まなければ、IP アドレスとみなす
  - session/redirect-uri/digit-in-label 要素を 0 から 9 のどれかで区切ると、2つ以上に分かれる
- 根拠にする不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない

### saniwa/client-document/registered-first: 登録済みの client_id では、文書より登録内容を優先する

- 理由: 事前に登録したクライアントも、https の URL を client_id に使える。文書を優先すると、URL の内容を変えられる者が、登録済みの redirect_uri とクライアント認証を変更できる。このため saniwa は、登録済みの client_id では、渡された文書を見ない。外側の層は、登録済みの client_id の文書を取得しない。
- 根拠にする制約:
  - session/client-auth/known-client 登録済みのクライアントは、文書で登録できる client_id でも、登録内容で認証する
  - session/client-document/not-registered 登録済みの client_id には、文書を使わない
  - session/destination/registered-first client_id が登録済みなら、渡された文書によらず、登録内容を使う
  - session/registration-source/preregistered 登録済みの client_id の出どころは事前の登録とし、登録済みでない client_id の出どころは文書とする
- 根拠にする不変条件:
  - session/invariant/registered-destination-kept 登録済みのクライアントのリクエストは、渡された文書の内容によらず、redirect_uri が登録内容と一致しないときだけ、リダイレクトを伴わない失敗になる

### saniwa/client-document/registration-source: 同意、認可の手続き、認可コードに、クライアントの登録内容の出どころを記録して確認する

- 理由: client_id が同じでも、事前の登録の内容と文書の内容は、別の者が決められる。saniwa が2つの出どころを区別しないと、次の攻撃が起きる。1つ目の攻撃は、利用者の操作を待つ認可リクエストがある間に、登録が取り消されるか、設定が Disabled になる場合に起きる。利用者は操作を続けられ、saniwa は同意を記録して認可コードを発行する。文書で登録するクライアントでは、画面からホスト名と端末のアプリの警告も消える。区別しない場合、操作を待つ間に文書から登録へ切り替わると、登録に無い redirect_uri に認可コードが届く。区別しない場合、操作を待つ間に登録から文書へ切り替わると、saniwa は文書と照合していない redirect_uri を使う。2つ目の攻撃は、URL の client_id の登録が取り消された後に起きる。同じ URL に文書を公開した第三者は、登録に対する以前の同意を再利用し、画面を出さずに認可コードを受け取る。このため saniwa は、認可リクエストと同意の記録に出どころを持たせ、同じ出どころの同意だけを使う。saniwa は、操作、取り消し、発行の完了、操作の画面の表示、リダイレクトする失敗の再表示のたびに、リクエストが今も有効かを判定する。事前の登録で始めたリクエストは、client_id が登録済みで、redirect_uri が今の登録内容と一致する間だけ有効である。文書で始めたリクエストは、saniwa がその client_id に文書を使う間だけ有効である。saniwa は、有効でないリクエストの操作を NotPending で拒否し、画面の要求には UnknownClient の画面を返す。saniwa はリダイレクトしない。saniwa は、別のブラウザにクライアントの状態を知らせないために、ブラウザの照合と期限の確認の後でこの判定を行う。saniwa は、認可コードにも出どころを記録し、交換のときに確認する。認可コードの確認の理由は、設計判断 saniwa/client-document/deregistered-client-codes に書く。saniwa は、発行済みのアクセストークンには出どころの確認を適用しない。RFC 7592 の 2.3 は、クライアントを削除したら、その client_id を認可エンドポイントとトークンエンドポイントで使えなくし、既存の authorization grant を無効にするよう推奨する。saniwa は RFC 7592 の登録の管理に対応しないが、この記述を参考にした。CIMD の 10.4 は、URL の支配を失うと第三者がクライアントの身元を得ると書くが、認可サーバーの対策を定めていない。saniwa は、CIMD の -03、RFC 7591 の 5、RFC 7592 の 2.3、RFC 6749 の 10.2、RFC 6819 の 4.2.3 と 5.2.3 と 5.2.4、OpenID Connect Core 1.0 の 3.1.2.4 を確認した。この範囲に、操作を待つリクエストの扱いを直接定める記述は見つからなかった。残る危険がある。同じ出どころのまま文書の所有者や内容が変わると、saniwa は以前の同意を再利用する。登録を取り消した後に同じ client_id をもう一度登録すると、saniwa は以前の登録に対する同意を再利用する。組み込むアプリケーションは、登録を取り消すときに、そのクライアントの同意の記録を削除する必要がある。
- 関係する要求: rfc6749/client-impersonation/repeated-requests
- 根拠にする制約:
  - session/consent/missing 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める
  - session/registration-source/preregistered 登録済みの client_id の出どころは事前の登録とし、登録済みでない client_id の出どころは文書とする
  - session/request/registered-destination-kept 事前の登録で始めたリクエストは、redirect_uri が今の登録内容と一致する間だけ有効である
  - session/request/still-document 文書で始めたリクエストは、client_id に文書を使う間だけ有効である
  - session/request/still-registered 事前の登録で始めたリクエストは、client_id が今も登録済みの間だけ有効である
  - session/request/validity-by-source リクエストが今も有効かは、開始時の出どころごとに判定する
  - session/response/registration-withdrawn 開始時の出どころでクライアントが有効でないリクエストには、操作の画面も失敗のリダイレクトも返さず、未知のクライアントの画面を返す
  - session/response/withdrawn-by-state 発行済みのリクエストの応答は、クライアントの有効性で変えない
  - session/response/withdrawn-redirect 失敗のリクエストは、リダイレクトで返すと決めたものだけを、クライアントの有効性で判定する
- 根拠にする不変条件:
  - session/invariant/consent-required 必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウント、クライアント、登録内容の出どころの組の同意が記録されている

### saniwa/client-document/scope-by-setting: 文書で登録するクライアントに許可する scope は、文書の値を使わず、OP の設定で決める

- 理由: 文書はクライアント自身が書くため、文書の scope の値を根拠にすると、クライアントが自分に権限を与えることになる。saniwa は、文書の scope の値を読まず、設定 documentClientScopes の値を登録内容の scope とする。既定は openid だけとし、ほかの scope は配備ごとに加える。設定が openid を含まなければ、OP を起動させない。
- 関係する要求: rfc6749/scope/client-identity、rfc9700/access-token/minimum-privilege
- 根拠にする制約:
  - session/client-document/scopes 文書で登録するクライアントに許可する scope は openid だけとし、文書の scope の値は使わない
  - session/config/document-client-scopes 文書で登録するクライアントに許可する scope は openid を含む
- 根拠にする不変条件:
  - なし

### saniwa/client-document/screens: 文書の取得が一時的に失敗した場合と、文書を受け入れない場合は、異なる理由の画面を HTTP 400 で返す

- 理由: 文書が無い場合は、時間をおいた再試行で成功することがある。検証に失敗した場合は、クライアントの提供元が文書を直すまで成功しない。利用者への案内が異なるため、saniwa は、画面の理由を ClientDocumentUnavailable と ClientDocumentRejected に分ける。設定が Disabled の場合と、client_id が文書の URL として正しくない場合は、UnknownClient とする。どの場合もリダイレクトしない。認可エンドポイントで返す状態コードを、草案は定めない。リクエストが指定した URL の失敗でサーバーのエラーを増やさないよう、saniwa は 400 を返す。検証の失敗の詳細は画面に示さず、外側の層が documentRegistration の結果をログに残す。CIMD の -03 の 6.1 は、通信の失敗とタイムアウトを一時的な失敗の例に挙げ、取得できたが不正な文書を恒久的な失敗とする。同じ節は、状態コードごとの分類を定めていない。このため saniwa が分類を決めた。saniwa は、状態コードが 408、429、500 から 599 の場合を一時的な失敗とし、画面の理由を ClientDocumentUnavailable とする。saniwa は、404 と 410 を含むほかの 200 以外の状態コードと、文書の検証の失敗を、ClientDocumentRejected とする。RFC 9110 は、503 を一時的な過負荷か保守とし、408 では再送を認める。RFC 6585 は、429 で待ち時間を示せるとする。RFC 9110 は、500、502、504 が一時的か恒久的かを書いていない。saniwa は、サーバー側の失敗は再試行で成功する場合があると判断して、これらを一時的な失敗に含めた。404 は、一時的か恒久的かを示さない状態コードである (RFC 9110 の 15.5.5)。saniwa は、404 は client_id の誤りで返ることが多いと判断して、提供元への連絡を案内する側に残した。
- 関係する要求: oauth-cimd/client-auth/abort-unsupported、oauth-cimd/discovery-error/abort、oauth-cimd/discovery-error/no-redirect
- 根拠にする制約:
  - session/client-document/temporary-status 文書の応答の状態コードが 408、429、500から599のいずれかなら、一時的な失敗とする
  - session/destination/document-rejected 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない
  - session/destination/document-unavailable 文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない
  - session/http/page-reason リダイレクトできない失敗の理由を、そのまま画面に示す
- 根拠にする不変条件:
  - session/invariant/document-failure-screen リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無いか取得が一時的に失敗した場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、信頼しない宛先への失敗をリダイレクトで返さない場合、どちらの方法でも登録できない client_id の場合で異なる

### saniwa/client-document/setting: 文書による登録を使うかは、配備ごとに設定で決める

- 理由: 文書による登録を使うと、事前に登録していないクライアントも認可リクエストを始められる。外側の層は、リクエストが指定した URL に接続することになる。この2つを受け入れるかは配備ごとに異なるため、saniwa は、設定 clientIdMetadataDocuments で Disabled か Enabled を選ばせる。Disabled では、文書を渡しても、登録済みでない client_id を拒否する。設定を真偽の値にしないのは、Go の実装が、真偽の値の設定漏れを検出できないためである。saniwa は、設定に従って、対応の有無をメタデータに明示する。
- 関係する要求: oauth-cimd/server-metadata/support
- 根拠にする制約:
  - session/client-document/enabled 設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す
  - session/config/client-id-metadata-documents クライアントのメタデータ文書による登録を使うかを、配備ごとに決める
  - session/request/still-document 文書で始めたリクエストは、client_id に文書を使う間だけ有効である
- 根拠にする不変条件:
  - session/invariant/document-support-announced 登録済みでないクライアントに、操作を求めるか、コードを発行するなら、メタデータは文書による登録への対応を示す

### saniwa/client-document/untrusted-destination: 文書で登録するクライアントの redirect_uri を信頼せず、開始の失敗をリダイレクトで返さない

- 理由: 文書は誰でも公開できる。開始の失敗をリダイレクトで返すと、攻撃者は、誤ったパラメーターや prompt=none のリンクを利用者に開かせるだけで、利用者を自分のサイトへ移動させられる。RFC 9700 の 4.11.2 は、この攻撃を挙げ、信頼する redirect_uri にだけ自動でリダイレクトするよう求める。saniwa は、文書で登録するクライアントの開始の失敗では、理由を UntrustedDestination とする画面を返す。画面は失敗を知らせるだけで、redirect_uri へ進む選択を設けない。prompt=none が禁じるのは、認証と同意の画面である。失敗を知らせる画面は、利用者に操作を求めない。OpenID Connect Core 1.0 の 3.1.2.6 は、redirect_uri が有効なら、エラーを redirect_uri へ返すことを求める。文書で登録するクライアントには、この要求を適用しない。クライアントは、開始の失敗を受け取れない。受け付けたリクエストを利用者が画面で操作した後の失敗は、ホスト名を画面に渡した後なので、リダイレクトで返す。クライアントが有効でなくなった場合は、リダイレクトしない。このため、残る危険がある。利用者がログインの前か後に手続きを取り消すと、OP は信頼しない宛先へエラーをリダイレクトする。RFC 9700 の 4.11.2 は、利用者が拒否したときのリダイレクトも悪用の例に挙げる。saniwa は、この危険を受け入れる。prompt=none で、利用者がログイン済みで同意済みなら、認可コードをリダイレクトで返す。
- 関係する要求: rfc9700/open-redirector/inform-user、rfc9700/open-redirector/precautions、rfc9700/open-redirector/trusted-only
- 根拠にする制約:
  - session/http/page-reason リダイレクトできない失敗の理由を、そのまま画面に示す
  - session/start/failure-kept リダイレクトを伴わない失敗は、理由を変えない
  - session/start/trusted-destination 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである
- 根拠にする不変条件:
  - session/invariant/document-failure-screen リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無いか取得が一時的に失敗した場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、信頼しない宛先への失敗をリダイレクトで返さない場合、どちらの方法でも登録できない client_id の場合で異なる
  - session/invariant/untrusted-failure-not-redirected 文書で登録するクライアントのリクエストが、利用者の操作なしに失敗したとき、応答はリダイレクトしない

### saniwa/client-document/unused-properties: 規則が使わない項目を無視し、client_name も規則に渡さない

- 理由: 草案は、文書の未知の項目の扱いを定めない。RFC 7591 は、登録のリクエストの未知の項目を無視するよう求めるが、草案は、この要求を文書に適用すると書いていない。saniwa は、同じ扱いを選ぶ。拒否すると、ほかの認可サーバー向けの項目を持つ文書を使えないためである。client_name も使わない。DSL の文字列は ASCII に限るため、日本語の名前を表せない。
- 関係する要求: rfc7591/metadata/unknown-ignored
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - なし

### saniwa/client-document/url-check-only: client_id の URL の判定は、登録の有無と設定を見ない

- 理由: isClientIdentifierUrl は、client_id の文字列だけを判定する。事前に登録したクライアントも https の URL を client_id に使えるため、URL として正しいことは、文書を取得してよいことを意味しない。取得してよいかは、登録の有無と設定も見る usesMetadataDocument が判定する。この規則は通信も名前の解決もしないため、ホストが特別用途の IP アドレスを指すかを判定しない。ホストが IP アドレスの client_id も拒否しない。草案は、IP アドレスのホストを禁じていない。この規則は、saniwa が知らない、信頼するほかの認可サーバーとリソースサーバーの識別子とも比べない。この2つの確認は、外側の層が行う。
- 関係する要求: oauth-cimd/ssrf/special-use-addresses、oauth-cimd/url/confusion
- 根拠にする制約:
  - session/client-identifier/parts 解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない
- 根拠にする不変条件:
  - なし

### saniwa/client-document/value-names: 文書の認証の方式、grant_types、response_types の値は、長さと文字の種類を制限せずに受け取る

- 理由: RFC 7591 は、認証の方式の名前に絶対 URI を認め、grant_types の値に URN を挙げる。リクエストとメタデータの値の上限を文書にも使うと、対応しない長い名前が1つあるだけで、none を選べる文書を読み取れなくなる。草案は、対応しない方式が残っていても誤りとしないよう求める。規則は文書の値を等価比較するだけなので、空でない文字列をそのまま受け取る。長さは、文書の大きさの上限 (maxDocumentBytes) が制限する。外側の層が対応しない値を除いて渡す形にはしない。規則は、単数形の方式が複数形に含まれるかと、共有の秘密を使う方式があるかを、文書の値そのもので判定する。
- 関係する要求: oauth-cimd/client-auth/ignore-unsupported、oauth-cimd/client-auth/method-listed、oauth-cimd/restrictions/shared-secret-methods
- 根拠にする制約:
  - session/client-document/supported-grant-types 文書の grant_types のうち対応する値は、トークンエンドポイントが対応する grant_type と同じとする
  - session/client-document/supported-response-types 文書の response_types のうち対応する値は、認可リクエストで対応する response_type と同じとする
- 根拠にする不変条件:
  - なし

### saniwa/client-secret/bounds: client_secret は、43文字以上256文字以下の base64url の文字列とする

- 理由: 256ビットの乱数を base64url にすると43文字になる。形式に合わない client_secret を提示したトークンリクエストは、checkTokenRequest が invalid_client で拒否する。このため、短い値を登録しても認証に使えない。長さは乱数であることを保証しないため、client_secret は純粋関数の外側で乱数から作る。この外側の層は未実装で、DSL から設計し直す。上限は、過大な入力を照合の前に拒否するために置く。
- 関係する要求: rfc6749/client-password/brute-force、rfc6749/credentials/no-guessing
- 根拠にする制約:
  - session/client-secret/format client_secret は43文字以上256文字以下の base64url の文字列である
- 根拠にする不変条件:
  - なし

### saniwa/client-secret/equality: client_secret を、ダイジェストの等価比較で照合する

- 理由: 登録には client_secret の SHA-256 のダイジェストだけを持つ。提示された値のダイジェストを計算し、登録と比べる。比較にかかる時間から分かるのはダイジェストの一部だけで、そこから client_secret を求めることはできない。
- 関係する要求: rfc6749/client-password/brute-force
- 根拠にする制約:
  - session/client-auth/basic client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける
  - session/client-auth/post client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける
- 根拠にする不変条件:
  - なし

### saniwa/client/application-type-not-client-type: application_type を client type と混ぜない

- 理由: application_type (web、native) は、クライアントのアプリの種類である。RFC 6749 の機密クライアントと公開クライアントの区別 (client type) とは別の概念である。ネイティブアプリは公開クライアントに分類されるが、2つを同じ値で表すと、公開クライアントの web アプリや、インスタンスごとの秘密を払い出されたネイティブアプリを表せない。saniwa は2つを混ぜず、client type は登録した認証の方法で表す。
- 関係する要求: oidc-dcr/application-type/native-schemes
- 根拠にする制約:
  - session/registration/application-type-default application_type が省略されていれば web とする
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する
- 根拠にする不変条件:
  - なし

### saniwa/client/native-public-only: ネイティブクライアントの認証情報の登録を拒否する

- 理由: アプリに含めて配布した秘密は、利用者が取り出せる。インスタンスごとの秘密を払い出す仕組みは saniwa に無く、配布した共有の秘密と区別できないため、ネイティブクライアントには認証情報の登録を許さない。Dynamic Client Registration を扱うときに見直す。
- 関係する要求: rfc8252/client-auth/no-shared-secret、rfc8252/native/registered-as-native
- 根拠にする制約:
  - session/registration/native-public-client ネイティブクライアントは、認証情報を登録しない
- 根拠にする不変条件:
  - なし

### saniwa/client/type-from-authentication: クライアントの種別を、登録した認証の方法で表す

- 理由: 認証情報を登録したクライアントを機密クライアント、登録していないクライアントを公開クライアントとして扱う。種別と認証の方法を別々に登録すると、認証情報を持たない機密クライアントのような矛盾した登録を表せてしまう。
- 関係する要求: rfc8252/registration/record-client-type
- 根拠にする制約:
  - session/client-auth/public 公開クライアントは、認証情報を付けない場合だけ受け付ける
  - session/pkce/public-required 公開クライアントには、設定によらず PKCE を必須とする
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する
- 根拠にする不変条件:
  - なし

### saniwa/code/lifetime: 認可コードの有効期間を2秒とする

- 理由: 規格は、認可コードを短時間で失効させること (RFC 6749 4.1.2) と、最長10分を推奨することだけを定め、具体的な値は定めない。モデル検査の論理時刻で期限切れに到達できるよう、10分以下の値として2秒 (論理時刻の2目盛り) と決めた。
- 関係する要求: rfc6749/code/expire-shortly、rfc6749/code/max-lifetime
- 根拠にする制約:
  - session/code/lifetime 認可コードの有効期間を、最長10分以下の2秒とする
- 根拠にする不変条件:
  - なし

### saniwa/config/checked-at-start: 設定値が条件に反すれば、OP を起動させない

- 理由: 登録済みのクライアントとコードの有効期間は、配備ごとに設定で渡す。規格の規則はこれらの値が正しいことを前提にする。規則に反する値で動かすと、検査した性質が成り立たないため、起動のときに確かめて拒否する。
- 根拠にする制約:
  - session/config/access-token-lifetime アクセストークンの有効期間は、1秒以上1時間以下とする
  - session/config/code-lifetime 認可コードの有効期間は、1秒以上10分以下とする
  - session/config/document-client-scopes 文書で登録するクライアントに許可する scope は openid を含む
  - session/config/endpoints エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない
  - session/config/id-token-lifetime ID Token の有効期間は、1秒以上86400秒以下とする
  - session/config/issuer 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない
  - session/config/registered-clients 登録時の規則に反するクライアントを、設定で受け付けない
  - session/config/request-cookie-limit リクエストの Cookie の本数の上限は、2以上49以下とする
  - session/config/request-lifetime 認可リクエストの有効期間は、1秒以上86400秒以下とする
- 根拠にする不変条件:
  - なし

### saniwa/config/server-uris: 発行者の識別子とエンドポイントは、設定で渡す

- 理由: 発行者の識別子とエンドポイントの URL は配備ごとに異なる。URL の文字列を組み立てる規則は持たず、完成した URL を渡す。https で、userinfo とフラグメントを含まないことを、起動のときに確かめる。
- 関係する要求: oidc-core/id-token/iss-url
- 根拠にする制約:
  - session/config/endpoints エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない
  - session/config/endpoints-value エンドポイントの URL を、配備ごとに決める
  - session/config/issuer 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない
  - session/config/issuer-value 発行者の識別子を、配備ごとに1つ決める
  - session/server-uri/absolute 発行者の識別子とエンドポイントは、絶対 URI として解釈できる文字列である
  - session/server-uri/interpretation 解釈できない発行者の識別子とエンドポイントは、失敗として返す
  - session/server-uri/plain-https 発行者の識別子とエンドポイントは https の URL で、クエリもフラグメントも userinfo も含まない
- 根拠にする不変条件:
  - なし

### saniwa/consent/all-scopes: 同意は、求められた scope のすべてに対して1度に与える

- 理由: 一部の scope だけに同意する選択は設けない。同意しない場合は、取り消しとして access_denied を返す。画面に示す scope は、認可リクエストが持つ。
- 関係する要求: oidc-core/prompt-consent/ask
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - なし

### saniwa/consent/displayed-account: 同意は、同意画面に表示したアカウントについてだけ受け付ける

- 理由: 同意画面を表示している間に、別のタブの操作で対象アカウントが替わることがある。表示したアカウントを確認せずに受け付けると、利用者があるアカウントについて与えた同意を、別のアカウントの同意として記録してしまう。saniwa は、表示したアカウントを同意の操作に含め、現在の対象と異なれば拒否すると決めた。拒否の応答には、現在の対象を示す新しい画面を返す。
- 根拠にする制約:
  - session/consent/displayed-account 同意画面に表示したアカウントが、現在の対象アカウントと異なれば、同意を受け付けない
- 根拠にする不変条件:
  - なし

### saniwa/consent/required-without-record: 求められた scope のすべてに同意が無ければ、同意を必須とする

- 理由: 同意が無ければ prompt が無くても同意を必須とする。prompt が無いときの同意の扱いは確認した節に見当たらないため、saniwa が決めた。同意は、アカウント、client_id、登録内容の出どころ、scope の組で記録する。以前より広い範囲を求められたら、もう一度同意を求める。
- 関係する要求: oidc-core/prompt-consent/ask、rfc9700/access-token/minimum-privilege
- 根拠にする制約:
  - session/consent/missing 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める
- 根拠にする不変条件:
  - session/invariant/consent-required 必要な同意なしにコードを発行しない。求められた scope のすべてに、発行したアカウント、クライアント、登録内容の出どころの組の同意が記録されている
  - session/invariant/disclosure-limited UserInfo が利用者の情報を返すのは、発行してから有効期間が過ぎておらず、失効もしていないアクセストークンに対してだけである。返すのは、コードを発行した利用者の、認可リクエストが求めて利用者が同意した scope のクレームだけである。誰がトークンを持っているかによらない

### saniwa/cors/outside-generated-code: CORS の許可の判定とヘッダーは、生成するコードに含めない

- 理由: saniwa は、CORS の許可の判定とヘッダーを生成するコードに含めず、参考実装の HTTP の層に置く。理由は、CORS がブラウザと HTTP の層の間の取り決めで状態と規則の結果に影響せず、生成の対象に HTTP の層がまだ無いためである。この決定により、生成したコードを組み込むアプリケーションは、CORS を自分で実装する必要がある。許可の範囲はアプリケーションごとに異なる可能性がある。参考実装は、Discovery と JWKS を全オリジンに許可する。参考実装は、トークンエンドポイントと UserInfo を特定のオリジンに許可する。そのオリジンは、クライアント認証を使わない登録済みの web クライアントが持つ https のリダイレクト URI のオリジンである。参考実装は、認可エンドポイントでは CORS に対応しない。参考実装は、対象のクライアント全体のオリジンの和集合で許可を判定する。プリフライトの要求には client_id が無い。参考実装は、実際の要求でもオリジンとクライアントの組を照合しない。そのため、あるクライアントのオリジンのページは、別のクライアント宛ての応答も読み取れる。RFC 10017 の6.3.3.4節は、組の照合を可能な方法として説明し、必須としていない。CORS は応答の読み取りを制御する仕組みである。CORS は認可や CSRF の対策ではない。saniwa が確認した標準は、RFC 9700 の2.6節、RFC 10017 の6.3.3.4節、OpenID Connect Core 1.0 の5.3節、OpenID Connect Discovery 1.0 の3章と4章である。saniwa は、RFC 6749、RFC 6750、RFC 6819、RFC 8414 には CORS の記述を見つけていない。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - なし

### saniwa/discovery/by-rule: メタデータは、設定と、検証に使う定数から作る

- 理由: 公開する内容と実際の動作が食い違わないようにする。省略すると true とみなされる項目と、対応しない機能は、false を明示する。
- 関係する要求: oidc-discovery/metadata/request-uri-default
- 根拠にする制約:
  - session/claim-name/format クレームの名前は1文字以上64文字以下の ASCII の文字列である
  - session/client-document/enabled 設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す
  - session/metadata-value/format メタデータの値は1文字以上64文字以下の ASCII の文字列である
  - session/support/challenge-methods 対応する code_challenge_method を S256 だけとし、メタデータで公開する
  - session/support/grant-types 対応する grant_type を authorization_code だけとする
  - session/support/request-object request と request_uri に対応しないことを、メタデータで明示する
  - session/support/response-types 対応する response_type を code だけとする
  - session/support/scopes 対応する scope を openid、profile、email、address、phone とし、メタデータで公開する
  - session/support/signing-algorithms ID Token の署名のアルゴリズムを RS256 だけとする
  - session/user-info/subject-claim scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する
- 根拠にする不変条件:
  - session/invariant/metadata-consistent メタデータの issuer は、発行した ID Token の iss と認可応答の iss に一致する。操作待ちかコード発行済みのリクエストが使う response_type と code_challenge_method は、メタデータにある

### saniwa/discovery/distinct-endpoints: エンドポイントの URL は、互いに異なる

- 理由: 同じ URL を2つの用途に使うと、リクエストをどちらで処理するか決まらない。
- 根拠にする制約:
  - session/config/endpoints エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない
- 根拠にする不変条件:
  - なし

### saniwa/duration/range: 期間は0秒以上とし、上限は整数の型の範囲とする

- 理由: max_age の上限を定める文は、OpenID Connect Core 1.0 の確認した範囲に見つからなかった。saniwa は、期間の型に独自の上限を置かず、生成する4言語で共通の整数の型の上限 (2^53−1 秒) まで受け付ける。独自の上限を置くと、その上限を超える max_age を指定した正当な認可リクエストを、saniwa が受け付けられないためである。saniwa は、負の期間と、整数の型の範囲を超える期間を、型に合わない値として扱う。設定で渡す有効期間は現在時刻に足すため、saniwa は、設定ごとの規則で有効期間の上限を決める。
- 根拠にする制約:
  - session/duration/range 期間は、0秒以上 2^53−1 秒以下の整数である
- 根拠にする不変条件:
  - なし

### saniwa/exchange/authenticate-before-code: 認可コードを調べる前にクライアントを認証する

- 理由: クライアント認証に失敗したリクエストは、認可コードの状態を調べずに拒否し、発行済みのトークンも失効させない。使用済みのコードを知るだけの第三者が、機密クライアントのトークンを失効させることを防ぐ。公開クライアントは認証しないため、この保護を受けない。
- 関係する要求: rfc6749/code/revoke-tokens-on-reuse
- 根拠にする制約:
  - session/exchange/client-authenticated 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す
  - session/token-request/client-authenticated クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする
- 根拠にする不変条件:
  - session/invariant/replay-revokes-tokens 認証に成功した発行先のクライアントが再提示したコードのトークンは有効でない
  - session/invariant/revoked-only-by-authenticated トークンが失効しているなら、そのコードを、トークンの発行先のクライアントが認証に成功して再提示した事実がある。認証に失敗した再提示では失効させない

### saniwa/exchange/issued-client-before-replay: 使用済みかを調べる前にコードの発行先のクライアントかを確認し、失効させるのは発行先のクライアントが再提示したときに限る

- 理由: 順序は、クライアント認証、発行先のクライアントと出どころの確認、使用済みかの判定とする。使用済みのコードを知る攻撃者が、別のクライアントや認証情報の要らない公開クライアントを名乗って提示しても、被害者のクライアントのトークンは失効しない。発行先と異なるクライアントの提示は invalid_grant とし、コードもトークンも変えない。残る危険は、公開クライアントが client_id を名乗るだけで認証されないことである。その公開クライアントに発行した使用済みのコードを知る攻撃者は、公開クライアントとして提示して、そのトークンを失効させられる。この危険を受け入れる代わりに、再提示の検知を発行先のクライアントに限り、ほかのクライアントによるトークンの失効を防ぐ。
- 関係する要求: rfc6749/code/revoke-tokens-on-reuse
- 根拠にする制約:
  - session/code/revoke-tokens 再提示されたコードから発行したトークンを失効させる
  - session/exchange/issued-client-before-replay 使用済みかを調べる前に、コードの発行先のクライアントと出どころを確認し、どちらかが異なれば invalid_grant を返してコードもトークンも変えない
- 根拠にする不変条件:
  - session/invariant/replay-revokes-tokens 認証に成功した発行先のクライアントが再提示したコードのトークンは有効でない
  - session/invariant/revoked-only-by-issued-client トークンが失効しているなら、そのコードを、コードの発行先のクライアントが認証に成功して再提示した事実がある。ほかのクライアントの提示では失効させない

### saniwa/id-token/acr: 認証の水準は、設定で1つまで渡す

- 理由: acr の値は、この OP で設定の時刻より後のすべてのログインが満たす認証の水準を表す。複数の認証の方法がある場合は、すべてのログインが満たす水準だけを設定できる。方法ごとに違う acr を返すには、ログインの記録に方法を加える変更が必要である。新規登録も認証とみなし、同じ水準に含める。別のタブで再ログインしても、設定の時刻より後のログインはどれも同じ水準なので acr の値は変わらない。この場面の記述は、RFC 9700、RFC 6749 の10章、RFC 6819、Core の16章と17章、Discovery の7章、RFC 9470 の9節、RFC 8176 の4節と5節、RFC 6711 の7節に見つからなかった。設定は値と時刻の組とし、片方だけは渡せない。時刻は「この時刻より後のログインは、すべてこの水準を満たす」ことを表す。ID Token の acr は、認証の時刻がこの時刻より後の場合だけ返す。水準を上げるときは時刻も変えるため、古いログインに新しい水準を返さない。切り替えと同じ秒のログインは、どちらの水準か区別できないため acr を省く。複数のサーバーの時計がずれている場合や、古い設定のサーバーが残っている場合は、古い水準のログインの時刻が設定の時刻より後になり得る。規則では検出できないため、組み込む側が、全サーバーの切り替えが終わった時刻に時計のずれの最大を加えた値を渡す。値が無ければ、ID Token の acr、acr_values_supported、claims_supported の acr をすべて省く。値はスキームを持つ URI だけとし、登録名と "0" は受け付けない。フラグメントを含む URI は拒否しない。RFC 3986 の absolute-URI より広いが、値は組み込む側だけが決めるため受け入れる。
- 関係する要求: oidc-core/id-token/acr、oidc-core/id-token/acr-registered-name、oidc-discovery/metadata/acr-values-supported
- 根拠にする制約:
  - session/acr-value/format 認証の水準を表す値は、スキームを持つ URI である
  - session/config/authentication-context 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める
  - session/discovery/acr-claim 認証の水準を設定した場合だけ、claims_supported に acr を加える
  - session/discovery/acr-values 認証の水準を設定した場合だけ、その値を acr_values_supported で公開する
  - session/id-token/acr-after-switch 認証の時刻が設定の時刻より後の場合だけ、設定の値を acr にする
  - session/id-token/acr-unconfigured 認証の水準を設定していなければ、acr を返さない
- 根拠にする不変条件:
  - session/invariant/acr-announced 交換で作る ID Token の acr は、メタデータの acr_values_supported に含まれ、その場合の claims_supported は acr を含む。認証の水準を設定していなければ、acr_values_supported は省き、claims_supported は acr を含まない
  - session/invariant/acr-matches-login 交換で作るすべての ID Token の acr は、認証の時刻が設定の時刻より後なら設定の値で、そうでなければ省く。認証の水準を設定していなければ省く

### saniwa/id-token/acr-values: acr_values で要求された値を満たせなくても、認可を続ける

- 理由: Core の 3.1.2.1 は、acr_values を任意の要求とする。Core の 15.1 は、指定されてもエラーにしないことを最低限の対応とする。返す値は設定の値であり、要求された値をそのまま返すことはない。RFC 9470 には対応しない。RFC 9470 の7節は、acr_values_supported の公開を acr_values に従う合図とする。このため、公開が対応の表明と読まれ、クライアントが同じ要求を繰り返す可能性がある。この可能性は受け入れ、文書に書く。
- 関係する要求: oidc-core/auth-request/acr-values-voluntary、oidc-core/server-mti/acr-values、rfc9470/acr-values/necessary、rfc9470/metadata/honor-signal
- 根拠にする制約:
  - session/config/authentication-context 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める
- 根拠にする不変条件:
  - なし

### saniwa/id-token/auth-time-always: auth_time は、max_age の有無によらず ID Token に含める

- 理由: max_age が無いときに含めるかは任意である。常に含めれば、含める条件の誤りが起きず、クライアントは認証の新しさをいつでも確かめられる。
- 関係する要求: oidc-core/id-token/auth-time、oidc-core/max-age/auth-time-claim
- 根拠にする制約:
  - session/auth-time/recorded 最後の認証の時刻を認可コードに記録する
- 根拠にする不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である

### saniwa/id-token/kept-with-token: ID Token の内容は、交換で作るアクセストークンの記録に持たせる

- 理由: 交換の結果は、次の状態に保存したトークンの記録から読む。ID Token の内容を同じ記録に持たせると、どのコードと認証から作ったかを検査できる。署名した文字列は保存しない。署名は、内容が決まった後に純粋関数の外側で行う。この外側の層は未実装で、DSL から設計し直す。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/id-token-bound ID Token の内容は、発行者、コードを発行した利用者、交換したクライアント、利用者を認証した時刻、認証リクエストの nonce と一致する。発行時刻は交換の時刻で、有効期限はその後である

### saniwa/id-token/lifetime: ID Token の有効期間は、設定で渡し、既定を1時間とする

- 理由: Core は exp の値を定めない。ID Token の有効期間は、クライアントとの間で認証の結果を受け渡すのに足りればよい。利用者のセッションの長さとは関係しない。0秒では受け取った時点で無効になるため、1秒以上とする。saniwa は、有効期間を発行時刻に足して exp を作るため、86400秒 (1日) を上限とする。この上限は、規格に根拠が無い。
- 関係する要求: oidc-core/id-token/exp
- 根拠にする制約:
  - session/config/id-token-lifetime ID Token の有効期間は、1秒以上86400秒以下とする
  - session/id-token/lifetime ID Token の有効期間を1時間とする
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
  - session/login/no-selection-any-account 選択済みのアカウントが無ければ、登録済みのどのアカウントも認証できる
  - session/login/selected-account 選択済みのアカウントがあれば、そのアカウントだけが認証できる
  - session/response/login-required-by-selection 選択済みのアカウントがあれば、そのアカウントを必須とする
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

- 理由: そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた。同意に時間がかかると、ID Token の auth_time から max_age を超えた後に発行する場合がある。クライアントが auth_time を検査すると、この ID Token を拒否しうる。規則は変えない。
- 関係する要求: oidc-core/max-age/reauthenticate
- 根拠にする制約:
  - session/max-age/login-not-older ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である
  - session/max-age/no-request-authentication リクエスト内の認証の記録が無ければ、認証していないとする
  - session/max-age/record-of-account リクエスト内の認証の記録は、対象アカウントのものだけを残す
  - session/max-age/request-login-recorded このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている
- 根拠にする不変条件:
  - session/invariant/max-age-honored 発行時点の認証からの経過時間が max_age を超えないか、そのリクエスト内で対象アカウントが認証した

### saniwa/model/client-identifier-representatives: client_id の URL の解釈と、パスのドットの要素の判定を、代表値の対応表で検査する

- 理由: Quint は URL の解釈と文字列の分割を直接表せない。このため、モデル検査は、代表の client_id と部品の対応表を使う。単体テストが、対応表と具体定義の一致を確認する。
- 根拠にする制約:
  - session/model/client-identifier-parse-table client_id の URL の解釈を、代表の client_id と部品の対応表に置き換える
  - session/model/dot-segment-table パスのドットの要素の判定を、パスの代表値の対応表に置き換える
- 根拠にする不変条件:
  - なし

### saniwa/model/client-secret-representatives: client_secret を2つの代表値で検査する

- 理由: 照合は等価比較だけなので、一致する値と一致しない値があれば判定の分岐をすべて通る。
- 根拠にする制約:
  - session/model/client-secret-representatives client_secret を代表値で検査する
- 根拠にする不変条件:
  - なし

### saniwa/model/digest-tables: ダイジェストの計算を、代表値の対応表に置き換えて検査する

- 理由: 規則は、ダイジェストを計算して等価比較するだけで、値の中身を見ない。攻撃者は、値を知らなければダイジェストの元の値を示せない。この性質は SHA-256 と256ビットの乱数に依存し、モデルでは前提とする。状態数を抑えるため、複数の認可リクエストが同じ代表値の Cookie の値を持つ検査範囲がある。照合は値の一致だけを見るため、偽の違反にはならない。ログイン状態の Cookie の値は6個の代表値を持つ。モデルは、使った値のキーを消さず、キーのある値をログインの移し先にしない。ブラウザの振る舞いを含まない検査範囲は、移し先をキーの無い代表値から自由に選ぶ。これらの検査範囲のうちログインを含むものは、状態数を抑えるため識別子を3個にし、1回の実行で2回までのログインと新規登録を探索する。ブラウザの振る舞いを含む検査範囲は、開始で発行する値をリクエストの識別子の順に、ログインで替える値を入れ替えの回数の順に決める。どちらの検査範囲も、値を使い切った後のログインは探索しない。保存の層がキーを消した後の動作は、検査していない。
- 根拠にする制約:
  - session/model/access-token-representatives アクセストークンを代表値で検査する
  - session/model/authorization-code-representatives 認可コードを代表値で検査する
  - session/model/browser-digest-table ブラウザを識別する Cookie の値のダイジェストを、代表値の対応表に置き換える
  - session/model/browser-secret-representatives ブラウザを識別する Cookie の値を代表値で検査する
  - session/model/client-secret-digest-table client_secret のダイジェストを、代表値の対応表に置き換える
  - session/model/code-digest-table 認可コードのダイジェストを、代表値の対応表に置き換える
  - session/model/request-digest-table 認可リクエストごとの Cookie の値のダイジェストを、代表値の対応表に置き換える
  - session/model/request-secret-representatives 認可リクエストごとの Cookie の値を代表値で検査する
  - session/model/secret-digest-representatives client_secret のダイジェストを代表値で検査する
  - session/model/token-digest-table アクセストークンのダイジェストを、代表値の対応表に置き換える
- 根拠にする不変条件:
  - なし

### saniwa/model/document-publishers: 検査では、正直なクライアントの client_id を名乗る文書を、正直なクライアントだけが公開する

- 理由: 攻撃者は、自分の URL に任意の文書を公開できる。正直なクライアントの URL から攻撃者の文書が返ることは、TLS の検証と、外側の層が取得先の URL を変えないことで防ぐ。検査は、正直なクライアントの client_id と攻撃者の redirect_uri を組み合わせた文書を選ばない。攻撃者の文書が正直なクライアントの URL から返る場合は、文書の client_id が異なるときだけを検査する。
- 関係する要求: oauth-cimd/document/fetched-url
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/document-client-admitted 文書で登録するクライアントのリクエストは、文書の条件をすべて満たし、redirect_uri が文書にあるときだけ、操作を求めるか、コードを発行する。この条件を満たし、ほかのパラメーターも正しく、prompt=none なら利用者がログイン済みで同意済みのリクエストは、失敗にならない

### saniwa/model/logical-time: 期間を論理時刻の目盛りとして扱う

- 理由: Quint では期間を整数として扱う。秒の単位の換算と値の範囲は検査しない。
- 根拠にする制約:
  - session/model/duration-integer 期間を整数の論理時刻で扱う
- 根拠にする不変条件:
  - なし

### saniwa/model/oidc-representatives: ID Token と HTTP の応答に使う文字列を、代表値で検査する

- 理由: 規則は、これらの文字列を等価比較するか、そのまま写すだけである。一致する値と一致しない値があれば、判定の分岐をすべて通る。
- 根拠にする制約:
  - session/model/acr-representatives 認証の水準を表す値を代表値で検査する
  - session/model/address-member-name-representatives 住所のメンバーの名前を代表値で検査する
  - session/model/address-text-representatives 住所の文字列を代表値で検査する
  - session/model/birthdate-representatives 生年月日を代表値で検査する
  - session/model/challenge-method-representatives code_challenge_method を代表値で検査する
  - session/model/claim-name-representatives クレームの名前を代表値で検査する
  - session/model/client-state-representatives 認可リクエストの state を代表値で検査する
  - session/model/display-text-representatives 表示用の文字列を代表値で検査する
  - session/model/email-address-representatives メールアドレスを代表値で検査する
  - session/model/error-code-representatives エラーコードを代表値で検査する
  - session/model/grant-type-representatives grant_type を代表値で検査する
  - session/model/granted-scope-representatives 応答の scope を代表値で検査する
  - session/model/granted-scope-table 与えた scope の連結を、32通りの対応表に置き換える
  - session/model/header-value-representatives 応答のヘッダーの値を代表値で検査する
  - session/model/language-tag-representatives 言語を代表値で検査する
  - session/model/metadata-value-representatives メタデータの値を代表値で検査する
  - session/model/nonce-representatives nonce を代表値で検査する
  - session/model/phone-number-representatives 電話番号を代表値で検査する
  - session/model/registered-scopes-table 登録する scope の解析を、代表値の対応表に置き換える
  - session/model/requested-scopes-table scope の分解を、代表値の対応表に置き換える
  - session/model/response-type-representatives response_type を代表値で検査する
  - session/model/scope-param-representatives scope を代表値で検査する
  - session/model/scope-token-representatives scope の1つの値を代表値で検査する
  - session/model/server-uri-parse-table 発行者の識別子とエンドポイントの解釈を、既定の設定の URI と部品の対応表に置き換える
  - session/model/server-uri-representatives 発行者の識別子とエンドポイントを代表値で検査する
  - session/model/time-zone-representatives タイムゾーンを代表値で検査する
  - session/model/web-uri-representatives profile、picture、website の URIを代表値で検査する
- 根拠にする不変条件:
  - なし

### saniwa/model/prompt-representatives: prompt の文字列を代表値で検査する

- 理由: Quint は文字列の分解を直接表せないため、検査には代表値の入力と結果の対応表を使う。代表値の対応表が具体定義と一致することは、モデル検査の外で検証する。
- 根拠にする制約:
  - session/model/prompt-param-representatives prompt の文字列を代表値で検査する
  - session/model/prompt-parse-table prompt の分解を代表値の対応表に置き換える
- 根拠にする不変条件:
  - なし

### saniwa/model/request-expiry-clamp: モデルの最大の時刻を超える期限を、1つの値にまとめて検査する

- 理由: リクエストを受け付けるかを決める規則は、期限を現在時刻と比べるだけである。モデルの時刻は maxTime を超えないため、maxTime を超える期限は、どれもモデルの中では過ぎない。saniwa は、状態数を抑えるため、モデルの中だけで、maxTime を超える期限を maxTime + 1 に置き換える。置き換えた期限から求めた Max-Age の秒数は、実際の秒数と異なる。リクエストの Cookie の本数の規則は、期限どうしも比べる。異なる期限が同じ値に置き換わると、規則は、実際より多くの Cookie をモデルの中で削除の対象にする場合がある。異なる期限を正しく比べることは、置き換わらない期限と置き換わる期限の組み合わせと、評価器の単体テストで確認する。期限の時刻と Max-Age の秒数が設定の有効期間と一致することは、評価器の単体テストで確認する。
- 根拠にする制約:
  - session/model/request-expiry-clamp モデルの最大の時刻を超える認可リクエストの期限を、1つの値にまとめる
- 根拠にする不変条件:
  - なし

### saniwa/model/uri-parts-representatives: redirect_uri の解釈を代表の値と部品の対応表で検査する

- 理由: Quint は URI の解釈を直接表せないため、検査には代表の redirect_uri と、その部品 (スキーム、ホスト、ポート、パス、クエリ) の対応表を使う。対応表が参照実装の解釈と一致することは、モデル検査の外で検証する。
- 根拠にする制約:
  - session/model/address-host-table IP アドレスのホストの判定を、ホストの代表値の対応表に置き換える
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
  - session/response/next-step 操作待ちなら、次に必要な操作の画面を返し、必要な操作が済んでいれば、発行の完了を求める
  - session/target/ready-or-login 必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める
- 根拠にする不変条件:
  - session/invariant/operation-progress 期限内の操作待ちのリクエストで、次に必要な操作を受け付けられるアカウントで実行すると、必要な操作は後の段階に進むか、完了か失敗になる。必要な操作が済んでいれば、発行を完了できる。登録できるアカウントが残っていない prompt=create は除く

### saniwa/parameter/absent-not-applied: 省略できるパラメーターが無いときは、それに基づく規則を適用しない

- 理由: max_age や id_token_hint など省略できるパラメーターが無いときは、そのパラメーターに基づく規則を適用しない。規格は、パラメーターが指定された場合の挙動だけを定めているため。
- 関係する要求: oidc-core/id-token-hint/error-if-other-user、oidc-core/max-age/reauthenticate
- 根拠にする制約:
  - session/hint/absent-no-mismatch id_token_hint が無ければ、不一致としない
  - session/max-age/absent-keeps-prompts max_age が無ければ、prompt を変えない
  - session/max-age/absent-not-expired max_age が無ければ、期限切れとしない
  - session/target/selectable-without-hint id_token_hint が無ければ、ログイン済みのすべてのアカウントを選択できる
- 根拠にする不変条件:
  - なし

### saniwa/parameter/bounds: nonce、scope、response_type、code_challenge_method の長さに上限を設ける

- 理由: 読み込む値と保存する値の大きさに上限を設ける。規格は長さの上限を定めない。文字は ASCII に限る。上限を超える値は、形式に合わないパラメーターとして扱う。空の値は、パラメーターが無いものとして扱う。
- 関係する要求: oidc-core/id-token/nonce
- 根拠にする制約:
  - session/challenge-method/format code_challenge_method は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
  - session/client-state/format 認可リクエストの state は1文字以上2048文字以下の ASCII の文字列である
  - session/grant-type/format grant_type は256文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
  - session/nonce/format nonce は1文字以上512文字以下の ASCII の文字列である
  - session/response-type/format response_type は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
  - session/scope-param/format scope は1024文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
  - session/scope-token/format scope の1つの値は1024文字以下の ASCII の文字列である
- 根拠にする不変条件:
  - なし

### saniwa/parameter/check-order: パラメーターは、形式、request と request_uri、response_type、scope、code_challenge_method の順に確かめる

- 理由: 誤りが2つ以上あるとき、どのエラーを返すかを規格は定めない。いつも同じエラーを返すために順序を決める。宛先は、これらより先に確かめる。
- 根拠にする制約:
  - session/parameter/malformed 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする
  - session/start/parameter-rejected 宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーの失敗にする
- 根拠にする不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する

### saniwa/parameter/malformed: 宛先以外のパラメーターが形式に合わないか重複していれば、invalid_request で拒否する

- 理由: HTTP のリクエストを読む側は、client_id と redirect_uri 以外のパラメーターについて、値を規則の型に変換できないか、同じ名前のパラメーターが2つ以上あれば、その事実だけを StartParams.malformed で規則に渡す。リダイレクトしてエラーを返せるかは宛先の検証で決まるため、規則が判定する。client_id か redirect_uri を1つの値として読み取れない場合、HTTP のリクエストを読む側は StartParams を作らず、readDestination が画面の理由を決める。
- 関係する要求: rfc6749/authorization-endpoint/parameter-once、rfc6749/error-response/invalid-request
- 根拠にする制約:
  - session/parameter/malformed 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする
- 根拠にする不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する

### saniwa/pkce/s256-only: code_challenge_method は S256 だけに対応し、省略も拒否する

- 理由: plain は、認可リクエストを読める攻撃者から認可コードを守れない。省略は plain を意味するため、code_challenge があって方法が無いリクエストも、対応しない方法の要求として invalid_request で拒否する。code_challenge が無ければ、方法だけがあっても無視する。
- 関係する要求: rfc7636/code-challenge-method/default、rfc7636/code-challenge-method/unsupported-error
- 根拠にする制約:
  - session/pkce/method-supported code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない
  - session/support/challenge-methods 対応する code_challenge_method を S256 だけとし、メタデータで公開する
- 根拠にする不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する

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
  - session/client-identifier/interpretation URL として解釈できない client_id は、失敗として返す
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
  - session/client-identifier/interpretation URL として解釈できない client_id は、失敗として返す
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
  - session/client-identifier/interpretation URL として解釈できない client_id は、失敗として返す
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
- 根拠にする不変条件:
  - なし

### saniwa/redirect-uri/no-trailing-dot-host: ホストが末尾のドットで終わる redirect_uri を、すべてのスキームで拒否する

- 理由: RFC 3986 の構文では、client.example. や localhost. は登録名として正しい。しかしブラウザは、末尾のドットを無視して localhost. を localhost と同じ名前に、127.0.0.1. を 127.0.0.1 に解決する。saniwa は正規化しないため、これらはループバックの表記にも localhost の警告の対象にも当たらず、規則を回避できる。このため、ホストが末尾のドットで終わる URI は、すべてのスキームで解釈の失敗として拒否する。先頭のドット (.localhost) と、途中の空の要素 (a..b) は、末尾のドットを使った規則の回避にならないため、拒否しない。
- 関係する要求: rfc3986/comparison/simple-string-identical、rfc8252/loopback/any-port
- 根拠にする制約:
  - session/client-identifier/interpretation URL として解釈できない client_id は、失敗として返す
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
  - session/client-identifier/interpret client_id を、redirect_uri と同じ契約で部品に分ける
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
  - session/server-uri/interpret 発行者の識別子とエンドポイントの URI を、redirect_uri と同じ契約で部品に分ける
  - session/uri-parts/fragment URI のフラグメントは ASCII の文字列である
  - session/uri-parts/host URI のホストは ASCII の文字列である
  - session/uri-parts/host-label ホストを区切った要素は ASCII の文字列である
  - session/uri-parts/path URI のパスは ASCII の文字列である
  - session/uri-parts/path-segment パスを区切った要素は ASCII の文字列である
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
  - session/client-identifier/interpret client_id を、redirect_uri と同じ契約で部品に分ける
  - session/client-identifier/interpretation URL として解釈できない client_id は、失敗として返す
  - session/client-identifier/not-issuer client_id は、自分の発行者の識別子と異なる
  - session/client-identifier/uninterpretable URL として解釈できない client_id は、クライアントのメタデータ文書の URL ではない
  - session/redirect-uri/equal-except-port ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない
  - session/redirect-uri/interpret redirect_uri を元の文字列の部分文字列に分ける。構文に合わない文字列と、パーセントエンコードを含むホストと、小文字でないスキームとホストと、末尾のドットで終わるホストと、ホストの無い http は失敗とする
  - session/redirect-uri/interpretation 解釈できない redirect_uri は、失敗として返す
  - session/redirect-uri/unparseable-no-match 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
  - session/registration/uri-interpretable redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
  - session/server-uri/interpret 発行者の識別子とエンドポイントの URI を、redirect_uri と同じ契約で部品に分ける
  - session/server-uri/interpretation 解釈できない発行者の識別子とエンドポイントは、失敗として返す
- 根拠にする不変条件:
  - なし

### saniwa/registration/fixed-clients: 登録済みのクライアントを検査用の固定値とする

- 理由: クライアント c1 は application_type を省略し (web になる)、https://client.example/callback を登録する。c2 は web で、その末尾にスラッシュを足した値を登録する。c3 はネイティブで、独自スキームの com.example.app:/callback と http://127.0.0.1:8080/callback と https://127.0.0.1:8443/callback を登録する。c4 は web で、https://127.0.0.1:8443/callback を登録する。末尾のスラッシュだけが違う値、独自スキーム、ループバックのポートだけが違う値、web のクライアントの loopback のホストと、ネイティブクライアントの https の loopback のホスト (ポートの例外の対象にならない) を、完全一致の検査が区別できるようにするため、saniwa が決めた。
- 根拠にする制約:
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する
- 根拠にする不変条件:
  - なし

### saniwa/registration/scope-values: 登録する scope に対応しない値があれば、無視せず誤りにする

- 理由: 登録する値は、組み込むアプリケーションかその管理者が決める。誤った値を無視すると、許可したつもりの scope が許可されず、原因がトークン応答の scope にしか現れない。このため saniwa は、登録する値の文字列を解析する規則で、対応しない値を失敗にする。空の要素と同じ値の重複は、認可リクエストの scope と同じく扱う。
- 関係する要求: rfc6749/scope/client-identity
- 根拠にする制約:
  - session/registration/scope-unknown-rejected 登録する scope に対応しない値があれば、無視せず失敗にする
- 根拠にする不変条件:
  - なし

### saniwa/request/authorization-outcome: 認可の結果をリクエストの状態に対応づける

- 理由: 認可の結果のうち、操作待ちは操作待ちの状態に、発行はコードの発行済みの状態に、拒否は失敗の状態に対応づける。結果と状態の対応を定める規定は、確認した節に見当たらないため、saniwa が決めた。
- 根拠にする制約:
  - session/start/authorization-outcome 認可の結果を、リクエストの状態に対応づける
- 根拠にする不変条件:
  - なし

### saniwa/request/carry-accounts-on-renewal: 値を替えるときは、ログイン済みの別のアカウントを引き継ぎ、古い値を空にする

- 理由: 1つのブラウザに複数のアカウントがログインしていると、値を替えたときに、認証していないアカウントの扱いが決まらない。saniwa は、別のアカウントも新しい値に引き継ぎ、古い値のログイン状態を空にすると決めた。saniwa は、古い値のキーを、使用済みと分かるように残す。引き継がないと、利用者は別のアカウントでもう一度ログインすることになる。古い値にログインを残すと、その値を知る攻撃者がログイン状態を使える。古い値から引き継ぎ先をたどる手段も設けない。たどれると、植え付けた値が、ログインしたセッションにまた届くためである。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/renewal-keeps-accounts ログインと新規登録で Cookie の値を替えると、新しい値は、認証したアカウントと、前の値でログイン済みだったすべてのアカウントを持つ。前の値は空になり、ほかの値は変わらない

### saniwa/request/cookie: 認可リクエストごとの Cookie の値の一致で、操作を受け付ける

- 理由: ログイン状態の Cookie の値でブラウザを照合すると、Cookie の無いブラウザで2つのタブを開いたときに、後の応答が先の値を上書きする。上書きされると、先のタブは操作できなくなる。このため saniwa は、認可リクエストの開始の応答で、そのリクエスト専用の Cookie の値を発行する。操作と完了は、この値のダイジェストがリクエストに記録した値と一致するときだけ受け付ける。照合の手段を指定した規定は、確認した節に見当たらないため、saniwa が決めた。開始と同時に完了か失敗したリクエストには、使わない Cookie を残さないように値を返さない。リクエストが期限内の操作待ちで値のダイジェストが一致すれば、同じ値で開始を呼び直したときも値を返す。組み込むアプリケーションが保存に成功した後に応答を失うと、ブラウザは値を受け取っていない。呼び直しで値を返さなければ、利用者はそのリクエストを操作できないためである。値を受け取るのは、記録したダイジェストと一致する値を示した呼び出し元だけなので、別のリクエストの値は漏れない。放置したタブの Cookie は、次の2つの規則で減らす。Cookie の有効期間は、規則がリクエストの期限までの残り秒数で決める (saniwa/request/cookie-max-age)。Cookie の本数は、開始のたびに規則が上限と比べ、削除する Cookie を応答で指示する (saniwa/request/cookie-limit)。完了、取り消しなどの開始以外の操作では、規則は Cookie の削除を指示しない。使い終わった Cookie は、次の開始で削除の対象になる。組み込むアプリケーションは、応答がリダイレクトなら、次の開始を待たずに Cookie を削除できる。Cookie の名前にリクエストの識別子を使う場合、組み込むアプリケーションは、識別子をパディングの無い base64url にする。saniwa は識別子の文字の種類を制限しないためである。
- 根拠にする制約:
  - session/request/same-browser 操作は、リクエストの開始時に発行した Cookie の値を示すブラウザからだけ受け付ける
  - session/response/no-request-cookie-without-request リクエストが無ければ、リクエストの Cookie の値を返さない
  - session/response/request-cookie-match リクエストの Cookie の値は、そのダイジェストがリクエストに記録した値と一致するときだけ返す
  - session/response/request-cookie-pending リクエストの Cookie の値は、開始したリクエストが操作待ちのときだけ返す
- 根拠にする不変条件:
  - session/invariant/foreign-browser-denied 開始時に発行した Cookie の値を示さない操作で、リクエストが進まず、コードも発行しない
  - session/invariant/request-cookie-matches-request 開始の応答は、開始が状態に反映されたかによらず、リクエストが期限内の操作待ちで、値のダイジェストが一致するときだけ、リクエストの Cookie の値を返す

### saniwa/request/cookie-limit: リクエストの Cookie が上限を超えるときは、新しい開始を拒否せず、期限の早い Cookie から削除させる

- 理由: 利用者が手続きを放置すると、リクエストの Cookie がブラウザに溜まり、ブラウザとサーバーの上限に達するおそれがある。本数の上限を定める要求は、取得したデータに見当たらないため、saniwa が決めた。組み込むアプリケーションは、開始のたびに、ブラウザが送ったリクエストの Cookie を規則に渡す。規則は、削除する Cookie の識別子を開始の応答で返し、アプリケーションがブラウザから削除する。saniwa は、上限に達したときに新しい開始を拒否する案を採らなかった。拒否すると、攻撃者が被害者のブラウザに開始を繰り返させたときに、被害者は期限まで認可を始められない。古い Cookie を削除すると、最も古い手続きは続けられなくなるが、利用者はその手続きを最初からやり直せる。今回の開始で Cookie を発行するときは、規則は、その1本を含めて上限に収める。Cookie を発行しないときは、送られた Cookie だけを上限に収める。規則は、期限が遅い Cookie から順に残す。順序は期限だけで決め、識別子の大小を使わない。識別子の順序は手続きの新しさを表さず、文字列の比較の結果が4言語で異なるおそれもあるためである。このため、期限が同じ秒の Cookie は、残せる本数を超えると、まとめて削除の対象になる。アプリケーションは、上限を設定 requestCookieLimit で渡す。saniwa は、2以上49以下の上限だけを受け付ける。下限は、2つのタブで手続きを並行して進められる本数である。上限は、ブラウザが1つのドメインに少なくとも50本の Cookie を保存すると想定し、ログイン状態の Cookie の1本を除いた本数である。saniwa は、主要なブラウザとサーバーの実際の上限を確認していない。アプリケーションは、使用するサーバーのヘッダーの大きさの上限に合わせて、上限を決める。モデル検査では、リクエスト3個で上限を超えられるように、上限を2とする。
- 根拠にする制約:
  - session/config/request-cookie-limit リクエストの Cookie の本数の上限は、2以上49以下とする
  - session/request/cookie-limit 1つのブラウザに残すリクエストの Cookie の本数の上限を、2本とする
  - session/response/count-issued-request-cookie この開始で Cookie を発行するときは、発行する1本を含めて上限に収める
  - session/response/drop-request-cookies-of-same-expiry 期限が同じ Cookie は、識別子で順序を決めず、まとめて落とす
  - session/response/earliest-request-expiry 本数に数える Cookie の新旧は、リクエストの期限で比べる
  - session/response/retain-newer-request-cookie 候補の数が残せる本数以下なら、候補をすべて残す
  - session/response/skip-older-request-cookie 落とした Cookie と期限が同じか、それより早い Cookie は残さない
- 根拠にする不変条件:
  - session/invariant/older-request-cookies-removed-first 開始の応答が削除を指示する、続行に使える Cookie の期限は、残すどの Cookie の期限よりも早い。削除を指示するのは、期限が同じか遅い Cookie と今回発行する Cookie の合計が上限を超えるときだけである
  - session/invariant/request-cookies-kept-within-limit ほかのリクエストの続行に使える Cookie と、今回発行する Cookie の合計が上限以下なら、開始の応答は、続行に使える Cookie の削除を指示しない
  - session/invariant/request-cookies-within-limit ブラウザが開始の応答に従って Cookie を保存し削除すると、続行に使えるリクエストの Cookie は、上限以下になる。開始の呼び直しに、最初の開始と異なる秘密の値を渡す場合は除く
  - session/invariant/retained-request-cookies-match-limit 残せる本数が1本でも2本でも、残すリクエストの Cookie は、続行に使える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものと一致する

### saniwa/request/cookie-limit-limits: リクエストの Cookie の本数の上限で受け入れること

- 理由: saniwa は、次のことを受け入れる。攻撃者が自分で始めた有効なリクエストの Cookie を上限まで植え付けると、被害者の古い手続きの Cookie が削除の対象になる。攻撃者が被害者のブラウザに開始を繰り返させた場合も同じである。どちらの場合も、被害者は手続きを中断されるが、この削除によってコードの発行や値の漏えいは起きず、被害者は手続きをやり直せる。攻撃者が正規の手続きと同じ名前の Cookie をでたらめな値で上書きすると、その手続きは続けられない。ブラウザの Cookie の値が失われているため、本数の数え方では防げない。アプリケーションが別の Path か Domain で植え付けられた Cookie を削除しようとしても、ブラウザは、名前が同じだけでは削除しない場合がある。Cookie の名前に __Host- を求める設計判断 (saniwa/attacker/boundary) で、上書きと別の Path や Domain の植え付けを難しくする。ブラウザが複数の開始を同時に送ると、それぞれの開始は、ほかの開始が発行する Cookie を知らない。このため、ブラウザの Cookie は一時的に上限を超える。次の開始で、規則は上限に収まるように削除を指示する。アプリケーションが開始の呼び直しに、最初の開始と異なる秘密の値を渡すと、規則は今回のリクエストの Cookie を発行せず、数えもしない。ブラウザが最初の値を持っていれば、Cookie は上限を1本超える。Cookie を削除しても、リクエストの記録は期限まで状態に残る。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/planted-request-cookies-harmless 続行に使えない値の Cookie をブラウザに植え付けても、開始の応答が削除を指示する、続行に使える Cookie は変わらない。正規の手続きの Cookie を上書きする場合は除く
  - session/invariant/request-cookies-within-limit ブラウザが開始の応答に従って Cookie を保存し削除すると、続行に使えるリクエストの Cookie は、上限以下になる。開始の呼び直しに、最初の開始と異なる秘密の値を渡す場合は除く

### saniwa/request/cookie-max-age: リクエストの Cookie の Max-Age は、規則が期限までの残り秒数で決める

- 理由: 組み込むアプリケーションに Max-Age の計算を任せると、アプリケーションが指定を忘れたときに、放置されたリクエストの Cookie がブラウザに残る。このため saniwa は、リクエストの Cookie の値を返す応答に、期限までの残り秒数を含めると決めた。組み込むアプリケーションは、この秒数を Cookie の Max-Age に指定する。アプリケーションが開始を呼び直すと、saniwa は有効期間の全体ではなく、その時点の残り秒数を返す。応答がブラウザに届くまでに時間がかかると、ブラウザは期限の後も Cookie を短い間だけ保持する。このとき送られた操作も、saniwa は記録した期限で拒否する。
- 根拠にする制約:
  - session/response/request-cookie-max-age リクエストの Cookie の値を返すときは、期限までの残り秒数を Max-Age として含める
- 根拠にする不変条件:
  - session/invariant/request-cookie-expires-with-request 開始の応答がリクエストの Cookie の値を返すとき、Max-Age は、リクエストの期限までの残り秒数と等しく、1以上である

### saniwa/request/initial-state: リクエストの開始時は操作も選択も無い状態とする

- 理由: リクエストの開始時は、選択済みのアカウントも完了した操作も認証の記録も無い状態とする。開始時の状態を定める要求は取得したデータに無いため、saniwa が決めた。
- 根拠にする制約:
  - session/request/initial-state リクエストの開始時は操作も選択も無い状態とする
- 根拠にする不変条件:
  - なし

### saniwa/request/lifetime: 認可リクエストの期限は、開始時刻から固定で数え、操作しても延長しない

- 理由: 放置された認可リクエストの期限を定める要求は、取得したデータに見当たらないため、saniwa が決めた。saniwa は、開始時刻に設定の有効期間を足した時刻を、期限としてリクエストに記録する。利用者が操作しても、saniwa は期限を延長しない。延長すると、放置されたリクエストと操作中のリクエストを区別しにくくなり、操作のたびに Cookie を発行し直す必要も生じるためである。saniwa は、現在時刻が期限より前の間だけ、リクエストの操作を受け付ける。組み込むアプリケーションは、有効期間を設定 requestLifetime で渡す。saniwa は、1秒以上86400秒以下の有効期間だけを受け付ける。上限を置くのは、放置されたリクエストを続けられる時間を1日以下に抑え、開始時刻との和が整数の型の範囲を超えることを防ぐためである。利用者が期限までに操作を終えなければ、手続きを最初からやり直すことを受け入れる。リクエストの期限は、発行済みの認可コードの交換には影響しない。モデル検査の論理時刻で期限切れに到達できるように、検査では有効期間を4秒とする。
- 根拠にする制約:
  - session/config/request-lifetime 認可リクエストの有効期間は、1秒以上86400秒以下とする
  - session/request/lifetime 認可リクエストの有効期間を、86400秒以下の4秒とする
  - session/request/not-expired 認可リクエストは、現在時刻が期限より前の間だけ続けられる
- 根拠にする不変条件:
  - session/invariant/expired-request-unavailable 期限を過ぎたリクエストは、どの状態でも、選択、ログイン、同意、新規登録、取り消し、発行の完了を拒否する。応答は、存在しないリクエストに返す固定の画面と同じで、リクエストの Cookie の値も、ログイン状態の Cookie の新しい値も含まない
  - session/invariant/issued-before-request-expiry コードを発行した時刻は、リクエストの期限より前である

### saniwa/request/login-not-older-than-request: リクエスト内の認証より古いログイン状態では発行しない

- 理由: そのリクエスト内で再認証した後に、同じアカウントの古いログインを持つブラウザから完了すると、コードの auth_time が再認証より前の時刻になる。クライアントには、再認証していないように見える。saniwa は、この場合にもう一度ログインを求めると決めた。prompt=login の後の auth_time は、必ず再認証の時刻以後になる。受け入れることとして、ログイン状態の Cookie が入れ替わった利用者は、もう一度ログインする。
- 根拠にする制約:
  - session/login/no-request-record-not-outdated リクエスト内の認証の記録が無ければ、ログインが古いとしない
  - session/login/older-than-request ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前なら、認証を求める
  - session/login/request-record-of-target このリクエスト内の認証の記録が対象アカウントのもので、ブラウザがそのアカウントにログインしている
- 根拠にする不変条件:
  - session/invariant/auth-time-covers-request-login そのリクエスト内で認証していれば、コードの認証時刻は、その認証の時刻以上である

### saniwa/request/login-state-of-acting-browser: ログイン状態は、操作したブラウザの現在の Cookie から読む

- 理由: ログイン状態の Cookie の値は、リクエストを開始した後に替わることがある。saniwa は、ログイン状態をリクエストに移し替えず、操作したブラウザの現在の Cookie から読むと決めた。リクエストの Cookie が一致すれば、開始時と異なるログイン状態の Cookie でも操作を受け付ける。コードを発行するのは、対象アカウントが操作したブラウザにログインしているときだけである。ログインと新規登録では、この値を新しい値に替える (saniwa/request/renew-login-cookie)。ログイン状態の Cookie が無い操作には、組み込むアプリケーションが新しい値を発行して渡す。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/session-at-issuance 発行時点で、対象アカウントが操作したブラウザにログインしていて、その認証時刻がコードの認証時刻と等しい

### saniwa/request/logout-midway: 途中のログアウトでは発行しない

- 理由: 操作の途中でログアウトされたら発行せず、再認証が必要な状態に戻る。途中のログアウトの扱いは確認した節に見当たらないため、saniwa が決めた。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - session/invariant/session-at-issuance 発行時点で、対象アカウントが操作したブラウザにログインしていて、その認証時刻がコードの認証時刻と等しい

### saniwa/request/pending-only: 操作の受け付け、取り消し、発行の完了は、操作待ちのリクエストだけに許す

- 理由: 発行済みか失敗のリクエストを、操作、取り消し、発行の完了で進める規定は、確認した節に見当たらない。saniwa は、操作待ちのリクエストだけを進めると決めた。
- 根拠にする制約:
  - session/cancel/pending-only 取り消せるのは、操作待ちのリクエストだけである
  - session/complete/pending-only 発行を完了できるのは、操作待ちのリクエストだけである
  - session/operation/pending-only 操作は、操作待ちのリクエストだけが受け付ける
- 根拠にする不変条件:
  - なし

### saniwa/request/renew-login-cookie: ログインと新規登録で、ログイン状態の Cookie の値を替える

- 理由: ログインしても値が同じままだと、攻撃者が被害者のブラウザに植え付けた値が、被害者のログインしたセッションを指す。このため saniwa は、ログインと新規登録のたびに、ログイン状態を新しい値の識別子に移すと決めた。新しい値は、組み込むアプリケーションが作って秘密の型で渡し、状態には識別子だけを持つ。ログインの結果が id_token_hint との不一致などの失敗でも、認証が成立してアカウントがログイン状態に入るときは、値を替える。移し先が今の値と同じ場合と、状態に移し先の値のキーがある場合は、操作を適用しない。同じ値のままではログイン前に植え付けられた値が残り、ログインのある移し先を使うとそのログインを上書きするためである。移し先の値のキーがあれば、ログイン状態が空でも、saniwa はその値を使用済みとして扱う。空の値を移し先にすると、遅れて届いた呼び直しが、ログアウトか次のログインで終了したログイン状態を復活させるためである。このため状態は、空にした値のキーを残す。組み込むアプリケーションの保存の層がキーを消してよいのは、そのキーの値を秘密の値として渡した呼び出しの呼び直しが、もう届かないか、届いても適用されない場合だけである。キーを消す時期は、組み込むアプリケーションが決める。目安は、アプリケーションがそのキーの値を秘密の値として最初に渡した時刻から、認可リクエストの有効期間 (設定 requestLifetime) が過ぎた時である。その時刻には、値を渡したログインか新規登録のリクエストが期限を過ぎている。呼び直しは適用されないため、キーを消しても、終了したログイン状態は復活しない。この目安は、キーを消した後の操作に、消した時の時刻より前の時刻を渡さないことを前提とする。複数のサーバーの時計がずれる場合、組み込むアプリケーションは、ずれの最大の幅を有効期間に足した時刻までキーを残す。足さなければ、時計の遅れたサーバーに届いた呼び直しが期限内と判定され、終了したログイン状態が復活する。アプリケーションが有効期間の設定を短く変えた場合は、変更前に開始したリクエストの期限が残っているため、変更前の有効期間で数える。アカウントの選択、同意、取り消し、完了では、値を替えない。これらの操作は、利用者を認証しないためである。
- 根拠にする制約:
  - session/login-cookie/renewed-value 替えた後の値は、今の値と異なる
  - session/login-cookie/unused-value 替えた後の値は、ログイン状態のキーが無い値である
- 根拠にする不変条件:
  - session/invariant/attacker-cookie-without-victim-login 攻撃者が知っているどの Cookie も、被害者がログインしたセッションを指さない。攻撃者自身のアカウントでのログインは数えない
  - session/invariant/emptied-cookie-stays-empty ログイン、新規登録、ログアウトで一度空になった Cookie の値は、その後ログインを持たない

### saniwa/request/renew-login-cookie-limits: Cookie の値の入れ替えで受け入れること

- 理由: saniwa は、次のことを受け入れる。応答が届く前に別のタブが古い値で送った操作は、ログインしていないものとして扱い、利用者はもう一度ログインする。ログインが適用されてから応答が届くまでの間に、別のタブが古い値で送ったログアウトは、適用されない (NotApplicable)。対象のアカウントは、新しい値でログインしたまま残る。saniwa は、古い値から新しい値をたどる手段を設けないためである。組み込むアプリケーションは、ログアウトが NotApplicable のとき、利用者にログアウトが完了したと表示せず、ブラウザの最新の Cookie でログイン中のアカウントを表示し直す。同じ値から2つのログインが並行すると、片方の新しい値のログイン状態は、どのブラウザからも参照されずに残る。組み込むアプリケーションの保存のトランザクションが直列化可能であることを前提とする。応答を失った後に、異なる秘密の値で呼び直すか、ブラウザが古い値で送り直すと、もう一度ログインすることになり、引き継いだ別のアカウントは失われる。応答を失った後の呼び直しがリクエストの期限をまたぐと、saniwa は新しい値を返さない。ブラウザが持つ古い値は空になっているため、この場合も利用者はもう一度ログインすることになり、引き継いだ別のアカウントは失われる。攻撃者が自分のアカウントでログインした Cookie の値を植え付ける攻撃は、値の入れ替えでは防げない。攻撃者のアカウントが被害者の選択肢に残り、被害者が攻撃者として認可を完了しうる。モデルの操作では、被害者のブラウザが攻撃者のアカウントの認可コードを受け取る状態に到達する。saniwa は、この攻撃を防ぐ規則と、この攻撃を調べる不変条件を、まだ定めていない。
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - なし

### saniwa/request/same-browser: 開始時に発行した Cookie を示すブラウザだけが操作できる

- 理由: 操作をリクエストを開始したブラウザに限る規定は、確認した節に見当たらない。別のブラウザの操作でリクエストが進まないよう、saniwa が決めた。必要な操作が済んだリクエストの発行の完了も対象にする。リクエストの識別子を知る第三者に、コードを受け取らせないためである。別のブラウザには、応答でもリクエストの状態を知らせない (saniwa/response/other-browser)。
- 根拠にする制約:
  - session/request/same-browser 操作は、リクエストの開始時に発行した Cookie の値を示すブラウザからだけ受け付ける
  - session/response/same-browser リクエストの状態に応じた応答は、開始時に発行した Cookie の値を示すブラウザにだけ返し、ほかのブラウザには固定の画面を返す
- 根拠にする不変条件:
  - session/invariant/foreign-browser-denied 開始時に発行した Cookie の値を示さない操作で、リクエストが進まず、コードも発行しない
  - session/invariant/foreign-response-fixed 開始時に発行した Cookie の値を示さないブラウザと、存在しないリクエストの識別子には、リクエストの状態を含まない同じ固定の画面を返す

### saniwa/request/unusable-cookies: 続行に使えないリクエストの Cookie は、本数に数えず、開始のたびに削除させる

- 理由: リクエストの記録が無い Cookie、期限を過ぎた Cookie、値が記録と一致しない Cookie、操作待ちでないリクエストの Cookie では、手続きを続けられない。saniwa は、これらの Cookie を本数に数えず、上限に達していなくても削除の対象にすると決めた。本数に数えると、攻撃者がでたらめな値の Cookie を植え付けるだけで、正規の手続きの Cookie を削除させられる。数えなければ、でたらめな値の本数は、正規の手続きの Cookie の削除に影響しない。規則は、今回の開始のリクエストの Cookie を、削除の対象から除く。アプリケーションが開始を呼び直したときに、発行した Cookie を同じ応答で削除させないためである。アプリケーションが値を読み取れない Cookie は、値が無いものとして渡され、値が一致しない Cookie と同じに扱う。Cookie の名前から識別子を作れない Cookie は、規則に渡せない。この Cookie は、アプリケーションが規則の判定を待たずに削除する。
- 根拠にする制約:
  - session/response/count-fresh-request-cookie 期限を過ぎたリクエストの Cookie は、本数に数えず、削除の対象にする
  - session/response/count-matching-request-cookie 値がリクエストの記録と一致しない Cookie と、値を読み取れない Cookie は、本数に数えず、削除の対象にする
  - session/response/count-pending-request-cookie 操作待ちでないリクエストの Cookie は、本数に数えず、削除の対象にする
  - session/response/count-recorded-request-cookie 記録の無いリクエストの Cookie は、本数に数えず、削除の対象にする
  - session/response/recorded-request 識別子に対応する記録が無ければ、存在しないリクエストとして扱う
- 根拠にする不変条件:
  - session/invariant/planted-request-cookies-harmless 続行に使えない値の Cookie をブラウザに植え付けても、開始の応答が削除を指示する、続行に使える Cookie は変わらない。正規の手続きの Cookie を上書きする場合は除く
  - session/invariant/unusable-request-cookies-removed 開始の応答は、ブラウザが送った Cookie のうち、記録が無いもの、期限を過ぎたもの、値が一致しないもの、操作待ちでないものの削除を、必ず指示する。今回の開始のリクエストの Cookie と、ブラウザが送っていない Cookie の削除は、指示しない

### saniwa/response/as-data: HTTP の応答は、状態コードとヘッダーと値を持つレコードとして、規則が決める

- 理由: どの言語の実装も同じ応答を返すように、状態コード、エラーコード、ヘッダーの値を DSL に置く。HTTP の層は、レコードを HTTP の文字列に書き出すだけで、条件を持たない設計とする。HTTP の層は未実装で、DSL から設計し直す。
- 根拠にする制約:
  - session/header-value/format 応答のヘッダーの値は1文字以上256文字以下の ASCII の文字列である
  - session/http/authorization-response 操作待ちなら次の手順を求め、コードを発行したか失敗したら、その結果をブラウザに返す
  - session/http/redirect-error リダイレクトで返すと決めた失敗は、エラーを redirect_uri へ返す
  - session/http/success-status 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う
- 根拠にする不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない

### saniwa/response/code-once: 認可コードは、発行した操作の応答で1度だけ返す

- 理由: 保存するのはダイジェストだけなので、発行した後に同じコードをもう一度返すことはできない。同時に送られた2つの操作のうち、発行しなかった側には、完了したことを示す画面を返す。この画面を返すのは、開始時に発行した Cookie の値を示すブラウザだけである。別のブラウザには、固定の画面を返す (saniwa/response/other-browser)。
- 関係する要求: rfc6749/access-token/confidential
- 根拠にする制約:
  - session/http/already-completed 発行した操作の応答でなければ、認可コードを返さず、完了したことを示す
  - session/http/issued-code 返す認可コードは、このリクエストに発行したものに限る
  - session/response/withdrawn-by-state 発行済みのリクエストの応答は、クライアントの有効性で変えない
- 根拠にする不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない

### saniwa/response/error-page: リダイレクトできない認可リクエストには、HTTP 400 を返す

- 理由: クライアントか宛先を信頼できないため、利用者のブラウザに直接返す。状態コードを規格は定めない。client_id か redirect_uri が無いか、2つ以上あるか、形式に合わないときも、同じ応答を返す。外側の層は、値の無いパラメーターを先に除いてから、同じ名前のパラメーターの数を数え、読み取れない値は None として readDestination に渡す。client_id を読み取れなければ、規則は画面の理由を UnknownClient にする。client_id を読み取れて redirect_uri を読み取れなければ、規則は画面の理由を MismatchedRedirectUri にする。readDestination が失敗したら、外側の層は errorPage を呼び、状態を変えず、Cookie を設定せず、リダイレクトしない。
- 関係する要求: rfc6749/redirect-error/inform-owner
- 根拠にする制約:
  - session/destination/unreadable-client client_id を1つの値として読み取れなければ、UnknownClient の画面にする
  - session/destination/unreadable-redirect-uri client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする
  - session/http/bad-request-status リダイレクトできない認可リクエストと、トークンエンドポイントのエラーには HTTP 400 を使う
  - session/http/no-redirect 宛先を信頼できない失敗は、リダイレクトせずに返す
  - session/http/page-reason リダイレクトできない失敗の理由を、そのまま画面に示す
- 根拠にする不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない
  - session/invariant/document-failure-screen リダイレクトを伴わない失敗には、HTTP 400 の画面を返す。画面の理由は、文書で登録するクライアントの文書が無いか取得が一時的に失敗した場合、文書の条件を満たさない場合、redirect_uri が一致しない場合、信頼しない宛先への失敗をリダイレクトで返さない場合、どちらの方法でも登録できない client_id の場合で異なる

### saniwa/response/expired-request: 期限を過ぎた認可リクエストには、存在しないリクエストと同じ画面を返す

- 理由: saniwa は、期限を過ぎたリクエストには、操作待ち、発行済み、失敗のどの状態でも、存在しないリクエストと同じ固定の画面を返す。リダイレクトはしない。操作、取り消し、発行の完了は適用せず、拒否の理由を NotPending とする。リクエストの Cookie の値も、ログイン状態の Cookie の新しい値も返さない。saniwa は、access_denied をリダイレクトで返す案を採らなかった。ブラウザは、Max-Age を過ぎた Cookie を送らない。リクエストの Cookie が無い操作では、期限切れのリクエストと別のブラウザの操作を区別できず、saniwa はどちらにも固定の画面を返す。組み込むアプリケーションがリクエストの記録を消した後は、saniwa はリダイレクトの宛先も分からない。リダイレクトを選ぶと、Cookie や記録が残っているかで応答が変わる。固定の画面を選ぶと、応答は変わらない。代わりに、利用者は自動でクライアントに戻れない。組み込むアプリケーションは、手続きが無効か期限切れであることと、元のサービスからやり直すことを画面で案内する。
- 根拠にする制約:
  - session/discard/expired-request 認可リクエストの記録は、リクエストの状態によらず、期限を過ぎた後だけ消してよい
  - session/request/not-expired 認可リクエストは、現在時刻が期限より前の間だけ続けられる
  - session/response/expired-as-unknown 期限を過ぎたリクエストへの応答は、リクエストの状態によらず、存在しないリクエストへの応答と同じにする
- 根拠にする不変条件:
  - session/invariant/expired-request-unavailable 期限を過ぎたリクエストは、どの状態でも、選択、ログイン、同意、新規登録、取り消し、発行の完了を拒否する。応答は、存在しないリクエストに返す固定の画面と同じで、リクエストの Cookie の値も、ログイン状態の Cookie の新しい値も含まない

### saniwa/response/interaction-page: 操作の画面には HTTP 200 を返す

- 理由: 操作の画面の状態コードを定めた文は、確認した節に見当たらないため、saniwa が決めた。操作の画面は、利用者に次の操作を求める正常な画面である。saniwa は、拒否の理由を含む画面にも 200 を返す。この画面も、利用者に次の操作を求めるためである。組み込むアプリケーションは、画面のレコードの status を、応答の状態コードに使う。
- 関係する要求: rfc9110/status/ok
- 根拠にする制約:
  - session/http/success-status 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う
- 根拠にする不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない

### saniwa/response/iss: すべての認可応答に iss を付け、RFC 9207 に対応する

- 理由: 複数の OP を使うクライアントが、応答を返した OP を確かめられるようにする。成功と失敗のどちらにも付ける。iss を知らないクライアントは無視するため、付けて困ることは無い。
- 関係する要求: rfc9207/iss/included、rfc9207/metadata/iss-supported
- 根拠にする制約:
  - session/config/issuer-value 発行者の識別子を、配備ごとに1つ決める
  - session/support/iss-parameter 認可応答の iss への対応を、メタデータで示す
- 根拠にする不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない

### saniwa/response/jwk-set: JWK Set の成功の応答には HTTP 200 を返す

- 理由: JWK Set の応答の状態コードを定めた文は、RFC 7517、OpenID Connect Core 1.0、Discovery 1.0 の確認した範囲に見当たらないため、saniwa が決めた。JWK Set を返す応答は、リクエストが成功した応答である。組み込むアプリケーションは、JWK Set の成功の応答に successStatus を使う。JWK Set の本文は、純粋関数の外側の層が作る。
- 関係する要求: rfc9110/status/ok
- 根拠にする制約:
  - session/http/success-status 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う
- 根拠にする不変条件:
  - なし

### saniwa/response/login-cookie: 新しい値は、操作が適用されたかによらず、新しい値にログインがある呼び出しに返す

- 理由: 組み込むアプリケーションが保存に成功した後に応答を失うと、ブラウザは新しい値を受け取っていない。古い値は空になっているため、値を受け取れなければ、利用者はログインしていない状態になる。このため saniwa は、値を返す条件を、操作を適用したかではなく、状態で決めると定めた。リクエストが期限内で、リクエストの Cookie の値が一致し、渡された値のログイン状態に対象のアカウントがあれば、その値と、そのログイン状態で決めた次の画面を返す。組み込むアプリケーションは、呼び直しに同じ秘密の値を使う。同じ値でログインを呼び直すと操作は適用されず、新規登録を呼び直すと次に必要な操作と異なるため拒否されるが、新しい値にそのアカウントのログインがあれば、どちらも値を返す。ログアウトの後か、次のログインで値が替わった後に届いた呼び直しには、saniwa は操作を適用せず、値も返さない。値を受け取るのは、その値を渡した呼び出し元だけである。
- 根拠にする制約:
  - session/response/login-cookie-request ログイン状態の Cookie の値は、リクエストの Cookie の値が一致する呼び出しにだけ返す
  - session/response/login-cookie-screen ログイン状態の Cookie の値を返すときは、新しい値のログイン状態で画面を決め、返さないときは、今の値のログイン状態で決める
  - session/response/login-cookie-signed-in ログイン状態の Cookie の値は、その値のログイン状態に対象のアカウントがあるときだけ返す
  - session/response/no-login-cookie-without-request リクエストが無ければ、ログイン状態の Cookie の値を返さない
- 根拠にする不変条件:
  - session/invariant/login-cookie-matches-session ログインと新規登録の応答は、操作が適用されたかによらず、リクエストが期限内で、リクエストの Cookie の値が一致し、その値のログイン状態に対象のアカウントがあるときだけ、ログイン状態の Cookie の値を返す

### saniwa/response/next-step: ブラウザの操作には、拒否でも次の画面を返す

- 理由: 拒否の理由だけを返すと、組み込むアプリケーションは、次に何を表示するかを自分で判断することになる。別のタブの操作で次に必要な操作が変わると、表示中の画面から送った操作は拒否され、利用者はそのタブで先へ進めない。saniwa は、開始時に発行した Cookie の値を示すブラウザの期限内の操作には、拒否した場合でも、状態から決めた次の画面か、発行の完了の要求か、リクエストの結果を返すと決めた。クライアントが有効でなくなったリクエストには、saniwa はこれらを返さず、理由を UnknownClient とする画面を返す。画面に渡すのは、表示に必要な値だけにする。次の画面の操作を受け付けられるアカウントで実行すると、必要な操作が後の段階に進むか、完了か失敗になる。例外は、登録できるアカウントが残っていない prompt=create である。モデル検査で選べるアカウントは2個以下のため、すべてが登録済みの状態に到達する。この状態では、登録の画面から先へ進めず、利用者は操作を取り消すことになる。別のタブの操作や応答が割り込み続ける場合に、認可が必ず完了することまでは保証しない。
- 根拠にする制約:
  - session/response/login-suggested 必須のアカウントが無ければ、ログイン済みが1つのときはそのアカウントを候補とし、ほかは指定しない
  - session/response/next-step 操作待ちなら、次に必要な操作の画面を返し、必要な操作が済んでいれば、発行の完了を求める
  - session/response/screen-values 画面には、操作の種類ごとに、表示に必要な値だけを渡す
- 根拠にする不変条件:
  - session/invariant/authorization-response 期限内のリクエストについて、開始時に発行した Cookie の値を示すブラウザへの応答は、操作待ちなら次に必要な操作の画面か発行の完了の要求である。操作の画面は HTTP 200 で返す。リダイレクトの応答は、登録と一致した宛先に HTTP 303 で返し、発行者と、リクエストと同じ state と、コードかエラーの一方を持つ。返すコードは、そのリクエストに発行したものである。宛先を信頼できない失敗は、リダイレクトしない
  - session/invariant/operation-progress 期限内の操作待ちのリクエストで、次に必要な操作を受け付けられるアカウントで実行すると、必要な操作は後の段階に進むか、完了か失敗になる。必要な操作が済んでいれば、発行を完了できる。登録できるアカウントが残っていない prompt=create は除く

### saniwa/response/other-browser: 別のブラウザには、リクエストの状態を知らせない固定の画面を返す

- 理由: リクエストの識別子を知る第三者に、リクエストの状態を知らせないためである。操作したブラウザが、開始時に発行した Cookie の値を示さなければ、状態を調べる前に、固定のエラー画面を返す。画面には、状態、アカウント、state、redirect_uri を含めない。存在しない識別子と同じ画面にするため、応答の内容からは、識別子の有無も区別できない。代わりに、Cookie を失った利用者にも、理由を示せない。
- 根拠にする制約:
  - session/response/recorded-request 識別子に対応する記録が無ければ、存在しないリクエストとして扱う
  - session/response/same-browser リクエストの状態に応じた応答は、開始時に発行した Cookie の値を示すブラウザにだけ返し、ほかのブラウザには固定の画面を返す
  - session/response/unknown-request 存在しないリクエストの識別子には、固定の画面を返す
- 根拠にする不変条件:
  - session/invariant/foreign-response-fixed 開始時に発行した Cookie の値を示さないブラウザと、存在しないリクエストの識別子には、リクエストの状態を含まない同じ固定の画面を返す

### saniwa/response/trusted-registered-destination: 登録済みのクライアントの redirect_uri を信頼し、利用者の認証より前でもエラーをリダイレクトで返す

- 理由: 登録済みのクライアントの redirect_uri は、OP の運営者が登録した値である。saniwa は、この値を信頼する宛先とする。RFC 9700 の 4.11.2 は、リダイレクトの前に必ず利用者を認証し、必要なら認証情報の入力を求めるよう要求する。認証情報の入力を求める義務には、silent authentication の例外がある。saniwa は、パラメーターの誤り、prompt=none の失敗、ログインの前の取り消しを、利用者の認証より前にリダイレクトするため、この要求を一部しか満たさない。prompt=none の失敗を不適合に数えるのは、saniwa の厳しい側の読み方である。OpenID Connect Core 1.0 の 3.1.2.6 は、redirect_uri が有効なら、エラーを redirect_uri へ返すことを求め、認証を条件にしない。prompt=none では、未認証の利用者にログインの画面を表示できない。saniwa は、登録済みのクライアントには Core の要求を優先する。運営者は、信頼できない redirect_uri を登録しない。
- 関係する要求: rfc9700/open-redirector/authenticate-first、rfc9700/open-redirector/trusted-only
- 根拠にする制約:
  - session/start/trusted-destination 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである
- 根拠にする不変条件:
  - なし

### saniwa/scope/limited-by-registration: クライアントの登録内容に無い scope は、エラーにせず除いて認可リクエストを続ける

- 理由: RFC 6749 の3.3は、認可サーバーの方針に基づいて、要求された scope の一部か全部を無視することを認める。10.3は、要求された scope の扱いを決めるときにクライアントの身元を考慮し、要求より小さい権限を与えることを認める。saniwa は、理解しない scope を無視する扱いとそろえ、登録に無い scope も除いて続ける。除いた結果は、トークン応答の scope でクライアントに伝わる。除いた後に openid が無ければ、openid の無いリクエストと同じく invalid_scope で拒否する。同意画面、同意の記録、認可コード、アクセストークン、UserInfo は、除いた後の scope だけを扱う。
- 関係する要求: rfc6749/scope/client-identity、rfc6749/scope/may-ignore、rfc6749/token-response/scope、rfc9700/access-token/minimum-privilege
- 根拠にする制約:
  - session/registration/clients クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する
  - session/start/registered-scope 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く
- 根拠にする不変条件:
  - session/invariant/scopes-within-registration 認可リクエスト、認可コード、アクセストークンの scope は、クライアントの登録内容に含まれる

### saniwa/scope/openid-required: openid を含まない認可リクエストは、invalid_scope で拒否する

- 理由: scope に openid が無いときの動作を、Core は定めない。ID Token を返さない OAuth 2.0 の認可リクエストは扱わず、拒否する。発行したすべてのコードが、認証リクエストに対するものになる。
- 関係する要求: oidc-core/scope/openid、oidc-core/scope/unknown-ignored、oidc-core/token-request/oidc-request
- 根拠にする制約:
  - session/config/document-client-scopes 文書で登録するクライアントに許可する scope は openid を含む
  - session/parameter/scope-openid scope に openid が無ければ、invalid_scope の失敗にする
  - session/registration/scopes-openid 登録する scope は openid を含む
  - session/scope/openid 認可リクエストの scope は openid を含む
- 根拠にする不変条件:
  - session/invariant/unsupported-parameters-rejected 形式に合わないか重複したパラメーター、request、request_uri、code 以外の response_type、openid の無い scope、S256 以外の code_challenge_method を含むリクエストは、操作待ちにもコード発行済みにもならず、対応するエラーで失敗する

### saniwa/scope/registration-change: 登録する scope の変更は、次の認可リクエストから適用し、発行済みのものには及ばない

- 理由: 規則は、認可リクエストの開始で登録内容と照合し、除いた後の scope を記録する。コードの交換と UserInfo は、記録した scope を使い、登録内容を読み直さない。このため、登録から scope を減らしても、操作待ちの認可リクエスト、発行済みの認可コードとアクセストークンの scope は変わらない。すぐに権限を取り上げる必要があれば、組み込むアプリケーションが記録を無効にする。
- 関係する要求: rfc9700/access-token/minimum-privilege
- 根拠にする制約:
  - session/start/registered-scope 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く
- 根拠にする不変条件:
  - なし

### saniwa/scope/standard: openid、profile、email、address、phone の scope に対応する

- 理由: Core が UserInfo のクレームに対応づけた scope をすべて扱う。ほかの scope は理解しないため、無視する。claims パラメーターには対応しない。scope を空白で区切った結果の空の要素も無視する。RFC 6749 の3.3の文法は余分な空白を含まないが、受け付けるか拒否するかを定めていない。無視しても、要求より広い範囲を与えない。同じ値の重複は、集合として1つにまとめる。
- 関係する要求: oidc-core/scope/unknown-ignored
- 根拠にする制約:
  - session/scope/token scope の値の文字列は openid、profile、email、address、phone とする
  - session/scope/understood 認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する
  - session/support/scopes 対応する scope を openid、profile、email、address、phone とし、メタデータで公開する
  - session/user-info/released-by-address address の scope があるときだけ、対応するクレームを返す
  - session/user-info/released-by-email email の scope があるときだけ、対応するクレームを返す
  - session/user-info/released-by-phone phone の scope があるときだけ、対応するクレームを返す
  - session/user-info/released-by-profile profile の scope があるときだけ、対応するクレームを返す
- 根拠にする不変条件:
  - なし

### saniwa/secret/entropy: 秘密の値の推測への対策は、256ビットの乱数で行い、失敗の回数によるクライアントの停止は設けない

- 理由: 認可コードとアクセストークンと client_secret と、ログイン状態の Cookie の値と、認可リクエストごとの Cookie の値を、暗号用の乱数から256ビットで作ることを前提とする。この前提のもとで、推測できる確率は規格の上限の 2^(-160) を下回り、総当たりは成立しない。client_secret は、登録にダイジェストだけを持つため、元の値の長さも乱数で作られたことも OP は検査できない。値を作る側が、この前提どおりに作らなければ、この根拠は成り立たない。認可リクエストごとの Cookie の値がほかのリクエストの値と重ならないことも、ログイン状態の Cookie の新しい値が過去の値と重ならないことも、この前提による。認可リクエストごとの Cookie の値の重なりの検査は、全リクエストを調べる条件になるため、実装に入れない。ログイン状態の移し先については、今の値と異なり、状態にキーが無いことを調べる。保存の層がキーを消した値については、重なりを調べないため、この前提による。失敗の回数でクライアントを止めると、攻撃者が正しいクライアントを止められるため、設けない。リクエストの量の制限は、手前のプロキシなどで行う。利用者のパスワードはこの前提の対象ではないため、本人確認を担うアプリケーションが試行回数を制限する。
- 関係する要求: rfc6749/client-password/brute-force、rfc6749/credentials/no-guessing、rfc6749/credentials/probability
- 根拠にする制約:
  - session/access-token/format アクセストークンは、256ビットの値を base64url で表した43文字である
  - session/authorization-code/format 認可コードは、256ビットの値を base64url で表した43文字である
  - session/browser-secret/format ブラウザを識別する Cookie の値は、256ビットの値を base64url で表した43文字である
  - session/client-secret/format client_secret は43文字以上256文字以下の base64url の文字列である
  - session/request-secret/format 認可リクエストごとの Cookie の値は、256ビットの値を base64url で表した43文字である
- 根拠にする不変条件:
  - なし

### saniwa/settings/pkce-all-clients: PKCE は、すべてのクライアントに必須とする設定を基本にする

- 理由: 機密クライアントでも、PKCE は認可コードの差し込みを防ぐ。緩い設定は、明示的に選んだときだけ使う。
- 関係する要求: rfc9700/pkce/confidential-clients
- 根拠にする制約:
  - session/pkce/all-required 設定がすべてのクライアントを対象とするなら、機密クライアントにも PKCE を必須とする
- 根拠にする不変条件:
  - session/invariant/injection-prevented クライアントが、ほかのブラウザに発行されたコードで利用者をログインさせるのは、2つのブラウザの認可リクエストの code_challenge が同じか、どちらにも無いときだけである。リクエストごとに code_verifier を作るクライアントには、コードを注入できない

### saniwa/settings/pkce-requirement: PKCE を必須にする対象を、すべてのクライアントか、公開クライアントだけかから選ぶ

- 理由: 公開クライアントに PKCE を必須にしない設定は設けない。RFC 9700 が公開クライアントに PKCE を義務づけており、緩める設定があると誤って無効にできてしまう。機密クライアントには推奨にとどまるため、PKCE に対応していない既存のクライアントを受け入れられるように、OP の設定で選べるようにする。
- 関係する要求: rfc7636/code-challenge/missing-error、rfc9700/pkce/confidential-clients、rfc9700/pkce/public-clients
- 根拠にする制約:
  - session/pkce/all-required 設定がすべてのクライアントを対象とするなら、機密クライアントにも PKCE を必須とする
  - session/pkce/public-required 公開クライアントには、設定によらず PKCE を必須とする
  - session/start/pkce-missing PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする
- 根拠にする不変条件:
  - session/invariant/pkce-enforced PKCE が必須のクライアントに、code_challenge なしで操作を求めず、コードも発行しない

### saniwa/storage/digest-only: 認証に使う値は、SHA-256 のダイジェストだけを保存する

- 理由: 認可コード、アクセストークン、client_secret、ブラウザを識別する Cookie の値、認可リクエストごとの Cookie の値は、作ったときか受け取ったときだけ平文で扱う。保存する状態と設定にはダイジェストを置く。保存先を読まれても、その値で認証することはできない。どの値も256ビットの乱数から作り、候補を並べて試せないため、ソルトも計算の繰り返しも使わない。秘密の型が保存する状態か設定に現れたら、生成を失敗させる。
- 関係する要求: rfc6749/access-token/confidential、rfc9700/access-token/no-plaintext
- 根拠にする制約:
  - session/bearer/digest アクセストークンは、ダイジェストで探す
  - session/http/already-completed 発行した操作の応答でなければ、認可コードを返さず、完了したことを示す
  - session/secret-digest/format client_secret のダイジェストは、SHA-256 の base64url で43文字である
  - session/storage/browser-digest ブラウザは、Cookie の値のダイジェストで識別して保存する
  - session/storage/client-secret-digest client_secret は、ダイジェストだけを登録する
  - session/storage/code-digest 認可コードは、ダイジェストで識別して保存する
  - session/storage/request-cookie-digest 認可リクエストは、Cookie の値のダイジェストで照合する
  - session/storage/token-digest アクセストークンは、ダイジェストで識別して保存する
- 根拠にする不変条件:
  - なし

### saniwa/storage/discardable-records: 記録を消してよいかは規則が1件ずつ判定し、組み込むアプリケーションが記録を消す

- 理由: 認可リクエスト、認可コード、アクセストークンの記録は、だれも消さなければ増え続ける。これらの記録を消す時期を定める要求は、取得したデータに見当たらないため、saniwa が決めた。規則は、1件の記録と時刻を受け取り、その記録を消してよいかを返す。組み込むアプリケーションは、規則が消してよいと判定した記録を、都合のよい時に消す。saniwa は、状態を変える操作の中で期限切れの記録を消す案を採らなかった。その案では、操作のたびにすべての記録を読み出すため、操作の処理時間が記録の総数に比例する。採った案では、アプリケーションが削除を忘れると、保存量が増え続ける。この場合も、saniwa の応答は変わらない。saniwa は、期限を過ぎた記録がある場合と記録が無い場合に、同じ応答を返すためである。使用済みの認可コードだけは、期限とは別の条件で判定する (saniwa/storage/used-code)。アプリケーションは、次の4つを守る。第1に、記録の読み出し、判定、削除を、同じトランザクションで行う。分けて行うと、判定の後にほかの操作が変えた記録を消すおそれがある。第2に、時刻を戻さない。記録を消した後の操作に、判定に使った時刻より前の時刻を渡すと、記録が残っていれば受け付けた操作を、saniwa は拒否する。複数のサーバーの時計がずれる場合、アプリケーションは、ずれの最大の幅だけ削除を遅らせる。第3に、消した記録の識別子を再利用しない。再利用すると、古い識別子を持つ呼び出しが、新しい記録を操作する。第4に、開始の呼び直しを、リクエストの期限を越えて行わない。記録を消した後に同じ識別子で開始を呼び直すと、saniwa は、期限を過ぎたリクエストへの応答を返さず、新しいリクエストを開始する。ログイン状態の空のキーは、この規則の対象にしない。空のキーを消す時期の目安は、別の設計判断で定める (saniwa/request/renew-login-cookie)。アカウントと同意も対象にしない。どちらの記録も期限を持たず、消すと応答が変わるためである。期限切れの記録を消しても、記録の量は、リクエストの開始の頻度と有効期間に比例する。開始の頻度の制限は、アプリケーションが担う。
- 根拠にする制約:
  - session/discard/expired-code 未使用の認可コードの記録は、コードの期限を過ぎた後だけ消してよい
  - session/discard/expired-request 認可リクエストの記録は、リクエストの状態によらず、期限を過ぎた後だけ消してよい
  - session/discard/expired-token アクセストークンの記録は、失効したかによらず、期限を過ぎた後だけ消してよい
- 根拠にする不変条件:
  - session/invariant/discarded-request-unobservable 消してよいと判定した認可リクエストの記録は、消しても応答が変わらない。画面の応答と、ログインと新規登録の応答は、記録がある場合と無い場合で同じである。ブラウザがそのリクエストの Cookie を送って別のリクエストを開始したときに、削除する Cookie も同じである
  - session/invariant/discarded-token-unobservable 消してよいと判定したアクセストークンの記録は、消しても UserInfo の結果が変わらない

### saniwa/storage/used-code: 使用済みの認可コードの記録は、発行したアクセストークンが期限を過ぎるか無くなるまで残す

- 理由: 発行先のクライアントが使用済みの認可コードを再提示すると、saniwa は、そのコードから発行したアクセストークンを失効させる。saniwa は、失効させるトークンを、コードの記録にある識別子で特定する。有効なトークンが残っている間にアプリケーションがコードの記録を消すと、saniwa は再提示を検出できず、トークンを失効させられない。このため saniwa は、発行したトークンの記録が無いか、トークンが期限を過ぎた場合だけ、使用済みのコードの記録を消してよいと決めた。組み込むアプリケーションは、コードの記録と、トークンの記録の Map を規則に渡す。規則は、コードの記録にある識別子で、発行したトークンの記録を Map から探す。saniwa は、アプリケーションが探したトークンの記録を1件だけ受け取る案を採らなかった。その案では、規則は、記録が無い場合と、アプリケーションが記録を読み込み忘れた場合を区別できず、どちらも消してよいと判定する。別のコードから発行したトークンの記録を渡されても、規則は気付かない。採った案でも、アプリケーションが一部の記録だけをすべての記録として渡すと、規則は読み込み忘れに気付かない。このため、アプリケーションは、すべての記録を持つ Map か、規則が参照した記録を保存先から読み込む Map を渡す。読み込みの失敗を規則の呼び出しの失敗にするか、アプリケーションが記録するかは、生成する言語で異なる。どちらの場合も、アプリケーションは、失敗したときの判定の結果を使わず、コードの記録を消さない。saniwa は、コードの期限に設定のアクセストークンの有効期間を足した時刻で判定する案を採らなかった。アプリケーションが有効期間の設定を短く変えると、変更前に発行したトークンが有効な間に、この時刻が過ぎるためである。saniwa は、アクセストークンのほかに、コードから発行するトークンを持たない。リフレッシュトークンのような別のトークンを加えるときは、この条件を見直す。
- 関係する要求: rfc6749/code/revoke-tokens-on-reuse
- 根拠にする制約:
  - session/discard/used-code-with-expired-token 使用済みの認可コードの記録は、コードの期限によらず、発行したアクセストークンが期限を過ぎた後だけ消してよい
  - session/discard/used-code-without-token 使用済みの認可コードの記録は、発行したアクセストークンの記録が無ければ消してよい
- 根拠にする不変条件:
  - session/invariant/discarded-code-has-no-usable-token 消してよいと判定した認可コードから発行した、有効なアクセストークンは無い。このコードの再提示で失効させる必要のあるトークンは、残っていない

### saniwa/target/candidate-priority: 対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める

- 理由: 対象アカウントの候補は、選択済みのアカウントがあればそれだけ、無ければ id_token_hint のアカウント、それも無ければログイン済みのアカウントとする。候補の優先順位を定める規定は、確認した節に見当たらないため、saniwa が決めた。
- 関係する要求: oidc-core/id-token-hint/error-if-other-user、oidc-core/prompt-select-account/ask
- 根拠にする制約:
  - session/response/login-required-by-hint 選択済みが無く id_token_hint があれば、そのアカウントを必須とする
  - session/target/candidates-hint-before-logged-in 選択済みが無ければ、id_token_hint のアカウントをログイン済みのアカウントより先に候補にする
  - session/target/candidates-selected-first 選択済みのアカウントがあれば、それだけを候補にする
  - session/target/selectable-hinted id_token_hint があれば、そのアカウントがログイン済みのときに限り、それだけを選択できる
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

### saniwa/token-endpoint/check-order: トークンリクエストは、形式、grant_type、クライアントの認証、code と redirect_uri の順に確かめる

- 理由: 誤りが2つ以上あるとき、どのエラーを返すかを規格は定めない。2つの認証の方法の併用と、client_id の食い違いは、形式の誤りと一緒に、grant_type より先に確かめる。読み取れない認証情報はクライアントの認証の失敗であるため、grant_type の後に確かめる。コードについての情報は、クライアントを認証した後にだけ返す。
- 根拠にする制約:
  - session/token-request/client-missing 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする
  - session/token-request/malformed 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする
- 根拠にする不変条件:
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる
  - session/invariant/token-request-checked コードを調べるのは、形式が正しく、grant_type が authorization_code で、クライアントを認証でき、code と redirect_uri があるトークンリクエストだけである。認証の失敗は、ほかの誤りが無ければ invalid_client になる

### saniwa/token-endpoint/client-id-mismatch: Authorization ヘッダーと本文の client_id が異なるトークンリクエストは、invalid_request で拒否する

- 理由: ヘッダーと本文の client_id の食い違いを定めた文は、RFC 6749 に見当たらないため、saniwa が決めた。どのクライアントとして認証するかが決まらず、認証の成否より前の誤りであるため、400 の invalid_request を返す。同じ client_id なら受け付ける。
- 関係する要求: rfc6749/token-error/invalid-request
- 根拠にする制約:
  - session/token-request/client-id-mismatch Authorization ヘッダーの Basic の client_id と本文の client_id が両方あって異なれば、食い違いとする
  - session/token-request/malformed 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする
- 根拠にする不変条件:
  - session/invariant/token-client-read Authorization ヘッダーと本文の認証情報の併用、本文の client_secret と対応しない方法の認証情報の併用、ヘッダーと本文の client_id の食い違いは、invalid_request になる。ほかのトークンリクエストは、1つの方法で読み取れた認証情報が登録内容に一致する場合だけ受け付け、それ以外は invalid_client になる

### saniwa/token-endpoint/invalid-client-401: invalid_client には、認証の方法によらず HTTP 401 を返す

- 理由: 401 が必須なのは Authorization ヘッダーで認証を試みたときだけで、ほかの方法では任意である。場合を分けず、いつも 401 と Basic の WWW-Authenticate を返す。Basic 以外の方式で認証を試みたクライアントにも、saniwa は Basic の WWW-Authenticate だけを返す。この応答は、少なくとも1つの challenge を求める RFC 9110 を満たすが、クライアントが使った方式に合う WWW-Authenticate を求める RFC 6749 5.2 は満たさない。
- 関係する要求: rfc6749/token-error/invalid-client-401-may、rfc6749/token-error/invalid-client-401-must、rfc6749/token-error/invalid-client-challenge
- 根拠にする制約:
  - session/http/token-error トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す
  - session/http/unauthorized-status クライアントの認証の失敗には HTTP 401 を使う
- 根拠にする不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない

### saniwa/token-endpoint/malformed: トークンリクエストのパラメーターが形式に合わないか重複していれば、invalid_request で拒否する

- 理由: HTTP のリクエストを読む側は、client_secret 以外のパラメーターを規則の型に変換できないか、同じ名前のパラメーターが2つ以上あれば、その事実を TokenParams.malformed で規則に渡す。形式に合わない値を、値が無いものとして渡さない。形式に合わない code_verifier を無いものとして渡すと、code_challenge の無い認可リクエストで発行したコードの交換で、code_verifier が付いていることを規則が検出できず、PKCE のダウングレードを拒否できないためである。形式に合わない client_secret は、認証の失敗として扱うため、bodySecret か header で渡す。
- 関係する要求: rfc6749/token-error/invalid-request、rfc9700/pkce/downgrade
- 根拠にする制約:
  - session/token-request/malformed 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする
- 根拠にする不変条件:
  - なし

### saniwa/token-response/scope: トークン応答に、与えた scope をいつも含める

- 理由: 理解しない scope を無視するため、与える scope は要求と異なりうる。場合を分けず、いつも応答に含める。値は、要求に現れた順によらず、openid、profile、email、address、phone の順に空白で区切って並べる。
- 関係する要求: rfc6749/token-response/scope
- 根拠にする制約:
  - session/granted-scope/format トークン応答の scope は ASCII の文字列である
  - session/token-response/scope トークン応答の scope は、与えた scope の値をすべて含み、ほかの値を含まない
- 根拠にする不変条件:
  - session/invariant/token-endpoint-responses コードを交換できなければ、認証の失敗は HTTP 401 と invalid_client と Basic の WWW-Authenticate で、ほかは HTTP 400 と invalid_grant で返す。成功した応答は、アクセストークンの有効期間と、与えた scope を示す。どの応答もキャッシュさせない

### saniwa/token/of-code: コードから発行したトークンは、使用済みのコードに記録した識別子で特定する

- 理由: 1つのコードからはトークンを最大1つ発行するため、すべてのトークンを調べる必要がない。すべてを調べると、再提示のたびにトークンの総数に比例した読み出しが起きる。すべてのトークンを対象に、失効していることを不変条件 replayRevokesTokens で確認する。
- 関係する要求: rfc6749/code/revoke-tokens-on-reuse
- 根拠にする制約:
  - session/code/no-token-before-use 使用済みでないコードから発行したトークンは無い
  - session/code/revoke-tokens 再提示されたコードから発行したトークンを失効させる
- 根拠にする不変条件:
  - なし

### saniwa/userinfo/account-mismatch: 別の利用者の属性を渡された場合は、HTTP 500 の失敗とする

- 理由: アクセストークンの利用者と異なる利用者の属性が渡るのは、組み込むアプリケーションの不具合である。クライアントがトークンを取り直しても解消しないため、利用者の不在や invalid_token と区別し、Bearer の認証エラーとして返さない。属性は返さない。
- 関係する要求: oidc-core/userinfo/sub
- 根拠にする制約:
  - session/http/server-error-status 組み込む側の不具合で応答を作れない UserInfo のリクエストには HTTP 500 を使う
  - session/user-info/account-mismatch アクセストークンの利用者と異なる利用者の属性は返さず、組み込む側の不具合として失敗にする
  - session/user-info/error-response Bearer の認証の失敗は Bearer のエラー応答で返し、別の利用者の属性を渡された失敗は WWW-Authenticate を付けずに HTTP 500 で返す
- 根拠にする不変条件:
  - session/invariant/foreign-attributes-withheld アクセストークンの利用者と異なる利用者の属性を渡されると、UserInfo は何も返さない。使えるトークンでは、invalid_token と区別できる失敗にする

### saniwa/userinfo/claim-value-bounds: クレームの値は ASCII の文字列とし、意味ごとに長さの上限を設ける。URI の値は http と https だけを許す

- 理由: 空の文字列は、値が無いことと区別できないため受け付けない。長さの上限は、表示用の文字列を256文字、住所の文字列を1024文字、メールアドレスを254文字、電話番号を32文字、生年月日を10文字、タイムゾーンと言語を64文字とする。文字集合は、いまは ASCII だけとし、日本語の値と、メールアドレス、電話番号、生年月日の書式は検査しない。profile、picture、website はクライアントがリンクや画像の参照に使うため、http と https 以外のスキームを受け付けない。ホストの有無、URI に含まれる認証情報、URI の長さは検査しない。値は組み込む側が登録し、クライアントは変えられない。
- 関係する要求: oidc-core/scope/profile
- 根拠にする制約:
  - session/claim-value/address-member-name 住所のメンバーの名前は1文字以上64文字以下の ASCII の文字列である
  - session/claim-value/address-text 住所の文字列は1文字以上1024文字以下の ASCII の文字列である
  - session/claim-value/birthdate 生年月日は1文字以上10文字以下の ASCII の文字列である
  - session/claim-value/display-text 表示用のクレームの値は1文字以上256文字以下の ASCII の文字列である
  - session/claim-value/email-address メールアドレスは1文字以上254文字以下の ASCII の文字列である
  - session/claim-value/language-tag 言語は1文字以上64文字以下の ASCII の文字列である
  - session/claim-value/phone-number 電話番号は1文字以上32文字以下の ASCII の文字列である
  - session/claim-value/time-zone タイムゾーンは1文字以上64文字以下の ASCII の文字列である
  - session/claim-value/web-uri profile、picture、website のクレームの値は、スキームが http か https の絶対 URI である
- 根拠にする不変条件:
  - なし

### saniwa/userinfo/claims-supported-matches-response: claims_supported は、UserInfo か ID Token で返すことのあるクレームと一致させる

- 理由: OpenID Connect Discovery 1.0 は、claims_supported に、値を返せる可能性のあるクレームを示すことを勧める。saniwa は標準より厳しくし、公開する内容と応答を一致させる。このため、クレームの JSON の名前は DSL の1か所で定義し、UserInfo の値の組み立てとメタデータの両方に使う。
- 関係する要求: oidc-discovery/metadata/claims-supported
- 根拠にする制約:
  - session/user-info/id-token-claims ID Token に含めるクレームの名前を、メタデータで公開する
  - session/user-info/subject-claim scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する
- 根拠にする不変条件:
  - session/invariant/user-info-claims-published UserInfo で返すクレームと sub の名前は、メタデータの claims_supported に含まれる。値の無い属性からは、sub のほかにクレームを返さない

### saniwa/userinfo/no-query-token: アクセストークンは Authorization ヘッダーか本文で受け取り、URL では受け取らない

- 理由: URL はログや履歴に残る。クエリに access_token があれば、使わずに invalid_request を返す。
- 関係する要求: rfc6750/request/form-body、rfc6750/token/no-url
- 根拠にする制約:
  - session/bearer/malformed 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする
- 根拠にする不変条件:
  - session/invariant/bearer-request-checked UserInfo のアクセストークンを調べるのは、1つの方法で送られたときだけである。形式の誤りは HTTP 400 と invalid_request、使えないトークンは HTTP 401 と invalid_token、認証情報の無いリクエストは HTTP 401 で、エラーコードを付けずに返す

### saniwa/userinfo/unverified-returned: 確認していないメールアドレスと電話番号も、false を添えて返す

- 理由: OpenID Connect Core 1.0 の 5.1 の定義は、email_verified と phone_number_verified の値に false を認める。確認していないことは false で伝わるため、値を省かない。値を信頼するかどうかは、クライアントが判断する。
- 関係する要求: oidc-core/scope/email、oidc-core/scope/phone
- 根拠にする制約:
  - なし
- 根拠にする不変条件:
  - なし

### saniwa/userinfo/values-from-host: 利用者の属性は組み込むアプリケーションが渡し、返すクレームと値は規則が決める

- 理由: 利用者の属性は、アプリケーションが持つ。アプリケーションは、属性を型の値として渡す。規則は、返すクレームの JSON の名前と値を決め、許さないクレームと値の無いクレームを除く。アカウントが無くなっていれば、invalid_token を返す。
- 関係する要求: oidc-core/userinfo/omit-missing、oidc-core/userinfo/sub
- 根拠にする制約:
  - session/user-info/omit-empty-address 住所のメンバーがすべて無ければ、address ごと省く
  - session/user-info/omit-missing-claim 値の無いクレームは、応答から省く
  - session/user-info/released-with-value 返してよいクレームのうち、値があるものだけを返す
  - session/user-info/unknown-account 利用者がいなくなったアクセストークンは、使えないトークンと同じ invalid_token とする
- 根拠にする不変条件:
  - なし

### saniwa/userinfo/verified-with-value: メールアドレスと電話番号は、確認済みかどうかと1組にして受け取る

- 理由: 値と確認の結果を別々に受け取ると、値を替えた後に古い確認の結果が残る組み合わせと、値の無い確認の結果を作れる。1組にして、値がある場合だけ email_verified と phone_number_verified を返す。
- 関係する要求: oidc-core/scope/email、oidc-core/scope/phone
- 根拠にする制約:
  - なし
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
  - session/registration/scopes-openid 登録する scope は openid を含む [ScopesIncludeOpenid、対象の項目 scopes、違反]
  - session/registration/redirect-uris-present redirect_uri を1つ以上登録する [RedirectUrisPresent、対象の項目 redirectUris、違反]
  - session/registration/native-public-client ネイティブクライアントは、認証情報を登録しない [NativePublicClient、対象の項目 authentication、違反]

## モデルの外から呼ぶ関数と数えない制約

どのアクション、定数、不変条件からも呼ばれない関数の中の制約は、適用済みと数えない。モデルの外から呼ぶ関数は、公開する関数として宣言し、宣言したものは数える。

- 公開する関数:
  - accessTokenLifetimeAllowed
  - authorizationResponse
  - bearerErrorResponse
  - browserIdOf
  - checkBearerRequest
  - checkTokenRequest
  - clientPresentation
  - codeDiscardable
  - codeLifetimeAllowed
  - documentClientScopesAllowed
  - documentReadLimit
  - documentRegistration
  - endpointsAllowed
  - errorPage
  - idTokenLifetimeAllowed
  - isClientIdentifierUrl
  - issuerAllowed
  - parseRegisteredScopes
  - providerMetadata
  - readDestination
  - registeredClientsAllowed
  - registrationFindings
  - requestBindingOf
  - requestCookieLimitAllowed
  - requestDiscardable
  - requestLifetimeAllowed
  - tokenDiscardable
  - tokenErrorOf
  - tokenErrorResponse
  - tokenIdOf
  - tokenResponse
  - userInfo
  - userInfoErrorResponse
  - usesMetadataDocument
- 数えなくなった制約:
  - なし

## 未対応の一覧

OP が主体か主体が明示されていない必須の要求のうち、適用する制約が無いか、確認する不変条件も到達確認も無いものを、理由つきで載せる。

- oauth-cimd/cache/no-errors: 制約と不変条件が無い。外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。 この処理は外側の層の要求であり、規則では確認していない。
- oauth-cimd/cache/no-invalid-documents: 制約と不変条件が無い。外側の層は、documentRegistration が登録内容を返した応答だけをキャッシュする。 この処理は外側の層の要求であり、規則では確認していない。
- oauth-cimd/discovery-error/token-endpoint: 不変条件が無い。認可コードの交換では文書を取得しないため、取得の失敗は起きない。文書で登録できない client_id の交換は、discoveredClientAuthenticated が失敗とし、invalid_client を返す。取得の失敗を表す入力がモデルに無いため、不変条件は無い。
- oauth-cimd/discovery/no-redirect-following: 制約と不変条件が無い。規則は、3xx を含む 200 以外の状態コードを拒否する。外側の層は、リダイレクトを追従せず、受け取った状態コードを規則に渡す。 この処理は外側の層の要求であり、規則では確認していない。
- oauth-cimd/document/fetched-url: 制約と不変条件が無い。規則は、文書の client_id をリクエストの client_id と比べる。外側の層は、client_id の文字列を変えずに取得先の URL とする。 この処理は外側の層の要求であり、規則では確認していない。
- oauth-cimd/ssrf/no-loopback-in-production: 制約と不変条件が無い。外側の層は、ループバックからの取得を許す開発用の例外を、本番の配備で使わない。 この処理は外側の層の要求であり、規則では確認していない。
- oauth-cimd/ssrf/special-use-addresses: 制約と不変条件が無い。client_id の URL の判定 (isClientIdentifierUrl) は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレスには接続しない。 この処理は外側の層の要求であり、規則では確認していない。
- oauth-cimd/url/https-scheme: 不変条件が無い。client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- oauth-cimd/url/no-dot-segments: 不変条件が無い。client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- oauth-cimd/url/no-fragment: 不変条件が無い。client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- oauth-cimd/url/no-normalization: 不変条件が無い。規則は、client_id を正規化せずに文字列として比べる。表記だけが異なる client_id は代表値に無いため、不変条件では確認していない。評価器の単体テストで確認する。
- oauth-cimd/url/no-userinfo: 不変条件が無い。client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- oauth-cimd/url/path-required: 不変条件が無い。client_id の URL の判定 (isClientIdentifierUrl) で確認し、認可の開始がこの規則を使う。検査用の対応表は正しい URL の代表値だけを持つため、不変条件では確認していない。評価器の単体テストで確認する。
- oidc-core/authorization-endpoint/get-and-post: 制約と不変条件が無い。HTTP のメソッドはモデルに無い。GET と POST を受け付けることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- oidc-core/claims/email-syntax: 制約と不変条件が無い。EmailAddress は文字集合と長さだけを検査し、addr-spec の構文を検査しない。値は組み込む側が登録する。組み込む側は、この要求を満たす値だけを渡す。
- oidc-core/claims/picture-image: 制約と不変条件が無い。WebUri はスキームと URI の文字だけを検査し、参照先が画像であるかを検査しない。値は組み込む側が登録する。組み込む側は、この要求を満たす値だけを渡す。
- oidc-core/claims/verified-phone-format: 制約と不変条件が無い。PhoneNumber は文字集合と長さだけを検査し、確認済みの場合も E.164 と RFC 3966 の形式を検査しない。値は組み込む側が登録する。組み込む側は、この要求を満たす値だけを渡す。
- oidc-core/id-token/aud: 制約が無い。aud は、コードが持つ client_id の代入で、条件を持たないため、制約は無い。交換したクライアントとの一致を、不変条件 (idTokenBound) で確認する。
- oidc-core/id-token/iat: 制約が無い。iat は、交換の時刻の代入で、条件を持たないため、制約は無い。交換の時刻との一致を、不変条件 (idTokenBound) で確認する。
- oidc-core/id-token/signed: 制約と不変条件が無い。署名は純粋関数の外側の要求である。モデルは ID Token の内容までを扱い、署名した文字列を持たないため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- oidc-core/id-token/sub: 制約が無い。sub は、コードが持つアカウントの識別子の代入で、条件を持たないため、制約は無い。コードを発行した利用者との一致を、不変条件 (idTokenBound) で確認する。
- oidc-core/id-token/sub-length: 制約と不変条件が無い。アカウントの識別子は、OP を組み込む側が作る。識別子の型は長さと文字集合の制約を持てないため、255文字以下の ASCII であることを確かめる制約も不変条件も無い。
- oidc-core/op/rs256: 制約と不変条件が無い。メタデータに載せる署名のアルゴリズムは RS256 とする (signingAlgorithms)。実際の署名は純粋関数の外側の要求であるため、署名の方法についての制約も不変条件も無い。署名を公開鍵で検証することは確認していない。外側の層は未実装で、DSL から設計し直す。
- oidc-core/prompt-consent/error-if-cannot: 不変条件が無い。同意を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=consent は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。
- oidc-core/prompt-login/error-if-cannot: 不変条件が無い。再認証できない場合のうち、利用者の取り消しは access_denied で失敗にし (cancelRequest)、id_token_hint と異なるアカウントでのログインは login_required で失敗にする (hintMismatch と settle)。prompt=login は prompt=none と併用できず、この併用は invalid_request で拒否する。これらの失敗を確認する不変条件は無く、到達確認 (reachCancelled、reachHintMismatch、reachConflictRejected) で到達できることだけを確認する。
- oidc-core/prompt-select-account/error-if-cannot: 不変条件が無い。選択を得られない場合のうち、利用者の取り消しだけを access_denied で失敗にする (cancelRequest)。prompt=select_account は prompt=none と併用できず、この併用は invalid_request で拒否する。取り消しで失敗することを確認する不変条件は無く、到達確認 (reachCancelled) で到達できることだけを確認する。
- oidc-core/server-mti/acr-values: 不変条件が無い。モデルの認可リクエストは acr_values を持たない。OP は acr_values を読まないため、指定されてもエラーにならない。指定してもログインが成功することは、参考実装の HTTP のテストで確認する。
- oidc-core/token-response/id-token: 制約と不変条件が無い。ID Token の内容は交換の規則が必ず作り、トークンに持たせる。署名した文字列を id_token として応答に含めることは、HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- oidc-core/userinfo/bearer: 制約と不変条件が無い。HTTP のヘッダーはモデルに無い。Bearer のアクセストークンを読み取ることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- oidc-core/userinfo/content-type: 制約と不変条件が無い。応答の本文の形式はモデルに無い。application/json で返すことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- oidc-core/userinfo/methods: 制約と不変条件が無い。HTTP のメソッドはモデルに無い。GET と POST を受け付けることは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- oidc-discovery/configuration/json: 制約と不変条件が無い。メタデータの内容は規則 (providerMetadata) が決める。JSON への書き出しと Content-Type は HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- oidc-discovery/configuration/success-response: 不変条件が無い。状態コードは定数 successStatus が決める。値は定数で状態に依存しないため、不変条件は無い。応答がこの定数を使うことと、application/json の本文を返すことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、確認していない。JSON オブジェクトのメンバーについての部分も、確認していない。
- oidc-discovery/metadata/authorization-endpoint-https: 不変条件が無い。設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- oidc-discovery/metadata/jwks-no-private-key: 制約と不変条件が無い。鍵は純粋関数の外側に置くため、モデルに無い。公開する JWK Set の内容は確認していない。外側の層は未実装で、DSL から設計し直す。
- oidc-discovery/metadata/jwks-uri-https: 不変条件が無い。設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- oidc-discovery/metadata/token-endpoint-https: 不変条件が無い。設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- oidc-discovery/metadata/userinfo-endpoint-https: 不変条件が無い。設定の規則 (endpointsAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- rfc10017/cors/necessary-headers: 制約と不変条件が無い。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装は Discovery と JWKS を全オリジンに許可する。参考実装はトークンエンドポイントと UserInfo を登録済みの公開 web クライアントのオリジンに許可する。生成するコードは CORS に対応しない。
- rfc6749/access-token/confidential: 不変条件が無い。保存する状態に平文のアクセストークンが現れないことは、モデル検査の前の静的検査で確認し、現れたら生成を失敗させる。通信の経路はモデルに無い。
- rfc6749/access-token/unguessable: 制約と不変条件が無い。アクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。攻撃者のアクションは、知っている値だけを使い、推測は扱わない。
- rfc6749/authorization-endpoint/empty-as-omitted: 不変条件が無い。response_type と scope は、空の値を無いものとして扱う (parameterError)。client_id と redirect_uri は、空の値を除いた後に値が無ければ、readDestination がリダイレクトしない失敗にする。client_id と redirect_uri を含むパラメーターの空の値を規則に渡す前に除くことは、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。パラメーター全体について空の値を検査する不変条件は無い。
- rfc6749/client-password/basic-supported: 不変条件が無い。client_secret_basic で認証した交換が成功できることは、到達確認 (reachBasicExchange) で確認する。checkTokenRequest は、Authorization ヘッダーから読み取った Basic の client_id と client_secret か、読み取れなかったという事実を受け取る。Authorization ヘッダーの解析と、base64、UTF-8、form-urlencoded の復号は、HTTP の層の要求である。外側の層は未実装で、DSL から設計し直すため、HTTP Basic の提供全体は確認していない。
- rfc6749/client-password/brute-force: 不変条件が無い。client_secret の形式として、43文字以上の base64url であることだけを検査する。登録にはダイジェストだけを持つため、元の値の長さも乱数で作られたことも検査できない。256ビットの乱数で足りるという根拠は、client_secret を作る側が、暗号用の乱数から256ビットで作ることを前提とする。この前提は、モデルでも確認できない。モデルに推測の確率が無いため、総当たりへの保護を確認する不変条件も無い。
- rfc6749/client-password/tls: 制約と不変条件が無い。モデルに通信の経路が無いため、TLS を求める制約も、確認する不変条件も無い。
- rfc6749/credentials/no-guessing: 不変条件が無い。認可コードとアクセストークンと client_secret の推測は、秘密の値の形式の下限で防ぐ。利用者のパスワードの推測は、参考実装がパスワードの試行回数を制限して防ぐ。試行回数の制限は生成物の外側の処理であり、モデルには含まれない。モデルに推測の確率も無いため、確認する不変条件は無い。
- rfc6749/credentials/probability: 制約と不変条件が無い。認可コードとアクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。モデルに確率が無いため、制約も不変条件も無い。
- rfc6749/redirect-endpoint/no-fragment: 不変条件が無い。フラグメントを含まないことは、登録時の規則 (registrationFindings) で確認する。モデルの検査の代表値にフラグメントを含む値は無く、モデル検査の不変条件では確認していない。
- rfc6749/redirect-uri/query-retained: 制約と不変条件が無い。規則は、登録と一致した redirect_uri をそのまま宛先として返す。応答のパラメーターをクエリに加える処理は HTTP の層の要求であるため、制約も不変条件も無い。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。
- rfc6750/token/unguessable: 制約と不変条件が無い。アクセストークンは、暗号用の乱数から256ビットで作る要求である。乱数の生成は純粋関数の外側に置く。外側の層は未実装で、DSL から設計し直すため、この要求は確認していない。攻撃者のアクションは、知っている値だけを使い、推測は扱わない。
- rfc7591/metadata/unknown-ignored: 制約と不変条件が無い。草案は、この要求を文書に適用すると書いていない。saniwa は、設計判断として同じ扱いを選ぶ。文書の型 (ClientDocument) は規則が使う項目だけを持ち、外側の層がほかの項目を除く。 この処理は外側の層の要求であり、規則では確認していない。
- rfc7636/code-challenge/bind-to-code: 制約が無い。code_challenge を認可コードに紐づけることは、認可コードの作成時のフィールドの代入で、条件を持たない。紐づけを制約として書けないため、制約は無い。code_challenge_method は保持せず、S256 だけを扱う。交換で照合する不変条件 (exchangeBound) が、code_challenge の紐づけの欠落を間接的に検出する。
- rfc7636/code-challenge/no-expose: 制約と不変条件が無い。code_challenge を他者が取り出せる形でクライアントのリクエストに含めないことは、モデルに通信の経路と第三者が無いため、扱っていない。
- rfc8252/client-auth/shared-secret-as-public: 不変条件が無い。ネイティブクライアントの認証情報は、登録時の規則 (registrationFindings) で拒否する。モデル検査の不変条件では確認していない。
- rfc9207/iss/https-url: 不変条件が無い。設定の規則 (issuerAllowed) で、起動時に確認する。設定の値は状態に無いため、不変条件は無い。
- rfc9700/cors/authorization-endpoint: 制約と不変条件が無い。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) の手書きのコードは、認可エンドポイントに CORS のヘッダーを付けない。tests/example-cors.test.ts がその動作を確認している。生成するコードは CORS に対応しない。

## 適用しない要求の一覧

OP が主体でない要求と、任意の要求のうち、どの制約も不変条件も参照しないものを、理由つきで載せる。

- oauth-cimd/cache/http-headers: SHOULD で OP が主体だが、HTTP のヘッダーの読み取りは外側の層の要求である。文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- oauth-cimd/cache/maximum: SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、上限を設ける。
- oauth-cimd/cache/minimum: SHOULD で OP が主体である。後の変更で扱う。キャッシュの期限を決める規則で、下限を設ける。
- oauth-cimd/cache/rate-limit: MAY で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- oauth-cimd/discovery-error/inform-user: SHOULD で OP が主体だが、利用者にエラーを知らせる画面の表示は、画面を持たないヘッドレスなモデルの範囲外である。
- oauth-cimd/discovery-error/keep-cached: SHOULD NOT で OP が主体だが、キャッシュの保存は外側の層の要求である。文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- oauth-cimd/discovery/accept-header: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- oauth-cimd/discovery/fetch: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- oauth-cimd/discovery/refetch: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- oauth-cimd/privacy/no-user-information: SHOULD で OP が主体だが、文書の取得は純粋関数の外側の層の要求であるため、制約が無い。規則では確認していない。
- oauth-cimd/url/client-normalizes: SHOULD で RP が主体である。OP は、client_id を正規化せずに文字列として比べる。
- oidc-core/client-auth/default-basic: 登録の入力で認証の方法を省略した場合の既定値である。モデルの登録内容は認証の方法を必ず持ち、省略を表さない。
- oidc-core/id-token/acr-registered-meaning: OP は登録名を受け付けないため、登録名を別の意味で使うことは無い。組み込む側が IANA に登録済みの URI を設定する場合は、登録された意味を満たす責任が組み込む側にある。
- oidc-core/redirect-uri/required: RP が主体である。モデルの認可リクエストは redirect_uri を必ず持つ。
- oidc-core/token-request/redirect-uri-omitted: MAY で、redirect_uri の無い交換を受け付けない。checkTokenRequest が invalid_request で拒否する。
- oidc-core/userinfo/cors: モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで UserInfo エンドポイントの CORS に対応し、tests/example-cors.test.ts がその動作を確認している。生成するコードは CORS に対応しない。
- oidc-dcr/application-type/web-no-localhost: Implicit Grant を使う web クライアントに限る要求で、RP が主体である。モデルにグラント種別が無いため適用しない。web クライアントのホスト名の localhost は、設計判断により制限しない。
- oidc-discovery/cors/authorization-endpoint: NOT RECOMMENDED で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) の手書きのコードは、認可エンドポイントに CORS のヘッダーを付けない。tests/example-cors.test.ts がその動作を確認している。生成するコードは CORS に対応しない。
- oidc-discovery/cors/client-accessed-endpoints: SHOULD で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装が対応するのは、トークンエンドポイント、UserInfo、jwks_uri、openid-configuration である。参考実装に Dynamic Client Registration のエンドポイントは無い。生成するコードは CORS に対応しない。
- oidc-discovery/cors/openid-configuration: SHOULD で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装は openid-configuration を全オリジンに許可する。生成するコードは CORS に対応しない。
- rfc6749/redirect-endpoint/warn-without-tls: SHOULD で OP が主体だが、TLS を使えないときの警告は、画面の表示であり、ヘッドレスなモデルの範囲外である。redirect_uri は、web クライアントには https だけを許す。ネイティブクライアントには、https のほか、http のループバックと独自スキームも許し、この2つは TLS を使わない。いずれの場合も警告は出さない。
- rfc6749/redirect-error/inform-owner: SHOULD で OP が主体だが、資源所有者にエラーを知らせる画面の表示は、画面を持たないヘッドレスなモデルの範囲外である。リダイレクトを伴わない失敗は、失敗の状態として呼び出し側に返す。
- rfc6749/token-endpoint/client-authenticate: クライアントが主体で、OP の動作ではない。OP が認証を求めることは、rfc6749/token-request/require-client-auth で扱う。
- rfc6749/token-endpoint/unauthenticated-client-id: RP が主体である。モデルの交換は client_id を必ず持つ。
- rfc6749/token-request/grant-type: RP が主体である。authorization_code 以外の grant_type は、checkTokenRequest が unsupported_grant_type で拒否する。
- rfc6750/request/form-body: MAY で RP が主体である。OP は、POST の本文のアクセストークンも受け付ける。
- rfc6750/request/header: RP が主体である。OP は、Authorization ヘッダーのアクセストークンを受け付ける。
- rfc7636/code-challenge/required: RP が主体である。OP が code_challenge の無いリクエストを拒否する条件は、rfc7636/code-challenge/missing-error と設定が扱う。
- rfc7636/code-verifier/entropy: SHOULD で RP が主体である。code_verifier の生成はモデルに無く、代表値だけで検査する。
- rfc7636/s256/client-must-use: RP が主体である。モデルのクライアントは、code_challenge を送るときは S256 だけを使う。
- rfc8252/loopback/bind-both: RECOMMENDED で RP が主体である。ループバックへの束縛はクライアントの動作で、OP の動作ではない。
- rfc8252/loopback/ip-version: SHOULD NOT で RP が主体である。クライアントが IP のバージョンを仮定しないことはクライアントの動作で、OP の動作ではない。
- rfc8252/loopback/listen-only-loopback: 語なしで RP が主体である。ループバックのインターフェースだけで待ち受けることはクライアントの動作で、OP の動作ではない。
- rfc8252/registration/platform-info: MAY で OP が主体だが、OS 固有の識別情報の登録はモデルに無い。
- rfc9110/userinfo/sender-must-not-generate: 主体が送信者で、OP への要求ではない。OP は redirect_uri を受け取る側であり、登録と照合で userinfo を拒否する。この拒否は、userinfo を拒否する設計判断が扱う。
- rfc9470/acr-values/necessary: SHOULD で OP が主体だが、対象はアクセストークンで、saniwa のアクセストークンは acr を運ばない。エラーにすると、acr_values を希望として送る既存のクライアントのログインが失敗する。
- rfc9470/metadata/honor-signal: saniwa は RFC 9470 に対応していない。acr_values_supported の公開は、Discovery の任意の項目として行う。
- rfc9700/cors/client-accessed-endpoints: MAY で OP が主体である。モデルに HTTP の層が無いため、制約と不変条件が無い。CORS の応答は HTTP の層の処理である。TypeScript の参考実装 (examples/typescript-op/http/cors.ts) は手書きのコードで対応し、tests/example-cors.test.ts がその動作を確認している。参考実装が対応するのは、トークンエンドポイント、UserInfo、openid-configuration、jwks_uri である。参考実装に Dynamic Client Registration のエンドポイントは無い。生成するコードは CORS に対応しない。

## 判断の例外の一覧

制約の外に判断を持つ関数を、理由つきで許した一覧。

- eventsOf: 検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、操作の可否は決めない。
- issuanceOf: 検査用の履歴の記録で、不変条件が参照する観測値を作る。履歴の値は規格の条件ではなく、発行の可否は決めない。
