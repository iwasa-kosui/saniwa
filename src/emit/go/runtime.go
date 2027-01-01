// Package value は、生成した規則が使う、変更できない値を提供する。
//
// どの型も、ゼロ値は「まだ値が無い」ことを表す。ゼロ値を読むか、比べるか、集合や Map に入れると panic する。
// フィールドの書き忘れを、空の集合や時刻0として扱わないためである。
package value

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/binary"
	"fmt"
	"io"
	"iter"
	"reflect"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"
)

// Keyed は、値の比較に使う表現を書き出せる型が実装する。同じ型の2つの値は、表現が一致するときだけ等しい。
type Keyed interface {
	WriteKey(key *Key)
}

// Key は、値の表現を書き出す先である。
type Key struct {
	bytes []byte
	// 書き忘れの確認だけに使うので、秘密を含む値も受け付ける
	checking bool
}

func (k *Key) item(item any) {
	if b, ok := item.(bool); ok {
		if b {
			k.bytes = append(k.bytes, 1)
		} else {
			k.bytes = append(k.bytes, 0)
		}
		return
	}
	keyed, ok := item.(Keyed)
	if !ok || reflect.TypeOf(item).Kind() == reflect.Pointer {
		panic(fmt.Sprintf("比較できない値です: %T", item))
	}
	keyed.WriteKey(k)
}

func (k *Key) count(n int) { k.bytes = binary.AppendUvarint(k.bytes, uint64(n)) }

func (k *Key) text(text string) {
	k.count(len(text))
	k.bytes = append(k.bytes, text...)
}

// Fields は、レコードのフィールドの表現を、宣言の順に書き出す。
func (k *Key) Fields(fields ...any) {
	for _, field := range fields {
		k.item(field)
	}
}

// Variant は、構成子の名前と、持っている値の表現を書き出す。
func (k *Key) Variant(name string, payload ...any) {
	k.text(name)
	k.Fields(payload...)
}

func keyOf(item any) string {
	var key Key
	key.item(item)
	return string(key.bytes)
}

// Equal は、2つの値の構造が等しいか判定する。秘密を含む値を渡せば panic する。
func Equal[T any](left, right T) bool {
	return keyOf(left) == keyOf(right)
}

// Is は、値が構成子 V かどうかを判定する。構成子が持つ値は比べない。
func Is[V any](item Keyed) bool {
	MustBeSet(item)
	_, matched := item.(V)
	return matched
}

// MustBeSet は、値の中にゼロ値が残っていれば panic する。一部だけを読み込んだ集合と Map は、読み込んだ分を確かめる。真偽のフィールドの書き忘れは検出できない。
func MustBeSet(items ...any) {
	key := Key{checking: true}
	key.Fields(items...)
}

// ConfigError は、設定値が条件に反することを表す。
type ConfigError struct {
	Name string
}

func (e *ConfigError) Error() string { return "設定 " + e.Name + " が条件に反しています" }

// Unexpected は、宣言に無い値を受け取ったときの panic の説明を返す。秘密の値を含み得るので、型だけを示す。
func Unexpected(item any) string {
	return fmt.Sprintf("宣言に無い値です: %T", item)
}

func unset(kind string) string {
	return kind + " の値が設定されていません"
}

// Int は、絶対値が 2^53 未満の整数である。
type Int struct {
	n     int64
	valid bool
}

const maxInt = 1<<53 - 1

// ParseInt は、範囲外の整数をエラーにする。
func ParseInt(n int64) (Int, error) {
	if n < -maxInt || n > maxInt {
		return Int{}, &ParseError{Type: "Int", Reason: fmt.Sprintf("安全な整数ではありません: %d", n)}
	}
	return Int{n: n, valid: true}, nil
}

// IntOf は、範囲外の整数なら panic する。
func IntOf(n int64) Int {
	return Must(ParseInt(n))
}

// Int64 は、整数を取り出す。
func (i Int) Int64() int64 {
	if !i.valid {
		panic(unset("Int"))
	}
	return i.n
}

// String は、10進数の表記を返す。
func (i Int) String() string { return fmt.Sprint(i.Int64()) }

// WriteKey は、比較に使う表現を書き出す。
func (i Int) WriteKey(key *Key) {
	key.bytes = binary.BigEndian.AppendUint64(key.bytes, uint64(i.Int64()))
}

