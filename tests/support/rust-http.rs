// HTTP のプラグインの試験。リクエストはすべて、127.0.0.1 のソケットを通す。SANIWA_SHARED の keys に、試験用の鍵を置く

use base64::Engine;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use ring::signature::{RSA_PKCS1_2048_8192_SHA256, RsaPublicKeyComponents};
use saniwa_session::runtime::{Int, Set};
use saniwa_session::session::*;
use saniwa_session_standard::http::*;
use saniwa_session_standard::jose::*;
use saniwa_session_standard::rs256::*;
use saniwa_session_standard::server::*;
use saniwa_session_standard::sqlite::SqliteDb;
use saniwa_session_standard::storage::{EntryStore, seed};
use saniwa_session_standard::*;
use serde_json::{Value, json};
use std::fmt::Debug;
use std::fs;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::sync::{Arc, Mutex, mpsc};
use std::thread;
use std::time::{SystemTime, UNIX_EPOCH};

const VERIFIER: &str = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"; // RFC 7636 Appendix B
const CHALLENGE: &str = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const CALLBACK: &str = "https://client.example/callback";
const SECRET: &str = "secret-of-client-1-abcdefghijklmnopqrstuvwx";
const FORM: (&str, &str) = ("Content-Type", "application/x-www-form-urlencoded");

fn key_text(name: &str) -> String {
    let shared = PathBuf::from(std::env::var("SANIWA_SHARED").expect("SANIWA_SHARED がありません"));
    fs::read_to_string(shared.join("keys").join(name)).unwrap()
}

fn signer(name: &str) -> Rs256Signer {
    Rs256Signer::new(RsaPrivateKey::from_pem(&key_text(name)).unwrap(), [])
}

fn id<T, E: Debug>(parse: fn(String) -> Result<T, E>, text: &str) -> T {
    parse(text.to_owned()).unwrap()
}

fn alice() -> AccountId {
    id(AccountId::parse, "alice")
}

fn settings() -> OpSettings {
    OpSettings { pkce: PkceRequirement::AllClients }
}

fn with_alice(state: &SessionState) -> SessionState {
    SessionState { accounts: state.accounts.union(&Set::from([alice()])), ..state.clone() }
}

fn config() -> Config {
    Config {
        code_lifetime: Duration::parse(60).unwrap(),
        access_token_lifetime: Duration::parse(600).unwrap(),
        ..Config::model_checking()
    }
}

#[derive(Default)]
struct Screen {
    errors: Arc<Mutex<Vec<String>>>,
    /// `claims` に渡った、アカウントとクレームの名前
    asked: Arc<Mutex<Vec<String>>>,
}

impl Host for Screen {
    fn interact(&self, interaction: Interaction) -> Result<HttpResponse, BoxError> {
        let operation = format!("{:?}", interaction.operation);
        let shown = json!({ "requestId": interaction.request_id.as_str(), "operation": operation });
        Ok(HttpResponse { status: 200, headers: vec![], body: shown.to_string() }
            .with("Content-Type", "application/json"))
    }

    /// bob はもう無く、carol の属性は読めない
    fn claims(&self, account: &AccountId, names: &Set<ClaimName>) -> Result<Option<Claims>, BoxError> {
        let names: Vec<&str> = names.iter().map(ClaimName::as_str).collect();
        self.asked.lock().unwrap().push(format!("{} {}", account.as_str(), names.join(",")));
        match account.as_str() {
            "alice" => Ok(json!({ "sub": "mallory", "name": "Alice", "nickname": "", "email": "alice@example.com" })
                .as_object()
                .cloned()),
            "bob" => Ok(None),
            _ => Err("接続先 ldap.internal に失敗".into()),
        }
    }

    fn on_error(&self, error: BoxError) {
        self.errors.lock().unwrap().push(error.to_string());
    }
}

/// 保存先の型によらない OP
trait Op: Send + Sync {
    fn handle(&self, request: &HttpRequest) -> HttpResponse;
    fn login(&self, request: &HttpRequest, request_id: &str, account: AccountId) -> Result<Acted, BoxError>;
    fn register(&self, request: &HttpRequest, request_id: &str, account: AccountId) -> Result<Acted, BoxError>;
    fn select_account(&self, request: &HttpRequest, request_id: &str, account: AccountId) -> Result<Acted, BoxError>;
    fn consent(&self, request: &HttpRequest, request_id: &str) -> Result<Acted, BoxError>;
    fn cancel(&self, request: &HttpRequest, request_id: &str) -> Result<Acted, BoxError>;
    fn logout(&self, request: &HttpRequest, account: AccountId) -> Result<(), BoxError>;
}

type StandardOp<S> = OpenIdProvider<StandardExterns, fn() -> Int, fn() -> String, S>;

impl<S: Store<Error: Into<BoxError>> + Send + Sync> Op for StandardOp<S> {
    fn handle(&self, request: &HttpRequest) -> HttpResponse {
        self.handle(request)
    }
    fn login(&self, request: &HttpRequest, request_id: &str, account: AccountId) -> Result<Acted, BoxError> {
        self.login(request, request_id, account)
    }
    fn register(&self, request: &HttpRequest, request_id: &str, account: AccountId) -> Result<Acted, BoxError> {
        self.register(request, request_id, account)
    }
    fn select_account(&self, request: &HttpRequest, request_id: &str, account: AccountId) -> Result<Acted, BoxError> {
        self.select_account(request, request_id, account)
    }
    fn consent(&self, request: &HttpRequest, request_id: &str) -> Result<Acted, BoxError> {
        self.consent(request, request_id)
    }
    fn cancel(&self, request: &HttpRequest, request_id: &str) -> Result<Acted, BoxError> {
        self.cancel(request, request_id)
    }
    fn logout(&self, request: &HttpRequest, account: AccountId) -> Result<(), BoxError> {
        self.logout(request, account)
    }
}

/// 試験の間、別のスレッドで動くサーバー
struct Site {
    op: Arc<dyn Op>,
    address: SocketAddr,
    errors: Arc<Mutex<Vec<String>>>,
    asked: Arc<Mutex<Vec<String>>>,
}

fn listen(
    handle: impl Fn(&HttpRequest) -> HttpResponse + Send + Sync + 'static,
    errors: Arc<Mutex<Vec<String>>>,
) -> SocketAddr {
    let (sender, receiver) = mpsc::channel();
    thread::spawn(move || {
        let runtime = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        runtime.block_on(async {
            let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
            sender.send(listener.local_addr().unwrap()).unwrap();
            let on_error = Arc::new(move |error: BoxError| errors.lock().unwrap().push(error.to_string()));
            serve(listener, handle, ServerOptions { on_error, ..ServerOptions::default() }).await
        });
    });
    receiver.recv().unwrap()
}

