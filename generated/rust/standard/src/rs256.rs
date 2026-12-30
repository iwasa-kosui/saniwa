//! 手元の RSA の鍵による RS256 の署名。
//!
//! 秘密鍵の演算が一定の時間で終わる ring を使う。`rsa` クレートには、時間の差から鍵が漏れる問題 (RUSTSEC-2023-0071) がある。

use crate::jose::{BoxError, Jws, PublicJwk, Signer, decode, encode, object, signing_input};
use crate::parts::sha256;
use ring::rand::SystemRandom;
use ring::rsa::{KeyPair, PublicKeyComponents};
use ring::signature::{RSA_PKCS1_2048_8192_SHA256, RSA_PKCS1_SHA256};
use rustls_pki_types::pem::PemObject;
use rustls_pki_types::{PrivateKeyDer, SubjectPublicKeyInfoDer};
use serde_json::{Map, Value};
use std::fmt;

/// 鍵を使えない理由。鍵の値は持たない
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum KeyError {
    NotPrivate,
    Unsupported,
}

impl fmt::Display for KeyError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::NotPrivate => "署名には秘密鍵が必要です",
            Self::Unsupported => "RS256 の鍵は 2048 ビット以上の RSA の鍵でなければなりません",
        })
    }
}

impl std::error::Error for KeyError {}

/// 署名に使う鍵。ring の制限により、4096 ビットまでで、公開指数が 65537 以上の鍵を使える
pub struct RsaPrivateKey(KeyPair);

impl RsaPrivateKey {
    /// PKCS #8 (`PRIVATE KEY`) か PKCS #1 (`RSA PRIVATE KEY`) の PEM を読む
    pub fn from_pem(pem: &str) -> Result<Self, KeyError> {
        // RFC 7518 Section 3.3: 2048 ビット以上の鍵を使う。ring は、それより短い鍵を読まない
        let pair = match PrivateKeyDer::from_pem_slice(pem.as_bytes()).map_err(|_| KeyError::NotPrivate)? {
            PrivateKeyDer::Pkcs8(der) => KeyPair::from_pkcs8(der.secret_pkcs8_der()),
            PrivateKeyDer::Pkcs1(der) => KeyPair::from_der(der.secret_pkcs1_der()),
            _ => return Err(KeyError::Unsupported),
        };
        pair.map(Self).map_err(|_| KeyError::Unsupported)
    }

    pub fn public_key(&self) -> RsaPublicKey {
        let PublicKeyComponents { n, e } = PublicKeyComponents::<Vec<u8>>::from(self.0.public());
        RsaPublicKey { n, e }
    }
}

/// 検証に使う鍵
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RsaPublicKey {
    n: Vec<u8>,
    e: Vec<u8>,
}

impl RsaPublicKey {
    /// 公開していた JWK を読む。鍵を替えるときは、前の JWK Set の要素を残しておけば、秘密鍵を残さずに済む
    pub fn from_jwk(jwk: &str) -> Result<Self, KeyError> {
        let fields: Map<String, Value> = serde_json::from_str(jwk).map_err(|_| KeyError::Unsupported)?;
        let bytes = |name| fields.get(name).and_then(Value::as_str).and_then(decode).ok_or(KeyError::Unsupported);
        let key = Self::parse(bytes("n")?, bytes("e")?)?;
        if fields.get("kty").is_some_and(|kty| kty == "RSA") { Ok(key) } else { Err(KeyError::Unsupported) }
    }

    /// SubjectPublicKeyInfo (`PUBLIC KEY`) の PEM を読む
    pub fn from_pem(pem: &str) -> Result<Self, KeyError> {
        let der = SubjectPublicKeyInfoDer::from_pem_slice(pem.as_bytes()).map_err(|_| KeyError::Unsupported)?;
        let (n, e) = components_of(&der).ok_or(KeyError::Unsupported)?;
        Self::parse(n.to_vec(), e.to_vec())
    }

    /// `n` と `e` は、先頭に余分な 0 の無いビッグエンディアンの整数
    fn parse(n: Vec<u8>, e: Vec<u8>) -> Result<Self, KeyError> {
        let is_odd = |number: &[u8]| {
            number.first().is_some_and(|first| *first != 0) && number.last().is_some_and(|last| last % 2 == 1)
        };
        let has_enough_bits = n.len() > 256 || (n.len() == 256 && n[0] >= 0x80);
        let is_valid = has_enough_bits && n.len() <= 1_024 && is_odd(&n) && e.len() <= 4 && is_odd(&e) && e != [1];
        if is_valid { Ok(Self { n, e }) } else { Err(KeyError::Unsupported) }
    }

