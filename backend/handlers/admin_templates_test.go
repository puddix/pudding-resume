package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"

	"pudding-resume-backend/database"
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

func TestAdminTemplateBatchActionsRejectEmptyAndInvalidSelections(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.POST("/batch-delete", BatchDeleteAdminTemplates)
	router.POST("/batch-publish", BatchPublishAdminTemplates)
	bodies := []string{
		`{}`,
		`{"ids":[]}`,
		`{"ids":["a6d52362-045d-4572-b4be-41eeef886b95","invalid"]}`,
	}
	for _, path := range []string{"/batch-delete", "/batch-publish"} {
		for _, body := range bodies {
			response := httptest.NewRecorder()
			router.ServeHTTP(response, httptest.NewRequest(http.MethodPost, path, strings.NewReader(body)))
			if response.Code != http.StatusBadRequest {
				t.Errorf("POST %s with %s: status = %d, want 400: %s", path, body, response.Code, response.Body)
			}
		}
	}
}

func TestAdminTemplatePublishActionsUpdateOnlyDraftsInScope(t *testing.T) {
	gin.SetMode(gin.TestMode)
	db, err := gorm.Open(mysql.New(mysql.Config{
		DSN:                       "test:test@tcp(localhost:3306)/test",
		SkipInitializeWithVersion: true,
	}), &gorm.Config{DisableAutomaticPing: true, SkipDefaultTransaction: true, DryRun: true})
	if err != nil {
		t.Fatalf("open dry-run database: %v", err)
	}
	connection, err := db.DB()
	if err != nil {
		t.Fatalf("get dry-run database connection: %v", err)
	}
	t.Cleanup(func() { _ = connection.Close() })
	previousDB := database.DB
	database.DB = db
	t.Cleanup(func() { database.DB = previousDB })

	var statement string
	var args []any
	var updatedCount int64
	if err := db.Callback().Update().After("gorm:update").Register("test:capture_publish", func(tx *gorm.DB) {
		statement = tx.Statement.SQL.String()
		args = tx.Statement.Vars
		tx.RowsAffected = updatedCount
	}); err != nil {
		t.Fatalf("register dry-run update callback: %v", err)
	}

	const firstID = "a6d52362-045d-4572-b4be-41eeef886b95"
	const secondID = "a4786997-35a1-4ea3-a8b0-159573364f97"
	tests := []struct {
		name      string
		path      string
		body      string
		handler   gin.HandlerFunc
		where     string
		arguments []any
		count     int64
	}{
		{
			name:      "selected drafts",
			path:      "/api/admin/templates/batch-publish",
			body:      `{"ids":["` + firstID + `","` + secondID + `","` + firstID + `"]}`,
			handler:   BatchPublishAdminTemplates,
			where:     "id IN (?,?) AND status = ?",
			arguments: []any{firstID, secondID, "draft"},
			count:     1,
		},
		{
			name:      "all drafts despite pagination and filters",
			path:      "/api/admin/templates/publish-all?page=2&size=1&search=unrelated&status=published",
			body:      `{}`,
			handler:   PublishAllAdminTemplateDrafts,
			where:     "status = ?",
			arguments: []any{"draft"},
			count:     23,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			updatedCount = tt.count
			response := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(response)
			c.Request = httptest.NewRequest(http.MethodPost, tt.path, strings.NewReader(tt.body))
			tt.handler(c)

			var result struct {
				Count int64 `json:"count"`
			}
			if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil || response.Code != http.StatusOK || result.Count != tt.count {
				t.Fatalf("publish response = %d %s, want 200 and count %d", response.Code, response.Body, tt.count)
			}
			wantStatement := "UPDATE `template_library` SET `status`=?,`updated_at`=? WHERE " + tt.where
			if statement != wantStatement {
				t.Fatalf("publish statement = %q, want %q", statement, wantStatement)
			}
			if len(args) < 2 || args[0] != "published" || !slices.Equal(args[2:], tt.arguments) {
				t.Fatalf("unexpected publish arguments: %#v", args)
			}
		})
	}
}
