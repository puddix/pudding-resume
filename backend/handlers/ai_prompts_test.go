package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

func TestPromptCatalog(t *testing.T) {
	if len(promptDefinitions) != 9 {
		t.Fatal("unexpected catalog size")
	}
	for _, key := range []string{"polish", "translate", "diagnose-en", "diagnose-zh", "ats-en", "ats-zh", "import-en", "import-zh", "generate"} {
		d, ok := findPrompt(key)
		if !ok || d.Rules == "" || !validPrompt(d.Default) {
			t.Fatalf("incomplete definition for %s", key)
		}
		if d.compose(" custom ") != "custom\n\n"+d.Rules || d.compose(" ") != d.compose(d.Default) {
			t.Fatalf("invalid rules or fallback for %s", key)
		}
	}
	if localizedPromptKey("import", "en-US") != "import-en" || localizedPromptKey("ats", "zh-CN") != "ats-zh" {
		t.Fatal("wrong locale")
	}
	for _, word := range []string{`"personalInfo"`, `"description"`, `"customSections"`, `"sectionConfig"`, `"details"`} {
		if !strings.Contains(resumeOutputRules, word) {
			t.Fatalf("missing %s", word)
		}
	}
	if strings.Count(resumeOutputRules, `"personalInfo"`) != 1 || strings.Contains(resumeOutputRules, `"courses"`) || strings.Contains(resumeOutputRules, `"highlights"`) {
		t.Fatal("invalid import schema")
	}
}

func promptRequest(handler gin.HandlerFunc, key, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Set("username", "admin")
	c.Params = gin.Params{{Key: "key", Value: key}}
	c.Request = httptest.NewRequest("POST", "/", strings.NewReader(body))
	handler(c)
	return w
}