    /// kid は RFC 7638 のサムプリントとする
    fn jwk(&self) -> PublicJwk {
        let (n, e) = (encode(&self.n), encode(&self.e));
        let thumbprint = object(&[("e", e.as_str().into()), ("kty", "RSA".into()), ("n", n.as_str().into())]);
        PublicJwk { n, e, kid: encode(&sha256(thumbprint.as_bytes())) }
    }
}

/// DER の値を1つ読み、内容と残りを返す
fn take(tag: u8, der: &[u8]) -> Option<(&[u8], &[u8])> {
    let (length, rest) = match der {
        [found, _, ..] if *found != tag => return None,
        [_, length @ 0x00..=0x7f, rest @ ..] => (usize::from(*length), rest),
        [_, 0x81, length @ 0x80..=0xff, rest @ ..] => (usize::from(*length), rest),
        [_, 0x82, high @ 0x01..=0xff, low, rest @ ..] => (usize::from(*high) << 8 | usize::from(*low), rest),
        _ => return None,
    };
    rest.split_at_checked(length)
}

/// SubjectPublicKeyInfo から、RSA の公開鍵の `n` と `e` を取り出す (RFC 3279 Section 2.3.1)
fn components_of(der: &[u8]) -> Option<(&[u8], &[u8])> {
    // rsaEncryption と、パラメーターの NULL
    const ALGORITHM: &[u8] = b"\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00";
    let whole = |tag, der| take(tag, der).filter(|(_, rest)| rest.is_empty()).map(|(found, _)| found);
    let (algorithm, rest) = take(0x30, whole(0x30, der)?)?;
    // 先頭の1バイトは、ビット列の余りのビットの数
    let key = whole(0x03, rest)?.strip_prefix(&[0])?;
    let (n, rest) = take(0x02, whole(0x30, key)?)?;
    let e = whole(0x02, rest)?;
    (algorithm == ALGORITHM).then_some((positive(n)?, positive(e)?))
}

/// 最上位のビットが立つ正の整数だけは、先頭に 0 が付く
fn positive(integer: &[u8]) -> Option<&[u8]> {
    match integer {
        [0, rest @ ..] if rest.first().is_some_and(|first| *first >= 0x80) => Some(rest),
        [0x01..=0x7f, ..] => Some(integer),
        _ => None,
    }
}

pub struct Rs256Signer {
    current: RsaPrivateKey,
    kid: String,
    keys: Vec<(PublicJwk, RsaPublicKey)>,
    random: SystemRandom,
}

impl Rs256Signer {
    /// `retired` には、もう署名には使わず、検証のために公開し続ける鍵を渡す
    pub fn new(current: RsaPrivateKey, retired: impl IntoIterator<Item = RsaPublicKey>) -> Self {
        let public = current.public_key();
        let kid = public.jwk().kid;
        let keys = std::iter::once(public).chain(retired).map(|key| (key.jwk(), key)).collect();
        Self { current, kid, keys, random: SystemRandom::new() }
    }
}

impl Signer for Rs256Signer {
    fn algorithm(&self) -> &str {
        "RS256"
    }

    fn sign(&self, claims: &[(&str, Value)]) -> Result<String, BoxError> {
        let input = signing_input(&self.kid, claims);
        let mut signature = vec![0; self.current.0.public().modulus_len()];
        self.current
            .0
            .sign(&RSA_PKCS1_SHA256, &self.random, input.as_bytes(), &mut signature)
            .map_err(|_| "ID Token に署名できません")?;
        Ok(format!("{input}.{}", encode(&signature)))
    }

    fn verify(&self, jwt: &str) -> Result<Option<Map<String, Value>>, BoxError> {
        let Some(jws) = Jws::parse(jwt) else { return Ok(None) };
        let Some((_, key)) = self.keys.iter().find(|(jwk, _)| jwk.kid == jws.kid) else { return Ok(None) };
        let components = PublicKeyComponents { n: &key.n, e: &key.e };
        let verified = components.verify(&RSA_PKCS1_2048_8192_SHA256, jws.input.as_bytes(), &jws.signature);
        Ok(verified.ok().and_then(|()| jws.claims()))
    }

    fn jwks(&self) -> Vec<PublicJwk> {
        self.keys.iter().map(|(jwk, _)| jwk.clone()).collect()
    }
}
