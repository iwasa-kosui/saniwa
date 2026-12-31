package session_test

import (
	"encoding/json"
	"os"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/std"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

// RFC 7636 Appendix B
var (
	verifier  = value.Must(session.ParseCodeVerifier("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"))
	challenge = value.Must(session.ParseCodeChallenge("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"))
)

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
