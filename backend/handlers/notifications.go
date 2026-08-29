package handlers

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

type notificationInput struct {
	Title       string     `json:"title"`
	Content     string     `json:"content"`
	Category    string     `json:"category"`
	Status      string     `json:"status"`
	PublishedAt *time.Time `json:"published_at"`
	ExpiresAt   *time.Time `json:"expires_at"`
}

type notificationReadInput struct {
	NotificationIDs []string `json:"notification_ids"`
}

type publishedNotificationResponse struct {
	models.Notification
	IsRead bool `json:"is_read"`
}

func visibleNotifications(db *gorm.DB, now time.Time) *gorm.DB {
	return db.Where(
		"status = ? AND published_at IS NOT NULL AND published_at <= ? AND (expires_at IS NULL OR expires_at > ?)",
		"published", now, now,
	)
}

// ListPublishedNotifications returns only announcements visible at the current time.
func ListPublishedNotifications(c *gin.Context) {
	now := time.Now()
	var entries []models.Notification
	err := visibleNotifications(database.DB, now).
		Order("published_at DESC, created_at DESC").Limit(50).Find(&entries).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "获取通知失败"})
		return
	}

	readIDs := make(map[models.UUID]struct{})
	if userID := middleware.GetUserID(c); userID != "" && len(entries) > 0 {
		notificationIDs := make([]models.UUID, 0, len(entries))
		for _, entry := range entries {
			notificationIDs = append(notificationIDs, entry.ID)
		}
		var reads []models.NotificationRead
		if err := database.DB.Select("notification_id").
			Where("user_id = ? AND notification_id IN ?", userID, notificationIDs).
			Find(&reads).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"message": "获取通知已读状态失败"})
			return
		}
		for _, read := range reads {
			readIDs[read.NotificationID] = struct{}{}
		}
	}

	responses := make([]publishedNotificationResponse, 0, len(entries))
	for _, entry := range entries {
		_, isRead := readIDs[entry.ID]
		responses = append(responses, publishedNotificationResponse{Notification: entry, IsRead: isRead})
	}
	c.JSON(http.StatusOK, gin.H{"notifications": responses})
}

// MarkNotificationsRead records read receipts for one or more currently visible
// notifications. Duplicate calls are safe and preserve the original read time.
func MarkNotificationsRead(c *gin.Context) {
	var input notificationReadInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "通知已读请求格式错误"})
		return
	}

	notificationIDs, err := normalizeNotificationIDs(input.NotificationIDs)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": err.Error()})
		return
	}

	now := time.Now()
	var visibleIDs []models.UUID
	if err := visibleNotifications(database.DB.Model(&models.Notification{}), now).
		Where("id IN ?", notificationIDs).Pluck("id", &visibleIDs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "读取通知失败"})
		return
	}

	reads := make([]models.NotificationRead, 0, len(visibleIDs))
	for _, notificationID := range visibleIDs {
		reads = append(reads, models.NotificationRead{
			UserID:         models.UUID(middleware.GetUserID(c)),
			NotificationID: notificationID,
			ReadAt:         now,
		})
	}
	if len(reads) > 0 {
		if err := database.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&reads).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"message": "保存通知已读状态失败"})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{"read_notification_ids": visibleIDs})
}

func normalizeNotificationIDs(values []string) ([]models.UUID, error) {
	if len(values) == 0 {
		return nil, errors.New("请至少选择一条通知")
	}
	if len(values) > 50 {
		return nil, errors.New("一次最多标记 50 条通知")
	}

	seen := make(map[models.UUID]struct{}, len(values))
	ids := make([]models.UUID, 0, len(values))
	for _, value := range values {
		value = strings.TrimSpace(value)
		if _, err := uuid.Parse(value); err != nil {
			return nil, errors.New("通知 ID 格式错误")
		}
		id := models.UUID(value)
		if _, exists := seen[id]; exists {
			continue
		}
		seen[id] = struct{}{}
		ids = append(ids, id)
	}
	return ids, nil
}

