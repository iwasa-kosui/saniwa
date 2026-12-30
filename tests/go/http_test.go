package session_test

import (
	"context"
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"maps"
	"math/big"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/iwasa-kosui/saniwa/generated/go/jose"
	"github.com/iwasa-kosui/saniwa/generated/go/op"
	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/sqldb"
	"github.com/iwasa-kosui/saniwa/generated/go/standard"
	"github.com/iwasa-kosui/saniwa/generated/go/std"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

const (
	formType    = "application/x-www-form-urlencoded"
	callbackURI = "https://client.example/callback"
)

var signingKey, otherKey = sync.OnceValue(newKey), sync.OnceValue(newKey)

func newKey() *rsa.PrivateKey { return value.Must(rsa.GenerateKey(rand.Reader, 2048)) }

func signerOf(key crypto.Signer, retired ...*rsa.PublicKey) *jose.RS256 {
	return value.Must(jose.NewRS256(key, retired...))
}

func aliceStore() standard.Store {
	return standard.NewMemoryStore(withAccounts(standard.EmptyState(opSettings)))
}

// browser は、127.0.0.1 の OP に、リダイレクトをたどらずにリクエストを送る。Cookie は明示して送る。
type browser struct {
	t      *testing.T
	base   string
	mutex  sync.Mutex
	errors []error
}

type reply struct {
	status int
	header http.Header
	body   string
}

func showScreen(_ context.Context, i op.Interaction) (op.Response, error) {
	body, err := json.Marshal(map[string]string{"requestId": i.RequestID.String(), "operation": string(i.Operation)})
	return op.Response{Status: http.StatusOK, Header: http.Header{"Content-Type": {"application/json"}}, Body: body}, err
}

func aliceClaims(context.Context, session.AccountId, value.Set[session.ClaimName]) (map[string]any, bool, error) {
	return map[string]any{"name": "Alice"}, true, nil
}

func newOP(store standard.Store, change func(*op.Options)) (*op.Provider, error) {
	config := session.ModelConfig()
	config.CodeLifetime = value.Must(session.ParseDuration(60))
	config.AccessTokenLifetime = value.Must(session.ParseDuration(600))
	options := op.Options{Plugins: standard.NewPlugins(store), Config: config, Signer: signerOf(signingKey()), Host: op.Host{Interact: showScreen, Claims: aliceClaims}}
	if change != nil {
		change(&options)
	}
	return op.New(options)
}

// serve は、ログインと同意の画面を持つ、OP を組み込む側のサーバーを起動する。
func serve(t *testing.T, store standard.Store, change func(*op.Options)) *browser {
	t.Helper()
	b := &browser{t: t}
	provider := value.Must(newOP(store, func(options *op.Options) {
		options.Host.OnError = func(err error) {
			b.mutex.Lock()
			defer b.mutex.Unlock()
			b.errors = append(b.errors, err)
		}
		if change != nil {
			change(options)
		}
	}))
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/screen" {
			provider.ServeHTTP(w, r)
			return
		}
		id, who := r.PostFormValue("requestId"), account(r.PostFormValue("account"))
		actions := map[string]func() (op.Acted, error){
			"Login":         func() (op.Acted, error) { return provider.Login(r, id, who) },
			"Create":        func() (op.Acted, error) { return provider.Register(r, id, who) },
			"SelectAccount": func() (op.Acted, error) { return provider.SelectAccount(r, id, who) },
			"Consent":       func() (op.Acted, error) { return provider.Consent(r, id) },
			"Cancel":        func() (op.Acted, error) { return provider.Cancel(r, id) },
		}
		if r.PostFormValue("operation") == "Logout" {
			if err := provider.Logout(r, who); err != nil {
				t.Error(err)
			}
			return
		}
		acted, err := actions[r.PostFormValue("operation")]()
		switch acted := acted.(type) {
		case op.Responded:
			acted.Response.Send(w)
		case op.Refused:
			http.Error(w, string(acted.Reason), http.StatusForbidden)
		default:
			t.Errorf("操作が失敗しました: %v", err)
		}
	}))
	t.Cleanup(server.Close)
	b.base = server.URL
	return b
}

func (b *browser) send(method, target, body string, header map[string]string) reply {
	b.t.Helper()
	request := value.Must(http.NewRequest(method, b.base, strings.NewReader(body)))
	// 受け取る側に、書いたとおりのリクエストターゲットを届ける
	path, query, found := strings.Cut(target, "?")
	request.URL.Opaque, request.URL.RawQuery, request.URL.ForceQuery = path, query, found && query == ""
	for name, text := range header {
		request.Header.Set(name, text)
	}
	response, err := http.DefaultTransport.RoundTrip(request)
	if err != nil {
		b.t.Fatal(err)
	}
	defer response.Body.Close()
	return reply{response.StatusCode, response.Header, string(value.Must(io.ReadAll(response.Body)))}
}

func (b *browser) get(target, cookie string) reply {
	b.t.Helper()
	header := map[string]string{}
	if cookie != "" {
		header["Cookie"] = cookie
	}
	return b.send(http.MethodGet, target, "", header)
}

func (b *browser) post(target, body string, header map[string]string) reply {
	b.t.Helper()
	all := map[string]string{"Content-Type": formType}
	maps.Copy(all, header)
	return b.send(http.MethodPost, target, body, all)
}

func (b *browser) act(operation, requestID, who, cookie string) reply {
	b.t.Helper()
	header := map[string]string{}
	if cookie != "" {
		header["Cookie"] = cookie
	}
	return b.post("/screen", url.Values{"operation": {operation}, "requestId": {requestID}, "account": {who}}.Encode(), header)
}

func (r reply) cookie() string {
	cookie, _, _ := strings.Cut(r.header.Get("Set-Cookie"), ";")
	return cookie
}

func (r reply) location() *url.URL { return value.Must(url.Parse(r.header.Get("Location"))) }
func (r reply) parameter(name string) string {
	return r.location().Query().Get(name)
}

