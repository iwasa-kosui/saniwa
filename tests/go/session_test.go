// Package session_test は、生成した Go の値が、変更できず、書き忘れを見逃さないことを確かめる。
// tests/go.test.ts が、生成物の写しに加えて実行する。
package session_test

import (
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/standard"
	"github.com/iwasa-kosui/saniwa/generated/go/std"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

func account(id string) session.AccountId { return value.Must(session.ParseAccountId(id)) }
func client(id string) session.ClientId   { return value.Must(session.ParseClientId(id)) }
func consent(id string) session.Consent {
	return session.Consent{Account: account(id), Client: client("c1"), Source: session.RegistrationSourcePreregistered, Scope: session.ScopeOpenid}
}

func mustPanic(t *testing.T, reason string, run func()) {
	t.Helper()
	defer func() {
		t.Helper()
		found := recover()
		if found == nil {
			t.Fatalf("panic しませんでした: %s", reason)
		}
		text, ok := found.(string)
		if err, isError := found.(error); isError {
			text, ok = err.Error(), true
		}
		if !ok || !strings.Contains(text, reason) {
			t.Fatalf("panic の理由が違います: %v (期待: %s)", found, reason)
		}
	}()
	run()
}

func provider() *session.Provider {
	return value.Must(session.New(standard.Externs{}, session.ModelConfig()))
}

const registeredSecret = "secret-of-client-1-abcdefghijklmnopqrstuvwx"

var wrongSecret = strings.Repeat("w", 43)

func TestStructuralEquality(t *testing.T) {
	set := value.SetOf(consent("a1"), consent("a1"), consent("a2"))
	if set.Len() != 2 || !set.Has(consent("a1")) || set.Has(consent("a3")) {
		t.Error("レコードを値で比較していません")
	}
	if !value.Equal(value.SetOf(account("a1"), account("a2")), value.SetOf(account("a2"), account("a1"))) {
		t.Error("集合の比較が要素の順に依存しています")
	}
	one, two := value.EntryOf(account("a1"), value.IntOf(1)), value.EntryOf(account("a2"), value.IntOf(2))
	if !value.Equal(value.MapOf(one, two), value.MapOf(two, one)) {
		t.Error("Map の比較がキーの順に依存しています")
	}
	if value.Equal(value.MapOf(one), value.MapOf(value.EntryOf(account("a1"), value.IntOf(2)))) {
		t.Error("Map の値の違いを無視しています")
	}
	if value.Equal(value.SetOf(account(`a","b`)), value.SetOf(account("a"), account("b"))) {
		t.Error("区切り文字を含む文字列を取り違えています")
	}
	joined := consent("a1c")
	joined.Client = client("1")
	if value.Equal(joined, consent("a1")) {
		t.Error("隣り合うフィールドの境目を取り違えています")
	}
	if value.Equal(value.ListOf(true, false), value.ListOf(false, true)) {
		t.Error("列の順を無視しています")
	}
	if value.Equal(value.Some(value.None[bool]()), value.None[value.Option[bool]]()) {
		t.Error("入れ子の Option を取り違えています")
	}
	if value.Equal[session.CodeState](session.CodeStateIssued{}, session.CodeStateUsed{Value: value.Must(session.ParseTokenId("t1"))}) {
		t.Error("構成子の違いを無視しています")
	}
}

func TestImmutability(t *testing.T) {
	bytes := []byte{1, 2}
	ascii := value.Must(session.ParseAsciiBytes(bytes))
	bytes[0] = 9
	ascii.Bytes()[1] = 9
	if got := ascii.Bytes(); got[0] != 1 || got[1] != 2 {
		t.Error("バイト列を外から変更できます")
	}

	items := []session.AccountId{account("a1"), account("a2")}
	list, set := value.ListOf(items...), value.SetOf(items...)
	items[0] = account("a3")
	for item := range list.All() {
		if value.Equal(item, account("a3")) {
			t.Error("列を外から変更できます")
		}
	}
	if set.Has(account("a3")) {
		t.Error("集合を外から変更できます")
	}

	// 1つの元から2つの値を作っても、互いに影響しない
	left, right := set.Union(value.SetOf(account("a4"))), set.Union(value.SetOf(account("a5")))
	if set.Len() != 2 || left.Has(account("a5")) || right.Has(account("a4")) || !left.Has(account("a4")) {
		t.Error("和集合が元の集合を共有しています")
	}
	base := value.MapOf(value.EntryOf(account("a1"), value.IntOf(1)))
	changed := base.Put(account("a1"), value.IntOf(2)).Put(account("a2"), value.IntOf(3))
	if base.Len() != 1 || !value.Equal(base.Get(account("a1")), value.IntOf(1)) || changed.Len() != 2 {
		t.Error("Put が元の Map を変えています")
	}
	pending := session.InitialPending()
	pending.Selected = value.Some(account("a1"))
	if session.InitialPending().Selected.IsSome() {
		t.Error("埋め込んだ定数を外から変更できます")
	}
}

func TestZeroValuesPanic(t *testing.T) {
	p := provider()
	mustPanic(t, "Option の値が設定されていません", func() { p.EffectiveApplicationType(value.Option[session.ApplicationType]{}) })
	mustPanic(t, "Result の値が設定されていません", func() { value.Result[bool, bool]{}.Get() })
	mustPanic(t, "Set の値が設定されていません", func() { value.Set[bool]{}.Has(true) })
	mustPanic(t, "Map の値が設定されていません", func() { value.Map[bool, bool]{}.Keys() })
	mustPanic(t, "List の値が設定されていません", func() { value.List[bool]{}.Len() })
	mustPanic(t, "Int の値が設定されていません", func() { p.NotExpired(session.Code{}, value.IntOf(0)) })
	mustPanic(t, "文字列 の値が設定されていません", func() { value.Equal(session.ClientId{}, session.ClientId{}) })
	mustPanic(t, "バイト列 の値が設定されていません", func() { session.Digest{}.Bytes() })
	mustPanic(t, "Int の値が設定されていません", func() { session.Duration{}.Seconds() })
	mustPanic(t, "宣言に無い値です", func() { p.IsUsed(session.Code{}) })
	mustPanic(t, "宣言に無い値です", func() { p.CredentialsMatch(nil, session.ClientCredentialsNoCredentials{}) })
	mustPanic(t, "宣言に無い値です", func() {
		p.PkceRequired(session.OpSettings{}, session.ClientAuthenticationSecretBasic{Value: value.Must(session.ParseSecretDigest(std.Digest("s")))})
	})
	mustPanic(t, "比較できない値です", func() { p.PkceRequired(session.OpSettings{}, nil) })
	mustPanic(t, "宣言に無い値です", func() { session.RegistrationRule("").Definition() })
	mustPanic(t, "宣言に無い値です", func() { p.IsUsed(session.Code{State: &session.CodeStateIssued{}}) })
	mustPanic(t, "比較できない値です", func() { value.SetOf(&session.Consent{}) })
}

func TestIncompleteInputsPanic(t *testing.T) {
	p := provider()
	mustPanic(t, "の値が設定されていません", func() {
		p.LogoutAction(session.SessionState{}, session.LogoutActionInput{Browser: value.Must(session.ParseBrowserId("b1"))})
	})
	mustPanic(t, "Map の値が設定されていません", func() {
		p.LogoutAction(session.SessionState{}, session.LogoutActionInput{Browser: value.Must(session.ParseBrowserId("b1")), Account: account("a1")})
	})
	mustPanic(t, "秘密 の値が設定されていません", func() {
		value.MustBeSet(session.ClientCredentialsBasicCredentials{})
	})
	mustPanic(t, "Externs がありません", func() { _, _ = session.New(nil, session.ModelConfig()) })
	mustPanic(t, "の値が設定されていません", func() { _, _ = session.New(standard.Externs{}, session.Config{}) })
	mustPanic(t, "の値が設定されていません", func() {
		_, _ = session.New(standard.Externs{}, session.Config{CodeLifetime: session.ModelConfig().CodeLifetime})
	})
}

func TestClientIdMetadataDocumentsSetting(t *testing.T) {
	document := value.Must(session.ParseClientId("https://client.example/client.json"))
	for setting, expected := range map[session.ClientIdMetadataDocuments]bool{session.ClientIdMetadataDocumentsEnabled: true, session.ClientIdMetadataDocumentsDisabled: false} {
		config := session.ModelConfig()
		config.ClientIdMetadataDocuments = setting
		p := value.Must(session.New(standard.Externs{}, config))
		if used, announced := p.UsesMetadataDocument(document), p.ProviderMetadata().ClientIdMetadataDocumentSupported; used != expected || announced != expected {
			t.Errorf("%s: 文書を使う判定は %v、メタデータは %v です", setting, used, announced)
		}
	}
	mustPanic(t, "宣言に無い値です", func() {
		config := session.ModelConfig()
		config.ClientIdMetadataDocuments = ""
		_, _ = session.New(standard.Externs{}, config)
	})
}

// 読み込んでいないトークンを、無いものとして扱うと、有効なトークンを失効させられなくなる
func TestCodeWithUnloadedTokenIsNotDiscardable(t *testing.T) {
	p := provider()
	tokenId := func(id string) session.TokenId { return value.Must(session.ParseTokenId(id)) }
	expiring := func(at int64) session.Token { return session.Token{ExpiresAt: value.IntOf(at)} }
	code := session.Code{Source: session.RegistrationSourcePreregistered, State: session.CodeStateUsed{Value: tokenId("t1")}}
	other := value.EntryOf(tokenId("t9"), expiring(50))
	discardable := func(present []value.Entry[session.TokenId, session.Token], absent ...session.TokenId) (discardable bool, missing *value.NotLoaded) {
		missing = value.Attempt(func() {
			discardable = p.CodeDiscardable(code, value.PartialMap("tokens", present, absent), value.IntOf(120))
		})
		return discardable, missing
	}
	type entries = []value.Entry[session.TokenId, session.Token]
	for _, present := range []entries{nil, {other}} {
		got, missing := discardable(present)
		if got || missing == nil || missing.Table != "tokens" || missing.Key != tokenId("t1") || missing.Whole {
			t.Errorf("読み込んでいないトークンを参照したことが分かりません: %v %+v", got, missing)
		}
	}
	if got, missing := discardable(entries{other, value.EntryOf(tokenId("t1"), expiring(160))}); got || missing != nil {
		t.Errorf("有効なトークンが残るコードを、消してよいと判定しました: %v %+v", got, missing)
	}
	if got, missing := discardable(entries{value.EntryOf(tokenId("t1"), expiring(120))}); !got || missing != nil {
		t.Errorf("トークンの期限を過ぎたコードを、消してよいと判定しません: %v %+v", got, missing)
	}
	if got, missing := discardable(entries{other}, tokenId("t1")); !got || missing != nil {
		t.Errorf("トークンの無いコードを、消してよいと判定しません: %v %+v", got, missing)
	}
}

func TestIntegers(t *testing.T) {
	limit := value.IntOf(1<<53 - 1)
	mustPanic(t, "安全な整数ではありません", func() { limit.Add(value.IntOf(1)) })
	mustPanic(t, "安全な整数ではありません", func() { value.IntOf(-(1<<53 - 1)).Sub(value.IntOf(1)) })
	mustPanic(t, "安全な整数ではありません", func() { value.IntOf(math.MaxInt64) })
	if _, err := value.ParseInt(1 << 53); err == nil {
		t.Error("範囲外の整数を受け入れています")
	}
	if !value.Equal(limit.Sub(value.IntOf(1)).Add(value.IntOf(1)), limit) {
		t.Error("範囲内の加減算が一致しません")
	}
}

func TestMapsRejectAmbiguousKeys(t *testing.T) {
	entry := value.EntryOf(account("a1"), value.IntOf(1))
	mustPanic(t, "Map のキーが重複しています", func() { value.MapOf(entry, entry) })
	mustPanic(t, "Map にキーがありません", func() { value.MapOf(entry).Get(account("a2")) })
}

func TestRuleDefinitions(t *testing.T) {
	found := session.RegistrationRuleNoFragment.Definition()
	if found.Constraint != "session/registration/no-fragment" || found.Severity != session.RuleSeverityViolation {
		t.Errorf("規則の定義が違います: %+v", found)
	}
	if session.RegistrationRuleNativeLocalhostWarned.Definition().Severity != session.RuleSeverityWarning {
		t.Error("警告の重さが違います")
	}
}

func TestConfigIsChecked(t *testing.T) {
	start := func(config session.Config) error {
		created, err := session.New(standard.Externs{}, config)
		if (created == nil) != (err != nil) {
			t.Errorf("Provider とエラーの有無が合いません: %v", err)
		}
		return err
	}
	refused := func(config session.Config, name string) {
		t.Helper()
		var found *value.ConfigError
		if err := start(config); !errors.As(err, &found) || found.Name != name || err.Error() != "設定 "+name+" が条件に反しています" {
			t.Errorf("設定 %s を拒否していません: %v", name, err)
		}
	}
	lifetime := func(seconds int64) session.Config {
		config := session.ModelConfig()
		config.CodeLifetime = value.Must(session.ParseDuration(seconds))
		return config
	}
	for _, seconds := range []int64{1, 600} {
		if err := start(lifetime(seconds)); err != nil {
			t.Error(err)
		}
	}
	for _, seconds := range []int64{0, 601, 86400} {
		refused(lifetime(seconds), "codeLifetime")
	}
	accessible := func(seconds int64) session.Config {
		config := session.ModelConfig()
		config.AccessTokenLifetime = value.Must(session.ParseDuration(seconds))
		return config
	}
	for _, seconds := range []int64{1, 3600} {
		if err := start(accessible(seconds)); err != nil {
			t.Error(err)
		}
	}
	for _, seconds := range []int64{0, 3601} {
		refused(accessible(seconds), "accessTokenLifetime")
	}
	identified := func(seconds int64) session.Config {
		config := session.ModelConfig()
		config.IdTokenLifetime = value.Must(session.ParseDuration(seconds))
		return config
	}
	for _, seconds := range []int64{1, 86400} {
		if err := start(identified(seconds)); err != nil {
			t.Error(err)
		}
	}
	for _, seconds := range []int64{0, 86401} {
		refused(identified(seconds), "idTokenLifetime")
	}
	requested := func(seconds int64) session.Config {
		config := session.ModelConfig()
		config.RequestLifetime = value.Must(session.ParseDuration(seconds))
		return config
	}
	for _, seconds := range []int64{1, 86400} {
		if err := start(requested(seconds)); err != nil {
			t.Error(err)
		}
	}
	for _, seconds := range []int64{0, 86401} {
		refused(requested(seconds), "requestLifetime")
	}
	limited := func(limit int64) session.Config {
		config := session.ModelConfig()
		config.RequestCookieLimit = value.IntOf(limit)
		return config
	}
	for _, limit := range []int64{2, 49} {
		if err := start(limited(limit)); err != nil {
			t.Error(err)
		}
	}
	for _, limit := range []int64{-1, 0, 1, 50} {
		refused(limited(limit), "requestCookieLimit")
	}

	withURI := func(uri string) session.Config {
		config := session.ModelConfig()
		registration := config.RegisteredClients.Get(client("c1"))
		registration.RedirectUris = value.SetOf(value.Must(session.ParseRedirectUri(uri)))
		config.RegisteredClients = config.RegisteredClients.Put(client("added"), registration)
		return config
	}
	if err := start(withURI("https://other.example/callback")); err != nil {
		t.Error(err)
	}
	for _, uri := range []string{"https://other.example/callback#x", "http://other.example/callback"} {
		refused(withURI(uri), "registeredClients")
	}
}

func TestAuthenticationContext(t *testing.T) {
	for _, input := range []string{"password", "0"} {
		if _, err := session.ParseAcrValue(input); err == nil {
			t.Errorf("スキームの無い値を受け入れています: %s", input)
		}
	}
	codeAuthenticatedAt := func(authTime int64) session.Code {
		return session.Code{
			Account:       account("a1"),
			Client:        client("c1"),
			Source:        session.RegistrationSourcePreregistered,
			RedirectUri:   value.Must(session.ParseRedirectUri("https://client.example/callback")),
			CodeChallenge: value.None[session.CodeChallenge](),
			Nonce:         value.None[session.Nonce](),
			Scopes:        value.SetOf(session.ScopeOpenid),
			AuthTime:      value.IntOf(authTime),
			ExpiresAt:     value.IntOf(100),
			State:         session.CodeStateIssued{},
		}
	}
	claim := value.Must(session.ParseClaimName("acr"))
	acr := value.Must(session.ParseAcrValue("https://op.example/acr/password"))
	context := session.AuthenticationContext{Value: acr, SatisfiedByLoginsAfter: value.IntOf(1)}
	for _, configured := range []value.Option[session.AuthenticationContext]{value.Some(context), value.None[session.AuthenticationContext]()} {
		config := session.ModelConfig()
		config.AuthenticationContext = configured
		p, err := session.New(standard.Externs{}, config)
		if err != nil {
			t.Fatal(err)
		}
		for _, authTime := range []int64{0, 1, 2} {
			expected := value.None[session.AcrValue]()
			if configured.IsSome() && authTime > 1 {
				expected = value.Some(acr)
			}
			if !value.Equal(p.IdTokenClaimsOf(codeAuthenticatedAt(authTime), value.IntOf(2)).Acr, expected) {
				t.Errorf("認証の時刻 %d の ID Token の acr が違います", authTime)
			}
		}
		metadata := p.ProviderMetadata()
		announced := value.MapOption(configured, func(x session.AuthenticationContext) value.Set[session.AcrValue] { return value.SetOf(x.Value) })
		if !value.Equal(metadata.AcrValuesSupported, announced) {
			t.Error("acr_values_supported が設定と違います")
		}
		if metadata.ClaimsSupported.Has(claim) != configured.IsSome() {
			t.Error("claims_supported の acr が設定と違います")
		}
	}
}

func secret(text string) session.ClientSecret { return value.Must(session.ParseClientSecret(text)) }

func TestSecretsAreNotShown(t *testing.T) {
	const content = registeredSecret
	hidden := secret(content)
	basic := session.ClientCredentialsBasicCredentials{Value: hidden}
	type private struct{ hidden session.ClientSecret }
	core := value.Must(value.ParseSecret("ClientSecret", content))
	shown := map[string]any{
		"値":              hidden,
		"ポインター":          &hidden,
		"共通部分の型":         core,
		"構成子":            basic,
		"直和":             session.ClientCredentials(basic),
		"公開しないフィールド":     private{hidden},
		"公開しない共通部分の値":    struct{ core value.Secret }{core},
		"Option":         value.Some(hidden),
		"列":              value.ListOf(hidden),
		"スライス":           []session.ClientSecret{hidden},
		"設定":             session.ModelConfig(),
		"Provider":       provider(),
		"ゼロ値":            session.ClientSecret{},
		"クライアントの登録の Map": session.ModelConfig().RegisteredClients,
	}
	leaked := func(output string) bool {
		return strings.Contains(output, "secret-of") || strings.Contains(strings.ToLower(output), hex.EncodeToString([]byte("secret-of")))
	}
	for name, item := range shown {
		for _, format := range []string{"%v", "%+v", "%#v", "%s", "%q", "%x", "%X", "% x", "%d", "%t", "%p"} {
			if output := fmt.Sprintf(format, item); leaked(output) {
				t.Errorf("%s を %s で表示すると、秘密が現れます: %s", name, format, output)
			}
		}
		output, err := json.Marshal(item)
		if err != nil || leaked(string(output)) {
			t.Errorf("%s の JSON に秘密が現れます: %s %v", name, output, err)
		}
	}
	for _, output := range []string{hidden.String(), hidden.GoString(), fmt.Sprint(hidden), string(value.Must(hidden.MarshalText()))} {
		if output != "[秘密]" {
			t.Errorf("秘密の表示が違います: %s", output)
		}
	}
	if output := value.Must(json.Marshal(map[session.ClientSecret]int{hidden: 1})); leaked(string(output)) {
		t.Errorf("JSON のキーに秘密が現れます: %s", output)
	}
	if hidden.Reveal() != content {
		t.Error("Reveal が値を返しません")
	}
	if _, err := session.ParseClientSecret("秘密の値"); err == nil || strings.Contains(err.Error(), "秘密の値") {
		t.Errorf("秘密の解析のエラーが違います: %v", err)
	}
}

func TestSecretsAreComparedOnlyDirectly(t *testing.T) {
	hidden := secret(registeredSecret + "1")
	if !hidden.SameAs(secret(registeredSecret + "1")) {
		t.Error("同じ秘密が一致しません")
	}
	for _, other := range []string{registeredSecret, registeredSecret + "11", registeredSecret + "2", "S" + registeredSecret[1:] + "1", wrongSecret} {
		if hidden.SameAs(secret(other)) {
			t.Errorf("異なる秘密が一致します: %s", other)
		}
	}
	const refused = "秘密を含む値は、まとめて比較できません"
	basic := session.ClientCredentialsBasicCredentials{Value: hidden}
	mustPanic(t, refused, func() { value.Equal(hidden, hidden) })
	mustPanic(t, refused, func() { value.Equal[session.ClientCredentials](basic, basic) })
	mustPanic(t, refused, func() { value.Equal(value.Some(hidden), value.Some(hidden)) })
	mustPanic(t, refused, func() { value.SetOf(basic) })
	mustPanic(t, refused, func() { value.MapOf(value.EntryOf(hidden, true)) })
	mustPanic(t, "秘密 の値が設定されていません", func() { hidden.SameAs(session.ClientSecret{}) })
	if value.Is[session.ClientCredentialsNoCredentials](basic) || !value.Is[session.ClientCredentialsBasicCredentials](basic) {
		t.Error("構成子の判定が違います")
	}
}
