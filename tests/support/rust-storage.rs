// 要素ごとの保存先の試験。SANIWA_SHARED は、TypeScript の実装とファイルをやり取りするディレクトリ

use saniwa_session::runtime::{Int, Map, Set, Source};
use saniwa_session::session::*;
use saniwa_session_standard::entries::*;
use saniwa_session_standard::sqlite::*;
use saniwa_session_standard::storage::*;
use saniwa_session_standard::*;
use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Debug;
use std::fs;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicI64, AtomicUsize, Ordering};
use std::sync::{Arc, Barrier, Mutex};
use std::thread;

const VERIFIER: &str = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE: &str = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

fn shared(name: &str) -> PathBuf {
    PathBuf::from(std::env::var("SANIWA_SHARED").expect("SANIWA_SHARED がありません")).join(name)
}

fn id<T, E: Debug>(parse: fn(String) -> Result<T, E>, text: &str) -> T {
    parse(text.to_owned()).unwrap()
}

fn account(text: &str) -> AccountId {
    id(AccountId::parse, text)
}

fn browser() -> BrowserId {
    id(BrowserId::parse, "browser")
}

fn settings() -> OpSettings {
    OpSettings { pkce: PkceRequirement::AllClients }
}

fn with_accounts(state: &SessionState) -> SessionState {
    let accounts = Set::from([account("alice"), account("bob")]);
    SessionState { accounts: state.accounts.union(&accounts), ..state.clone() }
}

fn config() -> Config {
    Config { code_lifetime: Duration::parse(60).unwrap(), ..Config::model_checking() }
}

/// 時刻が進まない OP
fn provider<S: Store>(store: S) -> Provider<StandardExterns, fn() -> Int, fn() -> String, S> {
    let clock: fn() -> Int = || Int::new(1_000);
    Provider::new(Plugins { clock, ..standard_plugins(store) }, config()).unwrap()
}

fn start(raw: &str) -> StartRequestActionParams {
    StartRequestActionParams {
        browser: browser(),
        client: id(ClientId::parse, "c1"),
        uri: id(RedirectUri::parse, "https://client.example/callback"),
        raw: id(PromptParam::parse, raw),
        max_age: None,
        hint: None,
        challenge: Some(id(CodeChallenge::parse, CHALLENGE)),
        nonce: Some(id(Nonce::parse, "n-1")),
        client_state: Some(id(ClientState::parse, "state-1")),
        challenge_method: id(ChallengeMethodParam::parse, "S256"),
        response_type: id(ResponseTypeParam::parse, "code"),
        scope: id(ScopeParam::parse, "openid"),
        request_object: RequestObjectUse::Absent,
        malformed: false,
    }
}

fn exchange_params(code_id: &CodeId) -> ExchangeActionParams {
    ExchangeActionParams {
        code_id: code_id.clone(),
        client: id(ClientId::parse, "c1"),
        credentials: ClientCredentials::BasicCredentials(id(
            ClientSecret::parse,
            "secret-of-client-1-abcdefghijklmnopqrstuvwx",
        )),
        uri: id(RedirectUri::parse, "https://client.example/callback"),
        verifier: Some(id(CodeVerifier::parse, VERIFIER)),
    }
}

/// 結果の種類。適用しなかったときは、その理由も含む
fn tag(outcome: &impl Debug) -> String {
    let shown = format!("{outcome:?}");
    match shown.split_once('(') {
        Some((name @ ("Applied" | "AppliedWithError"), _)) => name.to_owned(),
        _ => shown,
    }
}

fn issue<E, C, I, S>(provider: &Provider<E, C, I, S>) -> CodeId
where
    E: Externs,
    C: Fn() -> Int,
    I: Fn() -> String,
    S: Store<Error: Debug>,
{
    let rid = provider.start_request_action(start("")).unwrap().params.rid;
    let login = LoginActionInput { rid: rid.clone(), actor: browser(), account: account("alice") };
    assert_eq!(tag(&provider.login_action(login).unwrap().outcome), "Applied");
    let consent = ConsentActionInput { rid: rid.clone(), actor: browser() };
    assert_eq!(tag(&provider.consent_action(consent).unwrap().outcome), "Applied");
    let done = provider.complete_action(CompleteActionParams { rid }).unwrap();
    assert_eq!(tag(&done.outcome), "Applied");
    StandardExterns.digest_code(&done.params.authorization_code)
}

