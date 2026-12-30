//! session: DSL から生成した標準プラグインと実行層。手で編集しない。DSL を変更し、pnpm gen で再生成する。

#![forbid(unsafe_code)]

pub mod entries;
#[cfg(feature = "http")]
pub mod http;
#[cfg(feature = "http")]
pub mod jose;
pub mod parts;
#[cfg(feature = "rs256")]
pub mod rs256;
#[cfg(feature = "server")]
pub mod server;
#[cfg(feature = "sqlite")]
pub mod sqlite;
pub mod storage;

use saniwa_session::runtime::{ConfigError, Int, Map, ParseError, Set};
use saniwa_session::session as model;
use std::convert::Infallible;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

/// 外部関数の標準の実装
#[derive(Clone, Copy, Debug, Default)]
pub struct StandardExterns;

impl model::Externs for StandardExterns {
    fn ascii_bytes(&self, text: &model::CodeVerifier) -> model::AsciiBytes {
        converted(model::AsciiBytes::parse(parts::ascii_bytes(text.as_str())))
    }

    fn sha256(&self, input: &model::AsciiBytes) -> model::Digest {
        converted(model::Digest::parse(parts::sha256(input.as_bytes())))
    }

    fn base64url(&self, digest: &model::Digest) -> model::CodeChallenge {
        converted(model::CodeChallenge::parse(parts::base64url(digest.as_bytes())))
    }

    fn interpret_uri(&self, uri: &model::RedirectUri) -> Result<model::UriParts, model::UriError> {
        match parts::parse_uri(uri.as_str()) {
            Ok(found) => Ok(model::UriParts {
                scheme: converted(model::UriScheme::parse(found.scheme)),
                has_authority: found.has_authority,
                userinfo: found.userinfo.map(|part| converted(model::UriUserinfo::parse(part))),
                host: converted(model::UriHost::parse(found.host)),
                port: found.port.map(|part| converted(model::UriPort::parse(part))),
                path: converted(model::UriPath::parse(found.path)),
                query: found.query.map(|part| converted(model::UriQuery::parse(part))),
                fragment: found.fragment.map(|part| converted(model::UriFragment::parse(part))),
            }),
            Err(failure) => Err(match failure {
                parts::UriFailure::Unparseable => model::UriError::Unparseable,
                parts::UriFailure::PercentEncodedHost => model::UriError::PercentEncodedHost,
                parts::UriFailure::NotLowercase => model::UriError::NotLowercase,
                parts::UriFailure::TrailingDotHost => model::UriError::TrailingDotHost,
                parts::UriFailure::MissingHost => model::UriError::MissingHost,
            }),
        }
    }

    fn interpret_server_uri(&self, uri: &model::ServerUri) -> Result<model::UriParts, model::UriError> {
        match parts::parse_uri(uri.as_str()) {
            Ok(found) => Ok(model::UriParts {
                scheme: converted(model::UriScheme::parse(found.scheme)),
                has_authority: found.has_authority,
                userinfo: found.userinfo.map(|part| converted(model::UriUserinfo::parse(part))),
                host: converted(model::UriHost::parse(found.host)),
                port: found.port.map(|part| converted(model::UriPort::parse(part))),
                path: converted(model::UriPath::parse(found.path)),
                query: found.query.map(|part| converted(model::UriQuery::parse(part))),
                fragment: found.fragment.map(|part| converted(model::UriFragment::parse(part))),
            }),
            Err(failure) => Err(match failure {
                parts::UriFailure::Unparseable => model::UriError::Unparseable,
                parts::UriFailure::PercentEncodedHost => model::UriError::PercentEncodedHost,
                parts::UriFailure::NotLowercase => model::UriError::NotLowercase,
                parts::UriFailure::TrailingDotHost => model::UriError::TrailingDotHost,
                parts::UriFailure::MissingHost => model::UriError::MissingHost,
            }),
        }
    }

    fn digest_code(&self, text: &model::AuthorizationCode) -> model::CodeId {
        converted(model::CodeId::parse(parts::digest(text.reveal())))
    }

    fn digest_token(&self, text: &model::AccessToken) -> model::TokenId {
        converted(model::TokenId::parse(parts::digest(text.reveal())))
    }

    fn digest_browser(&self, text: &model::BrowserSecret) -> model::BrowserId {
        converted(model::BrowserId::parse(parts::digest(text.reveal())))
    }

    fn digest_client_secret(&self, text: &model::ClientSecret) -> model::SecretDigest {
        converted(model::SecretDigest::parse(parts::digest(text.reveal())))
    }
}

/// 状態の保存先
pub trait Store {
    type Error;

    /// 状態を読み出して `run` に渡し、次の状態が返れば保存する。読み出しから保存までを、ほかの `update` と重ならないように行う。
    /// 保存が競合したときは、読み出しからやり直し、`run` を呼び直してよい
    fn update<T>(
        &self,
        run: impl Fn(&model::SessionState) -> (Option<model::SessionState>, T),
    ) -> Result<T, Self::Error>;
}

impl<S: Store> Store for Arc<S> {
    type Error = S::Error;

