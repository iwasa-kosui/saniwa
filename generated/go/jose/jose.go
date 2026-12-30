// Package jose は、ID Token の署名と、公開する鍵の組である。Go の標準ライブラリだけを使う。
package jose

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"math/big"
	"strings"
	"unicode/utf8"
)

const algorithm = "RS256"

// PublicJWK は、公開する鍵である。秘密の値の項目を持たない。
type PublicJWK struct {
	Kty string `json:"kty"`
	N   string `json:"n"`
	E   string `json:"e"`
	Kid string `json:"kid"`
	Use string `json:"use"`
	Alg string `json:"alg"`
}

// JWKSet は、公開する鍵の組である。
type JWKSet struct {
	Keys []PublicJWK `json:"keys"`
}

// RS256 は、RS256 の署名である。NewRS256 で作る。
type RS256 struct {
	signer crypto.Signer
	kid    string
	keys   []publicKey
}

type publicKey struct {
	jwk PublicJWK
	key *rsa.PublicKey
}

type header struct {
	Alg string `json:"alg"`
	Typ string `json:"typ"`
	Kid string `json:"kid"`
}

// NewRS256 は、current で署名する RS256 を作る。current には *rsa.PrivateKey のほか、鍵を取り出せない装置の crypto.Signer も渡せる。
// retired には、もう署名には使わず、検証のために公開し続ける鍵を渡す。鍵が条件に合わなければエラーを返す。
func NewRS256(current crypto.Signer, retired ...*rsa.PublicKey) (*RS256, error) {
	if private, ok := current.(*rsa.PrivateKey); current == nil || ok && private == nil {
		return nil, errors.New("署名には秘密鍵が必要です")
	}
	public, _ := current.Public().(*rsa.PublicKey)
	s := &RS256{signer: current}
	for _, key := range append([]*rsa.PublicKey{public}, retired...) {
		// RFC 7518 Section 3.3: 2048 ビット以上の鍵を使う
		if key == nil || key.N == nil || key.N.BitLen() < 2048 {
			return nil, errors.New("RS256 の鍵は 2048 ビット以上の RSA の鍵でなければなりません")
		}
		// 呼び出し側が後で鍵を書き換えても、影響を受けないようにする
		copied := &rsa.PublicKey{N: new(big.Int).Set(key.N), E: key.E}
		s.keys = append(s.keys, publicKey{jwk: publicJWKOf(copied), key: copied})
	}
	s.kid = s.keys[0].jwk.Kid
	return s, nil
}

// publicJWKOf は、RFC 7638 のサムプリントを kid とする。
func publicJWKOf(key *rsa.PublicKey) PublicJWK {
	n := encode(key.N.Bytes())
	e := encode(big.NewInt(int64(key.E)).Bytes())
	digest := sha256.Sum256([]byte(`{"e":"` + e + `","kty":"RSA","n":"` + n + `"}`))
	return PublicJWK{Kty: "RSA", N: n, E: e, Kid: encode(digest[:]), Use: "sig", Alg: algorithm}
}

// Algorithm は、署名のアルゴリズムの名前を返す。
func (s *RS256) Algorithm() string { return algorithm }

// Sign は、claims を JSON にして、JWT として署名する。
func (s *RS256) Sign(_ context.Context, claims any) (string, error) {
	head, err := Marshal(header{Alg: algorithm, Typ: "JWT", Kid: s.kid})
	if err != nil {
		return "", err
	}
	payload, err := Marshal(claims)
	if err != nil {
		return "", err
	}
	input := encode(head) + "." + encode(payload)
	digest := sha256.Sum256([]byte(input))
	signature, err := s.signer.Sign(rand.Reader, digest[:], crypto.SHA256)
	if err != nil {
		return "", err
	}
	return input + "." + encode(signature), nil
}

// Verify は、この OP が署名した JWT なら、内容を返す。有効期限は確かめない。
func (s *RS256) Verify(jwt string) (claims map[string]any, ok bool) {
	parts := strings.Split(jwt, ".")
	if len(parts) != 3 {
		return nil, false
	}
	head, ok := objectOf(parts[0])
	if !ok || head["alg"] != algorithm {
		return nil, false
	}
	if _, critical := head["crit"]; critical {
		return nil, false
	}
	signature, ok := decode(parts[2])
	if !ok {
		return nil, false
	}
	for _, found := range s.keys {
		if head["kid"] != found.jwk.Kid {
			continue
		}
		digest := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
		if rsa.VerifyPKCS1v15(found.key, crypto.SHA256, digest[:], signature) != nil {
			return nil, false
		}
		return objectOf(parts[1])
	}
	return nil, false
}

// JWKS は、公開する鍵の組を返す。最初の鍵が、いま署名に使う鍵である。
func (s *RS256) JWKS() JWKSet {
	set := JWKSet{Keys: make([]PublicJWK, 0, len(s.keys))}
	for _, key := range s.keys {
		set.Keys = append(set.Keys, key.jwk)
	}
	return set
}

// Marshal は、HTML で特別な文字を置き換えず、末尾に改行を付けない JSON を返す。
func Marshal(item any) ([]byte, error) {
	var text bytes.Buffer
	encoder := json.NewEncoder(&text)
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(item); err != nil {
		return nil, err
	}
	return unescaped(bytes.TrimSuffix(text.Bytes(), []byte("\n"))), nil
}

// unescaped は、encoding/json がいつも置き換える U+2028 と U+2029 を、元の文字に戻す。JSON では、どちらの書き方も同じ値を表す。
func unescaped(text []byte) []byte {
	result := make([]byte, 0, len(text))
	for len(text) > 0 {
		size := 1
		if text[0] == '\\' {
			size = 2 // 逆斜線そのものを表す \\ の後ろを、置き換えの始まりと読み違えない
		}
		switch {
		case bytes.HasPrefix(text, []byte(`\u2028`)):
			result, size = append(result, "\u2028"...), 6
		case bytes.HasPrefix(text, []byte(`\u2029`)):
			result, size = append(result, "\u2029"...), 6
		default:
			result = append(result, text[:size]...)
		}
		text = text[size:]
	}
	return result
}

func encode(input []byte) string { return base64.RawURLEncoding.EncodeToString(input) }

// decode は、base64url は同じバイト列を1通りにだけ書くものとし、改行や余りのビットを無視しない。
func decode(text string) ([]byte, bool) {
	decoded, err := base64.RawURLEncoding.DecodeString(text)
	return decoded, err == nil && encode(decoded) == text
}

func objectOf(text string) (map[string]any, bool) {
	decoded, ok := decode(text)
	if !ok || !utf8.Valid(decoded) {
		return nil, false
	}
	var object map[string]any
	// null を読むと、エラーにならずに nil になる
	if err := json.Unmarshal(decoded, &object); err != nil || object == nil {
		return nil, false
	}
	return object, true
}
