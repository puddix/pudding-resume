package handlers

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCallAiApiReportsTruncatedCompletion(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"choices":[{
				"message":{"content":"{\"personalInfo\":"},
				"finish_reason":"length"
			}],
			"usage":{"completion_tokens":8192}
		}`))
	}))
	defer server.Close()

	result, err := callAiApiWithMaxTokens(server.URL, "", "model", "system", "resume", 1, 8192)
	if err == nil {
		t.Fatal("expected a truncated completion error")
	}
	if !strings.Contains(err.Error(), "输出长度上限") {
		t.Fatalf("error = %q, want output-limit explanation", err)
	}
	if result.Usage.CompletionTokens != 8192 {
		t.Fatalf("completion tokens = %d, want 8192", result.Usage.CompletionTokens)
	}
}