func (r reply) json(t *testing.T) map[string]any {
	t.Helper()
	var object map[string]any
	if err := json.Unmarshal([]byte(r.body), &object); err != nil {
		t.Fatalf("JSON ではありません: %d %s", r.status, r.body)
	}
	return object
}

func (r reply) requestID(t *testing.T) string {
	t.Helper()
	id, _ := r.json(t)["requestId"].(string)
	return id
}

const omitted = "\x00"

// changed は、変えたパラメーターだけを置き換える。omitted を渡せば、除く。
func changed(base, changes map[string]string) string {
	values := url.Values{}
	for _, given := range []map[string]string{base, changes} {
		for name, text := range given {
			values.Set(name, text)
			if text == omitted {
				values.Del(name)
			}
		}
	}
	return values.Encode()
}

func authorizeQuery(changes map[string]string) string {
	return changed(map[string]string{
		"response_type": "code", "client_id": "c1", "redirect_uri": callbackURI, "scope": "openid profile", "state": "a b&c=d",
		"nonce": "n-0S6", "code_challenge": challenge.String(), "code_challenge_method": "S256",
	}, changes)
}

func exchangeBody(code string, changes map[string]string) string {
	return changed(map[string]string{
		"grant_type": "authorization_code", "code": code, "redirect_uri": callbackURI, "code_verifier": verifier.String(),
	}, changes)
}

func basicText(text string) string { return "Basic " + base64.StdEncoding.EncodeToString([]byte(text)) }
func basicAuth(id, password string) map[string]string {
	return map[string]string{"Authorization": basicText(url.QueryEscape(id) + ":" + url.QueryEscape(password))}
}

// signIn は、ログインと同意を済ませて、認可応答を得る。
func (b *browser) signIn(changes map[string]string) (response reply, cookie string) {
	b.t.Helper()
	first := b.get("/authorize?"+authorizeQuery(changes), "")
	cookie = first.cookie()
	id := first.requestID(b.t)
	response = b.act("Login", id, "alice", cookie)
	if response.status == http.StatusOK {
		response = b.act("Consent", id, "alice", cookie)
	}
	if response.status != http.StatusSeeOther {
		b.t.Fatalf("サインインできません: %d %s", response.status, response.body)
	}
	return response, cookie
}

func (b *browser) code() string {
	b.t.Helper()
	response, _ := b.signIn(nil)
	return response.parameter("code")
}

// everyStore は、メモリの保存先、要素ごとの保存先、SQLite の要素ごとの保存先で、同じ検査を行う。
func everyStore(t *testing.T, check func(t *testing.T, store standard.Store)) {
	t.Run("memory", func(t *testing.T) { check(t, aliceStore()) })
	t.Run("entries", func(t *testing.T) { check(t, seeded(t, newMemoryDB())) })
	t.Run("SQLite", func(t *testing.T) {
		db := sqldb.New(openSQLite(t, filepath.Join(t.TempDir(), "op.db")), sqldb.SQLite)
		if err := db.CreateTable(context.Background()); err != nil {
			t.Fatal(err)
		}
		check(t, seeded(t, db))
	})
}

func TestHTTPCodeFlow(t *testing.T) {
	everyStore(t, func(t *testing.T, store standard.Store) {
		b := serve(t, store, nil)
		before := time.Now().Unix()
		discovery := b.get("/.well-known/openid-configuration", "")
		const metadata = `{"issuer":"https://op.example","authorization_endpoint":"https://op.example/authorize","token_endpoint":"https://op.example/token","userinfo_endpoint":"https://op.example/userinfo",` +
			`"jwks_uri":"https://op.example/jwks","scopes_supported":["address","email","openid","phone","profile"],` +
			`"claims_supported":["address","birthdate","email","email_verified","family_name","gender","given_name","locale","middle_name","name","nickname",` +
			`"phone_number","phone_number_verified","picture","preferred_username","profile","sub","updated_at","website","zoneinfo"],"response_types_supported":["code"],"response_modes_supported":["query"],` +
			`"grant_types_supported":["authorization_code"],"subject_types_supported":["public"],"id_token_signing_alg_values_supported":["RS256"],` +
			`"token_endpoint_auth_methods_supported":["client_secret_basic","client_secret_post","none"],"code_challenge_methods_supported":["S256"],` +
			`"prompt_values_supported":["consent","create","login","none","select_account"],"request_parameter_supported":false,` +
			`"request_uri_parameter_supported":false,"authorization_response_iss_parameter_supported":true}`
		if discovery.body != metadata || discovery.header.Get("Content-Type") != "application/json" {
			t.Errorf("メタデータが違います: %+v", discovery)
		}

		first := b.get("/authorize?"+authorizeQuery(nil), "")
		if first.status != http.StatusOK || !regexp.MustCompile(`^__Host-op_browser=[A-Za-z0-9_-]{43}; Path=/; Secure; HttpOnly; SameSite=Lax$`).MatchString(first.header.Get("Set-Cookie")) {
			t.Fatalf("最初の画面が違います: %+v", first)
		}
		shown, cookie := first, first.cookie()
		for _, operation := range []string{"Login", "Consent"} {
			object := shown.json(t)
			if object["operation"] != operation {
				t.Fatalf("操作が違います: %v (期待: %s)", object, operation)
			}
			shown = b.act(operation, shown.requestID(t), "alice", cookie)
		}
		target := shown.location()
		if shown.status != http.StatusSeeOther || shown.header.Get("Cache-Control") != "no-store" || target.Scheme+"://"+target.Host+target.Path != callbackURI ||
			shown.parameter("state") != "a b&c=d" || shown.parameter("iss") != "https://op.example" || target.Query().Has("error") {
			t.Fatalf("認可応答が違います: %+v", shown)
		}

		exchange := func() reply {
			return b.post("/token", exchangeBody(shown.parameter("code"), nil), basicAuth("c1", registeredSecret))
		}
		exchanged := exchange()
		tokens := exchanged.json(t)
		if exchanged.status != http.StatusOK || exchanged.header.Get("Cache-Control") != "no-store" || exchanged.header.Get("Pragma") != "no-cache" ||
			!slices.Equal(slices.Sorted(maps.Keys(tokens)), []string{"access_token", "expires_in", "id_token", "scope", "token_type"}) || tokens["token_type"] != "Bearer" || tokens["scope"] != "openid profile" || tokens["expires_in"] != 600.0 {
			t.Fatalf("トークンの応答が違います: %+v", exchanged)
		}

		profile := b.userInfo(tokens["access_token"].(string))
		if profile.status != http.StatusOK || profile.body != `{"sub":"alice","name":"Alice"}` || profile.header.Get("Cache-Control") != "no-store" {
			t.Errorf("UserInfo の応答が違います: %+v", profile)
		}

		claims := verifyWithPublishedKeys(t, b.get("/jwks", "").body, tokens["id_token"].(string))
		number := func(name string) int64 {
			seconds, ok := claims[name].(float64)
			if !ok {
				t.Fatalf("%s が数ではありません: %v", name, claims)
			}
			return int64(seconds)
		}
		if claims["iss"] != "https://op.example" || claims["sub"] != "alice" || claims["aud"] != "c1" || claims["nonce"] != "n-0S6" ||
			number("exp")-number("iat") != 3600 || number("iat") < before || number("auth_time") < before || number("auth_time") > number("iat") {
			t.Errorf("ID Token の内容が違います: %v", claims)
		}

		if replayed := exchange(); replayed.status != http.StatusBadRequest || replayed.body != `{"error":"invalid_grant"}` {
			t.Errorf("再提示の応答が違います: %+v", replayed)
		}
	})
}

