package session_test

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"math/rand/v2"
	"reflect"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/entries"
	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/standard"
	"github.com/iwasa-kosui/saniwa/generated/go/storage"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

type cell struct{ table, key string }

// memoryDB は、トランザクションを並行に進め、確定するときに、読んだ値が変わっていればやり直す EntryDB である。
type memoryDB struct {
	mutex     sync.Mutex
	cells     map[cell]string
	log       []string
	conflicts int
	// onRead は、読んだ後に呼び出す
	onRead func()
	// failsOn は、書き込みを失敗させる表である
	failsOn string
}

func newMemoryDB() *memoryDB { return &memoryDB{cells: map[cell]string{}} }

func (d *memoryDB) rows(table string) map[string]string {
	rows := map[string]string{}
	for at, stored := range d.cells {
		if at.table == table {
			rows[at.key] = stored
		}
	}
	return rows
}

type memoryTx struct {
	db      *memoryDB
	seen    map[cell]*string
	whole   map[string]map[string]string
	written map[cell]*string
}

func (d *memoryDB) Transaction(_ context.Context, run func(entries.EntryTx) error) error {
	for {
		tx := &memoryTx{db: d, seen: map[cell]*string{}, whole: map[string]map[string]string{}, written: map[cell]*string{}}
		if err := run(tx); err != nil {
			return err
		}
		if d.commit(tx) {
			return nil
		}
	}
}

func (d *memoryDB) commit(tx *memoryTx) bool {
	d.mutex.Lock()
	defer d.mutex.Unlock()
	for at, before := range tx.seen {
		if now, found := d.cells[at]; found != (before != nil) || found && now != *before {
			d.conflicts++
			return false
		}
	}
	for table, before := range tx.whole {
		if !maps.Equal(before, d.rows(table)) {
			d.conflicts++
			return false
		}
	}
	for at, stored := range tx.written {
		if stored == nil {
			delete(d.cells, at)
		} else {
			d.cells[at] = *stored
		}
	}
	return true
}

func (d *memoryDB) take() []string {
	d.mutex.Lock()
	defer d.mutex.Unlock()
	log := d.log
	d.log = nil
	return log
}

func (d *memoryDB) dump() map[cell]string {
	d.mutex.Lock()
	defer d.mutex.Unlock()
	return maps.Clone(d.cells)
}

func (t *memoryTx) Read(_ context.Context, table, key string) (string, bool, error) {
	t.db.mutex.Lock()
	t.db.log = append(t.db.log, "read "+table)
	stored, found := t.db.cells[cell{table, key}]
	t.db.mutex.Unlock()
	if t.db.onRead != nil {
		t.db.onRead()
	}
	t.seen[cell{table, key}] = nil
	if found {
		t.seen[cell{table, key}] = &stored
	}
	return stored, found, nil
}

func (t *memoryTx) ReadAll(_ context.Context, table string) ([]entries.Row, error) {
	t.db.mutex.Lock()
	defer t.db.mutex.Unlock()
	t.db.log = append(t.db.log, "readAll "+table)
	t.whole[table] = t.db.rows(table)
	rows := []entries.Row{}
	for key, stored := range t.whole[table] {
		rows = append(rows, entries.Row{Key: key, Value: stored})
	}
	return rows, nil
}

var errWrite = errors.New("書けません")

func (t *memoryTx) Write(_ context.Context, table, key, stored string) error {
	t.db.mutex.Lock()
	defer t.db.mutex.Unlock()
	if table == t.db.failsOn {
		return errWrite
	}
	t.db.log = append(t.db.log, "write "+table)
	t.written[cell{table, key}] = &stored
	return nil
}

func (t *memoryTx) Remove(_ context.Context, table, key string) error {
	t.db.mutex.Lock()
	defer t.db.mutex.Unlock()
	t.db.log = append(t.db.log, "remove "+table)
	t.written[cell{table, key}] = nil
	return nil
}

func withAccounts(state session.SessionState) session.SessionState {
	state.Accounts = state.Accounts.Union(value.SetOf(account("alice"), account("bob")))
	return state
}

