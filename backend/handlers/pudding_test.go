package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

func TestPuddingDay(t *testing.T) {
	midnight := time.Date(2026, 12, 31, 16, 0, 0, 0, time.UTC)
	if puddingDay(midnight.Add(-time.Second)) != "2026-12-31" || puddingDay(midnight) != "2027-01-01" {
		t.Fatal("check-in should reset at Beijing midnight")
	}
}

func TestPuddingRequiresExplicitConsent(t *testing.T) {
	t.Setenv("PUDDING_AI_URL", "https://example.org/v1")
	t.Setenv("PUDDING_AI_KEY", "server-only")
	t.Setenv("PUDDING_AI_MODEL", "test")
	for _, tc := range []struct {
		user, url string
		quote     *puddingQuote
		status    int
	}{
		{"", "", nil, 400},
		{"", "", &puddingQuote{}, 401},
		{"user", "https://example.org", &puddingQuote{RequestID: models.NewUUID().String()}, 400},
	} {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("userID", tc.user)
		cfg, p := beginAI(c, "polish", tc.quote, tc.url, "", "", 0)
		if p != nil || cfg.ApiKey != "" || w.Code != tc.status {
			t.Fatalf("unexpected result %d", w.Code)
		}
	}
}

func TestPuddingPostgres(t *testing.T) {
	dsn := os.Getenv("PUDDING_TEST_POSTGRES")
	if dsn == "" {
		t.Skip("set PUDDING_TEST_POSTGRES to exercise transactions")
	}
	config, err := pgx.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	schema := "pudding_" + strings.ReplaceAll(models.NewUUID().String(), "-", "")
	config.RuntimeParams["search_path"] = schema
	pool := stdlib.OpenDB(*config)
	defer pool.Close()
	if _, err := pool.Exec("CREATE SCHEMA " + schema); err != nil {
		t.Fatal(err)
	}
	defer pool.Exec("DROP SCHEMA " + schema + " CASCADE")
	db, err := gorm.Open(postgres.New(postgres.Config{Conn: pool}), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	old := database.DB
	database.DB = db
	defer func() { database.DB = old }()
	if err := db.AutoMigrate(&models.User{}, &models.AIUsageLog{}, &models.PuddingWallet{}, &models.PuddingTransaction{}, &models.PuddingPrice{}); err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("ALTER TABLE ai_usage_logs ALTER COLUMN id SET DEFAULT gen_random_uuid()").Error; err != nil {
		t.Fatal(err)
	}
	id := models.NewUUID()
	if err := db.Create(&models.User{ID: id}).Error; err != nil {
		t.Fatal(err)
	}
	var calls atomic.Int32
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if calls.Add(1) == 2 {
			http.Error(w, "internal provider details", 500)
			return
		}
		fmt.Fprint(w, `{"choices":[{"message":{"content":"polished text"}}]}`)
	}))
	defer upstream.Close()
	t.Setenv("PUDDING_AI_URL", upstream.URL)
	t.Setenv("PUDDING_AI_KEY", "test")
	t.Setenv("PUDDING_AI_MODEL", "example")
	request := func(handler gin.HandlerFunc, body string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Set("userID", id)
		c.Params = gin.Params{{Key: "id", Value: id.String()}}
		c.Request = httptest.NewRequest("POST", "/", strings.NewReader(body))
		handler(c)
		return w
	}
	check := func(balance, frozen int64) {
		t.Helper()
		w := request(GetPudding, "")
		var response struct{ Wallet models.PuddingWallet }
		if json.Unmarshal(w.Body.Bytes(), &response) != nil || response.Wallet.Balance != balance || response.Wallet.Frozen != frozen {
			t.Fatal(w.Body.String())
		}
	}
	check(10, 0)
	check(10, 0)
	body := func(price int) string {
		return fmt.Sprintf(`{"text":"hello world","pudding":{"request_id":"%s","price":%d}}`, models.NewUUID(), price)
	}
	first := body(1)
	if request(PolishText, first).Code != 200 || request(PolishText, first).Code != 409 {
		t.Fatal("duplicate")
	}
	check(9, 0)
	var history struct{ Entries []models.PuddingTransaction }
	response := request(GetPudding, "")
	if json.Unmarshal(response.Body.Bytes(), &history) != nil || len(history.Entries) != 2 ||
		history.Entries[0].Amount != -1 || history.Entries[1].Amount != 10 {
		t.Fatalf("unexpected transaction history: %s", response.Body.String())
	}
	var linked int64
	if err := db.Table("ai_usage_logs").Joins("JOIN pudding_transactions ON pudding_transactions.id = ai_usage_logs.id").Count(&linked).Error; err != nil || linked != 1 {
		t.Fatalf("usage link: %d %v", linked, err)
	}
	failed := request(PolishText, body(1))
	if failed.Code != 500 || strings.Contains(failed.Body.String(), "internal provider") {
		t.Fatal(failed.Body.String())
	}
	check(9, 0)
	custom := fmt.Sprintf(`{"text":"hello world","api_url":"%s","api_key":"own","model":"own"}`, upstream.URL)
	if request(PolishText, custom).Code != 200 {
		t.Fatal("custom model")
	}
	check(9, 0)
	grant := fmt.Sprintf(`{"amount":1,"request_id":"%s"}`, models.NewUUID())
	if request(GrantPudding, grant).Code != 200 || request(GrantPudding, grant).Code != 409 {
		t.Fatal("grant")
	}
	check(10, 0)
	var awards atomic.Int32
	var signIns sync.WaitGroup
	for range 12 {
		signIns.Go(func() {
			w := request(CheckInPudding, "")
			var result struct {
				Awarded int32
				Checked bool `json:"checked_in"`
				Balance int
			}
			if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &result) != nil || !result.Checked || result.Balance != 11 {
				t.Error(w.Body.String())
			}
			awards.Add(result.Awarded)
		})
	}
	signIns.Wait()
	if awards.Load() != 1 {
		t.Fatalf("daily awards: %d", awards.Load())
	}
	check(11, 0)
	if err := db.Model(&models.PuddingWallet{}).Where("user_id = ?", id).Update("last_check_in", puddingDay(time.Now().Add(-24*time.Hour))).Error; err != nil {
		t.Fatal(err)
	}
	if w := request(PuddingSummary, ""); !strings.Contains(w.Body.String(), `"checked_in":false`) {
		t.Fatal(w.Body.String())
	}
	check(11, 0)
	request(CheckInPudding, "")
	check(12, 0)
	if request(SetPuddingPrices, `{"polish":4,"ats":3,"diagnose":3,"service":3,"translate":5}`).Code != 200 || request(PolishText, body(1)).Code != 409 {
		t.Fatal("price change")
	}
	var wg sync.WaitGroup
	for range 10 {
		wg.Go(func() {
			w := request(PolishText, body(4))
			if w.Code != 200 && w.Code != 402 {
				t.Error(w.Body.String())
			}
		})
	}
	wg.Wait()
	if calls.Load() != 6 {
		t.Fatalf("calls = %d", calls.Load())
	}
	check(0, 0)
	stale := models.PuddingTransaction{ID: models.NewUUID(), UserID: id, RequestID: models.NewUUID(), Feature: "polish", Amount: -1, Status: "pending", CreatedAt: time.Now().Add(-time.Hour)}
	if err := withWallet(db, id, func(tx *gorm.DB, w *models.PuddingWallet) error {
		w.Balance++
		return applyPudding(tx, w, stale)
	}); err != nil {
		t.Fatal(err)
	}
	check(1, 0)
	check(1, 0)
	if request(GrantPudding, fmt.Sprintf(`{"amount":14,"request_id":"%s"}`, models.NewUUID())).Code != 200 {
		t.Fatal("grant for stream tests")
	}
	for _, tc := range []struct {
		handler       gin.HandlerFunc
		input, output string
		cost, balance int
	}{
		{AiService, `"prompt":"resume content"`, `{"personalInfo":{"fullName":"Alex"}}`, 3, 12},
		{DiagnoseResume, `"content":"resume content"`, "[]", 3, 9},
		{AnalyzeATS, `"resume_data":{"summary":"hello"},"job_description":"full stack web developer"`, `{"score":85}`, 3, 6},
		{TranslateResumeToEnglish, `"resume_data":{"summary":"你好"}`, `{"summary":"Hello"}`, 5, 1},
	} {
		for _, valid := range []bool{false, true} {
			output := "invalid"
			if valid {
				output = tc.output
			}
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if strings.HasPrefix(tc.input, `"prompt"`) {
					fmt.Fprintf(w, `{"choices":[{"message":{"content":%q}}]}`, output)
				} else {
					fmt.Fprintf(w, "data: {\"choices\":[{\"delta\":{\"content\":%q}}]}\n\ndata: [DONE]\n\n", output)
				}
			}))
			t.Setenv("PUDDING_AI_URL", server.URL)
			w := request(tc.handler, fmt.Sprintf(`{%s,"pudding":{"request_id":"%s","price":%d}}`, tc.input, models.NewUUID(), tc.cost))
			server.Close()
			ok := w.Code == 200 && !strings.Contains(strings.ReplaceAll(w.Body.String(), " ", ""), "event:error")
			if ok != valid {
				t.Fatalf("%s: %d %s", tc.input, w.Code, w.Body.String())
			}
			expected := tc.balance
			if !valid {
				expected += tc.cost
			}
			check(int64(expected), 0)
		}
	}
}
