// HTTP の適合検査を受けるサーバー。作り方の決まりは、tests/support/http-cases.ts の先頭にある。
package main

import (
	"context"
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"

	"github.com/iwasa-kosui/saniwa/generated/go/entries"
	"github.com/iwasa-kosui/saniwa/generated/go/jose"
	"github.com/iwasa-kosui/saniwa/generated/go/op"
	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/standard"
	"github.com/iwasa-kosui/saniwa/generated/go/storage"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

const start = 1_800_000_000

// rowsDB は、トランザクションを1つずつ実行する、メモリ上の保存先である。
type rowsDB struct {
	mutex sync.Mutex
	rows  map[[2]string]string
}

func (d *rowsDB) Transaction(_ context.Context, run func(entries.EntryTx) error) error {
	d.mutex.Lock()
	defer d.mutex.Unlock()
	return run(rowsTx{d})
}

type rowsTx struct{ db *rowsDB }

func (t rowsTx) Read(_ context.Context, table, key string) (string, bool, error) {
	text, found := t.db.rows[[2]string{table, key}]
	return text, found, nil
}

func (t rowsTx) ReadAll(_ context.Context, table string) (rows []entries.Row, err error) {
	for at, text := range t.db.rows {
		if at[0] == table {
			rows = append(rows, entries.Row{Key: at[1], Value: text})
		}
	}
	return rows, nil
}

func (t rowsTx) Write(_ context.Context, table, key, text string) error {
	t.db.rows[[2]string{table, key}] = text
	return nil
}

func (t rowsTx) Remove(_ context.Context, table, key string) error {
	delete(t.db.rows, [2]string{table, key})
	return nil
}

func derOf(variable string) []byte {
	block, _ := pem.Decode(value.Must(os.ReadFile(os.Getenv(variable))))
	if block == nil {
		panic(variable + " が PEM ではありません")
	}
	return block.Bytes
}

type server struct {
	mutex  sync.Mutex
	signer *jose.RS256
	now    int64
	count  int
	op     *op.Provider
}

func storeOf() standard.Store {
	settings := session.OpSettings{Pkce: session.PkceRequirementAllClients}
	accounts := value.SetOf(value.Must(session.ParseAccountId("alice")))
	if os.Getenv("SANIWA_HTTP_STORE") == "entries" {
		store := storage.NewStore(&rowsDB{rows: map[[2]string]string{}}, settings)
		if err := storage.Seed(context.Background(), store, func(state session.SessionState) session.SessionState {
			state.Accounts = accounts
			return state
		}); err != nil {
			panic(err)
		}
		return store
	}
	initial := standard.EmptyState(settings)
	initial.Accounts = accounts
	return standard.NewMemoryStore(initial)
}

func interact(_ context.Context, i op.Interaction) (op.Response, error) {
	shown := struct {
		RequestID string  `json:"requestId"`
		Operation string  `json:"operation"`
		MaxAge    *int64  `json:"maxAge"`
		Hint      *string `json:"hint"`
		Nonce     *string `json:"nonce"`
		State     *string `json:"state"`
	}{RequestID: i.RequestID.String(), Operation: string(i.Operation)}
	if maxAge, ok := i.Request.MaxAge.Get(); ok {
		seconds := maxAge.Seconds().Int64()
		shown.MaxAge = &seconds
	}
	shown.Hint, shown.Nonce, shown.State = textOf(i.Request.IdTokenHint), textOf(i.Request.Nonce), textOf(i.Request.ClientState)
	body, err := jose.Marshal(shown)
	return op.Response{Status: http.StatusOK, Header: http.Header{"Content-Type": {"application/json"}}, Body: body}, err
}

func textOf[T fmt.Stringer](item value.Option[T]) *string {
	if found, ok := item.Get(); ok {
		text := found.String()
		return &text
	}
	return nil
}

// claimsOf は、tests/support/http-cases.ts の hostClaims と同じ値を返す。
func claimsOf(_ context.Context, account session.AccountId, _ value.Set[session.ClaimName]) (map[string]any, bool, error) {
	if account.String() != "alice" {
		return nil, false, nil
	}
	return map[string]any{
		"sub":            "mallory",
		"internal":       "x",
		"name":           "Alice \U0001f600 <a>&\u2028",
		"nickname":       "",
		"gender":         nil,
		"updated_at":     1_700_000_000,
		"email":          "alice@example.com",
		"email_verified": false,
		"address":        map[string]string{"country": "JP", "locality": "Tokyo"},
		"phone_number":   "+81 3 0000 0000",
	}, true, nil
}

func (s *server) reset(name string) {
	s.now, s.count = start, 0
	plugins := standard.NewPlugins(storeOf())
	plugins.Clock = func() value.Int { return value.IntOf(s.now) }
	plugins.NewID = func() string {
		s.count++
		return fmt.Sprintf("id-%040d", s.count)
	}
	config := session.ModelConfig()
	config.CodeLifetime = value.Must(session.ParseDuration(60))
	config.AccessTokenLifetime = value.Must(session.ParseDuration(120))
	if name == "tenant" {
		uri := func(path string) session.ServerUri {
			return value.Must(session.ParseServerUri("https://login.example/tenant" + path))
		}
		config.Issuer = uri("")
		config.Endpoints = session.Endpoints{Authorization: uri("/authorize"), Token: uri("/token"), UserInfo: uri("/userinfo"), Jwks: uri("/jwks")}
	}
	s.op = value.Must(op.New(op.Options{Plugins: plugins, Config: config, Signer: s.signer, Host: op.Host{Interact: interact, Claims: claimsOf}}))
}

func (s *server) screen(w http.ResponseWriter, r *http.Request, action, requestID, name string) {
	account := value.Must(session.ParseAccountId(name))
	var acted op.Acted
	var err error
	switch action {
	case "login":
		acted, err = s.op.Login(r, requestID, account)
	case "selectAccount":
		acted, err = s.op.SelectAccount(r, requestID, account)
	case "register":
		acted, err = s.op.Register(r, requestID, account)
	case "consent":
		acted, err = s.op.Consent(r, requestID)
	case "cancel":
		acted, err = s.op.Cancel(r, requestID)
	case "logout":
		if err = s.op.Logout(r, account); err == nil {
			w.WriteHeader(http.StatusNoContent)
			return
		}
	default:
		panic("操作 " + action + " はありません")
	}
	if err != nil {
		panic(err)
	}
	switch acted := acted.(type) {
	case op.Responded:
		acted.Response.Send(w)
	case op.Refused:
		op.Response{Status: http.StatusForbidden, Header: http.Header{"Content-Type": {"text/plain; charset=utf-8"}}, Body: []byte(acted.Reason)}.Send(w)
	}
}

func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// 識別子と時計を決まった順に使うように、リクエストを1つずつ処理する
	s.mutex.Lock()
	defer s.mutex.Unlock()
	parts := strings.Split(r.RequestURI, "/")
	switch {
	case len(parts) == 4 && parts[1] == "test" && parts[2] == "reset":
		s.reset(parts[3])
		w.WriteHeader(http.StatusNoContent)
	case len(parts) == 4 && parts[1] == "test" && parts[2] == "clock":
		s.now = value.Must(strconv.ParseInt(parts[3], 10, 64))
		w.WriteHeader(http.StatusNoContent)
	case len(parts) == 5 && parts[1] == "screen":
		s.screen(w, r, parts[2], parts[3], parts[4])
	default:
		s.op.ServeHTTP(w, r)
	}
}

func main() {
	private := value.Must(x509.ParsePKCS8PrivateKey(derOf("SANIWA_HTTP_KEY"))).(*rsa.PrivateKey)
	retired := value.Must(x509.ParsePKIXPublicKey(derOf("SANIWA_HTTP_RETIRED"))).(*rsa.PublicKey)
	s := &server{signer: value.Must(jose.NewRS256(private, retired))}
	s.reset("root")
	listener := value.Must(net.Listen("tcp", "127.0.0.1:0"))
	fmt.Println(listener.Addr().(*net.TCPAddr).Port)
	go func() {
		_, _ = io.Copy(io.Discard, os.Stdin)
		os.Exit(0)
	}()
	panic(http.Serve(listener, s))
}
