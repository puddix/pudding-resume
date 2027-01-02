package handlers

import (
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

var errExportExhausted = errors.New("剩余导出次数不足，无法继续导出")

// Avoid expensive rendering when the account is already out of quota.
func checkExportQuota(userID string) error {
	if userID == "" {
		return nil
	}
	var count int64
	if err := database.DB.Model(&models.UserQuota{}).Where("user_id = ? AND export_count > 0", userID).Count(&count).Error; err != nil {
		return err
	}
	if count == 0 {
		return errExportExhausted
	}
	return nil
}

// Concurrent renders can pass the preflight together. Only release a result
// after the conditional debit and both activity counters have committed.
func consumeExport(userID string) error {
	if userID == "" {
		return nil
	}
	return database.DB.Transaction(func(tx *gorm.DB) error {
		result := tx.Model(&models.UserQuota{}).Where("user_id = ? AND export_count > 0", userID).
			Update("export_count", gorm.Expr("export_count - 1"))
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return errExportExhausted
		}

		now := time.Now()
		if err := tx.Clauses(clause.OnConflict{
			Columns: []clause.Column{{Name: "user_id"}},
			DoUpdates: clause.Assignments(map[string]any{
				"total_exports":  dailyStatsIncrementExpression("total_exports", 1),
				"last_active_at": now,
			}),
		}).Create(&models.UserStats{UserID: models.UUID(userID), TotalExports: 1, LastActiveAt: now}).Error; err != nil {
			return err
		}
		return upsertDailyStats(tx, userID, "exports_count", 1)
	})
}

func exportErrorResponse(err error) (int, string) {
	if errors.Is(err, errExportExhausted) {
		return http.StatusForbidden, errExportExhausted.Error()
	}
	log.Printf("export quota: %v", err)
	return http.StatusInternalServerError, "导出配额处理失败，请稍后重试"
}

func exportAllowed(c *gin.Context, err error) bool {
	if err == nil {
		return true
	}
	status, message := exportErrorResponse(err)
	c.JSON(status, gin.H{"message": message})
	return false
}

// RecordLocalExport authorizes a browser-generated file immediately before download.
func RecordLocalExport(c *gin.Context) {
	userID := middleware.GetUserID(c)
	if userID == "" {
		c.AbortWithStatus(http.StatusUnauthorized)
		return
	}
	if exportAllowed(c, consumeExport(userID)) {
		c.JSON(http.StatusOK, gin.H{"success": true})
	}
}
