// Package sqldb は、database/sql を使う、要素ごとの保存先である。ドライバーは呼び出し側が選ぶ。
//
// 確かめた範囲を区別する。
//   - SQL 文、表の形、BEGIN IMMEDIATE の下での同時の交換、TypeScript の生成物とのファイルの共有は、
//     Node.js の SQLite につなぐ検査用のドライバーで確かめている。公開されている SQLite のドライバーでは確かめていない。
//   - PostgreSQL の方言は、プレースホルダーの書き換えと、SQLSTATE 40001 でのやり直しを、模擬のドライバーで確かめている。
//     本物の PostgreSQL での検査は、自動の検査に含めていない。
//   - ほかのデータベースでは確かめていない。
//
// 認可コードとトークンの識別子を平文で保存するので、データベースの読み取りを制限する。
package sqldb

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math/rand/v2"
	"strconv"
	"strings"
	"time"

	"github.com/iwasa-kosui/saniwa/generated/go/entries"
)

// Schema は、保存先の表を作る SQL 文である。TypeScript の SQLite の保存先と、同じ名前の表と列を使う。
const Schema = `CREATE TABLE IF NOT EXISTS entries (name TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (name, key))`

// Dialect は、データベースごとの違いである。
type Dialect struct {
	// Placeholder は、n 番目 (1から数える) の引数の書き方を返す。nil なら ? と書く。
	Placeholder func(n int) string
	// Retryable は、ほかのトランザクションとの衝突で失敗し、やり直せば成功し得るエラーかを判定する。nil なら、やり直さない。
	Retryable func(err error) bool
}

// SQLite の方言である。衝突を待つように、ドライバーの設定で、BEGIN を BEGIN IMMEDIATE に変え、busy_timeout を指定する。
// 指定しなければ、同時に書いたときに SQLITE_BUSY のエラーになる。その場合も、書き込みは取り消される。
var SQLite = Dialect{}

// PostgreSQL の方言である。ドライバーのエラーが SQLState() string を持てば、直列化の失敗とデッドロックをやり直す。
// 表の列には、既定の照合順序のように、バイトの並びで等しさを決める照合順序を使う。
var PostgreSQL = Dialect{
	Placeholder: func(n int) string { return "$" + strconv.Itoa(n) },
	Retryable: func(err error) bool {
		var failure interface{ SQLState() string }
		return errors.As(err, &failure) && (failure.SQLState() == "40001" || failure.SQLState() == "40P01")
	},
}

// 衝突し続けたときに、やり直しを打ち切る回数
const maxAttempts = 20

// DB は、database/sql の接続を使う entries.EntryDB である。New で作る。
type DB struct {
	db                           *sql.DB
	retryable                    func(error) bool
	read, readAll, write, remove string
}

var _ entries.EntryDB = (*DB)(nil)

// New は、保存先を作る。表は、先に CreateTable で作る。
func New(db *sql.DB, dialect Dialect) *DB {
	if db == nil {
		panic("データベースの接続がありません")
	}
	placeholder := dialect.Placeholder
	if placeholder == nil {
		placeholder = func(int) string { return "?" }
	}
	statement := func(text string) string {
		parts := strings.Split(text, "?")
		written := parts[0]
		for i, part := range parts[1:] {
			written += placeholder(i+1) + part
		}
		return written
	}
	return &DB{
		db:        db,
		retryable: dialect.Retryable,
		read:      statement("SELECT value FROM entries WHERE name = ? AND key = ?"),
		readAll:   statement("SELECT key, value FROM entries WHERE name = ?"),
		write:     statement("INSERT INTO entries (name, key, value) VALUES (?, ?, ?) ON CONFLICT (name, key) DO UPDATE SET value = excluded.value"),
		remove:    statement("DELETE FROM entries WHERE name = ? AND key = ?"),
	}
}

// CreateTable は、表が無ければ作る。
func (d *DB) CreateTable(ctx context.Context) error {
	_, err := d.db.ExecContext(ctx, Schema)
	return err
}

// Transaction は、分離レベル SERIALIZABLE で run を実行する。衝突すれば、少し待ってからやり直す。
func (d *DB) Transaction(ctx context.Context, run func(entries.EntryTx) error) error {
	for attempt := 1; ; attempt++ {
		err := d.once(ctx, run)
		if err == nil || d.retryable == nil || !d.retryable(err) {
			return err
		}
		if attempt == maxAttempts {
			return fmt.Errorf("トランザクションが %d 回続けて衝突しました: %w", attempt, err)
		}
		limit := time.Millisecond << min(attempt, 7)
		select {
		case <-ctx.Done():
			return errors.Join(ctx.Err(), err)
		case <-time.After(rand.N(limit)):
		}
	}
}

func (d *DB) once(ctx context.Context, run func(entries.EntryTx) error) (err error) {
	tx, err := d.db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelSerializable})
	if err != nil {
		return err
	}
	// run が panic しても取り消す。COMMIT の後の Rollback は何もしない
	defer func() {
		if failure := tx.Rollback(); failure != nil && !errors.Is(failure, sql.ErrTxDone) && err != nil {
			err = errors.Join(err, failure)
		}
	}()
	if err := run(transaction{tx: tx, db: d}); err != nil {
		return err
	}
	return tx.Commit()
}

type transaction struct {
	tx *sql.Tx
	db *DB
}

func (t transaction) Read(ctx context.Context, table, key string) (stored string, found bool, err error) {
	err = t.tx.QueryRowContext(ctx, t.db.read, table, key).Scan(&stored)
	if errors.Is(err, sql.ErrNoRows) {
		return "", false, nil
	}
	return stored, err == nil, err
}

func (t transaction) ReadAll(ctx context.Context, table string) (rows []entries.Row, err error) {
	found, err := t.tx.QueryContext(ctx, t.db.readAll, table)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, found.Close()) }()
	for found.Next() {
		var row entries.Row
		if err := found.Scan(&row.Key, &row.Value); err != nil {
			return nil, err
		}
		rows = append(rows, row)
	}
	return rows, found.Err()
}

func (t transaction) Write(ctx context.Context, table, key, stored string) error {
	_, err := t.tx.ExecContext(ctx, t.db.write, table, key, stored)
	return err
}

func (t transaction) Remove(ctx context.Context, table, key string) error {
	_, err := t.tx.ExecContext(ctx, t.db.remove, table, key)
	return err
}
