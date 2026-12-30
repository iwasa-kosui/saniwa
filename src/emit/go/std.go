// Package std は、標準プラグインの部品である。Go の標準ライブラリだけを使う。
package std

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

// ASCIIBytes は、文字列を ASCII のバイト列にする。ASCII でない文字があれば panic する。
func ASCIIBytes(text string) []byte {
	for i := range len(text) {
		if text[i] > 127 {
			panic("ASCII ではありません")
		}
	}
	return []byte(text)
}

// SHA256 は、SHA-256 のダイジェストを計算する。
func SHA256(input []byte) []byte {
	digest := sha256.Sum256(input)
	return digest[:]
}

// Base64URL は、パディングなしの base64url に符号化する。
func Base64URL(input []byte) string { return base64.RawURLEncoding.EncodeToString(input) }

// Digest は、秘密の値の代わりに保存する、SHA-256 のダイジェストを計算する。
func Digest(text string) string { return Base64URL(SHA256(ASCIIBytes(text))) }

// RandomID は、暗号用の乱数から、256ビットの識別子を作る。
func RandomID() string {
	random := make([]byte, 32)
	if _, err := rand.Read(random); err != nil {
		panic(err)
	}
	return Base64URL(random)
}

// SystemClock は、Unix 時刻の秒を返す。
func SystemClock() value.Int { return value.IntOf(time.Now().Unix()) }

// URIParts は、URI を元の文字列のまま分けた部品である。
type URIParts struct {
	Scheme       string
	HasAuthority bool
	Userinfo     value.Option[string]
	Host         string
	Port         value.Option[string]
	Path         string
	Query        value.Option[string]
	Fragment     value.Option[string]
}

// URIFailure は、URI を解釈できない理由である。
type URIFailure string

const (
	Unparseable        URIFailure = "Unparseable"
	PercentEncodedHost URIFailure = "PercentEncodedHost"
	NotLowercase       URIFailure = "NotLowercase"
	TrailingDotHost    URIFailure = "TrailingDotHost"
	MissingHost        URIFailure = "MissingHost"
)

const (
	unreservedOrSubDelims = `A-Za-z0-9\-._~!$&'()*+,;=`
	pctEncoded            = `%[0-9A-Fa-f]{2}`
)

