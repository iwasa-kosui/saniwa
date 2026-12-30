//! ID Token の署名と、公開する鍵の組。

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde_json::{Map, Value};
use std::error::Error;

pub type BoxError = Box<dyn Error + Send + Sync>;

/// JWK Set で公開する、RS256 の公開鍵
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PublicJwk {
    pub n: String,
    pub e: String,
    pub kid: String,
}

impl PublicJwk {
    pub fn to_json(&self) -> String {
        object(&[
            ("kty", "RSA".into()),
            ("n", self.n.as_str().into()),
            ("e", self.e.as_str().into()),
            ("kid", self.kid.as_str().into()),
            ("use", "sig".into()),
            ("alg", "RS256".into()),
        ])
    }
}

/// RS256 の署名。鍵を HSM や KMS に置くときは、[`signing_input`] と [`Jws`] を使って、署名と検証だけを実装する。
///
/// 呼び出しは同期的に行う。ネットワーク越しの署名も、応答を待ってから返す
pub trait Signer: Send + Sync {
    /// メタデータの `id_token_signing_alg_values_supported` にある名前
    fn algorithm(&self) -> &str;

    /// `claims` を、並べた順に JWT として署名する
    fn sign(&self, claims: &[(&str, Value)]) -> Result<String, BoxError>;

    /// この OP が署名した JWT なら、内容を返す。有効期限は確かめない
    fn verify(&self, jwt: &str) -> Result<Option<Map<String, Value>>, BoxError>;

    /// 公開する鍵の組。署名に使う鍵と、検証のためにだけ残す鍵を含む
    fn jwks(&self) -> Vec<PublicJwk>;
}

/// 署名の対象にする文字列。`.` と、署名の base64url を続ければ JWT になる
pub fn signing_input(kid: &str, claims: &[(&str, Value)]) -> String {
    let header = object(&[("alg", "RS256".into()), ("typ", "JWT".into()), ("kid", kid.into())]);
    format!("{}.{}", encode(header.as_bytes()), encode(object(claims).as_bytes()))
}

/// 形式とヘッダーだけを確かめた、RS256 の JWT。`kid` の鍵で署名を検証するまで、内容を信用しない
pub struct Jws<'a> {
    pub kid: String,
    pub input: &'a str,
    pub signature: Vec<u8>,
    payload: &'a str,
}

impl<'a> Jws<'a> {
    pub fn parse(jwt: &'a str) -> Option<Self> {
        let (input, signature) = jwt.rsplit_once('.')?;
        let (header, payload) = input.split_once('.')?;
        if payload.contains('.') {
            return None;
        }
        let header = object_of(header)?;
        if header.get("alg")? != "RS256" || header.contains_key("crit") {
            return None;
        }
        let kid = header.get("kid")?.as_str()?.to_owned();
        Some(Self { kid, input, signature: decode(signature)?, payload })
    }

    /// 署名を検証した後に呼ぶ
    pub fn claims(&self) -> Option<Map<String, Value>> {
        object_of(self.payload)
    }
}

pub(crate) fn encode(bytes: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(bytes)
}

/// base64url は同じバイト列を1通りにだけ書く。パディング、読めない文字、余りのビットを拒否する
pub(crate) fn decode(text: &str) -> Option<Vec<u8>> {
    URL_SAFE_NO_PAD.decode(text).ok()
}

pub(crate) fn object_of(text: &str) -> Option<Map<String, Value>> {
    match serde_json::from_slice(&decode(text)?) {
        Ok(Value::Object(fields)) => Some(fields),
        _ => None,
    }
}

/// 項目を並べた順に書く。serde_json の `Map` は、キーを並べ替える
pub(crate) fn object(fields: &[(&str, Value)]) -> String {
    let fields: Vec<String> = fields.iter().map(|(name, value)| format!("{}:{value}", Value::from(*name))).collect();
    format!("{{{}}}", fields.join(","))
}