// verifyWithPublishedKeys は、実装の Verify を使わず、公開された鍵だけで検証する。
func verifyWithPublishedKeys(t *testing.T, published, jwt string) map[string]any {
	t.Helper()
	var set struct {
		Keys []struct{ Kid, N, E string }
	}
	var head struct{ Alg, Kid string }
	var claims map[string]any
	parts := strings.Split(jwt, ".")
	decode := base64.RawURLEncoding.DecodeString
	if err := errors.Join(json.Unmarshal([]byte(published), &set), json.Unmarshal(value.Must(decode(parts[0])), &head), json.Unmarshal(value.Must(decode(parts[1])), &claims)); err != nil {
		t.Fatal(err)
	}
	at := slices.IndexFunc(set.Keys, func(key struct{ Kid, N, E string }) bool { return key.Kid == head.Kid })
	if at < 0 || head.Alg != "RS256" {
		t.Fatalf("署名の鍵が公開されていません: %+v", head)
	}
	number := func(text string) *big.Int { return new(big.Int).SetBytes(value.Must(decode(text))) }
	digest := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	key := &rsa.PublicKey{N: number(set.Keys[at].N), E: int(number(set.Keys[at].E).Int64())}
	if err := rsa.VerifyPKCS1v15(key, crypto.SHA256, digest[:], value.Must(decode(parts[2]))); err != nil {
		t.Fatal(err)
	}
	return claims
}

func TestHTTPSecondAuthorizationShowsNoScreen(t *testing.T) {
	everyStore(t, func(t *testing.T, store standard.Store) {
		b := serve(t, store, nil)
		_, cookie := b.signIn(nil)
		again := b.get("/authorize?"+authorizeQuery(map[string]string{"prompt": "none", "state": omitted}), cookie)
		if again.status != http.StatusSeeOther || again.header.Get("Set-Cookie") != "" || !slices.Equal(slices.Sorted(maps.Keys(again.location().Query())), []string{"code", "iss"}) {
			t.Errorf("認可応答が違います: %+v", again)
		}
	})
}

func TestHTTPBodyLimit(t *testing.T) {
	everyStore(t, func(t *testing.T, store standard.Store) {
		b := serve(t, store, nil)
		for size, status := range map[int]int{65_536: http.StatusUnauthorized, 65_537: http.StatusRequestEntityTooLarge, 70_000: http.StatusRequestEntityTooLarge} {
			body := exchangeBody(strings.Repeat("u", 43), map[string]string{"x": ""})
			body += strings.Repeat("a", size-len(body))
			if found := b.post("/token", body, nil); found.status != status {
				t.Errorf("%d バイトの本文: %+v", size, found)
			}
		}
	})
	small := serve(t, aliceStore(), func(options *op.Options) { options.MaxBodyBytes = 10 })
	if found := small.post("/authorize", "a=123456789", nil); found.status != http.StatusRequestEntityTooLarge {
		t.Errorf("上限を変えられません: %+v", found)
	}
}

func TestHTTPUntrustedDestinationsAreNotRedirected(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	repeated := "&redirect_uri=" + url.QueryEscape(callbackURI)
	for _, query := range []string{
		authorizeQuery(map[string]string{"client_id": omitted}), authorizeQuery(map[string]string{"client_id": ""}), authorizeQuery(map[string]string{"client_id": "unknown"}),
		authorizeQuery(nil) + "&client_id=c1", authorizeQuery(map[string]string{"redirect_uri": omitted}),
		authorizeQuery(map[string]string{"redirect_uri": "https://attacker.example/callback"}), authorizeQuery(nil) + repeated,
		authorizeQuery(map[string]string{"redirect_uri": "javascript:alert(1)"}), authorizeQuery(map[string]string{"redirect_uri": callbackURI + "/../x"}),
	} {
		if found := b.get("/authorize?"+query, ""); found.status != http.StatusBadRequest || found.header.Get("Location") != "" {
			t.Errorf("%s: %+v", query, found)
		}
	}
}

func (b *browser) mustRedirectWith(expected, query string) reply {
	b.t.Helper()
	found := b.get("/authorize?"+query, "")
	if found.status != http.StatusSeeOther || !strings.HasPrefix(found.header.Get("Location"), callbackURI+"?") || found.parameter("code") != "" ||
		found.parameter("iss") != "https://op.example" || found.parameter("error") != expected {
		b.t.Errorf("%s: %+v (期待: %s)", query, found, expected)
	}
	return found
}

