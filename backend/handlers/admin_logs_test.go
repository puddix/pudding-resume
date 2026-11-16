package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"pudding-resume-backend/services"
)

func TestDownloadAdminLogsReturnsPlainTextAttachment(t *testing.T) {
	gin.SetMode(gin.TestMode)
	store := services.NewLogStore(10)
	store.Add("app", "info", "server started", map[string]any{"port": 8080})
	store.Add("http", "warn", "request rejected", nil)

	router := gin.New()
	router.GET("/logs/download", DownloadAdminLogs(store))
	request := httptest.NewRequest(http.MethodGet, "/logs/download?level=info", nil)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusOK)
	}
	if contentType := response.Header().Get("Content-Type"); contentType != "text/plain; charset=utf-8" {
		t.Fatalf("Content-Type = %q", contentType)
	}
	if disposition := response.Header().Get("Content-Disposition"); !strings.Contains(disposition, "attachment;") || !strings.Contains(disposition, ".log") {
		t.Fatalf("Content-Disposition = %q", disposition)
	}
	if body := response.Body.String(); !strings.Contains(body, `"msg":"server started"`) || strings.Contains(body, "request rejected") {
		t.Fatalf("unexpected body: %s", body)
	}
}
