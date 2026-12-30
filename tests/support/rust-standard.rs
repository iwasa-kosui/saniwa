// 標準プラグインと実行層の試験。vectors.rs は、契約のテストベクターから生成する

mod vectors;

use saniwa_session::runtime::{ConfigError, Int, Set};
use saniwa_session::session::*;
use saniwa_session_standard::*;
use std::collections::BTreeSet;
use std::marker::PhantomData;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::{Arc, Barrier};
use std::thread;
use std::time::{SystemTime, UNIX_EPOCH};
use vectors::VECTORS;

// RFC 7636 Appendix B
const VERIFIER: &str = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE: &str = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const SECRET: &str = "secret-of-client-1-abcdefghijklmnopqrstuvwx";

fn uri(text: &str) -> RedirectUri {
    RedirectUri::parse(text).unwrap()
}

fn secret(text: &str) -> ClientSecret {
    ClientSecret::parse(text).unwrap()
}

fn credentials() -> ClientCredentials {
    ClientCredentials::BasicCredentials(secret(SECRET))
}

fn config(code_lifetime: i64) -> Config {
    Config { code_lifetime: Duration::parse(code_lifetime).unwrap(), ..Config::model_checking() }
}

/// 時刻と、識別子を作る途中の失敗を操れる OP
struct Op<P> {
    provider: P,
    store: Arc<MemoryStore>,
    now: Arc<AtomicI64>,
    broken_clock: Arc<AtomicBool>,
}

type TestProvider<C> = Provider<StandardExterns, C, fn() -> String, Arc<MemoryStore>>;

fn op() -> Op<TestProvider<impl Fn() -> Int>> {
    let mut initial = empty_state(OpSettings { pkce: PkceRequirement::AllClients });
    initial.accounts = Set::from([account()]);
    let store = Arc::new(MemoryStore::new(initial));
    let now = Arc::new(AtomicI64::new(1_000));
    let broken_clock = Arc::new(AtomicBool::new(false));
    let (time, broken) = (Arc::clone(&now), Arc::clone(&broken_clock));
    let clock = move || {
        assert!(!broken.load(Ordering::SeqCst), "時計の故障");
        Int::new(time.load(Ordering::SeqCst))
    };
    let StandardPlugins { externs, new_id, store: kept, .. } = standard_plugins(Arc::clone(&store));
    let provider = Provider::new(Plugins { externs, clock, new_id, store: kept }, config(60)).unwrap();
    Op { provider, store, now, broken_clock }
}

fn account() -> AccountId {
    AccountId::parse("alice").unwrap()
}

fn client() -> ClientId {
    ClientId::parse("c1").unwrap()
}

fn exchange(code_id: &CodeId, credentials: ClientCredentials) -> ExchangeActionParams {
    ExchangeActionParams {
        code_id: code_id.clone(),
        client: client(),
        credentials,
        uri: uri("https://client.example/callback"),
        verifier: Some(CodeVerifier::parse(VERIFIER).unwrap()),
    }
}

impl<C: Fn() -> Int> Op<TestProvider<C>> {
    /// 初めて来たブラウザが、ログインと同意を経てコードを受け取る
    fn issue(&self) -> CodeId {
        let browser = BrowserId::parse("browser").unwrap();
        let Ok(started) = self.provider.start_request_action(StartRequestActionParams {
            browser: browser.clone(),
            client: client(),
            uri: uri("https://client.example/callback"),
            raw: PromptParam::parse("").unwrap(),
            max_age: None,
            hint: None,
            challenge: Some(CodeChallenge::parse(CHALLENGE).unwrap()),
            nonce: Some(Nonce::parse("n-1").unwrap()),
            client_state: Some(ClientState::parse("state-1").unwrap()),
            challenge_method: ChallengeMethodParam::parse("S256").unwrap(),
            response_type: ResponseTypeParam::parse("code").unwrap(),
            scope: ScopeParam::parse("openid").unwrap(),
            request_object: RequestObjectUse::Absent,
            malformed: false,
        });
        let rid = started.params.rid;
        let login = LoginActionInput { rid: rid.clone(), actor: browser.clone(), account: account() };
        let Ok(login) = self.provider.login_action(login);
        assert!(matches!(login.outcome, LoginActionOutcome::Applied(_)), "{:?}", login.outcome);
        let Ok(consent) = self.provider.consent_action(ConsentActionInput { rid: rid.clone(), actor: browser });
        assert!(matches!(consent.outcome, ConsentActionOutcome::Applied(_)), "{:?}", consent.outcome);
        let Ok(done) = self.provider.complete_action(CompleteActionParams { rid });
        assert!(matches!(done.outcome, CompleteActionOutcome::Applied(_)), "{:?}", done.outcome);
        StandardExterns.digest_code(&done.params.authorization_code)
    }
}