func TestHTTPAuthorizationErrors(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	for _, test := range []struct{ name, text, expected string }{
		{"response_type", omitted, "invalid_request"}, {"response_type", "token", "unsupported_response_type"},
		{"scope", omitted, "invalid_scope"}, {"scope", "profile", "invalid_scope"},
		{"code_challenge_method", omitted, "invalid_request"}, {"code_challenge_method", "plain", "invalid_request"},
		{"code_challenge", omitted, "invalid_request"}, {"code_challenge", "short", "invalid_request"},
		{"request", "x", "request_not_supported"}, {"request_uri", "https://client.example/request", "request_uri_not_supported"},
		{"response_mode", "fragment", "invalid_request"}, {"max_age", "-1", "invalid_request"}, {"id_token_hint", "x.y.z", "invalid_request"},
		{"nonce", strings.Repeat("n", 513), "invalid_request"}, {"prompt", "none", "login_required"}, {"prompt", "none login", "invalid_request"},
	} {
		b.mustRedirectWith(test.expected, authorizeQuery(map[string]string{test.name: test.text}))
	}
	for _, added := range []string{"&nonce=other", "&unknown=1&unknown=1", "&display=%zz", "&%ff=1", "&nonce="} {
		b.mustRedirectWith("invalid_request", authorizeQuery(nil)+added)
	}
	if repeated := b.mustRedirectWith("invalid_request", authorizeQuery(nil)+"&state=second"); repeated.location().Query().Has("state") {
		t.Errorf("重複した state を返しています: %+v", repeated)
	}
}

func TestHTTPAcceptedAuthorizationParameters(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	for _, query := range []string{
		authorizeQuery(nil) + "&unknown=1&max_age=&request=&response_mode=query",
		authorizeQuery(map[string]string{"max_age": "2592000"}), authorizeQuery(map[string]string{"max_age": strings.Repeat("9", 400)}),
	} {
		if found := b.get("/authorize?"+query, ""); found.status != http.StatusOK {
			t.Errorf("%s: %+v", query, found)
		}
	}
}

func registrationOf(change func(*session.ClientRegistration)) func(*session.Config) {
	return func(config *session.Config) {
		registered := config.RegisteredClients.Get(client("c1"))
		change(&registered)
		config.RegisteredClients = config.RegisteredClients.Put(client("c1"), registered)
	}
}

func TestHTTPRedirectURIKeepsItsQuery(t *testing.T) {
	uri := callbackURI + "?tenant=1"
	b := serve(t, aliceStore(), func(options *op.Options) {
		registrationOf(func(r *session.ClientRegistration) {
			r.RedirectUris = value.SetOf(value.Must(session.ParseRedirectUri(uri)))
		})(&options.Config)
	})
	found := b.get("/authorize?"+authorizeQuery(map[string]string{"redirect_uri": uri, "prompt": "none"}), "")
	if !strings.HasPrefix(found.header.Get("Location"), uri+"&error=login_required&") {
		t.Errorf("認可応答が違います: %+v", found)
	}
}

func TestHTTPPostedAuthorizationBecomesGet(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	posted := b.post("/authorize", authorizeQuery(nil)+"&x=#\r\n日", nil)
	target := posted.header.Get("Location")
	if posted.status != http.StatusSeeOther || target != "/authorize?"+authorizeQuery(nil)+"&x=%23%0D%0A%E6%97%A5" {
		t.Errorf("GET に変わりません: %+v", posted)
	}
	if found := b.get(target, ""); found.status != http.StatusOK {
		t.Errorf("変えた GET が通りません: %+v", found)
	}
	if found := b.send(http.MethodPost, "/authorize", authorizeQuery(nil), nil); found.status != http.StatusUnsupportedMediaType {
		t.Errorf("Content-Type の無い POST: %+v", found)
	}
	if found := b.send(http.MethodPut, "/authorize", "", nil); found.status != http.StatusMethodNotAllowed || found.header.Get("Allow") != "GET, POST" {
		t.Errorf("PUT: %+v", found)
	}
}

func TestHTTPIDTokenHint(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	hint := func(key crypto.Signer, claims map[string]any) map[string]string {
		return map[string]string{"id_token_hint": value.Must(signerOf(key).Sign(context.Background(), claims))}
	}
	first := b.get("/authorize?"+authorizeQuery(hint(signingKey(), map[string]any{"iss": "https://op.example", "sub": "bob", "exp": 1})), "")
	if first.status != http.StatusOK {
		t.Fatalf("期限の過ぎた ID Token を受け付けません: %+v", first)
	}
	if acted := b.act("Login", first.requestID(t), "alice", first.cookie()); acted.parameter("error") != "login_required" {
		t.Errorf("ほかのアカウントでログインできました: %+v", acted)
	}
	b.mustRedirectWith("invalid_request", authorizeQuery(hint(otherKey(), map[string]any{"iss": "https://op.example", "sub": "alice"})))
	b.mustRedirectWith("invalid_request", authorizeQuery(hint(signingKey(), map[string]any{"iss": "https://other.example", "sub": "alice"})))
}

func TestHTTPOperationsAreBoundToTheBrowser(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	mine, other := b.get("/authorize?"+authorizeQuery(nil), ""), b.get("/authorize?"+authorizeQuery(nil), "")
	id := mine.requestID(t)
	for _, test := range []struct{ id, cookie, reason string }{{id, other.cookie(), "WrongBrowser"}, {id, "", "WrongBrowser"}, {"unknown", mine.cookie(), "UnknownRequest"}, {"", mine.cookie(), "UnknownRequest"}} {
		if refused := b.act("Login", test.id, "alice", test.cookie); refused.status != http.StatusForbidden || strings.TrimSpace(refused.body) != test.reason {
			t.Errorf("%+v: %+v", test, refused)
		}
	}
	if cancelled := b.act("Cancel", id, "alice", mine.cookie()); cancelled.parameter("error") != "access_denied" {
		t.Errorf("取り消しの応答が違います: %+v", cancelled)
	}
}

