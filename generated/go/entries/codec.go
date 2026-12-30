package entries

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"unicode/utf16"
	"unicode/utf8"

	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

// Codec は、値と、保存する JSON の文字列とを変換する。
//
// 文字列は、TypeScript の生成物が書くものと1文字も違わない。キーを文字列で引くので、違えば、ほかの言語が書いた値を見落とす。
// TypeScript の JSON.stringify に合わせ、HTML のための置き換えはせず、集合の要素と Map のキーは UTF-16 の順に並べる。
type Codec[T any] struct {
	encode func(text []byte, item T) []byte
	decode func(raw json.RawMessage) (T, error)
}

// DecodeError は、保存した値を読めないことを表す。エラーは値を含まない。
type DecodeError struct {
	Reason string
}

func (e *DecodeError) Error() string { return "保存した値を読めません: " + e.Reason }

func malformed(format string, arguments ...any) error {
	return &DecodeError{Reason: fmt.Sprintf(format, arguments...)}
}

// Encode は、値を JSON の文字列にする。
func (c Codec[T]) Encode(item T) string { return string(c.encode(nil, item)) }

// Decode は、JSON の文字列を、制約を確かめながら値にする。
func (c Codec[T]) Decode(stored string) (T, error) {
	var zero T
	if !utf8.ValidString(stored) || !json.Valid([]byte(stored)) {
		return zero, malformed("JSON ではありません")
	}
	return c.decode(json.RawMessage(stored))
}

const hexDigits = "0123456789abcdef"

// encoding/json は U+2028 と U+2029 を置き換えるので、使わない
func appendString(text []byte, item string) []byte {
	text = append(text, '"')
	for i := range len(item) {
		switch c := item[i]; c {
		case '"', '\\':
			text = append(text, '\\', c)
		case '\b':
			text = append(text, `\b`...)
		case '\f':
			text = append(text, `\f`...)
		case '\n':
			text = append(text, `\n`...)
		case '\r':
			text = append(text, `\r`...)
		case '\t':
			text = append(text, `\t`...)
		default:
			if c < 0x20 {
				text = append(text, `\u00`...)
				text = append(text, hexDigits[c>>4], hexDigits[c&0xf])
			} else {
				text = append(text, c)
			}
		}
	}
	return append(text, '"')
}

func parseString(raw json.RawMessage) (string, error) {
	var parsed *string
	if err := json.Unmarshal(raw, &parsed); err != nil || parsed == nil {
		return "", malformed("文字列ではありません")
	}
	// encoding/json は、対にならないサロゲートを U+FFFD に変える。別の文字列として読まずに、拒否する
	const replacement = "\uFFFD"
	if strings.Count(*parsed, replacement) != strings.Count(string(raw), replacement) {
		return "", malformed("UTF-8 で表せない文字列です")
	}
	return *parsed, nil
}

func parseList(raw json.RawMessage) ([]json.RawMessage, error) {
	var items []json.RawMessage
	if err := json.Unmarshal(raw, &items); err != nil || items == nil {
		return nil, malformed("列ではありません")
	}
	return items, nil
}

func parseInt(raw json.RawMessage) (int64, error) {
	n, err := strconv.ParseInt(string(raw), 10, 64)
	if err != nil {
		return 0, malformed("整数ではありません")
	}
	return n, nil
}

func converted[T any](item T, err error) (T, error) {
	if err != nil {
		var zero T
		return zero, fmt.Errorf("保存した値を読めません: %w", err)
	}
	return item, nil
}

// Int は、整数の変換である。
var Int = Codec[value.Int]{
	encode: func(text []byte, item value.Int) []byte { return strconv.AppendInt(text, item.Int64(), 10) },
	decode: func(raw json.RawMessage) (value.Int, error) {
		n, err := parseInt(raw)
		if err != nil {
			return value.Int{}, err
		}
		return converted(value.ParseInt(n))
	},
}

// Bool は、真偽の変換である。
var Bool = Codec[bool]{
	encode: strconv.AppendBool,
	decode: func(raw json.RawMessage) (bool, error) {
		switch string(raw) {
		case "true":
			return true, nil
		case "false":
			return false, nil
		default:
			return false, malformed("真偽値ではありません")
		}
	},
}

// Text は、文字列の型と列挙の変換である。
func Text[T any](parse func(string) (T, error), textOf func(T) string) Codec[T] {
	return Codec[T]{
		encode: func(text []byte, item T) []byte { return appendString(text, textOf(item)) },
		decode: func(raw json.RawMessage) (T, error) {
			text, err := parseString(raw)
			if err != nil {
				var zero T
				return zero, err
			}
			return converted(parse(text))
		},
	}
}

