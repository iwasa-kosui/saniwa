//! 状態を、集合の要素と Map のキーごとに読み書きする保存先。
//!
//! 規則が要素を参照したときに、その要素だけを、同じトランザクションの中で読み込む。規則を途中で打ち切って計算し直すことは
//! しないので、panic の巻き戻しに頼らず、`panic = "abort"` でも動く。読み込みに失敗したときは、失敗を覚えて最後まで計算し、
//! 結果を捨てて失敗を返す。

use saniwa_session::runtime::{Int, Map, ParseError, Set, Source};
use serde_json::Value;
use std::collections::BTreeMap;
use std::fmt;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

/// 要素ごとの保存先
pub trait EntryDb {
    type Error: Send + 'static;
    type Transaction: EntryTransaction<Error = Self::Error>;

    /// トランザクションを始める。
    ///
    /// どのトランザクションも、直列に実行したときと同じ結果にする (分離レベル SERIALIZABLE)。
    /// 無いことを確かめたキーへの、ほかのトランザクションの書き込みも、衝突として扱う。
    /// これを満たさない保存先では、1つの認可コードを2回交換できてしまう
    fn begin(&self) -> Result<Self::Transaction, Self::Error>;
}

/// 要素ごとの読み書き。`key` と `value` は JSON の文字列。`commit` せずに破棄すれば、書き込みをすべて取り消す
///
/// 読み込む途中の状態が所有するので、接続の借用ではなく、接続そのもの (接続プールから取り出した接続など) を持つ
pub trait EntryTransaction: Send + 'static {
    type Error;

    fn read(&mut self, table: &str, key: &str) -> Result<Option<String>, Self::Error>;
    fn read_all(&mut self, table: &str) -> Result<Vec<(String, String)>, Self::Error>;
    fn write(&mut self, table: &str, key: &str, value: &str) -> Result<(), Self::Error>;
    fn remove(&mut self, table: &str, key: &str) -> Result<(), Self::Error>;
    fn commit(self) -> Result<(), Self::Error>;
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum EntryError<E> {
    Db(E),
    /// 保存した値が、型の制約か形式に反する
    Malformed {
        table: &'static str,
        reason: Malformed,
    },
}

impl<E: fmt::Display> fmt::Display for EntryError<E> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Db(error) => write!(f, "保存先の操作に失敗しました: {error}"),
            Self::Malformed { table, reason } => write!(f, "状態変数 {table} の保存した値を読めません: {reason}"),
        }
    }
}

impl<E: std::error::Error> std::error::Error for EntryError<E> {}

/// 保存した値を読めない理由。値そのものは持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Malformed(String);

impl Malformed {
    pub fn new(reason: impl Into<String>) -> Self {
        Self(reason.into())
    }
}

impl fmt::Display for Malformed {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Malformed {}

impl From<ParseError> for Malformed {
    fn from(error: ParseError) -> Self {
        Self(error.to_string())
    }
}

/// 保存する JSON との変換。どの言語の実装とも、同じ文字列にする
pub trait Codec {
    fn write(&self, out: &mut String);

    fn read(stored: &Value) -> Result<Self, Malformed>
    where
        Self: Sized;
}

pub fn encode(value: &impl Codec) -> String {
    let mut out = String::new();
    value.write(&mut out);
    out
}

pub fn decode<T: Codec>(stored: &str) -> Result<T, Malformed> {
    match serde_json::from_str(stored) {
        Ok(value) => T::read(&value),
        Err(_) => Err(Malformed::new("JSON ではありません")),
    }
}

pub fn write_text(text: &str, out: &mut String) {
    out.push_str(&Value::from(text).to_string());
}

pub fn text_of(stored: &Value) -> Result<&str, Malformed> {
    stored.as_str().ok_or_else(|| Malformed::new("文字列ではありません"))
}

pub fn integer_of(stored: &Value) -> Result<i64, Malformed> {
    stored.as_i64().ok_or_else(|| Malformed::new("整数ではありません"))
}

fn items_of(stored: &Value) -> Result<&[Value], Malformed> {
    stored.as_array().map(Vec::as_slice).ok_or_else(|| Malformed::new("列ではありません"))
}

fn write_items(items: impl IntoIterator<Item = String>, out: &mut String) {
    out.push('[');
    for (index, item) in items.into_iter().enumerate() {
        if index > 0 {
            out.push(',');
        }
        out.push_str(&item);
    }
    out.push(']');
}

/// UTF-16 の符号単位の順に並べる。JavaScript の文字列の順と同じで、U+10000 以上の文字があれば、Rust の文字列の順と異なる
fn sorted(items: impl Iterator<Item = String>) -> Vec<String> {
    let mut items: Vec<String> = items.collect();
    items.sort_unstable_by(|left, right| left.encode_utf16().cmp(right.encode_utf16()));
    items
}

/// 集合の表の値。要素があれば `true` を置く
impl Codec for () {
    fn write(&self, out: &mut String) {
        out.push_str("true");
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        if *stored == Value::Bool(true) {
            Ok(())
        } else {
            Err(Malformed::new("集合の表の値が true ではありません"))
        }
    }
}

impl Codec for bool {
    fn write(&self, out: &mut String) {
        out.push_str(if *self { "true" } else { "false" });
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        stored.as_bool().ok_or_else(|| Malformed::new("真偽値ではありません"))
    }
}

impl Codec for Int {
    fn write(&self, out: &mut String) {
        out.push_str(&self.to_string());
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(integer_of(stored)?)?)
    }
}

