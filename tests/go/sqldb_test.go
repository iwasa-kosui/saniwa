package session_test

import (
	"bufio"
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/entries"
	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/sqldb"
	"github.com/iwasa-kosui/saniwa/generated/go/storage"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

type answer struct {
	Columns []string
	Rows    [][]driver.Value
	Error   string
}

// connector は、SQL 文と引数を run に渡すだけのドライバーである。
type connector struct {
	open func() (run func(query string, arguments []driver.Value) (answer, error), shut func() error, err error)
}

func (c connector) Connect(context.Context) (driver.Conn, error) {
	run, shut, err := c.open()
	return &connection{run: run, shut: shut}, err
}
func (c connector) Driver() driver.Driver { return nil }

type connection struct {
	run  func(string, []driver.Value) (answer, error)
	shut func() error
}

func (c *connection) Prepare(query string) (driver.Stmt, error) { return &statement{c, query}, nil }
func (c *connection) Close() error                              { return c.shut() }
func (c *connection) Begin() (driver.Tx, error) {
	return nil, errors.New("分離レベルを指定していません")
}
func (c *connection) BeginTx(_ context.Context, options driver.TxOptions) (driver.Tx, error) {
	if sql.IsolationLevel(options.Isolation) != sql.LevelSerializable {
		return nil, errors.New("分離レベルが SERIALIZABLE ではありません")
	}
	_, err := c.run("BEGIN IMMEDIATE", nil)
	return c, err
}
func (c *connection) Commit() error {
	_, err := c.run("COMMIT", nil)
	if err != nil {
		_, _ = c.run("ROLLBACK", nil)
	}
	return err
}
func (c *connection) Rollback() error {
	_, err := c.run("ROLLBACK", nil)
	return err
}

type statement struct {
	connection *connection
	query      string
}

func (s *statement) Close() error  { return nil }
func (s *statement) NumInput() int { return -1 }
func (s *statement) Exec(arguments []driver.Value) (driver.Result, error) {
	_, err := s.connection.run(s.query, arguments)
	return driver.ResultNoRows, err
}
func (s *statement) Query(arguments []driver.Value) (driver.Rows, error) {
	found, err := s.connection.run(s.query, arguments)
	return &resultRows{found}, err
}

type resultRows struct{ answer }

func (r *resultRows) Columns() []string { return r.answer.Columns }
func (r *resultRows) Close() error      { return nil }
func (r *resultRows) Next(row []driver.Value) error {
	if len(r.Rows) == 0 {
		return io.EOF
	}
	copy(row, r.Rows[0])
	r.Rows = r.Rows[1:]
	return nil
}

func environment(t *testing.T, name string) string {
	t.Helper()
	found := os.Getenv(name)
	if found == "" {
		t.Fatalf("環境変数 %s がありません。tests/go.test.ts から実行してください", name)
	}
	return found
}

// openSQLite は、接続ごとに Node.js のプロセスを起動し、その SQLite を使う。
func openSQLite(t *testing.T, location string) *sql.DB {
	t.Helper()
	node, bridge := environment(t, "SANIWA_NODE"), environment(t, "SANIWA_SQLITE_BRIDGE")
	db := sql.OpenDB(connector{open: func() (func(string, []driver.Value) (answer, error), func() error, error) {
		command := exec.Command(node, "--no-warnings", bridge, location)
		command.Stderr = os.Stderr
		input, err := command.StdinPipe()
		if err != nil {
			return nil, nil, err
		}
		output, err := command.StdoutPipe()
		if err != nil {
			return nil, nil, err
		}
		lines := bufio.NewReader(output)
		run := func(query string, arguments []driver.Value) (answer, error) {
			if arguments == nil {
				arguments = []driver.Value{}
			}
			var found answer
			if err := json.NewEncoder(input).Encode(map[string]any{"sql": query, "args": arguments}); err != nil {
				return found, err
			}
			line, err := lines.ReadBytes('\n')
			if err != nil {
				return found, err
			}
			if err := json.Unmarshal(line, &found); err != nil {
				return found, err
			}
			if found.Error != "" {
				return found, errors.New(found.Error)
			}
			return found, nil
		}
		return run, func() error { return errors.Join(input.Close(), command.Wait()) }, command.Start()
	}})
	db.SetMaxOpenConns(4)
	db.SetMaxIdleConns(4)
	t.Cleanup(func() {
		if err := db.Close(); err != nil {
			t.Error(err)
		}
	})
	return db
}

func TestSQLiteStore(t *testing.T) {
	ctx := context.Background()
	db := sqldb.New(openSQLite(t, filepath.Join(t.TempDir(), "op.db")), sqldb.SQLite)
	for range 2 {
		if err := db.CreateTable(ctx); err != nil {
			t.Fatal(err)
		}
	}
	store := seeded(t, db)
	f := newFlowOn(t, store)

	// 書いた後の失敗と panic は、どちらも書き込みを残さない
	broken := errors.New("書いた後の失敗")
	write := func(after func() error) func(entries.EntryTx) error {
		return func(tx entries.EntryTx) error {
			if err := tx.Write(ctx, "accounts", `"mallory"`, "true"); err != nil {
				return err
			}
			return after()
		}
	}
	if err := db.Transaction(ctx, write(func() error { return broken })); !errors.Is(err, broken) {
		t.Errorf("失敗を返しません: %v", err)
	}
	mustPanic(t, "書いた後の panic", func() { _ = db.Transaction(ctx, write(func() error { panic("書いた後の panic") })) })
	if err := db.Transaction(ctx, func(tx entries.EntryTx) error {
		_, found, err := tx.Read(ctx, "accounts", `"mallory"`)
		if found {
			t.Error("取り消したはずの値があります")
		}
		return err
	}); err != nil {
		t.Fatal(err)
	}

	exchangeAtOnce(t, f.issue(), slices.Repeat([]*flow{f}, 10))
	if err := store.Update(ctx, func(state session.SessionState) (session.SessionState, bool) {
		if state.Tokens.Len() != 1 || !value.Equal(state.Accounts, value.SetOf(account("alice"), account("bob"))) {
			t.Errorf("保存した状態が違います: トークンが %d 件、アカウントが %d 件あります", state.Tokens.Len(), state.Accounts.Len())
		}
		state.Accounts = state.Accounts.Exclude(value.SetOf(account("bob")))
		return state, true
	}); err != nil {
		t.Fatal(err)
	}
	if err := store.Update(ctx, func(state session.SessionState) (session.SessionState, bool) {
		if state.Accounts.Has(account("bob")) || !state.Accounts.Has(account("alice")) {
			t.Error("除いた要素だけが消えていません")
		}
		return state, false
	}); err != nil {
		t.Fatal(err)
	}
}

// TypeScript の生成物が作ったデータベースで、TypeScript が発行したコードを交換する。続きは tests/go.test.ts が確かめる
func TestDatabaseWrittenByTypeScript(t *testing.T) {
	db := sqldb.New(openSQLite(t, environment(t, "SANIWA_SHARED_DB")), sqldb.SQLite)
	code := value.Must(session.ParseCodeId(environment(t, "SANIWA_SHARED_CODE")))
	result := value.Must(newFlowOn(t, storage.NewStore(db, opSettings)).exchange(context.Background(), code, registeredSecret))
	if !value.Is[session.ExchangeActionOutcomeApplied](result.Outcome) {
		t.Errorf("TypeScript が発行したコードを交換できません: %T", result.Outcome)
	}
}

type stateError string

func (e stateError) Error() string    { return "衝突しました" }
func (e stateError) SQLState() string { return string(e) }

func TestConflictsAreRetried(t *testing.T) {
	for _, test := range []struct {
		name            string
		dialect         sqldb.Dialect
		failure         error
		failures, tries int
		succeeds        bool
	}{
		{"直列化の失敗", sqldb.PostgreSQL, stateError("40001"), 2, 3, true},
		{"デッドロック", sqldb.PostgreSQL, stateError("40P01"), 1, 2, true},
		{"続く衝突", sqldb.PostgreSQL, stateError("40001"), 1000, 20, false},
		{"制約の違反", sqldb.PostgreSQL, stateError("23505"), 1, 1, false},
		{"やり直さない方言", sqldb.SQLite, stateError("40001"), 1, 1, false},
	} {
		t.Run(test.name, func(t *testing.T) {
			var queries []string
			commits := 0
			db := sql.OpenDB(connector{open: func() (func(string, []driver.Value) (answer, error), func() error, error) {
				return func(query string, _ []driver.Value) (answer, error) {
					queries = append(queries, query)
					if query == "COMMIT" {
						if commits++; commits <= test.failures {
							return answer{}, test.failure
						}
					}
					return answer{Columns: []string{"value"}}, nil
				}, func() error { return nil }, nil
			}})
			defer func() { _ = db.Close() }()
			tries := 0
			err := sqldb.New(db, test.dialect).Transaction(context.Background(), func(tx entries.EntryTx) error {
				tries++
				if _, found, err := tx.Read(context.Background(), "t", "k"); found || err != nil {
					t.Errorf("無いキーの答えが違います: %v %v", found, err)
				}
				return tx.Write(context.Background(), "t", "k", "v")
			})
			if tries != test.tries || (err == nil) != test.succeeds || err != nil && !errors.Is(err, test.failure) {
				t.Errorf("%d 回実行し、%v を返しました", tries, err)
			}
			placeholders := "name = $1 AND key = $2|VALUES ($1, $2, $3)"
			if test.dialect.Placeholder == nil {
				placeholders = "name = ? AND key = ?|VALUES (?, ?, ?)"
			}
			for _, part := range strings.Split(placeholders, "|") {
				if !strings.Contains(strings.Join(queries, "\n"), part) {
					t.Errorf("引数の書き方が違います: %v", queries)
				}
			}
		})
	}
	t.Run("取り消し", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		db := sql.OpenDB(connector{open: func() (func(string, []driver.Value) (answer, error), func() error, error) {
			return func(query string, _ []driver.Value) (answer, error) { return answer{}, nil }, func() error { return nil }, nil
		}})
		defer func() { _ = db.Close() }()
		err := sqldb.New(db, sqldb.PostgreSQL).Transaction(ctx, func(entries.EntryTx) error {
			cancel()
			return stateError("40001")
		})
		if !errors.Is(err, context.Canceled) {
			t.Errorf("取り消した後もやり直しています: %v", err)
		}
	})
}
