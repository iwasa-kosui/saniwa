package formats_test

import (
	"encoding/json"
	"os"
	"slices"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/formats"
	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

var parsers = map[string]func(string) error{
	"BirthDate": func(text string) error {
		_, err := formats.ParseBirthDate(text)
		return err
	},
	"FullBirthDate": func(text string) error {
		_, err := formats.ParseFullBirthDate(text)
		return err
	},
	"PhoneNumber": func(text string) error {
		_, err := formats.ParsePhoneNumber(text)
		return err
	},
	"ShortPhoneNumber": func(text string) error {
		_, err := formats.ParseShortPhoneNumber(text)
		return err
	},
}

func TestStringFormats(t *testing.T) {
	var file struct {
		Vectors []struct {
			Name     string
			Text     string
			Accepted []string
		}
	}
	if err := json.Unmarshal(value.Must(os.ReadFile("testdata/string-formats.json")), &file); err != nil {
		t.Fatal(err)
	}
	if len(file.Vectors) == 0 {
		t.Fatal("入力がありません")
	}
	for _, vector := range file.Vectors {
		for name, parse := range parsers {
			if accepted := parse(vector.Text) == nil; accepted != slices.Contains(vector.Accepted, name) {
				t.Errorf("%s: %s の受け付けが違います (実際: %t)", vector.Name, name, accepted)
			}
		}
	}
}