func seeded(t *testing.T, db entries.EntryDB) standard.Store {
	t.Helper()
	store := storage.NewStore(db, opSettings)
	if err := storage.Seed(context.Background(), store, withAccounts); err != nil {
		t.Fatal(err)
	}
	return store
}

type step func(p *standard.Provider) (params, outcome any, err error)

func stepOf[P, O any](executed standard.Executed[P, O], err error) (any, any, error) {
	return executed.Params, executed.Outcome, err
}

func TestRandomOperationsMatchMemoryStore(t *testing.T) {
	random := rand.New(rand.NewPCG(20261230, 1))
	db := newMemoryDB()
	entryStore := seeded(t, db)
	db.take()
	memory := standard.NewMemoryStore(withAccounts(standard.EmptyState(opSettings)))

	now := int64(1000)
	providerOn := func(store standard.Store) *standard.Provider {
		plugins, made := standard.NewPlugins(store), 0
		plugins.Clock = func() value.Int { return value.IntOf(now) }
		plugins.NewID = func() string { made++; return fmt.Sprintf("id-%040d", made) }
		config := session.ModelConfig()
		config.CodeLifetime = value.Must(session.ParseDuration(60))
		return value.Must(standard.New(plugins, config))
	}
	expecting, actual := providerOn(memory), providerOn(entryStore)

	ctx := context.Background()
	rids := []session.RequestId{value.Must(session.ParseRequestId("unknown"))}
	codes := []session.CodeId{value.Must(session.ParseCodeId("unknown"))}
	browsers := []session.BrowserId{value.Must(session.ParseBrowserId("browser")), value.Must(session.ParseBrowserId("other"))}
	accounts := []session.AccountId{account("alice"), account("bob")}
	steps := []func() step{
		func() step {
			input := requestOf(standard.StartRequestActionInput{
				Browser: pick(random, browsers), Client: client("c1"),
				Raw:    value.Must(session.ParsePromptParam(pick(random, []string{"", "", "login", "consent", "none", "create", "select_account", "bad"}))),
				MaxAge: pick(random, []value.Option[session.Duration]{value.None[session.Duration](), value.Some(value.Must(session.ParseDuration(10)))}),
				Hint:   pick(random, []value.Option[session.AccountId]{value.None[session.AccountId](), value.Some(account("alice"))}),
			})
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.StartRequestAction(ctx, input)) }
		},
		func() step {
			input := session.LoginActionInput{Rid: pick(random, rids), Actor: pick(random, browsers), Account: pick(random, accounts)}
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.LoginAction(ctx, input)) }
		},
		func() step {
			input := session.SelectAccountActionInput{Rid: pick(random, rids), Actor: pick(random, browsers), Account: pick(random, accounts)}
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.SelectAccountAction(ctx, input)) }
		},
		func() step {
			added := []session.AccountId{account("alice"), account("new-1"), account("new-2")}
			input := session.RegisterActionInput{Rid: pick(random, rids), Actor: pick(random, browsers), Account: pick(random, added)}
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.RegisterAction(ctx, input)) }
		},
		func() step {
			input := session.ConsentActionInput{Rid: pick(random, rids), Actor: pick(random, browsers)}
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.ConsentAction(ctx, input)) }
		},
		func() step {
			input := session.CancelActionInput{Rid: pick(random, rids), Actor: pick(random, browsers)}
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.CancelAction(ctx, input)) }
		},
		func() step {
			input := standard.CompleteActionInput{Rid: pick(random, rids)}
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.CompleteAction(ctx, input)) }
		},
		func() step {
			input := session.LogoutActionInput{Browser: pick(random, browsers), Account: pick(random, accounts)}
			return func(p *standard.Provider) (any, any, error) { return stepOf(p.LogoutAction(ctx, input)) }
		},
		func() step {
			code := pick(random, codes)
			return func(p *standard.Provider) (any, any, error) {
				return stepOf((&flow{provider: p}).exchange(ctx, code, registeredSecret))
			}
		},
	}

	kinds := map[string]int{}
	for i := range 3000 {
		run := pick(random, steps)()
		params, outcome, err := run(expecting)
		gotParams, gotOutcome, gotErr := run(actual)
		if err != nil || gotErr != nil {
			t.Fatalf("%d 手目: %v %v", i, err, gotErr)
		}
		kind := fmt.Sprintf("%T", outcome)
		if fmt.Sprintf("%+v", params) != fmt.Sprintf("%+v", gotParams) || kind != fmt.Sprintf("%T", gotOutcome) {
			t.Fatalf("%d 手目の結果が違います: %+v %s、%+v %T", i, params, kind, gotParams, gotOutcome)
		}
		if strings.HasSuffix(kind, "Refused") && !value.Equal(outcome, gotOutcome) {
			t.Fatalf("%d 手目の拒否の理由が違います: %+v %+v", i, outcome, gotOutcome)
		}
		for _, suffix := range []string{"Applied", "AppliedWithError", "Refused", "NotApplicable"} {
			if strings.HasSuffix(kind, "Outcome"+suffix) {
				kinds[suffix]++
			}
		}
		if rid := reflect.ValueOf(params).FieldByName("Rid"); rid.IsValid() {
			rids = append(rids, rid.Interface().(session.RequestId))
		}
		if code := reflect.ValueOf(params).FieldByName("AuthorizationCode"); code.IsValid() {
			made, got := code.Interface().(session.AuthorizationCode), reflect.ValueOf(gotParams).FieldByName("AuthorizationCode").Interface().(session.AuthorizationCode)
			if !made.SameAs(got) {
				t.Fatalf("%d 手目の認可コードが違います", i)
			}
			if stored := (standard.Externs{}).DigestCode(made); memory.Current().Codes.Has(stored) {
				codes = append(codes, stored)
			}
		}
		if len(rids) > 6 {
			rids = slices.Delete(rids, 1, 2)
		}
		if len(codes) > 6 {
			codes = slices.Delete(codes, 1, 2)
		}
		now += pick(random, []int64{0, 0, 1, 20})
	}
	if len(kinds) != 4 {
		t.Errorf("結果の種類がそろっていません: %v", kinds)
	}
	for _, operation := range db.take() {
		if strings.HasPrefix(operation, "readAll") {
			t.Fatalf("表をまるごと読んでいます: %s", operation)
		}
	}

	// 状態の全体を比べるので、すべての表を読み込む
	expected := memory.Current()
	expected.Clock = value.IntOf(0)
	same := false
	if err := entryStore.Update(ctx, func(state session.SessionState) (session.SessionState, bool) {
		same = value.Equal(state, expected)
		return state, false
	}); err != nil {
		t.Fatal(err)
	}
	if !same {
		t.Error("最後の状態が、状態を丸ごと持つ保存先と違います")
	}
	// 初めから書いた保存先とも、文字列まで一致する
	written := newMemoryDB()
	if err := storage.Seed(ctx, storage.NewStore(written, opSettings), func(session.SessionState) session.SessionState { return expected }); err != nil {
		t.Fatal(err)
	}
	if !maps.Equal(db.dump(), written.dump()) {
		t.Error("保存した文字列が、初めから書いた場合と違います")
	}
}

