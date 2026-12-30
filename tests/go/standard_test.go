package session_test

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"regexp"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/standard"
	"github.com/iwasa-kosui/saniwa/generated/go/std"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

// RFC 7636 Appendix B
var (
	verifier  = value.Must(session.ParseCodeVerifier("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"))
	challenge = value.Must(session.ParseCodeChallenge("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"))
)

// requestOf は、試験で変えないパラメーターを補う。
func requestOf(input standard.StartRequestActionInput) standard.StartRequestActionInput {
	input.Uri, input.Challenge = callback, value.Some(challenge)
	input.Nonce = value.Some(value.Must(session.ParseNonce("n-1")))
	input.ClientState = value.Some(value.Must(session.ParseClientState("state-1")))
	input.ChallengeMethod = value.Must(session.ParseChallengeMethodParam("S256"))
	input.ResponseType = value.Must(session.ParseResponseTypeParam("code"))
	input.Scope = value.Must(session.ParseScopeParam("openid"))
	input.RequestObject = session.RequestObjectUseAbsent
	return input
}

func TestS256(t *testing.T) {
	if found := provider().S256Challenge(verifier); !value.Equal(found, challenge) {
		t.Errorf("S256 が違います: %s", found)
	}
	mustPanic(t, "ASCII", func() { std.ASCIIBytes("あ") })
}

func TestURIVectors(t *testing.T) {
	var file struct {
		Vectors []struct {
			Input string
			Ok    *struct {
				Scheme, Host, Path              string
				HasAuthority                    bool
				Userinfo, Port, Query, Fragment *string
			}
			Error string
		}
	}
	if err := json.Unmarshal(value.Must(os.ReadFile("testdata/uri-interpretation.json")), &file); err != nil {
		t.Fatal(err)
	}
	if len(file.Vectors) <= 100 {
		t.Fatalf("テストベクターが %d 件しかありません", len(file.Vectors))
	}
	same := func(expected *string, actual value.Option[string]) bool {
		text, ok := actual.Get()
		return ok == (expected != nil) && (!ok || text == *expected)
	}
	for _, vector := range file.Vectors {
		parts, failure, ok := std.ParseURI(vector.Input).Get()
		if vector.Ok == nil {
			if ok || string(failure) != vector.Error {
				t.Errorf("%s: 失敗が違います: %q (期待: %q)", vector.Input, failure, vector.Error)
			}
			continue
		}
		want := vector.Ok
		if !ok || parts.Scheme != want.Scheme || parts.HasAuthority != want.HasAuthority || parts.Host != want.Host || parts.Path != want.Path ||
			!same(want.Userinfo, parts.Userinfo) || !same(want.Port, parts.Port) || !same(want.Query, parts.Query) || !same(want.Fragment, parts.Fragment) {
			t.Errorf("%s: 解釈が違います: %+v %q", vector.Input, parts, failure)
		}
	}
}

func TestRandomIDsAndClock(t *testing.T) {
	pattern := regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
	seen := map[string]bool{}
	for range 1000 {
		id := std.RandomID()
		if !pattern.MatchString(id) || seen[id] {
			t.Fatalf("識別子が重複しているか、形が違います: %s", id)
		}
		seen[id] = true
	}
	if difference := time.Now().Unix() - std.SystemClock().Int64(); difference < 0 || difference > 2 {
		t.Errorf("時計が現在の秒と %d 秒ずれています", difference)
	}
}

type flow struct {
	t        *testing.T
	store    *standard.MemoryStore // newFlowOn で作れば nil
	provider *standard.Provider
	now      int64
}

var opSettings = session.OpSettings{Pkce: session.PkceRequirementAllClients}

func newFlow(t *testing.T) *flow {
	t.Helper()
	initial := standard.EmptyState(opSettings)
	initial.Accounts = value.SetOf(account("alice"))
	store := standard.NewMemoryStore(initial)
	f := newFlowOn(t, store)
	f.store = store
	return f
}

