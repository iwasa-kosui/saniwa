// 生成した規則を、1行に1件の JSON で呼び出す試験用のプログラム。型ごとの変換は conversions.rs に生成する

mod conversions;

use conversions::{dispatch, rules};
use saniwa_session::runtime::{Int, Map, Set, Source};
use std::collections::BTreeMap;
use std::io::{self, BufWriter, Read, Write};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::LazyLock;
use std::sync::atomic::{AtomicBool, Ordering};

#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Json {
    Null,
    Bool(bool),
    Number(i64),
    Text(String),
    List(Vec<Json>),
    Object(Vec<(String, Json)>),
}

struct Reader<'a> {
    text: &'a str,
    at: usize,
}

impl Reader<'_> {
    fn peek(&self) -> u8 {
        self.text.as_bytes().get(self.at).copied().unwrap_or(0)
    }

    fn take(&mut self, expected: u8) {
        assert_eq!(self.peek(), expected, "JSON が不正です: {} 文字目", self.at);
        self.at += 1;
    }

    fn word(&mut self, word: &str, value: Json) -> Json {
        assert!(self.text[self.at..].starts_with(word), "JSON が不正です: {} 文字目", self.at);
        self.at += word.len();
        value
    }

    fn value(&mut self) -> Json {
        match self.peek() {
            b'n' => self.word("null", Json::Null),
            b't' => self.word("true", Json::Bool(true)),
            b'f' => self.word("false", Json::Bool(false)),
            b'"' => Json::Text(self.string()),
            b'[' => Json::List(self.items(b'[', b']', Self::value)),
            b'{' => Json::Object(self.items(b'{', b'}', |reader| {
                let key = reader.string();
                reader.take(b':');
                (key, reader.value())
            })),
            _ => {
                let rest = &self.text[self.at..];
                let end = rest.find(|c: char| !c.is_ascii_digit() && c != '-').unwrap_or(rest.len());
                self.at += end;
                Json::Number(rest[..end].parse().expect("整数ではありません"))
            }
        }
    }

    fn items<T>(&mut self, open: u8, close: u8, item: impl Fn(&mut Self) -> T) -> Vec<T> {
        let mut found = Vec::new();
        self.take(open);
        while self.peek() != close {
            if !found.is_empty() {
                self.take(b',');
            }
            found.push(item(self));
        }
        self.take(close);
        found
    }

    fn string(&mut self) -> String {
        let mut units: Vec<u16> = Vec::new();
        self.take(b'"');
        while self.peek() != b'"' {
            let c = self.text[self.at..].chars().next().expect("文字列が閉じていません");
            self.at += c.len_utf8();
            if c != '\\' {
                units.extend(c.encode_utf16(&mut [0; 2]).iter());
                continue;
            }
            let escaped = self.peek();
            self.at += 1;
            units.push(match escaped {
                b'n' => 10,
                b'r' => 13,
                b't' => 9,
                b'b' => 8,
                b'f' => 12,
                b'u' => {
                    self.at += 4;
                    u16::from_str_radix(&self.text[self.at - 4..self.at], 16).expect("\\u が不正です")
                }
                other => u16::from(other),
            });
        }
        self.take(b'"');
        String::from_utf16(&units).expect("UTF-16 が不正です")
    }
}

impl Json {
    pub fn parse(text: &str) -> Self {
        let mut reader = Reader { text, at: 0 };
        let value = reader.value();
        assert_eq!(reader.at, text.len(), "JSON の後に余分な文字があります");
        value
    }

    pub fn find(&self, name: &str) -> Option<&Self> {
        match self {
            Self::Object(entries) => entries.iter().find(|(key, _)| key == name).map(|(_, value)| value),
            _ => None,
        }
    }

    pub fn get(&self, name: &str) -> &Self {
        self.find(name).unwrap_or_else(|| panic!("{name} がありません: {self:?}"))
    }

    pub fn text(&self) -> &str {
        match self {
            Self::Text(text) => text,
            other => panic!("文字列ではありません: {other:?}"),
        }
    }

