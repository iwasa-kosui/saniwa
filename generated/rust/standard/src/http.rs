//! OpenID Provider の HTTP のエンドポイント。フレームワークに依存しない。
//!
//! 応答の状態コード、エラーコード、ヘッダーの値は生成した規則が決め、ここではリクエストの読み取りと、応答の書き出しだけを行う。

use crate::jose::{BoxError, PublicJwk, Signer, object};
use crate::{
    CompleteActionParams, ExchangeActionParams, Executed, Plugins, Provider, StartRequestActionParams, Store, converted,
};
use base64::Engine;
use base64::alphabet::STANDARD;
use base64::engine::{DecodePaddingMode, GeneralPurpose, GeneralPurposeConfig};
use saniwa_session::runtime::{ConfigError, Int, Map, ParseError, Set};
use saniwa_session::session as model;
use serde_json::Value;
use std::fmt;

/// 本文とヘッダーに秘密の値を含むので、`Debug` を実装しない
#[derive(Clone)]
pub struct HttpRequest {
    pub method: String,
    /// リクエストターゲット。パスとクエリ
    pub target: String,
    /// 1つの名前には1つの値だけを渡す
    pub headers: Vec<(String, String)>,
    pub body: String,
}

impl HttpRequest {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.iter().find(|(found, _)| found.eq_ignore_ascii_case(name)).map(|(_, value)| value.as_str())
    }

    fn has_form(&self) -> bool {
        const FORM: &str = "application/x-www-form-urlencoded";
        let given = self.header("content-type").unwrap_or_default();
        let rest = given.get(FORM.len()..).unwrap_or_default().trim_start_matches(' ');
        given.get(..FORM.len()).is_some_and(|name| name.eq_ignore_ascii_case(FORM))
            && (rest.is_empty() || rest.starts_with(';'))
    }
}

/// 本文にトークンを含むので、`Debug` を実装しない
#[derive(Clone)]
pub struct HttpResponse {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: String,
}

impl HttpResponse {
    pub fn text(status: u16, body: impl Into<String>) -> Self {
        Self { status, headers: vec![], body: body.into() }.with("Content-Type", "text/plain; charset=utf-8")
    }

    fn json(status: u16, body: String) -> Self {
        Self { status, headers: vec![], body }.with("Content-Type", "application/json")
    }

    #[must_use]
    pub fn with(mut self, name: &str, value: impl Into<String>) -> Self {
        self.headers.push((name.to_owned(), value.into()));
        self
    }
}

/// 利用者に求める操作。画面は host が作る
#[derive(Clone, Debug)]
pub struct Interaction {
    pub request_id: model::RequestId,
    pub operation: model::Operation,
    pub request: model::AuthRequest,
}

/// UserInfo で返すクレームの、名前と値
pub type Claims = serde_json::Map<String, Value>;

pub trait Host: Send + Sync {
    /// 操作の画面を返す。画面から操作の結果を受け取ったら、`login` などの操作を呼ぶ。
    /// 画面のフォームには、CSRF を防ぐ値を host が付ける
    fn interact(&self, interaction: Interaction) -> Result<HttpResponse, BoxError>;

    /// UserInfo で返すクレームの値を渡す。`names` は、利用者が同意した範囲のクレームである。ほかの名前の値は、渡しても返さない。
    /// 値の無いクレームは省く。アカウントがもう無ければ `None` を返す。アクセストークンは使えなくなる
    fn claims(&self, account: &model::AccountId, names: &Set<model::ClaimName>) -> Result<Option<Claims>, BoxError>;

    /// リダイレクトできない失敗の画面。`None` なら、文字だけの応答を返す
    fn show_error(&self, _page: &model::ErrorPage) -> Option<HttpResponse> {
        None
    }

    /// 予期しない失敗の記録。利用者には理由を返さない
    fn on_error(&self, _error: BoxError) {}
}

/// 画面での操作の結果。`Refused` のとき、状態は変わらない
pub enum Acted {
    Responded(HttpResponse),
    Refused(ActRefusal),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ActRefusal {
    Refused(model::Refusal),
    UnknownRequest,
}

/// 起動できない理由
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SetupError {
    Config(ConfigError),
    UnsupportedAlgorithm(String),
    DuplicatePaths,
}

impl fmt::Display for SetupError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Config(error) => error.fmt(f),
            Self::UnsupportedAlgorithm(name) => write!(f, "署名のアルゴリズム {name} は、メタデータにありません"),
            Self::DuplicatePaths => f.write_str("エンドポイントのパスが重なっています"),
        }
    }
}

impl std::error::Error for SetupError {}

/// 新しい `client_secret`。`secret` は、クライアントに1回だけ渡す。登録には `digest` を使う
#[derive(Clone, Debug)]
pub struct NewClientSecret {
    pub secret: model::ClientSecret,
    pub digest: model::SecretDigest,
}

