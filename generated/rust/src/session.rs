//! session: DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。
//!
//! 関数とフィールドの名前は、DSL の名前の大文字を、下線と小文字に置き換えたものである。
//! 検査用の履歴だけに使う関数は含まない: doneOf、authenticatedOf、eventsOf、issuanceOf、grantOf
//! 環境が起こすので含まないアクション: tick

use crate::runtime::{
    Charset, ConfigError, Int, Map, ParseError, RuleDefinition, RuleSeverity, Secret, Set, check_bytes, check_id,
    check_seconds, check_string, check_uri, filter_list, join, literal, split,
};
use std::sync::LazyLock;

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AccountId(String);

impl AccountId {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("AccountId", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct BrowserId(String);

impl BrowserId {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("BrowserId", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ClientId(String);

impl ClientId {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("ClientId", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct RequestId(String);

impl RequestId {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("RequestId", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct CodeId(String);

impl CodeId {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("CodeId", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct TokenId(String);

impl TokenId {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("TokenId", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct RequestBindingId(String);

impl RequestBindingId {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("RequestBindingId", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/redirect-uri/absolute: redirect_uri は、絶対 URI として解釈できる文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct RedirectUri(String);

impl RedirectUri {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_uri("RedirectUri", text.into(), None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/code-verifier/format: code_verifier は43から128文字の unreserved 文字である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct CodeVerifier(String);

impl CodeVerifier {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("CodeVerifier", text.into(), Charset::Unreserved, Some(43), Some(128)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/code-challenge/format: code_challenge は SHA-256 の base64url で43文字である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct CodeChallenge(String);

impl CodeChallenge {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("CodeChallenge", text.into(), Charset::Base64Url, Some(43), Some(43)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/prompt-param/format: prompt の文字列は ASCII で64文字以下である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct PromptParam(String);

impl PromptParam {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("PromptParam", text.into(), Charset::Ascii, None, Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/prompt-token/format: prompt の1つの値は ASCII で16文字以下である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct PromptToken(String);

impl PromptToken {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("PromptToken", text.into(), Charset::Ascii, None, Some(16)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AsciiBytes(Vec<u8>);

impl AsciiBytes {
    pub fn parse(bytes: impl Into<Vec<u8>>) -> Result<Self, ParseError> {
        check_bytes("AsciiBytes", bytes.into(), None).map(Self)
    }

    pub fn as_bytes(&self) -> &[u8] {
        &self.0
    }
}

/// session/digest/length: ダイジェストは SHA-256 の32バイトである
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Digest(Vec<u8>);

impl Digest {
    pub fn parse(bytes: impl Into<Vec<u8>>) -> Result<Self, ParseError> {
        check_bytes("Digest", bytes.into(), Some(32)).map(Self)
    }

    pub fn as_bytes(&self) -> &[u8] {
        &self.0
    }
}

/// session/duration/range: 期間は、0秒以上 2^53−1 秒以下の整数である
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Duration(Int);

impl Duration {
    pub fn parse(seconds: i64) -> Result<Self, ParseError> {
        check_seconds("Duration", seconds, Some(0), None).map(Self)
    }

    pub fn seconds(self) -> Int {
        self.0
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Prompt {
    None,
    Login,
    Consent,
    SelectAccount,
    Create,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Scope {
    Openid,
    Profile,
    Email,
    Address,
    Phone,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Operation {
    Create,
    SelectAccount,
    Login,
    Consent,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum RedirectError {
    InvalidRequest,
    LoginRequired,
    AccountSelectionRequired,
    ConsentRequired,
    AccessDenied,
    UnsupportedResponseType,
    InvalidScope,
    RequestNotSupported,
    RequestUriNotSupported,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum NoRedirectReason {
    UnknownClient,
    MismatchedRedirectUri,
    ClientDocumentUnavailable,
    ClientDocumentRejected,
    UntrustedDestination,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum PromptError {
    UnknownValue,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum RegisteredScopeError {
    UnknownValue,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Refusal {
    WrongBrowser,
    NotPending,
    NotNextOperation,
    NotLoggedIn,
    UnknownAccount,
    AlreadyRegistered,
    AccountMismatch,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Failure {
    Redirected(RedirectError),
    NotRedirected(NoRedirectReason),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum ExchangeError {
    InvalidClient,
    InvalidGrant,
    CodeReplayed,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum CodeState {
    Issued,
    Used(TokenId),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum TokenState {
    Active,
    Revoked,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Authentication {
    pub account: AccountId,
    pub at: Int,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct PendingState {
    pub selected: Option<AccountId>,
    pub done: Set<Operation>,
    pub authenticated: Option<Authentication>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum RequestState {
    Pending(PendingState),
    Issued(CodeId),
    Failed(Failure),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum RegistrationSource {
    Preregistered,
    Document,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Consent {
    pub account: AccountId,
    pub client: ClientId,
    pub source: RegistrationSource,
    pub scope: Scope,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AuthRequest {
    pub binding: RequestBindingId,
    pub client: ClientId,
    pub source: RegistrationSource,
    pub redirect_uri: RedirectUri,
    pub scopes: Set<Scope>,
    pub prompts: Set<Prompt>,
    pub max_age: Option<Duration>,
    pub id_token_hint: Option<AccountId>,
    pub code_challenge: Option<CodeChallenge>,
    pub nonce: Option<Nonce>,
    pub client_state: Option<ClientState>,
    pub expires_at: Int,
    pub state: RequestState,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct StartParams {
    pub browser: BrowserId,
    pub client: ClientId,
    pub redirect_uri: RedirectUri,
    pub prompt: PromptParam,
    pub max_age: Option<Duration>,
    pub id_token_hint: Option<AccountId>,
    pub code_challenge: Option<CodeChallenge>,
    pub challenge_method: ChallengeMethodParam,
    pub nonce: Option<Nonce>,
    pub client_state: Option<ClientState>,
    pub response_type: ResponseTypeParam,
    pub scope: ScopeParam,
    pub request_object: RequestObjectUse,
    pub malformed: bool,
    pub document: Option<DocumentResponse>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Code {
    pub account: AccountId,
    pub client: ClientId,
    pub source: RegistrationSource,
    pub redirect_uri: RedirectUri,
    pub code_challenge: Option<CodeChallenge>,
    pub nonce: Option<Nonce>,
    pub scopes: Set<Scope>,
    pub auth_time: Int,
    pub expires_at: Int,
    pub state: CodeState,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Token {
    pub code: CodeId,
    pub account: AccountId,
    pub client: ClientId,
    pub scopes: Set<Scope>,
    pub expires_at: Int,
    pub id_token: IdTokenClaims,
    pub state: TokenState,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Context {
    pub accounts: Set<AccountId>,
    pub session: Map<AccountId, Int>,
    pub consents: Set<Consent>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Advance {
    pub context: Context,
    pub request: AuthRequest,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Started {
    pub request: AuthRequest,
    pub code: Option<Code>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Granted {
    pub code: Code,
    pub token: Token,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ExchangeInput {
    pub client: ClientId,
    pub credentials: ClientCredentials,
    pub redirect_uri: RedirectUri,
    pub verifier: Option<CodeVerifier>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Decision {
    NeedsOperation(Operation),
    Ready(AccountId),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Authorization {
    Waiting(PendingState),
    Granted(Code),
    Rejected(Failure),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum ApplicationType {
    Web,
    Native,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum UriError {
    Unparseable,
    PercentEncodedHost,
    NotLowercase,
    TrailingDotHost,
    MissingHost,
}

/// session/uri-parts/scheme: URI のスキームは ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriScheme(String);

impl UriScheme {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("UriScheme", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/host: URI のホストは ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriHost(String);

impl UriHost {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("UriHost", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/path: URI のパスは ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriPath(String);

impl UriPath {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("UriPath", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/query: URI のクエリは ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriQuery(String);

impl UriQuery {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("UriQuery", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/userinfo: URI の userinfo は ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriUserinfo(String);

impl UriUserinfo {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("UriUserinfo", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/port: URI のポートは ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriPort(String);

impl UriPort {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("UriPort", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/fragment: URI のフラグメントは ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriFragment(String);

impl UriFragment {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("UriFragment", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/scheme-label: スキームを区切った要素は ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct SchemeLabel(String);

impl SchemeLabel {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("SchemeLabel", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/uri-parts/host-label: ホストを区切った要素は ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct HostLabel(String);

impl HostLabel {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("HostLabel", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UriParts {
    pub scheme: UriScheme,
    pub has_authority: bool,
    pub userinfo: Option<UriUserinfo>,
    pub host: UriHost,
    pub port: Option<UriPort>,
    pub path: UriPath,
    pub query: Option<UriQuery>,
    pub fragment: Option<UriFragment>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum PkceRequirement {
    PublicClients,
    AllClients,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct OpSettings {
    pub pkce: PkceRequirement,
}

/// session/client-secret/format: client_secret は43文字以上256文字以下の base64url の文字列である
/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ClientSecret(Secret);

impl ClientSecret {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ClientSecret", text.into(), Charset::Base64Url, Some(43), Some(256)).map(Secret::new).map(Self)
    }

    pub fn reveal(&self) -> &str {
        self.0.reveal()
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum ClientAuthentication {
    NoAuthentication,
    SecretBasic(SecretDigest),
    SecretPost(SecretDigest),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ClientCredentials {
    NoCredentials,
    BasicCredentials(ClientSecret),
    PostCredentials(ClientSecret),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BasicCredential {
    pub client: ClientId,
    pub secret: ClientSecret,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum HeaderCredentials {
    NoHeader,
    UnusableHeader,
    BasicHeader(BasicCredential),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum BodySecret {
    NoSecret,
    UnreadableSecret,
    ReadableSecret(ClientSecret),
    UnsupportedCredentials,
    CombinedCredentials,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PresentedClient {
    pub client: ClientId,
    pub credentials: ClientCredentials,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ClientRegistration {
    pub application_type: Option<ApplicationType>,
    pub redirect_uris: Set<RedirectUri>,
    pub authentication: ClientAuthentication,
    pub scopes: Set<Scope>,
}

/// session/nonce/format: nonce は1文字以上512文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Nonce(String);

impl Nonce {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("Nonce", text.into(), Charset::Ascii, Some(1), Some(512)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/server-uri/absolute: 発行者の識別子とエンドポイントは、絶対 URI として解釈できる文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ServerUri(String);

impl ServerUri {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_uri("ServerUri", text.into(), None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct IdTokenClaims {
    pub issuer: ServerUri,
    pub subject: AccountId,
    pub audience: ClientId,
    pub expires_at: Int,
    pub issued_at: Int,
    pub auth_time: Int,
    pub nonce: Option<Nonce>,
    pub acr: Option<AcrValue>,
}

/// session/scope-param/format: scope は1024文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ScopeParam(String);

impl ScopeParam {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ScopeParam", text.into(), Charset::Ascii, None, Some(1_024)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/scope-token/format: scope の1つの値は1024文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ScopeToken(String);

impl ScopeToken {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ScopeToken", text.into(), Charset::Ascii, None, Some(1_024)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/granted-scope/format: トークン応答の scope は ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct GrantedScope(String);

impl GrantedScope {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("GrantedScope", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/response-type/format: response_type は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ResponseTypeParam(String);

impl ResponseTypeParam {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ResponseTypeParam", text.into(), Charset::Ascii, None, Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/challenge-method/format: code_challenge_method は64文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ChallengeMethodParam(String);

impl ChallengeMethodParam {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ChallengeMethodParam", text.into(), Charset::Ascii, None, Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum RequestObjectUse {
    Absent,
    Request,
    RequestUri,
}

/// session/client-state/format: 認可リクエストの state は1文字以上2048文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ClientState(String);

impl ClientState {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ClientState", text.into(), Charset::Ascii, Some(1), Some(2_048)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/error-code/format: エラーコードは1文字以上64文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ErrorCode(String);

impl ErrorCode {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ErrorCode", text.into(), Charset::Ascii, Some(1), Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/header-value/format: 応答のヘッダーの値は1文字以上256文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct HeaderValue(String);

impl HeaderValue {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("HeaderValue", text.into(), Charset::Ascii, Some(1), Some(256)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/grant-type/format: grant_type は256文字以下の ASCII の文字列である。空文字列は、パラメーターが無いことを表す
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct GrantTypeParam(String);

impl GrantTypeParam {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("GrantTypeParam", text.into(), Charset::Ascii, None, Some(256)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/metadata-value/format: メタデータの値は1文字以上64文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct MetadataValue(String);

impl MetadataValue {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("MetadataValue", text.into(), Charset::Ascii, Some(1), Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum TokenError {
    InvalidRequest,
    InvalidClient,
    InvalidGrant,
    UnsupportedGrantType,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AuthorizationResult {
    CodeIssued(AuthorizationCode),
    ErrorReturned(ErrorCode),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AuthorizationRedirect {
    pub status: Int,
    pub destination: RedirectUri,
    pub result: AuthorizationResult,
    pub client_state: Option<ClientState>,
    pub issuer: ServerUri,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ErrorPage {
    pub status: Int,
    pub reason: PageReason,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UnverifiedDestination {
    pub client: ClientId,
    pub redirect_uri: RedirectUri,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TokenParams {
    pub malformed: bool,
    pub grant_type: GrantTypeParam,
    pub code: Option<AuthorizationCode>,
    pub redirect_uri: Option<RedirectUri>,
    pub verifier: Option<CodeVerifier>,
    pub client: Option<ClientId>,
    pub header: HeaderCredentials,
    pub body_secret: BodySecret,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TokenRequest {
    pub code: CodeId,
    pub input: ExchangeInput,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TokenResponse {
    pub status: Int,
    pub access_token: AccessToken,
    pub token_type: HeaderValue,
    pub expires_in: Int,
    pub scope: GrantedScope,
    pub cache_control: HeaderValue,
    pub pragma: HeaderValue,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct TokenErrorResponse {
    pub status: Int,
    pub error: ErrorCode,
    pub challenge: Option<HeaderValue>,
    pub cache_control: HeaderValue,
    pub pragma: HeaderValue,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Endpoints {
    pub authorization: ServerUri,
    pub token: ServerUri,
    pub user_info: ServerUri,
    pub jwks: ServerUri,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ProviderMetadata {
    pub issuer: ServerUri,
    pub authorization_endpoint: ServerUri,
    pub token_endpoint: ServerUri,
    pub userinfo_endpoint: ServerUri,
    pub jwks_uri: ServerUri,
    pub scopes_supported: Set<ScopeToken>,
    pub claims_supported: Set<ClaimName>,
    pub response_types_supported: Set<ResponseTypeParam>,
    pub response_modes_supported: Set<MetadataValue>,
    pub grant_types_supported: Set<GrantTypeParam>,
    pub subject_types_supported: Set<MetadataValue>,
    pub id_token_signing_alg_values_supported: Set<MetadataValue>,
    pub token_endpoint_auth_methods_supported: Set<MetadataValue>,
    pub code_challenge_methods_supported: Set<ChallengeMethodParam>,
    pub prompt_values_supported: Set<MetadataValue>,
    pub request_parameter_supported: bool,
    pub request_uri_parameter_supported: bool,
    pub authorization_response_iss_parameter_supported: bool,
    pub client_id_metadata_document_supported: bool,
    pub acr_values_supported: Option<Set<AcrValue>>,
}

/// session/authorization-code/format: 認可コードは、256ビットの値を base64url で表した43文字である
/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AuthorizationCode(Secret);

impl AuthorizationCode {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("AuthorizationCode", text.into(), Charset::Base64Url, Some(43), Some(43))
            .map(Secret::new)
            .map(Self)
    }

    pub fn reveal(&self) -> &str {
        self.0.reveal()
    }
}

/// session/access-token/format: アクセストークンは、256ビットの値を base64url で表した43文字である
/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AccessToken(Secret);

impl AccessToken {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("AccessToken", text.into(), Charset::Base64Url, Some(43), Some(43)).map(Secret::new).map(Self)
    }

    pub fn reveal(&self) -> &str {
        self.0.reveal()
    }
}

/// session/browser-secret/format: ブラウザを識別する Cookie の値は、256ビットの値を base64url で表した43文字である
/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BrowserSecret(Secret);

impl BrowserSecret {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("BrowserSecret", text.into(), Charset::Base64Url, Some(43), Some(43)).map(Secret::new).map(Self)
    }

    pub fn reveal(&self) -> &str {
        self.0.reveal()
    }
}

/// session/request-secret/format: 認可リクエストごとの Cookie の値は、256ビットの値を base64url で表した43文字である
/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RequestSecret(Secret);

impl RequestSecret {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("RequestSecret", text.into(), Charset::Base64Url, Some(43), Some(43)).map(Secret::new).map(Self)
    }

    pub fn reveal(&self) -> &str {
        self.0.reveal()
    }
}

/// session/secret-digest/format: client_secret のダイジェストは、SHA-256 の base64url で43文字である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct SecretDigest(String);

impl SecretDigest {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("SecretDigest", text.into(), Charset::Base64Url, Some(43), Some(43)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-name/format: クレームの名前は1文字以上64文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ClaimName(String);

impl ClaimName {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("ClaimName", text.into(), Charset::Ascii, Some(1), Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum PageReason {
    UnknownClient,
    MismatchedRedirectUri,
    ClientDocumentUnavailable,
    ClientDocumentRejected,
    UntrustedDestination,
    AlreadyCompleted,
    UnknownRequest,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ConsentScreen {
    pub account: Option<AccountId>,
    pub scopes: Set<Scope>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum LoginTarget {
    AnyAccount,
    Suggested(AccountId),
    Required(AccountId),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Screen {
    Create,
    SelectAccount(Set<AccountId>),
    Login(LoginTarget),
    Consent(ConsentScreen),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct InteractionPage {
    pub status: Int,
    pub client: ClientId,
    pub discovered: Option<ClientPresentation>,
    pub screen: Screen,
    pub refusal: Option<Refusal>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct CompletionPage {
    pub discovered: Option<ClientPresentation>,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AuthorizationResponse {
    Interact(InteractionPage),
    Complete(CompletionPage),
    Redirect(AuthorizationRedirect),
    ShowError(ErrorPage),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RequestCookie {
    pub secret: RequestSecret,
    pub max_age: Int,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct RequestCookieRetention {
    pub candidates: Set<RequestId>,
    pub dropped_until: Option<Int>,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StartResponse {
    pub page: AuthorizationResponse,
    pub request_cookie: Option<RequestCookie>,
    pub removed_cookies: Set<RequestId>,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SignInResponse {
    pub page: AuthorizationResponse,
    pub login_cookie: Option<BrowserSecret>,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AuthorizationResponseInput {
    pub request: Option<AuthRequest>,
    pub presented: Option<RequestBindingId>,
    pub context: Context,
    pub now: Int,
    pub issued: Option<AuthorizationCode>,
    pub refusal: Option<Refusal>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum BearerError {
    Unauthenticated,
    InvalidRequest,
    InvalidToken,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PresentedToken {
    NoToken,
    UnreadableToken,
    ReadableToken(AccessToken),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct BearerParams {
    pub malformed: bool,
    pub token: PresentedToken,
}

/// session/claim-value/display-text: 表示用のクレームの値は1文字以上256文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct DisplayText(String);

impl DisplayText {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("DisplayText", text.into(), Charset::Ascii, Some(1), Some(256)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/email-address: メールアドレスは1文字以上254文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct EmailAddress(String);

impl EmailAddress {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("EmailAddress", text.into(), Charset::Ascii, Some(1), Some(254)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/phone-number: 電話番号は1文字以上32文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct PhoneNumber(String);

impl PhoneNumber {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("PhoneNumber", text.into(), Charset::Ascii, Some(1), Some(32)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/birthdate: 生年月日は1文字以上10文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Birthdate(String);

impl Birthdate {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("Birthdate", text.into(), Charset::Ascii, Some(1), Some(10)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/time-zone: タイムゾーンは1文字以上64文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct TimeZoneName(String);

impl TimeZoneName {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("TimeZoneName", text.into(), Charset::Ascii, Some(1), Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/language-tag: 言語は1文字以上64文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct LanguageTag(String);

impl LanguageTag {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("LanguageTag", text.into(), Charset::Ascii, Some(1), Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/address-text: 住所の文字列は1文字以上1024文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AddressText(String);

impl AddressText {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("AddressText", text.into(), Charset::Ascii, Some(1), Some(1_024)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/address-member-name: 住所のメンバーの名前は1文字以上64文字以下の ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AddressMember(String);

impl AddressMember {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("AddressMember", text.into(), Charset::Ascii, Some(1), Some(64)).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// session/claim-value/web-uri: profile、picture、website のクレームの値は、スキームが http か https の絶対 URI である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct WebUri(String);

impl WebUri {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_uri("WebUri", text.into(), Some(&["http", "https"])).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum ClaimValue {
    Text(DisplayText),
    Email(EmailAddress),
    Phone(PhoneNumber),
    Date(Birthdate),
    Zone(TimeZoneName),
    Language(LanguageTag),
    Link(WebUri),
    Verified(bool),
    Timestamp(Int),
    Address(Map<AddressMember, AddressText>),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AccountEmail {
    pub address: EmailAddress,
    pub verified: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AccountPhone {
    pub number: PhoneNumber,
    pub verified: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct PostalAddress {
    pub formatted: Option<AddressText>,
    pub street_address: Option<AddressText>,
    pub locality: Option<AddressText>,
    pub region: Option<AddressText>,
    pub postal_code: Option<AddressText>,
    pub country: Option<AddressText>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AccountClaims {
    pub account: AccountId,
    pub name: Option<DisplayText>,
    pub given_name: Option<DisplayText>,
    pub family_name: Option<DisplayText>,
    pub middle_name: Option<DisplayText>,
    pub nickname: Option<DisplayText>,
    pub preferred_username: Option<DisplayText>,
    pub profile: Option<WebUri>,
    pub picture: Option<WebUri>,
    pub website: Option<WebUri>,
    pub gender: Option<DisplayText>,
    pub birthdate: Option<Birthdate>,
    pub zoneinfo: Option<TimeZoneName>,
    pub locale: Option<LanguageTag>,
    pub updated_at: Option<Int>,
    pub email: Option<AccountEmail>,
    pub phone: Option<AccountPhone>,
    pub address: Option<PostalAddress>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UserInfo {
    pub status: Int,
    pub subject: AccountId,
    pub claims: Map<ClaimName, ClaimValue>,
    pub cache_control: HeaderValue,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum UserInfoError {
    Rejected(BearerError),
    AccountMismatch,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UserInfoErrorResponse {
    pub status: Int,
    pub challenge: Option<HeaderValue>,
    pub cache_control: HeaderValue,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct BearerErrorResponse {
    pub status: Int,
    pub challenge: HeaderValue,
    pub cache_control: HeaderValue,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum RegistrationRule {
    RedirectUrisPresent,
    NativePublicClient,
    UriInterpretable,
    NoFragment,
    NoUserinfo,
    WebNoHttp,
    WebNoCustomScheme,
    NativeHttpLoopbackOnly,
    NativeSchemeHasPeriod,
    NativeLocalhostWarned,
    ScopesIncludeOpenid,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct RegistrationFindings {
    pub violations: Set<RegistrationRule>,
    pub warnings: Set<RegistrationRule>,
    pub unevaluated: Set<RegistrationRule>,
}

/// session/acr-value/format: 認証の水準を表す値は、スキームを持つ URI である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AcrValue(String);

impl AcrValue {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_uri("AcrValue", text.into(), None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AuthenticationContext {
    pub value: AcrValue,
    pub satisfied_by_logins_after: Int,
}

/// session/uri-parts/path-segment: パスを区切った要素は ASCII の文字列である
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct PathSegment(String);

impl PathSegment {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_string("PathSegment", text.into(), Charset::Ascii, None, None).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum DocumentCredential {
    ClientSecret,
    ClientSecretExpiresAt,
    PrivateKey,
    Jwks,
    JwksUri,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct DocumentAuthMethod(String);

impl DocumentAuthMethod {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("DocumentAuthMethod", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct DocumentGrantType(String);

impl DocumentGrantType {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("DocumentGrantType", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct DocumentResponseType(String);

impl DocumentResponseType {
    pub fn parse(text: impl Into<String>) -> Result<Self, ParseError> {
        check_id("DocumentResponseType", text.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ClientDocument {
    pub client_id: Option<ClientId>,
    pub redirect_uris: Set<RedirectUri>,
    pub application_type: Option<ApplicationType>,
    pub auth_methods: Option<Set<DocumentAuthMethod>>,
    pub auth_method: Option<DocumentAuthMethod>,
    pub grant_types: Option<Set<DocumentGrantType>>,
    pub response_types: Option<Set<DocumentResponseType>>,
    pub credentials: Set<DocumentCredential>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct DocumentResponse {
    pub status: Int,
    pub document: Option<ClientDocument>,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum DocumentFailure {
    InvalidClientIdentifier,
    UnexpectedStatus,
    UnreadableDocument,
    ClientIdMismatch,
    SharedSecretIncluded,
    PrivateKeyIncluded,
    BothKeySourcesIncluded,
    SharedSecretMethod,
    MethodNotListed,
    NoSupportedMethod,
    NoSupportedGrantType,
    NoSupportedResponseType,
    AmbiguousRedirectAddress,
    RegistrationRejected(Set<RegistrationRule>),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum ClientIdMetadataDocuments {
    Disabled,
    Enabled,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ClientPresentation {
    pub host: UriHost,
    pub port: Option<UriPort>,
    pub redirect_host: UriHost,
    pub redirect_port: Option<UriPort>,
    pub redirect_scheme: UriScheme,
    pub may_reach_local_app: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct SessionState {
    pub accounts: Set<AccountId>,
    pub sessions: Map<BrowserId, Map<AccountId, Int>>,
    pub consents: Set<Consent>,
    pub requests: Map<RequestId, AuthRequest>,
    pub codes: Map<CodeId, Code>,
    pub tokens: Map<TokenId, Token>,
    pub clock: Int,
    pub settings: OpSettings,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StartRequestActionInput {
    pub rid: RequestId,
    pub browser: BrowserId,
    pub request_cookies: Map<RequestId, Option<RequestBindingId>>,
    pub client: ClientId,
    pub uri: RedirectUri,
    pub raw: PromptParam,
    pub max_age: Option<Duration>,
    pub hint: Option<AccountId>,
    pub challenge: Option<CodeChallenge>,
    pub nonce: Option<Nonce>,
    pub client_state: Option<ClientState>,
    pub challenge_method: ChallengeMethodParam,
    pub response_type: ResponseTypeParam,
    pub scope: ScopeParam,
    pub request_object: RequestObjectUse,
    pub malformed: bool,
    pub document: Option<DocumentResponse>,
    pub authorization_code: AuthorizationCode,
    pub request_secret: RequestSecret,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StartRequestActionApplied {
    pub state: SessionState,
    pub response: StartResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum StartRequestActionOutcome {
    Applied(StartRequestActionApplied),
    NotApplicable(StartResponse),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct SelectAccountActionInput {
    pub rid: RequestId,
    pub actor: BrowserId,
    pub presented: Option<RequestBindingId>,
    pub account: AccountId,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SelectAccountActionApplied {
    pub state: SessionState,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SelectAccountActionRefused {
    pub error: Refusal,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SelectAccountActionOutcome {
    Applied(SelectAccountActionApplied),
    Refused(SelectAccountActionRefused),
    NotApplicable(AuthorizationResponse),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LoginActionInput {
    pub rid: RequestId,
    pub actor: BrowserId,
    pub presented: Option<RequestBindingId>,
    pub account: AccountId,
    pub browser_secret: BrowserSecret,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LoginActionApplied {
    pub state: SessionState,
    pub response: SignInResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LoginActionRefused {
    pub error: Refusal,
    pub response: SignInResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum LoginActionOutcome {
    Applied(LoginActionApplied),
    Refused(LoginActionRefused),
    NotApplicable(SignInResponse),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ConsentActionInput {
    pub rid: RequestId,
    pub actor: BrowserId,
    pub presented: Option<RequestBindingId>,
    pub account: AccountId,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ConsentActionApplied {
    pub state: SessionState,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ConsentActionRefused {
    pub error: Refusal,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ConsentActionOutcome {
    Applied(ConsentActionApplied),
    Refused(ConsentActionRefused),
    NotApplicable(AuthorizationResponse),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RegisterActionInput {
    pub rid: RequestId,
    pub actor: BrowserId,
    pub presented: Option<RequestBindingId>,
    pub account: AccountId,
    pub browser_secret: BrowserSecret,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RegisterActionApplied {
    pub state: SessionState,
    pub response: SignInResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RegisterActionRefused {
    pub error: Refusal,
    pub response: SignInResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum RegisterActionOutcome {
    Applied(RegisterActionApplied),
    Refused(RegisterActionRefused),
    NotApplicable(SignInResponse),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct CancelActionInput {
    pub rid: RequestId,
    pub actor: BrowserId,
    pub presented: Option<RequestBindingId>,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CancelActionApplied {
    pub state: SessionState,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CancelActionRefused {
    pub error: Refusal,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum CancelActionOutcome {
    Applied(CancelActionApplied),
    Refused(CancelActionRefused),
    NotApplicable(AuthorizationResponse),
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CompleteActionInput {
    pub rid: RequestId,
    pub actor: BrowserId,
    pub presented: Option<RequestBindingId>,
    pub authorization_code: AuthorizationCode,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CompleteActionApplied {
    pub state: SessionState,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CompleteActionRefused {
    pub error: Refusal,
    pub response: AuthorizationResponse,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum CompleteActionOutcome {
    Applied(CompleteActionApplied),
    Refused(CompleteActionRefused),
    NotApplicable(AuthorizationResponse),
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct LogoutActionInput {
    pub browser: BrowserId,
    pub account: AccountId,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum LogoutActionOutcome {
    Applied(SessionState),
    NotApplicable,
}

/// 秘密を含むので、順序とハッシュを持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ExchangeActionInput {
    pub code_id: CodeId,
    pub client: ClientId,
    pub credentials: ClientCredentials,
    pub uri: RedirectUri,
    pub verifier: Option<CodeVerifier>,
    pub access_token: AccessToken,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct ExchangeActionFailure {
    pub state: SessionState,
    pub error: ExchangeError,
}

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum ExchangeActionOutcome {
    Applied(SessionState),
    AppliedWithError(ExchangeActionFailure),
    Refused(ExchangeError),
    NotApplicable,
}

impl RegistrationRule {
    /// 規則の制約と重さ
    pub const fn definition(self) -> RuleDefinition {
        match self {
            Self::RedirectUrisPresent => RuleDefinition {
                constraint: "session/registration/redirect-uris-present",
                title: "redirect_uri を1つ以上登録する",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::NativePublicClient => RuleDefinition {
                constraint: "session/registration/native-public-client",
                title: "ネイティブクライアントは、認証情報を登録しない",
                field: "authentication",
                severity: RuleSeverity::Violation,
            },
            Self::UriInterpretable => RuleDefinition {
                constraint: "session/registration/uri-interpretable",
                title: "redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::NoFragment => RuleDefinition {
                constraint: "session/registration/no-fragment",
                title: "redirect_uri はフラグメントを含まない",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::NoUserinfo => RuleDefinition {
                constraint: "session/registration/no-userinfo",
                title: "redirect_uri は userinfo を含まない",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::WebNoHttp => RuleDefinition {
                constraint: "session/registration/web-no-http",
                title: "web クライアントは http の redirect_uri を登録しない",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::WebNoCustomScheme => RuleDefinition {
                constraint: "session/registration/web-no-custom-scheme",
                title: "web クライアントは独自スキームの redirect_uri を登録しない",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::NativeHttpLoopbackOnly => RuleDefinition {
                constraint: "session/registration/native-http-loopback-only",
                title: "ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::NativeSchemeHasPeriod => RuleDefinition {
                constraint: "session/registration/native-scheme-has-period",
                title: "ネイティブクライアントの独自スキームは、ピリオドを含む",
                field: "redirectUris",
                severity: RuleSeverity::Violation,
            },
            Self::NativeLocalhostWarned => RuleDefinition {
                constraint: "session/registration/native-localhost-warned",
                title: "ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す",
                field: "redirectUris",
                severity: RuleSeverity::Warning,
            },
            Self::ScopesIncludeOpenid => RuleDefinition {
                constraint: "session/registration/scopes-openid",
                title: "登録する scope は openid を含む",
                field: "scopes",
                severity: RuleSeverity::Violation,
            },
        }
    }
}

/// session/redirect-uri/loopback-hosts: ループバックのホストは 127.0.0.1、\[::1\]、localhost とする
#[doc(alias = "loopbackHosts")]
pub static LOOPBACK_HOSTS: LazyLock<Set<UriHost>> = LazyLock::new(|| {
    Set::from([
        literal(UriHost::parse("127.0.0.1")),
        literal(UriHost::parse("[::1]")),
        literal(UriHost::parse("localhost")),
    ])
});

/// session/request/initial-state: リクエストの開始時は操作も選択も無い状態とする
#[doc(alias = "initialPending")]
pub static INITIAL_PENDING: LazyLock<PendingState> =
    LazyLock::new(|| PendingState { selected: None, done: Set::new(), authenticated: None });

/// session/support/response-types: 対応する response_type を code だけとする
#[doc(alias = "supportedResponseTypes")]
pub static SUPPORTED_RESPONSE_TYPES: LazyLock<Set<ResponseTypeParam>> =
    LazyLock::new(|| Set::from([literal(ResponseTypeParam::parse("code"))]));

/// session/support/challenge-methods: 対応する code_challenge_method を S256 だけとし、メタデータで公開する
#[doc(alias = "supportedChallengeMethods")]
pub static SUPPORTED_CHALLENGE_METHODS: LazyLock<Set<ChallengeMethodParam>> =
    LazyLock::new(|| Set::from([literal(ChallengeMethodParam::parse("S256"))]));

/// session/support/scopes: 対応する scope を openid、profile、email、address、phone とし、メタデータで公開する
#[doc(alias = "supportedScopes")]
pub static SUPPORTED_SCOPES: LazyLock<Set<Scope>> =
    LazyLock::new(|| Set::from([Scope::Openid, Scope::Profile, Scope::Email, Scope::Address, Scope::Phone]));

/// session/user-info/profile-claims: profile の scope で返してよいクレームを、Core が定める14個とする
#[doc(alias = "profileClaims")]
pub static PROFILE_CLAIMS: LazyLock<Set<ClaimName>> = LazyLock::new(|| {
    Set::from([
        literal(ClaimName::parse("name")),
        literal(ClaimName::parse("family_name")),
        literal(ClaimName::parse("given_name")),
        literal(ClaimName::parse("middle_name")),
        literal(ClaimName::parse("nickname")),
        literal(ClaimName::parse("preferred_username")),
        literal(ClaimName::parse("profile")),
        literal(ClaimName::parse("picture")),
        literal(ClaimName::parse("website")),
        literal(ClaimName::parse("gender")),
        literal(ClaimName::parse("birthdate")),
        literal(ClaimName::parse("zoneinfo")),
        literal(ClaimName::parse("locale")),
        literal(ClaimName::parse("updated_at")),
    ])
});

/// session/user-info/email-claims: email の scope で返してよいクレームを、email と email_verified とする
#[doc(alias = "emailClaims")]
pub static EMAIL_CLAIMS: LazyLock<Set<ClaimName>> =
    LazyLock::new(|| Set::from([literal(ClaimName::parse("email")), literal(ClaimName::parse("email_verified"))]));

/// session/user-info/address-claims: address の scope で返してよいクレームを、address とする
#[doc(alias = "addressClaims")]
pub static ADDRESS_CLAIMS: LazyLock<Set<ClaimName>> =
    LazyLock::new(|| Set::from([literal(ClaimName::parse("address"))]));

/// session/user-info/phone-claims: phone の scope で返してよいクレームを、phone_number と phone_number_verified とする
#[doc(alias = "phoneClaims")]
pub static PHONE_CLAIMS: LazyLock<Set<ClaimName>> = LazyLock::new(|| {
    Set::from([literal(ClaimName::parse("phone_number")), literal(ClaimName::parse("phone_number_verified"))])
});

/// session/user-info/subject-claim: scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する
#[doc(alias = "subjectClaims")]
pub static SUBJECT_CLAIMS: LazyLock<Set<ClaimName>> = LazyLock::new(|| Set::from([literal(ClaimName::parse("sub"))]));

/// session/user-info/id-token-claims: ID Token に含めるクレームの名前を、メタデータで公開する
#[doc(alias = "idTokenClaimNames")]
pub static ID_TOKEN_CLAIM_NAMES: LazyLock<Set<ClaimName>> = LazyLock::new(|| {
    Set::from([
        literal(ClaimName::parse("iss")),
        literal(ClaimName::parse("sub")),
        literal(ClaimName::parse("aud")),
        literal(ClaimName::parse("exp")),
        literal(ClaimName::parse("iat")),
        literal(ClaimName::parse("auth_time")),
        literal(ClaimName::parse("nonce")),
    ])
});

/// session/http/redirect-status: 認可応答のリダイレクトには HTTP 303 を使う
#[doc(alias = "redirectStatus")]
pub static REDIRECT_STATUS: LazyLock<Int> = LazyLock::new(|| Int::new(303));

/// session/http/success-status: 成功したトークン応答、UserInfo、操作の画面、メタデータ、JWK Set には HTTP 200 を使う
#[doc(alias = "successStatus")]
pub static SUCCESS_STATUS: LazyLock<Int> = LazyLock::new(|| Int::new(200));

/// session/http/bad-request-status: リダイレクトできない認可リクエストと、トークンエンドポイントのエラーには HTTP 400 を使う
#[doc(alias = "badRequestStatus")]
pub static BAD_REQUEST_STATUS: LazyLock<Int> = LazyLock::new(|| Int::new(400));

/// session/http/unauthorized-status: クライアントの認証の失敗には HTTP 401 を使う
#[doc(alias = "unauthorizedStatus")]
pub static UNAUTHORIZED_STATUS: LazyLock<Int> = LazyLock::new(|| Int::new(401));

/// session/http/server-error-status: 組み込む側の不具合で応答を作れない UserInfo のリクエストには HTTP 500 を使う
#[doc(alias = "serverErrorStatus")]
pub static SERVER_ERROR_STATUS: LazyLock<Int> = LazyLock::new(|| Int::new(500));

/// session/http/client-challenge: 401 の応答に、Basic の WWW-Authenticate を付ける
#[doc(alias = "clientChallenge")]
pub static CLIENT_CHALLENGE: LazyLock<HeaderValue> =
    LazyLock::new(|| literal(HeaderValue::parse("Basic realm=\"op\", charset=\"UTF-8\"")));

/// session/http/no-store: トークンエンドポイントの応答をキャッシュさせない
#[doc(alias = "noStore")]
pub static NO_STORE: LazyLock<HeaderValue> = LazyLock::new(|| literal(HeaderValue::parse("no-store")));

/// session/http/no-cache: トークンエンドポイントの応答に、HTTP/1.0 のためのキャッシュの禁止も付ける
#[doc(alias = "noCache")]
pub static NO_CACHE: LazyLock<HeaderValue> = LazyLock::new(|| literal(HeaderValue::parse("no-cache")));

/// session/http/token-type: アクセストークンの種類を Bearer とする
pub static BEARER: LazyLock<HeaderValue> = LazyLock::new(|| literal(HeaderValue::parse("Bearer")));

/// session/support/grant-types: 対応する grant_type を authorization_code だけとする
#[doc(alias = "supportedGrantTypes")]
pub static SUPPORTED_GRANT_TYPES: LazyLock<Set<GrantTypeParam>> =
    LazyLock::new(|| Set::from([literal(GrantTypeParam::parse("authorization_code"))]));

/// session/support/signing-algorithms: ID Token の署名のアルゴリズムを RS256 だけとする
#[doc(alias = "signingAlgorithms")]
pub static SIGNING_ALGORITHMS: LazyLock<Set<MetadataValue>> =
    LazyLock::new(|| Set::from([literal(MetadataValue::parse("RS256"))]));

/// session/support/iss-parameter: 認可応答の iss への対応を、メタデータで示す
#[doc(alias = "issInResponseSupported")]
pub static ISS_IN_RESPONSE_SUPPORTED: LazyLock<bool> = LazyLock::new(|| true);

/// session/support/request-object: request と request_uri に対応しないことを、メタデータで明示する
#[doc(alias = "requestObjectSupported")]
pub static REQUEST_OBJECT_SUPPORTED: LazyLock<bool> = LazyLock::new(|| false);

/// session/client-document/maximum-bytes: クライアントのメタデータ文書として読み取る上限を5120バイトとする
#[doc(alias = "maxDocumentBytes")]
pub static MAX_DOCUMENT_BYTES: LazyLock<Int> = LazyLock::new(|| Int::new(5_120));

/// session/client-document/shared-secret-methods: 共有の秘密を使う認証の方式は、client_secret_basic、client_secret_post、client_secret_jwt とする
#[doc(alias = "sharedSecretMethods")]
pub static SHARED_SECRET_METHODS: LazyLock<Set<DocumentAuthMethod>> = LazyLock::new(|| {
    Set::from([
        literal(DocumentAuthMethod::parse("client_secret_basic")),
        literal(DocumentAuthMethod::parse("client_secret_post")),
        literal(DocumentAuthMethod::parse("client_secret_jwt")),
    ])
});

/// session/client-document/supported-grant-types: 文書の grant_types のうち対応する値は、トークンエンドポイントが対応する grant_type と同じとする
#[doc(alias = "documentGrantTypes")]
pub static DOCUMENT_GRANT_TYPES: LazyLock<Set<DocumentGrantType>> =
    LazyLock::new(|| Set::from([literal(DocumentGrantType::parse("authorization_code"))]));

/// session/client-document/supported-response-types: 文書の response_types のうち対応する値は、認可リクエストで対応する response_type と同じとする
#[doc(alias = "documentResponseTypes")]
pub static DOCUMENT_RESPONSE_TYPES: LazyLock<Set<DocumentResponseType>> =
    LazyLock::new(|| Set::from([literal(DocumentResponseType::parse("code"))]));

/// 配備ごとに実装を渡す外部関数
pub trait Externs {
    /// 文字列を ASCII のバイト列に変換する (std.ascii)
    #[doc(alias = "asciiBytes")]
    fn ascii_bytes(&self, text: &CodeVerifier) -> AsciiBytes;

    /// SHA-256 のダイジェストを計算する (std.sha256)
    fn sha256(&self, input: &AsciiBytes) -> Digest;

    /// パディングなしの base64url に符号化する (std.base64url)
    fn base64url(&self, digest: &Digest) -> CodeChallenge;

    /// redirect_uri を、スキーム、権限部の有無、userinfo、ホスト、ポート、パス、クエリ、フラグメントに分ける。構文に合わないか、ホストがパーセントエンコードを含むか、スキームかホストに大文字を含むか、ホストが末尾のドットで終わるか、http と https でホストが無ければ、失敗を返す (std.uri.parse)。契約のテストベクター: tests/vectors/uri-interpretation.json
    #[doc(alias = "interpretUri")]
    fn interpret_uri(&self, uri: &RedirectUri) -> Result<UriParts, UriError>;

    /// 発行者の識別子とエンドポイントの URI を部品に分ける。契約は redirect_uri の解釈と同じである (std.uri.parse)
    #[doc(alias = "interpretServerUri")]
    fn interpret_server_uri(&self, uri: &ServerUri) -> Result<UriParts, UriError>;

    /// 認可コードのダイジェストを計算する (std.digest)
    #[doc(alias = "digestCode")]
    fn digest_code(&self, text: &AuthorizationCode) -> CodeId;

    /// アクセストークンのダイジェストを計算する (std.digest)
    #[doc(alias = "digestToken")]
    fn digest_token(&self, text: &AccessToken) -> TokenId;

    /// ブラウザを識別する Cookie の値のダイジェストを計算する (std.digest)
    #[doc(alias = "digestBrowser")]
    fn digest_browser(&self, text: &BrowserSecret) -> BrowserId;

    /// 認可リクエストごとの Cookie の値のダイジェストを計算する (std.digest)
    #[doc(alias = "digestRequest")]
    fn digest_request(&self, text: &RequestSecret) -> RequestBindingId;

    /// client_secret のダイジェストを計算する (std.digest)
    #[doc(alias = "digestClientSecret")]
    fn digest_client_secret(&self, text: &ClientSecret) -> SecretDigest;

    /// client_id を URL として部品に分ける。契約は redirect_uri の解釈と同じである (std.uri.parse)
    #[doc(alias = "interpretClientIdentifier")]
    fn interpret_client_identifier(&self, client: &ClientId) -> Result<UriParts, UriError>;
}

/// 配備ごとに値を渡す設定
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Config {
    /// session/code/lifetime: 認可コードの有効期間を、最長10分以下の2秒とする
    pub code_lifetime: Duration,
    /// session/access-token/lifetime: アクセストークンの有効期間を、1時間以下の1秒とする
    pub access_token_lifetime: Duration,
    /// session/request/lifetime: 認可リクエストの有効期間を、86400秒以下の4秒とする
    pub request_lifetime: Duration,
    /// session/request/cookie-limit: 1つのブラウザに残すリクエストの Cookie の本数の上限を、2本とする
    pub request_cookie_limit: Int,
    /// session/config/issuer-value: 発行者の識別子を、配備ごとに1つ決める
    pub issuer: ServerUri,
    /// session/id-token/lifetime: ID Token の有効期間を1時間とする
    pub id_token_lifetime: Duration,
    /// session/config/authentication-context: 設定の時刻より後のすべてのログインが満たす認証の水準を、配備ごとに1つまで決める
    pub authentication_context: Option<AuthenticationContext>,
    /// session/registration/clients: クライアントごとに application_type、登録済みの redirect_uri、認証の方法、要求できる scope を固定する
    pub registered_clients: Map<ClientId, ClientRegistration>,
    /// session/config/endpoints-value: エンドポイントの URL を、配備ごとに決める
    pub endpoints: Endpoints,
    /// session/config/client-id-metadata-documents: クライアントのメタデータ文書による登録を使うかを、配備ごとに決める
    pub client_id_metadata_documents: ClientIdMetadataDocuments,
    /// session/client-document/scopes: 文書で登録するクライアントに許可する scope は openid だけとし、文書の scope の値は使わない
    pub document_client_scopes: Set<Scope>,
}

impl Config {
    /// モデル検査で使う設定。本番では使わない
    pub fn model_checking() -> Self {
        Self {
            code_lifetime: literal(Duration::parse(2)),
            access_token_lifetime: literal(Duration::parse(1)),
            request_lifetime: literal(Duration::parse(4)),
            request_cookie_limit: Int::new(2),
            issuer: literal(ServerUri::parse("https://op.example")),
            id_token_lifetime: literal(Duration::parse(3_600)),
            authentication_context: Some(AuthenticationContext {
                value: literal(AcrValue::parse("https://op.example/acr/password")),
                satisfied_by_logins_after: Int::new(1),
            }),
            registered_clients: literal(Map::parse([
                (
                    literal(ClientId::parse("c1")),
                    ClientRegistration {
                        application_type: None,
                        redirect_uris: Set::from([literal(RedirectUri::parse("https://client.example/callback"))]),
                        authentication: ClientAuthentication::SecretBasic(literal(SecretDigest::parse(
                            "SEo5Oba9s6cF06CdL5Qqorx0wpXIDpia33J-AUzdFwQ",
                        ))),
                        scopes: Set::from([Scope::Openid, Scope::Profile, Scope::Email, Scope::Address, Scope::Phone]),
                    },
                ),
                (
                    literal(ClientId::parse("c2")),
                    ClientRegistration {
                        application_type: Some(ApplicationType::Web),
                        redirect_uris: Set::from([literal(RedirectUri::parse("https://client.example/callback/"))]),
                        authentication: ClientAuthentication::SecretPost(literal(SecretDigest::parse(
                            "vkQFZd9v6QSgA2ovLfLpPJgAY_JFGmmFAZzWD5ZosZ4",
                        ))),
                        scopes: Set::from([Scope::Openid, Scope::Profile]),
                    },
                ),
                (
                    literal(ClientId::parse("c3")),
                    ClientRegistration {
                        application_type: Some(ApplicationType::Native),
                        redirect_uris: Set::from([
                            literal(RedirectUri::parse("com.example.app:/callback")),
                            literal(RedirectUri::parse("http://127.0.0.1:8080/callback")),
                            literal(RedirectUri::parse("https://127.0.0.1:8443/callback")),
                        ]),
                        authentication: ClientAuthentication::NoAuthentication,
                        scopes: Set::from([Scope::Openid, Scope::Profile, Scope::Email, Scope::Address, Scope::Phone]),
                    },
                ),
                (
                    literal(ClientId::parse("c4")),
                    ClientRegistration {
                        application_type: Some(ApplicationType::Web),
                        redirect_uris: Set::from([literal(RedirectUri::parse("https://127.0.0.1:8443/callback"))]),
                        authentication: ClientAuthentication::NoAuthentication,
                        scopes: Set::from([Scope::Openid, Scope::Profile, Scope::Email, Scope::Address, Scope::Phone]),
                    },
                ),
            ])),
            endpoints: Endpoints {
                authorization: literal(ServerUri::parse("https://op.example/authorize")),
                token: literal(ServerUri::parse("https://op.example/token")),
                user_info: literal(ServerUri::parse("https://op.example/userinfo")),
                jwks: literal(ServerUri::parse("https://op.example/jwks")),
            },
            client_id_metadata_documents: ClientIdMetadataDocuments::Enabled,
            document_client_scopes: Set::from([Scope::Openid]),
        }
    }
}

/// 外部関数と、条件を満たす設定を束ねた、規則と状態遷移。どの関数も、引数から結果を計算するだけで、状態を持たない
#[derive(Clone, Debug)]
pub struct Rules<E> {
    externs: E,
    config: Config,
}

impl<E: Externs> Rules<E> {
    /// 設定値が条件に反すれば失敗する
    pub fn new(externs: E, config: Config) -> Result<Self, ConfigError> {
        let rules = Self { externs, config };
        if !rules.code_lifetime_allowed(rules.config.code_lifetime) {
            return Err(ConfigError { setting: "codeLifetime" });
        }
        if !rules.access_token_lifetime_allowed(rules.config.access_token_lifetime) {
            return Err(ConfigError { setting: "accessTokenLifetime" });
        }
        if !rules.request_lifetime_allowed(rules.config.request_lifetime) {
            return Err(ConfigError { setting: "requestLifetime" });
        }
        if !rules.request_cookie_limit_allowed(rules.config.request_cookie_limit) {
            return Err(ConfigError { setting: "requestCookieLimit" });
        }
        if !rules.issuer_allowed(&rules.config.issuer) {
            return Err(ConfigError { setting: "issuer" });
        }
        if !rules.id_token_lifetime_allowed(rules.config.id_token_lifetime) {
            return Err(ConfigError { setting: "idTokenLifetime" });
        }
        if !rules.registered_clients_allowed(&rules.config.registered_clients) {
            return Err(ConfigError { setting: "registeredClients" });
        }
        if !rules.endpoints_allowed(&rules.config.endpoints) {
            return Err(ConfigError { setting: "endpoints" });
        }
        if !rules.document_client_scopes_allowed(&rules.config.document_client_scopes) {
            return Err(ConfigError { setting: "documentClientScopes" });
        }
        Ok(rules)
    }

    pub const fn config(&self) -> &Config {
        &self.config
    }

    /// S256 の code_challenge を code_verifier から計算する
    #[doc(alias = "s256Challenge")]
    pub fn s256_challenge(&self, verifier: &CodeVerifier) -> CodeChallenge {
        self.externs.base64url(&self.externs.sha256(&self.externs.ascii_bytes(verifier)))
    }

    /// 設定で渡す認可リクエストの有効期間が、許す範囲にあるか判定する
    #[doc(alias = "requestLifetimeAllowed")]
    pub fn request_lifetime_allowed(&self, lifetime: Duration) -> bool {
        // session/config/request-lifetime: 認可リクエストの有効期間は、1秒以上86400秒以下とする
        lifetime.seconds() > Int::new(0) && lifetime.seconds() <= Int::new(86_400)
    }

    /// 認可リクエストの期限を、開始時刻に設定の有効期間を足して求める
    #[doc(alias = "requestExpiryAt")]
    pub fn request_expiry_at(&self, started_at: Int) -> Int {
        started_at + self.config.request_lifetime.seconds()
    }

    /// 認可コードから、保存に使う識別子を求める
    #[doc(alias = "codeIdOf")]
    pub fn code_id_of(&self, code: &AuthorizationCode) -> CodeId {
        self.externs.digest_code(code)
    }

    /// アクセストークンから、保存に使う識別子を求める
    #[doc(alias = "tokenIdOf")]
    pub fn token_id_of(&self, token: &AccessToken) -> TokenId {
        self.externs.digest_token(token)
    }

    /// Cookie の値から、ブラウザの識別子を求める
    #[doc(alias = "browserIdOf")]
    pub fn browser_id_of(&self, secret: &BrowserSecret) -> BrowserId {
        self.externs.digest_browser(secret)
    }

    /// 認可リクエストごとの Cookie の値から、照合に使う識別子を求める
    #[doc(alias = "requestBindingOf")]
    pub fn request_binding_of(&self, secret: &RequestSecret) -> RequestBindingId {
        self.externs.digest_request(secret)
    }

    /// client_secret から、登録に使うダイジェストを求める
    #[doc(alias = "secretDigestOf")]
    pub fn secret_digest_of(&self, secret: &ClientSecret) -> SecretDigest {
        self.externs.digest_client_secret(secret)
    }

    /// redirect_uri が文字列として完全一致するか判定する
    #[doc(alias = "uriExactMatch")]
    pub fn uri_exact_match(&self, left: &RedirectUri, right: &RedirectUri) -> bool {
        // session/redirect-uri/exact-match: redirect_uri は文字列として完全に一致する
        left == right
    }

    /// redirect_uri を部品に分ける。解釈できなければ失敗を返す
    #[doc(alias = "parseRedirectUri")]
    pub fn parse_redirect_uri(&self, uri: &RedirectUri) -> Result<UriParts, UriError> {
        // session/redirect-uri/interpretation: 解釈できない redirect_uri は、失敗として返す
        match self.externs.interpret_uri(uri) {
            Ok(parts) => Ok(parts),
            Err(failure) => Err(failure),
        }
    }

    /// スキームをピリオドで区切った要素の数を返す
    #[doc(alias = "schemeLabelCount")]
    pub fn scheme_label_count(&self, scheme: &UriScheme) -> Int {
        split(scheme.as_str(), ".", SchemeLabel).iter().fold(Int::new(0), |count, _label| count + Int::new(1))
    }

    /// ホストをピリオドで区切った最後の要素が localhost か判定する
    #[doc(alias = "isLocalhostName")]
    pub fn is_localhost_name(&self, host: &UriHost) -> bool {
        split(host.as_str(), ".", HostLabel).iter().fold(false, |_found, label| {
            // session/redirect-uri/localhost-name: ホストの最後の要素が localhost である
            label.as_str() == "localhost"
        })
    }

    /// ホストの1つの要素が、0 から 9 の数字を含むか判定する
    #[doc(alias = "hasDigit")]
    pub fn has_digit(&self, label: &HostLabel) -> bool {
        // session/redirect-uri/digit-in-label: 要素を 0 から 9 のどれかで区切ると、2つ以上に分かれる
        split(label.as_str(), "0", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
            > Int::new(1)
            || split(label.as_str(), "1", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "2", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "3", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "4", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "5", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "6", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "7", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "8", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
            || split(label.as_str(), "9", HostLabel).iter().fold(Int::new(0), |count, _piece| count + Int::new(1))
                > Int::new(1)
    }

    /// ホストが IP アドレスを表すか判定する。コロンを含むホストは IPv6 の表記、最後の要素が数字を含み xn-- を含まないホストは IPv4 の表記とみなす。0x7f.1 や 2130706433 のような別表記も含む
    #[doc(alias = "isAddressHost")]
    pub fn is_address_host(&self, host: &UriHost) -> bool {
        // session/redirect-uri/address-host: ホストがコロンを含むか、最後の要素が数字を含み xn-- を含まなければ、IP アドレスとみなす
        split(host.as_str(), ":", HostLabel).iter().fold(Int::new(0), |count, _part| count + Int::new(1)) > Int::new(1)
            || split(host.as_str(), ".", HostLabel).iter().fold(false, |_found, label| {
                self.has_digit(label)
                    && split(label.as_str(), "xn--", HostLabel)
                        .iter()
                        .fold(Int::new(0), |count, _piece| count + Int::new(1))
                        == Int::new(1)
            })
    }

    /// 登録内容の application_type を返す。省略されていれば web とする
    #[doc(alias = "effectiveApplicationType")]
    pub fn effective_application_type(&self, declared: Option<ApplicationType>) -> ApplicationType {
        match declared {
            Some(declared_type) => declared_type,
            None => {
                // session/registration/application-type-default: application_type が省略されていれば web とする
                ApplicationType::Web
            }
        }
    }

    /// redirect_uri のスキームが http で、ホストがループバックのホストか判定する
    #[doc(alias = "isHttpLoopbackUri")]
    pub fn is_http_loopback_uri(&self, uri: &RedirectUri) -> bool {
        match self.parse_redirect_uri(uri) {
            Ok(parts) => {
                // session/redirect-uri/http-loopback: redirect_uri のスキームが http で、ホストが、ループバックのホストである
                parts.scheme.as_str() == "http" && LOOPBACK_HOSTS.contains(&parts.host)
            }
            Err(_) => {
                // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
                false
            }
        }
    }

    /// 2つの URI の部品が、ポート以外すべて一致し、どちらも userinfo とフラグメントを含まないか判定する
    #[doc(alias = "uriPartsEqualExceptPort")]
    pub fn uri_parts_equal_except_port(&self, left: &UriParts, right: &UriParts) -> bool {
        // session/redirect-uri/equal-except-port: ポート以外の部品がすべて一致し、userinfo もフラグメントも含まない
        left.scheme == right.scheme
            && left.has_authority == right.has_authority
            && left.host == right.host
            && left.path == right.path
            && left.query == right.query
            && left.userinfo.is_none()
            && right.userinfo.is_none()
            && left.fragment.is_none()
            && right.fragment.is_none()
    }

    /// 2つの redirect_uri が、ポート以外の元の文字列として一致するか判定する。どちらかが解釈できなければ一致としない
    #[doc(alias = "redirectUriEqualExceptPort")]
    pub fn redirect_uri_equal_except_port(&self, left: &RedirectUri, right: &RedirectUri) -> bool {
        match self.parse_redirect_uri(left) {
            Ok(left_parts) => match self.parse_redirect_uri(right) {
                Ok(right_parts) => self.uri_parts_equal_except_port(&left_parts, &right_parts),
                Err(_) => {
                    // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
                    false
                }
            },
            Err(_) => {
                // session/redirect-uri/unparseable-no-match: 解釈できない redirect_uri は、ループバックにも、ポート以外が一致するものにも当たらない
                false
            }
        }
    }

    /// 認可リクエストの redirect_uri が、登録済みの redirect_uri に一致するか判定する。登録済みの値との完全一致か、ネイティブクライアントの http のループバックでポートだけが異なる場合に一致とする
    #[doc(alias = "redirectUriMatches")]
    pub fn redirect_uri_matches(
        &self,
        application_type: ApplicationType,
        registered: &RedirectUri,
        requested: &RedirectUri,
    ) -> bool {
        self.uri_exact_match(registered, requested)
            // session/redirect-uri/loopback-port-exception: ネイティブクライアントの http のループバックの redirect_uri は、ポート番号だけを無視して一致とする
            || (application_type == ApplicationType::Native
                && self.is_http_loopback_uri(registered)
                && self.is_http_loopback_uri(requested)
                && self.redirect_uri_equal_except_port(registered, requested))
    }

    /// 違反、警告、評価できない規則の3つの集合を、それぞれ和集合にする
    #[doc(alias = "mergeFindings")]
    pub fn merge_findings(&self, left: &RegistrationFindings, right: &RegistrationFindings) -> RegistrationFindings {
        RegistrationFindings {
            violations: left.violations.union(&right.violations),
            warnings: left.warnings.union(&right.warnings),
            unevaluated: left.unevaluated.union(&right.unevaluated),
        }
    }

    /// クライアントの種別を踏まえ、登録する1つの redirect_uri が反する規則を、違反と警告と評価できない規則に分けて集める
    #[doc(alias = "redirectUriFindings")]
    pub fn redirect_uri_findings(&self, application_type: ApplicationType, uri: &RedirectUri) -> RegistrationFindings {
        // session/registration/uri-interpretable: redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ
        match self.parse_redirect_uri(uri) {
            Ok(parts) => RegistrationFindings {
                violations: Set::union_all([
                    // session/registration/no-fragment: redirect_uri はフラグメントを含まない
                    if parts.fragment.is_none() { Set::new() } else { Set::from([RegistrationRule::NoFragment]) },
                    // session/registration/no-userinfo: redirect_uri は userinfo を含まない
                    if parts.userinfo.is_none() { Set::new() } else { Set::from([RegistrationRule::NoUserinfo]) },
                    // session/registration/web-no-http: web クライアントは http の redirect_uri を登録しない
                    if application_type != ApplicationType::Web || parts.scheme.as_str() != "http" {
                        Set::new()
                    } else {
                        Set::from([RegistrationRule::WebNoHttp])
                    },
                    // session/registration/web-no-custom-scheme: web クライアントは独自スキームの redirect_uri を登録しない
                    if application_type != ApplicationType::Web
                        || (parts.scheme.as_str() == "https" || parts.scheme.as_str() == "http")
                    {
                        Set::new()
                    } else {
                        Set::from([RegistrationRule::WebNoCustomScheme])
                    },
                    // session/registration/native-http-loopback-only: ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る
                    if application_type != ApplicationType::Native
                        || (parts.scheme.as_str() != "http" || LOOPBACK_HOSTS.contains(&parts.host))
                    {
                        Set::new()
                    } else {
                        Set::from([RegistrationRule::NativeHttpLoopbackOnly])
                    },
                    // session/registration/native-scheme-has-period: ネイティブクライアントの独自スキームは、ピリオドを含む
                    if application_type != ApplicationType::Native
                        || (parts.scheme.as_str() == "https"
                            || parts.scheme.as_str() == "http"
                            || self.scheme_label_count(&parts.scheme) > Int::new(1))
                    {
                        Set::new()
                    } else {
                        Set::from([RegistrationRule::NativeSchemeHasPeriod])
                    },
                ]),
                // session/registration/native-localhost-warned: ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す
                warnings: if application_type != ApplicationType::Native || !self.is_localhost_name(&parts.host) {
                    Set::new()
                } else {
                    Set::from([RegistrationRule::NativeLocalhostWarned])
                },
                unevaluated: Set::new(),
            },
            Err(_) => RegistrationFindings {
                violations: Set::from([RegistrationRule::UriInterpretable]),
                warnings: Set::new(),
                unevaluated: Set::union_all([
                    Set::from([RegistrationRule::NoFragment]),
                    Set::from([RegistrationRule::NoUserinfo]),
                    // session/registration/web-no-http: web クライアントは http の redirect_uri を登録しない
                    if application_type == ApplicationType::Web {
                        Set::from([RegistrationRule::WebNoHttp])
                    } else {
                        Set::new()
                    },
                    // session/registration/web-no-custom-scheme: web クライアントは独自スキームの redirect_uri を登録しない
                    if application_type == ApplicationType::Web {
                        Set::from([RegistrationRule::WebNoCustomScheme])
                    } else {
                        Set::new()
                    },
                    // session/registration/native-http-loopback-only: ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る
                    if application_type == ApplicationType::Native {
                        Set::from([RegistrationRule::NativeHttpLoopbackOnly])
                    } else {
                        Set::new()
                    },
                    // session/registration/native-scheme-has-period: ネイティブクライアントの独自スキームは、ピリオドを含む
                    if application_type == ApplicationType::Native {
                        Set::from([RegistrationRule::NativeSchemeHasPeriod])
                    } else {
                        Set::new()
                    },
                    // session/registration/native-localhost-warned: ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す
                    if application_type == ApplicationType::Native {
                        Set::from([RegistrationRule::NativeLocalhostWarned])
                    } else {
                        Set::new()
                    },
                ]),
            },
        }
    }

    /// クライアントの登録内容から、反する規則を、違反と警告と評価できない規則に分けて集める。違反が空なら適合とする
    #[doc(alias = "registrationFindings")]
    pub fn registration_findings(&self, registration: &ClientRegistration) -> RegistrationFindings {
        self.merge_findings(
            &RegistrationFindings {
                violations: Set::union_all([
                    // session/registration/scopes-openid: 登録する scope は openid を含む
                    if registration.scopes.contains(&Scope::Openid) {
                        Set::new()
                    } else {
                        Set::from([RegistrationRule::ScopesIncludeOpenid])
                    },
                    // session/registration/redirect-uris-present: redirect_uri を1つ以上登録する
                    if registration.redirect_uris.size() > Int::new(0) {
                        Set::new()
                    } else {
                        Set::from([RegistrationRule::RedirectUrisPresent])
                    },
                    // session/registration/native-public-client: ネイティブクライアントは、認証情報を登録しない
                    if self.effective_application_type(registration.application_type) != ApplicationType::Native
                        || registration.authentication == ClientAuthentication::NoAuthentication
                    {
                        Set::new()
                    } else {
                        Set::from([RegistrationRule::NativePublicClient])
                    },
                ]),
                warnings: Set::new(),
                unevaluated: Set::new(),
            },
            &registration.redirect_uris.iter().fold(
                RegistrationFindings { violations: Set::new(), warnings: Set::new(), unevaluated: Set::new() },
                |found, uri| {
                    self.merge_findings(
                        &found,
                        &self
                            .redirect_uri_findings(self.effective_application_type(registration.application_type), uri),
                    )
                },
            ),
        )
    }

    /// 設定で渡すすべてのクライアントが、登録時の規則に適合するか判定する
    #[doc(alias = "registeredClientsAllowed")]
    pub fn registered_clients_allowed(&self, clients: &Map<ClientId, ClientRegistration>) -> bool {
        // session/config/registered-clients: 登録時の規則に反するクライアントを、設定で受け付けない
        clients.keys().iter().all(|id| self.registration_findings(&clients[id]).violations.size() == Int::new(0))
    }

    /// 発行者の識別子かエンドポイントの URI を部品に分ける。解釈できなければ失敗を返す
    #[doc(alias = "parseServerUri")]
    pub fn parse_server_uri(&self, uri: &ServerUri) -> Result<UriParts, UriError> {
        // session/server-uri/interpretation: 解釈できない発行者の識別子とエンドポイントは、失敗として返す
        match self.externs.interpret_server_uri(uri) {
            Ok(parts) => Ok(parts),
            Err(failure) => Err(failure),
        }
    }

    /// https の URL で、クエリもフラグメントも userinfo も含まないか判定する
    #[doc(alias = "plainHttpsUri")]
    pub fn plain_https_uri(&self, uri: &ServerUri) -> bool {
        // session/server-uri/plain-https: 発行者の識別子とエンドポイントは https の URL で、クエリもフラグメントも userinfo も含まない
        match self.parse_server_uri(uri) {
            Ok(parts) => {
                parts.scheme.as_str() == "https"
                    && parts.query.is_none()
                    && parts.fragment.is_none()
                    && parts.userinfo.is_none()
            }
            Err(_) => false,
        }
    }

    /// 設定で渡す発行者の識別子が、https の URL で、クエリもフラグメントも userinfo も含まないか判定する
    #[doc(alias = "issuerAllowed")]
    pub fn issuer_allowed(&self, uri: &ServerUri) -> bool {
        // session/config/issuer: 発行者の識別子は https の URL で、クエリもフラグメントも userinfo も含まない
        self.plain_https_uri(uri)
    }

    /// 設定で渡す ID Token の有効期間が、許す範囲にあるか判定する
    #[doc(alias = "idTokenLifetimeAllowed")]
    pub fn id_token_lifetime_allowed(&self, lifetime: Duration) -> bool {
        // session/config/id-token-lifetime: ID Token の有効期間は、1秒以上86400秒以下とする
        lifetime.seconds() > Int::new(0) && lifetime.seconds() <= Int::new(86_400)
    }

    /// 認証リクエストの nonce を、変えずに ID Token の nonce とする
    #[doc(alias = "nonceClaimOf")]
    pub fn nonce_claim_of(&self, code: &Code) -> Option<Nonce> {
        match &code.nonce {
            Some(value) => {
                // session/id-token/nonce: 認証リクエストに nonce があれば、同じ値を ID Token に含める
                Some(value.clone())
            }
            None => None,
        }
    }

    /// 認証の時刻から、ID Token の acr を決める。設定の時刻より後の認証にだけ、設定の値を返す
    #[doc(alias = "acrOf")]
    pub fn acr_of(&self, auth_time: Int) -> Option<AcrValue> {
        match &self.config.authentication_context {
            Some(context) => {
                // session/id-token/acr-after-switch: 認証の時刻が設定の時刻より後の場合だけ、設定の値を acr にする
                if auth_time > context.satisfied_by_logins_after { Some(context.value.clone()) } else { None }
            }
            None => {
                // session/id-token/acr-unconfigured: 認証の水準を設定していなければ、acr を返さない
                None
            }
        }
    }

    /// 交換するコードと現在時刻から、ID Token の内容を作る
    #[doc(alias = "idTokenClaimsOf")]
    pub fn id_token_claims_of(&self, code: &Code, now: Int) -> IdTokenClaims {
        IdTokenClaims {
            issuer: self.config.issuer.clone(),
            subject: code.account.clone(),
            audience: code.client.clone(),
            expires_at: now + self.config.id_token_lifetime.seconds(),
            issued_at: now,
            auth_time: code.auth_time,
            nonce: self.nonce_claim_of(code),
            acr: self.acr_of(code.auth_time),
        }
    }

    /// client_id を URL として部品に分ける。解釈できなければ失敗を返す
    #[doc(alias = "parseClientIdentifier")]
    pub fn parse_client_identifier(&self, client: &ClientId) -> Result<UriParts, UriError> {
        // session/client-identifier/interpretation: URL として解釈できない client_id は、失敗として返す
        match self.externs.interpret_client_identifier(client) {
            Ok(parts) => Ok(parts),
            Err(failure) => Err(failure),
        }
    }

    /// パスを / で区切った要素に、. か .. を表すものがあるか判定する。ドットを %2e か %2E で書いた要素も対象にする
    #[doc(alias = "hasDotSegment")]
    pub fn has_dot_segment(&self, path: &UriPath) -> bool {
        split(path.as_str(), "/", PathSegment).iter().fold(false, |found, segment| {
            found
                // session/client-identifier/dot-segment: パスの要素が . か .. を表す。ドットは %2e か %2E でもよい
                || Set::from([
                    literal(PathSegment::parse(".")),
                    literal(PathSegment::parse("%2e")),
                    literal(PathSegment::parse("%2E")),
                    literal(PathSegment::parse("..")),
                    literal(PathSegment::parse(".%2e")),
                    literal(PathSegment::parse(".%2E")),
                    literal(PathSegment::parse("%2e.")),
                    literal(PathSegment::parse("%2e%2e")),
                    literal(PathSegment::parse("%2e%2E")),
                    literal(PathSegment::parse("%2E.")),
                    literal(PathSegment::parse("%2E%2e")),
                    literal(PathSegment::parse("%2E%2E")),
                ])
                    .contains(segment)
        })
    }

    /// client_id の部品が、発行者の識別子の部品と異なるか判定する。部品は元の文字列の部分文字列なので、部品がすべて等しければ文字列も等しい
    #[doc(alias = "differsFromIssuer")]
    pub fn differs_from_issuer(&self, parts: &UriParts) -> bool {
        // session/client-identifier/not-issuer: client_id は、自分の発行者の識別子と異なる
        match self.parse_server_uri(&self.config.issuer) {
            Ok(issuer_parts) => *parts != issuer_parts,
            Err(_) => false,
        }
    }

    /// client_id の URL の部品が、クライアントのメタデータ文書の URL の条件をすべて満たすか判定する
    #[doc(alias = "clientIdentifierPartsAllowed")]
    pub fn client_identifier_parts_allowed(&self, parts: &UriParts) -> bool {
        // session/client-identifier/https: client_id の URL は https である
        parts.scheme.as_str() == "https"
            // session/client-identifier/no-userinfo: client_id の URL は userinfo を含まない
            && parts.userinfo.is_none()
            // session/client-identifier/path: client_id の URL は、空でも / でもないパスを持つ
            && !Set::from([literal(UriPath::parse("")), literal(UriPath::parse("/"))]).contains(&parts.path)
            && !self.has_dot_segment(&parts.path)
            // session/client-identifier/no-query: client_id の URL はクエリを含まない
            && parts.query.is_none()
            // session/client-identifier/no-fragment: client_id の URL はフラグメントを含まない
            && parts.fragment.is_none()
            && self.differs_from_issuer(parts)
    }

    /// client_id が、クライアントのメタデータ文書の URL として正しいか判定する。外側の層は、リクエストの client_id を正規化せずに渡す。この規則は、client_id が登録済みかどうかと、文書による登録を使う設定かどうかを判定しない。このため、外側の層は、この規則の結果だけで文書を取得せず、usesMetadataDocument の結果で決める。この規則は、ホストが IP アドレスの client_id も正しいと判定する。外側の層は、名前を解決した後に実際に接続するアドレスを確認し、特別用途の IP アドレス (RFC 6890) には接続しない。ホストが IP アドレスの client_id でも、同じ確認を行う。この規則は、client_id を saniwa 自身の発行者の識別子とだけ比べる。外側の層は、信頼するほかの認可サーバーかリソースサーバーの識別子と、文字列として等しい client_id の文書を使わない
    #[doc(alias = "isClientIdentifierUrl")]
    pub fn is_client_identifier_url(&self, client: &ClientId) -> bool {
        match self.parse_client_identifier(client) {
            Ok(parts) => {
                // session/client-identifier/parts: 解釈できた client_id は、部品ごとの条件で判定する。ポートの有無と値は条件にしない
                self.client_identifier_parts_allowed(&parts)
            }
            Err(_) => {
                // session/client-identifier/uninterpretable: URL として解釈できない client_id は、クライアントのメタデータ文書の URL ではない
                false
            }
        }
    }

    /// クライアントのメタデータ文書による登録を使う設定か判定する
    #[doc(alias = "clientDocumentsEnabled")]
    pub fn client_documents_enabled(&self) -> bool {
        // session/client-document/enabled: 設定が Enabled のときだけ、文書による登録を使い、メタデータで対応を示す
        self.config.client_id_metadata_documents == ClientIdMetadataDocuments::Enabled
    }

    /// クライアントのメタデータ文書で登録内容を決める client_id か判定する。設定 clientIdMetadataDocuments が Enabled で、client_id が登録済みでなく、client_id が文書の URL として正しいときだけ、真を返す。外側の層は、認可リクエストの client_id でこの規則を呼び、真のときだけ、client_id の文字列を変えずに取得先の URL として、文書を取得する。外側の層は、受け取った応答を、認可の開始の操作の document に渡す。この規則が偽のときと、応答を受け取れなかったときは、document に None を渡す。外側の層は、コードの交換では文書を取得しない。取得するときに外側の層が守る条件は、isClientIdentifierUrl、documentReadLimit、documentRegistration の説明に従う
    #[doc(alias = "usesMetadataDocument")]
    pub fn uses_metadata_document(&self, client: &ClientId) -> bool {
        self.client_documents_enabled()
            // session/client-document/not-registered: 登録済みの client_id には、文書を使わない
            && !self.config.registered_clients.contains_key(client)
            && self.is_client_identifier_url(client)
    }

    /// client_id と redirect_uri の部品から、文書で登録したクライアントの画面に表示する値を作る
    #[doc(alias = "presentationOf")]
    pub fn presentation_of(&self, client_parts: &UriParts, redirect_parts: &UriParts) -> ClientPresentation {
        ClientPresentation {
            host: client_parts.host.clone(),
            port: client_parts.port.clone(),
            redirect_host: redirect_parts.host.clone(),
            redirect_port: redirect_parts.port.clone(),
            redirect_scheme: redirect_parts.scheme.clone(),
            // session/client-document/non-https-destination: redirect_uri のスキームが https でなければ、利用者の端末のアプリに届く可能性があると示す
            may_reach_local_app: redirect_parts.scheme.as_str() != "https"
                // session/client-document/loopback-destination: redirect_uri のホストが 127.0.0.1、[::1]、localhost か、末尾の要素が localhost の名前なら、スキームによらず、利用者の端末のアプリに届く可能性があると示す
                || (LOOPBACK_HOSTS.contains(&redirect_parts.host) || self.is_localhost_name(&redirect_parts.host)),
        }
    }

    /// 文書で登録するクライアントについて、画面に表示する値を返す。host と port は client_id のホスト名とポートである。redirectHost、redirectPort、redirectScheme は redirect_uri のホスト名、ポート、スキームである。port と redirectPort は、URL に書かれたポートを持ち、URL にポートが書かれていなければ None になる。mayReachLocalApp は、redirect_uri が利用者の端末のアプリに届く可能性があるときに真になる。https 以外のスキームと、ループバックのホストが該当する。名前を解決した結果は調べない。登録済みのクライアントには None を返す。redirect_uri には、受け付けた認可リクエストの値を渡す。組み込むアプリケーションは host を表示する。port が Some なら、組み込むアプリケーションはポートも表示する。redirectPort が Some なら、組み込むアプリケーションは redirect_uri のポートも表示する。mayReachLocalApp が真なら、組み込むアプリケーションは、利用者の端末のアプリに認可コードを送る可能性があることを警告する。組み込むアプリケーションは、発行の完了の要求で確認の画面を表示する場合も、同じように表示する
    #[doc(alias = "clientPresentation")]
    pub fn client_presentation(&self, client: &ClientId, redirect_uri: &RedirectUri) -> Option<ClientPresentation> {
        // session/client-document/presented: 文書で登録するクライアントには、client_id のホスト名とポートと、redirect_uri のホスト名、ポート、スキームを、画面に渡す
        if self.uses_metadata_document(client) {
            // session/client-document/presented-parts: 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
            match self.parse_client_identifier(client) {
                Ok(client_parts) => {
                    // session/client-document/presented-parts: 画面に渡す値は、client_id と redirect_uri を URL として解釈できるときだけ作る。受け付けた認可リクエストの値は、どちらも解釈できる
                    match self.parse_redirect_uri(redirect_uri) {
                        Ok(redirect_parts) => Some(self.presentation_of(&client_parts, &redirect_parts)),
                        Err(_) => None,
                    }
                }
                Err(_) => None,
            }
        } else {
            None
        }
    }

    /// クライアントのメタデータ文書として読み取る上限のバイト数を返す。外側の層は、本文がこの大きさを超えたら読み取りを打ち切り、documentRegistration の document に None を渡す
    #[doc(alias = "documentReadLimit")]
    pub fn document_read_limit(&self) -> Int {
        *MAX_DOCUMENT_BYTES
    }

    /// 取得した応答から、検証する文書を取り出す。状態コードが 200 でないか、外側の層が文書を読み取れなかったら、失敗を返す
    #[doc(alias = "readDocument")]
    pub fn read_document(&self, response: &DocumentResponse) -> Result<ClientDocument, DocumentFailure> {
        // session/client-document/status: 文書の応答の状態コードは 200 である
        if response.status == Int::new(200) {
            match &response.document {
                Some(document) => Ok(document.clone()),
                None => {
                    // session/client-document/readable: 外側の層が読み取れなかった文書は、受け入れない
                    Err(DocumentFailure::UnreadableDocument)
                }
            }
        } else {
            Err(DocumentFailure::UnexpectedStatus)
        }
    }

    /// 文書の応答の状態コードが、再試行で成功する場合がある一時的な失敗を示すか判定する
    #[doc(alias = "isTemporaryDocumentStatus")]
    pub fn is_temporary_document_status(&self, status: Int) -> bool {
        // session/client-document/temporary-status: 文書の応答の状態コードが 408、429、500から599のいずれかなら、一時的な失敗とする
        status == Int::new(408) || status == Int::new(429) || (status >= Int::new(500) && status <= Int::new(599))
    }

    /// 文書の client_id が、リクエストの client_id と文字列として一致しなければ、失敗の理由を返す
    #[doc(alias = "documentIdentityFailure")]
    pub fn document_identity_failure(&self, client: &ClientId, document: &ClientDocument) -> Option<DocumentFailure> {
        // session/client-document/client-id: 文書は client_id を持ち、その値はリクエストの client_id と文字列として一致する
        if document.client_id == Some(client.clone()) { None } else { Some(DocumentFailure::ClientIdMismatch) }
    }

    /// 文書が共有の秘密か秘密鍵を含むか、jwks と jwks_uri をどちらも含めば、失敗の理由を返す
    #[doc(alias = "documentCredentialFailure")]
    pub fn document_credential_failure(&self, credentials: &Set<DocumentCredential>) -> Option<DocumentFailure> {
        // session/client-document/no-client-secret: 文書に client_secret か client_secret_expires_at があれば、受け入れない
        if credentials.contains(&DocumentCredential::ClientSecret)
            || credentials.contains(&DocumentCredential::ClientSecretExpiresAt)
        {
            return Some(DocumentFailure::SharedSecretIncluded);
        }
        // session/client-document/no-private-key: 文書に秘密鍵があれば、受け入れない
        if credentials.contains(&DocumentCredential::PrivateKey) {
            return Some(DocumentFailure::PrivateKeyIncluded);
        }
        // session/client-document/one-key-source: 文書に jwks と jwks_uri がどちらもあれば、受け入れない
        if credentials.contains(&DocumentCredential::Jwks) && credentials.contains(&DocumentCredential::JwksUri) {
            Some(DocumentFailure::BothKeySourcesIncluded)
        } else {
            None
        }
    }

    /// 文書の token_endpoint_auth_method の値を集合にする。項目が無ければ空集合を返す
    #[doc(alias = "singleAuthMethod")]
    pub fn single_auth_method(&self, document: &ClientDocument) -> Set<DocumentAuthMethod> {
        match &document.auth_method {
            Some(method) => {
                // session/client-document/single-auth-method: token_endpoint_auth_method があれば、その値を、宣言した認証の方式として扱う
                Set::from([method.clone()])
            }
            None => Set::new(),
        }
    }

    /// 認証の方式を選ぶ候補を返す。token_endpoint_auth_methods_supported があればその値、無ければ token_endpoint_auth_method の値、どちらも無ければ none とする
    #[doc(alias = "declaredAuthMethods")]
    pub fn declared_auth_methods(&self, document: &ClientDocument) -> Set<DocumentAuthMethod> {
        match &document.auth_methods {
            Some(methods) => {
                // session/client-document/auth-methods-listed: token_endpoint_auth_methods_supported があれば、その値を候補とする
                methods.clone()
            }
            None => {
                // session/client-document/auth-method-absent: 認証の方式を示す項目がどちらも無ければ、none だけを候補とする
                if document.auth_method.is_none() {
                    Set::from([literal(DocumentAuthMethod::parse("none"))])
                } else {
                    self.single_auth_method(document)
                }
            }
        }
    }

    /// 認証の方式を示す項目が2つともあるとき、token_endpoint_auth_method の値が token_endpoint_auth_methods_supported に含まれるか判定する
    #[doc(alias = "singleAuthMethodListed")]
    pub fn single_auth_method_listed(&self, document: &ClientDocument) -> bool {
        // session/client-document/auth-method-listed: 認証の方式を示す項目が2つともあれば、token_endpoint_auth_method の値は token_endpoint_auth_methods_supported に含まれる
        match &document.auth_methods {
            Some(methods) => self.single_auth_method(document).iter().all(|method| methods.contains(method)),
            None => true,
        }
    }

    /// 文書が共有の秘密を使う認証の方式を宣言するか、2つの項目が食い違うか、none を選べなければ、失敗の理由を返す
    #[doc(alias = "documentAuthenticationFailure")]
    pub fn document_authentication_failure(&self, document: &ClientDocument) -> Option<DocumentFailure> {
        // session/client-document/no-shared-secret-method: 文書が共有の秘密を使う認証の方式を1つでも宣言すれば、受け入れない
        if SHARED_SECRET_METHODS.iter().any(|method| {
            self.declared_auth_methods(document).union(&self.single_auth_method(document)).contains(method)
        }) {
            return Some(DocumentFailure::SharedSecretMethod);
        }
        if self.single_auth_method_listed(document) {
            // session/client-document/none-selectable: 文書の認証の方式の候補に none がある。ほかの方式があっても誤りとしない
            if self.declared_auth_methods(document).contains(&literal(DocumentAuthMethod::parse("none"))) {
                None
            } else {
                Some(DocumentFailure::NoSupportedMethod)
            }
        } else {
            Some(DocumentFailure::MethodNotListed)
        }
    }

    /// 文書の grant_types を返す。項目が無ければ authorization_code だけとする
    #[doc(alias = "declaredGrantTypes")]
    pub fn declared_grant_types(&self, document: &ClientDocument) -> Set<DocumentGrantType> {
        match &document.grant_types {
            Some(declared) => declared.clone(),
            None => {
                // session/client-document/grant-types-default: 文書に grant_types が無ければ、authorization_code だけを使うものとする
                Set::from([literal(DocumentGrantType::parse("authorization_code"))])
            }
        }
    }

    /// 文書の response_types を返す。項目が無ければ code だけとする
    #[doc(alias = "declaredResponseTypes")]
    pub fn declared_response_types(&self, document: &ClientDocument) -> Set<DocumentResponseType> {
        match &document.response_types {
            Some(declared) => declared.clone(),
            None => {
                // session/client-document/response-types-default: 文書に response_types が無ければ、code だけを使うものとする
                Set::from([literal(DocumentResponseType::parse("code"))])
            }
        }
    }

    /// 文書の grant_types に、OP が対応する値があるか判定する
    #[doc(alias = "supportsDeclaredGrantType")]
    pub fn supports_declared_grant_type(&self, document: &ClientDocument) -> bool {
        // session/client-document/grant-types: 文書の grant_types は、OP が対応する値を1つ以上含む
        self.declared_grant_types(document).iter().any(|grant_type| DOCUMENT_GRANT_TYPES.contains(grant_type))
    }

    /// 文書の response_types に、OP が対応する値があるか判定する
    #[doc(alias = "supportsDeclaredResponseType")]
    pub fn supports_declared_response_type(&self, document: &ClientDocument) -> bool {
        // session/client-document/response-types: 文書の response_types は、OP が対応する値を1つ以上含む
        self.declared_response_types(document)
            .iter()
            .any(|response_type| DOCUMENT_RESPONSE_TYPES.contains(response_type))
    }

    /// 文書の grant_types か response_types に、OP が対応する値が1つも無ければ、失敗の理由を返す
    #[doc(alias = "documentFlowFailure")]
    pub fn document_flow_failure(&self, document: &ClientDocument) -> Option<DocumentFailure> {
        if self.supports_declared_grant_type(document) {
            if self.supports_declared_response_type(document) {
                None
            } else {
                Some(DocumentFailure::NoSupportedResponseType)
            }
        } else {
            Some(DocumentFailure::NoSupportedGrantType)
        }
    }

    /// redirect_uri が https で、ホストが 127.0.0.1 と \[::1\] 以外の IP アドレスの表記か判定する
    #[doc(alias = "isAmbiguousAddressUri")]
    pub fn is_ambiguous_address_uri(&self, uri: &RedirectUri) -> bool {
        // session/client-document/redirect-address-uninterpretable: 解釈できない redirect_uri は、登録時の規則が拒否する
        match self.parse_redirect_uri(uri) {
            Ok(parts) => {
                // session/client-document/redirect-address: 文書の https の redirect_uri のホストは、127.0.0.1 と [::1] を除き、IP アドレスの表記でない
                parts.scheme.as_str() == "https"
                    && self.is_address_host(&parts.host)
                    && !LOOPBACK_HOSTS.contains(&parts.host)
            }
            Err(_) => false,
        }
    }

    /// 文書の redirect_uri に、127.0.0.1 と \[::1\] 以外の IP アドレスの表記があれば、失敗の理由を返す
    #[doc(alias = "documentAddressFailure")]
    pub fn document_address_failure(&self, document: &ClientDocument) -> Option<DocumentFailure> {
        // session/client-document/redirect-addresses: 文書の redirect_uri に、127.0.0.1 と [::1] 以外の IP アドレスの表記が1つでもあれば、受け入れない
        if document.redirect_uris.iter().any(|uri| self.is_ambiguous_address_uri(uri)) {
            Some(DocumentFailure::AmbiguousRedirectAddress)
        } else {
            None
        }
    }

    /// 文書の client_id、秘密と鍵、認証の方式、グラントと応答の種類、redirect_uri の IP アドレスの表記を順に調べ、最初に見つけた失敗の理由を返す
    #[doc(alias = "documentFailureOf")]
    pub fn document_failure_of(&self, client: &ClientId, document: &ClientDocument) -> Option<DocumentFailure> {
        // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
        match self.document_identity_failure(client, document) {
            Some(identity) => Some(identity),
            None => {
                // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
                match self.document_credential_failure(&document.credentials) {
                    Some(credential) => Some(credential),
                    None => {
                        // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
                        match self.document_authentication_failure(document) {
                            Some(authentication) => Some(authentication),
                            None => {
                                // session/client-document/check-order: 文書の検証は順に行い、最初に見つけた失敗を返す
                                match self.document_flow_failure(document) {
                                    Some(flow) => Some(flow),
                                    None => self.document_address_failure(document),
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    /// 文書で登録するクライアントの種別を決める。application_type があればその値、無ければ redirect_uri から決める
    #[doc(alias = "documentApplicationType")]
    pub fn document_application_type(&self, document: &ClientDocument) -> ApplicationType {
        match document.application_type {
            Some(declared) => declared,
            None => {
                // session/client-document/application-type: 文書に application_type が無く、http のループバックの redirect_uri があれば、ネイティブクライアントとする
                if document.redirect_uris.iter().any(|uri| self.is_http_loopback_uri(uri)) {
                    ApplicationType::Native
                } else {
                    ApplicationType::Web
                }
            }
        }
    }

    /// 設定で渡す、文書で登録するクライアントの scope が、openid を含むか判定する
    #[doc(alias = "documentClientScopesAllowed")]
    pub fn document_client_scopes_allowed(&self, scopes: &Set<Scope>) -> bool {
        // session/config/document-client-scopes: 文書で登録するクライアントに許可する scope は openid を含む
        scopes.contains(&Scope::Openid)
    }

    /// 文書から、公開クライアントの登録内容を作る。scope には、文書の値を使わず documentClientScopes を入れる
    #[doc(alias = "registrationOfDocument")]
    pub fn registration_of_document(&self, document: &ClientDocument) -> ClientRegistration {
        ClientRegistration {
            application_type: Some(self.document_application_type(document)),
            redirect_uris: document.redirect_uris.clone(),
            authentication: ClientAuthentication::NoAuthentication,
            scopes: self.config.document_client_scopes.clone(),
        }
    }

    /// 登録内容が登録時の規則に適合すれば返す。反する規則があれば、その規則を失敗の理由に含めて返す
    #[doc(alias = "acceptedRegistration")]
    pub fn accepted_registration(
        &self,
        registration: &ClientRegistration,
    ) -> Result<ClientRegistration, DocumentFailure> {
        // session/client-document/registration: 文書から作った登録内容は、登録時の規則に適合する
        if self.registration_findings(registration).violations.size() == Int::new(0) {
            Ok(registration.clone())
        } else {
            Err(DocumentFailure::RegistrationRejected(self.registration_findings(registration).violations))
        }
    }

    /// 取得したクライアントのメタデータ文書を検証し、登録内容を返す。client には、リクエストの client_id を渡す。client が isClientIdentifierUrl の条件を満たさなければ、文書の内容によらず失敗を返す。外側の層は、client_id の文字列を変えずに取得先の URL とし、リダイレクトを追従せず、受け取った状態コードを status に渡す。外側の層は、本文を JSON のオブジェクトとして読めないか、本文が documentReadLimit を超えるか、ClientDocument に写す項目の型か形式が合わなければ、document に None を渡す。形式に合わない項目を、項目が無いものとして渡してはならない。認証の方式、grant_types、response_types の値は、OP が対応しない値、長い値、ASCII でない値も、除かずにそのまま渡す。空の文字列は値の名前にならないため、形式に合わない値とする。文書に無い項目は、None か空集合で渡す。credentials には、文書にある client_secret、client_secret_expires_at、jwks、jwks_uri を、値によらずすべて入れ、jwks の鍵が秘密鍵か共通鍵の成分を含めば PrivateKey も入れる。応答を受け取れなかったときは、この規則を呼ばない。失敗の理由は、ログと調査に使い、利用者の画面に表示しない
    #[doc(alias = "documentRegistration")]
    pub fn document_registration(
        &self,
        client: &ClientId,
        response: &DocumentResponse,
    ) -> Result<ClientRegistration, DocumentFailure> {
        if self.is_client_identifier_url(client) {
            match self.read_document(response) {
                Ok(document) => match self.document_failure_of(client, &document) {
                    Some(failure) => Err(failure),
                    None => self.accepted_registration(&self.registration_of_document(&document)),
                },
                Err(unusable) => Err(unusable),
            }
        } else {
            Err(DocumentFailure::InvalidClientIdentifier)
        }
    }

    /// 登録済みでない client_id の登録内容を、外側の層が取得した文書から求める。文書を使わない client_id、文書が無い場合、文書の検証に失敗した場合は、リダイレクトしない失敗の理由を返す。文書の応答の状態コードが一時的な失敗を示す場合の理由は、文書が無い場合と同じである
    #[doc(alias = "discoveredRegistrationOf")]
    pub fn discovered_registration_of(
        &self,
        client: &ClientId,
        document: &Option<DocumentResponse>,
    ) -> Result<ClientRegistration, NoRedirectReason> {
        // session/destination/known-client: client_id が登録済みでなく、文書でも登録できなければ、リダイレクトしない
        if !self.uses_metadata_document(client) {
            return Err(NoRedirectReason::UnknownClient);
        }
        match document {
            Some(response) => match self.document_registration(client, response) {
                Ok(registration) => Ok(registration),
                Err(_) => {
                    // session/destination/document-rejected: 文書の検証に失敗したら、認可リクエストを中止し、リダイレクトしない
                    Err(if self.is_temporary_document_status(response.status) {
                        NoRedirectReason::ClientDocumentUnavailable
                    } else {
                        NoRedirectReason::ClientDocumentRejected
                    })
                }
            },
            None => {
                // session/destination/document-unavailable: 文書で登録する client_id の文書が無ければ、認可リクエストを中止し、リダイレクトしない
                Err(NoRedirectReason::ClientDocumentUnavailable)
            }
        }
    }

    /// 認可の開始で、client_id からクライアントの登録内容を求める。登録済みの client_id では、渡された文書を見ない。登録内容が無ければ、リダイレクトしない失敗の理由を返す
    #[doc(alias = "registrationOf")]
    pub fn registration_of(
        &self,
        client: &ClientId,
        document: &Option<DocumentResponse>,
    ) -> Result<ClientRegistration, NoRedirectReason> {
        // session/destination/registered-first: client_id が登録済みなら、渡された文書によらず、登録内容を使う
        if self.config.registered_clients.contains_key(client) {
            Ok(self.config.registered_clients[client].clone())
        } else {
            self.discovered_registration_of(client, document)
        }
    }

    /// 提示された認証情報が、登録した認証の方法と client_secret に一致するか判定する
    #[doc(alias = "credentialsMatch")]
    pub fn credentials_match(&self, registered: &ClientAuthentication, presented: &ClientCredentials) -> bool {
        match registered {
            ClientAuthentication::NoAuthentication => {
                // session/client-auth/public: 公開クライアントは、認証情報を付けない場合だけ受け付ける
                matches!(presented, ClientCredentials::NoCredentials)
            }
            ClientAuthentication::SecretBasic(basic_digest) => {
                // session/client-auth/basic: client_secret_basic のクライアントは、HTTP Basic で送った client_secret が一致する場合だけ受け付ける
                match presented {
                    ClientCredentials::NoCredentials => false,
                    ClientCredentials::BasicCredentials(basic) => self.secret_digest_of(basic) == *basic_digest,
                    ClientCredentials::PostCredentials(_) => false,
                }
            }
            ClientAuthentication::SecretPost(post_digest) => {
                // session/client-auth/post: client_secret_post のクライアントは、リクエスト本文で送った client_secret が一致する場合だけ受け付ける
                match presented {
                    ClientCredentials::NoCredentials => false,
                    ClientCredentials::BasicCredentials(_) => false,
                    ClientCredentials::PostCredentials(post) => self.secret_digest_of(post) == *post_digest,
                }
            }
        }
    }

    /// 登録済みでないクライアントを認証する。文書で登録するクライアントは、認証情報が無いときだけ受け付け、ほかの client_id は、認証に失敗とする
    #[doc(alias = "discoveredClientAuthenticated")]
    pub fn discovered_client_authenticated(&self, client: &ClientId, credentials: &ClientCredentials) -> bool {
        // session/client-auth/document-client: 文書で登録するクライアントは、公開クライアントとして扱い、認証情報を付けた交換を拒否する。登録も文書も使えない client_id は、認証に失敗とする
        if self.uses_metadata_document(client) {
            self.credentials_match(&ClientAuthentication::NoAuthentication, credentials)
        } else {
            false
        }
    }

    /// トークンエンドポイントのクライアントを認証する。登録済みのクライアントは、認証情報が登録内容に一致するか判定する。文書で登録するクライアントは、公開クライアントとして、認証情報が無いことを確認する。ほかの client_id は、認証に失敗とする
    #[doc(alias = "clientAuthenticated")]
    pub fn client_authenticated(&self, client: &ClientId, credentials: &ClientCredentials) -> bool {
        // session/client-auth/known-client: 登録済みのクライアントは、文書で登録できる client_id でも、登録内容で認証する
        if self.config.registered_clients.contains_key(client) {
            self.credentials_match(&self.config.registered_clients[client].authentication, credentials)
        } else {
            self.discovered_client_authenticated(client, credentials)
        }
    }

    /// OP の設定とクライアントの種別から、認可リクエストに code_challenge を必須とするか判定する
    #[doc(alias = "pkceRequired")]
    pub fn pkce_required(&self, settings: &OpSettings, authentication: &ClientAuthentication) -> bool {
        // session/pkce/public-required: 公開クライアントには、設定によらず PKCE を必須とする
        *authentication == ClientAuthentication::NoAuthentication
            // session/pkce/all-required: 設定がすべてのクライアントを対象とするなら、機密クライアントにも PKCE を必須とする
            || settings.pkce == PkceRequirement::AllClients
    }

    /// scope の値を、リクエストとメタデータと応答で使う文字列にする
    #[doc(alias = "scopeToken")]
    pub fn scope_token(&self, scope: Scope) -> ScopeToken {
        // session/scope/token: scope の値の文字列は openid、profile、email、address、phone とする
        match scope {
            Scope::Openid => literal(ScopeToken::parse("openid")),
            Scope::Profile => literal(ScopeToken::parse("profile")),
            Scope::Email => literal(ScopeToken::parse("email")),
            Scope::Address => literal(ScopeToken::parse("address")),
            Scope::Phone => literal(ScopeToken::parse("phone")),
        }
    }

    /// scope の空白で区切った値のうち、対応するものを集める。大文字小文字を区別し、ほかの値は無視する
    #[doc(alias = "requestedScopes")]
    pub fn requested_scopes(&self, scope: &ScopeParam) -> Set<Scope> {
        let requested = split(scope.as_str(), " ", ScopeToken);
        SUPPORTED_SCOPES.iter().fold(Set::<Scope>::new(), |found, &supported| {
            // session/scope/understood: 認可リクエストの scope のうち、理解する値だけを使い、ほかは無視する
            if requested.iter().fold(false, |seen, token| seen || *token == self.scope_token(supported)) {
                found.union(&Set::from([supported]))
            } else {
                found
            }
        })
    }

    /// scope の空白で区切った値に、対応しない値があるか判定する。空の要素は数えない
    #[doc(alias = "hasUnsupportedScope")]
    pub fn has_unsupported_scope(&self, raw: &ScopeParam) -> bool {
        let known = SUPPORTED_SCOPES.map(|&supported| self.scope_token(supported));
        // session/registration/scope-unknown-rejected: 登録する scope に対応しない値があれば、無視せず失敗にする
        split(raw.as_str(), " ", ScopeToken)
            .iter()
            .fold(false, |seen, token| seen || (token.as_str() != "" && !known.contains(token)))
    }

    /// クライアントに登録する scope の空白で区切った値を、集合にする。大文字小文字を区別し、対応しない値があれば失敗を返す
    #[doc(alias = "parseRegisteredScopes")]
    pub fn parse_registered_scopes(&self, raw: &ScopeParam) -> Result<Set<Scope>, RegisteredScopeError> {
        if self.has_unsupported_scope(raw) {
            Err(RegisteredScopeError::UnknownValue)
        } else {
            Ok(self.requested_scopes(raw))
        }
    }

    /// 与えた scope を、openid、profile、email、address、phone の順に空白で区切った文字列にする
    #[doc(alias = "grantedScope")]
    pub fn granted_scope(&self, scopes: &Set<Scope>) -> GrantedScope {
        let given = scopes.map(|&scope| self.scope_token(scope));
        join(
            &filter_list(
                &Vec::from([
                    self.scope_token(Scope::Openid),
                    self.scope_token(Scope::Profile),
                    self.scope_token(Scope::Email),
                    self.scope_token(Scope::Address),
                    self.scope_token(Scope::Phone),
                ]),
                |token| {
                    // session/token-response/scope: トークン応答の scope は、与えた scope の値をすべて含み、ほかの値を含まない
                    given.contains(token)
                },
            ),
            " ",
            ScopeToken::as_str,
            GrantedScope,
        )
    }

    /// 求められた scope に openid があるか判定する
    #[doc(alias = "includesOpenid")]
    pub fn includes_openid(&self, scopes: &Set<Scope>) -> bool {
        // session/scope/openid: 認可リクエストの scope は openid を含む
        scopes.contains(&Scope::Openid)
    }

    /// code_challenge があるとき、変換の方法が S256 か判定する。方法が無ければ plain を意味するため、対応しない
    #[doc(alias = "challengeMethodSupported")]
    pub fn challenge_method_supported(&self, params: &StartParams) -> bool {
        // session/pkce/method-supported: code_challenge があれば、code_challenge_method は S256 でなければならない。省略は plain を意味するため受け付けない
        params.code_challenge.is_none() || SUPPORTED_CHALLENGE_METHODS.contains(&params.challenge_method)
    }

    /// 宛先と prompt 以外のパラメーターを検証し、受け付けられなければ、エラーを返す。scopes には、理解する scope のうち、クライアントの登録内容に含まれる値を渡す。エラーをリダイレクトで返すかは startFailureOf が決める
    #[doc(alias = "parameterError")]
    pub fn parameter_error(&self, params: &StartParams, scopes: &Set<Scope>) -> Option<RedirectError> {
        // session/parameter/malformed: 形式に合わないか重複したパラメーターがあれば、invalid_request の失敗にする
        if params.malformed {
            return Some(RedirectError::InvalidRequest);
        }
        // session/parameter/request-object: request パラメーターがあれば、request_not_supported の失敗にする
        if params.request_object == RequestObjectUse::Request {
            return Some(RedirectError::RequestNotSupported);
        }
        // session/parameter/request-uri: request_uri パラメーターがあれば、request_uri_not_supported の失敗にする
        if params.request_object == RequestObjectUse::RequestUri {
            return Some(RedirectError::RequestUriNotSupported);
        }
        // session/parameter/response-type-missing: response_type が無ければ、invalid_request の失敗にする
        if params.response_type.as_str() == "" {
            return Some(RedirectError::InvalidRequest);
        }
        // session/parameter/response-type-code: response_type が code でなければ、unsupported_response_type の失敗にする
        if !SUPPORTED_RESPONSE_TYPES.contains(&params.response_type) {
            return Some(RedirectError::UnsupportedResponseType);
        }
        // session/parameter/scope-openid: scope に openid が無ければ、invalid_scope の失敗にする
        if !self.includes_openid(scopes) {
            return Some(RedirectError::InvalidScope);
        }
        if self.challenge_method_supported(params) { None } else { Some(RedirectError::InvalidRequest) }
    }

    /// redirect_uri がクライアントの登録内容と一致するか検証し、一致しなければリダイレクトしない失敗の理由を返す
    #[doc(alias = "checkDestination")]
    pub fn check_destination(
        &self,
        registered_client: &ClientRegistration,
        uri: &RedirectUri,
    ) -> Option<NoRedirectReason> {
        // session/destination/registered-uri: redirect_uri が登録値のいずれかと一致しなければ、リダイレクトしない
        if registered_client.redirect_uris.iter().any(|registered| {
            self.redirect_uri_matches(
                self.effective_application_type(registered_client.application_type),
                registered,
                uri,
            )
        }) {
            None
        } else {
            Some(NoRedirectReason::MismatchedRedirectUri)
        }
    }

    /// client_id の今の登録内容の出どころを決める。登録済みの client_id は事前の登録とし、ほかは文書とする
    #[doc(alias = "registrationSourceOf")]
    pub fn registration_source_of(&self, client: &ClientId) -> RegistrationSource {
        // session/registration-source/preregistered: 登録済みの client_id の出どころは事前の登録とし、登録済みでない client_id の出どころは文書とする
        if self.config.registered_clients.contains_key(client) {
            RegistrationSource::Preregistered
        } else {
            RegistrationSource::Document
        }
    }

    /// 認可リクエストのクライアントが、開始時の出どころのまま、今も有効か判定する
    #[doc(alias = "registrationStillValid")]
    pub fn registration_still_valid(&self, req: &AuthRequest) -> bool {
        // session/request/validity-by-source: リクエストが今も有効かは、開始時の出どころごとに判定する
        match req.source {
            RegistrationSource::Preregistered => {
                // session/request/still-registered: 事前の登録で始めたリクエストは、client_id が今も登録済みの間だけ有効である
                if self.config.registered_clients.contains_key(&req.client) {
                    // session/request/registered-destination-kept: 事前の登録で始めたリクエストは、redirect_uri が今の登録内容と一致する間だけ有効である
                    match self.check_destination(&self.config.registered_clients[&req.client], &req.redirect_uri) {
                        Some(_) => false,
                        None => true,
                    }
                } else {
                    false
                }
            }
            RegistrationSource::Document => {
                // session/request/still-document: 文書で始めたリクエストは、client_id に文書を使う間だけ有効である
                self.uses_metadata_document(&req.client)
            }
        }
    }

    /// prompt の値の文字列を列挙値へ変換する。大文字小文字を区別する
    #[doc(alias = "promptOfToken")]
    pub fn prompt_of_token(&self, token: &PromptToken) -> Option<Prompt> {
        // session/prompt/value-none: none を prompt=none として解釈する
        if token.as_str() == "none" {
            return Some(Prompt::None);
        }
        // session/prompt/value-login: login を prompt=login として解釈する
        if token.as_str() == "login" {
            return Some(Prompt::Login);
        }
        // session/prompt/value-consent: consent を prompt=consent として解釈する
        if token.as_str() == "consent" {
            return Some(Prompt::Consent);
        }
        // session/prompt/value-select-account: select_account を prompt=select_account として解釈する
        if token.as_str() == "select_account" {
            return Some(Prompt::SelectAccount);
        }
        // session/prompt/value-create: create を prompt=create として解釈する
        if token.as_str() == "create" { Some(Prompt::Create) } else { None }
    }

    /// prompt を空白区切りで分解し、未知の値があれば拒否する
    #[doc(alias = "parsePrompt")]
    pub fn parse_prompt(&self, raw: &PromptParam) -> Result<Set<Prompt>, PromptError> {
        split(raw.as_str(), " ", PromptToken).iter().fold(Ok::<Set<Prompt>, PromptError>(Set::new()), |acc, token| {
            match acc {
                Ok(found) => {
                    // session/prompt/unknown-value-rejected: 理解できない prompt の値は、無視せずエラーにする
                    match self.prompt_of_token(token) {
                        Some(value) => Ok(found.union(&Set::from([value]))),
                        None => Err(PromptError::UnknownValue),
                    }
                }
                Err(failure) => Err(failure),
            }
        })
    }

    /// none または create を他の値と併用していないか判定する
    #[doc(alias = "hasPromptConflict")]
    pub fn has_prompt_conflict(&self, prompts: &Set<Prompt>) -> bool {
        // session/prompt/none-alone: none を他の値と併用したらエラーにする
        (prompts.contains(&Prompt::None) && prompts.size() > Int::new(1))
            // session/prompt/create-alone: create を他の値と併用したらエラーにする
            || (prompts.contains(&Prompt::Create) && prompts.size() > Int::new(1))
    }

    /// max_age=0 を prompt=login と同じ扱いにした prompt の集合を返す
    #[doc(alias = "effectivePrompts")]
    pub fn effective_prompts(&self, prompts: &Set<Prompt>, max_age: Option<Duration>) -> Set<Prompt> {
        match max_age {
            Some(limit) => {
                // session/max-age/zero-is-login: max_age=0 を prompt=login と同じ扱いにする
                if limit.seconds() == Int::new(0) {
                    prompts.union(&Set::from([Prompt::Login]))
                } else {
                    prompts.clone()
                }
            }
            None => {
                // session/max-age/absent-keeps-prompts: max_age が無ければ、prompt を変えない
                prompts.clone()
            }
        }
    }

    /// id_token_hint のアカウントと異なるか判定する
    #[doc(alias = "hintMismatch")]
    pub fn hint_mismatch(&self, hint: &Option<AccountId>, account: &AccountId) -> bool {
        match hint {
            Some(hinted) => {
                // session/hint/subject-mismatch: id_token_hint の利用者と異なるアカウントには肯定応答を返さない
                hinted != account
            }
            None => {
                // session/hint/absent-no-mismatch: id_token_hint が無ければ、不一致としない
                false
            }
        }
    }

    /// 対象アカウントの候補を、選択済み、id_token_hint、ログイン済みの順に決める
    pub fn candidates(
        &self,
        hint: &Option<AccountId>,
        selected: &Option<AccountId>,
        logged_in: &Set<AccountId>,
    ) -> Set<AccountId> {
        // session/target/candidates-selected-first: 選択済みのアカウントがあれば、それだけを候補にする
        match selected {
            Some(chosen) => Set::from([chosen.clone()]),
            None => {
                // session/target/candidates-hint-before-logged-in: 選択済みが無ければ、id_token_hint のアカウントをログイン済みのアカウントより先に候補にする
                match hint {
                    Some(hinted) => Set::from([hinted.clone()]),
                    None => logged_in.clone(),
                }
            }
        }
    }

    /// 候補がちょうど1つのときだけ、そのアカウントを返す
    #[doc(alias = "soleCandidate")]
    pub fn sole_candidate(&self, pool: &Set<AccountId>) -> Option<AccountId> {
        // session/target/sole-candidate: 対象アカウントは、候補がちょうど1つのときだけ決まる
        if pool.size() == Int::new(1) {
            pool.iter().fold(None::<AccountId>, |_found, account| Some(account.clone()))
        } else {
            None
        }
    }

    /// ログイン済みのアカウントのうち、選んでも id_token_hint と矛盾しないものを返す
    #[doc(alias = "selectableAccounts")]
    pub fn selectable_accounts(&self, hint: &Option<AccountId>, logged_in: &Set<AccountId>) -> Set<AccountId> {
        match hint {
            Some(hinted) => {
                // session/target/selectable-hinted: id_token_hint があれば、そのアカウントがログイン済みのときに限り、それだけを選択できる
                if logged_in.contains(hinted) { Set::from([hinted.clone()]) } else { Set::new() }
            }
            None => {
                // session/target/selectable-without-hint: id_token_hint が無ければ、ログイン済みのすべてのアカウントを選択できる
                logged_in.clone()
            }
        }
    }

    /// prompt=create が未実施か判定する
    #[doc(alias = "needsCreate")]
    pub fn needs_create(&self, prompts: &Set<Prompt>, done: &Set<Operation>) -> bool {
        // session/prompt-create/pending: prompt=create のリクエスト内の登録が未実施なら、登録を求める
        prompts.contains(&Prompt::Create) && !done.contains(&Operation::Create)
    }

    /// アカウントの選択が必要か判定する
    #[doc(alias = "needsSelect")]
    pub fn needs_select(
        &self,
        prompts: &Set<Prompt>,
        done: &Set<Operation>,
        pool: &Set<AccountId>,
        selectable: &Set<AccountId>,
    ) -> bool {
        // session/prompt-select-account/pending: prompt=select_account のリクエスト内の選択が未実施で、選択できるアカウントがあるなら、選択を求める
        (prompts.contains(&Prompt::SelectAccount)
            && !done.contains(&Operation::SelectAccount)
            && selectable.size() > Int::new(0))
            // session/prompt-select-account/ambiguous-target: 候補が複数で対象が決まらないなら、prompt が無くても選択を求める
            || pool.size() > Int::new(1)
    }

    /// prompt=login のリクエスト内の認証が未実施か判定する
    #[doc(alias = "promptedLogin")]
    pub fn prompted_login(&self, prompts: &Set<Prompt>, done: &Set<Operation>) -> bool {
        // session/prompt-login/pending: prompt=login のリクエスト内の認証が未実施なら、認証済みでも再認証を求める
        prompts.contains(&Prompt::Login) && !done.contains(&Operation::Login)
    }

    /// 対象アカウントが操作したブラウザにログインしていないか判定する
    #[doc(alias = "sessionMissing")]
    pub fn session_missing(&self, target: &Option<AccountId>, logged_in: &Set<AccountId>) -> bool {
        match target {
            Some(account) => {
                // session/authentication/target-not-logged-in: 対象アカウントがログインしていなければ、認証を試みる
                !logged_in.contains(account)
            }
            None => {
                // session/authentication/undetermined-needs-login: 対象アカウントが決まらなければ、認証が必要とする
                true
            }
        }
    }

    /// アカウントの最後の認証からの経過時間が max_age を超えているか判定する
    #[doc(alias = "expiredAuth")]
    pub fn expired_auth(
        &self,
        account: &AccountId,
        session: &Map<AccountId, Int>,
        max_age: Option<Duration>,
        now: Int,
    ) -> bool {
        match max_age {
            Some(limit) => {
                // session/max-age/has-authentication: アカウントの最後の認証の記録がある
                if session.contains_key(account) {
                    // session/max-age/expired: 最後の認証からの経過時間が max_age を超えたら、再認証を試みる
                    (now - session[account]) > limit.seconds()
                } else {
                    false
                }
            }
            None => {
                // session/max-age/absent-not-expired: max_age が無ければ、期限切れとしない
                false
            }
        }
    }

    /// アカウントがこのリクエスト内で認証し、ブラウザのログインの認証時刻がその記録の時刻以上か判定する
    #[doc(alias = "authenticatedInRequest")]
    pub fn authenticated_in_request(
        &self,
        authenticated: &Option<Authentication>,
        account: &AccountId,
        session: &Map<AccountId, Int>,
    ) -> bool {
        match authenticated {
            Some(record) => {
                // session/max-age/request-login-recorded: このリクエスト内で認証した記録のアカウントが対象で、ブラウザにログインしている
                if record.account == *account && session.contains_key(account) {
                    // session/max-age/login-not-older: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻以上である
                    session[account] >= record.at
                } else {
                    false
                }
            }
            None => {
                // session/max-age/no-request-authentication: リクエスト内の認証の記録が無ければ、認証していないとする
                false
            }
        }
    }

    /// 最後の認証からの経過時間が max_age を超え、かつこのリクエスト内で認証していないか判定する
    #[doc(alias = "authStale")]
    pub fn auth_stale(
        &self,
        target: &Option<AccountId>,
        session: &Map<AccountId, Int>,
        max_age: Option<Duration>,
        now: Int,
        authenticated: &Option<Authentication>,
    ) -> bool {
        match target {
            Some(account) => {
                self.expired_auth(account, session, max_age, now)
                    && !self.authenticated_in_request(authenticated, account, session)
            }
            None => {
                // session/max-age/no-target-not-stale: 対象アカウントが決まらなければ、期限切れの判定をしない
                false
            }
        }
    }

    /// ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前か判定する
    #[doc(alias = "requestLoginOutdated")]
    pub fn request_login_outdated(
        &self,
        authenticated: &Option<Authentication>,
        target: &Option<AccountId>,
        session: &Map<AccountId, Int>,
    ) -> bool {
        match authenticated {
            Some(record) => {
                // session/login/request-record-of-target: このリクエスト内の認証の記録が対象アカウントのもので、ブラウザがそのアカウントにログインしている
                if *target == Some(record.account.clone()) && session.contains_key(&record.account) {
                    // session/login/older-than-request: ブラウザのログインの認証時刻が、このリクエスト内の認証の時刻より前なら、認証を求める
                    session[&record.account] < record.at
                } else {
                    false
                }
            }
            None => {
                // session/login/no-request-record-not-outdated: リクエスト内の認証の記録が無ければ、ログインが古いとしない
                false
            }
        }
    }

    /// 認証が必要か判定する
    #[doc(alias = "needsLogin")]
    pub fn needs_login(
        &self,
        prompts: &Set<Prompt>,
        pending: &PendingState,
        target: &Option<AccountId>,
        session: &Map<AccountId, Int>,
        max_age: Option<Duration>,
        now: Int,
    ) -> bool {
        self.prompted_login(prompts, &pending.done)
            || self.session_missing(target, &session.keys())
            || self.auth_stale(target, session, max_age, now, &pending.authenticated)
            || self.request_login_outdated(&pending.authenticated, target, session)
    }

    /// prompt=consent のリクエスト内の同意が未実施か判定する
    #[doc(alias = "consentPrompted")]
    pub fn consent_prompted(&self, prompts: &Set<Prompt>, done: &Set<Operation>) -> bool {
        // session/prompt-consent/pending: prompt=consent のリクエスト内の同意が未実施なら、同意を求める
        prompts.contains(&Prompt::Consent) && !done.contains(&Operation::Consent)
    }

    /// 求められた scope のうち、対象アカウントが、同じ出どころのクライアントに同意していないものがあるか判定する
    #[doc(alias = "consentMissing")]
    pub fn consent_missing(
        &self,
        consents: &Set<Consent>,
        target: &Option<AccountId>,
        client: &ClientId,
        source: RegistrationSource,
        scopes: &Set<Scope>,
    ) -> bool {
        match target {
            Some(account) => {
                // session/consent/missing: 求められた scope のどれかに、対象アカウント、クライアント、登録内容の出どころの組の同意が無ければ、prompt が無くても同意を求める
                !scopes.iter().all(|&scope| {
                    consents.contains(&Consent { account: account.clone(), client: client.clone(), source, scope })
                })
            }
            None => {
                // session/consent/undetermined-needs-consent: 対象アカウントが決まらなければ、同意が必要とする
                true
            }
        }
    }

    /// 同意が必要か判定する
    #[doc(alias = "needsConsent")]
    pub fn needs_consent(
        &self,
        prompts: &Set<Prompt>,
        done: &Set<Operation>,
        consents: &Set<Consent>,
        target: &Option<AccountId>,
        client: &ClientId,
        source: RegistrationSource,
        scopes: &Set<Scope>,
    ) -> bool {
        self.consent_prompted(prompts, done) || self.consent_missing(consents, target, client, source, scopes)
    }

    /// 次に必要な操作を、状態から導出する。順序は create、select_account、login、consent
    #[doc(alias = "nextOperation")]
    pub fn next_operation(&self, req: &AuthRequest, pending: &PendingState, ctx: &Context, now: Int) -> Decision {
        let prompts = self.effective_prompts(&req.prompts, req.max_age);
        let done = &pending.done;
        let logged_in = ctx.session.keys();
        let pool = self.candidates(&req.id_token_hint, &pending.selected, &logged_in);
        let target = self.sole_candidate(&pool);
        // session/operation-order/create: create を最初に判定する
        if self.needs_create(&prompts, done) {
            return Decision::NeedsOperation(Operation::Create);
        }
        // session/operation-order/select-account: create の次に select_account を判定する
        if self.needs_select(&prompts, done, &pool, &self.selectable_accounts(&req.id_token_hint, &logged_in)) {
            return Decision::NeedsOperation(Operation::SelectAccount);
        }
        // session/operation-order/login: select_account の次に login を判定する
        if self.needs_login(&prompts, pending, &target, &ctx.session, req.max_age, now) {
            return Decision::NeedsOperation(Operation::Login);
        }
        // session/operation-order/consent: login の次に consent を判定する
        if self.needs_consent(&prompts, done, &ctx.consents, &target, &req.client, req.source, &req.scopes) {
            return Decision::NeedsOperation(Operation::Consent);
        }
        // session/target/ready-or-login: 必要な操作が無く対象アカウントが決まっていれば準備完了とし、決まっていなければ認証を求める
        match &target {
            Some(account) => Decision::Ready(account.clone()),
            None => Decision::NeedsOperation(Operation::Login),
        }
    }

    /// prompt=none のときに、画面なしでは実行できない操作に対応するエラーコードを返す
    #[doc(alias = "errorFor")]
    pub fn error_for(&self, operation: Operation) -> RedirectError {
        // session/error-code/account-selection-required: prompt=none で選択が必要なときは account_selection_required を返す
        if operation == Operation::SelectAccount {
            return RedirectError::AccountSelectionRequired;
        }
        // session/error-code/login-required: prompt=none で認証が必要なときは login_required を返す
        if operation == Operation::Login {
            return RedirectError::LoginRequired;
        }
        // session/error-code/consent-required: prompt=none で同意が必要なときは consent_required を返す
        if operation == Operation::Consent { RedirectError::ConsentRequired } else { RedirectError::InvalidRequest }
    }

    /// アカウントの最後の認証時刻を返す。ログインしていなければ現在時刻を返す
    #[doc(alias = "authTimeOf")]
    pub fn auth_time_of(&self, session: &Map<AccountId, Int>, account: &AccountId, now: Int) -> Int {
        // session/auth-time/recorded: 最後の認証の時刻を認可コードに記録する
        if session.contains_key(account) { session[account] } else { now }
    }

    /// 必要な操作が残っていなければコードを発行し、prompt=none で操作が必要なら失敗にし、それ以外は操作待ちにする
    pub fn authorize(&self, req: &AuthRequest, pending: &PendingState, ctx: &Context, now: Int) -> Authorization {
        match self.next_operation(req, pending, ctx, now) {
            Decision::Ready(account) => {
                // session/authorize/grant-when-ready: 必要な操作が残っていなければ、コードを発行する
                Authorization::Granted(Code {
                    account: account.clone(),
                    client: req.client.clone(),
                    source: req.source,
                    redirect_uri: req.redirect_uri.clone(),
                    code_challenge: req.code_challenge.clone(),
                    nonce: req.nonce.clone(),
                    scopes: req.scopes.clone(),
                    auth_time: self.auth_time_of(&ctx.session, &account, now),
                    expires_at: now + self.config.code_lifetime.seconds(),
                    state: CodeState::Issued,
                })
            }
            Decision::NeedsOperation(operation) => {
                // session/prompt-none/no-waiting: prompt=none のときは画面を表示せず、操作が必要ならエラーで拒否する
                if req.prompts.contains(&Prompt::None) {
                    Authorization::Rejected(Failure::Redirected(self.error_for(operation)))
                } else {
                    Authorization::Waiting(pending.clone())
                }
            }
        }
    }

    /// 認可の開始の失敗を、利用者の操作なしにリダイレクトで返してよいか判定し、返してはならなければ、リダイレクトを伴わない失敗に変える。登録済みのクライアントの redirect_uri だけを、信頼する宛先とする
    #[doc(alias = "startFailureOf")]
    pub fn start_failure_of(&self, client: &ClientId, failure: &Failure) -> Failure {
        // session/start/failure-kept: リダイレクトを伴わない失敗は、理由を変えない
        match failure {
            Failure::Redirected(error) => {
                // session/start/trusted-destination: 開始の失敗をリダイレクトで返すのは、宛先が登録済みのクライアントの redirect_uri のときだけである
                if self.config.registered_clients.contains_key(client) {
                    Failure::Redirected(*error)
                } else {
                    Failure::NotRedirected(NoRedirectReason::UntrustedDestination)
                }
            }
            Failure::NotRedirected(reason) => Failure::NotRedirected(*reason),
        }
    }

    /// 認可リクエストを検証して開始する。宛先の誤りと、文書が無いか検証に失敗した場合は、リダイレクトを伴わない失敗にする。文書で登録するクライアントのリクエストは、ほかの理由の失敗でも、リダイレクトを伴わない失敗にする
    #[doc(alias = "startRequest")]
    pub fn start_request(
        &self,
        params: &StartParams,
        ctx: &Context,
        now: Int,
        code_id: &CodeId,
        binding: &RequestBindingId,
        settings: &OpSettings,
    ) -> Started {
        match self.registration_of(&params.client, &params.document) {
            Err(reason) => {
                // session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
                Started {
                    request: AuthRequest {
                        binding: binding.clone(),
                        client: params.client.clone(),
                        source: self.registration_source_of(&params.client),
                        redirect_uri: params.redirect_uri.clone(),
                        scopes: Set::new(),
                        prompts: Set::new(),
                        max_age: params.max_age,
                        id_token_hint: params.id_token_hint.clone(),
                        code_challenge: params.code_challenge.clone(),
                        nonce: params.nonce.clone(),
                        client_state: params.client_state.clone(),
                        expires_at: self.request_expiry_at(now),
                        state: RequestState::Failed(
                            self.start_failure_of(&params.client, &Failure::NotRedirected(reason)),
                        ),
                    },
                    code: None,
                }
            }
            Ok(registration) => match self.check_destination(&registration, &params.redirect_uri) {
                Some(reason) => {
                    // session/start/destination-rejected: 宛先が不正なリクエストは、リダイレクトを伴わない失敗にする
                    Started {
                        request: AuthRequest {
                            binding: binding.clone(),
                            client: params.client.clone(),
                            source: self.registration_source_of(&params.client),
                            redirect_uri: params.redirect_uri.clone(),
                            scopes: Set::new(),
                            prompts: Set::new(),
                            max_age: params.max_age,
                            id_token_hint: params.id_token_hint.clone(),
                            code_challenge: params.code_challenge.clone(),
                            nonce: params.nonce.clone(),
                            client_state: params.client_state.clone(),
                            expires_at: self.request_expiry_at(now),
                            state: RequestState::Failed(
                                self.start_failure_of(&params.client, &Failure::NotRedirected(reason)),
                            ),
                        },
                        code: None,
                    }
                }
                None => {
                    let granted = self.requested_scopes(&params.scope).filter(|&requested| {
                        // session/start/registered-scope: 認可リクエストの scope のうち、クライアントの登録内容に含まれる値だけを使い、ほかは除く
                        registration.scopes.contains(&requested)
                    });
                    match self.parameter_error(params, &granted) {
                        Some(error) => {
                            // session/start/parameter-rejected: 宛先が正しく、ほかのパラメーターを受け付けられなければ、そのエラーの失敗にする
                            Started {
                                request: AuthRequest {
                                    binding: binding.clone(),
                                    client: params.client.clone(),
                                    source: self.registration_source_of(&params.client),
                                    redirect_uri: params.redirect_uri.clone(),
                                    scopes: granted.clone(),
                                    prompts: Set::new(),
                                    max_age: params.max_age,
                                    id_token_hint: params.id_token_hint.clone(),
                                    code_challenge: params.code_challenge.clone(),
                                    nonce: params.nonce.clone(),
                                    client_state: params.client_state.clone(),
                                    expires_at: self.request_expiry_at(now),
                                    state: RequestState::Failed(
                                        self.start_failure_of(&params.client, &Failure::Redirected(error)),
                                    ),
                                },
                                code: None,
                            }
                        }
                        None => match self.parse_prompt(&params.prompt) {
                            Err(_) => {
                                // session/start/prompt-rejected: prompt を分解できなければ、invalid_request の失敗にする
                                Started {
                                    request: AuthRequest {
                                        binding: binding.clone(),
                                        client: params.client.clone(),
                                        source: self.registration_source_of(&params.client),
                                        redirect_uri: params.redirect_uri.clone(),
                                        scopes: granted.clone(),
                                        prompts: Set::new(),
                                        max_age: params.max_age,
                                        id_token_hint: params.id_token_hint.clone(),
                                        code_challenge: params.code_challenge.clone(),
                                        nonce: params.nonce.clone(),
                                        client_state: params.client_state.clone(),
                                        expires_at: self.request_expiry_at(now),
                                        state: RequestState::Failed(self.start_failure_of(
                                            &params.client,
                                            &Failure::Redirected(RedirectError::InvalidRequest),
                                        )),
                                    },
                                    code: None,
                                }
                            }
                            Ok(prompts) => {
                                if self.has_prompt_conflict(&prompts) {
                                    return Started {
                                        request: AuthRequest {
                                            binding: binding.clone(),
                                            client: params.client.clone(),
                                            source: self.registration_source_of(&params.client),
                                            redirect_uri: params.redirect_uri.clone(),
                                            scopes: granted.clone(),
                                            prompts: prompts.clone(),
                                            max_age: params.max_age,
                                            id_token_hint: params.id_token_hint.clone(),
                                            code_challenge: params.code_challenge.clone(),
                                            nonce: params.nonce.clone(),
                                            client_state: params.client_state.clone(),
                                            expires_at: self.request_expiry_at(now),
                                            state: RequestState::Failed(self.start_failure_of(
                                                &params.client,
                                                &Failure::Redirected(RedirectError::InvalidRequest),
                                            )),
                                        },
                                        code: None,
                                    };
                                }
                                // session/start/pkce-missing: PKCE が必須のクライアントのリクエストに code_challenge が無ければ、invalid_request の失敗にする
                                if params.code_challenge.is_none()
                                    && self.pkce_required(settings, &registration.authentication)
                                {
                                    return Started {
                                        request: AuthRequest {
                                            binding: binding.clone(),
                                            client: params.client.clone(),
                                            source: self.registration_source_of(&params.client),
                                            redirect_uri: params.redirect_uri.clone(),
                                            scopes: granted.clone(),
                                            prompts: prompts.clone(),
                                            max_age: params.max_age,
                                            id_token_hint: params.id_token_hint.clone(),
                                            code_challenge: params.code_challenge.clone(),
                                            nonce: params.nonce.clone(),
                                            client_state: params.client_state.clone(),
                                            expires_at: self.request_expiry_at(now),
                                            state: RequestState::Failed(self.start_failure_of(
                                                &params.client,
                                                &Failure::Redirected(RedirectError::InvalidRequest),
                                            )),
                                        },
                                        code: None,
                                    };
                                }
                                let base = AuthRequest {
                                    binding: binding.clone(),
                                    client: params.client.clone(),
                                    source: self.registration_source_of(&params.client),
                                    redirect_uri: params.redirect_uri.clone(),
                                    scopes: granted.clone(),
                                    prompts: prompts.clone(),
                                    max_age: params.max_age,
                                    id_token_hint: params.id_token_hint.clone(),
                                    code_challenge: params.code_challenge.clone(),
                                    nonce: params.nonce.clone(),
                                    client_state: params.client_state.clone(),
                                    expires_at: self.request_expiry_at(now),
                                    state: RequestState::Pending(INITIAL_PENDING.clone()),
                                };
                                // session/start/authorization-outcome: 認可の結果を、リクエストの状態に対応づける
                                match self.authorize(&base, &INITIAL_PENDING, ctx, now) {
                                    Authorization::Waiting(pending) => Started {
                                        request: AuthRequest { state: RequestState::Pending(pending), ..base.clone() },
                                        code: None,
                                    },
                                    Authorization::Granted(code) => Started {
                                        request: AuthRequest {
                                            state: RequestState::Issued(code_id.clone()),
                                            ..base.clone()
                                        },
                                        code: Some(code),
                                    },
                                    Authorization::Rejected(failure) => Started {
                                        request: AuthRequest {
                                            state: RequestState::Failed(
                                                self.start_failure_of(&params.client, &failure),
                                            ),
                                            ..base.clone()
                                        },
                                        code: None,
                                    },
                                }
                            }
                        },
                    }
                }
            },
        }
    }

    /// 提示した値が、リクエストの開始時に発行した Cookie のダイジェストと一致するか判定する
    #[doc(alias = "originMatches")]
    pub fn origin_matches(&self, presented: &Option<RequestBindingId>, req: &AuthRequest) -> bool {
        // session/request/same-browser: 操作は、リクエストの開始時に発行した Cookie の値を示すブラウザからだけ受け付ける
        *presented == Some(req.binding.clone())
    }

    /// 認可リクエストが期限内か判定する
    #[doc(alias = "requestFresh")]
    pub fn request_fresh(&self, req: &AuthRequest, now: Int) -> bool {
        // session/request/not-expired: 認可リクエストは、現在時刻が期限より前の間だけ続けられる
        now < req.expires_at
    }

    /// 操作を受け付けられるか判定する。リクエストの Cookie の値が一致し、期限内の操作待ちで、クライアントが開始時の出どころのまま有効で、次に必要な操作と一致するときだけ受け付ける
    #[doc(alias = "acceptOperation")]
    pub fn accept_operation(
        &self,
        req: &AuthRequest,
        presented: &Option<RequestBindingId>,
        ctx: &Context,
        now: Int,
        operation: Operation,
    ) -> Result<PendingState, Refusal> {
        if !self.origin_matches(presented, req) {
            return Err(Refusal::WrongBrowser);
        }
        if !self.request_fresh(req, now) {
            return Err(Refusal::NotPending);
        }
        if !self.registration_still_valid(req) {
            return Err(Refusal::NotPending);
        }
        // session/operation/pending-only: 操作は、操作待ちのリクエストだけが受け付ける
        match &req.state {
            RequestState::Pending(pending) => match self.next_operation(req, pending, ctx, now) {
                Decision::NeedsOperation(following) => {
                    // session/operation/next-only: 次に必要な操作と一致する操作だけを受け付ける
                    if following == operation { Ok(pending.clone()) } else { Err(Refusal::NotNextOperation) }
                }
                Decision::Ready(_) => {
                    // session/operation/none-when-ready: 必要な操作が残っていなければ、操作を受け付けない
                    Err(Refusal::NotNextOperation)
                }
            },
            RequestState::Issued(_) => Err(Refusal::NotPending),
            RequestState::Failed(_) => Err(Refusal::NotPending),
        }
    }

    /// 操作の結果を反映する。id_token_hint と異なるアカウントなら login_required で失敗にする
    pub fn settle(
        &self,
        req: &AuthRequest,
        ctx: &Context,
        account: &AccountId,
        done: &Set<Operation>,
        authenticated: &Option<Authentication>,
    ) -> Advance {
        Advance {
            context: ctx.clone(),
            request: AuthRequest {
                state: if self.hint_mismatch(&req.id_token_hint, account) {
                    RequestState::Failed(Failure::Redirected(RedirectError::LoginRequired))
                } else {
                    RequestState::Pending(PendingState {
                        selected: Some(account.clone()),
                        done: done.clone(),
                        authenticated: authenticated.clone(),
                    })
                },
                ..req.clone()
            },
        }
    }

    /// 認証の記録のうち、指定したアカウントのものだけを残す
    #[doc(alias = "authenticationFor")]
    pub fn authentication_for(
        &self,
        authenticated: &Option<Authentication>,
        account: &AccountId,
    ) -> Option<Authentication> {
        match authenticated {
            Some(record) => {
                // session/max-age/record-of-account: リクエスト内の認証の記録は、対象アカウントのものだけを残す
                if record.account == *account { Some(record.clone()) } else { None }
            }
            None => None,
        }
    }

    /// ログイン済みのアカウントを選択する。別のアカウントを選び直したら、以前の認証の記録を残さない
    #[doc(alias = "selectAccount")]
    pub fn select_account(
        &self,
        req: &AuthRequest,
        presented: &Option<RequestBindingId>,
        account: &AccountId,
        ctx: &Context,
        now: Int,
    ) -> Result<Advance, Refusal> {
        match self.accept_operation(req, presented, ctx, now, Operation::SelectAccount) {
            Err(refusal) => Err(refusal),
            Ok(pending) => {
                // session/select-account/logged-in: 選択できるのは、操作したブラウザにログイン済みのアカウントだけである
                if ctx.session.contains_key(account) {
                    Ok(self.settle(
                        req,
                        ctx,
                        account,
                        &pending.done.union(&Set::from([Operation::SelectAccount])),
                        &self.authentication_for(&pending.authenticated, account),
                    ))
                } else {
                    Err(Refusal::NotLoggedIn)
                }
            }
        }
    }

    /// リクエスト内で再認証する。選択済みのアカウントがあればそのアカウントだけが認証できる。認証したアカウントと時刻を記録する
    #[doc(alias = "loginAccount")]
    pub fn login_account(
        &self,
        req: &AuthRequest,
        presented: &Option<RequestBindingId>,
        account: &AccountId,
        ctx: &Context,
        now: Int,
    ) -> Result<Advance, Refusal> {
        match self.accept_operation(req, presented, ctx, now, Operation::Login) {
            Err(refusal) => Err(refusal),
            Ok(pending) => {
                // session/login/known-account: 登録済みのアカウントだけが認証できる
                if !ctx.accounts.contains(account) {
                    return Err(Refusal::UnknownAccount);
                }
                match &pending.selected {
                    Some(chosen) => {
                        // session/login/selected-account: 選択済みのアカウントがあれば、そのアカウントだけが認証できる
                        if chosen != account {
                            Err(Refusal::AccountMismatch)
                        } else {
                            Ok(self.settle(
                                req,
                                &Context { session: ctx.session.put(account.clone(), now), ..ctx.clone() },
                                account,
                                &Set::union_all([
                                    pending.done,
                                    Set::from([Operation::Login]),
                                    match &pending.selected {
                                        Some(_) => Set::new(),
                                        None => {
                                            // session/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
                                            Set::from([Operation::SelectAccount])
                                        }
                                    },
                                ]),
                                &Some(Authentication { account: account.clone(), at: now }),
                            ))
                        }
                    }
                    None => {
                        // session/login/no-selection-any-account: 選択済みのアカウントが無ければ、登録済みのどのアカウントも認証できる
                        Ok(self.settle(
                            req,
                            &Context { session: ctx.session.put(account.clone(), now), ..ctx.clone() },
                            account,
                            &Set::union_all([
                                pending.done,
                                Set::from([Operation::Login]),
                                match &pending.selected {
                                    Some(_) => Set::new(),
                                    None => {
                                        // session/login/selects-account: 選択済みのアカウントが無いままログインしたら、選択も済んだものとする
                                        Set::from([Operation::SelectAccount])
                                    }
                                },
                            ]),
                            &Some(Authentication { account: account.clone(), at: now }),
                        ))
                    }
                }
            }
        }
    }

    /// 対象アカウントが、クライアントが求めた scope のすべてに、このリクエスト内で同意する。account には、同意画面に表示したアカウントを渡す
    #[doc(alias = "giveConsent")]
    pub fn give_consent(
        &self,
        req: &AuthRequest,
        presented: &Option<RequestBindingId>,
        account: &AccountId,
        ctx: &Context,
        now: Int,
    ) -> Result<Advance, Refusal> {
        match self.accept_operation(req, presented, ctx, now, Operation::Consent) {
            Err(refusal) => Err(refusal),
            Ok(pending) => {
                // session/consent/target-required: 対象アカウントが決まらないうちは、同意を受け付けない
                match self.sole_candidate(&self.candidates(&req.id_token_hint, &pending.selected, &ctx.session.keys()))
                {
                    Some(target) => {
                        // session/consent/displayed-account: 同意画面に表示したアカウントが、現在の対象アカウントと異なれば、同意を受け付けない
                        if target != *account {
                            Err(Refusal::AccountMismatch)
                        } else {
                            Ok(self.settle(
                                req,
                                &Context {
                                    consents: ctx.consents.union(&req.scopes.map(|&scope| Consent {
                                        account: target.clone(),
                                        client: req.client.clone(),
                                        source: req.source,
                                        scope,
                                    })),
                                    ..ctx.clone()
                                },
                                &target,
                                &pending.done.union(&Set::from([Operation::Consent])),
                                &pending.authenticated,
                            ))
                        }
                    }
                    None => Err(Refusal::NotNextOperation),
                }
            }
        }
    }

    /// アカウントを新規登録し、そのアカウントでログインした状態にする。登録は認証を兼ね、ログインと同じ認証の記録を残す
    #[doc(alias = "registerAccount")]
    pub fn register_account(
        &self,
        req: &AuthRequest,
        presented: &Option<RequestBindingId>,
        account: &AccountId,
        ctx: &Context,
        now: Int,
    ) -> Result<Advance, Refusal> {
        match self.accept_operation(req, presented, ctx, now, Operation::Create) {
            Err(refusal) => Err(refusal),
            Ok(pending) => {
                // session/registration/new-account: 登録済みのアカウントは再登録しない
                if ctx.accounts.contains(account) {
                    Err(Refusal::AlreadyRegistered)
                } else {
                    Ok(self.settle(
                        req,
                        &Context {
                            accounts: ctx.accounts.union(&Set::from([account.clone()])),
                            session: ctx.session.put(account.clone(), now),
                            ..ctx.clone()
                        },
                        account,
                        &pending.done.union(&Set::from([Operation::Create, Operation::Login])),
                        &Some(Authentication { account: account.clone(), at: now }),
                    ))
                }
            }
        }
    }

    /// 利用者が期限内のリクエストの操作を取り消す。access_denied で失敗にする
    #[doc(alias = "cancelRequest")]
    pub fn cancel_request(
        &self,
        req: &AuthRequest,
        presented: &Option<RequestBindingId>,
        now: Int,
    ) -> Result<AuthRequest, Refusal> {
        if !self.origin_matches(presented, req) {
            return Err(Refusal::WrongBrowser);
        }
        if !self.request_fresh(req, now) {
            return Err(Refusal::NotPending);
        }
        if !self.registration_still_valid(req) {
            return Err(Refusal::NotPending);
        }
        // session/cancel/pending-only: 取り消せるのは、操作待ちのリクエストだけである
        match &req.state {
            RequestState::Pending(_) => {
                // session/cancel/access-denied: 利用者が取り消したら、access_denied で失敗にする
                Ok(AuthRequest {
                    state: RequestState::Failed(Failure::Redirected(RedirectError::AccessDenied)),
                    ..req.clone()
                })
            }
            RequestState::Issued(_) => Err(Refusal::NotPending),
            RequestState::Failed(_) => Err(Refusal::NotPending),
        }
    }

    /// 必要な操作が済んだ期限内のリクエストにコードを発行する。ログアウトや認証の期限切れで操作が必要ならコードを発行しない
    #[doc(alias = "completeRequest")]
    pub fn complete_request(
        &self,
        req: &AuthRequest,
        presented: &Option<RequestBindingId>,
        ctx: &Context,
        now: Int,
        code_id: &CodeId,
    ) -> Result<Started, Refusal> {
        if !self.origin_matches(presented, req) {
            return Err(Refusal::WrongBrowser);
        }
        if !self.request_fresh(req, now) {
            return Err(Refusal::NotPending);
        }
        if !self.registration_still_valid(req) {
            return Err(Refusal::NotPending);
        }
        // session/complete/pending-only: 発行を完了できるのは、操作待ちのリクエストだけである
        match &req.state {
            RequestState::Pending(pending) => {
                // session/complete/grant-only-when-ready: 必要な操作が残っていなければコードを発行し、残っていれば発行しない
                match self.authorize(req, pending, ctx, now) {
                    Authorization::Granted(code) => Ok(Started {
                        request: AuthRequest { state: RequestState::Issued(code_id.clone()), ..req.clone() },
                        code: Some(code),
                    }),
                    Authorization::Waiting(_) => Err(Refusal::NotNextOperation),
                    Authorization::Rejected(_) => Err(Refusal::NotNextOperation),
                }
            }
            RequestState::Issued(_) => Err(Refusal::NotPending),
            RequestState::Failed(_) => Err(Refusal::NotPending),
        }
    }

    /// ブラウザのログインセッションからアカウントを外す
    #[doc(alias = "logoutAccount")]
    pub fn logout_account(&self, session: &Map<AccountId, Int>, account: &AccountId) -> Map<AccountId, Int> {
        session.keys().exclude(&Set::from([account.clone()])).to_map(|kept| session[kept])
    }

    /// ログインと新規登録で、ログイン状態の Cookie の値を替えられるか判定する。移し先が今の値と異なり、sessions に移し先のキーが無いときだけ替えられる。空になった値はキーが残るため、移し先にできない
    pub fn renewable(
        &self,
        current: &BrowserId,
        renewed: &BrowserId,
        sessions: &Map<BrowserId, Map<AccountId, Int>>,
    ) -> bool {
        // session/login-cookie/renewed-value: 替えた後の値は、今の値と異なる
        renewed != current
            // session/login-cookie/unused-value: 替えた後の値は、ログイン状態のキーが無い値である
            && !sessions.contains_key(renewed)
    }

    /// ログイン状態を、今の値から新しい値に移す。新しい値は session を持ち、今の値は空になる。今の値のキーは、使用済みの値と分かるように残す
    #[doc(alias = "renewSessions")]
    pub fn renew_sessions(
        &self,
        sessions: &Map<BrowserId, Map<AccountId, Int>>,
        current: &BrowserId,
        renewed: &BrowserId,
        session: &Map<AccountId, Int>,
    ) -> Map<BrowserId, Map<AccountId, Int>> {
        sessions.put(current.clone(), Map::new()).put(renewed.clone(), session.clone())
    }

    /// コードが使用済みか、状態から読み取る
    #[doc(alias = "isUsed")]
    pub fn is_used(&self, code: &Code) -> bool {
        // session/code/used-state: 認可コードの使用済みは、コードの状態から読み取る
        match &code.state {
            CodeState::Issued => false,
            CodeState::Used(_) => true,
        }
    }

    /// 使用済みコードの再提示か判定する
    #[doc(alias = "replayDetected")]
    pub fn replay_detected(&self, code: &Code) -> bool {
        // session/code/replay-denied: 使用済みの認可コードの再提示を拒否する
        self.is_used(code)
    }

    /// 交換の client_id がコードに束縛した値と一致するか判定する
    #[doc(alias = "clientMatches")]
    pub fn client_matches(&self, code: &Code, client: &ClientId) -> bool {
        // session/exchange/client-id-match: 交換の client_id は、コードの発行先の値と一致する
        code.client == *client
    }

    /// 交換の redirect_uri がコードに束縛した値と完全一致するか判定する
    #[doc(alias = "redirectMatches")]
    pub fn redirect_matches(&self, code: &Code, uri: &RedirectUri) -> bool {
        // session/exchange/redirect-uri-match: 交換の redirect_uri は、認可リクエストの値と一致する
        self.uri_exact_match(&code.redirect_uri, uri)
    }

    /// code_verifier の有無と、計算した S256 の code_challenge が、コードに束縛した値と一致するか判定する
    #[doc(alias = "verifierMatches")]
    pub fn verifier_matches(&self, code: &Code, verifier: &Option<CodeVerifier>) -> bool {
        match &code.code_challenge {
            Some(challenge) => {
                // session/exchange/verifier-match: code_verifier が無いか、計算した code_challenge が保持した値と一致しなければ invalid_grant を返す
                match verifier {
                    Some(presented) => self.s256_challenge(presented) == *challenge,
                    None => false,
                }
            }
            None => {
                // session/exchange/no-pkce-downgrade: code_challenge の無い認可リクエストで発行したコードは、code_verifier を付けた交換を拒否する
                verifier.is_none()
            }
        }
    }

    /// 認可コードの出どころが、発行先のクライアントの今の出どころと一致するか判定する
    #[doc(alias = "codeSourceMatches")]
    pub fn code_source_matches(&self, code: &Code) -> bool {
        // session/exchange/registration-source: 認可コードの出どころがクライアントの今の出どころと異なれば、交換を拒否する
        code.source == self.registration_source_of(&code.client)
    }

    /// コードが有効期限内か判定する
    #[doc(alias = "notExpired")]
    pub fn not_expired(&self, code: &Code, now: Int) -> bool {
        // session/exchange/not-expired: 有効期限を過ぎた認可コードは交換できない
        now < code.expires_at
    }

    /// クライアントを認証し、コードの発行先と照合してから、コードを交換する。束縛した値がすべて一致したときだけ成功し、発行先のクライアントによる使用済みコードの再提示は拒否する
    #[doc(alias = "exchangeCode")]
    pub fn exchange_code(
        &self,
        code: &Code,
        input: &ExchangeInput,
        now: Int,
        token_id: &TokenId,
        code_id: &CodeId,
    ) -> Result<Granted, ExchangeError> {
        // session/exchange/client-authenticated: 認可コードを調べる前にクライアントを認証し、失敗したら invalid_client を返す
        if self.client_authenticated(&input.client, &input.credentials) {
            // session/exchange/issued-client-before-replay: 使用済みかを調べる前に、コードの発行先のクライアントと出どころを確認し、どちらかが異なれば invalid_grant を返してコードもトークンも変えない
            if self.client_matches(code, &input.client) && self.code_source_matches(code) {
                if self.replay_detected(code) {
                    return Err(ExchangeError::CodeReplayed);
                }
                if self.redirect_matches(code, &input.redirect_uri)
                    && self.verifier_matches(code, &input.verifier)
                    && self.not_expired(code, now)
                {
                    Ok(Granted {
                        code: Code { state: CodeState::Used(token_id.clone()), ..code.clone() },
                        token: Token {
                            code: code_id.clone(),
                            account: code.account.clone(),
                            client: code.client.clone(),
                            scopes: code.scopes.clone(),
                            expires_at: now + self.config.access_token_lifetime.seconds(),
                            id_token: self.id_token_claims_of(code, now),
                            state: TokenState::Active,
                        },
                    })
                } else {
                    Err(ExchangeError::InvalidGrant)
                }
            } else {
                Err(ExchangeError::InvalidGrant)
            }
        } else {
            Err(ExchangeError::InvalidClient)
        }
    }

    /// コードから発行したトークンを失効させる
    #[doc(alias = "revokeTokensOf")]
    pub fn revoke_tokens_of(&self, tokens: &Map<TokenId, Token>, code: &Code) -> Map<TokenId, Token> {
        match &code.state {
            CodeState::Issued => {
                // session/code/no-token-before-use: 使用済みでないコードから発行したトークンは無い
                tokens.clone()
            }
            CodeState::Used(token_id) => {
                // session/code/revoke-tokens: 再提示されたコードから発行したトークンを失効させる
                if tokens.contains_key(token_id) {
                    tokens.put(token_id.clone(), Token { state: TokenState::Revoked, ..tokens[token_id].clone() })
                } else {
                    tokens.clone()
                }
            }
        }
    }

    /// 設定で渡すエンドポイントが、互いに異なる https の URL で、クエリもフラグメントも userinfo も含まないか判定する
    #[doc(alias = "endpointsAllowed")]
    pub fn endpoints_allowed(&self, given: &Endpoints) -> bool {
        // session/config/endpoints: エンドポイントは互いに異なる https の URL で、クエリもフラグメントも userinfo も含まない
        self.plain_https_uri(&given.authorization)
            && self.plain_https_uri(&given.token)
            && self.plain_https_uri(&given.user_info)
            && self.plain_https_uri(&given.jwks)
            && given.authorization != given.token
            && given.authorization != given.user_info
            && given.authorization != given.jwks
            && given.token != given.user_info
            && given.token != given.jwks
            && given.user_info != given.jwks
    }

    /// リダイレクトで返すエラーを、error パラメーターの値にする
    #[doc(alias = "errorCodeOf")]
    pub fn error_code_of(&self, error: RedirectError) -> ErrorCode {
        // session/http/authorization-error-code: 認可応答の error は、規格が定める1つのコードとする
        match error {
            RedirectError::InvalidRequest => literal(ErrorCode::parse("invalid_request")),
            RedirectError::LoginRequired => literal(ErrorCode::parse("login_required")),
            RedirectError::AccountSelectionRequired => literal(ErrorCode::parse("account_selection_required")),
            RedirectError::ConsentRequired => literal(ErrorCode::parse("consent_required")),
            RedirectError::AccessDenied => literal(ErrorCode::parse("access_denied")),
            RedirectError::UnsupportedResponseType => literal(ErrorCode::parse("unsupported_response_type")),
            RedirectError::InvalidScope => literal(ErrorCode::parse("invalid_scope")),
            RedirectError::RequestNotSupported => literal(ErrorCode::parse("request_not_supported")),
            RedirectError::RequestUriNotSupported => literal(ErrorCode::parse("request_uri_not_supported")),
        }
    }

    /// 認可リクエストの state を、変えずに応答の state とする
    #[doc(alias = "echoedState")]
    pub fn echoed_state(&self, req: &AuthRequest) -> Option<ClientState> {
        match &req.client_state {
            Some(value) => {
                // session/http/state-echo: 認可リクエストに state があれば、同じ値を応答に含める
                Some(value.clone())
            }
            None => None,
        }
    }

    /// 認可の結果を、検証した宛先へのリダイレクトにする
    #[doc(alias = "redirectOf")]
    pub fn redirect_of(&self, req: &AuthRequest, result: &AuthorizationResult) -> AuthorizationRedirect {
        AuthorizationRedirect {
            status: *REDIRECT_STATUS,
            destination: req.redirect_uri.clone(),
            result: result.clone(),
            client_state: self.echoed_state(req),
            issuer: self.config.issuer.clone(),
        }
    }

    /// 宛先を信頼できない認可リクエストへの、リダイレクトを伴わない応答を作る
    #[doc(alias = "errorPage")]
    pub fn error_page(&self, reason: PageReason) -> ErrorPage {
        ErrorPage { status: *BAD_REQUEST_STATUS, reason }
    }

    /// リダイレクトできない失敗の理由を、画面に示す理由にする
    #[doc(alias = "pageReasonOf")]
    pub fn page_reason_of(&self, reason: NoRedirectReason) -> PageReason {
        // session/http/page-reason: リダイレクトできない失敗の理由を、そのまま画面に示す
        match reason {
            NoRedirectReason::UnknownClient => PageReason::UnknownClient,
            NoRedirectReason::MismatchedRedirectUri => PageReason::MismatchedRedirectUri,
            NoRedirectReason::ClientDocumentUnavailable => PageReason::ClientDocumentUnavailable,
            NoRedirectReason::ClientDocumentRejected => PageReason::ClientDocumentRejected,
            NoRedirectReason::UntrustedDestination => PageReason::UntrustedDestination,
        }
    }

    /// 認可リクエストの client_id と redirect_uri を、宛先の候補として読み取る。この規則は、候補を登録値と照合しない。外側の層は、開始の操作が応答に含めた宛先だけにリダイレクトし、候補にはリダイレクトしない。外側の層は、値の無いパラメーターを先に除いてから、同じ名前のパラメーターの数を数える。外側の層は、値が無いか、2つ以上あるか、形式に合わなければ、None を渡す
    #[doc(alias = "readDestination")]
    pub fn read_destination(
        &self,
        client: &Option<ClientId>,
        redirect_uri: &Option<RedirectUri>,
    ) -> Result<UnverifiedDestination, PageReason> {
        // session/destination/unreadable-client: client_id を1つの値として読み取れなければ、UnknownClient の画面にする
        match client {
            Some(client_id) => {
                // session/destination/unreadable-redirect-uri: client_id を読み取れて redirect_uri を1つの値として読み取れなければ、MismatchedRedirectUri の画面にする
                match redirect_uri {
                    Some(uri) => Ok(UnverifiedDestination { client: client_id.clone(), redirect_uri: uri.clone() }),
                    None => Err(PageReason::MismatchedRedirectUri),
                }
            }
            None => Err(PageReason::UnknownClient),
        }
    }

    /// トークンリクエストが、Authorization ヘッダーと本文の認証情報の両方か、本文の2つの方法で認証を試みたか判定する。読み取れない値と、対応しない方法の認証情報も、認証の試みに数える
    #[doc(alias = "usesTwoMethods")]
    pub fn uses_two_methods(&self, params: &TokenParams) -> bool {
        // session/token-request/two-methods: Authorization ヘッダーでの認証の試みと本文での認証の試みの両方があるか、本文に client_secret と対応しない方法の認証情報の両方があれば、2つの認証の方法の併用とする
        match &params.header {
            HeaderCredentials::NoHeader => matches!(params.body_secret, BodySecret::CombinedCredentials),
            HeaderCredentials::UnusableHeader => match &params.body_secret {
                BodySecret::NoSecret => false,
                BodySecret::UnreadableSecret => true,
                BodySecret::ReadableSecret(_) => true,
                BodySecret::UnsupportedCredentials => true,
                BodySecret::CombinedCredentials => true,
            },
            HeaderCredentials::BasicHeader(_) => match &params.body_secret {
                BodySecret::NoSecret => false,
                BodySecret::UnreadableSecret => true,
                BodySecret::ReadableSecret(_) => true,
                BodySecret::UnsupportedCredentials => true,
                BodySecret::CombinedCredentials => true,
            },
        }
    }

    /// Authorization ヘッダーの Basic の client_id と、本文の client_id が、両方あって異なるか判定する
    #[doc(alias = "clientIdsDiffer")]
    pub fn client_ids_differ(&self, params: &TokenParams) -> bool {
        // session/token-request/client-id-mismatch: Authorization ヘッダーの Basic の client_id と本文の client_id が両方あって異なれば、食い違いとする
        match &params.header {
            HeaderCredentials::NoHeader => false,
            HeaderCredentials::UnusableHeader => false,
            HeaderCredentials::BasicHeader(basic) => match &params.client {
                Some(named) => *named != basic.client,
                None => false,
            },
        }
    }

    /// トークンリクエストから、認証するクライアントと認証情報を1組にして取り出す。Authorization ヘッダーか本文の client_secret を読み取れない場合、対応しない方法の認証情報がある場合、2つの方法を併用した場合、client_id が無い場合は、None を渡す
    #[doc(alias = "presentedClientOf")]
    pub fn presented_client_of(&self, params: &TokenParams) -> Option<PresentedClient> {
        // session/token-request/presented-header: Authorization ヘッダーを読み取れなければ、本文の内容によらず、認証するクライアントを取り出さない
        match &params.header {
            HeaderCredentials::NoHeader => match &params.client {
                Some(named) => {
                    // session/token-request/presented-body: Authorization ヘッダーが無ければ、本文の client_secret を認証情報にする。client_secret を読み取れないか、対応しない方法の認証情報があれば、認証するクライアントを取り出さない
                    match &params.body_secret {
                        BodySecret::NoSecret => Some(PresentedClient {
                            client: named.clone(),
                            credentials: ClientCredentials::NoCredentials,
                        }),
                        BodySecret::UnreadableSecret => None,
                        BodySecret::ReadableSecret(sent) => Some(PresentedClient {
                            client: named.clone(),
                            credentials: ClientCredentials::PostCredentials(sent.clone()),
                        }),
                        BodySecret::UnsupportedCredentials => None,
                        BodySecret::CombinedCredentials => None,
                    }
                }
                None => None,
            },
            HeaderCredentials::UnusableHeader => None,
            HeaderCredentials::BasicHeader(basic) => {
                // session/token-request/presented-basic: Basic の client_id と client_secret は、本文に認証情報が無い場合だけ認証に使う
                match &params.body_secret {
                    BodySecret::NoSecret => Some(PresentedClient {
                        client: basic.client.clone(),
                        credentials: ClientCredentials::BasicCredentials(basic.secret.clone()),
                    }),
                    BodySecret::UnreadableSecret => None,
                    BodySecret::ReadableSecret(_) => None,
                    BodySecret::UnsupportedCredentials => None,
                    BodySecret::CombinedCredentials => None,
                }
            }
        }
    }

    /// トークンリクエストのパラメーターとクライアントの認証を確かめ、コードの交換の入力にする。外側の層は、値の無いパラメーターを先に除き、client には本文の client_id だけを渡す。外側の層は、header には、Authorization ヘッダーが無ければ NoHeader を、Basic の client_id と client_secret を読み取れれば BasicHeader を渡し、値が無いか、Basic 以外の方式か、復号できないか、client_id か client_secret が形式に合わなければ UnusableHeader を渡す。外側の層は、方式の名前の大文字と小文字を区別しない。外側の層は、bodySecret には、本文の client_secret が無ければ NoSecret を、形式に合えば ReadableSecret を、形式に合わなければ UnreadableSecret を渡す。外側の層は、本文に client_assertion か client_assertion_type があれば、値を検証せずに UnsupportedCredentials を渡し、client_secret もあれば CombinedCredentials を渡す。外側の層は、対応しない方法の認証情報を、認証情報が無いものとして渡さない。外側の層は、Authorization ヘッダーが2つ以上あるか、同じ名前のパラメーターが2つ以上あるか、本文の client_id、grant_type、code、redirect_uri、code_verifier のどれかが形式に合わなければ、malformed を true にする。外側の層は、形式に合わない値を、値が無いものとして渡さない
    #[doc(alias = "checkTokenRequest")]
    pub fn check_token_request(&self, params: &TokenParams) -> Result<TokenRequest, TokenError> {
        // session/token-request/malformed: 形式の誤り、パラメーターの重複、2つの認証の方法の併用、ヘッダーと本文の client_id の食い違いは、invalid_request の失敗にする
        if params.malformed
            || params.grant_type.as_str() == ""
            || self.uses_two_methods(params)
            || self.client_ids_differ(params)
        {
            return Err(TokenError::InvalidRequest);
        }
        // session/token-request/grant-type: 対応しない grant_type は、unsupported_grant_type の失敗にする
        if SUPPORTED_GRANT_TYPES.contains(&params.grant_type) {
            match self.presented_client_of(params) {
                Some(presented) => {
                    // session/token-request/client-authenticated: クライアントを認証できなければ、code を調べる前に invalid_client の失敗にする
                    if self.client_authenticated(&presented.client, &presented.credentials) {
                        // session/token-request/code-missing: code が無ければ、invalid_request の失敗にする
                        match &params.code {
                            Some(code) => {
                                // session/token-request/redirect-uri-missing: redirect_uri が無ければ、invalid_request の失敗にする
                                match &params.redirect_uri {
                                    Some(uri) => Ok(TokenRequest {
                                        code: self.code_id_of(code),
                                        input: ExchangeInput {
                                            client: presented.client.clone(),
                                            credentials: presented.credentials.clone(),
                                            redirect_uri: uri.clone(),
                                            verifier: params.verifier.clone(),
                                        },
                                    }),
                                    None => Err(TokenError::InvalidRequest),
                                }
                            }
                            None => Err(TokenError::InvalidRequest),
                        }
                    } else {
                        Err(TokenError::InvalidClient)
                    }
                }
                None => {
                    // session/token-request/client-missing: 認証情報を読み取れないか、クライアントを特定できなければ、invalid_client の失敗にする
                    Err(TokenError::InvalidClient)
                }
            }
        } else {
            Err(TokenError::UnsupportedGrantType)
        }
    }

    /// コードの交換の失敗を、トークンエンドポイントのエラーにする。該当するコードが無ければ None を渡す
    #[doc(alias = "tokenErrorOf")]
    pub fn token_error_of(&self, failure: Option<ExchangeError>) -> TokenError {
        match failure {
            Some(reason) => {
                // session/http/exchange-error: 認証の失敗は invalid_client とし、無効なコードと使用済みのコードは区別せず invalid_grant とする
                match reason {
                    ExchangeError::InvalidClient => TokenError::InvalidClient,
                    ExchangeError::InvalidGrant => TokenError::InvalidGrant,
                    ExchangeError::CodeReplayed => TokenError::InvalidGrant,
                }
            }
            None => {
                // session/http/unknown-code: 存在しないコードは、無効なコードと同じ invalid_grant とする
                TokenError::InvalidGrant
            }
        }
    }

    /// トークンエンドポイントのエラーを、状態コードとヘッダーを持つ応答にする
    #[doc(alias = "tokenErrorResponse")]
    pub fn token_error_response(&self, error: TokenError) -> TokenErrorResponse {
        // session/http/token-error: トークンエンドポイントのエラーは HTTP 400 とし、invalid_client だけを HTTP 401 と WWW-Authenticate で返す
        match error {
            TokenError::InvalidRequest => TokenErrorResponse {
                status: *BAD_REQUEST_STATUS,
                error: literal(ErrorCode::parse("invalid_request")),
                challenge: None,
                cache_control: NO_STORE.clone(),
                pragma: NO_CACHE.clone(),
            },
            TokenError::InvalidClient => TokenErrorResponse {
                status: *UNAUTHORIZED_STATUS,
                error: literal(ErrorCode::parse("invalid_client")),
                challenge: Some(CLIENT_CHALLENGE.clone()),
                cache_control: NO_STORE.clone(),
                pragma: NO_CACHE.clone(),
            },
            TokenError::InvalidGrant => TokenErrorResponse {
                status: *BAD_REQUEST_STATUS,
                error: literal(ErrorCode::parse("invalid_grant")),
                challenge: None,
                cache_control: NO_STORE.clone(),
                pragma: NO_CACHE.clone(),
            },
            TokenError::UnsupportedGrantType => TokenErrorResponse {
                status: *BAD_REQUEST_STATUS,
                error: literal(ErrorCode::parse("unsupported_grant_type")),
                challenge: None,
                cache_control: NO_STORE.clone(),
                pragma: NO_CACHE.clone(),
            },
        }
    }

    /// 成功したトークン応答のうち、ID Token の署名を除く部分を作る
    #[doc(alias = "tokenResponse")]
    pub fn token_response(&self, access_token: &AccessToken, token: &Token, now: Int) -> TokenResponse {
        TokenResponse {
            status: *SUCCESS_STATUS,
            access_token: access_token.clone(),
            token_type: BEARER.clone(),
            expires_in: token.expires_at - now,
            scope: self.granted_scope(&token.scopes),
            cache_control: NO_STORE.clone(),
            pragma: NO_CACHE.clone(),
        }
    }

    /// OP のメタデータを、設定と、検証に使う定数から作る。組み込むアプリケーションは、このメタデータを返す discovery の成功の応答と、JWK Set の成功の応答に、状態コードとして successStatus を使う
    #[doc(alias = "providerMetadata")]
    pub fn provider_metadata(&self) -> ProviderMetadata {
        ProviderMetadata {
            issuer: self.config.issuer.clone(),
            authorization_endpoint: self.config.endpoints.authorization.clone(),
            token_endpoint: self.config.endpoints.token.clone(),
            userinfo_endpoint: self.config.endpoints.user_info.clone(),
            jwks_uri: self.config.endpoints.jwks.clone(),
            scopes_supported: SUPPORTED_SCOPES.map(|&scope| self.scope_token(scope)),
            claims_supported: Set::union_all([
                SUBJECT_CLAIMS.clone(),
                ID_TOKEN_CLAIM_NAMES.clone(),
                PROFILE_CLAIMS.clone(),
                EMAIL_CLAIMS.clone(),
                ADDRESS_CLAIMS.clone(),
                PHONE_CLAIMS.clone(),
                // session/discovery/acr-claim: 認証の水準を設定した場合だけ、claims_supported に acr を加える
                match &self.config.authentication_context {
                    Some(_) => Set::from([literal(ClaimName::parse("acr"))]),
                    None => Set::new(),
                },
            ]),
            response_types_supported: SUPPORTED_RESPONSE_TYPES.clone(),
            response_modes_supported: Set::from([literal(MetadataValue::parse("query"))]),
            grant_types_supported: SUPPORTED_GRANT_TYPES.clone(),
            subject_types_supported: Set::from([literal(MetadataValue::parse("public"))]),
            id_token_signing_alg_values_supported: SIGNING_ALGORITHMS.clone(),
            token_endpoint_auth_methods_supported: Set::from([
                literal(MetadataValue::parse("client_secret_basic")),
                literal(MetadataValue::parse("client_secret_post")),
                literal(MetadataValue::parse("none")),
            ]),
            code_challenge_methods_supported: SUPPORTED_CHALLENGE_METHODS.clone(),
            prompt_values_supported: Set::from([
                literal(MetadataValue::parse("none")),
                literal(MetadataValue::parse("login")),
                literal(MetadataValue::parse("consent")),
                literal(MetadataValue::parse("select_account")),
                literal(MetadataValue::parse("create")),
            ]),
            request_parameter_supported: *REQUEST_OBJECT_SUPPORTED,
            request_uri_parameter_supported: *REQUEST_OBJECT_SUPPORTED,
            authorization_response_iss_parameter_supported: *ISS_IN_RESPONSE_SUPPORTED,
            client_id_metadata_document_supported: self.client_documents_enabled(),
            // session/discovery/acr-values: 認証の水準を設定した場合だけ、その値を acr_values_supported で公開する
            acr_values_supported: match &self.config.authentication_context {
                Some(context) => Some(Set::from([context.value.clone()])),
                None => None,
            },
        }
    }

    /// 値がある住所のメンバーを加える
    #[doc(alias = "withAddressMember")]
    pub fn with_address_member(
        &self,
        members: &Map<AddressMember, AddressText>,
        member: &AddressMember,
        text: &Option<AddressText>,
    ) -> Map<AddressMember, AddressText> {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        match text {
            Some(held) => members.put(member.clone(), held.clone()),
            None => members.clone(),
        }
    }

    /// 住所の属性から address のクレームの値を作る。値のあるメンバーが無ければ作らない
    #[doc(alias = "addressValueOf")]
    pub fn address_value_of(&self, postal: &PostalAddress) -> Option<ClaimValue> {
        let members = {
            let members1 =
                self.with_address_member(&Map::new(), &literal(AddressMember::parse("formatted")), &postal.formatted);
            let members2 = self.with_address_member(
                &members1,
                &literal(AddressMember::parse("street_address")),
                &postal.street_address,
            );
            let members3 =
                self.with_address_member(&members2, &literal(AddressMember::parse("locality")), &postal.locality);
            let members4 =
                self.with_address_member(&members3, &literal(AddressMember::parse("region")), &postal.region);
            let members5 =
                self.with_address_member(&members4, &literal(AddressMember::parse("postal_code")), &postal.postal_code);
            let members6 =
                self.with_address_member(&members5, &literal(AddressMember::parse("country")), &postal.country);
            members6
        };
        // session/user-info/omit-empty-address: 住所のメンバーがすべて無ければ、address ごと省く
        if members.keys().size() > Int::new(0) { Some(ClaimValue::Address(members.clone())) } else { None }
    }

    /// 値があるクレームを加える
    #[doc(alias = "withClaim")]
    pub fn with_claim(
        &self,
        claims: &Map<ClaimName, ClaimValue>,
        claim_name: &ClaimName,
        value: &Option<ClaimValue>,
    ) -> Map<ClaimName, ClaimValue> {
        // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
        match value {
            Some(held) => claims.put(claim_name.clone(), held.clone()),
            None => claims.clone(),
        }
    }

    /// 利用者の属性から、値があるクレームをすべて作る。返してよいかは判定しない
    #[doc(alias = "claimValues")]
    pub fn claim_values(&self, attributes: &AccountClaims) -> Map<ClaimName, ClaimValue> {
        let claims1 = self.with_claim(
            &Map::new(),
            &literal(ClaimName::parse("name")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.name {
                Some(held) => Some(ClaimValue::Text(held.clone())),
                None => None,
            }),
        );
        let claims2 = self.with_claim(
            &claims1,
            &literal(ClaimName::parse("family_name")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.family_name {
                Some(held) => Some(ClaimValue::Text(held.clone())),
                None => None,
            }),
        );
        let claims3 = self.with_claim(
            &claims2,
            &literal(ClaimName::parse("given_name")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.given_name {
                Some(held) => Some(ClaimValue::Text(held.clone())),
                None => None,
            }),
        );
        let claims4 = self.with_claim(
            &claims3,
            &literal(ClaimName::parse("middle_name")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.middle_name {
                Some(held) => Some(ClaimValue::Text(held.clone())),
                None => None,
            }),
        );
        let claims5 = self.with_claim(
            &claims4,
            &literal(ClaimName::parse("nickname")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.nickname {
                Some(held) => Some(ClaimValue::Text(held.clone())),
                None => None,
            }),
        );
        let claims6 = self.with_claim(
            &claims5,
            &literal(ClaimName::parse("preferred_username")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.preferred_username {
                Some(held) => Some(ClaimValue::Text(held.clone())),
                None => None,
            }),
        );
        let claims7 = self.with_claim(
            &claims6,
            &literal(ClaimName::parse("profile")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.profile {
                Some(held) => Some(ClaimValue::Link(held.clone())),
                None => None,
            }),
        );
        let claims8 = self.with_claim(
            &claims7,
            &literal(ClaimName::parse("picture")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.picture {
                Some(held) => Some(ClaimValue::Link(held.clone())),
                None => None,
            }),
        );
        let claims9 = self.with_claim(
            &claims8,
            &literal(ClaimName::parse("website")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.website {
                Some(held) => Some(ClaimValue::Link(held.clone())),
                None => None,
            }),
        );
        let claims10 = self.with_claim(
            &claims9,
            &literal(ClaimName::parse("gender")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.gender {
                Some(held) => Some(ClaimValue::Text(held.clone())),
                None => None,
            }),
        );
        let claims11 = self.with_claim(
            &claims10,
            &literal(ClaimName::parse("birthdate")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.birthdate {
                Some(held) => Some(ClaimValue::Date(held.clone())),
                None => None,
            }),
        );
        let claims12 = self.with_claim(
            &claims11,
            &literal(ClaimName::parse("zoneinfo")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.zoneinfo {
                Some(held) => Some(ClaimValue::Zone(held.clone())),
                None => None,
            }),
        );
        let claims13 = self.with_claim(
            &claims12,
            &literal(ClaimName::parse("locale")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.locale {
                Some(held) => Some(ClaimValue::Language(held.clone())),
                None => None,
            }),
        );
        let claims14 = self.with_claim(
            &claims13,
            &literal(ClaimName::parse("updated_at")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match attributes.updated_at {
                Some(held) => Some(ClaimValue::Timestamp(held)),
                None => None,
            }),
        );
        let claims15 = self.with_claim(
            &claims14,
            &literal(ClaimName::parse("email")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.email {
                Some(held) => Some(ClaimValue::Email(held.address.clone())),
                None => None,
            }),
        );
        let claims16 = self.with_claim(
            &claims15,
            &literal(ClaimName::parse("email_verified")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.email {
                Some(held) => Some(ClaimValue::Verified(held.verified)),
                None => None,
            }),
        );
        let claims17 = self.with_claim(
            &claims16,
            &literal(ClaimName::parse("address")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.address {
                Some(held) => self.address_value_of(held),
                None => None,
            }),
        );
        let claims18 = self.with_claim(
            &claims17,
            &literal(ClaimName::parse("phone_number")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.phone {
                Some(held) => Some(ClaimValue::Phone(held.number.clone())),
                None => None,
            }),
        );
        let claims19 = self.with_claim(
            &claims18,
            &literal(ClaimName::parse("phone_number_verified")),
            // session/user-info/omit-missing-claim: 値の無いクレームは、応答から省く
            &(match &attributes.phone {
                Some(held) => Some(ClaimValue::Verified(held.verified)),
                None => None,
            }),
        );
        claims19
    }

    /// アクセストークンが失効していないか判定する
    #[doc(alias = "tokenActive")]
    pub fn token_active(&self, token: &Token) -> bool {
        // session/access-token/not-revoked: 失効したアクセストークンは使えない
        match token.state {
            TokenState::Active => true,
            TokenState::Revoked => false,
        }
    }

    /// アクセストークンが有効期限内か判定する
    #[doc(alias = "tokenFresh")]
    pub fn token_fresh(&self, token: &Token, now: Int) -> bool {
        // session/access-token/not-expired: 有効期限を過ぎたアクセストークンは使えない
        now < token.expires_at
    }

    /// 同意した scope から、UserInfo で返してよいクレームの名前を決める。sub は含めない
    #[doc(alias = "releasedClaims")]
    pub fn released_claims(&self, scopes: &Set<Scope>) -> Set<ClaimName> {
        Set::union_all([
            // session/user-info/released-by-profile: profile の scope があるときだけ、対応するクレームを返す
            if scopes.contains(&Scope::Profile) { PROFILE_CLAIMS.clone() } else { Set::new() },
            // session/user-info/released-by-email: email の scope があるときだけ、対応するクレームを返す
            if scopes.contains(&Scope::Email) { EMAIL_CLAIMS.clone() } else { Set::new() },
            // session/user-info/released-by-address: address の scope があるときだけ、対応するクレームを返す
            if scopes.contains(&Scope::Address) { ADDRESS_CLAIMS.clone() } else { Set::new() },
            // session/user-info/released-by-phone: phone の scope があるときだけ、対応するクレームを返す
            if scopes.contains(&Scope::Phone) { PHONE_CLAIMS.clone() } else { Set::new() },
        ])
    }

    /// 同意した scope と利用者の属性から、UserInfo で返すクレームの名前と値を決める。sub は含めない
    #[doc(alias = "releasedValues")]
    pub fn released_values(&self, scopes: &Set<Scope>, attributes: &AccountClaims) -> Map<ClaimName, ClaimValue> {
        let available = self.claim_values(attributes);
        self.released_claims(scopes)
            .filter(|claim| {
                // session/user-info/released-with-value: 返してよいクレームのうち、値があるものだけを返す
                available.contains_key(claim)
            })
            .to_map(|claim| available[claim].clone())
    }

    /// UserInfo のリクエストから、アクセストークンの識別子を求める
    #[doc(alias = "checkBearerRequest")]
    pub fn check_bearer_request(&self, params: &BearerParams) -> Result<TokenId, BearerError> {
        // session/bearer/malformed: 2つ以上の方法で送られたアクセストークンと、URL で送られたアクセストークンは、使わずに invalid_request の失敗にする
        if params.malformed {
            return Err(BearerError::InvalidRequest);
        }
        match &params.token {
            PresentedToken::NoToken => {
                // session/bearer/missing: アクセストークンが無ければ、認証されていないリクエストとして扱う
                Err(BearerError::Unauthenticated)
            }
            PresentedToken::UnreadableToken => {
                // session/bearer/unreadable: 形式に合わないアクセストークンは、invalid_token の失敗にする
                Err(BearerError::InvalidToken)
            }
            PresentedToken::ReadableToken(value) => {
                // session/bearer/digest: アクセストークンは、ダイジェストで探す
                Ok(self.token_id_of(value))
            }
        }
    }

    /// アクセストークンが使えるか確かめ、返すクレームを決める。該当するトークンが無ければ found に None を、トークンの利用者がいなければ attributes に None を渡す
    #[doc(alias = "userInfo")]
    pub fn user_info(
        &self,
        found: &Option<Token>,
        now: Int,
        attributes: &Option<AccountClaims>,
    ) -> Result<UserInfo, UserInfoError> {
        match found {
            Some(token) => {
                if self.token_active(token) && self.token_fresh(token, now) {
                    match attributes {
                        Some(known) => {
                            // session/user-info/account-mismatch: アクセストークンの利用者と異なる利用者の属性は返さず、組み込む側の不具合として失敗にする
                            if known.account == token.account {
                                Ok(UserInfo {
                                    status: *SUCCESS_STATUS,
                                    subject: token.account.clone(),
                                    claims: self.released_values(&token.scopes, known),
                                    cache_control: NO_STORE.clone(),
                                })
                            } else {
                                Err(UserInfoError::AccountMismatch)
                            }
                        }
                        None => {
                            // session/user-info/unknown-account: 利用者がいなくなったアクセストークンは、使えないトークンと同じ invalid_token とする
                            Err(UserInfoError::Rejected(BearerError::InvalidToken))
                        }
                    }
                } else {
                    Err(UserInfoError::Rejected(BearerError::InvalidToken))
                }
            }
            None => {
                // session/user-info/unknown-token: 発行していないアクセストークンは、使えないトークンと同じ invalid_token とする
                Err(UserInfoError::Rejected(BearerError::InvalidToken))
            }
        }
    }

    /// UserInfo のエラーを、状態コードと WWW-Authenticate を持つ応答にする
    #[doc(alias = "bearerErrorResponse")]
    pub fn bearer_error_response(&self, error: BearerError) -> BearerErrorResponse {
        // session/bearer/error-response: 形式の誤りは HTTP 400、ほかは HTTP 401 とし、どちらも Bearer の WWW-Authenticate を付ける。認証情報が無ければ、エラーコードを付けない
        match error {
            BearerError::Unauthenticated => BearerErrorResponse {
                status: *UNAUTHORIZED_STATUS,
                challenge: literal(HeaderValue::parse("Bearer realm=\"op\"")),
                cache_control: NO_STORE.clone(),
            },
            BearerError::InvalidRequest => BearerErrorResponse {
                status: *BAD_REQUEST_STATUS,
                challenge: literal(HeaderValue::parse("Bearer realm=\"op\", error=\"invalid_request\"")),
                cache_control: NO_STORE.clone(),
            },
            BearerError::InvalidToken => BearerErrorResponse {
                status: *UNAUTHORIZED_STATUS,
                challenge: literal(HeaderValue::parse("Bearer realm=\"op\", error=\"invalid_token\"")),
                cache_control: NO_STORE.clone(),
            },
        }
    }

    /// UserInfo の失敗を、状態コードと、付ける場合は WWW-Authenticate を持つ応答にする
    #[doc(alias = "userInfoErrorResponse")]
    pub fn user_info_error_response(&self, error: &UserInfoError) -> UserInfoErrorResponse {
        // session/user-info/error-response: Bearer の認証の失敗は Bearer のエラー応答で返し、別の利用者の属性を渡された失敗は WWW-Authenticate を付けずに HTTP 500 で返す
        match error {
            UserInfoError::Rejected(failure) => {
                let rejected = self.bearer_error_response(*failure);
                UserInfoErrorResponse {
                    status: rejected.status,
                    challenge: Some(rejected.challenge),
                    cache_control: rejected.cache_control,
                }
            }
            UserInfoError::AccountMismatch => {
                UserInfoErrorResponse { status: *SERVER_ERROR_STATUS, challenge: None, cache_control: NO_STORE.clone() }
            }
        }
    }

    /// 設定で渡すアクセストークンの有効期間が、許す範囲にあるか判定する
    #[doc(alias = "accessTokenLifetimeAllowed")]
    pub fn access_token_lifetime_allowed(&self, lifetime: Duration) -> bool {
        // session/config/access-token-lifetime: アクセストークンの有効期間は、1秒以上1時間以下とする
        lifetime.seconds() > Int::new(0) && lifetime.seconds() <= Int::new(3_600)
    }

    /// 設定で渡す認可コードの有効期間が、許す範囲にあるか判定する
    #[doc(alias = "codeLifetimeAllowed")]
    pub fn code_lifetime_allowed(&self, lifetime: Duration) -> bool {
        // session/config/code-lifetime: 認可コードの有効期間は、1秒以上10分以下とする
        lifetime.seconds() > Int::new(0) && lifetime.seconds() <= Int::new(600)
    }

    /// ログインの画面に、認証できるアカウントが決まっていれば必須として、ログイン済みが1つなら候補として渡す
    #[doc(alias = "loginTargetOf")]
    pub fn login_target_of(
        &self,
        hint: &Option<AccountId>,
        selected: &Option<AccountId>,
        logged_in: &Set<AccountId>,
    ) -> LoginTarget {
        // session/response/login-required-by-selection: 選択済みのアカウントがあれば、そのアカウントを必須とする
        match selected {
            Some(chosen) => LoginTarget::Required(chosen.clone()),
            None => {
                // session/response/login-required-by-hint: 選択済みが無く id_token_hint があれば、そのアカウントを必須とする
                match hint {
                    Some(hinted) => LoginTarget::Required(hinted.clone()),
                    None => {
                        // session/response/login-suggested: 必須のアカウントが無ければ、ログイン済みが1つのときはそのアカウントを候補とし、ほかは指定しない
                        match self.sole_candidate(logged_in) {
                            Some(only) => LoginTarget::Suggested(only),
                            None => LoginTarget::AnyAccount,
                        }
                    }
                }
            }
        }
    }

    /// 次に必要な操作の画面に、表示に必要な値だけを渡す
    #[doc(alias = "interactionScreen")]
    pub fn interaction_screen(
        &self,
        operation: Operation,
        req: &AuthRequest,
        pending: &PendingState,
        ctx: &Context,
    ) -> Screen {
        // session/response/screen-values: 画面には、操作の種類ごとに、表示に必要な値だけを渡す
        match operation {
            Operation::Create => Screen::Create,
            Operation::SelectAccount => {
                Screen::SelectAccount(self.selectable_accounts(&req.id_token_hint, &ctx.session.keys()))
            }
            Operation::Login => {
                Screen::Login(self.login_target_of(&req.id_token_hint, &pending.selected, &ctx.session.keys()))
            }
            Operation::Consent => Screen::Consent(ConsentScreen {
                account: self.sole_candidate(&self.candidates(
                    &req.id_token_hint,
                    &pending.selected,
                    &ctx.session.keys(),
                )),
                scopes: req.scopes.clone(),
            }),
        }
    }

    /// 失敗したリクエストの応答を決める
    #[doc(alias = "failureResponse")]
    pub fn failure_response(&self, req: &AuthRequest, failure: &Failure) -> AuthorizationResponse {
        match failure {
            Failure::Redirected(error) => {
                // session/http/redirect-error: リダイレクトで返すと決めた失敗は、エラーを redirect_uri へ返す
                AuthorizationResponse::Redirect(
                    self.redirect_of(req, &AuthorizationResult::ErrorReturned(self.error_code_of(*error))),
                )
            }
            Failure::NotRedirected(reason) => {
                // session/http/no-redirect: 宛先を信頼できない失敗は、リダイレクトせずに返す
                AuthorizationResponse::ShowError(self.error_page(self.page_reason_of(*reason)))
            }
        }
    }

    /// 応答を決める対象のリクエストを返す。期限を過ぎたリクエストは、存在しないリクエストとして None にする
    #[doc(alias = "availableRequest")]
    pub fn available_request(&self, request: &Option<AuthRequest>, now: Int) -> Option<AuthRequest> {
        match request {
            Some(req) => {
                // session/response/expired-as-unknown: 期限を過ぎたリクエストへの応答は、リクエストの状態によらず、存在しないリクエストへの応答と同じにする
                if self.request_fresh(req, now) { Some(req.clone()) } else { None }
            }
            None => None,
        }
    }

    /// 操作待ちのリクエストか、失敗をリダイレクトで返すと決めたリクエストで、クライアントが開始時の出どころのまま有効でないか判定する
    #[doc(alias = "registrationWithdrawn")]
    pub fn registration_withdrawn(&self, req: &AuthRequest) -> bool {
        // session/response/withdrawn-by-state: 発行済みのリクエストの応答は、クライアントの有効性で変えない
        match &req.state {
            RequestState::Pending(_) => !self.registration_still_valid(req),
            RequestState::Issued(_) => false,
            RequestState::Failed(failure) => {
                // session/response/withdrawn-redirect: 失敗のリクエストは、リダイレクトで返すと決めたものだけを、クライアントの有効性で判定する
                match failure {
                    Failure::Redirected(_) => !self.registration_still_valid(req),
                    Failure::NotRedirected(_) => false,
                }
            }
        }
    }

    /// 認可リクエストの状態と、操作したブラウザから、ブラウザに返す応答を決める。request には、識別子に対応するリクエストが無ければ None を渡す。期限を過ぎたリクエストには、存在しないリクエストと同じ応答を返す。操作待ちか、リダイレクトで返すと決めた失敗のリクエストで、クライアントが開始時の出どころのまま有効でなければ、リダイレクトせずに、理由を UnknownClient とする画面を返す。presented には、ブラウザが送ったリクエストの Cookie の値のダイジェストを渡し、Cookie が無ければ None を渡す。issued には、この操作で発行した認可コードを渡し、refusal には、この操作を拒否した理由を渡す。画面と発行の完了の要求の discovered は、文書で登録したクライアントのときだけ Some になる。discovered の値は clientPresentation が決める
    #[doc(alias = "authorizationResponse")]
    pub fn authorization_response(&self, input: &AuthorizationResponseInput) -> AuthorizationResponse {
        match self.available_request(&input.request, input.now) {
            Some(req) => {
                // session/response/same-browser: リクエストの状態に応じた応答は、開始時に発行した Cookie の値を示すブラウザにだけ返し、ほかのブラウザには固定の画面を返す
                if self.origin_matches(&input.presented, &req) {
                    // session/http/authorization-response: 操作待ちなら次の手順を求め、コードを発行したか失敗したら、その結果をブラウザに返す
                    let answered = match &req.state {
                        RequestState::Pending(pending) => {
                            // session/response/next-step: 操作待ちなら、次に必要な操作の画面を返し、必要な操作が済んでいれば、発行の完了を求める
                            match self.next_operation(&req, pending, &input.context, input.now) {
                                Decision::NeedsOperation(needed) => AuthorizationResponse::Interact(InteractionPage {
                                    status: *SUCCESS_STATUS,
                                    client: req.client.clone(),
                                    discovered: self.client_presentation(&req.client, &req.redirect_uri),
                                    screen: self.interaction_screen(needed, &req, pending, &input.context),
                                    refusal: input.refusal,
                                }),
                                Decision::Ready(_) => AuthorizationResponse::Complete(CompletionPage {
                                    discovered: self.client_presentation(&req.client, &req.redirect_uri),
                                }),
                            }
                        }
                        RequestState::Issued(code_id) => match &input.issued {
                            Some(code) => {
                                // session/http/issued-code: 返す認可コードは、このリクエストに発行したものに限る
                                if self.code_id_of(code) == *code_id {
                                    AuthorizationResponse::Redirect(
                                        self.redirect_of(&req, &AuthorizationResult::CodeIssued(code.clone())),
                                    )
                                } else {
                                    AuthorizationResponse::ShowError(self.error_page(PageReason::AlreadyCompleted))
                                }
                            }
                            None => {
                                // session/http/already-completed: 発行した操作の応答でなければ、認可コードを返さず、完了したことを示す
                                AuthorizationResponse::ShowError(self.error_page(PageReason::AlreadyCompleted))
                            }
                        },
                        RequestState::Failed(failure) => self.failure_response(&req, failure),
                    };
                    // session/response/registration-withdrawn: 開始時の出どころでクライアントが有効でないリクエストには、操作の画面も失敗のリダイレクトも返さず、未知のクライアントの画面を返す
                    if self.registration_withdrawn(&req) {
                        AuthorizationResponse::ShowError(self.error_page(PageReason::UnknownClient))
                    } else {
                        answered
                    }
                } else {
                    AuthorizationResponse::ShowError(self.error_page(PageReason::UnknownRequest))
                }
            }
            None => {
                // session/response/unknown-request: 存在しないリクエストの識別子には、固定の画面を返す
                AuthorizationResponse::ShowError(self.error_page(PageReason::UnknownRequest))
            }
        }
    }

    /// 認可リクエストの開始の応答に含める、リクエストの Cookie の値と Max-Age を決める。リクエストが操作待ちで、値のダイジェストが記録した値と一致すれば、開始を呼び直したときも値を返す。Max-Age は、期限までの残り秒数である
    #[doc(alias = "requestCookieOf")]
    pub fn request_cookie_of(
        &self,
        request: &Option<AuthRequest>,
        secret: &RequestSecret,
        now: Int,
    ) -> Option<RequestCookie> {
        match request {
            Some(req) => {
                // session/response/request-cookie-max-age: リクエストの Cookie の値を返すときは、期限までの残り秒数を Max-Age として含める
                // session/response/request-cookie-pending: リクエストの Cookie の値は、開始したリクエストが操作待ちのときだけ返す
                if (match &req.state {
                    RequestState::Pending(_) => true,
                    RequestState::Issued(_) => false,
                    RequestState::Failed(_) => false,
                })
                    // session/response/request-cookie-match: リクエストの Cookie の値は、そのダイジェストがリクエストに記録した値と一致するときだけ返す
                    && self.origin_matches(&Some(self.request_binding_of(secret)), req)
                {
                    Some(RequestCookie { secret: secret.clone(), max_age: req.expires_at - now })
                } else {
                    None
                }
            }
            None => {
                // session/response/no-request-cookie-without-request: リクエストが無ければ、リクエストの Cookie の値を返さない
                None
            }
        }
    }

    /// 設定で渡すリクエストの Cookie の本数の上限が、許す範囲にあるか判定する
    #[doc(alias = "requestCookieLimitAllowed")]
    pub fn request_cookie_limit_allowed(&self, limit: Int) -> bool {
        // session/config/request-cookie-limit: リクエストの Cookie の本数の上限は、2以上49以下とする
        limit >= Int::new(2) && limit <= Int::new(49)
    }

    /// 識別子に対応するリクエストの記録を返す。記録が無ければ None を返す
    #[doc(alias = "recordedRequest")]
    pub fn recorded_request(&self, requests: &Map<RequestId, AuthRequest>, rid: &RequestId) -> Option<AuthRequest> {
        // session/response/recorded-request: 識別子に対応する記録が無ければ、存在しないリクエストとして扱う
        if requests.contains_key(rid) { Some(requests[rid].clone()) } else { None }
    }

    /// ブラウザが送ったリクエストの Cookie を、本数に数えるか判定する。リクエストの続行に使える Cookie だけを数える
    #[doc(alias = "requestCookieCounted")]
    pub fn request_cookie_counted(
        &self,
        request: &Option<AuthRequest>,
        presented: &Option<RequestBindingId>,
        now: Int,
    ) -> bool {
        match request {
            Some(req) => {
                // session/response/count-fresh-request-cookie: 期限を過ぎたリクエストの Cookie は、本数に数えず、削除の対象にする
                self.request_fresh(req, now)
                    // session/response/count-matching-request-cookie: 値がリクエストの記録と一致しない Cookie と、値を読み取れない Cookie は、本数に数えず、削除の対象にする
                    && self.origin_matches(presented, req)
                    // session/response/count-pending-request-cookie: 操作待ちでないリクエストの Cookie は、本数に数えず、削除の対象にする
                    && (match &req.state {
                        RequestState::Pending(_) => true,
                        RequestState::Issued(_) => false,
                        RequestState::Failed(_) => false,
                    })
            }
            None => {
                // session/response/count-recorded-request-cookie: 記録の無いリクエストの Cookie は、本数に数えず、削除の対象にする
                false
            }
        }
    }

    /// ブラウザが送ったリクエストの Cookie のうち、残せる本数を決める。issued には、この開始で発行する Cookie を渡す
    #[doc(alias = "requestCookieCapacity")]
    pub fn request_cookie_capacity(&self, issued: &Option<RequestCookie>) -> Int {
        // session/response/count-issued-request-cookie: この開始で Cookie を発行するときは、発行する1本を含めて上限に収める
        match issued {
            Some(_) => self.config.request_cookie_limit - Int::new(1),
            None => self.config.request_cookie_limit,
        }
    }

    /// リクエストの期限のうち、最も早いものを求める。first には、比較を始めるリクエストの識別子を渡す
    #[doc(alias = "earliestRequestExpiry")]
    pub fn earliest_request_expiry(
        &self,
        requests: &Map<RequestId, AuthRequest>,
        rids: &Set<RequestId>,
        first: &RequestId,
    ) -> Int {
        rids.iter().fold(requests[first].expires_at, |earliest, rid| {
            // session/response/earliest-request-expiry: 本数に数える Cookie の新旧は、リクエストの期限で比べる
            if requests[rid].expires_at < earliest { requests[rid].expires_at } else { earliest }
        })
    }

    /// 残す候補のリクエストの Cookie から、期限が expiry のものをすべて落とし、落とした期限を記録する
    #[doc(alias = "dropRequestCookiesAt")]
    pub fn drop_request_cookies_at(
        &self,
        requests: &Map<RequestId, AuthRequest>,
        held: &Set<RequestId>,
        expiry: Int,
    ) -> RequestCookieRetention {
        RequestCookieRetention {
            candidates: held.iter().fold(held.clone(), |kept, rid| {
                // session/response/drop-request-cookies-of-same-expiry: 期限が同じ Cookie は、識別子で順序を決めず、まとめて落とす
                if requests[rid].expires_at == expiry { kept.exclude(&Set::from([rid.clone()])) } else { kept }
            }),
            dropped_until: Some(expiry),
        }
    }

    /// 本数に数えるリクエストの Cookie を1本加えて、残す候補を決め直す。候補が残せる本数を超えたら、期限が最も早い候補を落とす。retention の droppedUntil は、それまでに落とした Cookie の最も遅い期限である
    #[doc(alias = "retainRequestCookie")]
    pub fn retain_request_cookie(
        &self,
        requests: &Map<RequestId, AuthRequest>,
        retention: &RequestCookieRetention,
        rid: &RequestId,
        capacity: Int,
    ) -> RequestCookieRetention {
        let held = retention.candidates.union(&Set::from([rid.clone()]));
        // session/response/skip-older-request-cookie: 落とした Cookie と期限が同じか、それより早い Cookie は残さない
        if match retention.dropped_until {
            Some(dropped) => requests[rid].expires_at <= dropped,
            None => false,
        } {
            return retention.clone();
        }
        // session/response/retain-newer-request-cookie: 候補の数が残せる本数以下なら、候補をすべて残す
        if held.size() <= capacity {
            RequestCookieRetention { candidates: held.clone(), ..retention.clone() }
        } else {
            self.drop_request_cookies_at(requests, &held, self.earliest_request_expiry(requests, &held, rid))
        }
    }

    /// ブラウザが送ったリクエストの Cookie のうち、ブラウザに残すものの識別子を集める。excluded には、対象から除くリクエストの識別子を渡し、capacity には、残せる本数を渡す。残すのは、本数に数える Cookie のうち、期限が同じか遅いものの数が、自身を含めて残せる本数以下のものである。結果は、Cookie を調べる順序によらない
    #[doc(alias = "retainedRequestCookies")]
    pub fn retained_request_cookies(
        &self,
        requests: &Map<RequestId, AuthRequest>,
        request_cookies: &Map<RequestId, Option<RequestBindingId>>,
        excluded: &RequestId,
        now: Int,
        capacity: Int,
    ) -> Set<RequestId> {
        request_cookies
            .keys()
            .exclude(&Set::from([excluded.clone()]))
            .iter()
            .fold(RequestCookieRetention { candidates: Set::new(), dropped_until: None }, |retention, rid| {
                if self.request_cookie_counted(&self.recorded_request(requests, rid), &request_cookies[rid], now) {
                    self.retain_request_cookie(requests, &retention, rid, capacity)
                } else {
                    retention
                }
            })
            .candidates
    }

    /// 認可リクエストの開始の応答で、ブラウザから削除するリクエストの Cookie の識別子を決める。rid には、この開始のリクエストの識別子を渡す。このリクエストの Cookie と、残す Cookie を除いて、ブラウザが送ったすべてのリクエストの Cookie を削除の対象にする
    #[doc(alias = "removedRequestCookies")]
    pub fn removed_request_cookies(
        &self,
        requests: &Map<RequestId, AuthRequest>,
        request_cookies: &Map<RequestId, Option<RequestBindingId>>,
        rid: &RequestId,
        now: Int,
        issued: &Option<RequestCookie>,
    ) -> Set<RequestId> {
        request_cookies.keys().exclude(&Set::from([rid.clone()])).exclude(&self.retained_request_cookies(
            requests,
            request_cookies,
            rid,
            now,
            self.request_cookie_capacity(issued),
        ))
    }

    /// 認可リクエストの開始の応答を決める。requests には、この開始のリクエストと、requestCookies の識別子に対応するリクエストの記録を渡す。secret には、この開始のために作ったリクエストの Cookie の値を渡し、開始を呼び直すときは同じ値を渡す。requestCookies には、ブラウザが送ったリクエストの Cookie を、Cookie の名前から作った識別子と、値から作ったダイジェストの組で渡す。値を読み取れない Cookie には None を渡す。requestCookie が Some のときだけ、組み込むアプリケーションは、secret を Cookie の値とし、maxAge を Cookie の Max-Age とする。組み込むアプリケーションは、removedCookies の識別子に対応する Cookie を、ブラウザから削除する。名前から識別子を作れないリクエストの Cookie は、渡さずに削除する
    #[doc(alias = "startResponse")]
    pub fn start_response(
        &self,
        requests: &Map<RequestId, AuthRequest>,
        rid: &RequestId,
        secret: &RequestSecret,
        request_cookies: &Map<RequestId, Option<RequestBindingId>>,
        context: &Context,
        now: Int,
        issued: &Option<AuthorizationCode>,
        refusal: Option<Refusal>,
    ) -> StartResponse {
        let request = self.recorded_request(requests, rid);
        let request_cookie = self.request_cookie_of(&self.available_request(&request, now), secret, now);
        StartResponse {
            page: self.authorization_response(&AuthorizationResponseInput {
                request: request.clone(),
                presented: Some(self.request_binding_of(secret)),
                context: context.clone(),
                now,
                issued: issued.clone(),
                refusal,
            }),
            request_cookie: request_cookie.clone(),
            removed_cookies: self.removed_request_cookies(requests, request_cookies, rid, now, &request_cookie),
        }
    }

    /// ログインと新規登録の応答に含める、ログイン状態の Cookie の値を決める。リクエストの Cookie の値が一致し、新しい値のログイン状態に対象のアカウントがあれば、操作を適用しなかった呼び直しでも値を返す
    #[doc(alias = "loginCookieOf")]
    pub fn login_cookie_of(
        &self,
        request: &Option<AuthRequest>,
        presented: &Option<RequestBindingId>,
        renewed_session: &Map<AccountId, Int>,
        account: &AccountId,
        secret: &BrowserSecret,
    ) -> Option<BrowserSecret> {
        match request {
            Some(req) => {
                // session/response/login-cookie-request: ログイン状態の Cookie の値は、リクエストの Cookie の値が一致する呼び出しにだけ返す
                if self.origin_matches(presented, req)
                    // session/response/login-cookie-signed-in: ログイン状態の Cookie の値は、その値のログイン状態に対象のアカウントがあるときだけ返す
                    && renewed_session.contains_key(account)
                {
                    Some(secret.clone())
                } else {
                    None
                }
            }
            None => {
                // session/response/no-login-cookie-without-request: リクエストが無ければ、ログイン状態の Cookie の値を返さない
                None
            }
        }
    }

    /// ログインと新規登録の応答を決める。context には今の Cookie のログイン状態を渡し、secret には、この操作のために作ったログイン状態の Cookie の値を渡す。呼び直すときは同じ値を渡す。renewedSession には、その値のログイン状態を渡す。loginCookie が Some のときだけ、組み込むアプリケーションはその値を Cookie に保存させる。このとき画面は、新しい値のログイン状態で決める
    #[doc(alias = "signInResponse")]
    pub fn sign_in_response(
        &self,
        request: &Option<AuthRequest>,
        presented: &Option<RequestBindingId>,
        context: &Context,
        renewed_session: &Map<AccountId, Int>,
        account: &AccountId,
        secret: &BrowserSecret,
        now: Int,
        refusal: Option<Refusal>,
    ) -> SignInResponse {
        let login_cookie =
            self.login_cookie_of(&self.available_request(request, now), presented, renewed_session, account, secret);
        SignInResponse {
            page: self.authorization_response(&AuthorizationResponseInput {
                request: request.clone(),
                presented: presented.clone(),
                // session/response/login-cookie-screen: ログイン状態の Cookie の値を返すときは、新しい値のログイン状態で画面を決め、返さないときは、今の値のログイン状態で決める
                context: match &login_cookie {
                    Some(_) => Context { session: renewed_session.clone(), ..context.clone() },
                    None => context.clone(),
                },
                now,
                issued: None,
                refusal,
            }),
            login_cookie: login_cookie.clone(),
        }
    }

    /// 認可リクエストの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない。アプリケーションは、リクエストの期限を越えて、開始を呼び直さない。記録を消した後に同じ識別子で開始を呼び直すと、saniwa は新しいリクエストを開始する
    #[doc(alias = "requestDiscardable")]
    pub fn request_discardable(&self, req: &AuthRequest, now: Int) -> bool {
        // session/discard/expired-request: 認可リクエストの記録は、リクエストの状態によらず、期限を過ぎた後だけ消してよい
        !self.request_fresh(req, now)
    }

    /// アクセストークンの記録を消してよいか判定する。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない
    #[doc(alias = "tokenDiscardable")]
    pub fn token_discardable(&self, token: &Token, now: Int) -> bool {
        // session/discard/expired-token: アクセストークンの記録は、失効したかによらず、期限を過ぎた後だけ消してよい
        !self.token_fresh(token, now)
    }

    /// 認可コードの記録を消してよいか判定する。tokens には、アクセストークンの記録の Map を渡す。規則は、使用済みのコードに記録した識別子で、発行したトークンの記録を tokens から探す。記録が無ければ、規則はコードの記録を消してよいと判定する。このため、アプリケーションは、すべてのトークンの記録を持つ Map か、規則が参照した記録を保存先から読み込む Map を渡す。一部のトークンの記録だけを、すべての記録を持つ Map として渡してはならない。規則が参照した記録を読み込めなかった場合、アプリケーションは、判定の結果を使わず、コードの記録を消さない。組み込むアプリケーションは、記録の読み出し、判定、削除を、同じトランザクションで行う。記録を消した後の操作には、now より前の時刻を渡さない。複数のサーバーの時計がずれる場合、アプリケーションは、現在時刻からずれの最大の幅を引いた時刻を now に渡す。アプリケーションは、消した記録の識別子を、新しい記録に再利用しない
    #[doc(alias = "codeDiscardable")]
    pub fn code_discardable(&self, code: &Code, tokens: &Map<TokenId, Token>, now: Int) -> bool {
        match &code.state {
            CodeState::Issued => {
                // session/discard/expired-code: 未使用の認可コードの記録は、コードの期限を過ぎた後だけ消してよい
                !self.not_expired(code, now)
            }
            CodeState::Used(token_id) => {
                // session/discard/used-code-without-token: 使用済みの認可コードの記録は、発行したアクセストークンの記録が無ければ消してよい
                if tokens.contains_key(token_id) {
                    // session/discard/used-code-with-expired-token: 使用済みの認可コードの記録は、コードの期限によらず、発行したアクセストークンが期限を過ぎた後だけ消してよい
                    self.token_discardable(&tokens[token_id], now)
                } else {
                    true
                }
            }
        }
    }

    /// startRequestAction の後の状態で、ブラウザに返す応答を決める
    #[doc(alias = "startRequestActionResponse")]
    pub fn start_request_action_response(
        &self,
        state: &SessionState,
        params: &StartRequestActionInput,
        refusal: Option<Refusal>,
        applied: bool,
    ) -> StartResponse {
        self.start_response(
            &state.requests,
            &params.rid,
            &params.request_secret,
            &params.request_cookies,
            &Context {
                accounts: state.accounts.clone(),
                session: if state.sessions.contains_key(&params.browser) {
                    state.sessions[&params.browser].clone()
                } else {
                    Map::new()
                },
                consents: state.consents.clone(),
            },
            state.clock,
            &(if applied { Some(params.authorization_code.clone()) } else { None }),
            refusal,
        )
    }

    /// 利用者のブラウザが認可リクエストを開始する。不正な client_id、redirect_uri、prompt を含む。requestCookies には、ブラウザが送ったリクエストの Cookie の識別子と値のダイジェストを渡す。値を読み取れない Cookie には None を渡す。組み込むアプリケーションは、応答の removedCookies の識別子に対応する Cookie を、ブラウザから削除する。document には、usesMetadataDocument が client について真を返すときだけ、client の URL から取得した応答を渡す。真を返さないときと、応答を受け取れなかったときは None を渡す
    #[doc(alias = "startRequestAction")]
    pub fn start_request_action(
        &self,
        state: &SessionState,
        params: &StartRequestActionInput,
    ) -> StartRequestActionOutcome {
        if state.requests.contains_key(&params.rid) {
            return StartRequestActionOutcome::NotApplicable(
                self.start_request_action_response(state, params, None, false),
            );
        }
        let code_id = self.code_id_of(&params.authorization_code);
        let request_binding = self.request_binding_of(&params.request_secret);
        let ctx = Context {
            accounts: state.accounts.clone(),
            session: if state.sessions.contains_key(&params.browser) {
                state.sessions[&params.browser].clone()
            } else {
                Map::new()
            },
            consents: state.consents.clone(),
        };
        let submitted = StartParams {
            browser: params.browser.clone(),
            client: params.client.clone(),
            redirect_uri: params.uri.clone(),
            prompt: params.raw.clone(),
            max_age: params.max_age,
            id_token_hint: params.hint.clone(),
            code_challenge: params.challenge.clone(),
            challenge_method: params.challenge_method.clone(),
            nonce: params.nonce.clone(),
            client_state: params.client_state.clone(),
            response_type: params.response_type.clone(),
            scope: params.scope.clone(),
            request_object: params.request_object,
            malformed: params.malformed,
            document: params.document.clone(),
        };
        let started = self.start_request(&submitted, &ctx, state.clock, &code_id, &request_binding, &state.settings);
        match started.code {
            Some(code) => {
                if state.codes.contains_key(&code_id) {
                    return StartRequestActionOutcome::NotApplicable(
                        self.start_request_action_response(state, params, None, false),
                    );
                }
                let next_state = SessionState {
                    requests: state.requests.put(params.rid.clone(), started.request),
                    codes: state.codes.put(code_id.clone(), code),
                    ..state.clone()
                };
                StartRequestActionOutcome::Applied(StartRequestActionApplied {
                    state: next_state.clone(),
                    response: self.start_request_action_response(&next_state, params, None, true),
                })
            }
            None => {
                let next_state =
                    SessionState { requests: state.requests.put(params.rid.clone(), started.request), ..state.clone() };
                StartRequestActionOutcome::Applied(StartRequestActionApplied {
                    state: next_state.clone(),
                    response: self.start_request_action_response(&next_state, params, None, true),
                })
            }
        }
    }

    /// selectAccountAction の後の状態で、ブラウザに返す応答を決める
    #[doc(alias = "selectAccountActionResponse")]
    pub fn select_account_action_response(
        &self,
        state: &SessionState,
        params: &SelectAccountActionInput,
        refusal: Option<Refusal>,
        _applied: bool,
    ) -> AuthorizationResponse {
        self.authorization_response(&AuthorizationResponseInput {
            request: if state.requests.contains_key(&params.rid) {
                Some(state.requests[&params.rid].clone())
            } else {
                None
            },
            presented: params.presented.clone(),
            context: Context {
                accounts: state.accounts.clone(),
                session: if state.sessions.contains_key(&params.actor) {
                    state.sessions[&params.actor].clone()
                } else {
                    Map::new()
                },
                consents: state.consents.clone(),
            },
            now: state.clock,
            issued: None,
            refusal,
        })
    }

    /// ブラウザがログイン済みのアカウントを選択する。開始時と異なるブラウザの操作を含む
    #[doc(alias = "selectAccountAction")]
    pub fn select_account_action(
        &self,
        state: &SessionState,
        params: &SelectAccountActionInput,
    ) -> SelectAccountActionOutcome {
        if !state.requests.contains_key(&params.rid) {
            return SelectAccountActionOutcome::NotApplicable(
                self.select_account_action_response(state, params, None, false),
            );
        }
        let req = &state.requests[&params.rid];
        let ctx = Context {
            accounts: state.accounts.clone(),
            session: if state.sessions.contains_key(&params.actor) {
                state.sessions[&params.actor].clone()
            } else {
                Map::new()
            },
            consents: state.consents.clone(),
        };
        match self.select_account(req, &params.presented, &params.account, &ctx, state.clock) {
            Ok(advance) => {
                let next_state = SessionState {
                    requests: state.requests.put(params.rid.clone(), advance.request),
                    sessions: state.sessions.put(params.actor.clone(), advance.context.session),
                    consents: advance.context.consents,
                    accounts: advance.context.accounts,
                    ..state.clone()
                };
                SelectAccountActionOutcome::Applied(SelectAccountActionApplied {
                    state: next_state.clone(),
                    response: self.select_account_action_response(&next_state, params, None, true),
                })
            }
            Err(error) => SelectAccountActionOutcome::Refused(SelectAccountActionRefused {
                error,
                response: self.select_account_action_response(state, params, Some(error), false),
            }),
        }
    }

    /// loginAction の後の状態で、ブラウザに返す応答を決める
    #[doc(alias = "loginActionResponse")]
    pub fn login_action_response(
        &self,
        state: &SessionState,
        params: &LoginActionInput,
        refusal: Option<Refusal>,
        _applied: bool,
    ) -> SignInResponse {
        self.sign_in_response(
            &(if state.requests.contains_key(&params.rid) { Some(state.requests[&params.rid].clone()) } else { None }),
            &params.presented,
            &Context {
                accounts: state.accounts.clone(),
                session: if state.sessions.contains_key(&params.actor) {
                    state.sessions[&params.actor].clone()
                } else {
                    Map::new()
                },
                consents: state.consents.clone(),
            },
            &(if state.sessions.contains_key(&self.browser_id_of(&params.browser_secret)) {
                state.sessions[&self.browser_id_of(&params.browser_secret)].clone()
            } else {
                Map::new()
            }),
            &params.account,
            &params.browser_secret,
            state.clock,
            refusal,
        )
    }

    /// ブラウザがリクエスト内で認証し、ログイン状態の Cookie の値を替える
    #[doc(alias = "loginAction")]
    pub fn login_action(&self, state: &SessionState, params: &LoginActionInput) -> LoginActionOutcome {
        if !state.requests.contains_key(&params.rid) {
            return LoginActionOutcome::NotApplicable(self.login_action_response(state, params, None, false));
        }
        let renewed = self.browser_id_of(&params.browser_secret);
        let req = &state.requests[&params.rid];
        let ctx = Context {
            accounts: state.accounts.clone(),
            session: if state.sessions.contains_key(&params.actor) {
                state.sessions[&params.actor].clone()
            } else {
                Map::new()
            },
            consents: state.consents.clone(),
        };
        match self.login_account(req, &params.presented, &params.account, &ctx, state.clock) {
            Ok(advance) => {
                if !self.renewable(&params.actor, &renewed, &state.sessions) {
                    return LoginActionOutcome::NotApplicable(self.login_action_response(state, params, None, false));
                }
                let next_state = SessionState {
                    requests: state.requests.put(params.rid.clone(), advance.request),
                    sessions: self.renew_sessions(&state.sessions, &params.actor, &renewed, &advance.context.session),
                    consents: advance.context.consents,
                    accounts: advance.context.accounts,
                    ..state.clone()
                };
                LoginActionOutcome::Applied(LoginActionApplied {
                    state: next_state.clone(),
                    response: self.login_action_response(&next_state, params, None, true),
                })
            }
            Err(error) => LoginActionOutcome::Refused(LoginActionRefused {
                error,
                response: self.login_action_response(state, params, Some(error), false),
            }),
        }
    }

    /// consentAction の後の状態で、ブラウザに返す応答を決める
    #[doc(alias = "consentActionResponse")]
    pub fn consent_action_response(
        &self,
        state: &SessionState,
        params: &ConsentActionInput,
        refusal: Option<Refusal>,
        _applied: bool,
    ) -> AuthorizationResponse {
        self.authorization_response(&AuthorizationResponseInput {
            request: if state.requests.contains_key(&params.rid) {
                Some(state.requests[&params.rid].clone())
            } else {
                None
            },
            presented: params.presented.clone(),
            context: Context {
                accounts: state.accounts.clone(),
                session: if state.sessions.contains_key(&params.actor) {
                    state.sessions[&params.actor].clone()
                } else {
                    Map::new()
                },
                consents: state.consents.clone(),
            },
            now: state.clock,
            issued: None,
            refusal,
        })
    }

    /// ブラウザがリクエスト内で同意する
    #[doc(alias = "consentAction")]
    pub fn consent_action(&self, state: &SessionState, params: &ConsentActionInput) -> ConsentActionOutcome {
        if !state.requests.contains_key(&params.rid) {
            return ConsentActionOutcome::NotApplicable(self.consent_action_response(state, params, None, false));
        }
        let req = &state.requests[&params.rid];
        let ctx = Context {
            accounts: state.accounts.clone(),
            session: if state.sessions.contains_key(&params.actor) {
                state.sessions[&params.actor].clone()
            } else {
                Map::new()
            },
            consents: state.consents.clone(),
        };
        match self.give_consent(req, &params.presented, &params.account, &ctx, state.clock) {
            Ok(advance) => {
                let next_state = SessionState {
                    requests: state.requests.put(params.rid.clone(), advance.request),
                    sessions: state.sessions.put(params.actor.clone(), advance.context.session),
                    consents: advance.context.consents,
                    accounts: advance.context.accounts,
                    ..state.clone()
                };
                ConsentActionOutcome::Applied(ConsentActionApplied {
                    state: next_state.clone(),
                    response: self.consent_action_response(&next_state, params, None, true),
                })
            }
            Err(error) => ConsentActionOutcome::Refused(ConsentActionRefused {
                error,
                response: self.consent_action_response(state, params, Some(error), false),
            }),
        }
    }

    /// registerAction の後の状態で、ブラウザに返す応答を決める
    #[doc(alias = "registerActionResponse")]
    pub fn register_action_response(
        &self,
        state: &SessionState,
        params: &RegisterActionInput,
        refusal: Option<Refusal>,
        _applied: bool,
    ) -> SignInResponse {
        self.sign_in_response(
            &(if state.requests.contains_key(&params.rid) { Some(state.requests[&params.rid].clone()) } else { None }),
            &params.presented,
            &Context {
                accounts: state.accounts.clone(),
                session: if state.sessions.contains_key(&params.actor) {
                    state.sessions[&params.actor].clone()
                } else {
                    Map::new()
                },
                consents: state.consents.clone(),
            },
            &(if state.sessions.contains_key(&self.browser_id_of(&params.browser_secret)) {
                state.sessions[&self.browser_id_of(&params.browser_secret)].clone()
            } else {
                Map::new()
            }),
            &params.account,
            &params.browser_secret,
            state.clock,
            refusal,
        )
    }

    /// ブラウザがアカウントを新規登録し、ログイン状態の Cookie の値を替える
    #[doc(alias = "registerAction")]
    pub fn register_action(&self, state: &SessionState, params: &RegisterActionInput) -> RegisterActionOutcome {
        if !state.requests.contains_key(&params.rid) {
            return RegisterActionOutcome::NotApplicable(self.register_action_response(state, params, None, false));
        }
        let renewed = self.browser_id_of(&params.browser_secret);
        let req = &state.requests[&params.rid];
        let ctx = Context {
            accounts: state.accounts.clone(),
            session: if state.sessions.contains_key(&params.actor) {
                state.sessions[&params.actor].clone()
            } else {
                Map::new()
            },
            consents: state.consents.clone(),
        };
        match self.register_account(req, &params.presented, &params.account, &ctx, state.clock) {
            Ok(advance) => {
                if !self.renewable(&params.actor, &renewed, &state.sessions) {
                    return RegisterActionOutcome::NotApplicable(
                        self.register_action_response(state, params, None, false),
                    );
                }
                let next_state = SessionState {
                    requests: state.requests.put(params.rid.clone(), advance.request),
                    sessions: self.renew_sessions(&state.sessions, &params.actor, &renewed, &advance.context.session),
                    consents: advance.context.consents,
                    accounts: advance.context.accounts,
                    ..state.clone()
                };
                RegisterActionOutcome::Applied(RegisterActionApplied {
                    state: next_state.clone(),
                    response: self.register_action_response(&next_state, params, None, true),
                })
            }
            Err(error) => RegisterActionOutcome::Refused(RegisterActionRefused {
                error,
                response: self.register_action_response(state, params, Some(error), false),
            }),
        }
    }

    /// cancelAction の後の状態で、ブラウザに返す応答を決める
    #[doc(alias = "cancelActionResponse")]
    pub fn cancel_action_response(
        &self,
        state: &SessionState,
        params: &CancelActionInput,
        refusal: Option<Refusal>,
        _applied: bool,
    ) -> AuthorizationResponse {
        self.authorization_response(&AuthorizationResponseInput {
            request: if state.requests.contains_key(&params.rid) {
                Some(state.requests[&params.rid].clone())
            } else {
                None
            },
            presented: params.presented.clone(),
            context: Context {
                accounts: state.accounts.clone(),
                session: if state.sessions.contains_key(&params.actor) {
                    state.sessions[&params.actor].clone()
                } else {
                    Map::new()
                },
                consents: state.consents.clone(),
            },
            now: state.clock,
            issued: None,
            refusal,
        })
    }

    /// ブラウザが操作を取り消す
    #[doc(alias = "cancelAction")]
    pub fn cancel_action(&self, state: &SessionState, params: &CancelActionInput) -> CancelActionOutcome {
        if !state.requests.contains_key(&params.rid) {
            return CancelActionOutcome::NotApplicable(self.cancel_action_response(state, params, None, false));
        }
        let req = &state.requests[&params.rid];
        match self.cancel_request(req, &params.presented, state.clock) {
            Ok(cancelled) => {
                let next_state =
                    SessionState { requests: state.requests.put(params.rid.clone(), cancelled), ..state.clone() };
                CancelActionOutcome::Applied(CancelActionApplied {
                    state: next_state.clone(),
                    response: self.cancel_action_response(&next_state, params, None, true),
                })
            }
            Err(error) => CancelActionOutcome::Refused(CancelActionRefused {
                error,
                response: self.cancel_action_response(state, params, Some(error), false),
            }),
        }
    }

    /// completeAction の後の状態で、ブラウザに返す応答を決める
    #[doc(alias = "completeActionResponse")]
    pub fn complete_action_response(
        &self,
        state: &SessionState,
        params: &CompleteActionInput,
        refusal: Option<Refusal>,
        applied: bool,
    ) -> AuthorizationResponse {
        self.authorization_response(&AuthorizationResponseInput {
            request: if state.requests.contains_key(&params.rid) {
                Some(state.requests[&params.rid].clone())
            } else {
                None
            },
            presented: params.presented.clone(),
            context: Context {
                accounts: state.accounts.clone(),
                session: if state.sessions.contains_key(&params.actor) {
                    state.sessions[&params.actor].clone()
                } else {
                    Map::new()
                },
                consents: state.consents.clone(),
            },
            now: state.clock,
            issued: if applied { Some(params.authorization_code.clone()) } else { None },
            refusal,
        })
    }

    /// ブラウザが、必要な操作が済んだリクエストのコードの発行を完了する。開始時と異なるブラウザの操作を含む
    #[doc(alias = "completeAction")]
    pub fn complete_action(&self, state: &SessionState, params: &CompleteActionInput) -> CompleteActionOutcome {
        if !state.requests.contains_key(&params.rid) {
            return CompleteActionOutcome::NotApplicable(self.complete_action_response(state, params, None, false));
        }
        let code_id = self.code_id_of(&params.authorization_code);
        let req = &state.requests[&params.rid];
        let ctx = Context {
            accounts: state.accounts.clone(),
            session: if state.sessions.contains_key(&params.actor) {
                state.sessions[&params.actor].clone()
            } else {
                Map::new()
            },
            consents: state.consents.clone(),
        };
        match self.complete_request(req, &params.presented, &ctx, state.clock, &code_id) {
            Ok(completed) => match completed.code {
                Some(code) => {
                    if state.codes.contains_key(&code_id) {
                        return CompleteActionOutcome::NotApplicable(
                            self.complete_action_response(state, params, None, false),
                        );
                    }
                    let next_state = SessionState {
                        requests: state.requests.put(params.rid.clone(), completed.request),
                        codes: state.codes.put(code_id.clone(), code),
                        ..state.clone()
                    };
                    CompleteActionOutcome::Applied(CompleteActionApplied {
                        state: next_state.clone(),
                        response: self.complete_action_response(&next_state, params, None, true),
                    })
                }
                None => CompleteActionOutcome::NotApplicable(self.complete_action_response(state, params, None, false)),
            },
            Err(error) => CompleteActionOutcome::Refused(CompleteActionRefused {
                error,
                response: self.complete_action_response(state, params, Some(error), false),
            }),
        }
    }

    /// ブラウザのアカウントがログアウトする。操作の途中を含む。NotApplicable は、ログアウトが完了したことを意味しない
    #[doc(alias = "logoutAction")]
    pub fn logout_action(&self, state: &SessionState, params: &LogoutActionInput) -> LogoutActionOutcome {
        if !state.sessions.contains_key(&params.browser) {
            return LogoutActionOutcome::NotApplicable;
        }
        if !state.sessions[&params.browser].contains_key(&params.account) {
            LogoutActionOutcome::NotApplicable
        } else {
            LogoutActionOutcome::Applied(SessionState {
                sessions: state.sessions.put(
                    params.browser.clone(),
                    self.logout_account(&state.sessions[&params.browser], &params.account),
                ),
                ..state.clone()
            })
        }
    }

    /// クライアントがコードを交換する。認証の失敗、束縛した値と一致しない値、使用済みコードの再提示を含む
    #[doc(alias = "exchangeAction")]
    pub fn exchange_action(&self, state: &SessionState, params: &ExchangeActionInput) -> ExchangeActionOutcome {
        if !state.codes.contains_key(&params.code_id) {
            return ExchangeActionOutcome::NotApplicable;
        }
        let input = ExchangeInput {
            client: params.client.clone(),
            credentials: params.credentials.clone(),
            redirect_uri: params.uri.clone(),
            verifier: params.verifier.clone(),
        };
        let token_id = self.token_id_of(&params.access_token);
        let code = &state.codes[&params.code_id];
        match self.exchange_code(code, &input, state.clock, &token_id, &params.code_id) {
            Ok(granted) => {
                if state.tokens.contains_key(&token_id) {
                    ExchangeActionOutcome::NotApplicable
                } else {
                    ExchangeActionOutcome::Applied(SessionState {
                        codes: state.codes.put(params.code_id.clone(), granted.code),
                        tokens: state.tokens.put(token_id.clone(), granted.token),
                        ..state.clone()
                    })
                }
            }
            Err(failure) => match failure {
                ExchangeError::InvalidClient => ExchangeActionOutcome::Refused(failure),
                ExchangeError::InvalidGrant => ExchangeActionOutcome::Refused(failure),
                ExchangeError::CodeReplayed => ExchangeActionOutcome::AppliedWithError(ExchangeActionFailure {
                    state: SessionState { tokens: self.revoke_tokens_of(&state.tokens, code), ..state.clone() },
                    error: failure,
                }),
            },
        }
    }
}