func TestPromptPreview(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Messages []struct{ Content string }
			Model    string
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.Messages) != 2 {
			t.Error("bad request")
			http.Error(w, "bad", 400)
			return
		}
		if body.Model != "test-model" || r.Header.Get("Authorization") != "Bearer test-key" || body.Messages[0].Content != promptDefinitions[0].compose("edited") || !strings.Contains(body.Messages[1].Content, "sample") {
			t.Error("wrong preview configuration")
		}
		w.Write([]byte(`{"choices":[{"message":{"content":"result"}}],"usage":{"total_tokens":28}}`))
	}))
	defer server.Close()
	t.Setenv("PUDDING_AI_URL", server.URL)
	t.Setenv("PUDDING_AI_KEY", "test-key")
	t.Setenv("PUDDING_AI_MODEL", "test-model")
	w := promptRequest(PreviewAIPrompt, "polish", `{"official":true,"content":"edited","input":"sample"}`)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"total_tokens":28`) || !strings.Contains(w.Body.String(), `"valid":true`) || strings.Contains(w.Body.String(), "test-key") {
		t.Fatalf("unexpected preview %d %s", w.Code, w.Body.String())
	}
	w = promptRequest(PreviewAIPrompt, "polish", `{"official":true,"api_url":"http://example.invalid","content":"edited","input":"sample"}`)
	if w.Code != 400 {
		t.Fatal("allowed official URL override")
	}
	p := promptPreview{Input: `{"personalInfo":{"photoUrl":"private"},"summary":"示例"}`, Job: "Example job description here"}
	for _, key := range []string{"translate", "ats-en"} {
		call, ok := p.prepare(key)
		if !ok || strings.Contains(call.message, "private") || call.valid([]byte(`{"other":1}`)) {
			t.Fatalf("invalid projection or validation for %s", key)
		}
	}
}

func TestImportAndPreviewMessages(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Messages []struct{ Role, Content string }
			Stream   bool
		}
		if json.NewDecoder(r.Body).Decode(&body) != nil || len(body.Messages) != 2 {
			t.Error("bad messages")
			http.Error(w, "bad", 400)
			return
		}
		system, user := body.Messages[0], body.Messages[1]
		if system.Role != "system" || user.Role != "user" || r.Header.Get("Authorization") != "Bearer custom" {
			t.Error("missing custom credentials or incorrect roles")
		}
		if body.Stream {
			d, _ := findPrompt("diagnose-en")
			if system.Content != d.compose("preview") || user.Content != diagnoseUserPrompt("en", "sample resume") {
				t.Error("wrong diagnosis instructions")
			}
			w.Write([]byte("data: {\"choices\":[{\"delta\":{\"content\":\"[]\"}}],\"usage\":{\"total_tokens\":12}}\n\ndata: [DONE]\n\n"))
			return
		}
		d, _ := findPrompt("import-en")
		if system.Content != d.compose("") || user.Content != "Resume text:\nsample resume" {
			t.Error("import must send schema once, separately from resume data")
		}
		w.Write([]byte(`{"choices":[{"message":{"content":"{\"personalInfo\":{}}"}}]}`))
	}))
	defer server.Close()
	config := `"api_url":"` + server.URL + `","api_key":"custom","model":"model"`
	imported := promptRequest(AiService, "", `{`+config+`,"task":"import","language":"en-US","prompt":"sample resume"}`)
	if imported.Code != 200 {
		t.Fatal(imported.Body.String())
	}
	preview := promptRequest(PreviewAIPrompt, "diagnose-en", `{`+config+`,"input":"sample resume","content":"preview"}`)
	if preview.Code != 200 || !strings.Contains(preview.Body.String(), `"valid":true`) || !strings.Contains(preview.Body.String(), `"total_tokens":12`) {
		t.Fatal(preview.Body.String())
	}
}

func TestPromptInvalidChanges(t *testing.T) {
	if validPolish([]byte(`{"text":"invalid"}`)) || !validPolish([]byte("- **Markdown**")) {
		t.Fatal("unexpected polish validation")
	}
	if _, err := parseDiagnosis([]byte(`[{"other":1}]`)); err == nil {
		t.Fatal("accepted malformed diagnosis")
	}
	for _, body := range []string{`{"action":"draft","revision":0,"content":" "}`, `{"action":"publish","content":"missing revision"}`, `{"action":"unexpected","revision":0}`} {
		if w := promptRequest(UpdateAIPrompt, "polish", body); w.Code != 400 {
			t.Errorf("accepted invalid input: %s", body)
		}
	}
	if w := promptRequest(UpdateAIPrompt, "unknown", "{}"); w.Code != 404 {
		t.Fatal("accepted unknown prompt")
	}
}

// Opt-in only. All writes are confined to temporary tables in a rolled-back transaction.
func TestPromptLifecyclePostgres(t *testing.T) {
	dsn := os.Getenv("PUDDING_TEST_POSTGRES")
	if dsn == "" {
		t.Skip("set PUDDING_TEST_POSTGRES to run the prompt lifecycle test")
	}
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	pool, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	tx := db.Begin()
	defer tx.Rollback()
	if err := tx.Exec("SET LOCAL search_path TO pg_temp").Error; err != nil {
		t.Fatal(err)
	}
	if err := tx.Migrator().CreateTable(&models.AIPrompt{}, &models.AIPromptVersion{}); err != nil {
		t.Fatal(err)
	}
	old := database.DB
	database.DB = tx
	defer func() { database.DB = old }()
	baseline := livePrompt("polish")
	change := func(body string, status int) {
		t.Helper()
		w := promptRequest(UpdateAIPrompt, "polish", body)
		if w.Code != status {
			t.Fatalf("unexpected status %d: %s", w.Code, w.Body.String())
		}
	}
	change(`{"action":"draft","revision":0,"content":"draft only"}`, 200)
	if livePrompt("polish") != baseline {
		t.Fatal("draft leaked")
	}
	change(`{"action":"publish","revision":0,"content":"stale"}`, 409)
	change(`{"action":"publish","revision":1,"content":"editor"}`, 200)
	if livePrompt("polish") != promptDefinitions[0].compose("editor") {
		t.Fatal("publish failed")
	}
	change(`{"action":"rollback","revision":2,"version":1}`, 200)
	if livePrompt("polish") != baseline {
		t.Fatal("rollback failed")
	}
	change(`{"action":"rollback","revision":3,"version":2}`, 200)
	change(`{"action":"publish","revision":4,"content":`+quotedString(t, promptDefinitions[0].Default)+`}`, 200)
	var row models.AIPrompt
	if err := tx.Take(&row).Error; err != nil || row.Published != "" || row.Draft != "" || row.Version != 5 {
		t.Fatalf("reset failed: %v %+v", err, row)
	}
	w := promptRequest(AIPromptHistory, "polish", "")
	var versions []models.AIPromptVersion
	if json.Unmarshal(w.Body.Bytes(), &versions) != nil || len(versions) != 5 || versions[1].Content != "editor" || versions[0].Author != "admin" {
		t.Fatal("invalid history")
	}
}

func quotedString(t *testing.T, value string) string {
	t.Helper()
	data, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}
