package session_test

import (
	"encoding/json"
	"os"
	"slices"
	"testing"

	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

func TestStringLengths(t *testing.T) {
	var file struct {
		Vectors []struct {
			Name      string
			Text      string
			Length    int
			Languages []string
		}
	}
	if err := json.Unmarshal(value.Must(os.ReadFile("testdata/string-lengths.json")), &file); err != nil {
		t.Fatal(err)
	}
	checked := 0
	for _, vector := range file.Vectors {
		if !slices.Contains(vector.Languages, "go") {
			continue
		}
		checked++
		if value.MinLength(vector.Length)(vector.Text) != "" || value.MinLength(vector.Length+1)(vector.Text) == "" {
			t.Errorf("%s: 下限の判定が違います (期待する長さ: %d)", vector.Name, vector.Length)
		}
		if value.MaxLength(vector.Length)(vector.Text) != "" || value.MaxLength(vector.Length-1)(vector.Text) == "" {
			t.Errorf("%s: 上限の判定が違います (期待する長さ: %d)", vector.Name, vector.Length)
		}
	}
	if checked == 0 {
		t.Fatal("Go を対象にした入力がありません")
	}
}