func pick[T any](random *rand.Rand, items []T) T { return items[random.IntN(len(items))] }

func TestOnlyNeededEntriesAreTouched(t *testing.T) {
	db := newMemoryDB()
	f := newFlowOn(t, seeded(t, db))
	code := f.issue()
	db.take()
	unknown := value.Must(session.ParseCodeId("unknown"))
	for _, test := range []struct {
		code session.CodeId
		want string
	}{
		{code, "read codes, read tokens, write codes, write tokens"},
		{code, "read codes, read tokens, write tokens"},
		{unknown, "read codes"},
	} {
		value.Must(f.exchange(context.Background(), test.code, registeredSecret))
		if got := strings.Join(db.take(), ", "); got != test.want {
			t.Errorf("読み書きが違います: %s (期待: %s)", got, test.want)
		}
	}
}

func TestFailedWritesAreRolledBack(t *testing.T) {
	db := newMemoryDB()
	f := newFlowOn(t, seeded(t, db))
	code := f.issue()
	before := db.dump()
	db.failsOn = "tokens"
	if _, err := f.exchange(context.Background(), code, registeredSecret); !errors.Is(err, errWrite) {
		t.Fatalf("書き込みの失敗を返しません: %v", err)
	}
	if !maps.Equal(before, db.dump()) {
		t.Error("失敗したトランザクションが、値を書いています")
	}
	db.failsOn = ""
	if result := value.Must(f.exchange(context.Background(), code, registeredSecret)); !value.Is[session.ExchangeActionOutcomeApplied](result.Outcome) {
		t.Errorf("失敗の後に、コードを交換できません: %T", result.Outcome)
	}
}

