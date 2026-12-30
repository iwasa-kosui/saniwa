//! 生成した規則が使う型と関数。値はすべて不変で、集合と Map は内容で比較する。

use std::collections::{BTreeMap, BTreeSet, btree_map, btree_set};
use std::fmt;
use std::hint::black_box;
use std::ops::{Add, Index, Sub};

/// 値が型の制約に反したことを表す。秘密を含みうるので、値そのものは持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ParseError {
    pub type_name: &'static str,
    pub reason: String,
}

impl ParseError {
    fn new(type_name: &'static str, reason: impl Into<String>) -> Self {
        Self { type_name, reason: reason.into() }
    }
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.type_name, self.reason)
    }
}

impl std::error::Error for ParseError {}

/// 設定値が条件に反したことを表す。`setting` は DSL での名前である
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ConfigError {
    pub setting: &'static str,
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "設定 {} が条件に反しています", self.setting)
    }
}

impl std::error::Error for ConfigError {}

/// DSL に書いたリテラルを取り出す。リテラルの制約は生成の前に検査しているので、失敗は生成器の誤りである
pub fn literal<T>(parsed: Result<T, ParseError>) -> T {
    match parsed {
        Ok(value) => value,
        Err(error) => panic!("リテラルが不正です: {error}"),
    }
}

/// どの言語の実装でも正確に表せる範囲 (絶対値が 2^53 - 1 以下) の整数
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Int(i64);

impl Int {
    pub const MAX: Self = Self(9_007_199_254_740_991);
    pub const MIN: Self = Self(-9_007_199_254_740_991);

    pub fn parse(value: i64) -> Result<Self, ParseError> {
        if (Self::MIN.0..=Self::MAX.0).contains(&value) {
            Ok(Self(value))
        } else {
            Err(ParseError::new("Int", format!("安全な整数ではありません: {value}")))
        }
    }

    /// # Panics
    ///
    /// 範囲を外れた値を渡すと panic する。外部から受け取った値には `parse` を使う
    pub const fn new(value: i64) -> Self {
        assert!(Self::MIN.0 <= value && value <= Self::MAX.0, "安全な整数ではありません");
        Self(value)
    }

    pub const fn get(self) -> i64 {
        self.0
    }
}

impl fmt::Display for Int {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

/// 結果が範囲を外れると panic する
impl Add for Int {
    type Output = Self;

    fn add(self, other: Self) -> Self {
        Self::new(self.0 + other.0)
    }
}

/// 結果が範囲を外れると panic する
impl Sub for Int {
    type Output = Self;

    fn sub(self, other: Self) -> Self {
        Self::new(self.0 - other.0)
    }
}

/// 文字列の型で使える文字の集合
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Charset {
    Ascii,
    Base64Url,
    Unreserved,
}

impl Charset {
    const fn name(self) -> &'static str {
        match self {
            Self::Ascii => "ascii",
            Self::Base64Url => "base64url",
            Self::Unreserved => "unreserved",
        }
    }

    const fn allows(self, byte: u8) -> bool {
        match self {
            Self::Ascii => matches!(byte, 0x20..=0x7e),
            Self::Base64Url => byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'-'),
            Self::Unreserved => byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'.' | b'_' | b'~'),
        }
    }
}

/// 秘密の文字列。`Debug` は値を出さない。順序とハッシュを持たないので、集合の要素や Map のキーにはできない
#[derive(Clone, Eq)]
pub struct Secret(String);

impl Secret {
    pub const fn new(text: String) -> Self {
        Self(text)
    }

    /// 値を取り出す。取り出した値は、比較の時間やログから漏れうる
    pub fn reveal(&self) -> &str {
        &self.0
    }
}

/// 最初に異なる文字で止まらない。長さの違いは時間に現れる
impl PartialEq for Secret {
    fn eq(&self, other: &Self) -> bool {
        let (left, right) = (self.0.as_bytes(), other.0.as_bytes());
        if left.len() != right.len() {
            return false;
        }
        // 途中の結果を最適化から隠し、比較を打ち切る形に書き換えさせない
        left.iter().zip(right).fold(0, |found, (a, b)| black_box(found | (a ^ b))) == 0
    }
}

impl fmt::Debug for Secret {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("[秘密]")
    }
}

/// 識別子を検査する。空の文字列を拒否する
pub fn check_id(type_name: &'static str, text: String) -> Result<String, ParseError> {
    if text.is_empty() { Err(ParseError::new(type_name, "空の文字列です")) } else { Ok(text) }
}