func TestHTTPAccountOperations(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	first := b.get("/authorize?"+authorizeQuery(map[string]string{"prompt": "create"}), "")
	id, cookie := first.requestID(t), first.cookie()
	if created := b.act("Create", id, "carol", cookie); created.json(t)["operation"] != "Consent" {
		t.Fatalf("アカウントを作れません: %+v", created)
	}
	if consented := b.act("Consent", id, "carol", cookie); consented.parameter("code") == "" {
		t.Fatalf("同意できません: %+v", consented)
	}
	selecting := b.get("/authorize?"+authorizeQuery(map[string]string{"prompt": "select_account"}), cookie)
	if selected := b.act("SelectAccount", selecting.requestID(t), "carol", cookie); selected.parameter("code") == "" {
		t.Fatalf("アカウントを選べません: %+v", selected)
	}
	silent := "/authorize?" + authorizeQuery(map[string]string{"prompt": "none"})
	b.act("Logout", "", "carol", "")
	if found := b.get(silent, cookie); found.parameter("code") == "" {
		t.Errorf("Cookie の無いログアウトが、ほかのブラウザに及びました: %+v", found)
	}
	b.act("Logout", "", "carol", cookie)
	if found := b.get(silent, cookie); found.parameter("error") != "login_required" {
		t.Errorf("ログアウトできません: %+v", found)
	}
}

func (r reply) mustFail(t *testing.T, status int, expected string) {
	t.Helper()
	challenge := ""
	if status == http.StatusUnauthorized {
		challenge = `Basic realm="op", charset="UTF-8"`
	}
	if r.status != status || r.body != `{"error":"`+expected+`"}` || r.header.Get("Cache-Control") != "no-store" ||
		r.header.Get("Content-Type") != "application/json" || r.header.Get("Www-Authenticate") != challenge {
		t.Errorf("%+v (期待: %d %s)", r, status, expected)
	}
}

func TestHTTPClientAuthenticationFailures(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	code := b.code()
	header := func(text string) map[string]string { return map[string]string{"Authorization": text} }
	for _, test := range []struct{ header, body map[string]string }{
		{basicAuth("c1", "wrong"), nil}, {basicAuth("unknown", registeredSecret), nil}, {header("Basic !!!"), nil}, {header(basicText("c1")), nil},
		{header(basicText("c1:%zz")), nil}, {header("Bearer token"), nil}, {nil, nil}, {nil, map[string]string{"client_id": "c1"}},
		{nil, map[string]string{"client_id": "c1", "client_secret": registeredSecret}},
	} {
		b.post("/token", exchangeBody(code, test.body), test.header).mustFail(t, http.StatusUnauthorized, "invalid_client")
	}
	// 失敗しても、コードは使える
	if found := b.post("/token", exchangeBody(code, nil), basicAuth("c1", registeredSecret)); found.status != http.StatusOK {
		t.Errorf("コードを交換できません: %+v", found)
	}
}

func TestHTTPTokenRequestErrors(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	code := b.code()
	valid := exchangeBody(code, nil)
	for _, test := range []struct{ body, expected string }{
		{valid + "&code=" + code, "invalid_request"},
		{valid + "&x=%zz", "invalid_request"},
		{exchangeBody(code, map[string]string{"client_id": "c1", "client_secret": registeredSecret}), "invalid_request"},
		{exchangeBody(code, map[string]string{"client_id": "c2"}), "invalid_request"},
		{exchangeBody(code, map[string]string{"redirect_uri": omitted}), "invalid_request"},
		{exchangeBody(code, map[string]string{"code": omitted}), "invalid_request"},
		{exchangeBody(code, map[string]string{"grant_type": omitted}), "invalid_request"},
		{exchangeBody(code, map[string]string{"grant_type": "refresh_token"}), "unsupported_grant_type"},
		{exchangeBody(strings.Repeat("u", 43), nil), "invalid_grant"},
		{exchangeBody(code, map[string]string{"code_verifier": strings.Replace(verifier.String(), "d", "e", 1)}), "invalid_grant"},
		{exchangeBody(code, map[string]string{"code_verifier": omitted}), "invalid_grant"},
		{exchangeBody(code, map[string]string{"redirect_uri": callbackURI + "/"}), "invalid_grant"},
	} {
		b.post("/token", test.body, basicAuth("c1", registeredSecret)).mustFail(t, http.StatusBadRequest, test.expected)
	}
	typed := basicAuth("c1", registeredSecret)
	typed["Content-Type"] = "application/json"
	b.post("/token", valid, typed).mustFail(t, http.StatusBadRequest, "invalid_request")
	if found := b.get("/token", ""); found.status != http.StatusMethodNotAllowed || found.header.Get("Allow") != "POST" {
		t.Errorf("GET: %+v", found)
	}
	if found := b.post("/token", exchangeBody(code, map[string]string{"client_id": "c1"}), basicAuth("c1", registeredSecret)); found.status != http.StatusOK {
		t.Errorf("コードを交換できません: %+v", found)
	}
}

func TestHTTPBasicCredentialsAreFormDecoded(t *testing.T) {
	const id = "c:1 é"
	created, digest, err := op.CreateClientSecret(standard.NewPlugins(aliceStore()))
	if err != nil {
		t.Fatal(err)
	}
	b := serve(t, aliceStore(), func(options *op.Options) {
		registered := options.Config.RegisteredClients.Get(client("c1"))
		registered.Authentication = session.ClientAuthenticationSecretBasic{Value: digest}
		options.Config.RegisteredClients = options.Config.RegisteredClients.Put(client(id), registered)
	})
	response, _ := b.signIn(map[string]string{"client_id": id})
	b.post("/token", exchangeBody(response.parameter("code"), nil), basicAuth(id, wrongSecret)).mustFail(t, http.StatusUnauthorized, "invalid_client")
	// url.QueryEscape は、空白を + にする。秘密の最初の1文字も符号化する
	password := created.Reveal()
	credentials := basicText(url.QueryEscape(id) + ":" + fmt.Sprintf("%%%02x", password[0]) + password[1:])
	if found := b.post("/token", exchangeBody(response.parameter("code"), nil), map[string]string{"Authorization": credentials}); found.status != http.StatusOK {
		t.Errorf("符号化した識別子と秘密で認証できません: %+v", found)
	}
}