// Duration は、期間の型の変換である。
func Duration[T any](parse func(int64) (T, error), secondsOf func(T) value.Int) Codec[T] {
	return Codec[T]{
		encode: func(text []byte, item T) []byte { return Int.encode(text, secondsOf(item)) },
		decode: func(raw json.RawMessage) (T, error) {
			n, err := parseInt(raw)
			if err != nil {
				var zero T
				return zero, err
			}
			return converted(parse(n))
		},
	}
}

// Option は、値があれば1要素の列、無ければ空の列にする。
func Option[T any](inner Codec[T]) Codec[value.Option[T]] {
	return Codec[value.Option[T]]{
		encode: func(text []byte, option value.Option[T]) []byte {
			text = append(text, '[')
			if item, ok := option.Get(); ok {
				text = inner.encode(text, item)
			}
			return append(text, ']')
		},
		decode: func(raw json.RawMessage) (value.Option[T], error) {
			items, err := parseList(raw)
			if err != nil {
				return value.Option[T]{}, err
			}
			switch len(items) {
			case 0:
				return value.None[T](), nil
			case 1:
				item, err := inner.decode(items[0])
				if err != nil {
					return value.Option[T]{}, err
				}
				return value.Some(item), nil
			default:
				return value.Option[T]{}, malformed("Option の値が2つ以上あります")
			}
		},
	}
}

// compareUTF16 は、JavaScript の sort と同じ順を決める。UTF-8 のバイトの順とは、U+10000 以上の文字で異なる。
func compareUTF16(left, right string) int {
	for left != "" && right != "" {
		a, sizeA := utf8.DecodeRuneInString(left)
		b, sizeB := utf8.DecodeRuneInString(right)
		if a != b {
			return slices.Compare(utf16.Encode([]rune{a}), utf16.Encode([]rune{b}))
		}
		left, right = left[sizeA:], right[sizeB:]
	}
	return strings.Compare(left, right)
}

func appendSorted(text []byte, items []string) []byte {
	slices.SortFunc(items, compareUTF16)
	text = append(text, '[')
	text = append(text, strings.Join(items, ",")...)
	return append(text, ']')
}

// Set は、要素の列にする。
func Set[T any](element Codec[T]) Codec[value.Set[T]] {
	return Codec[value.Set[T]]{
		encode: func(text []byte, set value.Set[T]) []byte {
			items := make([]string, 0, set.Len())
			for item := range set.All() {
				items = append(items, element.Encode(item))
			}
			return appendSorted(text, items)
		},
		decode: func(raw json.RawMessage) (value.Set[T], error) {
			list, err := parseList(raw)
			if err != nil {
				return value.Set[T]{}, err
			}
			items := make([]T, len(list))
			for i, stored := range list {
				if items[i], err = element.decode(stored); err != nil {
					return value.Set[T]{}, err
				}
			}
			set := value.SetOf(items...)
			if set.Len() != len(items) {
				return value.Set[T]{}, malformed("集合の要素が重複しています")
			}
			return set, nil
		},
	}
}

// Map は、キーと値の組の列にする。
func Map[K, V any](key Codec[K], item Codec[V]) Codec[value.Map[K, V]] {
	return Codec[value.Map[K, V]]{
		encode: func(text []byte, entries value.Map[K, V]) []byte {
			items := make([]string, 0, entries.Len())
			for k, v := range entries.All() {
				pair := append(key.encode([]byte{'['}, k), ',')
				items = append(items, string(append(item.encode(pair, v), ']')))
			}
			return appendSorted(text, items)
		},
		decode: func(raw json.RawMessage) (value.Map[K, V], error) {
			var zero value.Map[K, V]
			list, err := parseList(raw)
			if err != nil {
				return zero, err
			}
			keys := make([]K, len(list))
			entries := make([]value.Entry[K, V], len(list))
			for i, stored := range list {
				pair, err := parseList(stored)
				if err != nil {
					return zero, err
				}
				if len(pair) != 2 {
					return zero, malformed("キーと値の組ではありません")
				}
				if keys[i], err = key.decode(pair[0]); err != nil {
					return zero, err
				}
				decoded, err := item.decode(pair[1])
				if err != nil {
					return zero, err
				}
				entries[i] = value.EntryOf(keys[i], decoded)
			}
			if value.SetOf(keys...).Len() != len(keys) {
				return zero, malformed("Map のキーが重複しています")
			}
			return value.MapOf(entries...), nil
		},
	}
}

// RecordField は、レコードの1つのフィールドの変換である。
type RecordField[R any] struct {
	name   string
	encode func(text []byte, record *R) []byte
	decode func(raw json.RawMessage, record *R) error
}

// Field は、at が指すフィールドを変換する。
func Field[R, T any](name string, field Codec[T], at func(*R) *T) RecordField[R] {
	return RecordField[R]{
		name:   name,
		encode: func(text []byte, record *R) []byte { return field.encode(text, *at(record)) },
		decode: func(raw json.RawMessage, record *R) (err error) {
			*at(record), err = field.decode(raw)
			return err
		},
	}
}