fn dump(db: &impl EntryDb<Error: Debug>) -> Vec<String> {
    let mut transaction = db.begin().unwrap();
    let tables = ["accounts", "sessions", "consents", "requests", "codes", "tokens"];
    let rows = tables.iter().flat_map(|table| {
        let rows = transaction.read_all(table).unwrap();
        rows.into_iter().map(move |(key, value)| format!("{table} {key} {value}"))
    });
    let mut rows: Vec<String> = rows.collect();
    rows.sort();
    rows
}

/// 読み書きを記録し、`broken` と始まりが一致する読み書きを失敗させる保存先
#[derive(Clone)]
struct Traced {
    db: Arc<SqliteDb>,
    log: Arc<Mutex<Vec<String>>>,
    broken: Arc<Mutex<Option<&'static str>>>,
}

struct TracedTransaction {
    inner: SqliteTransaction,
    outer: Traced,
}

impl Traced {
    fn new() -> Self {
        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        Self { db, log: Arc::default(), broken: Arc::default() }
    }

    fn take(&self) -> Vec<String> {
        std::mem::take(&mut self.log.lock().unwrap())
    }

    fn break_at(&self, operation: Option<&'static str>) {
        *self.broken.lock().unwrap() = operation;
    }

    fn record(&self, operation: &str, table: &str) -> Result<(), String> {
        let line = format!("{operation} {table}");
        let broken = *self.broken.lock().unwrap() == Some(line.as_str());
        self.log.lock().unwrap().push(line);
        if broken { Err("故障".to_owned()) } else { Ok(()) }
    }
}

impl EntryDb for Traced {
    type Error = String;
    type Transaction = TracedTransaction;

    fn begin(&self) -> Result<TracedTransaction, String> {
        let inner = self.db.begin().map_err(|error| error.to_string())?;
        Ok(TracedTransaction { inner, outer: self.clone() })
    }
}

impl EntryTransaction for TracedTransaction {
    type Error = String;

    fn read(&mut self, table: &str, key: &str) -> Result<Option<String>, String> {
        self.outer.record("read", table)?;
        self.inner.read(table, key).map_err(|error| error.to_string())
    }

    fn read_all(&mut self, table: &str) -> Result<Vec<(String, String)>, String> {
        self.outer.record("read_all", table)?;
        self.inner.read_all(table).map_err(|error| error.to_string())
    }

    fn write(&mut self, table: &str, key: &str, value: &str) -> Result<(), String> {
        self.outer.record("write", table)?;
        self.inner.write(table, key, value).map_err(|error| error.to_string())
    }

    fn remove(&mut self, table: &str, key: &str) -> Result<(), String> {
        self.outer.record("remove", table)?;
        self.inner.remove(table, key).map_err(|error| error.to_string())
    }

    fn commit(self) -> Result<(), String> {
        self.outer.record("commit", "")?;
        self.inner.commit().map_err(|error| error.to_string())
    }
}

/// 再現できる乱数 (SplitMix64)
struct Random(u64);

