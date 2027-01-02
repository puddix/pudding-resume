package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"pudding-resume-backend/config"
)

func TestLoadDotEnvAcceptsUTF8BOM(t *testing.T) {
	const key = "PUDDING_TEST_BOM_ENV"
	_ = os.Unsetenv(key)
	t.Cleanup(func() { _ = os.Unsetenv(key) })

	path := filepath.Join(t.TempDir(), ".env")
	content := append([]byte{0xEF, 0xBB, 0xBF}, []byte(key+"=loaded\n")...)
	if err := os.WriteFile(path, content, 0600); err != nil {
		t.Fatalf("write .env: %v", err)
	}
	if err := loadDotEnv(path); err != nil {
		t.Fatalf("loadDotEnv() error = %v", err)
	}
	if got := os.Getenv(key); got != "loaded" {
		t.Fatalf("%s = %q, want loaded", key, got)
	}
}

func TestLoadDotEnvPreservesProcessEnvironment(t *testing.T) {
	const key = "PUDDING_TEST_ENV_PRECEDENCE"
	t.Setenv(key, "process")
	path := filepath.Join(t.TempDir(), ".env")
	if err := os.WriteFile(path, []byte(key+"=file\n"), 0600); err != nil {
		t.Fatalf("write .env: %v", err)
	}
	if err := loadDotEnv(path); err != nil {
		t.Fatalf("loadDotEnv() error = %v", err)
	}
	if got := os.Getenv(key); got != "process" {
		t.Fatalf("%s = %q, want process", key, got)
	}
}

func TestNewRouterRegistersHealthRoute(t *testing.T) {
	cfg := config.Load()
	router := NewRouter(cfg, t.TempDir())

	request := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("GET /api/health status = %d, want %d", response.Code, http.StatusOK)
	}
	if got := response.Body.String(); got != `{"status":"ok"}` {
		t.Fatalf("GET /api/health body = %q", got)
	}
}

func TestNotificationReadRouteRequiresAuthentication(t *testing.T) {
	cfg := config.Load()
	router := NewRouter(cfg, t.TempDir())

	request := httptest.NewRequest(
		http.MethodPut,
		"/api/notifications/read",
		strings.NewReader(`{"notification_ids":["11111111-1111-4111-8111-111111111111"]}`),
	)
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Code != http.StatusUnauthorized {
		t.Fatalf("PUT /api/notifications/read status = %d, want %d", response.Code, http.StatusUnauthorized)
	}
}

func TestPublishAllTemplateDraftsRouteRequiresAuthentication(t *testing.T) {
	router := NewRouter(config.Load(), t.TempDir())
	request := httptest.NewRequest(http.MethodPost, "/api/admin/templates/publish-all", nil)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("POST /api/admin/templates/publish-all status = %d, want %d", response.Code, http.StatusUnauthorized)
	}
}

func TestPublicConfigReportsRegistrationEmailCodeFlag(t *testing.T) {
	cfg := config.Load()
	cfg.RegistrationEmailCodeEnabled = true
	cfg.GitHubEnabled = false
	cfg.PasskeyEnabled = false
	router := NewRouter(cfg, t.TempDir())

	request := httptest.NewRequest(http.MethodGet, "/api/config/public", nil)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("GET /api/config/public status = %d, want %d", response.Code, http.StatusOK)
	}
	var body struct {
		RegistrationEmailCodeEnabled bool `json:"registration_email_code_enabled"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode public config: %v", err)
	}
	if !body.RegistrationEmailCodeEnabled {
		t.Fatal("registration_email_code_enabled = false, want true")
	}
	var fields map[string]any
	if err := json.Unmarshal(response.Body.Bytes(), &fields); err != nil {
		t.Fatalf("decode public config fields: %v", err)
	}
	if len(fields) != 3 || fields["github_enabled"] != false || fields["passkey_enabled"] != false {
		t.Fatalf("public config fields = %#v, want only the three authentication flags", fields)
	}
}

func TestRemovedAdminAuditRouteIsNotRegistered(t *testing.T) {
	cfg := config.Load()
	router := NewRouter(cfg, t.TempDir())

	request := httptest.NewRequest(http.MethodGet, "/api/admin/audit-logs", nil)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Code != http.StatusNotFound {
		t.Fatalf("GET /api/admin/audit-logs status = %d, want %d", response.Code, http.StatusNotFound)
	}
}

func TestRemovedDocumentSettingsRouteIsNotRegistered(t *testing.T) {
	cfg := config.Load()
	router := NewRouter(cfg, t.TempDir())

	request := httptest.NewRequest(http.MethodGet, "/api/doc-settings", nil)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Code != http.StatusNotFound {
		t.Fatalf("GET /api/doc-settings status = %d, want %d", response.Code, http.StatusNotFound)
	}
}

func TestRemovedModelPoolRoutesAreNotRegistered(t *testing.T) {
	cfg := config.Load()
	router := NewRouter(cfg, t.TempDir())

	for _, path := range []string{
		"/api/ai/model-pools",
		"/api/admin/model-pools",
	} {
		request := httptest.NewRequest(http.MethodGet, path, nil)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)

		if response.Code != http.StatusNotFound {
			t.Fatalf("GET %s status = %d, want %d", path, response.Code, http.StatusNotFound)
		}
	}
}

func TestRemovedAdminReportingAndChangelogRoutesAreNotRegistered(t *testing.T) {
	cfg := config.Load()
	router := NewRouter(cfg, t.TempDir())

	for _, path := range []string{
		"/api/changelog",
		"/api/admin/changelogs",
		"/api/admin/ai-usage",
	} {
		request := httptest.NewRequest(http.MethodGet, path, nil)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)

		if response.Code != http.StatusNotFound {
			t.Fatalf("GET %s status = %d, want %d", path, response.Code, http.StatusNotFound)
		}
	}
}

func TestRemovedAdminUserActionRoutesAreNotRegistered(t *testing.T) {
	cfg := config.Load()
	router := NewRouter(cfg, t.TempDir())

	tests := []struct {
		method string
		path   string
	}{
		{method: http.MethodGet, path: "/api/admin/users/USER_ID"},
		{method: http.MethodPut, path: "/api/admin/users/USER_ID/role"},
		{method: http.MethodPost, path: "/api/admin/users/USER_ID/force-logout"},
	}

	for _, test := range tests {
		request := httptest.NewRequest(test.method, test.path, nil)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)

		if response.Code != http.StatusNotFound {
			t.Fatalf("%s %s status = %d, want %d", test.method, test.path, response.Code, http.StatusNotFound)
		}
	}
}
