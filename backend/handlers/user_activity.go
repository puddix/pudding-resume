package handlers

import (
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

type userActivityDay struct {
	Date               string `json:"date"`
	EditCount          int    `json:"edit_count"`
	EditCountEstimated bool   `json:"edit_count_estimated"`
}

type userActivityResponse struct {
	Heatmap    []userActivityDay `json:"heatmap"`
	TotalEdits int64             `json:"total_edits"`
	ActiveDays int64             `json:"active_days"`
}

func GetUserActivity(c *gin.Context) {
	userID := middleware.GetUserID(c)
	if userID == "" {
		respondError(c, http.StatusUnauthorized, "未登录，请先登录")
		return
	}

	now := time.Now()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	start := today.AddDate(0, 0, -((int(today.Weekday())+6)%7)-52*7)
	end := today.AddDate(0, 0, 1)

	var rows []userActivityDay
	if err := database.DB.Model(&models.UserDailyStats{}).
		Where("user_id = ? AND date >= ? AND date < ? AND edit_count > 0", userID, start.Format("2006-01-02"), end.Format("2006-01-02")).
		Select(fmt.Sprintf("%s AS date, edit_count, edit_count_estimated", dateOnlyExpression(database.DB.Dialector.Name(), "user_daily_stats.date"))).
		Order("user_daily_stats.date ASC").
		Scan(&rows).Error; err != nil {
		respondError(c, http.StatusInternalServerError, "获取简历修改统计失败")
		return
	}

	if rows == nil {
		rows = make([]userActivityDay, 0)
	}
	response := userActivityResponse{Heatmap: rows}
	for _, row := range rows {
		response.TotalEdits += int64(row.EditCount)
		response.ActiveDays++
	}
	c.JSON(http.StatusOK, response)
}