func ListAdminNotifications(c *gin.Context) {
	var entries []models.Notification
	if err := database.DB.Order("created_at DESC").Find(&entries).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "获取通知列表失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"notifications": entries})
}

func CreateAdminNotification(c *gin.Context) {
	var input notificationInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "通知 JSON 格式错误"})
		return
	}
	entry, err := buildNotification(input)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": err.Error()})
		return
	}
	if err := database.DB.Create(&entry).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "创建通知失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"notification": entry})
}

func UpdateAdminNotification(c *gin.Context) {
	var entry models.Notification
	if err := database.DB.First(&entry, "id = ?", c.Param("id")).Error; errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusNotFound, gin.H{"message": "通知不存在"})
		return
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "读取通知失败"})
		return
	}
	var input notificationInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "通知 JSON 格式错误"})
		return
	}
	updated, err := buildNotification(input)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": err.Error()})
		return
	}
	updates := map[string]any{
		"title": updated.Title, "content": updated.Content, "category": updated.Category,
		"status": updated.Status, "published_at": updated.PublishedAt, "expires_at": updated.ExpiresAt,
	}
	if err := database.DB.Model(&entry).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "更新通知失败"})
		return
	}
	database.DB.First(&entry, "id = ?", entry.ID)
	c.JSON(http.StatusOK, gin.H{"notification": entry})
}

func PublishAdminNotification(c *gin.Context) {
	var entry models.Notification
	if err := database.DB.First(&entry, "id = ?", c.Param("id")).Error; errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusNotFound, gin.H{"message": "通知不存在"})
		return
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "读取通知失败"})
		return
	}
	now := time.Now()
	if err := database.DB.Model(&entry).Updates(map[string]any{"status": "published", "published_at": &now}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "发布通知失败"})
		return
	}
	database.DB.First(&entry, "id = ?", entry.ID)
	c.JSON(http.StatusOK, gin.H{"notification": entry})
}

func UnpublishAdminNotification(c *gin.Context) {
	result := database.DB.Model(&models.Notification{}).Where("id = ?", c.Param("id")).Update("status", "draft")
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "撤回通知失败"})
		return
	}
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"message": "通知不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "通知已撤回"})
}

func DeleteAdminNotification(c *gin.Context) {
	result := database.DB.Delete(&models.Notification{}, "id = ?", c.Param("id"))
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "删除通知失败"})
		return
	}
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"message": "通知不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "通知已删除"})
}

func buildNotification(input notificationInput) (models.Notification, error) {
	input.Title = strings.TrimSpace(input.Title)
	input.Content = strings.TrimSpace(input.Content)
	input.Category = strings.TrimSpace(input.Category)
	input.Status = strings.TrimSpace(input.Status)
	if input.Title == "" || len([]rune(input.Title)) > 120 {
		return models.Notification{}, errors.New("通知标题必填且不能超过 120 个字符")
	}
	if input.Content == "" || len([]rune(input.Content)) > 5000 {
		return models.Notification{}, errors.New("通知内容必填且不能超过 5000 个字符")
	}
	if input.Category == "" {
		input.Category = "notice"
	}
	if input.Category != "notice" && input.Category != "update" && input.Category != "maintenance" {
		return models.Notification{}, errors.New("通知类型无效")
	}
	if input.Status == "" {
		input.Status = "draft"
	}
	if input.Status != "draft" && input.Status != "published" {
		return models.Notification{}, errors.New("通知状态无效")
	}
	if input.Status == "published" && input.PublishedAt == nil {
		now := time.Now()
		input.PublishedAt = &now
	}
	if input.ExpiresAt != nil && input.PublishedAt != nil && !input.ExpiresAt.After(*input.PublishedAt) {
		return models.Notification{}, errors.New("过期时间必须晚于发布时间")
	}
	return models.Notification{
		Title: input.Title, Content: input.Content, Category: input.Category, Status: input.Status,
		PublishedAt: input.PublishedAt, ExpiresAt: input.ExpiresAt,
	}, nil
}
