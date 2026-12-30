package op

import (
	"encoding/base64"
	"net/url"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/iwasa-kosui/saniwa/generated/go/session"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

// form は、パラメーターの読み取りである。重複と、読めない値を記録する。
// url.ParseQuery は、重複を1つにまとめやすく、";" を特別に扱い、UTF-8 でない値を通すので、使わない。
type form struct {
	values    map[string][]string
	malformed bool
}

// formDecode は、復号した結果が UTF-8 でなければ失敗する。
func formDecode(encoded string) (string, bool) {
	decoded, err := url.PathUnescape(strings.ReplaceAll(encoded, "+", " "))
	return decoded, err == nil && utf8.ValidString(decoded)
}

func parseForm(encoded string) *form {
	f := &form{values: map[string][]string{}}
	for _, part := range strings.Split(encoded, "&") {
		if part == "" {
			continue
		}
		rawName, rawValue, _ := strings.Cut(part, "=")
		name, nameOk := formDecode(rawName)
		item, itemOk := formDecode(rawValue)
		if !nameOk || !itemOk || len(f.values[name]) > 0 {
			f.malformed = true
		}
		if !nameOk {
			continue
		}
		if !itemOk {
			item = ""
		}
		f.values[name] = append(f.values[name], item)
	}
	return f
}

// raw は、値の無いパラメーターを、無いものとして扱う。重複したパラメーターは、どの値も使わない。
func (f *form) raw(name string) (string, bool) {
	found := f.values[name]
	if len(found) != 1 || found[0] == "" {
		return "", false
	}
	return found[0], true
}

// has は、値が無いか、重複していても、名前があれば true を返す。
func (f *form) has(name string) bool { return len(f.values[name]) > 0 }

func read[T any](f *form, name string, parse func(string) (T, error)) value.Option[T] {
	text, ok := f.raw(name)
	if !ok {
		return value.None[T]()
	}
	parsed, err := parse(text)
	if err != nil {
		f.malformed = true
		return value.None[T]()
	}
	return value.Some(parsed)
}

// readOrEmpty は、空文字列が「無い」を表す型を読む。
func readOrEmpty[T any](f *form, name string, parse func(string) (T, error)) T {
	if found, ok := read(f, name, parse).Get(); ok {
		return found
	}
	return value.Must(parse(""))
}

type clientInput struct {
	client      value.Option[session.ClientId]
	credentials session.ClientCredentials
}

var basicPattern = regexp.MustCompile(`^(?i:basic) +([A-Za-z0-9+/]+)={0,2}$`)

func unknownClient() clientInput {
	return clientInput{client: value.None[session.ClientId](), credentials: session.ClientCredentialsNoCredentials{}}
}

// basicClientOf は、RFC 6749 Section 2.3.1 のとおり、client_id と client_secret を form の符号化から戻す。
func basicClientOf(authorization string) clientInput {
	found := basicPattern.FindStringSubmatch(authorization)
	if found == nil {
		return unknownClient()
	}
	encoded := found[1]
	if len(encoded)%4 == 1 {
		// 最後の1文字だけでは、1バイトに足りない
		encoded = encoded[:len(encoded)-1]
	}
	decoded, err := base64.RawStdEncoding.DecodeString(encoded)
	rawID, rawSecret, colon := strings.Cut(latin1(string(decoded)), ":")
	if err != nil || !colon {
		return unknownClient()
	}
	idText, idOk := formDecode(rawID)
	secretText, secretOk := formDecode(rawSecret)
	id, idErr := session.ParseClientId(idText)
	secret, secretErr := session.ParseClientSecret(secretText)
	if !idOk || !secretOk || idErr != nil || secretErr != nil {
		return unknownClient()
	}
	return clientInput{client: value.Some(id), credentials: session.ClientCredentialsBasicCredentials{Value: secret}}
}

func clientOf(authorization string, given bool, f *form) clientInput {
	id := read(f, "client_id", session.ParseClientId)
	text, posted := f.raw("client_secret")
	if !given {
		if posted {
			secret, err := session.ParseClientSecret(text)
			if err != nil {
				// 形式に合わない client_secret は、誤った client_secret と同じに扱う
				return unknownClient()
			}
			return clientInput{client: id, credentials: session.ClientCredentialsPostCredentials{Value: secret}}
		}
		return clientInput{client: id, credentials: session.ClientCredentialsNoCredentials{}}
	}
	basic := basicClientOf(authorization)
	inBody, bodyOk := id.Get()
	inHeader, headerOk := basic.client.Get()
	if posted || bodyOk && headerOk && !value.Equal(inBody, inHeader) {
		f.malformed = true
	}
	return basic
}

// parameter は、リダイレクト先に加えるパラメーターである。
type parameter struct{ name, value string }

func withParameters(uri string, parameters []parameter) string {
	pairs := make([]string, 0, len(parameters))
	for _, p := range parameters {
		pairs = append(pairs, formEncode(p.name)+"="+formEncode(p.value))
	}
	added := strings.Join(pairs, "&")
	switch {
	case !strings.Contains(uri, "?"):
		return uri + "?" + added
	case strings.HasSuffix(uri, "?"), strings.HasSuffix(uri, "&"):
		return uri + added
	default:
		return uri + "&" + added
	}
}

// formEncode は、WHATWG の URL Standard の application/x-www-form-urlencoded の符号化である。
// url.QueryEscape とは、"*" を残し、"~" を符号化する点が違う。
func formEncode(text string) string {
	return strings.NewReplacer("%2A", "*", "~", "%7E").Replace(url.QueryEscape(text))
}

// latin1 は、1バイトを1文字として読む。ヘッダーは、UTF-8 とは限らない。
func latin1(text string) string {
	runes := make([]rune, len(text))
	for i := range len(text) {
		runes[i] = rune(text[i])
	}
	return string(runes)
}

// repaired は、UTF-8 でないバイト列を置換文字にする。ASCII に限る値は形式の検査で拒否され、code などの識別子は登録の無い値として扱われる。
// 途中で終わる文字は、WHATWG の Encoding Standard のとおり、途中までのバイトをまとめて1つの置換文字にする。
func repaired(input []byte) string {
	if utf8.Valid(input) {
		return string(input)
	}
	var text strings.Builder
	for len(input) > 0 {
		r, size := utf8.DecodeRune(input)
		if r == utf8.RuneError && size == 1 {
			size = brokenLength(input)
		}
		text.WriteRune(r)
		input = input[size:]
	}
	return text.String()
}

// brokenLength は、UTF-8 でないバイト列の先頭のうち、正しい文字の途中まで読める長さを返す。
func brokenLength(input []byte) int {
	low, high, rest := byte(0x80), byte(0xbf), 0
	switch first := input[0]; {
	case first >= 0xc2 && first <= 0xdf:
		rest = 1
	case first >= 0xe0 && first <= 0xef:
		rest = 2
	case first >= 0xf0 && first <= 0xf4:
		rest = 3
	}
	// 冗長な符号化、サロゲート、U+10FFFF を超える文字は、2バイト目で分かる
	switch input[0] {
	case 0xe0:
		low = 0xa0
	case 0xed:
		high = 0x9f
	case 0xf0:
		low = 0x90
	case 0xf4:
		high = 0x8f
	}
	length := 1
	for length <= rest && length < len(input) && input[length] >= low && input[length] <= high {
		length++
		low, high = 0x80, 0xbf
	}
	return length
}
