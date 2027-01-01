package handlers

import (
	"github.com/gin-gonic/gin"
	"net/http"
	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
	"strings"
)

func GetPreferences(c *gin.Context) {
	userID := middleware.GetUserID(c)
	if userID == "" {
		respondError(c, http.StatusUnauthorized, "未登录，请先登录")
		return
	}

	var pref models.UserPreference
	if err := database.DB.Where("user_id = ?", userID).First(&pref).Error; err != nil {
		respondError(c, http.StatusInternalServerError, "服务器内部错误")
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"auto_save_interval":        pref.AutoSaveInterval,
		"ai_polish_enabled":         pref.AiPolishEnabled,
		"theme_mode":                normalizeThemeMode(pref.ThemeMode),
		"language":                  normalizeLanguage(pref.Language),
		"ai_service_api_url":        pref.AiServiceApiUrl,
		"ai_service_model":          pref.AiServiceModel,
		"local_storage_enabled":     pref.LocalStorageEnabled,
		"local_storage_path":        pref.LocalStoragePath,
		"auto_scroll_section":       pref.AutoScrollSection,
		"export_json_with_settings": pref.ExportJsonWithSettings,
	})
}

// UpdatePreferences handles PUT /api/user/preferences (requires auth)
func UpdatePreferences(c *gin.Context) {
	userID := middleware.GetUserID(c)
	if userID == "" {
		respondError(c, http.StatusUnauthorized, "未登录，请先登录")
		return
	}

	var req UpdatePreferencesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, "请求参数格式错误")
		return
	}

	updates := map[string]any{}

	if req.AutoSaveInterval != nil {
		// Validate: only allow specific values
		interval := *req.AutoSaveInterval
		validIntervals := map[int]bool{0: true, 30: true, 60: true, 120: true, 300: true}
		if !validIntervals[interval] {
			respondError(c, http.StatusBadRequest, "无效的自动保存间隔，可选值：0（关闭）/ 30 / 60 / 120 / 300")
			return
		}
		updates["auto_save_interval"] = interval
	}

	if req.AiPolishEnabled != nil {
		updates["ai_polish_enabled"] = *req.AiPolishEnabled
	}

	if req.ThemeMode != nil {
		mode := normalizeThemeMode(*req.ThemeMode)
		if mode != *req.ThemeMode {
			respondError(c, http.StatusBadRequest, "主题模式仅支持 light / dark / system")
			return
		}
		updates["theme_mode"] = mode
	}

	if req.Language != nil {
		lang := normalizeLanguage(*req.Language)
		if lang != *req.Language {
			respondError(c, http.StatusBadRequest, "界面语言仅支持 zh-CN / en-US")
			return
		}
		updates["language"] = lang
	}

	if req.AiServiceApiUrl != nil {
		// Basic URL validation: allow empty string or valid URL
		if *req.AiServiceApiUrl != "" {
			if !strings.HasPrefix(*req.AiServiceApiUrl, "http://") && !strings.HasPrefix(*req.AiServiceApiUrl, "https://") {
				respondError(c, http.StatusBadRequest, "API 地址需以 http:// 或 https:// 开头")
				return
			}
		}
		updates["ai_service_api_url"] = *req.AiServiceApiUrl
	}

	if req.AiServiceModel != nil {
		updates["ai_service_model"] = *req.AiServiceModel
	}

	// 本地存储偏好
	if req.LocalStorageEnabled != nil {
		updates["local_storage_enabled"] = *req.LocalStorageEnabled
	}
	if req.LocalStoragePath != nil {
		updates["local_storage_path"] = *req.LocalStoragePath
	}

	if req.AutoScrollSection != nil {
		updates["auto_scroll_section"] = *req.AutoScrollSection
	}

	// 导出偏好
	if req.ExportJsonWithSettings != nil {
		updates["export_json_with_settings"] = *req.ExportJsonWithSettings
	}

	if len(updates) == 0 {
		respondError(c, http.StatusBadRequest, "请至少提供一项偏好设置")
		return
	}

	if err := database.DB.Model(&models.UserPreference{}).Where("user_id = ?", userID).Updates(updates).Error; err != nil {
		respondError(c, http.StatusInternalServerError, "偏好设置更新失败，请稍后重试")
		return
	}

	// Return updated preferences
	var pref models.UserPreference
	database.DB.Where("user_id = ?", userID).First(&pref)
	c.JSON(http.StatusOK, gin.H{
		"auto_save_interval":        pref.AutoSaveInterval,
		"ai_polish_enabled":         pref.AiPolishEnabled,
		"theme_mode":                normalizeThemeMode(pref.ThemeMode),
		"language":                  normalizeLanguage(pref.Language),
		"ai_service_api_url":        pref.AiServiceApiUrl,
		"ai_service_model":          pref.AiServiceModel,
		"local_storage_enabled":     pref.LocalStorageEnabled,
		"local_storage_path":        pref.LocalStoragePath,
		"auto_scroll_section":       pref.AutoScrollSection,
		"export_json_with_settings": pref.ExportJsonWithSettings,
	})
}

// UpsertDailyStats increments the daily stats for the given user and field.
// GORM translates the upsert clause for PostgreSQL and MySQL.