func TestConflictingExchangesApplyOnce(t *testing.T) {
	db := newMemoryDB()
	code := newFlowOn(t, seeded(t, db)).issue()
	flows := make([]*flow, 10)
	for i := range flows {
		flows[i] = newFlowOn(t, storage.NewStore(db, opSettings))
	}
	// 全員が、交換していないコードを読み終えてから進む
	var waiting sync.WaitGroup
	waiting.Add(len(flows))
	var mutex sync.Mutex
	arrived := 0
	db.onRead = func() {
		mutex.Lock()
		first := arrived < len(flows)
		arrived++
		mutex.Unlock()
		if first {
			waiting.Done()
			waiting.Wait()
		}
	}
	exchangeAtOnce(t, code, flows)
	if db.conflicts < len(flows)-1 {
		t.Errorf("衝突が %d 回しかありません", db.conflicts)
	}
	tokens := db.rows("tokens")
	if len(tokens) != 1 {
		t.Fatalf("トークンが %d 件あります", len(tokens))
	}
	for _, stored := range tokens {
		if !strings.Contains(stored, `"state":["Revoked"]`) {
			t.Errorf("再提示の後も、トークンが失効していません: %s", stored)
		}
	}
}

func TestPartialValuesNeverReportUnknownAsAbsent(t *testing.T) {
	one, two, three := account("a1"), account("a2"), account("a3")
	set := value.PartialSet("t", []session.AccountId{one}, []session.AccountId{two})
	if !set.Has(one) || set.Has(two) {
		t.Error("分かっている要素の答えが違います")
	}
	unknown := func(name string, whole bool, run func()) {
		t.Helper()
		missing := value.Attempt(run)
		if missing == nil || missing.Table != "t" || missing.Whole != whole {
			t.Fatalf("%s: 読み込んでいない要素を参照したことが分かりません: %+v", name, missing)
		}
		if !whole && !value.Equal(missing.Key.(session.AccountId), three) {
			t.Errorf("%s: 参照した要素が違います: %v", name, missing.Key)
		}
	}
	yes := func(session.AccountId) bool { return true }
	unknown("Set.Has", false, func() { set.Has(three) })
	for name, run := range map[string]func(){
		"Set.Size":    func() { set.Size() },
		"Set.All":     func() { set.All() },
		"Set.Filter":  func() { set.Filter(yes) },
		"Set.Exists":  func() { set.Exists(yes) },
		"Set.ForAll":  func() { set.ForAll(yes) },
		"MapSet":      func() { value.MapSet(set, yes) },
		"FoldSet":     func() { value.FoldSet(set, 0, func(n int, _ session.AccountId) int { return n }) },
		"MapBy":       func() { value.MapBy(set, yes) },
		"Equal":       func() { value.Equal(set, set) },
		"Union の引数":   func() { value.SetOf(one).Union(set) },
		"Exclude の引数": func() { value.SetOf(one).Exclude(set) },
	} {
		unknown(name, true, run)
	}
	if added := set.Union(value.SetOf(two, three)); !added.Has(two) || !added.Has(three) {
		t.Error("加えた要素がありません")
	}
	if removed := set.Exclude(value.SetOf(one, three)); removed.Has(one) || removed.Has(three) || removed.Has(two) {
		t.Error("除いた要素があります")
	}
	if set.Has(two) || !set.Has(one) {
		t.Error("元の集合が変わっています")
	}

	entries := value.PartialMap("t", []value.Entry[session.AccountId, bool]{value.EntryOf(one, true)}, []session.AccountId{two})
	if !entries.Get(one) || entries.Has(two) || entries.Keys().Has(two) || !entries.Put(three, true).Get(three) || !entries.Put(two, true).Has(two) {
		t.Error("分かっているキーの答えが違います")
	}
	unknown("Map.Has", false, func() { entries.Has(three) })
	unknown("Map.Get", false, func() { entries.Get(three) })
	unknown("Map.Keys.Has", false, func() { entries.Keys().Has(three) })
	unknown("Map.Put の後", false, func() { entries.Put(one, false).Has(three) })
	for name, run := range map[string]func(){
		"Map.Len":  func() { entries.Len() },
		"Map.All":  func() { entries.All() },
		"Map.Keys": func() { entries.Keys().Size() },
		"Equal":    func() { value.Equal(entries, entries) },
	} {
		unknown(name, true, run)
	}
	mustPanic(t, "Map にキーがありません", func() { entries.Get(two) })
	mustPanic(t, "状態変数 t の、読み込んでいない要素を参照しました", func() { set.Has(three) })
	mustPanic(t, "別の失敗", func() { value.Attempt(func() { panic("別の失敗") }) })
}

