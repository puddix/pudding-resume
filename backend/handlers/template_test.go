package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"

	"pudding-resume-backend/models"
)

func TestParseTemplateListQuery(t *testing.T) {
	gin.SetMode(gin.TestMode)
	context, _ := gin.CreateTestContext(httptest.NewRecorder())
	context.Request = httptest.NewRequest(http.MethodGet, "/api/templates?page=3&size=8&category=%E6%A0%A1%E6%8B%9B", nil)

	query := parseTemplateListQuery(context)
	if query.Page != 3 || query.Size != 8 || query.Category != "校招" {
		t.Fatalf("parseTemplateListQuery() = %#v", query)
	}
}

func TestPublishedTemplateListQueryUsesServerPaginationAndCategory(t *testing.T) {
	db, err := gorm.Open(mysql.New(mysql.Config{
		DSN:                       "resume:password@tcp(localhost:3306)/pudding_resume?parseTime=true",
		SkipInitializeWithVersion: true,
	}), &gorm.Config{DisableAutomaticPing: true, SkipDefaultTransaction: true, DryRun: true})
	if err != nil {
		t.Fatalf("open dry-run database: %v", err)
	}

	var entries []models.TemplateLibrary
	bySlug := buildPublishedTemplateListQuery(db, "", "frontend").Find(&entries)
	if !strings.Contains(bySlug.Statement.SQL.String(), "template_category.slug = ?") {
		t.Fatal(bySlug.Statement.SQL.String())
	}
	result := buildPublishedTemplateListQuery(db, "校招", "").
		Offset(8).
		Limit(8).
		Find(&entries)
	if result.Error != nil {
		t.Fatalf("build template list query: %v", result.Error)
	}

	sql := strings.ToLower(result.Statement.SQL.String())
	for _, fragment := range []string{"status", "template_category_relation", "template_category", "limit ? offset ?"} {
		if !strings.Contains(sql, fragment) {
			t.Fatalf("template list query does not contain %q: %s", fragment, sql)
		}
	}
	vars := result.Statement.Vars
	if len(vars) < 2 || vars[len(vars)-2] != 8 || vars[len(vars)-1] != 8 {
		t.Fatalf("template list pagination variables = %#v, want limit 8 offset 8", vars)
	}
}

func TestTemplateCategorySlugValidation(t *testing.T) {
	for _, slug := range []string{"UPPER", "测试", "a--b", "-a", "a/", strings.Repeat("a", 97)} {
		if _, err := normalizeTemplateCategoryInput(adminCategoryInput{Name: "分类", Slug: slug}); err == nil {
			t.Errorf("accepted invalid slug %q", slug)
		}
	}
}