// Add は和を返す。範囲を超えれば panic する。
func (i Int) Add(other Int) Int { return IntOf(i.Int64() + other.Int64()) }

// Sub は差を返す。範囲を超えれば panic する。
func (i Int) Sub(other Int) Int { return IntOf(i.Int64() - other.Int64()) }

// Less は、i が other より小さいか判定する。
func (i Int) Less(other Int) bool { return i.Int64() < other.Int64() }

// LessOrEqual は、i が other 以下か判定する。
func (i Int) LessOrEqual(other Int) bool { return i.Int64() <= other.Int64() }

// Greater は、i が other より大きいか判定する。
func (i Int) Greater(other Int) bool { return i.Int64() > other.Int64() }

// GreaterOrEqual は、i が other 以上か判定する。
func (i Int) GreaterOrEqual(other Int) bool { return i.Int64() >= other.Int64() }

// ParseError は、型の制約に反する値を受け取ったことを表す。
type ParseError struct {
	Type   string
	Reason string
}

func (e *ParseError) Error() string { return e.Type + ": " + e.Reason }

// Must は、エラーがあれば panic する。値が制約を満たすと分かっているリテラルだけに使う。
func Must[T any](parsed T, err error) T {
	if err != nil {
		panic(err)
	}
	return parsed
}

// Rule は、値が満たすべき制約である。反していれば理由を返し、満たしていれば空の文字列を返す。
type Rule[T any] func(T) string

func parse[T any](typeName string, input T, rules []Rule[T]) error {
	for _, rule := range rules {
		if reason := rule(input); reason != "" {
			return &ParseError{Type: typeName, Reason: reason}
		}
	}
	return nil
}

// Text は、制約を確かめた文字列である。
type Text struct {
	s     string
	valid bool
}

// ParseText は、制約に反する文字列をエラーにする。
func ParseText(typeName, text string, rules ...Rule[string]) (Text, error) {
	if err := parse(typeName, text, rules); err != nil {
		return Text{}, err
	}
	return Text{s: text, valid: true}, nil
}

func (t Text) String() string {
	if !t.valid {
		panic(unset("文字列"))
	}
	return t.s
}

// WriteKey は、比較に使う表現を書き出す。
func (t Text) WriteKey(key *Key) { key.text(t.String()) }

// Secret は、制約を確かめた秘密の文字列である。ログや JSON に値を出さず、まとめて比べることも拒む。
// 値が要るときだけ Reveal を使う。
type Secret struct {
	// fmt は、公開していないフィールドの中身をそのまま表示する。ポインターにして、番地だけを見せる
	content *string
}

const masked = "[秘密]"

// ParseSecret は、制約に反する文字列をエラーにする。エラーは値を含まない。
func ParseSecret(typeName, text string, rules ...Rule[string]) (Secret, error) {
	if err := parse(typeName, text, rules); err != nil {
		return Secret{}, err
	}
	return Secret{content: &text}, nil
}

// Reveal は、秘密の値を取り出す。
func (s Secret) Reveal() string {
	if s.content == nil {
		panic(unset("秘密"))
	}
	return *s.content
}

// SameAs は、値が一致するか判定する。最初に異なる文字の位置も、長さが違うことも、比較の時間に現れにくいように、
// ダイジェストどうしを一定の時間で比べる。
func (s Secret) SameAs(other Secret) bool {
	left, right := sha256.Sum256([]byte(s.Reveal())), sha256.Sum256([]byte(other.Reveal()))
	return subtle.ConstantTimeCompare(left[:], right[:]) == 1
}

// String は、値を出さない。
func (s Secret) String() string { return masked }

// GoString は、値を出さない。
func (s Secret) GoString() string { return masked }

// Format は、どの書式でも値を出さない。
func (s Secret) Format(state fmt.State, _ rune) { _, _ = io.WriteString(state, masked) }

// MarshalText は、値を出さない。
func (s Secret) MarshalText() ([]byte, error) { return []byte(masked), nil }

// MarshalJSON は、値を出さない。
func (s Secret) MarshalJSON() ([]byte, error) { return []byte(`"` + masked + `"`), nil }

