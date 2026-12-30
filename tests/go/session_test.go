// Package session_test は、生成した Go の値が、変更できず、書き忘れを見逃さないことを確かめる。
// tests/go.test.ts が、生成物の写しに加えて実行する。
package session_test

import (
	"math"
	"strings"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

func account(id string) session.AccountId { return value.Must(session.ParseAccountId(id)) }
func client(id string) session.ClientId   { return value.Must(session.ParseClientId(id)) }
func consent(id string) session.Consent {
	return session.Consent{Account: account(id), Client: client("c1")}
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

type externs struct{ session.Externs }

func provider() *session.Provider { return session.New(externs{}, session.ModelConfig()) }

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
	joined := session.Consent{Account: account("a1c"), Client: client("1")}
	if value.Equal(joined, session.Consent{Account: account("a1"), Client: client("c1")}) {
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
		p.PkceRequired(session.OpSettings{}, session.ClientAuthenticationSecretBasic{Value: value.Must(session.ParseClientSecret("s"))})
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
	mustPanic(t, "Externs がありません", func() { session.New(nil, session.ModelConfig()) })
	mustPanic(t, "の値が設定されていません", func() { session.New(externs{}, session.Config{}) })
	mustPanic(t, "の値が設定されていません", func() { session.New(externs{}, session.Config{CodeLifetime: session.ModelConfig().CodeLifetime}) })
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
