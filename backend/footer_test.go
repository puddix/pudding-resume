package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
	"pudding-resume-backend/utils"
)

func TestFooterUpdateRequiresAuthentication(t *testing.T) {
	router := NewRouter(config.Load(), t.TempDir())
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(http.MethodPut, "/api/admin/footer", nil))
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", response.Code)
	}
}

func TestFooterPostgres(t *testing.T) {
	if os.Getenv("TEST_FOOTER_POSTGRES") != "1" {
		t.Skip("requires a local PostgreSQL database")
	}
	_ = godotenv.Load(".env")
	cfg := config.Load()
	if cfg.DatabaseDriver() != "postgres" {
		t.Skip("requires PostgreSQL")
	}
	cfg.JWTSecret = "footer-integration-test-only"
	db, err := gorm.Open(postgres.Open(cfg.DSN()))
	if err != nil {
		t.Fatal(err)
	}
	tx := db.Begin()
	defer tx.Rollback()
	for _, sql := range []string{"CREATE SCHEMA footer_test", "SET LOCAL search_path TO footer_test"} {
		if err := tx.Exec(sql).Error; err != nil {
			t.Fatal(err)
		}
	}
	if err := tx.AutoMigrate(&models.FooterSettings{}, &models.User{}); err != nil {
		t.Fatal(err)
	}
	previous := database.DB
	database.DB = tx
	defer func() { database.DB = previous }()
	router := NewRouter(cfg, t.TempDir())
	testToken := func(role string) string {
		user := models.User{ID: models.NewUUID(), Username: role, Email: role + "@example.org", Role: role}
		if err := tx.Create(&user).Error; err != nil {
			t.Fatal(err)
		}
		token, err := utils.GenerateTokenWithType(string(user.ID), role, role, utils.TokenTypeAccess, 0, cfg.JWTSecret, time.Minute)
		if err != nil {
			t.Fatal(err)
		}
		return token
	}
	request := func(method, path, token, body string, status int) *models.FooterSettings {
		t.Helper()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		res := httptest.NewRecorder()
		router.ServeHTTP(res, req)
		if res.Code != status {
			t.Fatalf("%s %s: got %d, want %d: %s", method, path, res.Code, status, res.Body)
		}
		var result struct {
			Footer *models.FooterSettings `json:"footer"`
		}
		if err := json.Unmarshal(res.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		return result.Footer
	}
	get := func() *models.FooterSettings { return request("GET", "/api/footer", "", "", 200) }
	const path = "/api/admin/footer"
	const body = `{"explore_links":[{"url":"/about","label":" 关于 "}],"email":" team@example.org ","qq_group_number":"1057051203"}`
	request("PUT", path, testToken("user"), body, 403)
	if get() != nil {
		t.Fatal("expected unconfigured footer")
	}
	admin := testToken("admin")
	request("PUT", path, admin, body, 200)
	request("PUT", path, admin, `{"explore_links":[],"github_url":"invalid"}`, 400)
	if s := get(); s == nil || len(s.ExploreLinks) != 1 || s.ExploreLinks[0].Label != "关于" ||
		s.Email != "team@example.org" || s.QQGroupNumber == nil || *s.QQGroupNumber != "1057051203" {
		t.Fatalf("unexpected public settings: %+v", s)
	}
	request("PUT", path, admin, `{"explore_links":[],"qq_group_number":""}`, 200)
	if s := get(); s == nil || s.ExploreLinks == nil || len(s.ExploreLinks) != 0 || s.Email != "" ||
		s.QQGroupNumber == nil || *s.QQGroupNumber != "" {
		t.Fatalf("cleared footer did not persist: %+v", s)
	}
}