// WriteKey は、比較のためなら panic する。書き忘れの確認では、値があることだけを確かめる。
func (s Secret) WriteKey(key *Key) {
	if !key.checking {
		panic("秘密を含む値は、まとめて比較できません")
	}
	s.Reveal()
}

// NonEmpty は、空の文字列と、UTF-8 でない文字列を拒否する。
func NonEmpty(text string) string {
	if text == "" {
		return "空の文字列です"
	}
	if !utf8.ValidString(text) {
		return "UTF-8 の文字列ではありません"
	}
	return ""
}

func isAlphanumeric(c byte) bool {
	return 'A' <= c && c <= 'Z' || 'a' <= c && c <= 'z' || '0' <= c && c <= '9'
}

func isASCII(c byte) bool      { return 0x20 <= c && c <= 0x7e }
func isBase64URL(c byte) bool  { return isAlphanumeric(c) || c == '-' || c == '_' }
func isUnreserved(c byte) bool { return isBase64URL(c) || c == '.' || c == '~' }

func consistsOf(name, text string, allowed func(c byte) bool) string {
	for i := range len(text) {
		if !allowed(text[i]) {
			return "文字集合 " + name + " に含まれない文字があります"
		}
	}
	return ""
}

// ASCII は、表示できる ASCII の文字だけを許す。
func ASCII(text string) string { return consistsOf("ascii", text, isASCII) }

// Base64URL は、パディングなしの base64url の文字だけを許す。
func Base64URL(text string) string { return consistsOf("base64url", text, isBase64URL) }

// Unreserved は、RFC 3986 の unreserved の文字だけを許す。
func Unreserved(text string) string { return consistsOf("unreserved", text, isUnreserved) }

func isText(c rune) bool {
	return 0x20 <= c && c <= 0x7e || 0xa0 <= c && c <= 0x2027 || 0x202f <= c && c <= 0x2065 || 0x206a <= c && c <= 0xd7ff ||
		0xe000 <= c && c <= 0xfdcf || 0xfdf0 <= c && c <= 0xfffd || 0x10000 <= c && c&0xffff <= 0xfffd
}

func isMultilineText(c rune) bool { return c == '\n' || isText(c) }

func isBlank(c rune) bool {
	return '\t' <= c && c <= '\r' || c == ' ' || c == 0x85 || c == 0xa0 || c == 0xad || c == 0x34f || c == 0x61c ||
		0x115f <= c && c <= 0x1160 || c == 0x1680 || 0x17b4 <= c && c <= 0x17b5 || 0x180b <= c && c <= 0x180f ||
		0x2000 <= c && c <= 0x200f || 0x2028 <= c && c <= 0x202f || 0x205f <= c && c <= 0x206f || c == 0x2800 ||
		c == 0x3000 || c == 0x3164 || 0xfe00 <= c && c <= 0xfe0f || c == 0xfeff || c == 0xffa0 ||
		0xfff0 <= c && c <= 0xfff8 || 0x13441 <= c && c <= 0x13442 || 0x1bca0 <= c && c <= 0x1bca3 ||
		0x1d173 <= c && c <= 0x1d17a || 0xe0000 <= c && c <= 0xe0fff
}

func consistsOfRunes(name, text string, allowed func(c rune) bool) string {
	if !utf8.ValidString(text) || strings.ContainsFunc(text, func(c rune) bool { return !allowed(c) }) {
		return "文字集合 " + name + " に含まれない文字があります"
	}
	return ""
}

func UnicodeText(text string) string { return consistsOfRunes("text", text, isText) }

func MultilineText(text string) string {
	return consistsOfRunes("multilineText", text, isMultilineText)
}

func NotBlank(text string) string {
	if !strings.ContainsFunc(text, func(c rune) bool { return !isBlank(c) }) {
		return "空か、空白や表示されない文字だけの文字列です"
	}
	return ""
}

func numberOf(text string) (int64, bool) {
	number := int64(0)
	for i := range len(text) {
		if text[i] < '0' || text[i] > '9' {
			return 0, false
		}
		number = number*10 + int64(text[i]-'0')
	}
	return number, true
}

func daysIn(year, month int64) int64 {
	switch {
	case month == 2 && year%4 == 0 && (year%100 != 0 || year%400 == 0):
		return 29
	case month == 2:
		return 28
	case month == 4 || month == 6 || month == 9 || month == 11:
		return 30
	default:
		return 31
	}
}