/// 文字列の文字の集合と長さを検査する
pub fn check_string(
    type_name: &'static str,
    text: String,
    charset: Charset,
    min_length: Option<usize>,
    max_length: Option<usize>,
) -> Result<String, ParseError> {
    if !text.bytes().all(|byte| charset.allows(byte)) {
        return Err(ParseError::new(type_name, format!("文字集合 {} に含まれない文字があります", charset.name())));
    }
    if let Some(min) = min_length.filter(|min| text.len() < *min) {
        return Err(ParseError::new(type_name, format!("長さが下限 {min} 未満です")));
    }
    if let Some(max) = max_length.filter(|max| text.len() > *max) {
        return Err(ParseError::new(type_name, format!("長さが上限 {max} を超えています")));
    }
    Ok(text)
}

/// スキームを持つ URI の構文に合うか検査する。`schemes` が無ければ、どのスキームも許す
pub fn check_uri(type_name: &'static str, text: String, schemes: Option<&[&str]>) -> Result<String, ParseError> {
    let Some(scheme) = scheme_of(&text) else {
        return Err(ParseError::new(type_name, "スキームを持つ URI ではありません"));
    };
    if schemes.is_some_and(|allowed| !allowed.contains(&scheme.to_ascii_lowercase().as_str())) {
        return Err(ParseError::new(type_name, format!("スキーム {scheme} は許可されていません")));
    }
    Ok(text)
}

fn scheme_of(text: &str) -> Option<&str> {
    let (scheme, rest) = text.split_once(':')?;
    let starts_with_letter = scheme.bytes().next().is_some_and(|byte| byte.is_ascii_alphabetic());
    let is_scheme = scheme.bytes().all(|byte| byte.is_ascii_alphanumeric() || b"+-.".contains(&byte));
    (starts_with_letter && is_scheme && has_uri_characters_only(rest.as_bytes())).then_some(scheme)
}

fn has_uri_characters_only(text: &[u8]) -> bool {
    let mut rest = text;
    loop {
        rest = match rest {
            [] => return true,
            [b'%', high, low, tail @ ..] if high.is_ascii_hexdigit() && low.is_ascii_hexdigit() => tail,
            [byte, tail @ ..] if byte.is_ascii_alphanumeric() || b"-._~:/?#[]@!$&'()*+,;=".contains(byte) => tail,
            _ => return false,
        };
    }
}

/// バイト列の長さを検査する
pub fn check_bytes(type_name: &'static str, bytes: Vec<u8>, length: Option<usize>) -> Result<Vec<u8>, ParseError> {
    match length.filter(|length| bytes.len() != *length) {
        Some(length) => Err(ParseError::new(type_name, format!("長さが {length} バイトではありません"))),
        None => Ok(bytes),
    }
}

/// 期間の秒数の範囲を検査する
pub fn check_seconds(
    type_name: &'static str,
    seconds: i64,
    min: Option<i64>,
    max: Option<i64>,
) -> Result<Int, ParseError> {
    let parsed = Int::parse(seconds).map_err(|_| ParseError::new(type_name, "秒数が安全な整数ではありません"))?;
    if let Some(min) = min.filter(|min| seconds < *min) {
        return Err(ParseError::new(type_name, format!("下限 {min} 秒未満です")));
    }
    if let Some(max) = max.filter(|max| seconds > *max) {
        return Err(ParseError::new(type_name, format!("上限 {max} 秒を超えています")));
    }
    Ok(parsed)
}

/// 規則に反したときの重さ
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum RuleSeverity {
    Violation,
    Warning,
}

/// 規則の識別子ごとの、制約と重さ。`constraint` と `field` は DSL での名前である
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RuleDefinition {
    pub constraint: &'static str,
    pub title: &'static str,
    pub field: &'static str,
    pub severity: RuleSeverity,
}

/// 文字列を区切り、要素ごとに `wrap` を適用する。空の文字列は、要素の無い列にする
pub fn split<T>(text: &str, separator: &str, wrap: impl Fn(String) -> T) -> Vec<T> {
    if text.is_empty() {
        return Vec::new();
    }
    text.split(separator).map(|part| wrap(part.to_owned())).collect()
}

/// 不変の集合
#[derive(Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Set<T>(BTreeSet<T>);

impl<T: Ord> Set<T> {
    pub const fn new() -> Self {
        Self(BTreeSet::new())
    }

    pub fn iter(&self) -> btree_set::Iter<'_, T> {
        self.0.iter()
    }

    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }

    /// 要素の数
    pub fn size(&self) -> Int {
        size_of(self.0.len())
    }

    pub fn contains(&self, item: &T) -> bool {
        self.0.contains(item)
    }
}