fn site_of<S>(store: S, config: Config) -> Result<Site, SetupError>
where
    S: Store<Error: Into<BoxError>> + Send + Sync + 'static,
{
    let screen = Screen::default();
    let (errors, asked) = (Arc::clone(&screen.errors), Arc::clone(&screen.asked));
    let signer = Box::new(self::signer("current.pem"));
    let op: Arc<dyn Op> = Arc::new(OpenIdProvider::new(standard_plugins(store), config, signer, Box::new(screen))?);
    let served = Arc::clone(&op);
    // ログインと同意の画面を持つ、OP を組み込む側のサーバー
    let app = move |request: &HttpRequest| {
        if request.target != "/screen" {
            return served.handle(request);
        }
        let shown: Value = serde_json::from_str(&request.body).unwrap();
        let request_id = shown["requestId"].as_str().unwrap();
        let acted = match shown["operation"].as_str() {
            Some("Login") => served.login(request, request_id, alice()),
            _ => served.consent(request, request_id),
        };
        match acted.unwrap() {
            Acted::Responded(response) => response,
            Acted::Refused(reason) => HttpResponse::text(403, format!("{reason:?}")),
        }
    };
    let address = listen(app, Arc::clone(&errors));
    Ok(Site { op, address, errors, asked })
}

/// メモリと、要素ごとの保存先の両方で実行する
fn for_each_store(run: impl Fn(&dyn Fn(Config) -> Site)) {
    run(&|config| site_of(MemoryStore::new(with_alice(&empty_state(settings()))), config).unwrap());
    run(&|config| {
        let store = EntryStore::new(SqliteDb::open_in_memory().unwrap(), settings());
        seed(&store, with_alice).unwrap();
        site_of(store, config).unwrap()
    });
}

fn exchange_raw(address: SocketAddr, raw: &[u8]) -> HttpResponse {
    let mut stream = TcpStream::connect(address).unwrap();
    stream.write_all(raw).unwrap();
    let mut received = vec![];
    stream.read_to_end(&mut received).unwrap();
    let received = String::from_utf8(received).unwrap();
    let (head, body) = received.split_once("\r\n\r\n").unwrap();
    let mut lines = head.split("\r\n");
    let status = lines.next().unwrap().split(' ').nth(1).unwrap().parse().unwrap();
    let headers =
        lines.map(|line| line.split_once(": ").unwrap()).map(|(name, value)| (name.to_owned(), value.to_owned()));
    HttpResponse { status, headers: headers.collect(), body: body.to_owned() }
}

fn header<'a>(response: &'a HttpResponse, name: &str) -> Option<&'a str> {
    let mut found = response.headers.iter().filter(|(given, _)| given.eq_ignore_ascii_case(name));
    let value = found.next().map(|(_, value)| value.as_str());
    assert!(found.next().is_none(), "{name} が重複しています");
    value
}

impl Site {
    fn send(&self, method: &str, target: &str, headers: &[(&str, &str)], body: &str) -> HttpResponse {
        let headers: String = headers.iter().map(|(name, value)| format!("{name}: {value}\r\n")).collect();
        let length = body.len();
        let raw = format!(
            "{method} {target} HTTP/1.1\r\nHost: op.example\r\nConnection: close\r\nContent-Length: {length}\r\n{headers}\r\n{body}"
        );
        exchange_raw(self.address, raw.as_bytes())
    }

    fn get(&self, target: &str) -> HttpResponse {
        self.send("GET", target, &[], "")
    }

    fn authorize(&self, changed: &[(&str, Option<&str>)]) -> HttpResponse {
        self.get(&format!("/authorize?{}", query(changed)))
    }

    fn token(&self, authorization: Option<&str>, body: &str) -> HttpResponse {
        let headers: Vec<_> =
            std::iter::once(FORM).chain(authorization.map(|value| ("Authorization", value))).collect();
        self.send("POST", "/token", &headers, body)
    }

    /// ログインと同意を済ませて、認可応答を得る
    fn sign_in(&self, changed: &[(&str, Option<&str>)]) -> (HttpResponse, String) {
        let first = self.authorize(changed);
        let cookie = cookie_of(&first);
        let mut response = first;
        while response.status == 200 {
            response = self.send("POST", "/screen", &[("Cookie", &cookie)], &response.body);
        }
        assert_eq!(response.status, 303, "{}", response.body);
        (response, cookie)
    }

    fn user_info(&self, access_token: &str) -> HttpResponse {
        self.send("GET", "/userinfo", &[("Authorization", &format!("Bearer {access_token}"))], "")
    }

    fn issue(&self) -> String {
        parameter(&self.sign_in(&[]).0, "code").unwrap()
    }

    fn error_of(&self, target: &str) -> String {
        let response = self.get(target);
        assert_eq!(response.status, 303, "{target}");
        assert!(header(&response, "location").unwrap().starts_with(&format!("{CALLBACK}?")), "{target}");
        assert_eq!(parameter(&response, "code"), None);
        assert_eq!(parameter(&response, "iss").as_deref(), Some("https://op.example"));
        parameter(&response, "error").unwrap()
    }
}

/// 操作だけを直接呼び出すときの、ブラウザのリクエスト
fn at(cookie: &str) -> HttpRequest {
    let headers = vec![("cookie".to_owned(), cookie.to_owned())];
    HttpRequest { method: "GET".to_owned(), target: "/".to_owned(), headers, body: String::new() }
}

fn encode(text: &str) -> String {
    let encode =
        |byte: u8| if byte.is_ascii_alphanumeric() { char::from(byte).to_string() } else { format!("%{byte:02X}") };
    text.bytes().map(encode).collect()
}

fn decode(text: &str) -> String {
    let mut parts = text.split('%');
    let mut bytes = parts.next().unwrap().replace('+', " ").into_bytes();
    for part in parts {
        bytes.push(u8::from_str_radix(&part[..2], 16).unwrap());
        bytes.extend(part[2..].replace('+', " ").bytes());
    }
    String::from_utf8(bytes).unwrap()
}

fn form(standard: &[(&str, &str)], changed: &[(&str, Option<&str>)]) -> String {
    let kept = standard.iter().filter(|(name, _)| !changed.iter().any(|(other, _)| other == name));
    let added = changed.iter().filter_map(|(name, value)| Some((name, (*value)?)));
    let all = kept.map(|(name, value)| (name, *value)).chain(added);
    all.map(|(name, value)| format!("{name}={}", encode(value))).collect::<Vec<_>>().join("&")
}

fn query(changed: &[(&str, Option<&str>)]) -> String {
    let standard = [
        ("response_type", "code"),
        ("client_id", "c1"),
        ("redirect_uri", CALLBACK),
        ("scope", "openid profile"),
        ("state", "a b&c=d"),
        ("nonce", "n-0S6"),
        ("code_challenge", CHALLENGE),
        ("code_challenge_method", "S256"),
    ];
    form(&standard, changed)
}