func isBirthdate(text string) bool {
	if len(text) == 4 {
		year, ok := numberOf(text)
		return ok && year >= 1
	}
	if len(text) != 10 || text[4] != '-' || text[7] != '-' {
		return false
	}
	year, yearOK := numberOf(text[:4])
	month, monthOK := numberOf(text[5:7])
	day, dayOK := numberOf(text[8:])
	return yearOK && monthOK && dayOK && 1 <= month && month <= 12 && 1 <= day && day <= daysIn(year, month)
}

func isE164(text string) bool {
	if len(text) < 3 || len(text) > 16 || text[0] != '+' || text[1] == '0' {
		return false
	}
	_, ok := numberOf(text[1:])
	return ok
}

func BirthdateFormat(text string) string {
	if !isBirthdate(text) {
		return "書式 birthdate に合いません"
	}
	return ""
}

func E164Format(text string) string {
	if !isE164(text) {
		return "書式 e164 に合いません"
	}
	return ""
}

// MinLength は、長さの下限を決める。
func MinLength(limit int) Rule[string] {
	return func(text string) string {
		if utf8.RuneCountInString(text) < limit {
			return fmt.Sprintf("長さが下限 %d 未満です", limit)
		}
		return ""
	}
}

// MaxLength は、長さの上限を決める。
func MaxLength(limit int) Rule[string] {
	return func(text string) string {
		if utf8.RuneCountInString(text) > limit {
			return fmt.Sprintf("長さが上限 %d を超えています", limit)
		}
		return ""
	}
}

var uriPattern = regexp.MustCompile(`^([A-Za-z][A-Za-z0-9+\-.]*):(?:[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=]|%[0-9A-Fa-f]{2})*$`)

// URI は、スキームを持つ URI だけを許す。
func URI(text string) string {
	if !uriPattern.MatchString(text) {
		return "スキームを持つ URI ではありません"
	}
	return ""
}

// Schemes は、URI のスキームを限定する。
func Schemes(allowed ...string) Rule[string] {
	return func(text string) string {
		scheme, _, _ := strings.Cut(text, ":")
		if !slices.Contains(allowed, strings.ToLower(scheme)) {
			return "スキーム " + scheme + " は許可されていません"
		}
		return ""
	}
}

// Bytes は、変更できないバイト列である。
type Bytes struct {
	s     string
	valid bool
}

// ParseBytes は、制約に反するバイト列をエラーにする。input は写しを取るので、後から変更しても影響しない。
func ParseBytes(typeName string, input []byte, rules ...Rule[[]byte]) (Bytes, error) {
	if err := parse(typeName, input, rules); err != nil {
		return Bytes{}, err
	}
	return Bytes{s: string(input), valid: true}, nil
}

// Bytes は、バイト列の写しを返す。
func (b Bytes) Bytes() []byte {
	if !b.valid {
		panic(unset("バイト列"))
	}
	return []byte(b.s)
}

// WriteKey は、比較に使う表現を書き出す。
func (b Bytes) WriteKey(key *Key) { key.text(string(b.Bytes())) }

// ByteLength は、バイト列の長さを決める。
func ByteLength(length int) Rule[[]byte] {
	return func(input []byte) string {
		if len(input) != length {
			return fmt.Sprintf("長さが %d バイトではありません", length)
		}
		return ""
	}
}

// ParseSeconds は、制約に反する秒数をエラーにする。
func ParseSeconds(typeName string, seconds int64, rules ...Rule[int64]) (Int, error) {
	if err := parse(typeName, seconds, rules); err != nil {
		return Int{}, err
	}
	return ParseInt(seconds)
}

// MinSeconds は、秒数の下限を決める。
func MinSeconds(limit int64) Rule[int64] {
	return func(seconds int64) string {
		if seconds < limit {
			return fmt.Sprintf("下限 %d 秒未満です", limit)
		}
		return ""
	}
}

// MaxSeconds は、秒数の上限を決める。
func MaxSeconds(limit int64) Rule[int64] {
	return func(seconds int64) string {
		if seconds > limit {
			return fmt.Sprintf("上限 %d 秒を超えています", limit)
		}
		return ""
	}
}