    fn update<T>(
        &self,
        run: impl Fn(&model::SessionState) -> (Option<model::SessionState>, T),
    ) -> Result<T, Self::Error> {
        S::update(self, run)
    }
}

/// 何も登録していない状態
pub fn empty_state(settings: model::OpSettings) -> model::SessionState {
    model::SessionState {
        accounts: Set::new(),
        sessions: Map::new(),
        consents: Set::new(),
        requests: Map::new(),
        codes: Map::new(),
        tokens: Map::new(),
        clock: Int::new(0),
        settings,
    }
}

/// メモリ上の保存先。プロセスが終われば消える。期限の切れた値も消さない
#[derive(Debug)]
pub struct MemoryStore {
    state: Mutex<model::SessionState>,
}

impl MemoryStore {
    pub const fn new(initial: model::SessionState) -> Self {
        Self { state: Mutex::new(initial) }
    }

    pub fn current(&self) -> model::SessionState {
        self.lock().clone()
    }

    // 状態は、次の状態が決まった後に、まとめて置き換える。途中で panic しても、前の状態がそのまま残る
    fn lock(&self) -> MutexGuard<'_, model::SessionState> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

impl Store for MemoryStore {
    type Error = Infallible;

    fn update<T>(
        &self,
        run: impl Fn(&model::SessionState) -> (Option<model::SessionState>, T),
    ) -> Result<T, Self::Error> {
        let mut state = self.lock();
        let (next, value) = run(&state);
        if let Some(next) = next {
            *state = next;
        }
        Ok(value)
    }
}

/// 実行層が使う部品。`new_id` は、推測できない、重複しない識別子を作る
pub struct Plugins<E, C, I, S> {
    pub externs: E,
    pub clock: C,
    pub new_id: I,
    pub store: S,
}

/// `store` のほかが標準の部品である部品の組
pub type StandardPlugins<S> = Plugins<StandardExterns, fn() -> Int, fn() -> String, S>;

/// `store` のほかを、標準の部品にする
pub fn standard_plugins<S: Store>(store: S) -> StandardPlugins<S> {
    Plugins { externs: StandardExterns, clock: system_clock, new_id: parts::random_id, store }
}

fn system_clock() -> Int {
    converted(Int::parse(parts::system_clock()))
}

/// 部品が返した値を、モデルの型にする。制約に反すれば、部品の誤りなので panic する
fn converted<T>(parsed: Result<T, ParseError>) -> T {
    match parsed {
        Ok(value) => value,
        Err(error) => panic!("部品の結果が、型の制約に反しています: {error}"),
    }
}

/// 実行した操作。`params` は、作った識別子を含む入力
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Executed<P, O> {
    pub params: P,
    pub outcome: O,
}

/// [`model::StartRequestActionInput`] から、実行層が作る識別子 (rid、authorization_code) を除いたもの
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StartRequestActionParams {
    pub browser: model::BrowserId,
    pub client: model::ClientId,
    pub uri: model::RedirectUri,
    pub raw: model::PromptParam,
    pub max_age: Option<model::Duration>,
    pub hint: Option<model::AccountId>,
    pub challenge: Option<model::CodeChallenge>,
    pub nonce: Option<model::Nonce>,
    pub client_state: Option<model::ClientState>,
    pub challenge_method: model::ChallengeMethodParam,
    pub response_type: model::ResponseTypeParam,
    pub scope: model::ScopeParam,
    pub request_object: model::RequestObjectUse,
    pub malformed: bool,
}

/// [`model::CompleteActionInput`] から、実行層が作る識別子 (authorization_code) を除いたもの
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CompleteActionParams {
    pub rid: model::RequestId,
}

/// [`model::ExchangeActionInput`] から、実行層が作る識別子 (access_token) を除いたもの
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ExchangeActionParams {
    pub code_id: model::CodeId,
    pub client: model::ClientId,
    pub credentials: model::ClientCredentials,
    pub uri: model::RedirectUri,
    pub verifier: Option<model::CodeVerifier>,
}

/// 操作の結果のうち、保存する状態
trait Outcome {
    fn next(&self) -> Option<&model::SessionState>;
}

impl Outcome for model::StartRequestActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::SelectAccountActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::Refused(_) => None,
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::LoginActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::Refused(_) => None,
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::ConsentActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::Refused(_) => None,
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::RegisterActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::Refused(_) => None,
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::CancelActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::Refused(_) => None,
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::CompleteActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::Refused(_) => None,
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::LogoutActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::NotApplicable => None,
        }
    }
}

impl Outcome for model::ExchangeActionOutcome {
    fn next(&self) -> Option<&model::SessionState> {
        match self {
            Self::Applied(next) => Some(next),
            Self::AppliedWithError(failure) => Some(&failure.state),
            Self::Refused(_) => None,
            Self::NotApplicable => None,
        }
    }
}

/// 状態の読み出し、時刻、識別子の作成、保存を、規則につなぐ
pub struct Provider<E, C, I, S> {
    rules: model::Rules<E>,
    clock: C,
    new_id: I,
    store: S,
}