impl<T: Codec> Codec for Option<T> {
    fn write(&self, out: &mut String) {
        write_items(self.iter().map(encode), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match items_of(stored)? {
            [] => Ok(None),
            [value] => Ok(Some(T::read(value)?)),
            _ => Err(Malformed::new("任意の値が2つ以上あります")),
        }
    }
}

impl<T: Codec + Ord + Clone> Codec for Set<T> {
    fn write(&self, out: &mut String) {
        write_items(sorted(self.iter().map(encode)), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let items = items_of(stored)?;
        let found: Self = items.iter().map(T::read).collect::<Result<_, _>>()?;
        if found.iter().count() == items.len() {
            Ok(found)
        } else {
            Err(Malformed::new("集合の要素が重複しています"))
        }
    }
}

impl<K: Codec + Ord + Clone, V: Codec + Clone> Codec for Map<K, V> {
    fn write(&self, out: &mut String) {
        write_items(sorted(self.iter().map(|(key, value)| format!("[{},{}]", encode(key), encode(value)))), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let entry = |entry: &Value| match items_of(entry)? {
            [key, value] => Ok((K::read(key)?, V::read(value)?)),
            _ => Err(Malformed::new("キーと値の組ではありません")),
        };
        Ok(Self::parse(items_of(stored)?.iter().map(entry).collect::<Result<Vec<_>, Malformed>>()?)?)
    }
}

/// レコードを、宣言した順のフィールドで書く
pub struct Record<'a> {
    out: &'a mut String,
    separator: char,
}

impl<'a> Record<'a> {
    pub fn new(out: &'a mut String) -> Self {
        Self { out, separator: '{' }
    }

    pub fn field(self, name: &str, value: &impl Codec) -> Self {
        self.out.push(self.separator);
        write_text(name, self.out);
        self.out.push(':');
        value.write(self.out);
        Self { separator: ',', ..self }
    }

    pub fn end(self) {
        if self.separator == '{' {
            self.out.push('{');
        }
        self.out.push('}');
    }
}

/// 保存したレコードのフィールド
pub struct Fields<'a>(&'a serde_json::Map<String, Value>);

impl<'a> Fields<'a> {
    /// 宣言した `count` 個のほかに、フィールドがあってはならない
    pub fn of(stored: &'a Value, count: usize) -> Result<Self, Malformed> {
        match stored.as_object() {
            Some(fields) if fields.len() == count => Ok(Self(fields)),
            Some(_) => Err(Malformed::new("レコードのフィールドの数が違います")),
            None => Err(Malformed::new("レコードではありません")),
        }
    }

