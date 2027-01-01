package texts_test

import (
	"encoding/json"
	"os"
	"slices"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/texts"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

var parsers = map[string]func(string) error{
	"ShortText": func(text string) error {
		_, err := texts.ParseShortText(text)
		return err
	},
	"ShortMultilineText": func(text string) error {
		_, err := texts.ParseShortMultilineText(text)
		return err
	},
	"FreeText": func(text string) error {
		_, err := texts.ParseFreeText(text)
		return err
	},
	"FreeMultilineText": func(text string) error {
		_, err := texts.ParseFreeMultilineText(text)
		return err
	},
}

func TestTextCharsets(t *testing.T) {
	var file struct {
		Vectors []struct {
			Name      string
			Text      string
			Accepted  []string
			Languages []string
		}
	}
	if err := json.Unmarshal(value.Must(os.ReadFile("testdata/text-charsets.json")), &file); err != nil {
		t.Fatal(err)
	}
	checked := 0
	for _, vector := range file.Vectors {
		if !slices.Contains(vector.Languages, "go") {
			continue
		}
		checked++
		for name, parse := range parsers {
			if accepted := parse(vector.Text) == nil; accepted != slices.Contains(vector.Accepted, name) {
				t.Errorf("%s: %s の受け付けが違います (実際: %t)", vector.Name, name, accepted)
			}
		}
	}
	if checked == 0 {
		t.Fatal("Go を対象にした入力がありません")
	}
}

func TestInvalidUTF8(t *testing.T) {
	for _, text := range []string{"\xff", "a\x80", "\xc0\xaf", "\xe3\x81", "\xed\xa0\x80", "\xf4\x90\x80\x80"} {
		for name, parse := range parsers {
			if parse(text) == nil {
				t.Errorf("%s が不正な UTF-8 %q を受け付けました", name, text)
			}
		}
	}
}
