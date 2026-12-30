// Go の検査が、標準入出力を通して Node.js の SQLite を使うためのプログラム。1行に1つの文を受け取り、1行で答える
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";

const [, , location] = process.argv;
if (location === undefined) throw new Error("データベースの場所がありません");
const db = new DatabaseSync(location);
db.exec("PRAGMA busy_timeout = 10000; PRAGMA journal_mode = WAL");

for await (const line of createInterface({ input: process.stdin })) {
  const request: { readonly sql: string; readonly args: readonly string[] } = JSON.parse(line);
  let response: { readonly columns?: readonly string[]; readonly rows?: readonly (readonly unknown[])[]; readonly error?: string };
  try {
    const statement = db.prepare(request.sql);
    const columns = statement.columns().map((c) => c.name);
    const rows = statement.all(...request.args).map((row) => columns.map((c) => row[c]));
    response = { columns, rows };
  } catch (error) {
    response = { error: String(error) };
  }
  process.stdout.write(`${JSON.stringify(response)}\n`);
}
db.close();
