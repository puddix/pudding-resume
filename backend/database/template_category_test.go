package database

import (
	"strings"
	"testing"
)

func TestTemplateSlugBase(t *testing.T) {
	for name, want := range map[string]string{
		"前端开发": "frontend", "C++": "cpp", "互联网通用": "internet",
		"UI 设计": "ui-she-ji", "Go / Java": "go-java", "!!!": "category",
	} {
		if got := templateSlugBase(name); got != want {
			t.Errorf("%s: got %q, want %q", name, got, want)
		}
	}
	if got := templateSlugBase(strings.Repeat("设计", 32)); len(got) > 86 || strings.HasSuffix(got, "-") {
		t.Fatal(got)
	}
}