var (
	schemePattern          = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9+\-.]*$`)
	userinfoPattern        = regexp.MustCompile(`^(?:[` + unreservedOrSubDelims + `:]|` + pctEncoded + `)*$`)
	regNamePattern         = regexp.MustCompile(`^(?:[` + unreservedOrSubDelims + `]|` + pctEncoded + `)*$`)
	pathPattern            = regexp.MustCompile(`^(?:[` + unreservedOrSubDelims + `:@/]|` + pctEncoded + `)*$`)
	queryOrFragmentPattern = regexp.MustCompile(`^(?:[` + unreservedOrSubDelims + `:@/?]|` + pctEncoded + `)*$`)
	ipvFuturePattern       = regexp.MustCompile(`^[vV][0-9A-Fa-f]+\.[` + unreservedOrSubDelims + `:]+$`)
	h16Pattern             = regexp.MustCompile(`^[0-9A-Fa-f]{1,4}$`)
	decOctetPattern        = regexp.MustCompile(`^(?:0|[1-9][0-9]?|1[0-9]{2}|2[0-4][0-9]|25[0-5])$`)
	portPattern            = regexp.MustCompile(`^[0-9]+$`)
	uppercasePattern       = regexp.MustCompile(`[A-Z]`)
)

func isIPv4(text string) bool {
	octets := strings.Split(text, ".")
	for _, octet := range octets {
		if !decOctetPattern.MatchString(octet) {
			return false
		}
	}
	return len(octets) == 4
}

// groupCount は、コロンで区切った部分が占める16ビットの組の数を返す。末尾の IPv4 は2組と数える。
func groupCount(groups []string) (int, bool) {
	count := 0
	for i, group := range groups {
		switch {
		case h16Pattern.MatchString(group):
			count++
		case i == len(groups)-1 && isIPv4(group):
			count += 2
		default:
			return 0, false
		}
	}
	return count, true
}

func groupsOf(text string) []string {
	if text == "" {
		return nil
	}
	return strings.Split(text, ":")
}

func isIPv6(text string) bool {
	head, tail, compressed := strings.Cut(text, "::")
	if !compressed {
		count, ok := groupCount(strings.Split(text, ":"))
		return ok && count == 8
	}
	if strings.Contains(tail, "::") {
		return false
	}
	headGroups := groupsOf(head)
	for _, group := range headGroups {
		if !h16Pattern.MatchString(group) {
			return false
		}
	}
	tailCount, ok := groupCount(groupsOf(tail))
	return ok && len(headGroups)+tailCount <= 7
}

func isPort(digits string) bool {
	if !portPattern.MatchString(digits) {
		return false
	}
	significant := strings.TrimLeft(digits, "0")
	if significant == "" {
		return true
	}
	port, err := strconv.ParseUint(significant, 10, 16)
	return err == nil && port <= 65535
}

type authority struct {
	userinfo value.Option[string]
	host     string
	port     value.Option[string]
}

func splitAuthority(text string) (authority, bool) {
	parts := authority{userinfo: value.None[string](), port: value.None[string]()}
	hostPort := text
	if userinfo, rest, found := strings.Cut(text, "@"); found {
		if strings.Contains(rest, "@") || !userinfoPattern.MatchString(userinfo) {
			return parts, false
		}
		parts.userinfo, hostPort = value.Some(userinfo), rest
	}
	port, hasPort := "", false
	if strings.HasPrefix(hostPort, "[") {
		end := strings.Index(hostPort, "]")
		if end < 0 {
			return parts, false
		}
		literal, rest := hostPort[1:end], hostPort[end+1:]
		if !isIPv6(literal) && !ipvFuturePattern.MatchString(literal) {
			return parts, false
		}
		if rest != "" && !strings.HasPrefix(rest, ":") {
			return parts, false
		}
		parts.host = hostPort[:end+1]
		port, hasPort = strings.CutPrefix(rest, ":")
	} else {
		parts.host, port, hasPort = strings.Cut(hostPort, ":")
		if !regNamePattern.MatchString(parts.host) {
			return parts, false
		}
	}
	if hasPort {
		if !isPort(port) {
			return parts, false
		}
		parts.port = value.Some(port)
	}
	return parts, true
}

func cutOptional(text, separator string) (string, value.Option[string]) {
	before, after, found := strings.Cut(text, separator)
	if !found {
		return before, value.None[string]()
	}
	return before, value.Some(after)
}

func matches(pattern *regexp.Regexp, text value.Option[string]) bool {
	part, ok := text.Get()
	return !ok || pattern.MatchString(part)
}

// ParseURI は、URI を部品に分ける (std.uri.parse)。契約は tests/vectors/uri-interpretation.json で確かめる。
func ParseURI(text string) value.Result[URIParts, URIFailure] {
	failed := value.Err[URIParts, URIFailure]
	scheme, afterScheme, found := strings.Cut(text, ":")
	if !found || !schemePattern.MatchString(scheme) {
		return failed(Unparseable)
	}
	beforeFragment, fragment := cutOptional(afterScheme, "#")
	hierarchy, query := cutOptional(beforeFragment, "?")
	if !matches(queryOrFragmentPattern, fragment) || !matches(queryOrFragmentPattern, query) {
		return failed(Unparseable)
	}

	path := hierarchy
	parts := authority{userinfo: value.None[string](), port: value.None[string]()}
	afterSlashes, hasAuthority := strings.CutPrefix(hierarchy, "//")
	if hasAuthority {
		authorityText := afterSlashes
		path = ""
		if slash := strings.Index(afterSlashes, "/"); slash >= 0 {
			authorityText, path = afterSlashes[:slash], afterSlashes[slash:]
		}
		var ok bool
		if parts, ok = splitAuthority(authorityText); !ok {
			return failed(Unparseable)
		}
	}
	if !pathPattern.MatchString(path) {
		return failed(Unparseable)
	}

	switch {
	case strings.Contains(parts.host, "%"):
		return failed(PercentEncodedHost)
	case uppercasePattern.MatchString(scheme) || uppercasePattern.MatchString(parts.host):
		return failed(NotLowercase)
	case strings.HasSuffix(parts.host, "."):
		return failed(TrailingDotHost)
	case (scheme == "http" || scheme == "https") && parts.host == "":
		return failed(MissingHost)
	}
	return value.Ok[URIFailure](URIParts{
		Scheme:       scheme,
		HasAuthority: hasAuthority,
		Userinfo:     parts.userinfo,
		Host:         parts.host,
		Port:         parts.port,
		Path:         path,
		Query:        query,
		Fragment:     fragment,
	})
}
