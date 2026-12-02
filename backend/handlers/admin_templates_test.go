package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestBuildTemplateNormalizesInput(t *testing.T) {
	entry, err := buildTemplate(adminTemplateInput{
		Name:       "  Go 后端工程师  ",
		Categories: []string{"Go", " Go ", ""},
		Content:    json.RawMessage(`{"personalInfo":{},"education":[],"workExperience":[],"projects":[],"skills":""}`),
		LayoutID:   " skyveil ", Status: "draft", SortOrder: 2,
	})
	if err != nil {
		t.Fatalf("buildTemplate() error = %v", err)
	}
	if entry.Name != "Go 后端工程师" {
		t.Fatalf("template name was not trimmed: %#v", entry)
	}
	if got := cleanStringList([]string{"Go", " Go ", ""}); len(got) != 1 || got[0] != "Go" {
		t.Fatalf("cleanStringList() = %#v, want [Go]", got)
	}
}

func TestBuildTemplateRejectsInvalidContentAndBlankCategories(t *testing.T) {
	tests := []adminTemplateInput{
		{Name: "模板", Categories: []string{" "}, Content: json.RawMessage(`{}`), LayoutID: "skyveil"},
		{Name: "模板", Categories: []string{"通用"}, Content: json.RawMessage(`[]`), LayoutID: "skyveil"},
		{Name: "模板", Categories: []string{"通用"}, Content: json.RawMessage(`{"personalInfo":{},"education":[],"workExperience":[],"projects":[],"skills":""}`)},
	}
	for _, input := range tests {
		if _, err := buildTemplate(input); err == nil {
			t.Fatalf("buildTemplate(%#v) expected error", input)
		}
	}
}

func TestBuildTemplateAcceptsLegacyDefaultThemeID(t *testing.T) {
	_, err := buildTemplate(adminTemplateInput{
		Name:           "兼容旧模板",
		Categories:     []string{"通用"},
		Content:        json.RawMessage(`{"personalInfo":{},"education":[],"workExperience":[],"projects":[],"skills":""}`),
		DefaultThemeID: "legacy-theme-id",
	})
	if err != nil {
		t.Fatalf("buildTemplate() rejected legacy default_theme_id: %v", err)
	}
}

func TestBatchDeleteAdminTemplatesRejectsEmptyAndInvalidSelections(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for _, body := range []string{
		`{}`,
		`{"ids":[]}`,
		`{"ids":["a6d52362-045d-4572-b4be-41eeef886b95","invalid"]}`,
	} {
		t.Run(body, func(t *testing.T) {
			response := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(response)
			c.Request = httptest.NewRequest(http.MethodPost, "/api/admin/templates/batch-delete", strings.NewReader(body))
			BatchDeleteAdminTemplates(c)
			if response.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400: %s", response.Code, response.Body)
			}
		})
	}
}