pub fn create_client_secret<E, C, I, S>(plugins: &Plugins<E, C, I, S>) -> NewClientSecret
where
    E: model::Externs,
    I: Fn() -> String,
{
    let secret = converted(model::ClientSecret::parse((plugins.new_id)()));
    let digest = plugins.externs.digest_client_secret(&secret);
    NewClientSecret { secret, digest }
}

const BROWSER_COOKIE: &str = "__Host-op_browser";
const MAX_AGE_LIMIT: i64 = 86_400;

/// Node.js と同じく、`=` の有無と余りのビットを問わずに読む
const LENIENT_BASE64: GeneralPurpose = GeneralPurpose::new(
    &STANDARD,
    GeneralPurposeConfig::new()
        .with_decode_allow_trailing_bits(true)
        .with_decode_padding_mode(DecodePaddingMode::Indifferent),
);

/// form の符号化を復号する。パーセント符号化が不正か、UTF-8 でなければ読めない
fn form_decode(encoded: &str) -> Option<String> {
    let mut decoded = Vec::with_capacity(encoded.len());
    let mut rest = encoded.as_bytes();
    let hex = |digit: u8| char::from(digit).to_digit(16).and_then(|digit| u8::try_from(digit).ok());
    while let [first, tail @ ..] = rest {
        (rest, _) = match (first, tail) {
            (b'%', [high, low, tail @ ..]) => (tail, decoded.push(hex(*high)? << 4 | hex(*low)?)),
            (b'%', _) => return None,
            (b'+', _) => (tail, decoded.push(b' ')),
            (byte, _) => (tail, decoded.push(*byte)),
        };
    }
    String::from_utf8(decoded).ok()
}

/// `is_kept` でない文字を、UTF-8 のパーセント符号化にする
fn percent_encode(text: &str, is_kept: impl Fn(u8) -> bool) -> String {
    let encode = |byte: u8| if is_kept(byte) { char::from(byte).to_string() } else { format!("%{byte:02X}") };
    text.bytes().map(encode).collect()
}

fn form_encode(text: &str) -> String {
    let is_kept = |byte: u8| byte.is_ascii_alphanumeric() || b"*-._ ".contains(&byte);
    percent_encode(text, is_kept).replace(' ', "+")
}

/// パラメーターの読み取り。重複と、読めない値を記録する
struct Form {
    values: Vec<(String, Vec<Option<String>>)>,
    malformed: bool,
}

impl Form {
    fn of(encoded: &str) -> Self {
        let mut form = Self { values: vec![], malformed: false };
        for part in encoded.split('&').filter(|part| !part.is_empty()) {
            let (name, value) = part.split_once('=').unwrap_or((part, ""));
            let (name, value) = (form_decode(name), form_decode(value));
            form.malformed |= name.is_none() || value.is_none();
            let Some(name) = name else { continue };
            match form.values.iter_mut().find(|(found, _)| *found == name) {
                Some((_, values)) => {
                    form.malformed = true;
                    values.push(value);
                }
                None => form.values.push((name, vec![value])),
            }
        }
        form
    }

    /// 値の無いパラメーターは、無いものとして扱う。重複したパラメーターは、どの値も使わない
    fn raw(&self, name: &str) -> Option<&str> {
        match self.values.iter().find(|(found, _)| found == name)?.1.as_slice() {
            [Some(value)] if !value.is_empty() => Some(value),
            _ => None,
        }
    }

    /// 値を読めないか、値が無いか、重複していても、名前があれば真とする
    fn has(&self, name: &str) -> bool {
        self.values.iter().any(|(found, _)| found == name)
    }

    fn read<T>(&mut self, name: &str, parse: fn(String) -> Result<T, ParseError>) -> Option<T> {
        let parsed = parse(self.raw(name)?.to_owned());
        self.malformed |= parsed.is_err();
        parsed.ok()
    }

    /// 空文字列が「無い」を表す型を読む
    fn read_or_empty<T>(&mut self, name: &str, parse: fn(String) -> Result<T, ParseError>) -> T {
        self.read(name, parse).unwrap_or_else(|| converted(parse(String::new())))
    }
}

/// RFC 6749 Section 2.3.1: `client_id` と `client_secret` を form の符号化で符号化してから、Basic の値にする
fn basic_client(header: &str) -> Option<(model::ClientId, model::ClientSecret)> {
    let (scheme, encoded) = header.split_once(' ')?;
    let encoded = encoded.trim_start_matches(' ');
    let digits = encoded.trim_end_matches('=');
    let is_valid = scheme.eq_ignore_ascii_case("basic")
        && !digits.is_empty()
        && encoded.len() - digits.len() <= 2
        && digits.bytes().all(|byte| byte.is_ascii_alphanumeric() || b"+/".contains(&byte));
    if !is_valid {
        return None;
    }
    // 余った1文字は、1バイトにならないので捨てる
    let digits = if digits.len() % 4 == 1 { &digits[..digits.len() - 1] } else { digits };
    let decoded: String = LENIENT_BASE64.decode(digits).ok()?.into_iter().map(char::from).collect();
    let (id, secret) = decoded.split_once(':')?;
    Some((model::ClientId::parse(form_decode(id)?).ok()?, model::ClientSecret::parse(form_decode(secret)?).ok()?))
}

