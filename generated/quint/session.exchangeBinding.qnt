module session {
  // 検査範囲 exchangeBinding: コードの交換。client_id、redirect_uri、code_verifier、有効期限が、コードに束縛した値と一致しない交換を拒否する
  type AccountId = str
  type BrowserId = str
  type ClientId = str
  type RequestId = str
  type CodeId = str
  type TokenId = str
  type RedirectUri = str
  type CodeVerifier = str
  type CodeChallenge = str
  type PromptParam = str
  type Duration = int
  type Prompt = | Prompt_None | Prompt_Login | Prompt_Consent | Prompt_SelectAccount | Prompt_Create
  type Operation = | Operation_Create | Operation_SelectAccount | Operation_Login | Operation_Consent
  type RedirectError = | RedirectError_InvalidRequest | RedirectError_LoginRequired | RedirectError_AccountSelectionRequired | RedirectError_ConsentRequired | RedirectError_AccessDenied
  type NoRedirectReason = | NoRedirectReason_UnknownClient | NoRedirectReason_MismatchedRedirectUri
  type PromptError = | PromptError_UnknownValue
  type Failure = | Failure_Redirected(RedirectError) | Failure_NotRedirected(NoRedirectReason)
  type ExchangeError = | ExchangeError_InvalidGrant | ExchangeError_CodeReplayed
  type CodeState = | CodeState_Issued | CodeState_Used(TokenId)
  type TokenState = | TokenState_Active | TokenState_Revoked
  type Authentication = { account: AccountId, at: int }
  type PendingState = { selected: Option_AccountId, done: Set[Operation], authenticated: Option_Authentication }
  type RequestState = | RequestState_Pending(PendingState) | RequestState_Issued(CodeId) | RequestState_Failed(Failure)
  type Consent = { account: AccountId, client: ClientId }
  type AuthRequest = { browser: BrowserId, client: ClientId, redirectUri: RedirectUri, prompts: Set[Prompt], maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: CodeChallenge, state: RequestState }
  type StartParams = { browser: BrowserId, client: ClientId, redirectUri: RedirectUri, prompt: PromptParam, maxAge: Option_Duration, idTokenHint: Option_AccountId, codeChallenge: CodeChallenge }
  type Code = { account: AccountId, client: ClientId, redirectUri: RedirectUri, codeChallenge: CodeChallenge, authTime: int, expiresAt: int, state: CodeState }
  type Token = { code: CodeId, account: AccountId, client: ClientId, state: TokenState }
  type Context = { accounts: Set[AccountId], session: (AccountId -> int), consents: Set[Consent] }
  type Started = { request: AuthRequest, code: Option_Code }
  type Granted = { code: Code, token: Token }
  type ExchangeInput = { client: ClientId, redirectUri: RedirectUri, verifier: CodeVerifier }
  type Decision = | Decision_NeedsOperation(Operation) | Decision_Ready(AccountId)
  type Authorization = | Authorization_Waiting(PendingState) | Authorization_Granted(Code) | Authorization_Rejected(Failure)
  type Event = { kind: Operation, request: RequestId, browser: BrowserId, account: AccountId, replacedExpired: bool }
  type Cancellation = { request: RequestId, browser: BrowserId }
  type Issuance = { request: RequestId, account: AccountId, code: CodeId, authTime: int, at: int, hadSession: bool, authenticatedAt: Option_Int }
  type Grant = { code: CodeId, token: TokenId, client: ClientId, redirectUri: RedirectUri, verifier: CodeVerifier, at: int }
  type Option_AccountId = | Option_AccountId_Some(AccountId) | Option_AccountId_None
  type Option_Authentication = | Option_Authentication_Some(Authentication) | Option_Authentication_None
  type Option_Code = | Option_Code_Some(Code) | Option_Code_None
  type Option_Duration = | Option_Duration_Some(Duration) | Option_Duration_None
  type Option_Int = | Option_Int_Some(int) | Option_Int_None
  type Option_NoRedirectReason = | Option_NoRedirectReason_Some(NoRedirectReason) | Option_NoRedirectReason_None
  type Result_Granted_ExchangeError = | Result_Granted_ExchangeError_Ok(Granted) | Result_Granted_ExchangeError_Err(ExchangeError)
  type Result_Set_Prompt_PromptError = | Result_Set_Prompt_PromptError_Ok(Set[Prompt]) | Result_Set_Prompt_PromptError_Err(PromptError)
  pure val codeLifetime: Duration = 2
  pure val registeredRedirects: (ClientId -> Set[RedirectUri]) = Map(("c1", Set("uri_callback")), ("c2", Set("uri_callback_slash")))
  pure val initialPending: PendingState = { selected: Option_AccountId_None, done: Set(), authenticated: Option_Authentication_None }
  pure val accountIds: Set[AccountId] = Set("a1", "a2")
  pure val browserIds: Set[BrowserId] = Set("b1")
  pure val clientCandidates: Set[ClientId] = Set("c1", "c2")
  pure val requestIds: Set[RequestId] = Set("q1", "q2")
  pure val codeIds: Set[CodeId] = Set("k1", "k2")
  pure val tokenIds: Set[TokenId] = Set("t1", "t2", "t3")
  pure val maxTime: int = 3
  pure val maxAgeChoices: Set[Option_Duration] = Set(Option_Duration_None)
  pure val hintChoices: Set[Option_AccountId] = Set(Option_AccountId_None)
  pure val uriChoices: Set[RedirectUri] = Set("uri_callback", "uri_callback_slash")
  pure val promptChoices: Set[PromptParam] = Set("prompt_empty")
  pure val verifierChoices: Set[CodeVerifier] = Set("verifier_rfc", "verifier_a", "verifier_b")
  pure val scenarioChoices: Set[int] = Set(1, 2)
  
  // S256 の code_challenge を code_verifier から計算する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 出典: RFC 7636 4.2 (強さの語なし) S256 は code_challenge = BASE64URL(SHA256(ASCII(code_verifier)))
  // 出典: RFC 7636 4.6 (MUST) code_verifier から code_challenge を計算して照合し、一致しなければ invalid_grant を返す
  pure def s256Challenge(verifier: CodeVerifier): CodeChallenge = if ((verifier == "verifier_rfc")) "challenge_rfc" else if ((verifier == "verifier_a")) "challenge_a" else "challenge_b"
  
  // redirect_uri が文字列として完全一致するか判定する
  // 出典: RFC 9700 2.1 (MUST) redirect_uri は登録値と文字列として完全一致したときだけ受理する。正規化も前方一致も行わない。ネイティブアプリの localhost のポート番号だけは規格上の例外だが、このモデルでは扱わない
  // 出典: RFC 6749 4.1.3 (MUST) コード交換の client_id は、コード発行時の値と一致する。redirect_uri の一致は、認可リクエストに含まれていた場合に求められる
  pure def uriExactMatch(left: RedirectUri, right: RedirectUri): bool = (left == right)
  
  // client_id と redirect_uri が登録済みか検証し、不正ならリダイレクトしない失敗の理由を返す
  // 出典: RFC 6749 4.1.2.1 (MUST) redirect_uri か client_id が不正なときは、利用者をリダイレクトしない
  // 出典: OpenID Connect Core 1.0 3.1.2.2 (MUST) 認可リクエストを検証し、不正なら拒否する
  pure def checkDestination(client: ClientId, uri: RedirectUri): Option_NoRedirectReason = if (not(registeredRedirects.keys().contains(client))) Option_NoRedirectReason_Some(NoRedirectReason_UnknownClient) else if (registeredRedirects.get(client).exists(registered => uriExactMatch(registered, uri))) Option_NoRedirectReason_None else Option_NoRedirectReason_Some(NoRedirectReason_MismatchedRedirectUri)
  
  // prompt を空白区切りで分解し、未知の値があれば拒否する
  // Quint 向けの抽象で置換 (具体定義は DSL に保持)
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (SHOULD) prompt の値に応じて login / consent / select_account の画面を表示する
  // 出典: OpenID Connect Core 1.0 3.1.2.2 (MUST) 認可リクエストを検証し、不正なら拒否する
  pure def parsePrompt(raw: PromptParam): Result_Set_Prompt_PromptError = if ((raw == "prompt_empty")) Result_Set_Prompt_PromptError_Ok(Set()) else if ((raw == "prompt_none")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_None)) else if ((raw == "prompt_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Login)) else if ((raw == "prompt_consent")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Consent)) else if ((raw == "prompt_select_account")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_SelectAccount)) else if ((raw == "prompt_create")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Create)) else if ((raw == "prompt_none_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_None, Prompt_Login)) else if ((raw == "prompt_create_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Create, Prompt_Login)) else if ((raw == "prompt_login_consent")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_Login, Prompt_Consent)) else if ((raw == "prompt_select_account_login")) Result_Set_Prompt_PromptError_Ok(Set(Prompt_SelectAccount, Prompt_Login)) else if ((raw == "prompt_unknown")) Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue) else if ((raw == "prompt_double_space")) Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue) else if ((raw == "prompt_upper")) Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue) else Result_Set_Prompt_PromptError_Err(PromptError_UnknownValue)
  
  // none または create を他の値と併用していないか判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (強さの語なし) prompt=none と他の値の併用はエラーとする
  // 出典: saniwa 設計判断 create併用 (設計判断) create と他の値の併用は規格では非推奨にとどまるが、saniwa は invalid_request で拒否する
  pure def hasPromptConflict(prompts: Set[Prompt]): bool = ((prompts.contains(Prompt_None) and (prompts.size() > 1)) or (prompts.contains(Prompt_Create) and (prompts.size() > 1)))
  
  // max_age=0 を prompt=login と同じ扱いにした prompt の集合を返す
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (強さの語なし) max_age=0 は prompt=login と同等である。原文がそう述べている
  pure def effectivePrompts(prompts: Set[Prompt], maxAge: Option_Duration): Set[Prompt] = match maxAge {
    | Option_Duration_Some(limit) => if ((limit == 0)) prompts.union(Set(Prompt_Login)) else prompts
    | Option_Duration_None => prompts
  }
  
  // 対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める
  pure def candidates(hint: Option_AccountId, selected: Option_AccountId, loggedIn: Set[AccountId]): Set[AccountId] = match selected {
    | Option_AccountId_Some(chosen) => Set(chosen)
    | Option_AccountId_None => match hint {
        | Option_AccountId_Some(hinted) => Set(hinted)
        | Option_AccountId_None => loggedIn
      }
  }
  
  // 候補がちょうど1つのときだけ、そのアカウントを返す
  pure def soleCandidate(pool: Set[AccountId]): Option_AccountId = if ((pool.size() == 1)) pool.fold(Option_AccountId_None, (found, account) => Option_AccountId_Some(account)) else Option_AccountId_None
  
  // prompt=create が未実施か判定する
  // 出典: Initiating User Registration via OpenID Connect 1.0 4 (MAY) クライアントが prompt=create を指定してよいという文である。OP が登録の画面を表示することに強さの語は無い
  pure def needsCreate(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Create) and not(done.contains(Operation_Create)))
  
  // アカウントの選択が必要か判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (SHOULD) prompt の値に応じて login / consent / select_account の画面を表示する
  // 出典: OpenID Connect Core 1.0 3.1.2.6 (強さの語なし) login_required / account_selection_required / consent_required などのエラーコード
  // 出典: saniwa 設計判断 選択必須 (設計判断) ログイン済みが複数あり対象が決まらないとき、prompt が無くても選択を必須とする
  pure def needsSelect(prompts: Set[Prompt], done: Set[Operation], pool: Set[AccountId], loggedIn: Set[AccountId]): bool = (((prompts.contains(Prompt_SelectAccount) and not(done.contains(Operation_SelectAccount))) and (loggedIn.size() > 0)) or (pool.size() > 1))
  
  // prompt=login のリクエスト内の認証が未実施か判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (SHOULD) prompt の値に応じて login / consent / select_account の画面を表示する
  // 出典: OpenID Connect Core 1.0 3.1.2.3 (MUST) prompt=login のときは、認証済みでも再認証する
  pure def promptedLogin(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Login) and not(done.contains(Operation_Login)))
  
  // 対象アカウントが開始元のブラウザにログインしていないか判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.6 (強さの語なし) login_required / account_selection_required / consent_required などのエラーコード
  // 出典: saniwa 設計判断 操作順序 (設計判断) 操作の順序は create、select_account、login、consent とする。確認した節（Core 3.1.2.1 から 3.1.2.3 と prompt=create の仕様）に順序の規定が見当たらないため、saniwa が決めた
  pure def sessionMissing(target: Option_AccountId, loggedIn: Set[AccountId]): bool = match target {
    | Option_AccountId_Some(account) => not(loggedIn.contains(account))
    | Option_AccountId_None => true
  }
  
  // アカウントの最後の認証からの経過時間が max_age を超えているか判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (MUST) max_age を超えた認証は再認証を試みる
  pure def expiredAuth(account: AccountId, session: (AccountId -> int), maxAge: Option_Duration, now: int): bool = match maxAge {
    | Option_Duration_Some(limit) => if (session.keys().contains(account)) ((now - session.get(account)) > limit) else false
    | Option_Duration_None => false
  }
  
  // アカウントがこのリクエスト内で認証し、ブラウザのログインの認証時刻がその記録の時刻以上か判定する
  // 出典: saniwa 設計判断 max_age再認証 (設計判断) そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた
  pure def authenticatedInRequest(authenticated: Option_Authentication, account: AccountId, session: (AccountId -> int)): bool = match authenticated {
    | Option_Authentication_Some(record) => if (((record.account == account) and session.keys().contains(account))) (session.get(account) >= record.at) else false
    | Option_Authentication_None => false
  }
  
  // 最後の認証からの経過時間が max_age を超え、かつこのリクエスト内で認証していないか判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (MUST) max_age を超えた認証は再認証を試みる
  // 出典: saniwa 設計判断 max_age再認証 (設計判断) そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた
  pure def authStale(target: Option_AccountId, session: (AccountId -> int), maxAge: Option_Duration, now: int, authenticated: Option_Authentication): bool = match target {
    | Option_AccountId_Some(account) => (expiredAuth(account, session, maxAge, now) and not(authenticatedInRequest(authenticated, account, session)))
    | Option_AccountId_None => false
  }
  
  // 認証が必要か判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (SHOULD) prompt の値に応じて login / consent / select_account の画面を表示する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (MUST) max_age を超えた認証は再認証を試みる
  // 出典: OpenID Connect Core 1.0 3.1.2.6 (強さの語なし) login_required / account_selection_required / consent_required などのエラーコード
  // 出典: saniwa 設計判断 max_age再認証 (設計判断) そのリクエスト内で対象アカウントのログインが完了していれば、max_age を満たしたとみなす。確認した節 (Core 3.1.2.1) に、操作の途中で経過した時間の扱いの規定が見当たらなかったため、saniwa が決めた
  pure def needsLogin(prompts: Set[Prompt], pending: PendingState, target: Option_AccountId, session: (AccountId -> int), maxAge: Option_Duration, now: int): bool = ((promptedLogin(prompts, pending.done) or sessionMissing(target, session.keys())) or authStale(target, session, maxAge, now, pending.authenticated))
  
  // prompt=consent のリクエスト内の同意が未実施か判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (SHOULD) prompt の値に応じて login / consent / select_account の画面を表示する
  pure def consentPrompted(prompts: Set[Prompt], done: Set[Operation]): bool = (prompts.contains(Prompt_Consent) and not(done.contains(Operation_Consent)))
  
  // 対象アカウントとクライアントの組に既存の同意が無いか判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.6 (強さの語なし) login_required / account_selection_required / consent_required などのエラーコード
  // 出典: saniwa 設計判断 同意必須 (設計判断) 同意が無ければ prompt が無くても同意を必須とする
  pure def consentMissing(consents: Set[Consent], target: Option_AccountId, client: ClientId): bool = match target {
    | Option_AccountId_Some(account) => not(consents.contains({ account: account, client: client }))
    | Option_AccountId_None => true
  }
  
  // 同意が必要か判定する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (SHOULD) prompt の値に応じて login / consent / select_account の画面を表示する
  // 出典: OpenID Connect Core 1.0 3.1.2.6 (強さの語なし) login_required / account_selection_required / consent_required などのエラーコード
  pure def needsConsent(prompts: Set[Prompt], done: Set[Operation], consents: Set[Consent], target: Option_AccountId, client: ClientId): bool = (consentPrompted(prompts, done) or consentMissing(consents, target, client))
  
  // 次に必要な操作を、状態から導出する。順序は create、select_account、login、consent
  // 出典: saniwa 設計判断 操作順序 (設計判断) 操作の順序は create、select_account、login、consent とする。確認した節（Core 3.1.2.1 から 3.1.2.3 と prompt=create の仕様）に順序の規定が見当たらないため、saniwa が決めた
  pure def nextOperation(req: AuthRequest, pending: PendingState, ctx: Context, now: int): Decision = {
    val prompts = effectivePrompts(req.prompts, req.maxAge)
    {
      val done = pending.done
      {
        val loggedIn = ctx.session.keys()
        {
          val pool = candidates(req.idTokenHint, pending.selected, loggedIn)
          {
            val target = soleCandidate(pool)
            if (needsCreate(prompts, done)) Decision_NeedsOperation(Operation_Create) else if (needsSelect(prompts, done, pool, loggedIn)) Decision_NeedsOperation(Operation_SelectAccount) else if (needsLogin(prompts, pending, target, ctx.session, req.maxAge, now)) Decision_NeedsOperation(Operation_Login) else if (needsConsent(prompts, done, ctx.consents, target, req.client)) Decision_NeedsOperation(Operation_Consent) else match target {
              | Option_AccountId_Some(account) => Decision_Ready(account)
              | Option_AccountId_None => Decision_NeedsOperation(Operation_Login)
            }
          }
        }
      }
    }
  }
  
  // 実行できない操作に対応するエラーコードを返す
  // 出典: OpenID Connect Core 1.0 3.1.2.6 (強さの語なし) login_required / account_selection_required / consent_required などのエラーコード
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (MUST) prompt=none では画面を表示せず、実行できなければエラーを返す
  // 出典: OpenID Connect Core 1.0 3.1.2.3 (MUST) prompt=none のとき、利用者が認証済みでなければエラーを返し、利用者に操作を求めない
  pure def errorFor(operation: Operation): RedirectError = if ((operation == Operation_SelectAccount)) RedirectError_AccountSelectionRequired else if ((operation == Operation_Login)) RedirectError_LoginRequired else if ((operation == Operation_Consent)) RedirectError_ConsentRequired else RedirectError_InvalidRequest
  
  // アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す
  pure def authTimeOf(session: (AccountId -> int), account: AccountId, now: int): int = if (session.keys().contains(account)) session.get(account) else now
  
  // 必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (MUST) prompt=none では画面を表示せず、実行できなければエラーを返す
  // 出典: OpenID Connect Core 1.0 3.1.2.3 (MUST) prompt=none のとき、利用者が認証済みでなければエラーを返し、利用者に操作を求めない
  // 出典: OpenID Connect Core 1.0 3.1.2.6 (強さの語なし) login_required / account_selection_required / consent_required などのエラーコード
  // 出典: RFC 7636 4.4 (MUST) code_challenge を認可コードに紐づけて保持する
  pure def authorize(req: AuthRequest, pending: PendingState, ctx: Context, now: int): Authorization = match nextOperation(req, pending, ctx, now) {
    | Decision_Ready(account) => Authorization_Granted({ account: account, client: req.client, redirectUri: req.redirectUri, codeChallenge: req.codeChallenge, authTime: authTimeOf(ctx.session, account, now), expiresAt: (now + codeLifetime), state: CodeState_Issued })
    | Decision_NeedsOperation(operation) => if (req.prompts.contains(Prompt_None)) Authorization_Rejected(Failure_Redirected(errorFor(operation))) else Authorization_Waiting(pending)
  }
  
  // 認可リクエストを検証して開始する。宛先の誤りはリダイレクトを伴わない失敗にする
  // 出典: RFC 6749 4.1.2.1 (MUST) redirect_uri か client_id が不正なときは、利用者をリダイレクトしない
  // 出典: RFC 6749 4.1.2.1 (MUST) invalid_request と access_denied のエラーを返す
  // 出典: OpenID Connect Core 1.0 3.1.2.2 (MUST) 認可リクエストを検証し、不正なら拒否する
  // 出典: OpenID Connect Core 1.0 3.1.2.1 (MUST) prompt=none では画面を表示せず、実行できなければエラーを返す
  pure def startRequest(params: StartParams, ctx: Context, now: int, codeId: CodeId): Started = match checkDestination(params.client, params.redirectUri) {
    | Option_NoRedirectReason_Some(reason) => { request: { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, state: RequestState_Failed(Failure_NotRedirected(reason)) }, code: Option_Code_None }
    | Option_NoRedirectReason_None => match parsePrompt(params.prompt) {
        | Result_Set_Prompt_PromptError_Err(_) => { request: { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: Set(), maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None }
        | Result_Set_Prompt_PromptError_Ok(prompts) => if (hasPromptConflict(prompts)) { request: { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, state: RequestState_Failed(Failure_Redirected(RedirectError_InvalidRequest)) }, code: Option_Code_None } else {
            val base = { browser: params.browser, client: params.client, redirectUri: params.redirectUri, prompts: prompts, maxAge: params.maxAge, idTokenHint: params.idTokenHint, codeChallenge: params.codeChallenge, state: RequestState_Pending(initialPending) }
            match authorize(base, initialPending, ctx, now) {
              | Authorization_Waiting(pending) => { request: base.with("state", RequestState_Pending(pending)), code: Option_Code_None }
              | Authorization_Granted(code) => { request: base.with("state", RequestState_Issued(codeId)), code: Option_Code_Some(code) }
              | Authorization_Rejected(failure) => { request: base.with("state", RequestState_Failed(failure)), code: Option_Code_None }
            }
          }
      }
  }
  
  // 認証の記録のうち、指定したアカウントのものだけを残す
  pure def authenticationFor(authenticated: Option_Authentication, account: AccountId): Option_Authentication = match authenticated {
    | Option_Authentication_Some(record) => if ((record.account == account)) Option_Authentication_Some(record) else Option_Authentication_None
    | Option_Authentication_None => Option_Authentication_None
  }
  
  // コードの発行を検査用の履歴として記録する。発行時点でログインしていたかと、リクエスト内の認証の時刻も記録する
  pure def issuanceOf(request: RequestId, code: Code, codeId: CodeId, session: (AccountId -> int), now: int, authenticated: Option_Authentication): Issuance = { request: request, account: code.account, code: codeId, authTime: code.authTime, at: now, hadSession: session.keys().contains(code.account), authenticatedAt: match authenticationFor(authenticated, code.account) {
    | Option_Authentication_Some(record) => Option_Int_Some(record.at)
    | Option_Authentication_None => Option_Int_None
  } }
  
  // コードが使用済みか、状態から読み取る
  pure def isUsed(code: Code): bool = match code.state {
    | CodeState_Issued => false
    | CodeState_Used(_) => true
  }
  
  // 使用済みコードの再提示か判定する
  // 出典: RFC 6749 4.1.2 (MUST) 使用済みの認可コードの再提示を拒否する
  pure def replayDetected(code: Code): bool = isUsed(code)
  
  // 交換の client_id がコードに束縛した値と一致するか判定する
  // 出典: RFC 6749 4.1.3 (MUST) コード交換の client_id は、コード発行時の値と一致する。redirect_uri の一致は、認可リクエストに含まれていた場合に求められる
  // 出典: OpenID Connect Core 1.0 3.1.3.2 (MUST) トークンリクエストを検証する
  pure def clientMatches(code: Code, client: ClientId): bool = (code.client == client)
  
  // 交換の redirect_uri がコードに束縛した値と完全一致するか判定する
  // 出典: RFC 6749 4.1.3 (MUST) コード交換の client_id は、コード発行時の値と一致する。redirect_uri の一致は、認可リクエストに含まれていた場合に求められる
  // 出典: OpenID Connect Core 1.0 3.1.3.2 (MUST) トークンリクエストを検証する
  pure def redirectMatches(code: Code, uri: RedirectUri): bool = uriExactMatch(code.redirectUri, uri)
  
  // code_verifier から計算した S256 の code_challenge が、コードに束縛した値と一致するか判定する
  // 出典: RFC 7636 4.6 (MUST) code_verifier から code_challenge を計算して照合し、一致しなければ invalid_grant を返す
  // 出典: RFC 7636 4.2 (強さの語なし) S256 は code_challenge = BASE64URL(SHA256(ASCII(code_verifier)))
  pure def verifierMatches(code: Code, verifier: CodeVerifier): bool = (s256Challenge(verifier) == code.codeChallenge)
  
  // コードが有効期限内か判定する
  // 出典: RFC 6749 4.1.2 (MUST) 使用済みの認可コードの再提示を拒否する
  // 出典: OpenID Connect Core 1.0 3.1.3.2 (MUST) トークンリクエストを検証する
  pure def notExpired(code: Code, now: int): bool = (now < code.expiresAt)
  
  // コードを交換する。束縛した値がすべて一致したときだけ成功し、使用済みコードの再提示は拒否する
  // 出典: RFC 6749 4.1.2 (MUST) 使用済みの認可コードの再提示を拒否する
  // 出典: RFC 6749 4.1.3 (MUST) コード交換の client_id は、コード発行時の値と一致する。redirect_uri の一致は、認可リクエストに含まれていた場合に求められる
  // 出典: RFC 7636 4.6 (MUST) code_verifier から code_challenge を計算して照合し、一致しなければ invalid_grant を返す
  // 出典: OpenID Connect Core 1.0 3.1.3.2 (MUST) トークンリクエストを検証する
  pure def exchangeCode(code: Code, input: ExchangeInput, now: int, tokenId: TokenId, codeId: CodeId): Result_Granted_ExchangeError = if (replayDetected(code)) Result_Granted_ExchangeError_Err(ExchangeError_CodeReplayed) else if ((((clientMatches(code, input.client) and redirectMatches(code, input.redirectUri)) and verifierMatches(code, input.verifier)) and notExpired(code, now))) Result_Granted_ExchangeError_Ok({ code: code.with("state", CodeState_Used(tokenId)), token: { code: codeId, account: code.account, client: code.client, state: TokenState_Active } }) else Result_Granted_ExchangeError_Err(ExchangeError_InvalidGrant)
  
  // コードから発行したトークンをすべて失効させる
  // 出典: RFC 6749 4.1.2 (SHOULD) 再提示されたコードから発行済みのトークンを失効させる
  pure def revokeTokensOf(tokens: (TokenId -> Token), codeId: CodeId): (TokenId -> Token) = tokens.keys().mapBy(tokenId => if ((tokens.get(tokenId).code == codeId)) tokens.get(tokenId).with("state", TokenState_Revoked) else tokens.get(tokenId))
  
  // コードの交換の成功を検査用の履歴として記録する
  pure def grantOf(codeId: CodeId, input: ExchangeInput, tokenId: TokenId, now: int): Grant = { code: codeId, token: tokenId, client: input.client, redirectUri: input.redirectUri, verifier: input.verifier, at: now }
  
  var accounts: Set[AccountId]
  var sessions: (BrowserId -> (AccountId -> int))
  var consents: Set[Consent]
  var requests: (RequestId -> AuthRequest)
  var codes: (CodeId -> Code)
  var tokens: (TokenId -> Token)
  var clock: int
  var events: Set[Event]
  var cancellations: Set[Cancellation]
  var issuances: Set[Issuance]
  var grants: Set[Grant]
  var replayed: Set[CodeId]
  
  action init = {
    nondet scenario = scenarioChoices.oneOf()
    all {
      accounts' = if ((scenario >= 2)) Set("a1", "a2") else Set("a1"),
      sessions' = browserIds.mapBy(browser => if (((browser == "b1") and (scenario >= 1))) if ((scenario == 2)) Map(("a1", 0), ("a2", 0)) else Map(("a1", 0)) else Map()),
      consents' = if ((scenario == 1)) Set({ account: "a1", client: "c1" }) else if ((scenario == 2)) Set({ account: "a1", client: "c1" }, { account: "a2", client: "c1" }) else Set(),
      requests' = Map(),
      codes' = Map(),
      tokens' = Map(),
      clock' = 0,
      events' = Set(),
      cancellations' = Set(),
      issuances' = Set(),
      grants' = Set(),
      replayed' = Set(),
    }
  }
  
  // 時刻が1進む
  action tick = {
    all {
      (clock < maxTime),
      clock' = (clock + 1),
      accounts' = accounts,
      sessions' = sessions,
      consents' = consents,
      requests' = requests,
      codes' = codes,
      tokens' = tokens,
      events' = events,
      cancellations' = cancellations,
      issuances' = issuances,
      grants' = grants,
      replayed' = replayed,
    }
  }
  
  // 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む
  action startRequestAction = {
    nondet rid = requestIds.exclude(requests.keys()).oneOf()
    nondet browser = browserIds.oneOf()
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet raw = promptChoices.oneOf()
    nondet maxAge = maxAgeChoices.oneOf()
    nondet hint = hintChoices.oneOf()
    nondet verifier = verifierChoices.oneOf()
    val challenge = s256Challenge(verifier)
    nondet codeId = codeIds.oneOf()
    val ctx = { accounts: accounts, session: sessions.get(browser), consents: consents }
    val started = startRequest({ browser: browser, client: client, redirectUri: uri, prompt: raw, maxAge: maxAge, idTokenHint: hint, codeChallenge: challenge }, ctx, clock, codeId)
    all {
      requests' = requests.put(rid, started.request),
      match started.code {
        | Option_Code_Some(code) => all {
          not(codes.keys().contains(codeId)),
          codes' = codes.put(codeId, code),
          issuances' = issuances.union(Set(issuanceOf(rid, code, codeId, ctx.session, clock, Option_Authentication_None))),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          grants' = grants,
          replayed' = replayed,
        }
        | Option_Code_None => all {
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          codes' = codes,
          tokens' = tokens,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
          grants' = grants,
          replayed' = replayed,
        }
      },
    }
  }
  
  // クライアントがコードを交換する。束縛した値と一致しない値と、使用済みコードの再提示を含む
  action exchangeAction = {
    nondet codeId = codes.keys().oneOf()
    nondet client = clientCandidates.oneOf()
    nondet uri = uriChoices.oneOf()
    nondet verifier = verifierChoices.oneOf()
    nondet tokenId = tokenIds.oneOf()
    val code = codes.get(codeId)
    val input = { client: client, redirectUri: uri, verifier: verifier }
    all {
      replayed' = if (isUsed(code)) replayed.union(Set(codeId)) else replayed,
      match exchangeCode(code, input, clock, tokenId, codeId) {
        | Result_Granted_ExchangeError_Ok(granted) => all {
          not(tokens.keys().contains(tokenId)),
          codes' = codes.put(codeId, granted.code),
          tokens' = tokens.put(tokenId, granted.token),
          grants' = grants.union(Set(grantOf(codeId, input, tokenId, clock))),
          accounts' = accounts,
          sessions' = sessions,
          consents' = consents,
          requests' = requests,
          clock' = clock,
          events' = events,
          cancellations' = cancellations,
          issuances' = issuances,
        }
        | Result_Granted_ExchangeError_Err(failure) => all {
          match failure {
            | ExchangeError_InvalidGrant => all {
              false,
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              tokens' = tokens,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              issuances' = issuances,
              grants' = grants,
            }
            | ExchangeError_CodeReplayed => all {
              tokens' = revokeTokensOf(tokens, codeId),
              accounts' = accounts,
              sessions' = sessions,
              consents' = consents,
              requests' = requests,
              codes' = codes,
              clock' = clock,
              events' = events,
              cancellations' = cancellations,
              issuances' = issuances,
              grants' = grants,
            }
          },
        }
      },
    }
  }
  
  action step = any {
    tick,
    startRequestAction,
    exchangeAction,
  }
  
  // 1つのコードの交換は最大1回成功する
  // 出典: RFC 6749 4.1.2 (MUST) 使用済みの認可コードの再提示を拒否する
  val singleExchange = grants.forall(first => grants.forall(second => ((first.code == second.code) implies (first.token == second.token))))
  
  // 束縛した値と一致しない交換は成功しない。client_id、redirect_uri、code_verifier、有効期限を照合する
  // 出典: RFC 6749 4.1.3 (MUST) コード交換の client_id は、コード発行時の値と一致する。redirect_uri の一致は、認可リクエストに含まれていた場合に求められる
  // 出典: RFC 7636 4.6 (MUST) code_verifier から code_challenge を計算して照合し、一致しなければ invalid_grant を返す
  // 出典: OpenID Connect Core 1.0 3.1.3.2 (MUST) トークンリクエストを検証する
  val exchangeBound = grants.forall(grant => ((((grant.client == codes.get(grant.code).client) and (grant.redirectUri == codes.get(grant.code).redirectUri)) and (s256Challenge(grant.verifier) == codes.get(grant.code).codeChallenge)) and (grant.at < codes.get(grant.code).expiresAt)))
  
  val allInvariants = and {
    singleExchange,
    exchangeBound,
  }
  
  // コードの交換が成功する
  val reachExchange = (grants.size() > 0)
  
  // 未使用のコードが有効期限を過ぎる
  val reachCodeExpired = codes.keys().exists(codeId => match codes.get(codeId).state {
    | CodeState_Issued => (clock >= codes.get(codeId).expiresAt)
    | CodeState_Used(_) => false
  })
}