func newFlowOn(t *testing.T, store standard.Store) *flow {
	t.Helper()
	f := &flow{t: t, now: 1000}
	plugins := standard.NewPlugins(store)
	plugins.Clock = func() value.Int { return value.IntOf(f.now) }
	config := session.ModelConfig()
	config.CodeLifetime = value.Must(session.ParseDuration(60))
	f.provider = value.Must(standard.New(plugins, config))
	return f
}

var callback = value.Must(session.ParseRedirectUri("https://client.example/callback"))

func (f *flow) issue() session.CodeId {
	f.t.Helper()
	ctx, browser := context.Background(), value.Must(session.ParseBrowserId("browser"))
	started := value.Must(f.provider.StartRequestAction(ctx, requestOf(standard.StartRequestActionInput{
		Browser: browser, Client: client("c1"), Raw: value.Must(session.ParsePromptParam("")),
		MaxAge: value.None[session.Duration](), Hint: value.None[session.AccountId](),
	})))
	rid := started.Params.Rid
	login := value.Must(f.provider.LoginAction(ctx, session.LoginActionInput{Rid: rid, Actor: browser, Account: account("alice")}))
	consented := value.Must(f.provider.ConsentAction(ctx, session.ConsentActionInput{Rid: rid, Actor: browser}))
	done := value.Must(f.provider.CompleteAction(ctx, standard.CompleteActionInput{Rid: rid}))
	if !value.Is[session.LoginActionOutcomeApplied](login.Outcome) || !value.Is[session.ConsentActionOutcomeApplied](consented.Outcome) ||
		!value.Is[session.CompleteActionOutcomeApplied](done.Outcome) {
		f.t.Fatalf("コードを発行できません: %T %T %T", login.Outcome, consented.Outcome, done.Outcome)
	}
	return standard.Externs{}.DigestCode(done.Params.AuthorizationCode)
}

type exchanged = standard.Executed[session.ExchangeActionInput, session.ExchangeActionOutcome]

func (f *flow) exchange(ctx context.Context, code session.CodeId, clientSecret string) (exchanged, error) {
	return f.provider.ExchangeAction(ctx, standard.ExchangeActionInput{
		CodeId: code, Client: client("c1"), Uri: callback, Verifier: value.Some(verifier),
		Credentials: session.ClientCredentialsBasicCredentials{Value: secret(clientSecret)},
	})
}

const registeredSecret = "secret-of-client-1-abcdefghijklmnopqrstuvwx"

// wrongSecret は、形式には合うが、登録していない秘密である。
var wrongSecret = strings.Repeat("w", 43)

func TestFirstTimeBrowserExchangesCode(t *testing.T) {
	f := newFlow(t)
	result := value.Must(f.exchange(context.Background(), f.issue(), registeredSecret))
	if !value.Is[session.ExchangeActionOutcomeApplied](result.Outcome) {
		t.Fatalf("コードを交換できません: %+v", result.Outcome)
	}
	token := f.store.Current().Tokens.Get(standard.Externs{}.DigestToken(result.Params.AccessToken))
	if !value.Equal(token.Account, account("alice")) || !value.Equal(token.Client, client("c1")) || !value.Is[session.TokenStateActive](token.State) {
		t.Errorf("発行したトークンが違います: %+v", token)
	}
}

