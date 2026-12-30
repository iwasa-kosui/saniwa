// SQLite の保存先。Node.js の組み込みの SQLite を使う。認可コードとトークンの識別子を平文で保存するので、ファイルの読み取りを制限する
import { DatabaseSync } from "node:sqlite";
import type { EntryDb, EntryTransaction } from "./entries.ts";

export const sqliteDb = (location: string): EntryDb & { readonly close: () => void } => {
  const db = new DatabaseSync(location);
  db.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL");
  db.exec("CREATE TABLE IF NOT EXISTS entries (name TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (name, key)) STRICT, WITHOUT ROWID");
  const read = db.prepare("SELECT value FROM entries WHERE name = ? AND key = ?");
  const readAll = db.prepare("SELECT key, value FROM entries WHERE name = ?");
  const write = db.prepare("INSERT INTO entries (name, key, value) VALUES (?, ?, ?) ON CONFLICT (name, key) DO UPDATE SET value = excluded.value");
  const remove = db.prepare("DELETE FROM entries WHERE name = ? AND key = ?");
  const tx: EntryTransaction = {
    read: async (name, key) => {
      const row = read.get(name, key);
      return row === undefined ? undefined : String(row["value"]);
    },
    readAll: async (name) => readAll.all(name).map((row) => [String(row["key"]), String(row["value"])] as const),
    write: async (name, key, value) => void write.run(name, key, value),
    remove: async (name, key) => void remove.run(name, key),
  };
  // 1つの接続では、トランザクションを1つずつ実行する。ほかの接続とは、IMMEDIATE で書き込みの権利を先に取って直列にする
  let last: Promise<unknown> = Promise.resolve();
  return {
    close: () => db.close(),
    transaction: (run) => {
      const current = last.then(async () => {
        db.exec("BEGIN IMMEDIATE");
        try {
          const value = await run(tx);
          db.exec("COMMIT");
          return value;
        } catch (error) {
          if (db.isTransaction) db.exec("ROLLBACK");
          throw error;
        }
      });
      last = current.catch(() => undefined);
      return current;
    },
  };
};