// Record は、フィールドを宣言の順に並べたオブジェクトにする。読むときは順を問わない。
func Record[R any](fields ...RecordField[R]) Codec[R] {
	return Codec[R]{
		encode: func(text []byte, record R) []byte {
			text = append(text, '{')
			for i, field := range fields {
				if i > 0 {
					text = append(text, ',')
				}
				text = append(appendString(text, field.name), ':')
				text = field.encode(text, &record)
			}
			return append(text, '}')
		},
		decode: func(raw json.RawMessage) (R, error) {
			var record, zero R
			stored, err := parseObject(raw)
			if err != nil {
				return zero, err
			}
			if len(stored) > len(fields) {
				return zero, malformed("宣言していないフィールドがあります")
			}
			for _, field := range fields {
				item, found := stored[field.name]
				if !found {
					return zero, malformed("フィールド %s がありません", field.name)
				}
				if err := field.decode(item, &record); err != nil {
					return zero, err
				}
			}
			return record, nil
		},
	}
}

// 構造体や map への復号は、名前の大文字と小文字の違いや、重複したフィールドを見逃す
func parseObject(raw json.RawMessage) (map[string]json.RawMessage, error) {
	broken := malformed("レコードではありません")
	decoder := json.NewDecoder(bytes.NewReader(raw))
	if first, err := decoder.Token(); err != nil || first != json.Delim('{') {
		return nil, broken
	}
	fields := map[string]json.RawMessage{}
	for decoder.More() {
		token, err := decoder.Token()
		name, isName := token.(string)
		if err != nil || !isName {
			return nil, broken
		}
		if _, duplicated := fields[name]; duplicated {
			return nil, malformed("フィールドが重複しています")
		}
		var item json.RawMessage
		if err := decoder.Decode(&item); err != nil {
			return nil, broken
		}
		fields[name] = item
	}
	return fields, nil
}

// SumVariant は、直和の1つの構成子の変換である。
type SumVariant[S any] struct {
	name   string
	encode func(text []byte, item S) ([]byte, bool)
	decode func(payload []json.RawMessage) (S, error)
}

// Bare は、値を持たない構成子を変換する。
func Bare[S any](name string, variant S) SumVariant[S] {
	return SumVariant[S]{
		name: name,
		encode: func(text []byte, item S) ([]byte, bool) {
			if any(item) != any(variant) {
				return text, false
			}
			return text, true
		},
		decode: func(payload []json.RawMessage) (S, error) {
			if len(payload) != 0 {
				var zero S
				return zero, malformed("構成子 %s は値を持ちません", name)
			}
			return variant, nil
		},
	}
}

// Variant は、値を持つ構成子 V を変換する。
func Variant[S, V, P any](name string, payload Codec[P], payloadOf func(V) P, variantOf func(P) S) SumVariant[S] {
	return SumVariant[S]{
		name: name,
		encode: func(text []byte, item S) ([]byte, bool) {
			variant, matched := any(item).(V)
			if !matched {
				return text, false
			}
			return payload.encode(append(text, ','), payloadOf(variant)), true
		},
		decode: func(stored []json.RawMessage) (S, error) {
			var zero S
			if len(stored) != 1 {
				return zero, malformed("構成子 %s は値を1つ持ちます", name)
			}
			item, err := payload.decode(stored[0])
			if err != nil {
				return zero, err
			}
			return variantOf(item), nil
		},
	}
}

// Sum は、構成子の名前と、あれば値を並べた列にする。
func Sum[S any](variants ...SumVariant[S]) Codec[S] {
	return Codec[S]{
		encode: func(text []byte, item S) []byte {
			for _, variant := range variants {
				if encoded, matched := variant.encode(appendString(append(text, '['), variant.name), item); matched {
					return append(encoded, ']')
				}
			}
			panic(value.Unexpected(item))
		},
		decode: func(raw json.RawMessage) (S, error) {
			var zero S
			stored, err := parseList(raw)
			if err != nil {
				return zero, err
			}
			if len(stored) == 0 {
				return zero, malformed("構成子の名前がありません")
			}
			name, err := parseString(stored[0])
			if err != nil {
				return zero, err
			}
			for _, variant := range variants {
				if variant.name == name {
					return variant.decode(stored[1:])
				}
			}
			return zero, malformed("宣言していない構成子です")
		},
	}
}

var errNotCanonical = errors.New("保存した値を読めません: キーの表記が、書くときの表記と違います")

// decodeKey は、表記まで一致するキーだけを受け付ける。違う表記のキーは、引いても見つからない。
func decodeKey[T any](c Codec[T], stored string) (T, error) {
	item, err := c.Decode(stored)
	if err != nil {
		return item, err
	}
	if c.Encode(item) != stored {
		var zero T
		return zero, errNotCanonical
	}
	return item, nil
}