// exchangeAtOnce は、同じコードを同時に交換し、成功が1回だけで、残りが再提示として扱われることを確かめる。
func exchangeAtOnce(t *testing.T, code session.CodeId, flows []*flow) {
	t.Helper()
	results := make([]exchanged, len(flows))
	failures := make([]error, len(flows))
	start := make(chan struct{})
	var running sync.WaitGroup
	for i, f := range flows {
		running.Add(1)
		go func() {
			defer running.Done()
			<-start
			results[i], failures[i] = f.exchange(context.Background(), code, registeredSecret)
		}()
	}
	close(start)
	running.Wait()
	applied, replayed := 0, 0
	for i, result := range results {
		if failures[i] != nil {
			t.Fatal(failures[i])
		}
		switch result.Outcome.(type) {
		case session.ExchangeActionOutcomeApplied:
			applied++
		case session.ExchangeActionOutcomeAppliedWithError:
			replayed++
		}
	}
	if applied != 1 || replayed != len(flows)-1 {
		t.Errorf("成功が %d 回、再提示の検出が %d 回あります", applied, replayed)
	}
}

func TestConcurrentExchangesApplyOnce(t *testing.T) {
	f := newFlow(t)
	exchangeAtOnce(t, f.issue(), slices.Repeat([]*flow{f}, 10))
	tokens := f.store.Current().Tokens
	if tokens.Len() != 1 {
		t.Fatalf("トークンが %d 件あります", tokens.Len())
	}
	for _, token := range tokens.All() {
		if !value.Is[session.TokenStateRevoked](token.State) {
			t.Errorf("再提示の後も、トークンが失効していません: %+v", token)
		}
	}
}

func TestFailedOperationsKeepState(t *testing.T) {
	f := newFlow(t)
	code := f.issue()
	before := f.store.Current()
	wrong := value.Must(f.exchange(context.Background(), code, wrongSecret))
	if !value.Equal[session.ExchangeActionOutcome](wrong.Outcome, session.ExchangeActionOutcomeRefused{Value: session.ExchangeErrorInvalidClient{}}) {
		t.Errorf("誤った秘密の結果が違います: %+v", wrong.Outcome)
	}
	unknown := value.Must(f.exchange(context.Background(), value.Must(session.ParseCodeId("unknown")), registeredSecret))
	if !value.Is[session.ExchangeActionOutcomeNotApplicable](unknown.Outcome) {
		t.Errorf("知らないコードの結果が違います: %+v", unknown.Outcome)
	}
	canceled, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := f.exchange(canceled, code, registeredSecret); !errors.Is(err, context.Canceled) {
		t.Errorf("取り消した操作がエラーを返しません: %v", err)
	}
	if !value.Equal(before, f.store.Current()) {
		t.Error("失敗した操作が状態を変えています")
	}
}

func TestExpiredCodeIsRefused(t *testing.T) {
	f := newFlow(t)
	code := f.issue()
	f.now += 60
	result := value.Must(f.exchange(context.Background(), code, registeredSecret))
	if !value.Equal[session.ExchangeActionOutcome](result.Outcome, session.ExchangeActionOutcomeRefused{Value: session.ExchangeErrorInvalidGrant{}}) {
		t.Errorf("期限の切れたコードの結果が違います: %+v", result.Outcome)
	}
}

// 保存先が何もしなければ、結果の無い成功を返さない
type idleStore struct{}

func (idleStore) Update(context.Context, func(session.SessionState) (session.SessionState, bool)) error {
	return nil
}

func TestPluginsAreChecked(t *testing.T) {
	mustPanic(t, "プラグインが足りません", func() { _, _ = standard.New(standard.Plugins{}, session.ModelConfig()) })
	mustPanic(t, "の値が設定されていません", func() { standard.NewMemoryStore(session.SessionState{}) })
	idle := value.Must(standard.New(standard.NewPlugins(idleStore{}), session.ModelConfig()))
	if _, err := idle.CompleteAction(context.Background(), standard.CompleteActionInput{Rid: value.Must(session.ParseRequestId("r"))}); err == nil {
		t.Error("実行していない操作を成功にしています")
	}
	config := session.ModelConfig()
	config.CodeLifetime = value.Must(session.ParseDuration(0))
	if _, err := standard.New(standard.NewPlugins(idleStore{}), config); err == nil {
		t.Error("条件に反する設定で作れます")
	}
}