func TestTransitionPanicsPropagateWithoutWriting(t *testing.T) {
	db := newMemoryDB()
	store := seeded(t, db)
	before := db.dump()
	mustPanic(t, "別の失敗", func() {
		_ = store.Update(context.Background(), func(session.SessionState) (session.SessionState, bool) { panic("別の失敗") })
	})
	mustPanic(t, "の値が設定されていません", func() {
		_ = store.Update(context.Background(), func(session.SessionState) (session.SessionState, bool) { return session.SessionState{}, true })
	})
	newFlowOn(t, store).issue()
	before = db.dump()
	mustPanic(t, "宣言に無い値です", func() {
		_ = storage.Seed(context.Background(), store, func(state session.SessionState) session.SessionState {
			for rid, request := range state.Requests.All() {
				request.State = session.RequestStateFailed{Value: session.FailureRedirected{}}
				state.Requests = state.Requests.Put(rid, request)
			}
			return state
		})
	})
	if !maps.Equal(before, db.dump()) {
		t.Error("panic したトランザクションが、値を書いています")
	}
}

// 遷移が集合や Map をまるごと置き換えても、読み込んでいない古い要素を残さない
func TestReplacedCollectionsRemoveUnloadedEntries(t *testing.T) {
	db := newMemoryDB()
	store := seeded(t, db)
	newFlowOn(t, store).issue()
	if err := storage.Seed(context.Background(), store, func(state session.SessionState) session.SessionState {
		state.Accounts = value.SetOf(account("carol"))
		state.Codes = value.MapOf[session.CodeId, session.Code]()
		return state
	}); err != nil {
		t.Fatal(err)
	}
	if accounts := db.rows("accounts"); len(accounts) != 1 || accounts[`"carol"`] != "true" {
		t.Errorf("置き換えた集合に、古い要素が残っています: %v", accounts)
	}
	if codes := db.rows("codes"); len(codes) != 0 {
		t.Errorf("置き換えた Map に、古いキーが残っています: %v", codes)
	}
	if len(db.rows("requests")) != 1 {
		t.Error("置き換えていない Map が変わっています")
	}
}