type presence uint8

const (
	present presence = iota + 1
	absent
)

// Option は、値があるか、無いかを表す。
type Option[T any] struct {
	value T
	state presence
}

// Some は、値があることを表す。
func Some[T any](item T) Option[T] { return Option[T]{value: item, state: present} }

// None は、値が無いことを表す。
func None[T any]() Option[T] { return Option[T]{state: absent} }

// Get は、値と、値があるかを返す。
func (o Option[T]) Get() (T, bool) {
	if o.state != present && o.state != absent {
		panic(unset("Option"))
	}
	return o.value, o.state == present
}

// IsSome は、値があるか判定する。
func (o Option[T]) IsSome() bool {
	_, ok := o.Get()
	return ok
}

// WriteKey は、比較に使う表現を書き出す。
func (o Option[T]) WriteKey(key *Key) {
	item, ok := o.Get()
	key.item(ok)
	if ok {
		key.item(item)
	}
}

// MapOption は、値があれば変換する。
func MapOption[T, U any](option Option[T], convert func(T) U) Option[U] {
	if item, ok := option.Get(); ok {
		return Some(convert(item))
	}
	return None[U]()
}

// Result は、成功か失敗のどちらかを表す。
type Result[T, E any] struct {
	value   T
	failure E
	state   presence
}

// Ok は成功を表す。
func Ok[E, T any](item T) Result[T, E] { return Result[T, E]{value: item, state: present} }

// Err は失敗を表す。
func Err[T, E any](failure E) Result[T, E] { return Result[T, E]{failure: failure, state: absent} }

// Get は、成功したときの値と、失敗の理由と、成功したかを返す。成功なら失敗の理由は、失敗なら値は、ゼロ値である。
func (r Result[T, E]) Get() (T, E, bool) {
	if r.state != present && r.state != absent {
		panic(unset("Result"))
	}
	return r.value, r.failure, r.state == present
}

// IsOk は、成功したか判定する。
func (r Result[T, E]) IsOk() bool {
	_, _, ok := r.Get()
	return ok
}

// WriteKey は、比較に使う表現を書き出す。
func (r Result[T, E]) WriteKey(key *Key) {
	item, failure, ok := r.Get()
	key.item(ok)
	if ok {
		key.item(item)
	} else {
		key.item(failure)
	}
}

// table は、加えた順を保つ表である。作り終えてから共有し、共有した後は変更しない。
type table[T any] struct {
	keys  []string
	items map[string]T
}

func newTable[T any](capacity int) *table[T] {
	return &table[T]{keys: make([]string, 0, capacity), items: make(map[string]T, capacity)}
}

func (t *table[T]) put(key string, item T) {
	if _, found := t.items[key]; !found {
		t.keys = append(t.keys, key)
	}
	t.items[key] = item
}

func (t *table[T]) putAll(other *table[T]) {
	for _, key := range other.keys {
		t.put(key, other.items[key])
	}
}

// NotLoaded は、一部だけを読み込んだ集合か Map で、まだ読み込んでいない要素を参照したことを表す。
type NotLoaded struct {
	// Table は、読み込み元の名前である。
	Table string
	// Key は、参照した要素か Map のキーである。Whole が true なら、全体を参照したので、使わない。
	Key   any
	Whole bool
}

// Error は、要素の値を含まない。
func (e *NotLoaded) Error() string {
	return "状態変数 " + e.Table + " の、読み込んでいない要素を参照しました"
}

// Attempt は、run が読み込んでいない要素を参照したら、run を打ち切って、参照した要素を返す。ほかの panic は止めない。
// 一部だけを読み込んだ値を渡した run は、必ずこの関数を通して呼び出す。
func Attempt(run func()) (missing *NotLoaded) {
	defer func() {
		switch reason := recover().(type) {
		case nil:
		case *NotLoaded:
			missing = reason
		default:
			panic(reason)
		}
	}()
	run()
	return nil
}

// rest は、読み込んでいない残りである。absent は、無いと分かっている要素を持つ。
type rest[T any] struct {
	table  string
	absent *table[T]
}

// check は、残りにあるかもしれない要素なら panic する。
func (r *rest[T]) check(key string, item T) {
	if r == nil {
		return
	}
	if _, known := r.absent.items[key]; !known {
		panic(&NotLoaded{Table: r.table, Key: item})
	}
}