fn client_of(authorization: Option<&str>, form: &mut Form) -> (Option<model::ClientId>, model::ClientCredentials) {
    let id = form.read("client_id", model::ClientId::parse);
    let given = form.raw("client_secret");
    let Some(authorization) = authorization else {
        return match given.map(model::ClientSecret::parse) {
            None => (id, model::ClientCredentials::NoCredentials),
            Some(Ok(secret)) => (id, model::ClientCredentials::PostCredentials(secret)),
            // 形式に合わない client_secret は、誤った client_secret と同じに扱う
            Some(Err(_)) => (None, model::ClientCredentials::NoCredentials),
        };
    };
    let basic = basic_client(authorization);
    let is_other = |(client, _): &(model::ClientId, _)| id.as_ref().is_some_and(|id| id != client);
    form.malformed |= given.is_some() || basic.as_ref().is_some_and(is_other);
    match basic {
        Some((client, secret)) => (Some(client), model::ClientCredentials::BasicCredentials(secret)),
        None => (None, model::ClientCredentials::NoCredentials),
    }
}

fn with_parameters(uri: &str, parameters: &[(&str, &str)]) -> String {
    let added: Vec<String> = parameters.iter().map(|(name, value)| format!("{name}={}", form_encode(value))).collect();
    let separator = match uri {
        _ if !uri.contains('?') => "?",
        _ if uri.ends_with(['?', '&']) => "",
        _ => "&",
    };
    format!("{uri}{separator}{}", added.join("&"))
}

fn status_of(status: Int) -> u16 {
    u16::try_from(status.get()).expect("状態コードが範囲の外にあります")
}

fn redirect_response(redirect: &model::AuthorizationRedirect) -> HttpResponse {
    let mut parameters = vec![match &redirect.result {
        model::AuthorizationResult::CodeIssued(code) => ("code", code.reveal()),
        model::AuthorizationResult::ErrorReturned(error) => ("error", error.as_str()),
    }];
    parameters.extend(redirect.client_state.as_ref().map(|state| ("state", state.as_str())));
    parameters.push(("iss", redirect.issuer.as_str()));
    HttpResponse { status: status_of(redirect.status), headers: vec![], body: String::new() }
        .with("Location", with_parameters(redirect.destination.as_str(), &parameters))
        .with("Cache-Control", model::NO_STORE.as_str())
        .with("Referrer-Policy", "no-referrer")
}