func TestMalformedEntriesAreRejected(t *testing.T) {
	const code = `{"account":"alice","client":"c1","redirectUri":"https://client.example/callback","codeChallenge":[],"nonce":[],"scopes":["openid"],"authTime":1,"expiresAt":60,"state":["Issued"]}`
	replaced := func(before, after string) string {
		t.Helper()
		if strings.Count(code, before) != 1 {
			t.Fatalf("%s を1つに決められません", before)
		}
		return strings.Replace(code, before, after, 1)
	}
	load := func(table, key, stored string) error {
		db := newMemoryDB()
		db.cells[cell{table, key}] = stored
		return storage.NewStore(db, opSettings).Update(context.Background(), func(state session.SessionState) (session.SessionState, bool) {
			value.Equal(state, state)
			return state, false
		})
	}
	for name, stored := range map[string]string{
		"書いたままの値":   code,
		"順の違うフィールド": `{"state":["Issued"],"expiresAt":60,"authTime":1,"scopes":["openid"],"nonce":[],"codeChallenge":[],"redirectUri":"https://client.example/callback","client":"c1","account":"alice"}`,
	} {
		if err := load("codes", `"code"`, stored); err != nil {
			t.Errorf("%s を読めません: %v", name, err)
		}
	}
	for name, row := range map[string]cell{
		"JSON ではない":      {"codes", "code"},
		"途中で切れた JSON":    {"codes", code[:len(code)-1]},
		"後ろに続きがある JSON":  {"codes", code + "{}"},
		"null":           {"codes", "null"},
		"列":              {"codes", "[]"},
		"フィールドの不足":       {"codes", replaced(`"client":"c1",`, "")},
		"宣言していないフィールド":   {"codes", replaced(`"client"`, `"added":1,"client"`)},
		"重複したフィールド":      {"codes", replaced(`"client"`, `"account":"bob","client"`)},
		"大文字のフィールド":      {"codes", replaced(`"client"`, `"Client"`)},
		"空の ID":          {"codes", replaced(`"alice"`, `""`)},
		"文字列ではない ID":     {"codes", replaced(`"alice"`, `1`)},
		"null の ID":      {"codes", replaced(`"alice"`, `null`)},
		"対にならないサロゲート":    {"codes", replaced(`"alice"`, `"\ud83d"`)},
		"UTF-8 ではない文字列":  {"codes", replaced(`"alice"`, "\"\xff\"")},
		"URI ではない文字列":    {"codes", replaced(`https:`, ``)},
		"短い challenge":   {"codes", replaced(`"codeChallenge":[]`, `"codeChallenge":["short"]`)},
		"2つの値を持つ Option": {"codes", replaced(`"codeChallenge":[]`, `"codeChallenge":["`+challenge.String()+`","`+challenge.String()+`"]`)},
		"小数":             {"codes", replaced(`:60`, `:60.5`)},
		"指数表記":           {"codes", replaced(`:60`, `:6e1`)},
		"範囲外の整数":         {"codes", replaced(`:60`, `:9007199254740992`)},
		"int64 を超える整数":   {"codes", replaced(`:60`, `:99999999999999999999`)},
		"文字列の整数":         {"codes", replaced(`:60`, `:"60"`)},
		"宣言していない構成子":     {"codes", replaced(`"Issued"`, `"Lost"`)},
		"名前の無い構成子":       {"codes", replaced(`["Issued"]`, `[]`)},
		"値の余る構成子":        {"codes", replaced(`"Issued"`, `"Issued","t1"`)},
		"値の足りない構成子":      {"codes", replaced(`"Issued"`, `"Used"`)},
		"文字列ではない scope":  {"codes", replaced(`["openid"]`, `[1]`)},
		"集合の値":           {"accounts", "1"},
		"重複した Map のキー":   {"sessions", `[["alice",1],["alice",2]]`},
		"組ではない Map の要素":  {"sessions", `[["alice"]]`},
	} {
		err := load(row.table, `"code"`, row.key)
		if err == nil || !strings.Contains(err.Error(), "保存した値を読めません") || !strings.Contains(err.Error(), "状態変数 "+row.table) {
			t.Errorf("%s を拒否していません: %v", name, err)
		}
	}
	// 引いても見つからない表記のキーは、読み飛ばさずに失敗させる
	for name, row := range map[string]cell{
		"エスケープの違うキー":   {"accounts", `"\u0061lice"`},
		"空白を含むキー":      {"accounts", ` "alice"`},
		"フィールドの順の違うキー": {"consents", `{"client":"c1","account":"alice","scope":"openid"}`},
		"空の ID のキー":    {"accounts", `""`},
	} {
		if err := load(row.table, row.key, "true"); err == nil || !strings.Contains(err.Error(), "保存した値を読めません") {
			t.Errorf("%s を拒否していません: %v", name, err)
		}
	}
	// 操作が必要な要素だけを読むときも、同じように拒否する
	db := newMemoryDB()
	db.cells[cell{"codes", `"code"`}] = `{"account":"alice"}`
	if _, err := newFlowOn(t, storage.NewStore(db, opSettings)).exchange(context.Background(), value.Must(session.ParseCodeId("code")), registeredSecret); err == nil {
		t.Error("壊れたコードで交換しています")
	}
}