func (r *rest[T]) checkWhole() {
	if r != nil {
		panic(&NotLoaded{Table: r.table, Whole: true})
	}
}

// Known は、一部だけを読み込んだ集合か Map から、分かっていることを取り出したものである。
type Known[P, A any] struct {
	// Present は、読み込んだか加えたものである。
	Present []P
	// Absent は、無いと分かっているか、除いたものである。
	Absent []A
	// Table は、残りがある表の名前である。残りが無ければ空である。
	Table string
}

func knownOf[P, A any](items *table[P], rest *rest[A]) Known[P, A] {
	known := Known[P, A]{Present: items.list()}
	if rest != nil {
		known.Table, known.Absent = rest.table, rest.absent.list()
	}
	return known
}

func (t *table[T]) list() []T {
	items := make([]T, len(t.keys))
	for i, key := range t.keys {
		items[i] = t.items[key]
	}
	return items
}

func (t *table[T]) without(other *table[T]) *table[T] {
	found := newTable[T](len(t.keys))
	for _, key := range t.keys {
		if _, excluded := other.items[key]; !excluded {
			found.put(key, t.items[key])
		}
	}
	return found
}

// Set は、変更できない集合である。要素を構造の等しさで比べ、加えた順に列挙する。
type Set[T any] struct {
	table *table[T]
	rest  *rest[T]
}

// SetOf は、要素から集合を作る。等しい要素は1つにまとめる。
func SetOf[T any](items ...T) Set[T] {
	found := newTable[T](len(items))
	for _, item := range items {
		found.put(keyOf(item), item)
	}
	return Set[T]{table: found}
}

// PartialSet は、一部だけを読み込んだ集合を作る。absent は、無いと分かっている要素である。
// どちらにも無い要素か、全体を参照すると、*NotLoaded の値で panic する。無いとは答えない。
func PartialSet[T any](name string, present, absent []T) Set[T] {
	return Set[T]{table: SetOf(present...).table, rest: &rest[T]{table: name, absent: SetOf(absent...).table}}
}

// Known は、分かっている要素を返す。
func (s Set[T]) Known() Known[T, T] { return knownOf(s.loaded(), s.rest) }

func (s Set[T]) loaded() *table[T] {
	if s.table == nil {
		panic(unset("Set"))
	}
	return s.table
}

func (s Set[T]) entries() *table[T] {
	loaded := s.loaded()
	s.rest.checkWhole()
	return loaded
}

// Len は、要素の数を返す。
func (s Set[T]) Len() int { return len(s.entries().keys) }

// Size は、要素の数を、規則で使う整数で返す。
func (s Set[T]) Size() Int { return IntOf(int64(s.Len())) }

// All は、要素を列挙する。
func (s Set[T]) All() iter.Seq[T] {
	entries := s.entries()
	return func(yield func(T) bool) {
		for _, key := range entries.keys {
			if !yield(entries.items[key]) {
				return
			}
		}
	}
}

// Has は、要素を含むか判定する。
func (s Set[T]) Has(item T) bool {
	key := keyOf(item)
	_, found := s.loaded().items[key]
	if !found {
		s.rest.check(key, item)
	}
	return found
}

// Union は和集合を返す。
func (s Set[T]) Union(other Set[T]) Set[T] {
	added := other.entries()
	found := newTable[T](len(s.loaded().keys) + len(added.keys))
	found.putAll(s.loaded())
	found.putAll(added)
	if s.rest == nil {
		return Set[T]{table: found}
	}
	return Set[T]{table: found, rest: &rest[T]{table: s.rest.table, absent: s.rest.absent.without(added)}}
}

// Exclude は、other の要素を除いた集合を返す。
func (s Set[T]) Exclude(other Set[T]) Set[T] {
	removed := other.entries()
	found := s.loaded().without(removed)
	if s.rest == nil {
		return Set[T]{table: found}
	}
	absent := newTable[T](len(s.rest.absent.keys) + len(removed.keys))
	absent.putAll(s.rest.absent)
	absent.putAll(removed)
	return Set[T]{table: found, rest: &rest[T]{table: s.rest.table, absent: absent}}
}