func (b *browser) userInfo(accessToken string) reply {
	b.t.Helper()
	return b.send(http.MethodGet, "/userinfo", "", map[string]string{"Authorization": "Bearer " + accessToken})
}

func (b *browser) accessToken() string {
	b.t.Helper()
	token, _ := b.post("/token", exchangeBody(b.code(), nil), basicAuth("c1", registeredSecret)).json(b.t)["access_token"].(string)
	return token
}

func TestCreatedClientSecrets(t *testing.T) {
	plugins := standard.NewPlugins(aliceStore())
	seen := map[string]bool{}
	for range 100 {
		created, digest, err := op.CreateClientSecret(plugins)
		if err != nil || len(created.Reveal()) != 43 || seen[created.Reveal()] || digest.String() != std.Digest(created.Reveal()) || digest.String() == created.Reveal() {
			t.Fatalf("秘密かダイジェストが違います: %s %v", digest, err)
		}
		seen[created.Reveal()] = true
	}
	plugins.NewID = func() string { return "short" }
	if _, _, err := op.CreateClientSecret(plugins); err == nil || strings.Contains(err.Error(), "short") {
		t.Errorf("形式に合わない秘密のエラーが違います: %v", err)
	}
}

func TestHTTPUserInfoOutcomes(t *testing.T) {
	const invalid = `error="invalid_token"`
	var asked []string
	claims, found, failure := map[string]any{}, true, error(nil)
	b := serve(t, aliceStore(), func(options *op.Options) {
		options.Host.Claims = func(_ context.Context, who session.AccountId, names value.Set[session.ClaimName]) (map[string]any, bool, error) {
			asked = []string{who.String(), fmt.Sprint(names.Len())}
			return claims, found, failure
		}
	})
	token := b.accessToken()
	var missing *string
	claims = map[string]any{"name": "<é&\u2028\\u2028>", "gender": missing, "nickname": "", "email": "x@example.com", "sub": "mallory", "website": []string{"a"}}
	if info := b.userInfo(token); info.body != "{\"sub\":\"alice\",\"name\":\"<é&\u2028\\\\u2028>\",\"website\":[\"a\"]}" || !slices.Equal(asked, []string{"alice", "14"}) {
		t.Errorf("クレームが違います: %+v %v", info, asked)
	}
	found = false
	if info := b.userInfo(token); info.status != http.StatusUnauthorized || !strings.Contains(info.header.Get("Www-Authenticate"), invalid) || info.body != "" {
		t.Errorf("無くなったアカウント: %+v", info)
	}
	found, failure = true, errors.New("接続先 db.internal に失敗")
	if info := b.userInfo(token); info.status != http.StatusInternalServerError || info.body != "Internal Server Error" || len(b.errors) != 1 {
		t.Errorf("クレームの失敗: %+v %v", info, b.errors)
	}
	failure, claims = nil, map[string]any{"name": func() {}}
	if info := b.userInfo(token); info.status != http.StatusInternalServerError || len(b.errors) != 2 {
		t.Errorf("JSON にできないクレーム: %+v %v", info, b.errors)
	}
	if info := b.send(http.MethodPut, "/userinfo", "", nil); info.status != http.StatusMethodNotAllowed || info.header.Get("Allow") != "GET, POST, OPTIONS" {
		t.Errorf("PUT: %+v", info)
	}
}

// 保存先のファイルを、そのまま読む
func TestSecretsAreNotStored(t *testing.T) {
	directory := t.TempDir()
	db := sqldb.New(openSQLite(t, filepath.Join(directory, "op.db")), sqldb.SQLite)
	if err := db.CreateTable(context.Background()); err != nil {
		t.Fatal(err)
	}
	b := serve(t, seeded(t, db), nil)
	response, cookie := b.signIn(nil)
	code := response.parameter("code")
	token, _ := b.post("/token", exchangeBody(code, nil), basicAuth("c1", registeredSecret)).json(t)["access_token"].(string)
	_, browserSecret, _ := strings.Cut(cookie, "=")

	// 保存した値を読まれても、その値では認証できない
	if found := b.userInfo(std.Digest(token)); found.status != http.StatusUnauthorized {
		t.Errorf("トークンのダイジェストで UserInfo を読めます: %+v", found)
	}
	b.post("/token", exchangeBody(code, nil), basicAuth("c1", std.Digest(registeredSecret))).mustFail(t, http.StatusUnauthorized, "invalid_client")

	config := session.ModelConfig()
	registered := config.RegisteredClients.Get(client("c1")).Authentication
	if !value.Equal[session.ClientAuthentication](registered, session.ClientAuthenticationSecretBasic{Value: value.Must(session.ParseSecretDigest(std.Digest(registeredSecret)))}) {
		t.Errorf("設定が、秘密のダイジェストを持っていません: %+v", registered)
	}
	stored := ""
	for _, file := range value.Must(os.ReadDir(directory)) {
		stored += string(value.Must(os.ReadFile(filepath.Join(directory, file.Name()))))
	}
	if configured := fmt.Sprintf("%+v %#v", config, registered); strings.Contains(stored+configured, registeredSecret) {
		t.Error("client_secret が、平文で残っています")
	}
	for _, digested := range []string{code, token, browserSecret} {
		if len(digested) != 43 || !strings.Contains(stored, std.Digest(digested)) {
			t.Errorf("ダイジェストが保存されていません: %d 文字", len(digested))
		}
		if strings.Contains(stored, digested) {
			t.Error("秘密の値が、平文で保存されています")
		}
	}
}

type brokenStore struct{ reason any }

func (s brokenStore) Update(context.Context, func(session.SessionState) (session.SessionState, bool)) error {
	if err, ok := s.reason.(error); ok {
		return err
	}
	panic(s.reason)
}