impl<T: Ord + Clone> Set<T> {
    pub fn union(&self, other: &Self) -> Self {
        Self(self.0.union(&other.0).cloned().collect())
    }

    /// すべての集合の和集合
    pub fn union_all<const N: usize>(sets: [Self; N]) -> Self {
        sets.into_iter().fold(Self::new(), |found, set| found.union(&set))
    }

    /// `other` に含まれない要素だけを残す
    pub fn exclude(&self, other: &Self) -> Self {
        Self(self.0.difference(&other.0).cloned().collect())
    }

    pub fn filter(&self, keep: impl Fn(&T) -> bool) -> Self {
        Self(self.0.iter().filter(|item| keep(item)).cloned().collect())
    }

    pub fn map<U: Ord>(&self, f: impl Fn(&T) -> U) -> Set<U> {
        self.0.iter().map(f).collect()
    }

    /// 各要素をキーとし、`f` の結果を値とする Map
    pub fn to_map<V>(&self, f: impl Fn(&T) -> V) -> Map<T, V> {
        Map(self.0.iter().map(|item| (item.clone(), f(item))).collect())
    }
}

impl<T: Ord> Default for Set<T> {
    fn default() -> Self {
        Self::new()
    }
}

impl<T: fmt::Debug> fmt::Debug for Set<T> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

impl<T: Ord, const N: usize> From<[T; N]> for Set<T> {
    fn from(items: [T; N]) -> Self {
        Self(BTreeSet::from(items))
    }
}

impl<T: Ord> FromIterator<T> for Set<T> {
    fn from_iter<I: IntoIterator<Item = T>>(items: I) -> Self {
        Self(items.into_iter().collect())
    }
}

impl<'a, T> IntoIterator for &'a Set<T> {
    type Item = &'a T;
    type IntoIter = btree_set::Iter<'a, T>;

    fn into_iter(self) -> Self::IntoIter {
        self.0.iter()
    }
}

/// 不変の Map。`map[&key]` は、キーが無ければ panic する
#[derive(Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Map<K, V>(BTreeMap<K, V>);

impl<K: Ord, V> Map<K, V> {
    pub const fn new() -> Self {
        Self(BTreeMap::new())
    }

    /// キーと値の組から作る。キーが重複していれば失敗する
    pub fn parse(entries: impl IntoIterator<Item = (K, V)>) -> Result<Self, ParseError> {
        let mut found = BTreeMap::new();
        for (key, value) in entries {
            if found.insert(key, value).is_some() {
                return Err(ParseError::new("Map", "キーが重複しています"));
            }
        }
        Ok(Self(found))
    }

    pub fn iter(&self) -> btree_map::Iter<'_, K, V> {
        self.0.iter()
    }

    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }

    /// 組の数
    pub fn size(&self) -> Int {
        size_of(self.0.len())
    }

    pub fn contains_key(&self, key: &K) -> bool {
        self.0.contains_key(key)
    }

    pub fn get(&self, key: &K) -> Option<&V> {
        self.0.get(key)
    }
}

impl<K: Ord + Clone, V: Clone> Map<K, V> {
    pub fn keys(&self) -> Set<K> {
        self.0.keys().cloned().collect()
    }

    /// `key` の値を `value` にした、新しい Map
    pub fn put(&self, key: K, value: V) -> Self {
        let mut next = self.0.clone();
        next.insert(key, value);
        Self(next)
    }
}

impl<K: Ord, V> Default for Map<K, V> {
    fn default() -> Self {
        Self::new()
    }
}

impl<K: fmt::Debug, V: fmt::Debug> fmt::Debug for Map<K, V> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

impl<K: Ord, V> Index<&K> for Map<K, V> {
    type Output = V;

    /// # Panics
    ///
    /// キーが無ければ panic する
    fn index(&self, key: &K) -> &V {
        match self.0.get(key) {
            Some(value) => value,
            None => panic!("Map にキーがありません"),
        }
    }
}

impl<'a, K, V> IntoIterator for &'a Map<K, V> {
    type Item = (&'a K, &'a V);
    type IntoIter = btree_map::Iter<'a, K, V>;

    fn into_iter(self) -> Self::IntoIter {
        self.0.iter()
    }
}

fn size_of(length: usize) -> Int {
    match i64::try_from(length) {
        Ok(length) => Int::new(length),
        Err(_) => panic!("要素が多すぎます"),
    }
}