#[test]
fn computes_the_rfc_7636_challenge() {
    let rules = Rules::new(StandardExterns, Config::model_checking()).unwrap();
    assert_eq!(rules.s256_challenge(&CodeVerifier::parse(VERIFIER).unwrap()).as_str(), CHALLENGE);
    assert!(catch_unwind(|| parts::ascii_bytes("あ")).is_err());
}

#[test]
fn interprets_every_uri_vector() {
    assert!(VECTORS.len() > 100);
    let mut accepted = 0;
    for (input, expected) in VECTORS {
        assert_eq!(parts::parse_uri(input), *expected, "{input}");
        // 型の構文に合わない文字列は、生成した型の値にならないので、外部関数に渡せない
        let Ok(uri) = RedirectUri::parse(*input) else { continue };
        accepted += 1;
        let found = Externs::interpret_uri(&StandardExterns, &uri);
        match (&found, expected) {
            (Ok(found), Ok(expected)) => {
                let text = |part: Option<&str>| part.map(str::to_owned);
                assert_eq!(found.scheme.as_str(), expected.scheme, "{input}");
                assert_eq!(found.has_authority, expected.has_authority, "{input}");
                assert_eq!(text(found.userinfo.as_ref().map(UriUserinfo::as_str)), text(expected.userinfo), "{input}");
                assert_eq!(found.host.as_str(), expected.host, "{input}");
                assert_eq!(text(found.port.as_ref().map(UriPort::as_str)), text(expected.port), "{input}");
                assert_eq!(found.path.as_str(), expected.path, "{input}");
                assert_eq!(text(found.query.as_ref().map(UriQuery::as_str)), text(expected.query), "{input}");
                assert_eq!(text(found.fragment.as_ref().map(UriFragment::as_str)), text(expected.fragment), "{input}");
            }
            (Err(found), Err(expected)) => assert_eq!(format!("{found:?}"), format!("{expected:?}"), "{input}"),
            _ => panic!("{input}: {found:?}"),
        }
    }
    assert!(accepted > 80);
}

#[test]
fn makes_unique_ids_and_tells_the_time() {
    let ids: BTreeSet<String> = (0..1000).map(|_| parts::random_id()).collect();
    assert_eq!(ids.len(), 1000);
    let is_allowed = |c: char| c.is_ascii_alphanumeric() || c == '-' || c == '_';
    assert!(ids.iter().all(|id| id.len() == 43 && id.chars().all(is_allowed)));
    let now = i64::try_from(SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs()).unwrap();
    let standard = standard_plugins(MemoryStore::new(empty_state(OpSettings { pkce: PkceRequirement::AllClients })));
    assert!(((standard.clock)().get() - now).abs() < 2);
}

#[test]
fn a_new_browser_gets_an_active_token() {
    let op = op();
    let Ok(Executed { params, outcome }) = op.provider.exchange_action(exchange(&op.issue(), credentials()));
    assert!(matches!(outcome, ExchangeActionOutcome::Applied(_)), "{outcome:?}");
    let state = op.store.current();
    let token = &state.tokens[&StandardExterns.digest_token(&params.access_token)];
    assert_eq!((&token.account, &token.client, &token.state), (&account(), &client(), &TokenState::Active));
}