// Filter は、条件を満たす要素の集合を返す。
func (s Set[T]) Filter(accepts func(T) bool) Set[T] {
	found := newTable[T](s.Len())
	for _, key := range s.entries().keys {
		if item := s.table.items[key]; accepts(item) {
			found.put(key, item)
		}
	}
	return Set[T]{table: found}
}

// Exists は、条件を満たす要素があるか判定する。
func (s Set[T]) Exists(accepts func(T) bool) bool {
	for item := range s.All() {
		if accepts(item) {
			return true
		}
	}
	return false
}

// ForAll は、すべての要素が条件を満たすか判定する。
func (s Set[T]) ForAll(accepts func(T) bool) bool {
	for item := range s.All() {
		if !accepts(item) {
			return false
		}
	}
	return true
}

// WriteKey は、比較に使う表現を書き出す。要素の順に依存しない。
func (s Set[T]) WriteKey(key *Key) {
	if key.checking {
		for _, item := range s.loaded().list() {
			key.item(item)
		}
		return
	}
	key.count(s.Len())
	for _, element := range slices.Sorted(slices.Values(s.entries().keys)) {
		key.text(element)
	}
}

// MapSet は、要素を変換した集合を返す。
func MapSet[T, U any](set Set[T], convert func(T) U) Set[U] {
	found := newTable[U](set.Len())
	for item := range set.All() {
		converted := convert(item)
		found.put(keyOf(converted), converted)
	}
	return Set[U]{table: found}
}

// FoldSet は、要素を加えた順に畳み込む。
func FoldSet[A, T any](set Set[T], init A, step func(A, T) A) A {
	result := init
	for item := range set.All() {
		result = step(result, item)
	}
	return result
}

// Entry は、Map のキーと値の組である。
type Entry[K, V any] struct {
	Key   K
	Value V
}

// EntryOf は、キーと値の組を作る。
func EntryOf[K, V any](key K, item V) Entry[K, V] { return Entry[K, V]{Key: key, Value: item} }

// Map は、変更できない対応表である。キーを構造の等しさで比べ、加えた順に列挙する。
type Map[K, V any] struct {
	table *table[Entry[K, V]]
	rest  *rest[K]
}

// MapOf は、キーと値の組から Map を作る。キーが重複すれば panic する。
func MapOf[K, V any](entries ...Entry[K, V]) Map[K, V] {
	found := newTable[Entry[K, V]](len(entries))
	for _, entry := range entries {
		key := keyOf(entry.Key)
		if _, duplicated := found.items[key]; duplicated {
			panic(fmt.Sprintf("Map のキーが重複しています: %v", entry.Key))
		}
		found.put(key, entry)
	}
	return Map[K, V]{table: found}
}

// MapBy は、集合の要素をキーとし、要素ごとに計算した値を持つ Map を返す。
func MapBy[K, V any](keys Set[K], valueOf func(K) V) Map[K, V] {
	found := newTable[Entry[K, V]](keys.Len())
	for _, key := range keys.entries().keys {
		item := keys.table.items[key]
		found.put(key, EntryOf(item, valueOf(item)))
	}
	return Map[K, V]{table: found}
}

// PartialMap は、一部だけを読み込んだ Map を作る。absent は、無いと分かっているキーである。
// どちらにも無いキーか、全体を参照すると、*NotLoaded の値で panic する。無いとは答えない。
func PartialMap[K, V any](name string, present []Entry[K, V], absent []K) Map[K, V] {
	return Map[K, V]{table: MapOf(present...).table, rest: &rest[K]{table: name, absent: SetOf(absent...).table}}
}

// Known は、分かっているキーと値を返す。
func (m Map[K, V]) Known() Known[Entry[K, V], K] { return knownOf(m.loaded(), m.rest) }

func (m Map[K, V]) loaded() *table[Entry[K, V]] {
	if m.table == nil {
		panic(unset("Map"))
	}
	return m.table
}

func (m Map[K, V]) entries() *table[Entry[K, V]] {
	loaded := m.loaded()
	m.rest.checkWhole()
	return loaded
}

func (m Map[K, V]) find(key K) (Entry[K, V], bool) {
	name := keyOf(key)
	entry, found := m.loaded().items[name]
	if !found {
		m.rest.check(name, key)
	}
	return entry, found
}