    pub fn get<T: Codec>(&self, name: &str) -> Result<T, Malformed> {
        match self.0.get(name) {
            Some(value) => T::read(value),
            None => Err(Malformed::new(format!("フィールド {name} がありません"))),
        }
    }
}

/// 構成子の名前と、あればその値を並べて書く
pub fn write_variant(name: &str, value: Option<&dyn Codec>, out: &mut String) {
    let payload = value.map(|value| {
        let mut payload = String::new();
        value.write(&mut payload);
        payload
    });
    let mut quoted = String::new();
    write_text(name, &mut quoted);
    write_items([quoted].into_iter().chain(payload), out);
}

pub fn variant_of(stored: &Value) -> Result<(&str, Option<&Value>), Malformed> {
    match items_of(stored)? {
        [name] => Ok((text_of(name)?, None)),
        [name, value] => Ok((text_of(name)?, Some(value))),
        _ => Err(Malformed::new("構成子と値の組ではありません")),
    }
}

/// 1つの操作で使うトランザクション。破棄すれば、確定していない書き込みを取り消す
pub(crate) struct Session<T: EntryTransaction>(Arc<Mutex<Active<T>>>);

struct Active<T: EntryTransaction> {
    transaction: Option<T>,
    failure: Option<EntryError<T::Error>>,
}

type Outcome<T, E> = Result<T, EntryError<E>>;

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

impl<T: EntryTransaction> Session<T>
where
    T::Error: Send + 'static,
{
    pub(crate) fn new(transaction: T) -> Self {
        Self(Arc::new(Mutex::new(Active { transaction: Some(transaction), failure: None })))
    }

    pub(crate) fn table(&self, name: &'static str) -> Table<T> {
        Table { active: Arc::clone(&self.0), name }
    }

    /// 読み込みに失敗していれば、その失敗を返す。書き込みと確定の前に必ず確かめるので、誤った結果は呼び出し側へ出ない
    fn check(&self) -> Outcome<(), T::Error> {
        lock(&self.0).failure.take().map_or(Ok(()), Err)
    }

    /// 変わったキーだけを書く
    pub(crate) fn save<K: Codec, V: Codec>(
        &self,
        table: &'static str,
        changes: Vec<(K, Option<V>)>,
    ) -> Outcome<(), T::Error> {
        // 変わったキーを調べるために、読み込むこともある
        self.check()?;
        let mut active = lock(&self.0);
        let transaction = open(&mut active.transaction);
        for (key, value) in changes {
            let key = encode(&key);
            let written = match value {
                Some(value) => transaction.write(table, &key, &encode(&value)),
                None => transaction.remove(table, &key),
            };
            written.map_err(EntryError::Db)?;
        }
        Ok(())
    }

    pub(crate) fn commit(self) -> Outcome<(), T::Error> {
        self.check()?;
        let transaction = lock(&self.0).transaction.take();
        transaction.map_or(Ok(()), T::commit).map_err(EntryError::Db)
    }
}

/// 結果に残った状態が、操作の後も `Active` を持ち続けるので、トランザクションはここで終える
impl<T: EntryTransaction> Drop for Session<T> {
    fn drop(&mut self) {
        let transaction = lock(&self.0).transaction.take();
        drop(transaction);
    }
}

/// # Panics
///
/// 操作が終わった後なら panic する。結果の状態で参照できるのは、操作の間に読み込んだか書いた要素だけである
fn open<T>(transaction: &mut Option<T>) -> &mut T {
    match transaction {
        Some(transaction) => transaction,
        None => panic!("操作が終わった後に、読み込んでいない要素を参照しました"),
    }
}

/// 状態変数ごとの読み込み元
pub(crate) struct Table<T: EntryTransaction> {
    active: Arc<Mutex<Active<T>>>,
    name: &'static str,
}

impl<T: EntryTransaction> Table<T> {
    /// 失敗していれば、それを覚えて、読み込まずに空の値を返す
    fn load<R: Default>(&self, read: impl FnOnce(&mut T) -> Outcome<R, T::Error>) -> R {
        let mut active = lock(&self.active);
        if active.failure.is_some() {
            return R::default();
        }
        match read(open(&mut active.transaction)) {
            Ok(found) => found,
            Err(failure) => {
                active.failure = Some(failure);
                R::default()
            }
        }
    }

    fn malformed(&self, reason: Malformed) -> EntryError<T::Error> {
        EntryError::Malformed { table: self.name, reason }
    }

    fn entry<K: Codec, V: Codec>(&self, key: &str, value: &str) -> Outcome<(K, V), T::Error> {
        let entry = decode::<K>(key).and_then(|found| {
            if encode(&found) == key {
                Ok((found, decode(value)?))
            } else {
                Err(Malformed::new("キーの書き方が違います"))
            }
        });
        entry.map_err(|reason| self.malformed(reason))
    }
}

impl<T: EntryTransaction, K: Codec + Ord, V: Codec> Source<K, V> for Table<T>
where
    T::Error: Send + 'static,
{
    fn read(&self, key: &K) -> Option<V> {
        self.load(|transaction| {
            let stored = transaction.read(self.name, &encode(key)).map_err(EntryError::Db)?;
            stored.map(|value| decode(&value).map_err(|reason| self.malformed(reason))).transpose()
        })
    }

    fn read_all(&self) -> BTreeMap<K, V> {
        self.load(|transaction| {
            let stored = transaction.read_all(self.name).map_err(EntryError::Db)?;
            stored.iter().map(|(key, value)| self.entry(key, value)).collect()
        })
    }
}