impl<E: model::Externs, C: Fn() -> Int, I: Fn() -> String, S: Store> Provider<E, C, I, S> {
    /// 設定値が条件に反すれば失敗する
    pub fn new(plugins: Plugins<E, C, I, S>, config: model::Config) -> Result<Self, ConfigError> {
        let Plugins { externs, clock, new_id, store } = plugins;
        Ok(Self { rules: model::Rules::new(externs, config)?, clock, new_id, store })
    }

    fn execute<P, O: Outcome>(
        &self,
        params: P,
        run: impl Fn(&model::SessionState, &P) -> O,
    ) -> Result<Executed<P, O>, S::Error> {
        let outcome = self.store.update(|state| {
            let now = (self.clock)();
            let outcome = run(&model::SessionState { clock: now, ..state.clone() }, &params);
            (outcome.next().cloned(), outcome)
        })?;
        Ok(Executed { params, outcome })
    }

    /// 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む
    #[doc(alias = "startRequestAction")]
    pub fn start_request_action(
        &self,
        params: StartRequestActionParams,
    ) -> Result<Executed<model::StartRequestActionInput, model::StartRequestActionOutcome>, S::Error> {
        let params = model::StartRequestActionInput {
            rid: converted(model::RequestId::parse((self.new_id)())),
            browser: params.browser,
            client: params.client,
            uri: params.uri,
            raw: params.raw,
            max_age: params.max_age,
            hint: params.hint,
            challenge: params.challenge,
            nonce: params.nonce,
            client_state: params.client_state,
            challenge_method: params.challenge_method,
            response_type: params.response_type,
            scope: params.scope,
            request_object: params.request_object,
            malformed: params.malformed,
            authorization_code: converted(model::AuthorizationCode::parse((self.new_id)())),
        };
        self.execute(params, |state, params| self.rules.start_request_action(state, params))
    }

    /// ブラウザがログイン済みのアカウントを選択する。開始元と異なるブラウザの操作を含む
    #[doc(alias = "selectAccountAction")]
    pub fn select_account_action(
        &self,
        params: model::SelectAccountActionInput,
    ) -> Result<Executed<model::SelectAccountActionInput, model::SelectAccountActionOutcome>, S::Error> {
        self.execute(params, |state, params| self.rules.select_account_action(state, params))
    }

    /// ブラウザがリクエスト内で認証する
    #[doc(alias = "loginAction")]
    pub fn login_action(
        &self,
        params: model::LoginActionInput,
    ) -> Result<Executed<model::LoginActionInput, model::LoginActionOutcome>, S::Error> {
        self.execute(params, |state, params| self.rules.login_action(state, params))
    }

    /// ブラウザがリクエスト内で同意する
    #[doc(alias = "consentAction")]
    pub fn consent_action(
        &self,
        params: model::ConsentActionInput,
    ) -> Result<Executed<model::ConsentActionInput, model::ConsentActionOutcome>, S::Error> {
        self.execute(params, |state, params| self.rules.consent_action(state, params))
    }

    /// ブラウザがアカウントを新規登録する
    #[doc(alias = "registerAction")]
    pub fn register_action(
        &self,
        params: model::RegisterActionInput,
    ) -> Result<Executed<model::RegisterActionInput, model::RegisterActionOutcome>, S::Error> {
        self.execute(params, |state, params| self.rules.register_action(state, params))
    }

    /// ブラウザが操作を取り消す
    #[doc(alias = "cancelAction")]
    pub fn cancel_action(
        &self,
        params: model::CancelActionInput,
    ) -> Result<Executed<model::CancelActionInput, model::CancelActionOutcome>, S::Error> {
        self.execute(params, |state, params| self.rules.cancel_action(state, params))
    }

    /// 必要な操作が済んだリクエストにコードの発行を完了する
    #[doc(alias = "completeAction")]
    pub fn complete_action(
        &self,
        params: CompleteActionParams,
    ) -> Result<Executed<model::CompleteActionInput, model::CompleteActionOutcome>, S::Error> {
        let params = model::CompleteActionInput {
            rid: params.rid,
            authorization_code: converted(model::AuthorizationCode::parse((self.new_id)())),
        };
        self.execute(params, |state, params| self.rules.complete_action(state, params))
    }

    /// ブラウザのアカウントがログアウトする。操作の途中を含む
    #[doc(alias = "logoutAction")]
    pub fn logout_action(
        &self,
        params: model::LogoutActionInput,
    ) -> Result<Executed<model::LogoutActionInput, model::LogoutActionOutcome>, S::Error> {
        self.execute(params, |state, params| self.rules.logout_action(state, params))
    }

    /// クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む
    #[doc(alias = "exchangeAction")]
    pub fn exchange_action(
        &self,
        params: ExchangeActionParams,
    ) -> Result<Executed<model::ExchangeActionInput, model::ExchangeActionOutcome>, S::Error> {
        let params = model::ExchangeActionInput {
            code_id: params.code_id,
            client: params.client,
            credentials: params.credentials,
            uri: params.uri,
            verifier: params.verifier,
            access_token: converted(model::AccessToken::parse((self.new_id)())),
        };
        self.execute(params, |state, params| self.rules.exchange_action(state, params))
    }
}