fn exchange_body(code: &str, changed: &[(&str, Option<&str>)]) -> String {
    let standard =
        [("grant_type", "authorization_code"), ("code", code), ("redirect_uri", CALLBACK), ("code_verifier", VERIFIER)];
    form(&standard, changed)
}

fn basic(client: &str, password: &str) -> String {
    format!("Basic {}", STANDARD.encode(format!("{}:{}", encode(client), encode(password))))
}

fn parameters(response: &HttpResponse) -> Vec<(String, String)> {
    let (_, query) = header(response, "location").unwrap().split_once('?').unwrap();
    query
        .split('&')
        .map(|part| part.split_once('=').unwrap())
        .map(|(name, value)| (decode(name), decode(value)))
        .collect()
}

fn parameter(response: &HttpResponse, name: &str) -> Option<String> {
    parameters(response).into_iter().find(|(found, _)| found == name).map(|(_, value)| value)
}

fn cookie_of(response: &HttpResponse) -> String {
    header(response, "set-cookie").unwrap().split(';').next().unwrap().to_owned()
}

fn json_of(response: &HttpResponse) -> Value {
    serde_json::from_str(&response.body).unwrap()
}

fn request_id_of(response: &HttpResponse) -> String {
    json_of(response)["requestId"].as_str().unwrap().to_owned()
}

fn now() -> i64 {
    i64::try_from(SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs()).unwrap()
}

fn responded(acted: Result<Acted, BoxError>) -> HttpResponse {
    match acted.unwrap() {
        Acted::Responded(response) => response,
        Acted::Refused(reason) => panic!("{reason:?}"),
    }
}

fn refusal(acted: Result<Acted, BoxError>) -> ActRefusal {
    match acted.unwrap() {
        Acted::Responded(response) => panic!("{}", response.status),
        Acted::Refused(reason) => reason,
    }
}

