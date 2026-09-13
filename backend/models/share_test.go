package models

import (
	"testing"
	"time"
)

func TestResumeShareExpiration(t *testing.T) {
	now := time.Date(2026, 9, 13, 12, 0, 0, 0, time.UTC)
	past, future := now.Add(-time.Second), now.Add(time.Second)
	for _, tc := range []struct {
		name    string
		expiry  *time.Time
		expired bool
	}{
		{"permanent", nil, false},
		{"before deadline", &future, false},
		{"at deadline", &now, true},
		{"after deadline", &past, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			share := ResumeShare{ExpiresAt: tc.expiry}
			if got := share.IsExpired(now); got != tc.expired {
				t.Fatalf("IsExpired() = %v, want %v", got, tc.expired)
			}
		})
	}
}