#[test]
fn concurrent_exchanges_apply_only_once() {
    let op = op();
    let code = op.issue();
    let start = Barrier::new(10);
    let outcomes: Vec<ExchangeActionOutcome> = thread::scope(|scope| {
        let exchange_once = || {
            start.wait();
            let Ok(done) = op.provider.exchange_action(exchange(&code, credentials()));
            done.outcome
        };
        let threads: Vec<_> = (0..10).map(|_| scope.spawn(exchange_once)).collect();
        threads.into_iter().map(|thread| thread.join().unwrap()).collect()
    });
    let count = |f: fn(&ExchangeActionOutcome) -> bool| outcomes.iter().filter(|outcome| f(outcome)).count();
    assert_eq!(count(|outcome| matches!(outcome, ExchangeActionOutcome::Applied(_))), 1);
    assert_eq!(count(|outcome| matches!(outcome, ExchangeActionOutcome::AppliedWithError(_))), 9);
    let states: Vec<TokenState> = op.store.current().tokens.iter().map(|(_, token)| token.state).collect();
    assert_eq!(states, [TokenState::Revoked]);
}

#[test]
fn failed_operations_keep_the_state() {
    let op = op();
    let code = op.issue();
    let before = op.store.current();
    op.now.fetch_add(1, Ordering::SeqCst);
    let wrong = ClientCredentials::BasicCredentials(secret(&"w".repeat(43)));
    let Ok(wrong) = op.provider.exchange_action(exchange(&code, wrong));
    assert_eq!(wrong.outcome, ExchangeActionOutcome::Refused(ExchangeError::InvalidClient));
    let Ok(unknown) = op.provider.exchange_action(exchange(&CodeId::parse("unknown").unwrap(), credentials()));
    assert_eq!(unknown.outcome, ExchangeActionOutcome::NotApplicable);
    assert_eq!(op.store.current(), before);
}

#[test]
fn expired_codes_are_refused() {
    let op = op();
    let code = op.issue();
    op.now.fetch_add(60, Ordering::SeqCst);
    let Ok(late) = op.provider.exchange_action(exchange(&code, credentials()));
    assert_eq!(late.outcome, ExchangeActionOutcome::Refused(ExchangeError::InvalidGrant));
}

#[test]
fn a_panic_does_not_break_the_store() {
    let op = op();
    let code = op.issue();
    let before = op.store.current();
    op.broken_clock.store(true, Ordering::SeqCst);
    assert!(catch_unwind(AssertUnwindSafe(|| op.provider.exchange_action(exchange(&code, credentials())))).is_err());
    assert_eq!(op.store.current(), before);
    op.broken_clock.store(false, Ordering::SeqCst);
    let Ok(done) = op.provider.exchange_action(exchange(&code, credentials()));
    assert!(matches!(done.outcome, ExchangeActionOutcome::Applied(_)));
}

#[test]
fn invalid_configurations_are_rejected() {
    let start = |config: Config| Rules::new(StandardExterns, config).map(|_| ());
    for allowed in [1, 600] {
        assert_eq!(start(config(allowed)), Ok(()), "{allowed}");
    }
    for refused in [0, 601, 86_400] {
        assert_eq!(start(config(refused)), Err(ConfigError { setting: "codeLifetime" }), "{refused}");
    }
    let with_token_lifetime =
        |seconds| Config { access_token_lifetime: Duration::parse(seconds).unwrap(), ..config(60) };
    for allowed in [1, 3_600] {
        assert_eq!(start(with_token_lifetime(allowed)), Ok(()), "{allowed}");
    }
    for refused in [0, 3_601] {
        assert_eq!(
            start(with_token_lifetime(refused)),
            Err(ConfigError { setting: "accessTokenLifetime" }),
            "{refused}"
        );
    }
    let with_uri = |text: &str| {
        let base = Config::model_checking();
        let (_, first) = base.registered_clients.iter().next().unwrap();
        let added = ClientRegistration { redirect_uris: Set::from([uri(text)]), ..first.clone() };
        let registered_clients = base.registered_clients.put(ClientId::parse("added").unwrap(), added);
        Config { registered_clients, ..base }
    };
    assert_eq!(start(with_uri("https://other.example/callback")), Ok(()));
    for refused in ["https://other.example/callback#x", "http://other.example/callback"] {
        assert_eq!(start(with_uri(refused)), Err(ConfigError { setting: "registeredClients" }), "{refused}");
    }
    let store = MemoryStore::new(empty_state(OpSettings { pkce: PkceRequirement::AllClients }));
    let refused = Provider::new(standard_plugins(store), config(0)).err().unwrap();
    assert_eq!(refused.to_string(), "設定 codeLifetime が条件に反しています");
}

