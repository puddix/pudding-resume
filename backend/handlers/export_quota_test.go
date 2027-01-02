package handlers

import (
	"errors"
	"testing"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

func setupExportQuotaTest(t *testing.T, count int) string {
	t.Helper()
	old := database.DB
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	pool, err := db.DB()
	if err != nil {
		t.Fatal(err)
	}
	pool.SetMaxOpenConns(1)
	if err := db.AutoMigrate(&models.UserQuota{}, &models.UserStats{}, &models.UserDailyStats{}); err != nil {
		t.Fatal(err)
	}
	id := models.NewUUID()
	if err := db.Create(&models.UserQuota{UserID: id, ExportCount: count}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&models.UserQuota{}).Where("user_id = ?", id).Update("export_count", count).Error; err != nil {
		t.Fatal(err)
	}
	database.DB = db
	t.Cleanup(func() { database.DB = old; _ = pool.Close() })
	return string(id)
}

func TestConsumeExportDebitsQuotaAndTracksStats(t *testing.T) {
	userID := setupExportQuotaTest(t, 2)
	if err := consumeExport(userID); err != nil {
		t.Fatal(err)
	}
	var quota models.UserQuota
	if err := database.DB.Where("user_id = ?", userID).First(&quota).Error; err != nil {
		t.Fatal(err)
	}
	if quota.ExportCount != 1 {
		t.Fatalf("remaining exports = %d, want 1", quota.ExportCount)
	}
	var stats models.UserStats
	if err := database.DB.Where("user_id = ?", userID).First(&stats).Error; err != nil {
		t.Fatal(err)
	}
	if stats.TotalExports != 1 {
		t.Fatalf("total exports = %d, want 1", stats.TotalExports)
	}
	var daily models.UserDailyStats
	if err := database.DB.Where("user_id = ?", userID).First(&daily).Error; err != nil {
		t.Fatal(err)
	}
	if daily.ExportsCount != 1 {
		t.Fatalf("daily exports = %d, want 1", daily.ExportsCount)
	}
}

func TestConsumeExportRejectsExhaustedQuotaWithoutTracking(t *testing.T) {
	userID := setupExportQuotaTest(t, 0)
	if !errors.Is(checkExportQuota(userID), errExportExhausted) {
		t.Fatal("expected exhausted quota preflight")
	}
	if !errors.Is(consumeExport(userID), errExportExhausted) {
		t.Fatal("expected atomic debit to reject exhausted quota")
	}
	var stats int64
	if err := database.DB.Model(&models.UserStats{}).Count(&stats).Error; err != nil {
		t.Fatal(err)
	}
	if stats != 0 {
		t.Fatalf("stats rows = %d, want 0", stats)
	}
}
