//! SQLite の保存先。認可コードとトークンの識別子を平文で保存するので、ファイルの読み取りを制限する。
//!
//! 表の形は、ほかの言語の実装と同じで、1つのファイルを共有できる。

use crate::entries::{EntryDb, EntryTransaction};
use rusqlite::{Connection, OptionalExtension, Result, params};
use std::path::Path;
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

/// 1つの接続を、トランザクションが1つずつ使う。ほかの接続とは、IMMEDIATE で書き込みの権利を先に取って直列にする。
///
/// トランザクションを終える前に、同じスレッドで次を始めると、終わるのを待ち続ける
pub struct SqliteDb {
    shared: Arc<Shared>,
}

struct Shared {
    idle: Mutex<Option<Connection>>,
    returned: Condvar,
}

impl Shared {
    fn idle(&self) -> MutexGuard<'_, Option<Connection>> {
        self.idle.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn take(&self) -> Connection {
        let mut idle = self.idle();
        loop {
            match idle.take() {
                Some(connection) => return connection,
                None => idle = self.returned.wait(idle).unwrap_or_else(PoisonError::into_inner),
            }
        }
    }

    fn give_back(&self, connection: Connection) {
        *self.idle() = Some(connection);
        self.returned.notify_one();
    }
}

impl SqliteDb {
    pub fn open(location: impl AsRef<Path>) -> Result<Self> {
        Self::new(Connection::open(location)?)
    }

    pub fn open_in_memory() -> Result<Self> {
        Self::new(Connection::open_in_memory()?)
    }

    fn new(connection: Connection) -> Result<Self> {
        connection.busy_timeout(Duration::from_secs(5))?;
        connection.execute_batch(
            "PRAGMA journal_mode = WAL;
            PRAGMA synchronous = FULL;
            CREATE TABLE IF NOT EXISTS entries (
                name TEXT NOT NULL,
                key TEXT NOT NULL,
                value TEXT NOT NULL,
                PRIMARY KEY (name, key)
            ) STRICT, WITHOUT ROWID;",
        )?;
        Ok(Self { shared: Arc::new(Shared { idle: Mutex::new(Some(connection)), returned: Condvar::new() }) })
    }
}

impl EntryDb for SqliteDb {
    type Error = rusqlite::Error;
    type Transaction = SqliteTransaction;

    fn begin(&self) -> Result<SqliteTransaction> {
        // 始められなくても、破棄するときに接続を返す
        let transaction = SqliteTransaction { connection: Some(self.shared.take()), shared: Arc::clone(&self.shared) };
        transaction.connection().execute_batch("BEGIN IMMEDIATE")?;
        Ok(transaction)
    }
}

pub struct SqliteTransaction {
    // 破棄するときだけ None になる
    connection: Option<Connection>,
    shared: Arc<Shared>,
}

impl SqliteTransaction {
    fn connection(&self) -> &Connection {
        match &self.connection {
            Some(connection) => connection,
            None => unreachable!("破棄したトランザクションです"),
        }
    }
}

impl EntryTransaction for SqliteTransaction {
    type Error = rusqlite::Error;

    fn read(&mut self, table: &str, key: &str) -> Result<Option<String>> {
        let mut found = self.connection().prepare_cached("SELECT value FROM entries WHERE name = ? AND key = ?")?;
        found.query_row(params![table, key], |row| row.get(0)).optional()
    }

    fn read_all(&mut self, table: &str) -> Result<Vec<(String, String)>> {
        let mut found = self.connection().prepare_cached("SELECT key, value FROM entries WHERE name = ?")?;
        found.query_map(params![table], |row| Ok((row.get(0)?, row.get(1)?)))?.collect()
    }

    fn write(&mut self, table: &str, key: &str, value: &str) -> Result<()> {
        let mut written = self.connection().prepare_cached(
            "INSERT INTO entries (name, key, value) VALUES (?, ?, ?)
            ON CONFLICT (name, key) DO UPDATE SET value = excluded.value",
        )?;
        written.execute(params![table, key, value]).map(|_| ())
    }

    fn remove(&mut self, table: &str, key: &str) -> Result<()> {
        let mut removed = self.connection().prepare_cached("DELETE FROM entries WHERE name = ? AND key = ?")?;
        removed.execute(params![table, key]).map(|_| ())
    }

    fn commit(self) -> Result<()> {
        self.connection().execute_batch("COMMIT")
    }
}

impl Drop for SqliteTransaction {
    fn drop(&mut self) {
        if let Some(connection) = self.connection.take() {
            // 取り消せなければ、次の BEGIN が失敗する。書き込みが確定することはない
            if !connection.is_autocommit() {
                let _ = connection.execute_batch("ROLLBACK");
            }
            self.shared.give_back(connection);
        }
    }
}
