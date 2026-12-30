//! 標準プラグインの部品。暗号と乱数は、実績のあるクレートに任せる。

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use sha2::{Digest, Sha256};
use std::time::{SystemTime, UNIX_EPOCH};

/// # Panics
///
/// ASCII ではない文字があれば panic する
pub fn ascii_bytes(text: &str) -> Vec<u8> {
    assert!(text.is_ascii(), "ASCII ではありません");
    text.as_bytes().to_vec()
}

pub fn sha256(input: &[u8]) -> Vec<u8> {
    Sha256::digest(input).to_vec()
}

pub fn base64url(input: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(input)
}

/// 秘密の値の代わりに保存する、SHA-256 のダイジェスト
pub fn digest(text: &str) -> String {
    base64url(&sha256(&ascii_bytes(text)))
}

/// 暗号用の乱数から作る、256ビットの識別子
///
/// # Panics
///
/// OS から乱数を得られなければ panic する。推測できる識別子を返すことはない
pub fn random_id() -> String {
    let mut bytes = [0; 32];
    if let Err(error) = getrandom::fill(&mut bytes) {
        panic!("乱数を得られません: {error}");
    }
    base64url(&bytes)
}

/// Unix 時刻の秒
///
/// # Panics
///
/// OS の時刻が1970年より前なら panic する
pub fn system_clock() -> i64 {
    match SystemTime::now().duration_since(UNIX_EPOCH).map(|elapsed| i64::try_from(elapsed.as_secs())) {
        Ok(Ok(seconds)) => seconds,
        Ok(Err(_)) | Err(_) => panic!("OS の時刻が不正です"),
    }
}

/// URI の解釈 (std.uri.parse) の結果。契約は tests/vectors/uri-interpretation.json で確かめる
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct UriParts<'a> {
    pub scheme: &'a str,
    pub has_authority: bool,
    pub userinfo: Option<&'a str>,
    pub host: &'a str,
    pub port: Option<&'a str>,
    pub path: &'a str,
    pub query: Option<&'a str>,
    pub fragment: Option<&'a str>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum UriFailure {
    Unparseable,
    PercentEncodedHost,
    NotLowercase,
    TrailingDotHost,
    MissingHost,
}

/// RFC 3986 の構文で URI を分ける。値は正規化しない
pub fn parse_uri(text: &str) -> Result<UriParts<'_>, UriFailure> {
    let (scheme, rest) = text.split_once(':').ok_or(UriFailure::Unparseable)?;
    let (rest, fragment) = split_optional(rest, '#');
    let (hierarchy, query) = split_optional(rest, '?');
    let (authority, path) = match hierarchy.strip_prefix("//") {
        Some(rest) => {
            let (authority, path) = rest.split_at(rest.find('/').unwrap_or(rest.len()));
            (Some(authority), path)
        }
        None => (None, hierarchy),
    };
    let is_valid = is_scheme(scheme)
        && [fragment, query].into_iter().flatten().all(|part| has_only(part, b":@/?"))
        && has_only(path, b":@/");
    if !is_valid {
        return Err(UriFailure::Unparseable);
    }
    let Authority { userinfo, host, port } = match authority {
        Some(authority) => split_authority(authority).ok_or(UriFailure::Unparseable)?,
        None => Authority { userinfo: None, host: "", port: None },
    };
    if host.contains('%') {
        return Err(UriFailure::PercentEncodedHost);
    }
    if [scheme, host].iter().any(|part| part.bytes().any(|byte| byte.is_ascii_uppercase())) {
        return Err(UriFailure::NotLowercase);
    }
    if host.ends_with('.') {
        return Err(UriFailure::TrailingDotHost);
    }
    if matches!(scheme, "http" | "https") && host.is_empty() {
        return Err(UriFailure::MissingHost);
    }
    Ok(UriParts { scheme, has_authority: authority.is_some(), userinfo, host, port, path, query, fragment })
}

struct Authority<'a> {
    userinfo: Option<&'a str>,
    host: &'a str,
    port: Option<&'a str>,
}

