package services

import (
	"context"
	"errors"
	"testing"
	"time"
)

func TestPasswordResetCodesAreIsolatedAndSingleUse(t *testing.T) {
	registration, sender := newTestEmailCodeService(t)
	options := registration.opts
	options.Purpose = "password-reset"
	reset := NewEmailCodeService(registration.redis, sender, options)
	ctx := context.Background()
	email := "user@example.com"
	if err := registration.SendRegistrationCode(ctx, email, "127.0.0.1"); err != nil {
		t.Fatal(err)
	}
	registrationCode := sender.lastCode()
	if _, err := reset.ExchangeRegistrationCode(ctx, email, registrationCode); !errors.Is(err, ErrCodeInvalid) {
		t.Fatalf("registration code accepted for reset: %v", err)
	}
	if err := reset.SendRegistrationCode(ctx, email, "127.0.0.1"); err != nil {
		t.Fatal(err)
	}
	resetCode := sender.lastCode()
	ticket, err := reset.ExchangeRegistrationCode(ctx, email, resetCode)
	if err != nil {
		t.Fatal(err)
	}
	if err := registration.ValidateRegistrationTicket(ctx, email, ticket); !errors.Is(err, ErrRegistrationTicketInvalid) {
		t.Fatalf("reset ticket accepted for registration: %v", err)
	}
	if _, err := reset.ExchangeRegistrationCode(ctx, email, resetCode); !errors.Is(err, ErrCodeInvalid) {
		t.Fatalf("code reused: %v", err)
	}
	if err := reset.ConsumeRegistrationTicket(ctx, email, ticket); err != nil {
		t.Fatal(err)
	}
	if err := reset.ConsumeRegistrationTicket(ctx, email, ticket); !errors.Is(err, ErrRegistrationTicketInvalid) {
		t.Fatalf("ticket reused: %v", err)
	}
	if _, err := registration.ExchangeRegistrationCode(ctx, email, registrationCode); err != nil {
		t.Fatalf("reset invalidated registration code: %v", err)
	}
}

func TestPasswordResetCodeRateLimitExpiryAndAttemptLimit(t *testing.T) {
	original, sender := newTestEmailCodeService(t)
	opts := original.opts
	opts.Purpose = "password-reset"
	service := NewEmailCodeService(original.redis, sender, opts)
	ctx := context.Background()
	email := "user@example.com"
	if err := service.SendRegistrationCode(ctx, email, "ip"); err != nil {
		t.Fatal(err)
	}
	code := sender.lastCode()
	var limit *RateLimitError
	if err := service.SendRegistrationCode(ctx, email, "ip"); !errors.As(err, &limit) {
		t.Fatalf("missing cooldown: %v", err)
	}
	wrong := "000000"
	if code == wrong {
		wrong = "111111"
	}
	for i := 0; i < opts.MaxAttempts; i++ {
		_, _ = service.ExchangeRegistrationCode(ctx, email, wrong)
	}
	if _, err := service.ExchangeRegistrationCode(ctx, email, code); !errors.Is(err, ErrCodeInvalid) {
		t.Fatalf("attempt limit not enforced: %v", err)
	}
	// Force expiration using Redis itself; verification must reject an absent key.
	if err := service.redis.Del(ctx, service.key("auth:send-cooldown:"+service.identity(email))).Err(); err != nil {
		t.Fatal(err)
	}
	if err := service.SendRegistrationCode(ctx, email, "ip"); err != nil {
		t.Fatal(err)
	}
	if err := service.redis.Expire(ctx, service.key("auth:registration-code:"+service.identity(email)), -time.Second).Err(); err != nil {
		t.Fatal(err)
	}
	if _, err := service.ExchangeRegistrationCode(ctx, email, sender.lastCode()); !errors.Is(err, ErrCodeInvalid) {
		t.Fatalf("expired code accepted: %v", err)
	}
}
