//! 生成した規則が使う型と関数。値はすべて不変で、集合と Map は内容で比較する。

pub use crate::collections::{Map, Set, Source};
use std::fmt;
use std::hint::black_box;
use std::ops::{Add, Sub};

/// 値が型の制約に反したことを表す。秘密を含みうるので、値そのものは持たない
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ParseError {
    pub type_name: &'static str,
    pub reason: String,
}

impl ParseError {
    pub(crate) fn new(type_name: &'static str, reason: impl Into<String>) -> Self {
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
    Text,
    MultilineText,
}

impl Charset {
    const fn name(self) -> &'static str {
        match self {
            Self::Ascii => "ascii",
            Self::Base64Url => "base64url",
            Self::Unreserved => "unreserved",
            Self::Text => "text",
            Self::MultilineText => "multilineText",
        }
    }

    const fn allows(self, c: char) -> bool {
        match self {
            Self::Ascii => matches!(c, ' '..='~'),
            Self::Base64Url => c.is_ascii_alphanumeric() || matches!(c, '_' | '-'),
            Self::Unreserved => c.is_ascii_alphanumeric() || matches!(c, '-' | '.' | '_' | '~'),
            Self::Text => is_text(c),
            Self::MultilineText => c == '\n' || is_text(c),
        }
    }
}

const fn is_text(c: char) -> bool {
    matches!(
        c,
        '\u{20}'..='\u{7e}'
            | '\u{a0}'..='\u{2027}'
            | '\u{202f}'..='\u{2065}'
            | '\u{206a}'..='\u{d7ff}'
            | '\u{e000}'..='\u{fdcf}'
            | '\u{fdf0}'..='\u{fffd}'
    ) || c as u32 >= 0x10000 && c as u32 & 0xffff <= 0xfffd
}

const fn is_blank(c: char) -> bool {
    matches!(
        c,
        '\t'..='\r'
            | ' '
            | '\u{85}'
            | '\u{a0}'
            | '\u{ad}'
            | '\u{34f}'
            | '\u{61c}'
            | '\u{115f}'..='\u{1160}'
            | '\u{1680}'
            | '\u{17b4}'..='\u{17b5}'
            | '\u{180b}'..='\u{180f}'
            | '\u{2000}'..='\u{200f}'
            | '\u{2028}'..='\u{202f}'
            | '\u{205f}'..='\u{206f}'
            | '\u{2800}'
            | '\u{3000}'
            | '\u{3164}'
            | '\u{fe00}'..='\u{fe0f}'
            | '\u{feff}'
            | '\u{ffa0}'
            | '\u{fff0}'..='\u{fff8}'
            | '\u{13441}'..='\u{13442}'
            | '\u{1bca0}'..='\u{1bca3}'
            | '\u{1d173}'..='\u{1d17a}'
            | '\u{e0000}'..='\u{e0fff}'
    )
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Format {
    Birthdate,
    E164,
}

impl Format {
    const fn name(self) -> &'static str {
        match self {
            Self::Birthdate => "birthdate",
            Self::E164 => "e164",
        }
    }

    fn accepts(self, text: &str) -> bool {
        match self {
            Self::Birthdate => is_birthdate(text.as_bytes()),
            Self::E164 => is_e164(text.as_bytes()),
        }
    }
}

fn number_of(digits: &[u8]) -> Option<u64> {
    digits.iter().try_fold(0, |number, digit| digit.is_ascii_digit().then(|| number * 10 + u64::from(digit - b'0')))
}

const fn days_in(year: u64, month: u64) -> u64 {
    match month {
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

fn is_birthdate(text: &[u8]) -> bool {
    if text.len() == 4 {
        return number_of(text).is_some_and(|year| year >= 1);
    }
    if text.len() != 10 || text[4] != b'-' || text[7] != b'-' {
        return false;
    }
    let (Some(year), Some(month), Some(day)) = (number_of(&text[..4]), number_of(&text[5..7]), number_of(&text[8..]))
    else {
        return false;
    };
    (1..=12).contains(&month) && (1..=days_in(year, month)).contains(&day)
}

fn is_e164(text: &[u8]) -> bool {
    match text {
        [b'+', b'1'..=b'9', rest @ ..] => (1..=14).contains(&rest.len()) && number_of(rest).is_some(),
        _ => false,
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
    if !text.chars().all(|c| charset.allows(c)) {
        return Err(ParseError::new(type_name, format!("文字集合 {} に含まれない文字があります", charset.name())));
    }
    check_length(type_name, &text, min_length, max_length)?;
    Ok(text)
}

pub fn check_non_blank_string(
    type_name: &'static str,
    text: String,
    charset: Charset,
    min_length: Option<usize>,
    max_length: Option<usize>,
) -> Result<String, ParseError> {
    let text = check_string(type_name, text, charset, min_length, max_length)?;
    if text.chars().all(is_blank) {
        return Err(ParseError::new(type_name, "空か、空白や表示されない文字だけの文字列です"));
    }
    Ok(text)
}

pub fn check_formatted_string(
    type_name: &'static str,
    text: String,
    charset: Charset,
    min_length: Option<usize>,
    max_length: Option<usize>,
    not_blank: bool,
    format: Format,
) -> Result<String, ParseError> {
    let checker = if not_blank { check_non_blank_string } else { check_string };
    let text = checker(type_name, text, charset, min_length, max_length)?;
    if !format.accepts(&text) {
        return Err(ParseError::new(type_name, format!("書式 {} に合いません", format.name())));
    }
    Ok(text)
}

fn check_length(
    type_name: &'static str,
    text: &str,
    min_length: Option<usize>,
    max_length: Option<usize>,
) -> Result<(), ParseError> {
    let length = text.chars().count();
    if let Some(min) = min_length.filter(|min| length < *min) {
        return Err(ParseError::new(type_name, format!("長さが下限 {min} 未満です")));
    }
    if let Some(max) = max_length.filter(|max| length > *max) {
        return Err(ParseError::new(type_name, format!("長さが上限 {max} を超えています")));
    }
    Ok(())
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

pub fn join<T, R>(items: &[T], separator: &str, text: impl Fn(&T) -> &str, wrap: impl Fn(String) -> R) -> R {
    wrap(items.iter().map(text).collect::<Vec<_>>().join(separator))
}

pub fn filter_list<T: Clone>(items: &[T], accepts: impl Fn(&T) -> bool) -> Vec<T> {
    items.iter().filter(|item| accepts(item)).cloned().collect()
}