fn split_authority(text: &str) -> Option<Authority<'_>> {
    let (userinfo, host_port) = match text.split_once('@') {
        Some((userinfo, rest)) => (Some(userinfo), rest),
        None => (None, text),
    };
    // 文字の検査は、2つ目の @ も拒否する
    if !userinfo.is_none_or(|part| has_only(part, b":")) {
        return None;
    }
    let (host, port) = if host_port.starts_with('[') {
        let (host, rest) = host_port.split_at(host_port.find(']')? + 1);
        if !is_ip_literal(&host[1..host.len() - 1]) {
            return None;
        }
        (host, if rest.is_empty() { None } else { Some(rest.strip_prefix(':')?) })
    } else {
        let (host, port) = split_optional(host_port, ':');
        if !has_only(host, b"") {
            return None;
        }
        (host, port)
    };
    port.is_none_or(is_port).then_some(Authority { userinfo, host, port })
}

fn split_optional(text: &str, separator: char) -> (&str, Option<&str>) {
    match text.split_once(separator) {
        Some((before, after)) => (before, Some(after)),
        None => (text, None),
    }
}

fn is_scheme(text: &str) -> bool {
    text.starts_with(|c: char| c.is_ascii_alphabetic())
        && text.bytes().all(|byte| byte.is_ascii_alphanumeric() || b"+-.".contains(&byte))
}

fn is_unreserved_or_sub_delim(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || b"-._~!$&'()*+,;=".contains(&byte)
}

/// unreserved、sub-delims、パーセント符号化、`extra` の文字だけからなるか
fn has_only(text: &str, extra: &[u8]) -> bool {
    let mut rest = text.as_bytes();
    loop {
        rest = match rest {
            [] => return true,
            [b'%', high, low, tail @ ..] if high.is_ascii_hexdigit() && low.is_ascii_hexdigit() => tail,
            [byte, tail @ ..] if is_unreserved_or_sub_delim(*byte) || extra.contains(byte) => tail,
            _ => return false,
        };
    }
}

fn is_port(text: &str) -> bool {
    let significant = text.trim_start_matches('0');
    !text.is_empty()
        && text.bytes().all(|byte| byte.is_ascii_digit())
        && (significant.is_empty() || significant.parse::<u16>().is_ok())
}

fn is_ip_literal(text: &str) -> bool {
    is_ipv6(text) || is_ip_future(text)
}

fn is_ip_future(text: &str) -> bool {
    let Some((version, address)) = text.strip_prefix(['v', 'V']).and_then(|rest| rest.split_once('.')) else {
        return false;
    };
    !version.is_empty()
        && version.bytes().all(|byte| byte.is_ascii_hexdigit())
        && !address.is_empty()
        && address.bytes().all(|byte| is_unreserved_or_sub_delim(byte) || byte == b':')
}

fn is_ipv6(text: &str) -> bool {
    match text.split_once("::") {
        None => group_count(text) == Some(8),
        Some((head, tail)) => {
            let head_count = if head.is_empty() { Some(0) } else { hex_group_count(head) };
            let tail_count = if tail.is_empty() { Some(0) } else { group_count(tail) };
            head_count.zip(tail_count).is_some_and(|(head, tail)| head + tail <= 7)
        }
    }
}

/// 16ビットの組の数。最後の組だけは、2組にあたる IPv4 アドレスでもよい
fn group_count(text: &str) -> Option<usize> {
    let last = text.rsplit(':').next()?;
    if !is_ipv4(last) {
        return hex_group_count(text);
    }
    match text.strip_suffix(last)?.strip_suffix(':') {
        Some(head) => Some(hex_group_count(head)? + 2),
        None => Some(2),
    }
}

fn hex_group_count(text: &str) -> Option<usize> {
    let is_group = |group: &str| (1..=4).contains(&group.len()) && group.bytes().all(|byte| byte.is_ascii_hexdigit());
    text.split(':').all(is_group).then(|| text.split(':').count())
}

fn is_ipv4(text: &str) -> bool {
    let is_octet = |octet: &str| {
        octet.bytes().all(|byte| byte.is_ascii_digit())
            && (octet == "0" || !octet.starts_with('0'))
            && octet.parse::<u8>().is_ok()
    };
    text.split('.').count() == 4 && text.split('.').all(is_octet)
}
