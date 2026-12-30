//! session: DSL から生成した、状態を要素ごとに保存するための定義。手で編集しない。DSL を変更し、pnpm gen で再生成する。

use crate::entries::{
    Codec, EntryDb, EntryError, Fields, Malformed, Record, Session, integer_of, text_of, variant_of, write_text,
    write_variant,
};
use crate::{Store, empty_state};
use saniwa_session::runtime::{Map, Set};
use saniwa_session::session as model;
use serde_json::Value;

/// 参照した要素だけを読み、変わった要素だけを書く保存先。
///
/// 操作の結果に残る状態は、その操作で読み書きした要素だけを持つ。操作の後に、ほかの要素や全体を参照すると panic する
#[derive(Clone, Debug)]
pub struct EntryStore<D> {
    db: D,
    settings: model::OpSettings,
}

impl<D: EntryDb> EntryStore<D> {
    pub const fn new(db: D, settings: model::OpSettings) -> Self {
        Self { db, settings }
    }
}

impl<D: EntryDb> Store for EntryStore<D> {
    type Error = EntryError<D::Error>;

    fn update<T>(
        &self,
        run: impl Fn(&model::SessionState) -> (Option<model::SessionState>, T),
    ) -> Result<T, Self::Error> {
        let session = Session::new(self.db.begin().map_err(EntryError::Db)?);
        let before = model::SessionState {
            accounts: Set::partial(session.table("accounts")),
            sessions: Map::partial(session.table("sessions")),
            consents: Set::partial(session.table("consents")),
            requests: Map::partial(session.table("requests")),
            codes: Map::partial(session.table("codes")),
            tokens: Map::partial(session.table("tokens")),
            ..empty_state(self.settings.clone())
        };
        let (next, value) = run(&before);
        if let Some(next) = next {
            session.save("accounts", next.accounts.changes_from(&before.accounts))?;
            session.save("sessions", next.sessions.changes_from(&before.sessions))?;
            session.save("consents", next.consents.changes_from(&before.consents))?;
            session.save("requests", next.requests.changes_from(&before.requests))?;
            session.save("codes", next.codes.changes_from(&before.codes))?;
            session.save("tokens", next.tokens.changes_from(&before.tokens))?;
        }
        session.commit()?;
        Ok(value)
    }
}

/// 運用者が用意する値 (利用者のアカウントなど) を加える。既にある要素は書き換える
pub fn seed<S: Store>(store: &S, change: impl Fn(&model::SessionState) -> model::SessionState) -> Result<(), S::Error> {
    store.update(|state| (Some(change(state)), ()))
}

