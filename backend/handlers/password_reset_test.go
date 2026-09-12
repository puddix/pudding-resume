package handlers

import (
	"context"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"pudding-resume-backend/config"
	"pudding-resume-backend/services"
)

type resetTestCodes struct {
	EmailCodeService
	sendErr     error
	exchangeErr error
	consumed    bool
}

func (s *resetTestCodes) SendRegistrationCode(context.Context, string, string) error {
	return s.sendErr
}
func (s *resetTestCodes) ExchangeRegistrationCode(context.Context, string, string) (string, error) {
	return "reset-proof", s.exchangeErr
}
func (s *resetTestCodes) ConsumeRegistrationTicket(context.Context, string, string) error {
	s.consumed = true
	return services.ErrRegistrationTicketInvalid
}

func resetRequest(handler gin.HandlerFunc, body string) *httptest.ResponseRecorder {
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest("POST", "/", strings.NewReader(body))
	c.Request.Header.Set("Content-Type", "application/json")
	handler(c)
	return recorder
}

func TestResetRejectsInvalidProofBeforeDatabaseAccess(t *testing.T) {
	cfg := &config.Config{}
	body := `{"email":"user@example.com","code":"123456","new_password":"secret123"}`
	for _, err := range []error{services.ErrCodeInvalid, services.ErrCodeAttemptsExceeded} {
		codes := &resetTestCodes{exchangeErr: err}
		result := resetRequest(VerifyPasswordResetCode(cfg, codes), body)
		if result.Code != 400 || codes.consumed {
			t.Fatalf("invalid proof advanced: %d %s", result.Code, result.Body.String())
		}
	}
	result := resetRequest(ResetForgottenPassword(cfg, &resetTestCodes{}), `{"email":"user@example.com","reset_ticket":"used-ticket","new_password":"secret123"}`)
	if result.Code != 410 {
		t.Fatalf("consumed ticket advanced: %d", result.Code)
	}
	if result := resetRequest(ResetForgottenPassword(cfg, nil), body); result.Code != 503 {
		t.Fatal("missing service must fail closed")
	}
}

func TestResetVerificationReturnsProofWithoutConsumingIt(t *testing.T) {
	codes := &resetTestCodes{}
	result := resetRequest(VerifyPasswordResetCode(&config.Config{RegistrationTicketTTL: "10m"}, codes), `{"email":"user@example.com","code":"123456"}`)
	if result.Code != 200 || !strings.Contains(result.Body.String(), `"reset_ticket":"reset-proof"`) || codes.consumed {
		t.Fatalf("unexpected verification: %s", result.Body.String())
	}
	if result.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("proof response must not be cached")
	}
	result = resetRequest(ResetForgottenPassword(&config.Config{}, codes), `{"email":"user@example.com","code":"123456","new_password":"secret123"}`)
	if result.Code != 400 || codes.consumed {
		t.Fatal("reset must require proof, not a code")
	}
}

func TestResetSendRateLimitAndUnavailableService(t *testing.T) {
	cfg := &config.Config{EmailCodeCooldown: "90s"}
	body := `{"email":"user@example.com"}`
	result := resetRequest(SendPasswordResetCode(cfg, &resetTestCodes{}), body)
	if result.Code != 200 || !strings.Contains(result.Body.String(), `"retry_after":90`) {
		t.Fatalf("unexpected send response: %s", result.Body.String())
	}
	result = resetRequest(SendPasswordResetCode(cfg, &resetTestCodes{sendErr: &services.RateLimitError{RetryAfter: 75 * time.Second}}), body)
	if result.Code != 429 || result.Header().Get("Retry-After") != "75" {
		t.Fatalf("missing rate limit: %d", result.Code)
	}
	if result := resetRequest(SendPasswordResetCode(cfg, nil), body); result.Code != 503 {
		t.Fatal("missing service must fail closed")
	}
}
