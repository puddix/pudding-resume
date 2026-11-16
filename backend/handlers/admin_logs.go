package handlers

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"pudding-resume-backend/services"
)

// GetAdminLogs returns a filtered snapshot of recent process-local backend logs.
func GetAdminLogs(store *services.LogStore) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		limit, _ := strconv.Atoi(c.DefaultQuery("limit", "200"))
		after, _ := strconv.ParseUint(c.Query("after"), 10, 64)
		filter, ok := adminLogFilter(c)
		if !ok {
			return
		}
		filter.Limit = limit
		filter.After = after
		c.JSON(http.StatusOK, store.Snapshot(filter))
	}
}

// DownloadAdminLogs exports the complete matching process-local log buffer.
func DownloadAdminLogs(store *services.LogStore) gin.HandlerFunc {
	return func(c *gin.Context) {
		filter, ok := adminLogFilter(c)
		if !ok {
			return
		}
		filename := fmt.Sprintf("pudding-backend-logs-%s.log", time.Now().Format("20060102-150405"))
		c.Header("Cache-Control", "no-store")
		c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
		c.Data(http.StatusOK, "text/plain; charset=utf-8", []byte(store.PlainText(filter)))
	}
}

func adminLogFilter(c *gin.Context) (services.LogFilter, bool) {
	level := strings.ToLower(strings.TrimSpace(c.Query("level")))
	source := strings.ToLower(strings.TrimSpace(c.Query("source")))
	if !oneOf(level, "", "debug", "info", "warn", "error") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bad Request", "message": "无效的日志级别"})
		return services.LogFilter{}, false
	}
	if !oneOf(source, "", "app", "http") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bad Request", "message": "无效的日志来源"})
		return services.LogFilter{}, false
	}
	return services.LogFilter{Level: level, Source: source, Query: c.Query("query")}, true
}

func oneOf(value string, allowed ...string) bool {
	for _, item := range allowed {
		if value == item {
			return true
		}
	}
	return false
}