#[test]
fn secrets_are_never_printed() {
    let shown = [
        format!("{:?}", credentials()),
        format!("{:?}", exchange(&CodeId::parse("k1").unwrap(), credentials())),
        format!("{:?}", AuthorizationCode::parse(SECRET).unwrap()),
        format!("{:#?}", PresentedToken::ReadableToken(AccessToken::parse(SECRET).unwrap())),
        format!("{:?}", BrowserSecret::parse(SECRET).unwrap()),
    ];
    for text in shown {
        assert!(text.contains("[秘密]") && !text.contains("secret-of"), "{text}");
    }
    // 設定は、秘密の値を持たず、ダイジェストだけを持つ
    let digest = StandardExterns.digest_client_secret(&secret(SECRET));
    for text in [
        format!("{:#?}", Config::model_checking()),
        format!("{:?}", Rules::new(StandardExterns, Config::model_checking()).unwrap()),
    ] {
        assert!(text.contains(digest.as_str()) && !text.contains("secret-of"), "{text}");
    }
    assert_eq!(secret(SECRET).reveal(), SECRET);
    let refused = ClientSecret::parse("値が漏れる").unwrap_err();
    assert!(!format!("{refused} {refused:?}").contains("値が漏れる"));
}

#[test]
fn secrets_are_equal_only_when_every_character_matches() {
    let text = SECRET;
    assert_eq!(secret(text), secret(text));
    for at in 0..text.len() {
        let mut changed = text.as_bytes().to_vec();
        changed[at] = if changed[at] == b'A' { b'B' } else { b'A' };
        assert_ne!(secret(text), secret(&String::from_utf8(changed).unwrap()), "{at}");
    }
    for other in [&format!("{text}x"), &format!("{text}{text}"), "secret-of-client-2-abcdefghijklmnopqrstuvwx"] {
        assert_ne!(secret(text), secret(other));
        assert_ne!(secret(other), secret(text));
    }
    // 短い値は、型を作れない
    for short in [&text[1..], "s", ""] {
        assert!(ClientSecret::parse(short).is_err(), "{short}");
    }
}

// Ord を実装する型だけ、条件つきの定数が、既定の定数より優先される
struct Ordered<T>(PhantomData<T>);
trait Unordered {
    const IS_ORDERED: bool = false;
}
impl<T> Unordered for Ordered<T> {}
impl<T: Ord> Ordered<T> {
    const IS_ORDERED: bool = true;
}

#[test]
fn types_with_secrets_have_no_order() {
    const {
        assert!(Ordered::<ClientId>::IS_ORDERED && Ordered::<AuthRequest>::IS_ORDERED);
        assert!(!Ordered::<ClientSecret>::IS_ORDERED);
        assert!(!Ordered::<ClientCredentials>::IS_ORDERED);
        assert!(!Ordered::<AuthorizationCode>::IS_ORDERED);
        assert!(!Ordered::<AccessToken>::IS_ORDERED);
        assert!(!Ordered::<BrowserSecret>::IS_ORDERED);
        assert!(!Ordered::<BearerParams>::IS_ORDERED);
        assert!(!Ordered::<StartRequestActionInput>::IS_ORDERED);
        assert!(!Ordered::<CompleteActionInput>::IS_ORDERED);
        assert!(!Ordered::<ExchangeActionInput>::IS_ORDERED);
        // 保存する状態と設定は、秘密を含まない
        assert!(Ordered::<SessionState>::IS_ORDERED && Ordered::<ClientRegistration>::IS_ORDERED);
    }
}