impl Codec for model::AccountId {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::BrowserId {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::ClientId {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::ScopeToken {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::Consent {
    fn write(&self, out: &mut String) {
        Record::new(out)
            .field("account", &self.account)
            .field("client", &self.client)
            .field("scope", &self.scope)
            .end();
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let fields = Fields::of(stored, 3)?;
        Ok(Self { account: fields.get("account")?, client: fields.get("client")?, scope: fields.get("scope")? })
    }
}

impl Codec for model::RequestId {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::RedirectUri {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::Prompt {
    fn write(&self, out: &mut String) {
        write_text(
            match self {
                Self::None => "None",
                Self::Login => "Login",
                Self::Consent => "Consent",
                Self::SelectAccount => "SelectAccount",
                Self::Create => "Create",
            },
            out,
        );
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match text_of(stored)? {
            "None" => Ok(Self::None),
            "Login" => Ok(Self::Login),
            "Consent" => Ok(Self::Consent),
            "SelectAccount" => Ok(Self::SelectAccount),
            "Create" => Ok(Self::Create),
            _ => Err(Malformed::new("列挙にない値です")),
        }
    }
}

impl Codec for model::Duration {
    fn write(&self, out: &mut String) {
        self.seconds().write(out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(integer_of(stored)?)?)
    }
}

impl Codec for model::CodeChallenge {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::Nonce {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::ClientState {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::Operation {
    fn write(&self, out: &mut String) {
        write_text(
            match self {
                Self::Create => "Create",
                Self::SelectAccount => "SelectAccount",
                Self::Login => "Login",
                Self::Consent => "Consent",
            },
            out,
        );
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match text_of(stored)? {
            "Create" => Ok(Self::Create),
            "SelectAccount" => Ok(Self::SelectAccount),
            "Login" => Ok(Self::Login),
            "Consent" => Ok(Self::Consent),
            _ => Err(Malformed::new("列挙にない値です")),
        }
    }
}

impl Codec for model::Authentication {
    fn write(&self, out: &mut String) {
        Record::new(out).field("account", &self.account).field("at", &self.at).end();
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let fields = Fields::of(stored, 2)?;
        Ok(Self { account: fields.get("account")?, at: fields.get("at")? })
    }
}

impl Codec for model::PendingState {
    fn write(&self, out: &mut String) {
        Record::new(out)
            .field("selected", &self.selected)
            .field("done", &self.done)
            .field("authenticated", &self.authenticated)
            .end();
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let fields = Fields::of(stored, 3)?;
        Ok(Self {
            selected: fields.get("selected")?,
            done: fields.get("done")?,
            authenticated: fields.get("authenticated")?,
        })
    }
}

impl Codec for model::CodeId {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::RedirectError {
    fn write(&self, out: &mut String) {
        write_text(
            match self {
                Self::InvalidRequest => "InvalidRequest",
                Self::LoginRequired => "LoginRequired",
                Self::AccountSelectionRequired => "AccountSelectionRequired",
                Self::ConsentRequired => "ConsentRequired",
                Self::AccessDenied => "AccessDenied",
                Self::UnsupportedResponseType => "UnsupportedResponseType",
                Self::InvalidScope => "InvalidScope",
                Self::RequestNotSupported => "RequestNotSupported",
                Self::RequestUriNotSupported => "RequestUriNotSupported",
            },
            out,
        );
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match text_of(stored)? {
            "InvalidRequest" => Ok(Self::InvalidRequest),
            "LoginRequired" => Ok(Self::LoginRequired),
            "AccountSelectionRequired" => Ok(Self::AccountSelectionRequired),
            "ConsentRequired" => Ok(Self::ConsentRequired),
            "AccessDenied" => Ok(Self::AccessDenied),
            "UnsupportedResponseType" => Ok(Self::UnsupportedResponseType),
            "InvalidScope" => Ok(Self::InvalidScope),
            "RequestNotSupported" => Ok(Self::RequestNotSupported),
            "RequestUriNotSupported" => Ok(Self::RequestUriNotSupported),
            _ => Err(Malformed::new("列挙にない値です")),
        }
    }
}

impl Codec for model::NoRedirectReason {
    fn write(&self, out: &mut String) {
        write_text(
            match self {
                Self::UnknownClient => "UnknownClient",
                Self::MismatchedRedirectUri => "MismatchedRedirectUri",
            },
            out,
        );
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match text_of(stored)? {
            "UnknownClient" => Ok(Self::UnknownClient),
            "MismatchedRedirectUri" => Ok(Self::MismatchedRedirectUri),
            _ => Err(Malformed::new("列挙にない値です")),
        }
    }
}

impl Codec for model::Failure {
    fn write(&self, out: &mut String) {
        match self {
            Self::Redirected(value) => write_variant("Redirected", Some(value), out),
            Self::NotRedirected(value) => write_variant("NotRedirected", Some(value), out),
        }
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match variant_of(stored)? {
            ("Redirected", Some(value)) => Ok(Self::Redirected(Codec::read(value)?)),
            ("NotRedirected", Some(value)) => Ok(Self::NotRedirected(Codec::read(value)?)),
            _ => Err(Malformed::new("宣言していない構成子です")),
        }
    }
}

impl Codec for model::RequestState {
    fn write(&self, out: &mut String) {
        match self {
            Self::Pending(value) => write_variant("Pending", Some(value), out),
            Self::Issued(value) => write_variant("Issued", Some(value), out),
            Self::Failed(value) => write_variant("Failed", Some(value), out),
        }
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match variant_of(stored)? {
            ("Pending", Some(value)) => Ok(Self::Pending(Codec::read(value)?)),
            ("Issued", Some(value)) => Ok(Self::Issued(Codec::read(value)?)),
            ("Failed", Some(value)) => Ok(Self::Failed(Codec::read(value)?)),
            _ => Err(Malformed::new("宣言していない構成子です")),
        }
    }
}

impl Codec for model::AuthRequest {
    fn write(&self, out: &mut String) {
        Record::new(out)
            .field("browser", &self.browser)
            .field("client", &self.client)
            .field("redirectUri", &self.redirect_uri)
            .field("scopes", &self.scopes)
            .field("prompts", &self.prompts)
            .field("maxAge", &self.max_age)
            .field("idTokenHint", &self.id_token_hint)
            .field("codeChallenge", &self.code_challenge)
            .field("nonce", &self.nonce)
            .field("clientState", &self.client_state)
            .field("state", &self.state)
            .end();
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let fields = Fields::of(stored, 11)?;
        Ok(Self {
            browser: fields.get("browser")?,
            client: fields.get("client")?,
            redirect_uri: fields.get("redirectUri")?,
            scopes: fields.get("scopes")?,
            prompts: fields.get("prompts")?,
            max_age: fields.get("maxAge")?,
            id_token_hint: fields.get("idTokenHint")?,
            code_challenge: fields.get("codeChallenge")?,
            nonce: fields.get("nonce")?,
            client_state: fields.get("clientState")?,
            state: fields.get("state")?,
        })
    }
}

impl Codec for model::TokenId {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::CodeState {
    fn write(&self, out: &mut String) {
        match self {
            Self::Issued => write_variant("Issued", None, out),
            Self::Used(value) => write_variant("Used", Some(value), out),
        }
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match variant_of(stored)? {
            ("Issued", None) => Ok(Self::Issued),
            ("Used", Some(value)) => Ok(Self::Used(Codec::read(value)?)),
            _ => Err(Malformed::new("宣言していない構成子です")),
        }
    }
}

impl Codec for model::Code {
    fn write(&self, out: &mut String) {
        Record::new(out)
            .field("account", &self.account)
            .field("client", &self.client)
            .field("redirectUri", &self.redirect_uri)
            .field("codeChallenge", &self.code_challenge)
            .field("nonce", &self.nonce)
            .field("scopes", &self.scopes)
            .field("authTime", &self.auth_time)
            .field("expiresAt", &self.expires_at)
            .field("state", &self.state)
            .end();
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let fields = Fields::of(stored, 9)?;
        Ok(Self {
            account: fields.get("account")?,
            client: fields.get("client")?,
            redirect_uri: fields.get("redirectUri")?,
            code_challenge: fields.get("codeChallenge")?,
            nonce: fields.get("nonce")?,
            scopes: fields.get("scopes")?,
            auth_time: fields.get("authTime")?,
            expires_at: fields.get("expiresAt")?,
            state: fields.get("state")?,
        })
    }
}

impl Codec for model::ServerUri {
    fn write(&self, out: &mut String) {
        write_text(self.as_str(), out);
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        Ok(Self::parse(text_of(stored)?)?)
    }
}

impl Codec for model::IdTokenClaims {
    fn write(&self, out: &mut String) {
        Record::new(out)
            .field("issuer", &self.issuer)
            .field("subject", &self.subject)
            .field("audience", &self.audience)
            .field("expiresAt", &self.expires_at)
            .field("issuedAt", &self.issued_at)
            .field("authTime", &self.auth_time)
            .field("nonce", &self.nonce)
            .end();
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let fields = Fields::of(stored, 7)?;
        Ok(Self {
            issuer: fields.get("issuer")?,
            subject: fields.get("subject")?,
            audience: fields.get("audience")?,
            expires_at: fields.get("expiresAt")?,
            issued_at: fields.get("issuedAt")?,
            auth_time: fields.get("authTime")?,
            nonce: fields.get("nonce")?,
        })
    }
}

impl Codec for model::TokenState {
    fn write(&self, out: &mut String) {
        match self {
            Self::Active => write_variant("Active", None, out),
            Self::Revoked => write_variant("Revoked", None, out),
        }
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        match variant_of(stored)? {
            ("Active", None) => Ok(Self::Active),
            ("Revoked", None) => Ok(Self::Revoked),
            _ => Err(Malformed::new("宣言していない構成子です")),
        }
    }
}

impl Codec for model::Token {
    fn write(&self, out: &mut String) {
        Record::new(out)
            .field("code", &self.code)
            .field("account", &self.account)
            .field("client", &self.client)
            .field("scopes", &self.scopes)
            .field("expiresAt", &self.expires_at)
            .field("idToken", &self.id_token)
            .field("state", &self.state)
            .end();
    }

    fn read(stored: &Value) -> Result<Self, Malformed> {
        let fields = Fields::of(stored, 7)?;
        Ok(Self {
            code: fields.get("code")?,
            account: fields.get("account")?,
            client: fields.get("client")?,
            scopes: fields.get("scopes")?,
            expires_at: fields.get("expiresAt")?,
            id_token: fields.get("idToken")?,
            state: fields.get("state")?,
        })
    }
}