#[test]
fn a_code_flow_runs_from_discovery_to_the_id_token() {
    for_each_store(|open| {
        let site = open(config());
        let before = now();
        let discovery = site.get("/.well-known/openid-configuration");
        assert_eq!(header(&discovery, "content-type"), Some("application/json"));
        assert_eq!(header(&discovery, "access-control-allow-origin"), Some("*"));
        let expected = json!({
            "issuer": "https://op.example",
            "authorization_endpoint": "https://op.example/authorize",
            "token_endpoint": "https://op.example/token",
            "jwks_uri": "https://op.example/jwks",
            "userinfo_endpoint": "https://op.example/userinfo",
            "scopes_supported": ["address", "email", "openid", "phone", "profile"],
            "claims_supported": [
                "address", "birthdate", "email", "email_verified", "family_name", "gender", "given_name", "locale",
                "middle_name", "name", "nickname", "phone_number", "phone_number_verified", "picture",
                "preferred_username", "profile", "sub", "updated_at", "website", "zoneinfo",
            ],
            "response_types_supported": ["code"],
            "response_modes_supported": ["query"],
            "grant_types_supported": ["authorization_code"],
            "subject_types_supported": ["public"],
            "id_token_signing_alg_values_supported": ["RS256"],
            "token_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post", "none"],
            "code_challenge_methods_supported": ["S256"],
            "prompt_values_supported": ["consent", "create", "login", "none", "select_account"],
            "request_parameter_supported": false,
            "request_uri_parameter_supported": false,
            "authorization_response_iss_parameter_supported": true,
        });
        assert_eq!(json_of(&discovery), expected);

        let first = site.authorize(&[]);
        assert_eq!(first.status, 200);
        let set_cookie = header(&first, "set-cookie").unwrap();
        let browser = set_cookie.strip_prefix("__Host-op_browser=").unwrap();
        let (browser, attributes) = browser.split_once("; ").unwrap();
        assert!(browser.len() == 43 && browser.bytes().all(|b| b.is_ascii_alphanumeric() || b"_-".contains(&b)));
        assert_eq!(attributes, "Path=/; Secure; HttpOnly; SameSite=Lax");
        let cookie = cookie_of(&first);
        assert_eq!(json_of(&first)["operation"], "Login");
        let second = site.send("POST", "/screen", &[("Cookie", &cookie)], &first.body);
        assert_eq!(json_of(&second)["operation"], "Consent");
        let redirected = site.send("POST", "/screen", &[("Cookie", &cookie)], &second.body);
        assert_eq!(redirected.status, 303);
        assert_eq!(header(&redirected, "cache-control"), Some("no-store"));
        assert!(header(&redirected, "location").unwrap().starts_with(&format!("{CALLBACK}?")));
        assert_eq!(parameter(&redirected, "state").as_deref(), Some("a b&c=d"));
        assert_eq!(parameter(&redirected, "iss").as_deref(), Some("https://op.example"));
        assert_eq!(parameter(&redirected, "error"), None);

        let body = exchange_body(&parameter(&redirected, "code").unwrap(), &[]);
        let exchanged = site.token(Some(&basic("c1", SECRET)), &body);
        assert_eq!(exchanged.status, 200);
        assert_eq!(header(&exchanged, "cache-control"), Some("no-store"));
        assert_eq!(header(&exchanged, "pragma"), Some("no-cache"));
        let tokens = json_of(&exchanged);
        let names: Vec<&String> = tokens.as_object().unwrap().keys().collect();
        assert_eq!(names, ["access_token", "expires_in", "id_token", "scope", "token_type"]);
        assert_eq!((&tokens["token_type"], &tokens["scope"]), (&json!("Bearer"), &json!("openid profile")));
        assert_eq!(tokens["expires_in"], 600);
        let profile = site.user_info(tokens["access_token"].as_str().unwrap());
        assert_eq!((profile.status, profile.body.as_str()), (200, r#"{"sub":"alice","name":"Alice"}"#));
        assert_eq!(header(&profile, "cache-control"), Some("no-store"));

        // 検証は、実装の verify を使わず、公開された鍵だけで行う
        let keys = json_of(&site.get("/jwks"));
        let jwt = tokens["id_token"].as_str().unwrap();
        let (input, signature) = jwt.rsplit_once('.').unwrap();
        let (head, payload) = input.split_once('.').unwrap();
        let bytes = |text: &str| URL_SAFE_NO_PAD.decode(text).unwrap();
        let head: Value = serde_json::from_slice(&bytes(head)).unwrap();
        assert_eq!(head["alg"], "RS256");
        let jwk = keys["keys"].as_array().unwrap().iter().find(|key| key["kid"] == head["kid"]).unwrap();
        let key = RsaPublicKeyComponents { n: bytes(jwk["n"].as_str().unwrap()), e: bytes(jwk["e"].as_str().unwrap()) };
        key.verify(&RSA_PKCS1_2048_8192_SHA256, input.as_bytes(), &bytes(signature)).unwrap();
        let claims: Value = serde_json::from_slice(&bytes(payload)).unwrap();
        assert_eq!((&claims["iss"], &claims["sub"]), (&json!("https://op.example"), &json!("alice")));
        assert_eq!((&claims["aud"], &claims["nonce"]), (&json!("c1"), &json!("n-0S6")));
        let time = |name: &str| claims[name].as_i64().unwrap();
        assert_eq!(time("exp") - time("iat"), 3_600);
        assert!(before <= time("auth_time") && time("auth_time") <= time("iat"));

        let replayed = site.token(Some(&basic("c1", SECRET)), &body);
        assert_eq!((replayed.status, replayed.body.as_str()), (400, r#"{"error":"invalid_grant"}"#));
    });
}

#[test]
fn a_known_browser_gets_a_code_without_a_screen() {
    for_each_store(|open| {
        let site = open(config());
        let (_, cookie) = site.sign_in(&[]);
        let target = format!("/authorize?{}", query(&[("prompt", Some("none")), ("state", None)]));
        for cookies in [
            vec![("Cookie", cookie.clone())],
            vec![("Cookie", "a=b".to_owned()), ("Cookie", format!("c;\t{cookie} ; d=e"))],
        ] {
            let cookies: Vec<(&str, &str)> = cookies.iter().map(|(name, value)| (*name, value.as_str())).collect();
            let again = site.send("GET", &target, &cookies, "");
            assert_eq!(again.status, 303);
            assert_eq!(header(&again, "set-cookie"), None);
            let names: Vec<String> = parameters(&again).into_iter().map(|(name, _)| name).collect();
            assert_eq!(names, ["code", "iss"]);
        }
        // 読めない Cookie は、初めて来たブラウザとして扱う
        for broken in
            [format!("{cookie}x"), cookie.replace('=', "=="), format!("x{cookie}"), "__Host-op_browser=".to_owned()]
        {
            let again = site.send("GET", &target, &[("Cookie", &broken)], "");
            assert_eq!(parameter(&again, "error").as_deref(), Some("login_required"), "{broken}");
            assert!(header(&again, "set-cookie").is_some());
        }
        site.op.logout(&at(&cookie), alice()).unwrap();
        let again = site.send("GET", &target, &[("Cookie", &cookie)], "");
        assert_eq!(parameter(&again, "error").as_deref(), Some("login_required"));
    });
}

#[test]
fn a_large_body_is_refused() {
    for_each_store(|open| {
        let site = open(config());
        for size in [65_537, 70_000, 900_000] {
            let refused = site.send("POST", "/token", &[FORM], &"a".repeat(size));
            assert_eq!((refused.status, refused.body.as_str()), (413, "Content Too Large"));
        }
        assert_eq!(site.send("POST", "/token", &[FORM], &"a".repeat(65_536)).status, 400);
        let chunk = format!("{:x}\r\n{}\r\n", 40_000, "a".repeat(40_000));
        let raw =
            format!("POST /token HTTP/1.1\r\nHost: a\r\nTransfer-Encoding: chunked\r\n\r\n{chunk}{chunk}0\r\n\r\n");
        assert_eq!(exchange_raw(site.address, raw.as_bytes()).status, 413);
    });
}

#[test]
fn an_unknown_destination_is_never_redirected_to() {
    for_each_store(|open| {
        let site = open(config());
        let targets = [
            query(&[("client_id", None)]),
            query(&[("client_id", Some(""))]),
            query(&[("client_id", Some("unknown"))]),
            format!("{}&client_id=c1", query(&[])),
            query(&[("redirect_uri", None)]),
            query(&[("redirect_uri", Some("https://attacker.example/callback"))]),
            format!("{}&redirect_uri={}", query(&[]), encode(CALLBACK)),
            query(&[("redirect_uri", Some("javascript:alert(1)"))]),
            query(&[("redirect_uri", Some(&format!("{CALLBACK}/../x")))]),
        ];
        for target in targets {
            let response = site.get(&format!("/authorize?{target}"));
            assert_eq!(response.status, 400, "{target}");
            assert_eq!(header(&response, "location"), None, "{target}");
        }
    });
}

#[test]
fn wrong_parameters_return_the_matching_error() {
    for_each_store(|open| {
        let site = open(config());
        let long = "n".repeat(513);
        let cases: [(&str, Option<&str>, &str); 18] = [
            ("response_type", None, "invalid_request"),
            ("response_type", Some("token"), "unsupported_response_type"),
            ("scope", None, "invalid_scope"),
            ("scope", Some("profile"), "invalid_scope"),
            ("code_challenge_method", None, "invalid_request"),
            ("code_challenge_method", Some("plain"), "invalid_request"),
            ("code_challenge", None, "invalid_request"),
            ("code_challenge", Some("short"), "invalid_request"),
            ("request", Some("x"), "request_not_supported"),
            ("request_uri", Some("https://client.example/request"), "request_uri_not_supported"),
            ("response_mode", Some("fragment"), "invalid_request"),
            ("max_age", Some("-1"), "invalid_request"),
            ("max_age", Some("+1"), "invalid_request"),
            ("max_age", Some("１"), "invalid_request"),
            ("id_token_hint", Some("x.y.z"), "invalid_request"),
            ("nonce", Some(&long), "invalid_request"),
            ("prompt", Some("none"), "login_required"),
            ("prompt", Some("none login"), "invalid_request"),
        ];
        for (name, value, error) in cases {
            assert_eq!(site.error_of(&format!("/authorize?{}", query(&[(name, value)]))), error, "{name} {value:?}");
        }
    });
}

#[test]
fn repeated_and_unreadable_parameters_are_refused() {
    for_each_store(|open| {
        let site = open(config());
        for added in
            ["&nonce=other", "&unknown=1&unknown=1", "&display=%zz", "&display=%2", "&%ff=1", "&nonce=", "&a=%C3&a"]
        {
            assert_eq!(site.error_of(&format!("/authorize?{}{added}", query(&[]))), "invalid_request", "{added}");
        }
        let repeated = site.get(&format!("/authorize?{}&state=second", query(&[])));
        assert_eq!(parameter(&repeated, "error").as_deref(), Some("invalid_request"));
        assert_eq!(parameter(&repeated, "state"), None);
    });
}

#[test]
fn unknown_and_empty_parameters_are_ignored() {
    for_each_store(|open| {
        let site = open(config());
        let added = "&unknown=1&max_age=&request=&response_mode=query&&";
        assert_eq!(site.get(&format!("/authorize?{}{added}", query(&[]))).status, 200);
        for max_age in ["2592000", &"9".repeat(400), "0"] {
            assert_eq!(site.authorize(&[("max_age", Some(max_age))]).status, 200);
        }
    });
}

fn with_client(client: &str, change: impl Fn(ClientRegistration) -> ClientRegistration) -> Config {
    let config = config();
    let first = config.registered_clients[&id(ClientId::parse, "c1")].clone();
    let registered_clients = config.registered_clients.put(id(ClientId::parse, client), change(first));
    Config { registered_clients, ..config }
}

#[test]
fn the_query_of_the_redirect_uri_is_kept() {
    for_each_store(|open| {
        let uri = format!("{CALLBACK}?tenant=1");
        let redirect_uris = Set::from([id(RedirectUri::parse, &uri)]);
        let site =
            open(with_client("c1", |first| ClientRegistration { redirect_uris: redirect_uris.clone(), ..first }));
        let response = site.authorize(&[("redirect_uri", Some(&uri)), ("prompt", Some("none"))]);
        let expected =
            format!("{CALLBACK}?tenant=1&error=login_required&state=a+b%26c%3Dd&iss=https%3A%2F%2Fop.example");
        assert_eq!(header(&response, "location"), Some(expected.as_str()));
    });
}

#[test]
fn a_posted_request_becomes_a_get() {
    for_each_store(|open| {
        let site = open(config());
        let posted = site.send("POST", "/authorize", &[FORM], &format!("{}&x=#\r\n日", query(&[])));
        assert_eq!(posted.status, 303);
        let location = format!("/authorize?{}&x=%23%0D%0A%E6%97%A5", query(&[]));
        assert_eq!(header(&posted, "location"), Some(location.as_str()));
        assert_eq!(site.get(&location).status, 200);
        assert_eq!(site.send("POST", "/authorize", &[], &query(&[])).status, 415);
        let typed = |value| site.send("POST", "/authorize", &[("Content-Type", value)], &query(&[])).status;
        assert_eq!(typed("Application/X-WWW-Form-Urlencoded ; charset=utf-8"), 303);
        assert_eq!(typed("application/x-www-form-urlencodedx"), 415);
        let refused = site.send("PUT", "/authorize", &[], "");
        assert_eq!((refused.status, header(&refused, "allow")), (405, Some("GET, POST")));
    });
}

#[test]
fn an_id_token_hint_names_the_expected_account() {
    for_each_store(|open| {
        let site = open(config());
        let hint = |key: &str, issuer: &str, subject: &str| {
            signer(key).sign(&[("iss", issuer.into()), ("sub", subject.into()), ("exp", 1.into())]).unwrap()
        };
        let first = site.authorize(&[("id_token_hint", Some(&hint("current.pem", "https://op.example", "bob")))]);
        assert_eq!(first.status, 200);
        let acted = responded(site.op.login(&at(&cookie_of(&first)), &request_id_of(&first), alice()));
        assert_eq!(parameter(&acted, "error").as_deref(), Some("login_required"));
        for jwt in [
            hint("other.pem", "https://op.example", "alice"),
            hint("current.pem", "https://other.example", "alice"),
            hint("current.pem", "https://op.example", ""),
        ] {
            let target = format!("/authorize?{}", query(&[("id_token_hint", Some(&jwt))]));
            assert_eq!(site.error_of(&target), "invalid_request");
        }
    });
}

#[test]
fn only_the_browser_that_started_can_act() {
    for_each_store(|open| {
        let site = open(config());
        let (mine, other) = (site.authorize(&[]), site.authorize(&[]));
        let (rid, cookie) = (request_id_of(&mine), cookie_of(&mine));
        let wrong = ActRefusal::Refused(Refusal::WrongBrowser);
        assert_eq!(refusal(site.op.login(&at(&cookie_of(&other)), &rid, alice())), wrong);
        assert_eq!(refusal(site.op.login(&at(""), &rid, alice())), wrong);
        assert_eq!(refusal(site.op.login(&at(&cookie), "unknown", alice())), ActRefusal::UnknownRequest);
        assert_eq!(refusal(site.op.login(&at(&cookie), "", alice())), ActRefusal::UnknownRequest);
        let cancelled = responded(site.op.cancel(&at(&cookie), &rid));
        assert_eq!(parameter(&cancelled, "error").as_deref(), Some("access_denied"));
    });
}

#[test]
fn accounts_can_be_registered_and_selected() {
    for_each_store(|open| {
        let site = open(config());
        let first = site.authorize(&[("prompt", Some("create"))]);
        assert_eq!(json_of(&first)["operation"], "Create");
        let cookie = cookie_of(&first);
        let carol = id(AccountId::parse, "carol");
        let shown = responded(site.op.register(&at(&cookie), &request_id_of(&first), carol.clone()));
        assert_eq!(json_of(&shown)["operation"], "Consent");
        let done = responded(site.op.consent(&at(&cookie), &request_id_of(&shown)));
        assert!(parameter(&done, "code").is_some());
        let target = format!("/authorize?{}", query(&[("prompt", Some("select_account"))]));
        let again = site.send("GET", &target, &[("Cookie", &cookie)], "");
        assert_eq!(json_of(&again)["operation"], "SelectAccount");
        let done = responded(site.op.select_account(&at(&cookie), &request_id_of(&again), carol));
        assert!(parameter(&done, "code").is_some());
    });
}

fn token_error(response: &HttpResponse) -> (u16, String) {
    assert_eq!(header(response, "cache-control"), Some("no-store"));
    assert_eq!(header(response, "content-type"), Some("application/json"));
    let challenge = (response.status == 401).then_some(r#"Basic realm="op", charset="UTF-8""#);
    assert_eq!(header(response, "www-authenticate"), challenge);
    (response.status, json_of(response)["error"].as_str().unwrap().to_owned())
}

#[test]
fn every_client_authentication_failure_is_invalid_client() {
    for_each_store(|open| {
        let site = open(config());
        let code = site.issue();
        let failures = [
            (Some(basic("c1", "wrong")), exchange_body(&code, &[])),
            (Some(basic("unknown", SECRET)), exchange_body(&code, &[])),
            (Some("Basic !!!".to_owned()), exchange_body(&code, &[])),
            (Some(format!("Basic {}", STANDARD.encode("c1"))), exchange_body(&code, &[])),
            (Some(format!("Basic {}", STANDARD.encode("c1:%zz"))), exchange_body(&code, &[])),
            (Some("Basic".to_owned()), exchange_body(&code, &[])),
            (Some("Bearer token".to_owned()), exchange_body(&code, &[])),
            (None, exchange_body(&code, &[])),
            (None, exchange_body(&code, &[("client_id", Some("c1"))])),
            (None, exchange_body(&code, &[("client_id", Some("c1")), ("client_secret", Some(SECRET))])),
            // 形式に合わない値も、誤った値と同じに扱う
            (None, exchange_body(&code, &[("client_id", Some("c1")), ("client_secret", Some("x"))])),
            (None, exchange_body(&code, &[("client_id", Some("c2")), ("client_secret", Some("x"))])),
        ];
        for (authorization, body) in &failures {
            let response = site.token(authorization.as_deref(), body);
            assert_eq!(token_error(&response), (401, "invalid_client".to_owned()), "{authorization:?} {body}");
        }
        // 失敗しても、コードは使える
        assert_eq!(site.token(Some(&basic("c1", SECRET)), &exchange_body(&code, &[])).status, 200);
    });
}

#[test]
fn malformed_token_requests_are_refused() {
    for_each_store(|open| {
        let site = open(config());
        let code = site.issue();
        let authorization = basic("c1", SECRET);
        let changed = |changed: &[(&str, Option<&str>)]| exchange_body(&code, changed);
        let wrong_verifier = VERIFIER.replace('d', "e");
        let other_uri = format!("{CALLBACK}/");
        let cases = [
            (format!("{}&code={code}", changed(&[])), "invalid_request"),
            (format!("{}&x=%zz", changed(&[])), "invalid_request"),
            (changed(&[("client_id", Some("c1")), ("client_secret", Some(SECRET))]), "invalid_request"),
            (changed(&[("client_id", Some("c2"))]), "invalid_request"),
            (changed(&[("redirect_uri", None)]), "invalid_request"),
            (changed(&[("code", None)]), "invalid_request"),
            (changed(&[("grant_type", None)]), "invalid_request"),
            (changed(&[("grant_type", Some("refresh_token"))]), "unsupported_grant_type"),
            (exchange_body(&"u".repeat(43), &[]), "invalid_grant"),
            (exchange_body("unknown", &[]), "invalid_request"),
            (changed(&[("code_verifier", Some(&wrong_verifier))]), "invalid_grant"),
            (changed(&[("code_verifier", None)]), "invalid_grant"),
            (changed(&[("redirect_uri", Some(&other_uri))]), "invalid_grant"),
        ];
        for (body, error) in &cases {
            assert_eq!(token_error(&site.token(Some(&authorization), body)), (400, (*error).to_owned()), "{body}");
        }
        let headers = [("Authorization", authorization.as_str()), ("Content-Type", "application/json")];
        let typed = site.send("POST", "/token", &headers, &changed(&[]));
        assert_eq!(token_error(&typed), (400, "invalid_request".to_owned()));
        let got = site.get("/token");
        assert_eq!((got.status, header(&got, "allow")), (405, Some("POST")));
        assert_eq!(site.token(Some(&authorization), &changed(&[("client_id", Some("c1"))])).status, 200);
    });
}

#[test]
fn basic_credentials_are_form_decoded() {
    for_each_store(|open| {
        let client = "c:1 é";
        let created = create_client_secret(&standard_plugins(MemoryStore::new(empty_state(settings()))));
        let password = created.secret.reveal();
        let secret = ClientAuthentication::SecretBasic(created.digest);
        let site = open(with_client(client, |first| ClientRegistration { authentication: secret.clone(), ..first }));
        let code = parameter(&site.sign_in(&[("client_id", Some(client))]).0, "code").unwrap();
        let escaped = format!("%{:02x}{}", password.as_bytes()[0], encode(&password[1..]));
        let encoded = STANDARD.encode(format!("{}:{}", encode(client).replace("%20", "+"), escaped));
        // Node.js の実装と同じく、パディングの無い値も読む
        let authorization = format!("bASIC  {}", encoded.trim_end_matches('='));
        assert_eq!(site.token(Some(&authorization), &exchange_body(&code, &[])).status, 200);
    });
}

#[test]
fn authorization_is_read_like_the_reference() {
    for_each_store(|open| {
        let site = open(config());
        let authorization = basic("c1", SECRET);
        // Node.js は、2つ目の Authorization を無視し、Base64 の余った1文字を捨てる
        let plain = STANDARD.encode(format!("c1:%73{}", &SECRET[1..]));
        assert!(!plain.ends_with('='));
        assert_eq!(plain.len() % 4, 0);
        let extra = format!("Basic {plain}A");
        for headers in [
            vec![FORM, ("Authorization", &authorization), ("Authorization", "Bearer x")],
            vec![FORM, ("Authorization", &extra)],
        ] {
            let response = site.send("POST", "/token", &headers, &exchange_body(&site.issue(), &[]));
            assert_eq!(response.status, 200, "{headers:?}");
        }
    });
}

/// 指定したアカウントを登録し、アクセストークンを得る
fn token_of(site: &Site, account: &str, scope: &str) -> String {
    let first = site.authorize(&[("prompt", Some("create")), ("scope", Some(scope))]);
    let (cookie, rid) = (cookie_of(&first), request_id_of(&first));
    responded(site.op.register(&at(&cookie), &rid, id(AccountId::parse, account)));
    let done = responded(site.op.consent(&at(&cookie), &rid));
    let body = exchange_body(&parameter(&done, "code").unwrap(), &[]);
    json_of(&site.token(Some(&basic("c1", SECRET)), &body))["access_token"].as_str().unwrap().to_owned()
}

#[test]
fn the_host_provides_only_the_consented_claims() {
    for_each_store(|open| {
        let site = open(config());
        let bodies = |scope| {
            let (response, _) = site.sign_in(&[("scope", Some(scope))]);
            let body = exchange_body(&parameter(&response, "code").unwrap(), &[]);
            let tokens = json_of(&site.token(Some(&basic("c1", SECRET)), &body));
            site.user_info(tokens["access_token"].as_str().unwrap()).body
        };
        assert_eq!(bodies("openid"), r#"{"sub":"alice"}"#);
        assert_eq!(bodies("openid email"), r#"{"sub":"alice","email":"alice@example.com"}"#);
        assert_eq!(*site.asked.lock().unwrap(), ["alice ", "alice email,email_verified"]);

        let gone = site.user_info(&token_of(&site, "bob", "openid"));
        assert_eq!((gone.status, gone.body.as_str()), (401, ""));
        assert!(header(&gone, "www-authenticate").unwrap().contains(r#"error="invalid_token""#));
        assert!(site.errors.lock().unwrap().is_empty());
        let failed = site.user_info(&token_of(&site, "carol", "openid"));
        assert_eq!((failed.status, failed.body.as_str()), (500, "Internal Server Error"));
        assert_eq!(header(&failed, "cache-control"), Some("no-store"));
        assert_eq!(*site.errors.lock().unwrap(), ["接続先 ldap.internal に失敗"]);
        // 使えないアクセストークンでは、アプリケーションに尋ねない
        let asked = site.asked.lock().unwrap().len();
        assert_eq!(site.user_info(&"u".repeat(43)).status, 401);
        assert_eq!(site.asked.lock().unwrap().len(), asked);
    });
}

#[test]
fn stored_values_have_no_plain_secrets() {
    let directory = PathBuf::from(std::env::var("SANIWA_SHARED").unwrap()).join("plain");
    fs::create_dir(&directory).unwrap();
    let store = EntryStore::new(SqliteDb::open(directory.join("op.db")).unwrap(), settings());
    seed(&store, with_alice).unwrap();
    let site = site_of(store, config()).unwrap();
    let (response, cookie) = site.sign_in(&[]);
    let code = parameter(&response, "code").unwrap();
    let exchanged = json_of(&site.token(Some(&basic("c1", SECRET)), &exchange_body(&code, &[])));
    let access_token = exchanged["access_token"].as_str().unwrap();
    let plain = [&code, access_token, cookie.split_once('=').unwrap().1, SECRET];
    assert!(plain.iter().all(|value| value.len() == 43));
    // 保存した値を読まれても、その値では認証できない
    assert_eq!(site.user_info(&parts::digest(access_token)).status, 401);
    assert_eq!(site.token(Some(&basic("c1", &parts::digest(SECRET))), &exchange_body(&code, &[])).status, 401);
    assert_eq!(site.user_info(access_token).status, 200);
    // 保存先のファイルを、書き込みの途中の記録も含めて、そのまま読む
    let mut stored = format!("{:?}", config());
    for file in fs::read_dir(&directory).unwrap() {
        stored.push_str(&String::from_utf8_lossy(&fs::read(file.unwrap().path()).unwrap()));
    }
    for value in plain {
        assert!(stored.contains(&parts::digest(value)), "ダイジェストがありません");
        assert!(!stored.contains(value), "平文があります");
    }
}

#[test]
fn a_new_client_secret_is_registered_by_its_digest() {
    let plugins = standard_plugins(MemoryStore::new(empty_state(settings())));
    let (first, second) = (create_client_secret(&plugins), create_client_secret(&plugins));
    assert_eq!(first.secret.reveal().len(), 43);
    assert_eq!(first.digest.as_str(), parts::digest(first.secret.reveal()));
    assert_ne!(first.secret, second.secret);
    assert!(!format!("{first:?}").contains(first.secret.reveal()));
}

struct BrokenStore;

impl Store for BrokenStore {
    type Error = std::io::Error;

    fn update<T>(&self, _: impl Fn(&SessionState) -> (Option<SessionState>, T)) -> Result<T, Self::Error> {
        Err(std::io::Error::other("接続先 db.internal に失敗"))
    }
}

#[test]
fn failures_reveal_neither_secrets_nor_reasons() {
    for_each_store(|open| {
        let site = open(config());
        let code = site.issue();
        let wrong = &"wrong-secret-value".repeat(3)[..43];
        let response = site.token(Some(&basic("c1", wrong)), &exchange_body(&code, &[]));
        assert_eq!(response.body, r#"{"error":"invalid_client"}"#);
        assert!(!format!("{:?}", response.headers).contains(wrong));
        assert!(site.errors.lock().unwrap().is_empty());
    });
    let broken = site_of(BrokenStore, config()).unwrap();
    let failed = broken.token(Some(&basic("c1", SECRET)), &exchange_body(&"u".repeat(43), &[]));
    assert_eq!((failed.status, failed.body.as_str()), (500, "Internal Server Error"));
    assert_eq!(header(&failed, "cache-control"), Some("no-store"));
    assert_eq!(*broken.errors.lock().unwrap(), ["接続先 db.internal に失敗"]);
}

#[test]
fn unknown_paths_and_methods_are_refused_without_details() {
    for_each_store(|open| {
        let site = open(config());
        for target in ["/", "/authorize/", "/Token", "//token", "/%74oken", "http://op.example/token", "/token/../jwks"]
        {
            let found = site.get(target);
            assert_eq!((found.status, found.body.as_str()), (404, "Not Found"), "{target}");
        }
        for target in ["/jwks", "/.well-known/openid-configuration?x"] {
            let refused = site.send("POST", target, &[], "");
            assert_eq!((refused.status, header(&refused, "allow")), (405, Some("GET")), "{target}");
            assert_eq!(site.send("HEAD", target, &[], "").status, 405);
        }
    });
}

#[test]
fn a_raw_target_keeps_the_number_sign() {
    // hyper は # とその後を捨てるので、プラグインを直接呼び出す
    let site = site_of(MemoryStore::new(with_alice(&empty_state(settings()))), config()).unwrap();
    let handle = |target: String| site.op.handle(&HttpRequest { target, ..at("") });
    assert_eq!(handle("/jwks#x".to_owned()).status, 404);
    let response = handle(format!("/authorize?{}&state=a#b", query(&[("state", None), ("prompt", Some("none"))])));
    assert_eq!(parameter(&response, "state").as_deref(), Some("a#b"));
    assert_eq!(site.get("/jwks#x").status, 200);
}

#[test]
fn a_broken_handler_becomes_an_internal_server_error() {
    let errors = Arc::new(Mutex::new(vec![]));
    let app = |request: &HttpRequest| match request.target.as_str() {
        "/panic" => panic!("規則の故障"),
        "/header" => HttpResponse::text(200, "").with("X-Broken", "a\r\nb"),
        _ => HttpResponse::text(1_000, ""),
    };
    let address = listen(app, Arc::clone(&errors));
    for (index, target) in ["/panic", "/header", "/status"].iter().enumerate() {
        let failed = exchange_raw(address, format!("GET {target} HTTP/1.1\r\nHost: a\r\n\r\n").as_bytes());
        assert_eq!((failed.status, failed.body.as_str()), (500, "Internal Server Error"), "{target}");
        assert_eq!(errors.lock().unwrap().len(), index + 1);
    }
}

#[test]
fn published_keys_have_no_private_values() {
    for_each_store(|open| {
        let response = open(config()).get("/jwks");
        assert_eq!(header(&response, "access-control-allow-origin"), Some("*"));
        let keys = json_of(&response);
        let keys = keys["keys"].as_array().unwrap();
        assert_eq!(keys.len(), 1);
        assert_eq!(keys[0].as_object().unwrap().keys().collect::<Vec<_>>(), ["alg", "e", "kid", "kty", "n", "use"]);
    });
}

#[test]
fn a_retired_key_still_verifies() {
    let old = signer("other.pem").sign(&[("sub", "alice".into())]).unwrap();
    let retired = RsaPublicKey::from_jwk(&key_text("other.jwk")).unwrap();
    assert_eq!(retired, RsaPrivateKey::from_pem(&key_text("other.pem")).unwrap().public_key());
    let rotated = Rs256Signer::new(RsaPrivateKey::from_pem(&key_text("current.pem")).unwrap(), [retired]);
    assert_eq!(rotated.verify(&old).unwrap().map(Value::Object), Some(json!({ "sub": "alice" })));
    assert_eq!(rotated.jwks().len(), 2);
    assert_eq!(rotated.jwks()[0], signer("current.pem").jwks()[0]);
    assert_eq!(rotated.jwks()[1], signer("other.pem").jwks()[0]);
    assert!(signer("current.pem").verify(&old).unwrap().is_none());
    let published = RsaPublicKey::from_pem(&key_text("public.pem")).unwrap();
    assert_eq!(published, RsaPrivateKey::from_pem(&key_text("current.pem")).unwrap().public_key());
}

#[test]
fn tampered_tokens_are_refused() {
    let signer = signer("current.pem");
    let jwt = signer.sign(&[("sub", "alice".into())]).unwrap();
    assert!(signer.verify(&jwt).unwrap().is_some());
    let [head, payload, signature] = jwt.split('.').collect::<Vec<_>>()[..] else { panic!("{jwt}") };
    let kid = &signer.jwks()[0].kid;
    let encode = |value: Value| URL_SAFE_NO_PAD.encode(value.to_string());
    let last = signature.chars().last().unwrap();
    // 256 バイトの署名の最後の文字は、下の4ビットが余る
    let loose = char::from(u8::try_from(last).unwrap() + 1);
    let forged = [
        format!("{head}.{}.{signature}", encode(json!({ "sub": "bob" }))),
        format!("{}.{payload}.", encode(json!({ "alg": "none", "kid": kid }))),
        format!("{}.{payload}.{signature}", encode(json!({ "alg": "HS256", "kid": kid }))),
        format!("{}.{payload}.{signature}", encode(json!({ "alg": "RS256", "kid": kid, "crit": null }))),
        format!("{}.{payload}.{signature}", encode(json!({ "alg": "RS256" }))),
        format!("{head}.{payload}.{signature}="),
        format!("{head}.{payload}.{}{loose}", &signature[..signature.len() - 1]),
        format!("{head}.{payload}"),
        format!("{head}.{payload}.{signature}.x"),
        String::new(),
    ];
    for jwt in forged {
        assert!(signer.verify(&jwt).unwrap().is_none(), "{jwt}");
    }
}

#[test]
fn unusable_keys_are_refused() {
    let private = |name: &str| RsaPrivateKey::from_pem(&key_text(name)).err();
    assert_eq!(private("short.pem"), Some(KeyError::Unsupported));
    assert_eq!(private("ec.pem"), Some(KeyError::Unsupported));
    assert_eq!(private("public.pem"), Some(KeyError::NotPrivate));
    assert_eq!(private("pkcs1.pem"), None);
    for name in ["short-public.pem", "ec-public.pem", "current.pem"] {
        assert_eq!(RsaPublicKey::from_pem(&key_text(name)), Err(KeyError::Unsupported), "{name}");
    }
    let pem = key_text("public.pem");
    let der = STANDARD.decode(pem.lines().filter(|line| !line.starts_with('-')).collect::<String>()).unwrap();
    // 途中で切れた値も、長さや識別子が違う値も、panic せずに拒否する
    let read = |der: &[u8]| {
        RsaPublicKey::from_pem(&format!(
            "-----BEGIN PUBLIC KEY-----\n{}\n-----END PUBLIC KEY-----\n",
            STANDARD.encode(der)
        ))
    };
    assert!(read(&der).is_ok());
    assert!((0..der.len()).all(|length| read(&der[..length]).is_err()));
    assert!(read(&[&der[..], &[0]].concat()).is_err());
    for index in 0..32 {
        let mut broken = der.clone();
        broken[index] ^= 0x01;
        assert!(read(&broken).is_err(), "{index}");
    }
    let jwk: Value = serde_json::from_str(&key_text("other.jwk")).unwrap();
    let changed = |name: &str, value: Value| {
        let mut jwk = jwk.clone();
        jwk[name] = value;
        RsaPublicKey::from_jwk(&jwk.to_string()).is_ok()
    };
    assert!(changed("x", Value::Null));
    let n = jwk["n"].as_str().unwrap();
    let zero = URL_SAFE_NO_PAD.encode([&[0][..], &URL_SAFE_NO_PAD.decode(n).unwrap()].concat());
    for (name, value) in
        [("kty", "EC"), ("n", &n[..200]), ("n", &zero), ("n", &format!("{n}=")), ("e", "AQ"), ("e", "Ag"), ("e", "")]
    {
        assert!(!changed(name, value.into()), "{name} {value}");
    }
}

#[test]
fn the_metadata_path_follows_the_issuer() {
    for_each_store(|open| {
        let uri = |path: &str| id(ServerUri::parse, &format!("https://login.example/tenant{path}"));
        let endpoints = Endpoints {
            authorization: uri("/authorize"),
            token: uri("/x/%2E./token"),
            user_info: uri("/userinfo"),
            jwks: uri("/jwks"),
        };
        for issuer in ["", "/"] {
            let site = open(Config { issuer: uri(issuer), endpoints: endpoints.clone(), ..config() });
            let response = json_of(&site.get("/tenant/.well-known/openid-configuration"));
            assert_eq!(response["issuer"], format!("https://login.example/tenant{issuer}"));
            assert_eq!(response["authorization_endpoint"], "https://login.example/tenant/authorize");
            assert_eq!(site.get("/.well-known/openid-configuration").status, 404);
            assert_eq!(site.get("/tenant/token").status, 405);
            assert_eq!((site.get("/tenant/userinfo").status, site.get("/userinfo").status), (401, 404));
        }
    });
}

struct OtherAlgorithm;

impl Signer for OtherAlgorithm {
    fn algorithm(&self) -> &str {
        "ES256"
    }
    fn sign(&self, _: &[(&str, Value)]) -> Result<String, BoxError> {
        Err("使わない".into())
    }
    fn verify(&self, _: &str) -> Result<Option<serde_json::Map<String, Value>>, BoxError> {
        Ok(None)
    }
    fn jwks(&self) -> Vec<PublicJwk> {
        vec![]
    }
}

#[test]
fn an_inconsistent_setup_does_not_start() {
    let store = || MemoryStore::new(empty_state(settings()));
    let uri = |text: &str| id(ServerUri::parse, text);
    let endpoints = |authorization: &str, token: &str| Endpoints {
        authorization: uri(authorization),
        token: uri(token),
        user_info: uri("https://a.example/userinfo"),
        jwks: uri("https://a.example/y"),
    };
    for endpoints in [
        endpoints("https://a.example/x", "https://b.example/x"),
        endpoints("https://a.example/x", "https://op.example/.well-known/openid-configuration"),
        endpoints("https://a.example/z/../x", "https://b.example/x"),
        endpoints("https://a.example/x", "https://b.example/userinfo"),
    ] {
        assert_eq!(site_of(store(), Config { endpoints, ..config() }).err(), Some(SetupError::DuplicatePaths));
    }
    let insecure = Config { issuer: uri("http://op.example"), ..config() };
    assert!(matches!(site_of(store(), insecure).err(), Some(SetupError::Config(error)) if error.setting == "issuer"));
    let op =
        OpenIdProvider::new(standard_plugins(store()), config(), Box::new(OtherAlgorithm), Box::new(Screen::default()));
    assert_eq!(op.err(), Some(SetupError::UnsupportedAlgorithm("ES256".to_owned())));
}
