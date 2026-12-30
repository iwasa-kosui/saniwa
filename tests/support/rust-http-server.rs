// HTTP の適合検査を受けるサーバー。約束は http-cases.ts に書いてある

use saniwa_session::runtime::{Int, Set};
use saniwa_session::session::*;
use saniwa_session_standard::http::*;
use saniwa_session_standard::jose::BoxError;
use saniwa_session_standard::rs256::{Rs256Signer, RsaPrivateKey, RsaPublicKey};
use saniwa_session_standard::server::{ServerOptions, serve};
use saniwa_session_standard::{MemoryStore, Plugins, StandardExterns, empty_state};
use serde_json::{Value, json};
use std::fs;
use std::io::Read;
use std::sync::Mutex;
use std::sync::atomic::{AtomicI64, Ordering};
use std::thread;

struct Screen;

impl Host for Screen {
    fn interact(&self, interaction: Interaction) -> Result<HttpResponse, BoxError> {
        let Interaction { request_id, operation, request } = interaction;
        let shown: [(&str, Value); 6] = [
            ("requestId", request_id.as_str().into()),
            ("operation", format!("{operation:?}").into()),
            ("maxAge", request.max_age.map(|age| age.seconds().get()).into()),
            ("hint", request.id_token_hint.as_ref().map(AccountId::as_str).into()),
            ("nonce", request.nonce.as_ref().map(Nonce::as_str).into()),
            ("state", request.client_state.as_ref().map(ClientState::as_str).into()),
        ];
        let fields: Vec<String> = shown.iter().map(|(name, value)| format!("\"{name}\":{value}")).collect();
        let response = HttpResponse { status: 200, headers: vec![], body: format!("{{{}}}", fields.join(",")) };
        Ok(response.with("Content-Type", "application/json"))
    }

    fn claims(&self, account: &AccountId, _: &Set<ClaimName>) -> Result<Option<Claims>, BoxError> {
        if account.as_str() != "alice" {
            return Ok(None);
        }
        let Value::Object(claims) = json!({
            "sub": "mallory",
            "internal": "x",
            "name": "Alice \u{1f600} <a>&\u{2028}",
            "nickname": "",
            "gender": null,
            "updated_at": 1_700_000_000,
            "email": "alice@example.com",
            "email_verified": false,
            "address": { "country": "JP", "locality": "Tokyo" },
            "phone_number": "+81 3 0000 0000",
        }) else {
            return Err("クレームがオブジェクトではありません".into());
        };
        Ok(Some(claims))
    }

    fn on_error(&self, error: BoxError) {
        eprintln!("{error}");
    }
}

static NOW: AtomicI64 = AtomicI64::new(0);
static COUNT: AtomicI64 = AtomicI64::new(0);

fn clock() -> Int {
    Int::new(NOW.load(Ordering::SeqCst))
}

fn new_id() -> String {
    format!("id-{:040}", COUNT.fetch_add(1, Ordering::SeqCst) + 1)
}

fn account(name: &str) -> AccountId {
    AccountId::parse(name).unwrap()
}

type Op = OpenIdProvider<StandardExterns, fn() -> Int, fn() -> String, MemoryStore>;

fn make(name: &str) -> Op {
    NOW.store(1_800_000_000, Ordering::SeqCst);
    COUNT.store(0, Ordering::SeqCst);
    let pem = |name| fs::read_to_string(std::env::var(name).unwrap()).unwrap();
    let current = RsaPrivateKey::from_pem(&pem("SANIWA_HTTP_KEY")).unwrap();
    let retired = RsaPublicKey::from_pem(&pem("SANIWA_HTTP_RETIRED")).unwrap();
    let mut config = Config {
        code_lifetime: Duration::parse(60).unwrap(),
        access_token_lifetime: Duration::parse(120).unwrap(),
        ..Config::model_checking()
    };
    if name == "tenant" {
        let uri = |path: &str| ServerUri::parse(format!("https://login.example/tenant{path}")).unwrap();
        config.issuer = uri("");
        config.endpoints = Endpoints {
            authorization: uri("/authorize"),
            token: uri("/token"),
            user_info: uri("/userinfo"),
            jwks: uri("/jwks"),
        };
    }
    let mut state = empty_state(OpSettings { pkce: PkceRequirement::AllClients });
    state.accounts = Set::from([account("alice")]);
    let plugins =
        Plugins { externs: StandardExterns, clock: clock as _, new_id: new_id as _, store: MemoryStore::new(state) };
    OpenIdProvider::new(plugins, config, Box::new(Rs256Signer::new(current, [retired])), Box::new(Screen)).unwrap()
}

fn app(op: &Mutex<Op>, request: &HttpRequest) -> HttpResponse {
    let mut op = op.lock().unwrap();
    let nothing = HttpResponse { status: 204, headers: vec![], body: String::new() };
    let parts: Vec<&str> = request.target.split('/').skip(1).collect();
    let acted = match parts[..] {
        ["test", "reset", name] => {
            *op = make(name);
            return nothing;
        }
        ["test", "clock", now] => {
            NOW.store(now.parse().unwrap(), Ordering::SeqCst);
            return nothing;
        }
        ["screen", "logout", _, name] => {
            op.logout(request, account(name)).unwrap();
            return nothing;
        }
        ["screen", "login", id, name] => op.login(request, id, account(name)),
        ["screen", "selectAccount", id, name] => op.select_account(request, id, account(name)),
        ["screen", "register", id, name] => op.register(request, id, account(name)),
        ["screen", "consent", id, _] => op.consent(request, id),
        ["screen", "cancel", id, _] => op.cancel(request, id),
        _ => return op.handle(request),
    };
    match acted.unwrap() {
        Acted::Responded(response) => response,
        Acted::Refused(ActRefusal::Refused(reason)) => HttpResponse::text(403, format!("{reason:?}")),
        Acted::Refused(ActRefusal::UnknownRequest) => HttpResponse::text(403, "UnknownRequest"),
    }
}

fn main() {
    thread::spawn(|| {
        let _ = std::io::stdin().read_to_end(&mut vec![]);
        std::process::exit(0);
    });
    let op = Mutex::new(make("root"));
    let runtime = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
    runtime.block_on(async {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        println!("{}", listener.local_addr().unwrap().port());
        serve(listener, move |request| app(&op, request), ServerOptions::default()).await
    });
}
