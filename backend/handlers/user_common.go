package handlers

import (
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
	"strings"
)

type UpdateProfileRequest struct {
	Username string `json:"username" binding:"required"`
}

type UserProfileResponse struct {
	HasPassword            bool   `json:"has_password"`
	ID                     string `json:"id"`
	Username               string `json:"username"`
	Email                  string `json:"email"`
	Avatar                 string `json:"avatar"`
	Role                   string `json:"role"`
	MaxResumes             int    `json:"max_resumes"`
	UsedResumes            int64  `json:"used_resumes"`
	ExportCount            int    `json:"export_count"`
	PuddingBalance         *int64 `json:"pudding_balance"`
	AutoSaveInterval       int    `json:"auto_save_interval"`
	AiPolishEnabled        bool   `json:"ai_polish_enabled"`
	ThemeMode              string `json:"theme_mode"`
	Language               string `json:"language"`
	AiServiceApiUrl        string `json:"ai_service_api_url"`
	AiServiceModel         string `json:"ai_service_model"`
	LocalStorageEnabled    bool   `json:"local_storage_enabled"`
	LocalStoragePath       string `json:"local_storage_path"`
	AutoScrollSection      bool   `json:"auto_scroll_section"`
	ExportJsonWithSettings bool   `json:"export_json_with_settings"`
	QuotaUpdatedAt         string `json:"quota_updated_at"`
	CreatedAt              string `json:"created_at"`
	LastLoginAt            string `json:"last_login_at"`
	EmailVerifiedAt        string `json:"email_verified_at"`
}

type UpdatePreferencesRequest struct {
	AutoSaveInterval *int    `json:"auto_save_interval"`
	AiPolishEnabled  *bool   `json:"ai_polish_enabled"`
	ThemeMode        *string `json:"theme_mode"`
	Language         *string `json:"language"`
	AiServiceApiUrl  *string `json:"ai_service_api_url"`
	AiServiceModel   *string `json:"ai_service_model"`
	// 鏈湴瀛樺偍鍋忓ソ
	LocalStorageEnabled *bool   `json:"local_storage_enabled"`
	LocalStoragePath    *string `json:"local_storage_path"`
	// 瀵煎嚭鍋忓ソ
	AutoScrollSection      *bool `json:"auto_scroll_section"`
	ExportJsonWithSettings *bool `json:"export_json_with_settings"`
}

type AvatarResponse struct {
	AvatarURL string `json:"avatar_url"`
}

type ChangePasswordRequest struct {
	OldPassword string `json:"old_password"`
	NewPassword string `json:"new_password" binding:"required"`
}

// --- Helpers ---

func normalizeThemeMode(mode string) string {
	switch mode {
	case "light", "dark", "system":
		return mode
	default:
		return "system"
	}
}

func normalizeLanguage(lang string) string {
	switch lang {
	case "zh-CN", "en-US":
		return lang
	default:
		return "zh-CN"
	}
}

// buildAvatarURL constructs the full URL for an avatar path.
func buildAvatarURL(avatarPath string) string {
	if avatarPath == "" {
		return ""
	}
	// avatarPath is stored as relative, e.g. "avatars/uuid.jpg"
	return "/api/" + strings.ReplaceAll(avatarPath, "\\", "/")
}

// formatUserProfile converts a User model to the profile response format.
func formatUserProfile(user *models.User) UserProfileResponse {
	// Count user's current resumes
	var usedResumes int64
	database.DB.Model(&models.Resume{}).Where("user_id = ?", user.ID).Count(&usedResumes)

	// Fetch quota data
	var quota models.UserQuota
	database.DB.Where("user_id = ?", user.ID).First(&quota)

	// Leave the snapshot unavailable if a legacy account has no wallet yet.
	var wallet models.PuddingWallet
	var balance *int64
	result := database.DB.Select("balance").Where("user_id = ?", user.ID).Find(&wallet)
	if result.Error == nil && result.RowsAffected > 0 {
		balance = &wallet.Balance
	}

	// Fetch preference data
	var pref models.UserPreference
	database.DB.Where("user_id = ?", user.ID).First(&pref)

	return UserProfileResponse{
		HasPassword:            user.Password != "",
		ID:                     string(user.ID),
		Username:               user.Username,
		Email:                  user.Email,
		Avatar:                 buildAvatarURL(user.Avatar),
		Role:                   user.Role,
		MaxResumes:             quota.MaxResumes,
		UsedResumes:            usedResumes,
		ExportCount:            quota.ExportCount,
		PuddingBalance:         balance,
		AutoSaveInterval:       pref.AutoSaveInterval,
		AiPolishEnabled:        pref.AiPolishEnabled,
		ThemeMode:              normalizeThemeMode(pref.ThemeMode),
		Language:               normalizeLanguage(pref.Language),
		AiServiceApiUrl:        pref.AiServiceApiUrl,
		AiServiceModel:         pref.AiServiceModel,
		LocalStorageEnabled:    pref.LocalStorageEnabled,
		LocalStoragePath:       pref.LocalStoragePath,
		AutoScrollSection:      pref.AutoScrollSection,
		ExportJsonWithSettings: pref.ExportJsonWithSettings,
		QuotaUpdatedAt: func() string {
			if !quota.UpdatedAt.IsZero() {
				return quota.UpdatedAt.Format("2006-01-02 15:04")
			}
			return ""
		}(),
		CreatedAt: user.CreatedAt.Format("2006-01-02 15:04"),
		LastLoginAt: func() string {
			if user.LastLoginAt != nil {
				return user.LastLoginAt.Format("2006-01-02 15:04")
			}
			return ""
		}(),
		EmailVerifiedAt: func() string {
			if user.EmailVerifiedAt != nil {
				return user.EmailVerifiedAt.Format("2006-01-02 15:04")
			}
			return ""
		}(),
	}
}

// --- Handlers ---

// GetProfile handles GET /api/user/profile (requires auth)