func TestHTTPFailuresHideSecretsAndReasons(t *testing.T) {
	wrong := wrongSecret
	b := serve(t, aliceStore(), nil)
	code := b.code()
	if found := b.post("/token", exchangeBody(code, nil), basicAuth("c1", wrong)); found.body != `{"error":"invalid_client"}` || strings.Contains(fmt.Sprint(found), wrong) {
		t.Errorf("応答が違います: %+v", found)
	}
	for _, reason := range []any{errors.New("接続先 db.internal に失敗"), "接続先 db.internal に失敗"} {
		broken := serve(t, brokenStore{reason}, nil)
		found := broken.post("/token", exchangeBody(code, nil), basicAuth("c1", registeredSecret))
		if found.status != http.StatusInternalServerError || found.body != "Internal Server Error" || found.header.Get("Cache-Control") != "no-store" {
			t.Errorf("応答が違います: %+v", found)
		}
		if len(broken.errors) != 1 || !strings.Contains(broken.errors[0].Error(), "db.internal") || strings.Contains(fmt.Sprintf("%+v", broken.errors), registeredSecret) {
			t.Errorf("記録が違います: %v", broken.errors)
		}
	}
	failing := serve(t, aliceStore(), func(options *op.Options) {
		options.Host.Interact = func(context.Context, op.Interaction) (op.Response, error) {
			return op.Response{}, errors.New("画面を作れません")
		}
	})
	if found := failing.get("/authorize?"+authorizeQuery(nil), ""); found.status != http.StatusInternalServerError || found.header.Get("Set-Cookie") != "" || len(failing.errors) != 1 {
		t.Errorf("画面の失敗: %+v %v", found, failing.errors)
	}
}

func TestHTTPConcurrentExchangesSucceedOnce(t *testing.T) {
	everyStore(t, func(t *testing.T, store standard.Store) {
		b := serve(t, store, nil)
		body := exchangeBody(b.code(), nil)
		statuses := make([]int, 5)
		var running sync.WaitGroup
		for i := range statuses {
			running.Add(1)
			go func() {
				defer running.Done()
				statuses[i] = b.post("/token", body, basicAuth("c1", registeredSecret)).status
			}()
		}
		running.Wait()
		if slices.Sort(statuses); !slices.Equal(statuses, []int{200, 400, 400, 400, 400}) {
			t.Errorf("同時の交換の応答が違います: %v", statuses)
		}
	})
}

func TestHTTPHostResponsesAreNotModified(t *testing.T) {
	shared := op.Response{Status: http.StatusOK, Header: http.Header{"X-Screen": {"1"}}, Body: []byte("<p>画面</p>")}
	page := op.Response{Status: http.StatusTeapot}
	b := serve(t, aliceStore(), func(options *op.Options) {
		options.Host.Interact = func(context.Context, op.Interaction) (op.Response, error) { return shared, nil }
		options.Host.ShowError = func(session.ErrorPage) op.Response { return page }
	})
	for range 2 {
		found := b.get("/authorize?"+authorizeQuery(nil), "")
		if len(found.header.Values("Set-Cookie")) != 1 || found.header.Get("X-Screen") != "1" || found.header.Get("Content-Type") != "" || found.body != "<p>画面</p>" {
			t.Errorf("画面の応答が違います: %+v", found)
		}
	}
	if len(shared.Header) != 1 {
		t.Errorf("画面の応答を書き換えています: %+v", shared.Header)
	}
	if found := b.get("/authorize", ""); found.status != http.StatusTeapot {
		t.Errorf("失敗の画面が違います: %+v", found)
	}
}

func TestSignerPublishesOnlyPublicValues(t *testing.T) {
	b := serve(t, aliceStore(), nil)
	found := b.get("/jwks", "")
	keys := found.json(t)["keys"].([]any)
	if len(keys) != 1 || !slices.Equal(slices.Sorted(maps.Keys(keys[0].(map[string]any))), []string{"alg", "e", "kid", "kty", "n", "use"}) {
		t.Errorf("公開する鍵が違います: %s", found.body)
	}
}

// RFC 7638 Section 3.1
func TestSignerThumbprint(t *testing.T) {
	const n = "0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbISD08qNLyrdkt-bFTWhAI4vMQFh6WeZu0fM4lFd2NcRwr3XPksINHaQ-G_xBniIqbw0Ls1jF44-csFCur-kEgU8awapJzKnqDKgw"
	example := &rsa.PublicKey{N: new(big.Int).SetBytes(value.Must(base64.RawURLEncoding.DecodeString(n))), E: 65537}
	published := signerOf(signingKey(), example).JWKS().Keys[1]
	if published.Kid != "NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs" || published.N != n || published.E != "AQAB" {
		t.Errorf("鍵が違います: %+v", published)
	}
}

func TestSignerRotation(t *testing.T) {
	old := value.Must(signerOf(otherKey()).Sign(context.Background(), map[string]string{"sub": "alice"}))
	retired := &rsa.PublicKey{N: new(big.Int).Set(otherKey().N), E: otherKey().E}
	rotated := signerOf(signingKey(), retired)
	retired.N.SetInt64(1) // 渡した後に鍵を書き換えても、影響を受けない
	if claims, ok := rotated.Verify(old); !ok || len(claims) != 1 || claims["sub"] != "alice" {
		t.Errorf("前の鍵で署名した ID Token を検証できません: %v", claims)
	}
	if keys := rotated.JWKS().Keys; len(keys) != 2 || keys[1].Kid != signerOf(otherKey()).JWKS().Keys[0].Kid {
		t.Errorf("公開する鍵が違います: %+v", keys)
	}
	if _, ok := signerOf(signingKey()).Verify(old); ok {
		t.Error("公開していない鍵の署名を受け付けました")
	}
}

