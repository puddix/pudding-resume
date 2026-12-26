package main

import (
	"net/http/httptest"
	"pudding-resume-backend/config"
	"testing"
)

func TestAdminPromptRoutesRequireAuthentication(t *testing.T) {
	router := NewRouter(config.Load(), t.TempDir())
	for path, method := range map[string]string{"": "GET", "/polish": "PUT", "/polish/history": "GET", "/polish/test": "POST"} {
		w := httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest(method, "/api/admin/ai-prompts"+path, nil))
		if w.Code != 401 {
			t.Fatalf("%s %s: got %d", method, path, w.Code)
		}
	}
}