// Len は、キーの数を返す。
func (m Map[K, V]) Len() int { return len(m.entries().keys) }

// All は、キーと値を列挙する。
func (m Map[K, V]) All() iter.Seq2[K, V] {
	entries := m.entries()
	return func(yield func(K, V) bool) {
		for _, key := range entries.keys {
			if entry := entries.items[key]; !yield(entry.Key, entry.Value) {
				return
			}
		}
	}
}

// Has は、キーがあるか判定する。
func (m Map[K, V]) Has(key K) bool {
	_, found := m.find(key)
	return found
}

// Get は、キーに対応する値を返す。キーが無ければ panic する。
func (m Map[K, V]) Get(key K) V {
	entry, found := m.find(key)
	if !found {
		panic(fmt.Sprintf("Map にキーがありません: %v", key))
	}
	return entry.Value
}

// Put は、キーに値を対応させた Map を返す。元の Map は変わらない。
func (m Map[K, V]) Put(key K, item V) Map[K, V] {
	found := newTable[Entry[K, V]](len(m.loaded().keys) + 1)
	found.putAll(m.loaded())
	name := keyOf(key)
	found.put(name, EntryOf(key, item))
	if m.rest == nil {
		return Map[K, V]{table: found}
	}
	written := newTable[K](1)
	written.put(name, key)
	return Map[K, V]{table: found, rest: &rest[K]{table: m.rest.table, absent: m.rest.absent.without(written)}}
}

// Keys は、キーの集合を返す。
func (m Map[K, V]) Keys() Set[K] {
	found := newTable[K](len(m.loaded().keys))
	for _, key := range m.loaded().keys {
		found.put(key, m.table.items[key].Key)
	}
	return Set[K]{table: found, rest: m.rest}
}

// WriteKey は、比較に使う表現を書き出す。キーの順に依存しない。
func (m Map[K, V]) WriteKey(key *Key) {
	if key.checking {
		for _, entry := range m.loaded().list() {
			key.Fields(entry.Key, entry.Value)
		}
		return
	}
	key.count(m.Len())
	for _, name := range slices.Sorted(slices.Values(m.entries().keys)) {
		key.text(name)
		key.item(m.table.items[name].Value)
	}
}

// List は、変更できない列である。
type List[T any] struct {
	items []T
	valid bool
}

// ListOf は、要素から列を作る。items は写しを取るので、後から変更しても影響しない。
func ListOf[T any](items ...T) List[T] { return List[T]{items: slices.Clone(items), valid: true} }

func (l List[T]) entries() []T {
	if !l.valid {
		panic(unset("List"))
	}
	return l.items
}

// Len は、要素の数を返す。
func (l List[T]) Len() int { return len(l.entries()) }

// All は、要素を先頭から列挙する。
func (l List[T]) All() iter.Seq[T] { return slices.Values(l.entries()) }

func (l List[T]) Filter(accepts func(T) bool) List[T] {
	kept := []T{}
	for _, item := range l.entries() {
		if accepts(item) {
			kept = append(kept, item)
		}
	}
	return ListOf(kept...)
}

// WriteKey は、比較に使う表現を書き出す。
func (l List[T]) WriteKey(key *Key) {
	key.count(l.Len())
	for item := range l.All() {
		key.item(item)
	}
}

// FoldList は、要素を先頭から畳み込む。
func FoldList[A, T any](list List[T], init A, step func(A, T) A) A {
	result := init
	for item := range list.All() {
		result = step(result, item)
	}
	return result
}

// Split は、文字列を区切る。空の文字列は、空の列にする。区切った要素が into の型の制約を満たすかは確かめない。
func Split[T any](text Text, separator string, into func(Text) T) List[T] {
	if text.String() == "" {
		return ListOf[T]()
	}
	parts := strings.Split(text.String(), separator)
	items := make([]T, len(parts))
	for i, part := range parts {
		items[i] = into(Text{s: part, valid: true})
	}
	return ListOf(items...)
}

func Join[T, R any](list List[T], separator string, text func(T) Text, into func(Text) R) R {
	parts := make([]string, 0, list.Len())
	for item := range list.All() {
		parts = append(parts, text(item).String())
	}
	return into(Text{s: strings.Join(parts, separator), valid: true})
}