impl Random {
    fn below(&mut self, limit: usize) -> usize {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut x = self.0;
        x = (x ^ (x >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        x = (x ^ (x >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        usize::try_from((x ^ (x >> 31)) % limit as u64).unwrap()
    }

    fn choose<T: Clone>(&mut self, items: &[T]) -> T {
        items[self.below(items.len())].clone()
    }
}

#[derive(Clone)]
enum Step {
    Start(StartRequestActionParams),
    Login(LoginActionInput),
    Select(SelectAccountActionInput),
    Register(RegisterActionInput),
    Consent(ConsentActionInput),
    Cancel(CancelActionInput),
    Complete(CompleteActionParams),
    Logout(LogoutActionInput),
    Exchange(ExchangeActionParams),
}

/// 操作の名前、入力、結果
type Seen = (String, Option<RequestId>, Option<CodeId>);

fn take_step<E, C, I, S>(provider: &Provider<E, C, I, S>, step: Step) -> Seen
where
    E: Externs,
    C: Fn() -> Int,
    I: Fn() -> String,
    S: Store<Error: Debug>,
{
    macro_rules! seen {
        ($done:expr, $rid:ident, $code:ident) => {{
            let done = $done.unwrap();
            let code = StandardExterns.digest_code(&done.params.$code);
            (format!("{:?} {}", done.params, tag(&done.outcome)), Some(done.params.$rid), Some(code))
        }};
        ($done:expr) => {{
            let done = $done.unwrap();
            (format!("{:?} {}", done.params, tag(&done.outcome)), None, None)
        }};
    }
    match step {
        Step::Start(params) => seen!(provider.start_request_action(params), rid, authorization_code),
        Step::Login(params) => seen!(provider.login_action(params)),
        Step::Select(params) => seen!(provider.select_account_action(params)),
        Step::Register(params) => seen!(provider.register_action(params)),
        Step::Consent(params) => seen!(provider.consent_action(params)),
        Step::Cancel(params) => seen!(provider.cancel_action(params)),
        Step::Complete(params) => seen!(provider.complete_action(params), rid, authorization_code),
        Step::Logout(params) => seen!(provider.logout_action(params)),
        Step::Exchange(params) => seen!(provider.exchange_action(params)),
    }
}

fn counting_provider<S: Store>(
    store: S,
    now: &Arc<AtomicI64>,
) -> Provider<StandardExterns, impl Fn() -> Int, impl Fn() -> String, S> {
    let (now, made) = (Arc::clone(now), AtomicUsize::new(0));
    let clock = move || Int::new(now.load(Ordering::SeqCst));
    let new_id = move || format!("id-{:040}", made.fetch_add(1, Ordering::SeqCst));
    Provider::new(Plugins { externs: StandardExterns, clock, new_id, store }, config()).unwrap()
}

#[test]
fn random_operations_match_the_memory_store() {
    let mut random = Random(20_261_230);
    let memory = Arc::new(MemoryStore::new(with_accounts(&empty_state(settings()))));
    let traced = Traced::new();
    let entries = Arc::new(EntryStore::new(traced.clone(), settings()));
    seed(&entries, with_accounts).unwrap();
    traced.take();
    let now = Arc::new(AtomicI64::new(1_000));
    let pair = (counting_provider(Arc::clone(&memory), &now), counting_provider(Arc::clone(&entries), &now));
    let mut rids = vec![id(RequestId::parse, "unknown")];
    let mut codes = vec![id(CodeId::parse, "unknown")];
    let mut kinds = BTreeSet::new();
    let browsers = [browser(), id(BrowserId::parse, "other")];
    let accounts = [account("alice"), account("bob")];
    for turn in 0..3_000 {
        let (rid, actor) = (random.choose(&rids), random.choose(&browsers));
        let account = random.choose(&accounts);
        let step = match random.below(9) {
            0 => Step::Start(StartRequestActionParams {
                browser: actor,
                max_age: random.choose(&[None, Some(Duration::parse(10).unwrap())]),
                hint: random.choose(&[None, Some(account)]),
                ..start(random.choose(&["", "", "login", "consent", "none", "create", "select_account", "bad"]))
            }),
            1 => Step::Login(LoginActionInput { rid, actor, account }),
            2 => Step::Select(SelectAccountActionInput { rid, actor, account }),
            3 => {
                let account = self::account(random.choose(&["alice", "new-1", "new-2"]));
                Step::Register(RegisterActionInput { rid, actor, account })
            }
            4 => Step::Consent(ConsentActionInput { rid, actor }),
            5 => Step::Cancel(CancelActionInput { rid, actor }),
            6 => Step::Complete(CompleteActionParams { rid }),
            7 => Step::Logout(LogoutActionInput { browser: actor, account }),
            _ => Step::Exchange(exchange_params(&random.choose(&codes))),
        };
        let expected = take_step(&pair.0, step.clone());
        assert_eq!(take_step(&pair.1, step), expected, "{turn} 手目");
        let (seen, rid, code) = expected;
        kinds.extend(
            ["AppliedWithError", "Applied", "NotApplicable", "Refused"].into_iter().find(|kind| seen.contains(kind)),
        );
        rids.extend(rid);
        // 発行しなかったコードばかりを試さないようにする
        let is_issued = |code: &CodeId| memory.update(|state| (None, state.codes.contains_key(code))).unwrap();
        codes.extend(code.filter(is_issued));
        if rids.len() > 6 {
            rids.remove(1);
        }
        if codes.len() > 6 {
            codes.remove(1);
        }
        // 期限の切れたコードと、切れていないコードの両方を試す
        now.fetch_add(if random.below(40) == 0 { 30 } else { random.choose(&[0, 0, 1]) }, Ordering::SeqCst);
    }
    assert_eq!(kinds.len(), 4, "{kinds:?}");
    assert!(traced.take().iter().all(|line| !line.starts_with("read_all")));
    let current = memory.current();
    let is_same = |state: &SessionState| SessionState { clock: current.clock, ..state.clone() } == current;
    assert!(entries.update(|state| (None, is_same(state))).unwrap());
    assert!(current.tokens.iter().count() > 10);
}

#[test]
fn only_the_referenced_entries_are_read_and_written() {
    let traced = Traced::new();
    let store = Arc::new(EntryStore::new(traced.clone(), settings()));
    seed(&store, with_accounts).unwrap();
    let provider = provider(store);
    let code = issue(&provider);
    assert!(traced.take().iter().all(|line| !line.starts_with("read_all")));
    let exchange = |code: &CodeId| tag(&provider.exchange_action(exchange_params(code)).unwrap().outcome);
    assert_eq!(exchange(&code), "Applied");
    assert_eq!(traced.take(), ["read codes", "read tokens", "write codes", "write tokens", "commit "]);
    assert_eq!(exchange(&code), "AppliedWithError");
    assert_eq!(traced.take(), ["read codes", "read tokens", "write tokens", "commit "]);
    assert_eq!(exchange(&id(CodeId::parse, "unknown")), "NotApplicable");
    assert_eq!(traced.take(), ["read codes", "commit "]);
}

#[test]
fn failures_roll_back_every_write() {
    let traced = Traced::new();
    let store = Arc::new(EntryStore::new(traced.clone(), settings()));
    seed(&store, with_accounts).unwrap();
    let provider = provider(store);
    let code = issue(&provider);
    let before = dump(&traced);
    for operation in ["read codes", "read tokens", "write codes", "write tokens", "commit "] {
        traced.break_at(Some(operation));
        let refused = provider.exchange_action(exchange_params(&code)).unwrap_err();
        assert_eq!(refused, EntryError::Db("故障".to_owned()), "{operation}");
        traced.break_at(None);
        assert_eq!(dump(&traced), before, "{operation}");
    }
    assert_eq!(tag(&provider.exchange_action(exchange_params(&code)).unwrap().outcome), "Applied");
}

#[test]
fn a_panic_rolls_back_and_releases_the_connection() {
    let traced = Traced::new();
    let store = Arc::new(EntryStore::new(traced.clone(), settings()));
    seed(&store, with_accounts).unwrap();
    let before = dump(&traced);
    let run = |state: &SessionState| {
        assert!(state.accounts.contains(&account("alice")));
        panic!("規則の故障")
    };
    assert!(catch_unwind(AssertUnwindSafe(|| store.update::<()>(run))).is_err());
    assert_eq!(dump(&traced), before);
}

#[test]
fn replacing_a_whole_table_removes_the_other_entries() {
    let traced = Traced::new();
    let store = EntryStore::new(traced.clone(), settings());
    let replace = |accounts: &[&str], browser: &str| {
        let sessions = Map::new().put(id(BrowserId::parse, browser), Map::new().put(account(accounts[0]), Int::new(1)));
        let accounts: Set<AccountId> = accounts.iter().copied().map(account).collect();
        let replaced = |state: &SessionState| SessionState {
            accounts: accounts.clone(),
            sessions: sessions.clone(),
            ..state.clone()
        };
        seed(&store, replaced).unwrap();
    };
    replace(&["alice", "bob"], "browser");
    replace(&["bob", "carol"], "other");
    let expected = [r#"accounts "bob" true"#, r#"accounts "carol" true"#, r#"sessions "other" [["bob",1]]"#];
    assert_eq!(dump(&traced), expected);
}

#[test]
fn a_state_kept_after_the_operation_refuses_new_reads() {
    let store = EntryStore::new(Traced::new(), settings());
    seed(&store, with_accounts).unwrap();
    let kept = store.update(|state| {
        assert!(state.accounts.contains(&account("alice")));
        (None, state.clone())
    });
    let kept = kept.unwrap();
    assert!(kept.accounts.contains(&account("alice")));
    assert_eq!(format!("{:?}", kept.accounts), r#"{AccountId("alice"), ..}"#);
    for read in [
        |state: &SessionState| state.accounts.contains(&account("bob")),
        |state: &SessionState| state.accounts.is_empty(),
    ] {
        assert!(catch_unwind(AssertUnwindSafe(|| read(&kept))).is_err());
    }
}

#[test]
fn a_state_kept_from_a_failed_operation_does_not_hold_the_connection() {
    let traced = Traced::new();
    let store = EntryStore::new(traced.clone(), settings());
    seed(&store, with_accounts).unwrap();
    let kept = Mutex::new(None);
    traced.break_at(Some("commit "));
    let failed = store.update(|state| {
        *kept.lock().unwrap() = Some(state.clone());
        (None, ())
    });
    assert_eq!(failed, Err(EntryError::Db("故障".to_owned())));
    traced.break_at(Some("read accounts"));
    let failed = store.update(|state| {
        *kept.lock().unwrap() = Some(state.clone());
        (None, state.accounts.contains(&account("alice")))
    });
    assert_eq!(failed, Err(EntryError::Db("故障".to_owned())));
    traced.break_at(None);
    let kept = kept.into_inner().unwrap().unwrap();
    assert!(catch_unwind(AssertUnwindSafe(|| kept.accounts.contains(&account("bob")))).is_err());
    assert_eq!(dump(&traced).len(), 2);
}

/// 10のスレッドから、同じコードを同時に交換する
fn exchange_together<S: Store<Error: Debug> + Send + Sync>(stores: &[S], code: &CodeId) -> Vec<String> {
    let barrier = Barrier::new(10);
    let mut tags: Vec<String> = thread::scope(|scope| {
        let exchange = |store: &S| {
            let provider = provider(Borrowed(store));
            barrier.wait();
            tag(&provider.exchange_action(exchange_params(code)).unwrap().outcome)
        };
        let threads: Vec<_> = (0..10).map(|n| scope.spawn(move || exchange(&stores[n % stores.len()]))).collect();
        threads.into_iter().map(|thread| thread.join().unwrap()).collect()
    });
    tags.sort();
    tags
}

struct Borrowed<'a, S>(&'a S);

impl<S: Store> Store for Borrowed<'_, S> {
    type Error = S::Error;

    fn update<T>(&self, run: impl Fn(&SessionState) -> (Option<SessionState>, T)) -> Result<T, S::Error> {
        self.0.update(run)
    }
}

#[test]
fn concurrent_exchanges_in_a_file_apply_only_once() {
    let open = |name: &str| EntryStore::new(SqliteDb::open(shared(name)).unwrap(), settings());
    // 1つの接続を分け合うときと、2つの接続を使うとき
    for stores in [vec![open("one.db")], vec![open("two.db"), open("two.db")]] {
        seed(&stores[0], with_accounts).unwrap();
        let code = issue(&provider(Borrowed(&stores[0])));
        let tags = exchange_together(&stores, &code);
        assert_eq!(tags.iter().filter(|tag| *tag == "Applied").count(), 1, "{tags:?}");
        assert_eq!(tags.iter().filter(|tag| *tag == "AppliedWithError").count(), 9, "{tags:?}");
        let states = stores[0].update(|state| {
            let tokens = state.tokens.iter().filter(|(_, token)| token.code == code);
            (None, tokens.map(|(_, token)| token.state).collect::<Vec<_>>())
        });
        assert_eq!(states.unwrap(), [TokenState::Revoked]);
    }
}

#[test]
fn malformed_stored_values_are_rejected() {
    let traced = Traced::new();
    let store = Arc::new(EntryStore::new(traced.clone(), settings()));
    seed(&store, with_accounts).unwrap();
    let provider = provider(Arc::clone(&store));
    let code = issue(&provider);
    let key = encode(&code);
    let mut transaction = traced.begin().unwrap();
    let valid = transaction.read("codes", &key).unwrap().unwrap();
    drop(transaction);
    let put = |table: &str, key: &str, value: &str| {
        let mut transaction = traced.begin().unwrap();
        transaction.write(table, key, value).unwrap();
        transaction.commit().unwrap();
    };
    let broken = [
        "",
        "{",
        "null",
        "[]",
        r#"{"account":"alice"}"#,
        &valid.replace("1000", "1000.5"),
        &valid.replace("1000", "9007199254740992"),
        &valid.replace("1000", r#""1000""#),
        &valid.replace(r#""alice""#, r#""""#),
        &valid.replace(r#""alice""#, "1"),
        &valid.replace(r#"["Issued"]"#, r#"["Used"]"#),
        &valid.replace(r#"["Issued"]"#, r#"["Issued",1]"#),
        &valid.replace(r#"["Issued"]"#, r#"["Other"]"#),
        &valid.replace(r#"["Issued"]"#, r#""Issued""#),
        &valid.replace(CHALLENGE, "短い"),
        &valid.replace(&format!(r#"["{CHALLENGE}"]"#), &format!(r#"["{CHALLENGE}","{CHALLENGE}"]"#)),
        &valid.replace(r#""state""#, r#""status""#),
        &valid.replace('{', r#"{"extra":1,"#),
        &format!("{valid}{valid}"),
    ];
    for text in broken {
        assert_ne!(text, valid);
        put("codes", &key, text);
        let before = dump(&traced);
        let refused = provider.exchange_action(exchange_params(&code)).unwrap_err();
        assert!(matches!(refused, EntryError::Malformed { table: "codes", .. }), "{text}: {refused:?}");
        assert!(!refused.to_string().contains("alice"), "{refused}");
        assert_eq!(dump(&traced), before);
    }
    put("codes", &key, &valid);
    let rows = |state: &SessionState| (None, state.accounts.size());
    for (key, value) in
        [("1", "true"), (r#""""#, "true"), (r#""\u0061""#, "true"), (r#" "a""#, "true"), (r#""a""#, "1")]
    {
        put("accounts", key, value);
        let refused = store.update(rows).unwrap_err();
        assert!(matches!(refused, EntryError::Malformed { table: "accounts", .. }), "{key} {value}: {refused:?}");
        let mut transaction = traced.begin().unwrap();
        transaction.remove("accounts", key).unwrap();
        transaction.commit().unwrap();
    }
    assert_eq!(store.update(rows).unwrap(), Int::new(2));
    for duplicated in [r#"[["alice",1],["alice",2]]"#, r#"[["alice"]]"#, r#"[["alice",1,2]]"#] {
        assert!(decode::<Map<AccountId, Int>>(duplicated).is_err(), "{duplicated}");
    }
    assert!(decode::<Set<AccountId>>(r#"["alice","alice"]"#).is_err());
    assert!(decode::<Set<AccountId>>(r#"["bob","alice"]"#).is_ok());
}

fn same_text<K: Codec, V: Codec>(key: &str, value: &str) {
    assert_eq!(encode(&decode::<K>(key).unwrap_or_else(|error| panic!("{key}: {error}"))), key);
    assert_eq!(encode(&decode::<V>(value).unwrap_or_else(|error| panic!("{value}: {error}"))), value);
}

#[test]
fn encodes_exactly_like_typescript() {
    let text = fs::read_to_string(shared("codec.tsv")).unwrap();
    let mut counts: BTreeMap<&str, usize> = BTreeMap::new();
    for line in text.split_terminator('\n') {
        let columns: Vec<&str> = line.split('\t').collect();
        let [table, key, value] = columns[..] else { panic!("{line}") };
        *counts.entry(table).or_default() += 1;
        match table {
            "accounts" => same_text::<AccountId, ()>(key, value),
            "sessions" => same_text::<BrowserId, Map<AccountId, Int>>(key, value),
            "consents" => same_text::<Consent, ()>(key, value),
            "requests" => same_text::<RequestId, AuthRequest>(key, value),
            "codes" => same_text::<CodeId, Code>(key, value),
            "tokens" => same_text::<TokenId, Token>(key, value),
            _ => panic!("{table}"),
        }
    }
    assert!(counts.len() == 6 && counts.values().all(|count| *count > 10), "{counts:?}");
    // Rust の文字列の順では、U+FF5E が U+1F600 より前になる
    let sorted = encode(&Set::from([account("\u{ff5e}"), account("\u{1f600}")]));
    assert_eq!(sorted, "[\"\u{1f600}\",\"\u{ff5e}\"]");
}

#[test]
fn shares_a_file_with_typescript() {
    let code = id(CodeId::parse, &fs::read_to_string(shared("typescript.code")).unwrap());
    let theirs = EntryStore::new(SqliteDb::open(shared("typescript.db")).unwrap(), settings());
    let theirs = provider(theirs);
    assert_eq!(tag(&theirs.exchange_action(exchange_params(&code)).unwrap().outcome), "Applied");

    let ours = Arc::new(EntryStore::new(SqliteDb::open(shared("rust.db")).unwrap(), settings()));
    seed(&ours, with_accounts).unwrap();
    fs::write(shared("rust.code"), issue(&provider(ours)).as_str()).unwrap();
}

/// 読み込みを数える読み込み元
struct Counted {
    entries: BTreeMap<AccountId, i64>,
    reads: Arc<AtomicUsize>,
    all: Arc<AtomicBool>,
}

impl Source<AccountId, Int> for Counted {
    fn read(&self, key: &AccountId) -> Option<Int> {
        self.reads.fetch_add(1, Ordering::SeqCst);
        self.entries.get(key).copied().map(Int::new)
    }

    fn read_all(&self) -> BTreeMap<AccountId, Int> {
        assert!(!self.all.swap(true, Ordering::SeqCst), "2回目の全体の読み込みです");
        self.entries.iter().map(|(key, value)| (key.clone(), Int::new(*value))).collect()
    }
}

#[test]
fn partial_collections_behave_like_whole_ones() {
    let entries: BTreeMap<AccountId, i64> =
        [("a", 1), ("b", 2), ("c", 3)].map(|(key, value)| (account(key), value)).into();
    let whole = Map::parse(entries.iter().map(|(key, value)| (key.clone(), Int::new(*value)))).unwrap();
    let (reads, all) = (Arc::new(AtomicUsize::new(0)), Arc::new(AtomicBool::new(false)));
    let partial = Map::partial(Counted { entries, reads: Arc::clone(&reads), all: Arc::clone(&all) });
    let [a, b, d, e] = ["a", "b", "d", "e"].map(account);

    assert!(partial.contains_key(&a) && !partial.contains_key(&d));
    assert_eq!(partial[&a], Int::new(1));
    assert!(!partial.keys().contains(&d) && partial.keys().contains(&a));
    assert_eq!(reads.load(Ordering::SeqCst), 2, "同じキーは1回だけ読む");

    let put = partial.put(a.clone(), Int::new(1)).put(b.clone(), Int::new(9)).put(d.clone(), Int::new(4));
    assert_eq!(put.changes_from(&partial), [(b.clone(), Some(Int::new(9))), (d.clone(), Some(Int::new(4)))]);
    let keys = partial.keys();
    let changed =
        Set::union_all([keys.exclude(&Set::from([a.clone(), e.clone()])), Set::from([d.clone()]), Set::new()]);
    assert!(!changed.contains(&a) && changed.contains(&d));
    assert_eq!(changed.changes_from(&keys), [(a.clone(), None), (d.clone(), Some(())), (e, None)]);
    assert!(!all.load(Ordering::SeqCst), "全体は、参照するまで読まない");

    assert_eq!(partial, whole);
    assert_eq!(put, whole.put(b, Int::new(9)).put(d.clone(), Int::new(4)));
    assert_eq!(changed, whole.keys().exclude(&Set::from([a])).union(&Set::from([d])));
    assert_eq!((partial.size(), changed.size(), put.size()), (Int::new(3), Int::new(3), Int::new(4)));
    assert_eq!(whole.changes_from(&partial), []);
    assert_eq!(Map::new().changes_from(&whole).len(), 3);
}

#[test]
fn long_chains_of_entries_are_freed_without_recursion() {
    let source = Counted { entries: BTreeMap::new(), reads: Arc::default(), all: Arc::default() };
    let partial = Map::partial(source);
    // 順に並んだキーは、木を最も深くする
    let missing = |n: &usize| !partial.contains_key(&account(&format!("{n:05}")));
    assert_eq!((0..8_000).filter(missing).count(), 8_000);
    thread::Builder::new().stack_size(64 * 1024).spawn(move || drop(partial)).unwrap().join().unwrap();
}