func TestSignerRejectsForgedTokens(t *testing.T) {
	signer := signerOf(signingKey())
	encode := func(item any) string { return base64.RawURLEncoding.EncodeToString(value.Must(json.Marshal(item))) }
	jwt := value.Must(signer.Sign(context.Background(), map[string]string{"sub": "alice"}))
	parts := strings.Split(jwt, ".")
	head, payload, signature := parts[0], parts[1], parts[2]
	kid := signer.JWKS().Keys[0].Kid
	signed := func(header, payload string) string {
		input := base64.RawURLEncoding.EncodeToString([]byte(header)) + "." + base64.RawURLEncoding.EncodeToString([]byte(payload))
		digest := sha256.Sum256([]byte(input))
		return input + "." + base64.RawURLEncoding.EncodeToString(value.Must(rsa.SignPKCS1v15(nil, signingKey(), crypto.SHA256, digest[:])))
	}
	valid := `{"alg":"RS256","kid":"` + kid + `"}`
	if _, ok := signer.Verify(signed(valid, "{}")); !ok {
		t.Fatal("検査で作る署名が正しくありません")
	}
	for _, forged := range []string{
		head + "." + encode(map[string]string{"sub": "bob"}) + "." + signature,
		encode(map[string]string{"alg": "none", "kid": kid}) + "." + payload + ".",
		encode(map[string]string{"alg": "HS256", "kid": kid}) + "." + payload + "." + signature,
		head + "." + payload + "." + signature + "=", head + "." + payload, head + "." + payload + "." + signature + ".x", "",
		head + "." + payload + "." + signature[:10] + "\n" + signature[10:],
		signed(`{"alg":"HS256","kid":"`+kid+`"}`, "{}"), signed(`{"Alg":"RS256","kid":"`+kid+`"}`, "{}"), signed(`{"alg":"RS256"}`, "{}"),
		signed(`{"alg":"RS256","kid":"`+kid+`","crit":[]}`, "{}"), signed(`{"alg":"RS256","kid":"`+kid+`","crit":null}`, "{}"),
		signed(valid, "null"), signed(valid, "[]"), signed(valid, "{} {}"), signed(valid, "{\"sub\":\"\xff\"}"),
	} {
		if claims, ok := signer.Verify(forged); ok || claims != nil {
			t.Errorf("%q を受け付けました: %v", forged, claims)
		}
	}
}

func TestSignerRejectsUnsuitableKeys(t *testing.T) {
	short := &rsa.PublicKey{N: new(big.Int).Lsh(big.NewInt(1), 2046), E: 65537}
	for _, test := range []struct {
		name, reason string
		key          crypto.Signer
		retired      []*rsa.PublicKey
	}{
		{"短い鍵", "2048 ビット以上", &rsa.PrivateKey{PublicKey: *short}, nil},
		{"楕円曲線の鍵", "2048 ビット以上", value.Must(ecdsa.GenerateKey(elliptic.P256(), rand.Reader)), nil},
		{"短い引退した鍵", "2048 ビット以上", signingKey(), []*rsa.PublicKey{short}},
		{"nil の引退した鍵", "2048 ビット以上", signingKey(), []*rsa.PublicKey{nil}},
		{"nil", "秘密鍵", nil, nil},
		{"nil の RSA の鍵", "秘密鍵", (*rsa.PrivateKey)(nil), nil},
	} {
		if _, err := jose.NewRS256(test.key, test.retired...); err == nil || !strings.Contains(err.Error(), test.reason) {
			t.Errorf("%s: %v", test.name, err)
		}
	}
}

func TestHTTPEndpointsFollowTheIssuerPath(t *testing.T) {
	uri := func(path string) session.ServerUri {
		return value.Must(session.ParseServerUri("https://login.example/tenant" + path))
	}
	b := serve(t, aliceStore(), func(options *op.Options) {
		options.Config.Issuer = uri("")
		options.Config.Endpoints = session.Endpoints{Authorization: uri("/authorize"), Token: uri("/x/%2E%2e/./token"), UserInfo: uri("/userinfo"), Jwks: uri("/jwks")}
	})
	metadata := b.get("/tenant/.well-known/openid-configuration", "").json(t)
	if metadata["issuer"] != "https://login.example/tenant" || metadata["jwks_uri"] != "https://login.example/tenant/jwks" {
		t.Errorf("メタデータが違います: %v", metadata)
	}
	if found := b.get("/.well-known/openid-configuration", ""); found.status != http.StatusNotFound {
		t.Errorf("ルートのメタデータ: %+v", found)
	}
	// ブラウザは、"." と ".." をたどってから送る
	if found := b.get("/tenant/token", ""); found.status != http.StatusMethodNotAllowed {
		t.Errorf("トークンエンドポイント: %+v", found)
	}
}

type renamedSigner struct{ *jose.RS256 }

func (renamedSigner) Algorithm() string { return "ES256" }

func TestHTTPInvalidOptionsAreRefused(t *testing.T) {
	uri := func(text string) session.ServerUri { return value.Must(session.ParseServerUri(text)) }
	for reason, change := range map[string]func(*op.Options){
		"パスが重なっています": func(o *op.Options) {
			o.Config.Endpoints = session.Endpoints{Authorization: uri("https://a.example/x"), Token: uri("https://b.example/x"), UserInfo: uri("https://a.example/z"), Jwks: uri("https://a.example/y")}
		},
		"ES256": func(o *op.Options) { o.Signer = renamedSigner{signerOf(signingKey())} },
		"上限":    func(o *op.Options) { o.MaxBodyBytes = -1 },
	} {
		if _, err := newOP(aliceStore(), change); err == nil || !strings.Contains(err.Error(), reason) {
			t.Errorf("%s: %v", reason, err)
		}
	}
	var invalid *value.ConfigError
	if _, err := newOP(aliceStore(), func(o *op.Options) { o.Config.Issuer = uri("http://op.example") }); !errors.As(err, &invalid) {
		t.Errorf("https でない発行者: %v", err)
	}
	mustPanic(t, "プラグイン", func() { _, _ = newOP(aliceStore(), func(o *op.Options) { o.Signer = nil }) })
	mustPanic(t, "プラグイン", func() { _, _ = newOP(aliceStore(), func(o *op.Options) { o.Host.Interact = nil }) })
	mustPanic(t, "プラグイン", func() { _, _ = newOP(aliceStore(), func(o *op.Options) { o.Host.Claims = nil }) })
}
