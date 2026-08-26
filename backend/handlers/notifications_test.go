package handlers

import (
	"testing"
	"time"
)

func TestBuildNotificationPublishesImmediatelyWhenTimeIsOmitted(t *testing.T) {
	before := time.Now()
	entry, err := buildNotification(notificationInput{
		Title: "New release", Content: "The editor has been updated.", Status: "published", Category: "update",
	})
	if err != nil {
		t.Fatalf("buildNotification returned error: %v", err)
	}
	if entry.PublishedAt == nil || entry.PublishedAt.Before(before) {
		t.Fatalf("expected an immediate publish time, got %v", entry.PublishedAt)
	}
}

func TestBuildNotificationRejectsExpiryBeforePublish(t *testing.T) {
	publishedAt := time.Now().Add(time.Hour)
	expiresAt := publishedAt.Add(-time.Minute)
	_, err := buildNotification(notificationInput{
		Title: "Maintenance", Content: "Service window", Status: "published", Category: "maintenance",
		PublishedAt: &publishedAt, ExpiresAt: &expiresAt,
	})
	if err == nil {
		t.Fatal("expected expiry validation error")
	}
}

func TestBuildNotificationDefaultsDraftAndCategory(t *testing.T) {
	entry, err := buildNotification(notificationInput{Title: "Notice", Content: "Hello"})
	if err != nil {
		t.Fatalf("buildNotification returned error: %v", err)
	}
	if entry.Status != "draft" || entry.Category != "notice" || entry.PublishedAt != nil {
		t.Fatalf("unexpected defaults: %#v", entry)
	}
}