    pub fn number(&self) -> i64 {
        match self {
            Self::Number(number) => *number,
            other => panic!("整数ではありません: {other:?}"),
        }
    }

    pub fn items(&self) -> &[Self] {
        match self {
            Self::List(items) => items,
            other => panic!("列ではありません: {other:?}"),
        }
    }

    pub fn bytes(&self) -> Vec<u8> {
        let text = self.get("bytes").text();
        (0..text.len()).step_by(2).map(|i| u8::from_str_radix(&text[i..i + 2], 16).expect("16進数ではありません")).collect()
    }
}

pub fn quoted(text: &str) -> String {
    let mut out = String::from("\"");
    for c in text.chars() {
        match c {
            '"' | '\\' => out.extend(['\\', c]),
            c if c < ' ' => out.push_str(&format!("\\u{:04x}", u32::from(c))),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

pub fn tagged(tag: &str, value: Option<String>) -> String {
    match value {
        None => format!("{{\"tag\":\"{tag}\"}}"),
        Some(value) => format!("{{\"tag\":\"{tag}\",\"value\":{value}}}"),
    }
}

pub fn hex(bytes: &[u8]) -> String {
    format!("{{\"bytes\":\"{}\"}}", bytes.iter().map(|byte| format!("{byte:02x}")).collect::<String>())
}

pub trait Wire: Sized {
    fn read(json: &Json) -> Self;
    fn write(&self) -> String;
}

impl Wire for bool {
    fn read(json: &Json) -> Self {
        *json == Json::Bool(true)
    }

    fn write(&self) -> String {
        self.to_string()
    }
}

impl Wire for Int {
    fn read(json: &Json) -> Self {
        Int::parse(json.number()).expect("整数の範囲外です")
    }

    fn write(&self) -> String {
        self.to_string()
    }
}

fn joined<'a, T: Wire + 'a>(items: impl IntoIterator<Item = &'a T>) -> String {
    items.into_iter().map(Wire::write).collect::<Vec<_>>().join(",")
}

/// 参照した要素だけを渡す読み込み元。SANIWA_UNREADABLE が true なら、どの要素も読み込めず、失敗を覚える
struct Lazy<K, V>(BTreeMap<K, V>);

static READ_FAILED: AtomicBool = AtomicBool::new(false);

fn is_unreadable() -> bool {
    static UNREADABLE: LazyLock<bool> = LazyLock::new(|| std::env::var("SANIWA_UNREADABLE").is_ok_and(|value| value == "true"));
    *UNREADABLE
}

impl<K: Ord + Clone + Send + Sync, V: Clone + Send + Sync> Source<K, V> for Lazy<K, V> {
    fn read(&self, key: &K) -> Option<V> {
        if is_unreadable() {
            READ_FAILED.store(true, Ordering::SeqCst);
            return None;
        }
        self.0.get(key).cloned()
    }

    fn read_all(&self) -> BTreeMap<K, V> {
        self.0.clone()
    }
}

fn is_lazy() -> bool {
    static LAZY: LazyLock<bool> = LazyLock::new(|| std::env::var("SANIWA_LAZY").is_ok_and(|value| value == "true"));
    *LAZY
}

impl<T: Wire + Ord + Clone + Send + Sync + 'static> Wire for Set<T> {
    fn read(json: &Json) -> Self {
        let items = json.get("set").items().iter().map(T::read);
        if is_lazy() { Set::partial(Lazy(items.map(|item| (item, ())).collect())) } else { items.collect() }
    }

    fn write(&self) -> String {
        format!("{{\"set\":[{}]}}", joined(self))
    }
}

impl<T: Wire> Wire for Vec<T> {
    fn read(json: &Json) -> Self {
        json.get("list").items().iter().map(T::read).collect()
    }

    fn write(&self) -> String {
        format!("{{\"list\":[{}]}}", joined(self))
    }
}

impl<K: Wire + Ord + Clone + Send + Sync + 'static, V: Wire + Clone + Send + Sync + 'static> Wire for Map<K, V> {
    fn read(json: &Json) -> Self {
        let entries = json.get("map").items().iter().map(|entry| (K::read(&entry.items()[0]), V::read(&entry.items()[1])));
        if is_lazy() { Map::partial(Lazy(entries.collect())) } else { Map::parse(entries).expect("Map が不正です") }
    }

    fn write(&self) -> String {
        let entries = self.iter().map(|(key, value)| format!("[{},{}]", key.write(), value.write()));
        format!("{{\"map\":[{}]}}", entries.collect::<Vec<_>>().join(","))
    }
}

impl<T: Wire> Wire for Option<T> {
    fn read(json: &Json) -> Self {
        json.find("value").map(T::read)
    }

    fn write(&self) -> String {
        match self {
            Some(value) => tagged("Some", Some(value.write())),
            None => tagged("None", None),
        }
    }
}

impl<T: Wire, E: Wire> Wire for Result<T, E> {
    fn read(json: &Json) -> Self {
        match json.get("tag").text() {
            "Ok" => Ok(T::read(json.get("value"))),
            _ => Err(E::read(json.get("value"))),
        }
    }

    fn write(&self) -> String {
        match self {
            Ok(value) => tagged("Ok", Some(value.write())),
            Err(error) => tagged("Err", Some(error.write())),
        }
    }
}

/// 外部関数の引数と結果の表。参照の評価器の実装で、あらかじめ計算したもの
#[derive(Debug, Default)]
pub struct Table(BTreeMap<(String, Json), Json>);

impl Table {
    pub fn call<T: Wire>(&self, name: &str, argument: &impl Wire) -> T {
        match self.0.get(&(name.to_owned(), Json::parse(&argument.write()))) {
            Some(result) => T::read(result),
            None => panic!("外部関数 {name} の表に無い引数です"),
        }
    }
}

/// 規則を呼び出し、panic と、読み込みの失敗を、失敗として返す
pub fn run<T: Wire>(f: impl FnOnce() -> T) -> String {
    READ_FAILED.store(false, Ordering::SeqCst);
    let result = catch_unwind(AssertUnwindSafe(f));
    if READ_FAILED.load(Ordering::SeqCst) {
        let discarded = result.map_or_else(|_| "null".to_owned(), |value| value.write());
        return format!("{{\"error\":\"読み込みに失敗しました\",\"discarded\":{discarded}}}");
    }
    match result {
        Ok(value) => format!("{{\"ok\":{}}}", value.write()),
        Err(payload) => {
            let text = payload.downcast_ref::<String>().cloned();
            let text = text.or_else(|| payload.downcast_ref::<&str>().map(|text| (*text).to_owned()));
            format!("{{\"error\":{}}}", quoted(&text.unwrap_or_default()))
        }
    }
}

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).expect("標準入力を読めません");
    let requests: Vec<Json> = input.lines().map(Json::parse).collect();
    let mut table = Table::default();
    for request in &requests {
        if let Some(name) = request.find("extern") {
            table.0.insert((name.text().to_owned(), request.get("argument").clone()), request.get("result").clone());
        }
    }
    // 規則の panic だけを静かに受け止める。引数の変換の panic は、下で標準エラーに書いて異常終了する
    std::panic::set_hook(Box::new(|_| {}));
    let started = catch_unwind(AssertUnwindSafe(|| rules(table)));
    let mut out = BufWriter::new(io::stdout().lock());
    let asked = requests.iter().filter(|request| request.find("extern").is_none());
    // 設定の検査で起動できなければ、すべての依頼に失敗を返す
    let Ok(Ok(rules)) = started else {
        let reason = started.map_or_else(|_| "起動の途中で panic しました".to_owned(), |refused| refused.unwrap_err().to_string());
        asked.for_each(|_| writeln!(out, "{{\"error\":{}}}", quoted(&reason)).expect("標準出力に書けません"));
        return;
    };
    for request in asked {
        match catch_unwind(AssertUnwindSafe(|| dispatch(&rules, request))) {
            Ok(line) => writeln!(out, "{line}").expect("標準出力に書けません"),
            Err(_) => {
                eprintln!("依頼を処理できません: {request:?}");
                std::process::exit(2);
            }
        }
    }
}