fn sorted<'a, T: 'a>(values: impl Iterator<Item = &'a T>, text: fn(&T) -> &str) -> Vec<&'a str> {
    let mut values: Vec<&str> = values.map(text).collect();
    values.sort_unstable();
    values
}

fn metadata_json(metadata: &model::ProviderMetadata) -> String {
    fn list<'a, T: 'a>(values: impl Iterator<Item = &'a T>, text: fn(&T) -> &str) -> Value {
        sorted(values, text).into()
    }
    object(&[
        ("issuer", metadata.issuer.as_str().into()),
        ("authorization_endpoint", metadata.authorization_endpoint.as_str().into()),
        ("token_endpoint", metadata.token_endpoint.as_str().into()),
        ("userinfo_endpoint", metadata.userinfo_endpoint.as_str().into()),
        ("jwks_uri", metadata.jwks_uri.as_str().into()),
        ("scopes_supported", list(metadata.scopes_supported.iter(), model::ScopeToken::as_str)),
        ("claims_supported", list(metadata.claims_supported.iter(), model::ClaimName::as_str)),
        ("response_types_supported", list(metadata.response_types_supported.iter(), model::ResponseTypeParam::as_str)),
        ("response_modes_supported", list(metadata.response_modes_supported.iter(), model::MetadataValue::as_str)),
        ("grant_types_supported", list(metadata.grant_types_supported.iter(), model::GrantTypeParam::as_str)),
        ("subject_types_supported", list(metadata.subject_types_supported.iter(), model::MetadataValue::as_str)),
        (
            "id_token_signing_alg_values_supported",
            list(metadata.id_token_signing_alg_values_supported.iter(), model::MetadataValue::as_str),
        ),
        (
            "token_endpoint_auth_methods_supported",
            list(metadata.token_endpoint_auth_methods_supported.iter(), model::MetadataValue::as_str),
        ),
        (
            "code_challenge_methods_supported",
            list(metadata.code_challenge_methods_supported.iter(), model::ChallengeMethodParam::as_str),
        ),
        ("prompt_values_supported", list(metadata.prompt_values_supported.iter(), model::MetadataValue::as_str)),
        ("request_parameter_supported", metadata.request_parameter_supported.into()),
        ("request_uri_parameter_supported", metadata.request_uri_parameter_supported.into()),
        (
            "authorization_response_iss_parameter_supported",
            metadata.authorization_response_iss_parameter_supported.into(),
        ),
    ])
}

fn claims_of(claims: &model::IdTokenClaims) -> Vec<(&'static str, Value)> {
    let mut fields = vec![
        ("iss", claims.issuer.as_str().into()),
        ("sub", claims.subject.as_str().into()),
        ("aud", claims.audience.as_str().into()),
        ("exp", claims.expires_at.get().into()),
        ("iat", claims.issued_at.get().into()),
        ("auth_time", claims.auth_time.get().into()),
    ];
    fields.extend(claims.nonce.as_ref().map(|nonce| ("nonce", nonce.as_str().into())));
    fields
}

/// ブラウザの JavaScript のクライアントからも読めるようにする
fn published(body: String) -> HttpResponse {
    HttpResponse::json(200, body).with("Access-Control-Allow-Origin", "*")
}

fn not_allowed(allow: &str) -> HttpResponse {
    HttpResponse::text(405, "Method Not Allowed").with("Allow", allow)
}

/// Cookie を使わないので、どのオリジンにも応答を読ませる
fn shared(response: HttpResponse) -> HttpResponse {
    response.with("Access-Control-Allow-Origin", "*").with("Access-Control-Expose-Headers", "WWW-Authenticate")
}

fn preflight() -> HttpResponse {
    HttpResponse { status: 204, headers: vec![], body: String::new() }
        .with("Access-Control-Allow-Origin", "*")
        .with("Access-Control-Allow-Methods", "GET, POST")
        .with("Access-Control-Allow-Headers", "Authorization, Content-Type")
}

/// `Authorization` が Bearer なら、続く値を返す。ほかの方式は、アクセストークンの無いリクエストとして扱う
fn bearer_of(authorization: &str) -> Option<&str> {
    let (scheme, value) = authorization.split_once(' ').unwrap_or((authorization, ""));
    scheme.eq_ignore_ascii_case("bearer").then(|| value.trim_start_matches(' '))
}

fn presented_of(request: &HttpRequest, query: &str) -> model::BearerParams {
    let form = Form::of(if request.method == "POST" && request.has_form() { &request.body } else { "" });
    let in_header = request.header("authorization").and_then(bearer_of);
    let is_repeated = in_header.is_some() && form.has("access_token");
    let malformed = form.malformed || Form::of(query).has("access_token") || is_repeated;
    let token = match in_header.or_else(|| form.raw("access_token")).map(model::AccessToken::parse) {
        None => model::PresentedToken::NoToken,
        Some(Ok(token)) => model::PresentedToken::ReadableToken(token),
        Some(Err(_)) => model::PresentedToken::UnreadableToken,
    };
    model::BearerParams { malformed, token }
}

/// Cookie の値は秘密とし、保存する状態にはダイジェストだけを渡す
fn browser_secret_of(request: &HttpRequest) -> Option<model::BrowserSecret> {
    let is_space = |c: char| c.is_whitespace() && c != '\u{85}';
    let cookies = request.header("cookie")?.split(';').map(|cookie| cookie.trim_matches(is_space));
    let found = cookies.filter_map(|cookie| cookie.strip_prefix(BROWSER_COOKIE)?.strip_prefix('=')).next()?;
    model::BrowserSecret::parse(found).ok()
}

/// リクエストが使う形のパス。クライアントは、送る前に `.` と `..` を取り除く
fn path_of(uri: &model::ServerUri) -> String {
    let after_scheme = uri.as_str().split_once("://").map_or("", |(_, rest)| rest);
    let path = after_scheme.split_once('/').map_or("", |(_, path)| path);
    let mut kept: Vec<&str> = vec![];
    let mut segments = path.split('/').peekable();
    while let Some(segment) = segments.next() {
        let plain = segment.to_ascii_lowercase().replace("%2e", ".");
        let is_dots = plain == "." || plain == "..";
        if plain == ".." {
            kept.pop();
        }
        if !is_dots {
            kept.push(segment);
        } else if segments.peek().is_none() {
            kept.push("");
        }
    }
    format!("/{}", kept.join("/"))
}

/// 操作の結果のうち、応答に関わる部分
trait Finished {
    fn refusal(&self) -> Option<ActRefusal>;
}

macro_rules! finished {
    ($($outcome:ident),*) => {$(
        impl Finished for model::$outcome {
            fn refusal(&self) -> Option<ActRefusal> {
                match self {
                    Self::Applied(_) => None,
                    Self::Refused(reason) => Some(ActRefusal::Refused(*reason)),
                    Self::NotApplicable => Some(ActRefusal::UnknownRequest),
                }
            }
        }
    )*};
}

finished!(
    LoginActionOutcome,
    SelectAccountActionOutcome,
    RegisterActionOutcome,
    ConsentActionOutcome,
    CancelActionOutcome
);

/// 認可リクエストの、次に返す応答
enum View {
    Redirect(model::AuthorizationRedirect),
    ShowError(model::ErrorPage),
    Interact(Box<Interaction>),
    /// 操作は残っていない。コードの発行か、失敗の記録を行う
    Complete,
}

struct Paths {
    authorization: String,
    token: String,
    user_info: String,
    jwks: String,
    discovery: String,
}

pub struct OpenIdProvider<E, C, I, S> {
    provider: Provider<E, C, I, S>,
    signer: Box<dyn Signer>,
    host: Box<dyn Host>,
    paths: Paths,
}

impl<E, C, I, S> OpenIdProvider<E, C, I, S>
where
    E: model::Externs,
    C: Fn() -> Int,
    I: Fn() -> String,
    S: Store<Error: Into<BoxError>>,
{
    pub fn new(
        plugins: Plugins<E, C, I, S>,
        config: model::Config,
        signer: Box<dyn Signer>,
        host: Box<dyn Host>,
    ) -> Result<Self, SetupError> {
        let provider = Provider::new(plugins, config).map_err(SetupError::Config)?;
        let metadata = provider.rules.provider_metadata();
        let algorithm = signer.algorithm();
        if !metadata.id_token_signing_alg_values_supported.iter().any(|supported| supported.as_str() == algorithm) {
            return Err(SetupError::UnsupportedAlgorithm(algorithm.to_owned()));
        }
        let issuer = path_of(&metadata.issuer);
        let paths = Paths {
            authorization: path_of(&metadata.authorization_endpoint),
            token: path_of(&metadata.token_endpoint),
            user_info: path_of(&metadata.userinfo_endpoint),
            jwks: path_of(&metadata.jwks_uri),
            discovery: format!("{}/.well-known/openid-configuration", issuer.strip_suffix('/').unwrap_or(&issuer)),
        };
        let mut all = [&paths.authorization, &paths.token, &paths.user_info, &paths.jwks, &paths.discovery];
        all.sort_unstable();
        if all.windows(2).any(|pair| pair[0] == pair[1]) {
            return Err(SetupError::DuplicatePaths);
        }
        Ok(Self { provider, signer, host, paths })
    }

    /// 認可、トークン、UserInfo、JWK Set、メタデータのエンドポイント。ほかのパスには 404 を返す
    pub fn handle(&self, request: &HttpRequest) -> HttpResponse {
        self.route(request).unwrap_or_else(|error| {
            self.host.on_error(error);
            HttpResponse::text(500, "Internal Server Error").with("Cache-Control", model::NO_STORE.as_str())
        })
    }

    fn route(&self, request: &HttpRequest) -> Result<HttpResponse, BoxError> {
        let (path, query) = request.target.split_once('?').unwrap_or((&request.target, ""));
        let method = request.method.as_str();
        if path == self.paths.authorization {
            match method {
                "GET" => self.authorize(request, query),
                "POST" => Ok(self.authorize_by_get(request)),
                _ => Ok(not_allowed("GET, POST")),
            }
        } else if path == self.paths.token {
            if method == "POST" { self.token(request) } else { Ok(not_allowed("POST")) }
        } else if path == self.paths.user_info {
            match method {
                "OPTIONS" => Ok(preflight()),
                "GET" | "POST" => self.user_info(request, query),
                _ => Ok(not_allowed("GET, POST, OPTIONS")),
            }
        } else if path != self.paths.jwks && path != self.paths.discovery {
            Ok(HttpResponse::text(404, "Not Found"))
        } else if method != "GET" {
            Ok(not_allowed("GET"))
        } else if path == self.paths.jwks {
            let keys: Vec<String> = self.signer.jwks().iter().map(PublicJwk::to_json).collect();
            Ok(published(format!("{{\"keys\":[{}]}}", keys.join(","))))
        } else {
            Ok(published(metadata_json(&self.provider.rules.provider_metadata())))
        }
    }

    /// ほかのサイトからの POST には、`SameSite=Lax` の Cookie が付かない。GET に変えて、同じブラウザとして扱う
    fn authorize_by_get(&self, request: &HttpRequest) -> HttpResponse {
        if !request.has_form() {
            return HttpResponse::text(415, "Unsupported Media Type");
        }
        let query = percent_encode(&request.body, |byte| byte.is_ascii_graphic() && byte != b'#');
        HttpResponse { status: status_of(*model::REDIRECT_STATUS), headers: vec![], body: String::new() }
            .with("Location", format!("{}?{query}", self.paths.authorization))
            .with("Cache-Control", model::NO_STORE.as_str())
    }

    fn show_error(&self, page: &model::ErrorPage) -> HttpResponse {
        self.host.show_error(page).unwrap_or_else(|| {
            HttpResponse::text(status_of(page.status), format!("認可リクエストを処理できません: {:?}", page.reason))
                .with("Cache-Control", model::NO_STORE.as_str())
        })
    }

    fn browser_of(&self, request: &HttpRequest) -> Option<model::BrowserId> {
        browser_secret_of(request).map(|secret| self.provider.rules.browser_id_of(&secret))
    }

    fn view(
        &self,
        request_id: &model::RequestId,
        issued: &Option<model::AuthorizationCode>,
    ) -> Result<Option<View>, BoxError> {
        let rules = &self.provider.rules;
        let view = self.provider.store.update(|state| {
            let Some(request) = state.requests.get(request_id) else { return (None, None) };
            let view = match rules.authorization_response(request, issued) {
                model::AuthorizationResponse::Redirect(redirect) => View::Redirect(redirect),
                model::AuthorizationResponse::ShowError(page) => View::ShowError(page),
                model::AuthorizationResponse::Interact(pending) => {
                    let context = model::Context {
                        accounts: state.accounts.clone(),
                        session: state.sessions.get(&request.browser).cloned().unwrap_or_else(Map::new),
                        consents: state.consents.clone(),
                    };
                    match rules.next_operation(request, &pending, &context, (self.provider.clock)()) {
                        model::Decision::NeedsOperation(operation) => View::Interact(Box::new(Interaction {
                            request_id: request_id.clone(),
                            operation,
                            request: request.clone(),
                        })),
                        model::Decision::Ready(_) => View::Complete,
                    }
                }
            };
            (None, Some(view))
        });
        view.map_err(Into::into)
    }

    /// 操作が残っていれば画面を、終わっていれば認可応答を返す。
    /// 認可コードは保存しないため、発行した操作の入力から渡し、この場でだけ返す
    fn advance(
        &self,
        request_id: &model::RequestId,
        started: Option<model::AuthorizationCode>,
    ) -> Result<HttpResponse, BoxError> {
        let mut issued = started;
        // コードの発行の直前に認証が古くなれば、発行は拒否され、もう一度操作を求める
        for _ in 0..3 {
            match self.view(request_id, &issued)?.ok_or("認可リクエストがありません")? {
                View::Redirect(redirect) => return Ok(redirect_response(&redirect)),
                View::ShowError(page) => return Ok(self.show_error(&page)),
                View::Interact(interaction) => return self.host.interact(*interaction),
                View::Complete => {
                    let params = CompleteActionParams { rid: request_id.clone() };
                    let Executed { params, outcome } = self.provider.complete_action(params).map_err(Into::into)?;
                    if matches!(outcome, model::CompleteActionOutcome::Applied(_)) {
                        issued = Some(params.authorization_code);
                    }
                }
            }
        }
        Err("認可リクエストを完了できません".into())
    }

    fn hint(&self, form: &mut Form) -> Result<Option<model::AccountId>, BoxError> {
        let Some(jwt) = form.raw("id_token_hint") else { return Ok(None) };
        let claims = self.signer.verify(jwt)?.unwrap_or_default();
        let is_ours = claims.get("iss").is_some_and(|issuer| issuer == self.provider.rules.config().issuer.as_str());
        let account = claims.get("sub").and_then(Value::as_str).and_then(|sub| model::AccountId::parse(sub).ok());
        let hint = account.filter(|_| is_ours);
        form.malformed |= hint.is_none();
        Ok(hint)
    }

    fn authorize(&self, request: &HttpRequest, query: &str) -> Result<HttpResponse, BoxError> {
        let mut form = Form::of(query);
        let refuse = |reason| Ok(self.show_error(&self.provider.rules.error_page(reason)));
        let Some(client) = form.read("client_id", model::ClientId::parse) else {
            return refuse(model::PageReason::UnknownClient);
        };
        let Some(uri) = form.read("redirect_uri", model::RedirectUri::parse) else {
            return refuse(model::PageReason::MismatchedRedirectUri);
        };
        form.malformed |= form.raw("response_mode").is_some_and(|mode| mode != "query");
        let (browser, created) = match self.browser_of(request) {
            Some(known) => (known, None),
            None => {
                let secret = converted(model::BrowserSecret::parse((self.provider.new_id)()));
                (self.provider.rules.browser_id_of(&secret), Some(secret))
            }
        };
        let params = StartRequestActionParams {
            browser,
            client,
            uri,
            raw: form.read_or_empty("prompt", model::PromptParam::parse),
            max_age: max_age_of(&mut form),
            hint: self.hint(&mut form)?,
            challenge: form.read("code_challenge", model::CodeChallenge::parse),
            challenge_method: form.read_or_empty("code_challenge_method", model::ChallengeMethodParam::parse),
            nonce: form.read("nonce", model::Nonce::parse),
            client_state: form.read("state", model::ClientState::parse),
            response_type: form.read_or_empty("response_type", model::ResponseTypeParam::parse),
            scope: form.read_or_empty("scope", model::ScopeParam::parse),
            request_object: match (form.raw("request"), form.raw("request_uri")) {
                (Some(_), _) => model::RequestObjectUse::Request,
                (None, Some(_)) => model::RequestObjectUse::RequestUri,
                (None, None) => model::RequestObjectUse::Absent,
            },
            // 上の読み取りをすべて終えてから決める
            malformed: form.malformed,
        };
        let started = self.provider.start_request_action(params).map_err(Into::into)?;
        if !matches!(started.outcome, model::StartRequestActionOutcome::Applied(_)) {
            return Err("認可リクエストを開始できません".into());
        }
        let response = self.advance(&started.params.rid, Some(started.params.authorization_code))?;
        Ok(match created {
            None => response,
            Some(secret) => response.with(
                "Set-Cookie",
                format!("{BROWSER_COOKIE}={}; Path=/; Secure; HttpOnly; SameSite=Lax", secret.reveal()),
            ),
        })
    }

    fn token_error(&self, error: model::TokenError) -> HttpResponse {
        let found = self.provider.rules.token_error_response(error);
        let body = object(&[("error", found.error.as_str().into())]);
        let response = HttpResponse::json(status_of(found.status), body)
            .with("Cache-Control", found.cache_control.as_str())
            .with("Pragma", found.pragma.as_str());
        match found.challenge {
            Some(challenge) => response.with("WWW-Authenticate", challenge.as_str()),
            None => response,
        }
    }

    fn token(&self, request: &HttpRequest) -> Result<HttpResponse, BoxError> {
        let rules = &self.provider.rules;
        let mut form = Form::of(&request.body);
        form.malformed |= !request.has_form();
        let (client, credentials) = client_of(request.header("authorization"), &mut form);
        let params = model::TokenParams {
            client,
            credentials,
            grant_type: form.read_or_empty("grant_type", model::GrantTypeParam::parse),
            code: form.read("code", model::AuthorizationCode::parse),
            redirect_uri: form.read("redirect_uri", model::RedirectUri::parse),
            verifier: form.read("code_verifier", model::CodeVerifier::parse),
            // 上の読み取りをすべて終えてから決める
            malformed: form.malformed,
        };
        let model::TokenRequest { code: code_id, input } = match rules.check_token_request(&params) {
            Ok(checked) => checked,
            Err(error) => return Ok(self.token_error(error)),
        };
        let params = ExchangeActionParams {
            code_id,
            client: input.client,
            credentials: input.credentials,
            uri: input.redirect_uri,
            verifier: input.verifier,
        };
        let Executed { params, outcome } = self.provider.exchange_action(params).map_err(Into::into)?;
        let state = match outcome {
            model::ExchangeActionOutcome::Applied(state) => state,
            model::ExchangeActionOutcome::AppliedWithError(failure) => {
                return Ok(self.token_error(rules.token_error_of(Some(failure.error))));
            }
            model::ExchangeActionOutcome::Refused(error) => {
                return Ok(self.token_error(rules.token_error_of(Some(error))));
            }
            model::ExchangeActionOutcome::NotApplicable => return Ok(self.token_error(rules.token_error_of(None))),
        };
        let granted = &state.tokens[&rules.token_id_of(&params.access_token)];
        let issued = rules.token_response(&params.access_token, granted, state.clock);
        let id_token = self.signer.sign(&claims_of(&granted.id_token))?;
        let body = object(&[
            ("access_token", issued.access_token.reveal().into()),
            ("token_type", issued.token_type.as_str().into()),
            ("expires_in", issued.expires_in.get().into()),
            ("scope", sorted(issued.scope.iter(), model::ScopeToken::as_str).join(" ").into()),
            ("id_token", id_token.into()),
        ]);
        Ok(HttpResponse::json(status_of(issued.status), body)
            .with("Cache-Control", issued.cache_control.as_str())
            .with("Pragma", issued.pragma.as_str()))
    }

    fn bearer_error(&self, error: model::BearerError) -> HttpResponse {
        let found = self.provider.rules.bearer_error_response(error);
        let response = HttpResponse { status: status_of(found.status), headers: vec![], body: String::new() }
            .with("WWW-Authenticate", found.challenge.as_str())
            .with("Cache-Control", found.cache_control.as_str());
        shared(response)
    }

    fn user_info(&self, request: &HttpRequest, query: &str) -> Result<HttpResponse, BoxError> {
        let rules = &self.provider.rules;
        let token_id = match rules.check_bearer_request(&presented_of(request, query)) {
            Ok(token_id) => token_id,
            Err(error) => return Ok(self.bearer_error(error)),
        };
        let found = self.provider.store.update(|state| (None, state.tokens.get(&token_id).cloned()));
        let info = match rules.user_info(&found.map_err(Into::into)?, (self.provider.clock)()) {
            Ok(info) => info,
            Err(error) => return Ok(self.bearer_error(error)),
        };
        let Some(values) = self.host.claims(&info.subject, &info.claims)? else {
            return Ok(self.bearer_error(model::BearerError::InvalidToken));
        };
        let mut fields = vec![("sub", info.subject.as_str().into())];
        for name in sorted(info.claims.iter(), model::ClaimName::as_str) {
            let value = values.get(name).filter(|value| !value.is_null() && value.as_str() != Some(""));
            fields.extend(value.map(|value| (name, value.clone())));
        }
        let response = HttpResponse::json(status_of(info.status), object(&fields));
        Ok(shared(response.with("Cache-Control", info.cache_control.as_str())))
    }

    /// 操作したブラウザは Cookie から決める
    fn act<P, O: Finished>(
        &self,
        request: &HttpRequest,
        request_id: &str,
        run: impl FnOnce(model::RequestId, model::BrowserId) -> Result<Executed<P, O>, S::Error>,
    ) -> Result<Acted, BoxError> {
        let Some(actor) = self.browser_of(request) else {
            return Ok(Acted::Refused(ActRefusal::Refused(model::Refusal::WrongBrowser)));
        };
        let Ok(rid) = model::RequestId::parse(request_id) else {
            return Ok(Acted::Refused(ActRefusal::UnknownRequest));
        };
        match run(rid.clone(), actor).map_err(Into::into)?.outcome.refusal() {
            Some(reason) => Ok(Acted::Refused(reason)),
            None => Ok(Acted::Responded(self.advance(&rid, None)?)),
        }
    }

    /// `account` は、host が本人であることを確かめてから渡す
    pub fn login(&self, request: &HttpRequest, request_id: &str, account: model::AccountId) -> Result<Acted, BoxError> {
        self.act(request, request_id, |rid, actor| {
            self.provider.login_action(model::LoginActionInput { rid, actor, account })
        })
    }

    pub fn select_account(
        &self,
        request: &HttpRequest,
        request_id: &str,
        account: model::AccountId,
    ) -> Result<Acted, BoxError> {
        self.act(request, request_id, |rid, actor| {
            self.provider.select_account_action(model::SelectAccountActionInput { rid, actor, account })
        })
    }

    /// `account` は、host が登録を受け付けた後に渡す
    pub fn register(
        &self,
        request: &HttpRequest,
        request_id: &str,
        account: model::AccountId,
    ) -> Result<Acted, BoxError> {
        self.act(request, request_id, |rid, actor| {
            self.provider.register_action(model::RegisterActionInput { rid, actor, account })
        })
    }

    pub fn consent(&self, request: &HttpRequest, request_id: &str) -> Result<Acted, BoxError> {
        self.act(request, request_id, |rid, actor| {
            self.provider.consent_action(model::ConsentActionInput { rid, actor })
        })
    }

    pub fn cancel(&self, request: &HttpRequest, request_id: &str) -> Result<Acted, BoxError> {
        self.act(request, request_id, |rid, actor| self.provider.cancel_action(model::CancelActionInput { rid, actor }))
    }

    /// このブラウザのアカウントをログアウトする。操作を求めたブラウザが分からなければ、何もしない
    pub fn logout(&self, request: &HttpRequest, account: model::AccountId) -> Result<(), BoxError> {
        if let Some(browser) = self.browser_of(request) {
            let params = model::LogoutActionInput { browser, account };
            self.provider.logout_action(params).map_err(Into::into)?;
        }
        Ok(())
    }
}

/// `max_age` の上限を超える値は、上限として扱う。認証を求める間隔は、要求より長くならない
fn max_age_of(form: &mut Form) -> Option<model::Duration> {
    let given = form.raw("max_age")?;
    if !given.bytes().all(|byte| byte.is_ascii_digit()) {
        form.malformed = true;
        return None;
    }
    // 数字だけなので、読めないのは大きすぎるときに限る
    let seconds = given.parse().unwrap_or(MAX_AGE_LIMIT).min(MAX_AGE_LIMIT);
    Some(converted(model::Duration::parse(seconds)))
}
