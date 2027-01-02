package handlers

import (
	"fmt"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func dailyStatsIncrementExpression(field string, increment int64) clause.Expr {
	return clause.Expr{
		SQL: "? + ?",
		Vars: []any{
			clause.Column{Table: clause.CurrentTable, Name: field},
			increment,
		},
	}
}

func dailyStatsUpsertUpdates(field string, increment int64) map[string]any {
	updates := map[string]any{
		field: dailyStatsIncrementExpression(field, increment),
	}
	if field == "editing_seconds" {
		updates["edit_count"] = dailyStatsIncrementExpression("edit_count", 1)
	}
	return updates
}

func UpsertDailyStats(userID string, field string, increment int64) {
	if err := upsertDailyStats(database.DB, userID, field, increment); err != nil {
		fmt.Printf("UpsertDailyStats: %v\n", err)
	}
}

func upsertDailyStats(db *gorm.DB, userID string, field string, increment int64) error {
	today := time.Now().Format("2006-01-02")

	entry := models.UserDailyStats{
		UserID: models.UUID(userID),
		Date:   today,
	}
	switch field {
	case "resumes_created":
		entry.ResumesCreated = int(increment)
	case "exports_count":
		entry.ExportsCount = int(increment)
	case "editing_seconds":
		entry.EditingSeconds = increment
		// Every successful resume save adds a fixed 60 seconds through this path.
		// Keep the explicit save count in sync with the existing activity record.
		entry.EditCount = 1
	case "edit_count":
		entry.EditCount = int(increment)
	default:
		return fmt.Errorf("unknown field %s", field)
	}

	return db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "user_id"}, {Name: "date"}},
		DoUpdates: clause.Assignments(dailyStatsUpsertUpdates(field, increment)),
	}).Create(&entry).Error
}
