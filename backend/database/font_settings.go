package database

import (
	"errors"

	"gorm.io/gorm"

	"pudding-resume-backend/config"
	"pudding-resume-backend/models"
)

const fontSettingsID uint = 1

// GetFontCDNBaseURL reads the runtime override. A missing row keeps the
// deployment environment value as the default.
func GetFontCDNBaseURL(cfg *config.Config) string {
	if DB == nil {
		return cfg.FontCDNBaseURL
	}
	var settings models.FontSettings
	err := DB.First(&settings, fontSettingsID).Error
	if err == nil {
		return settings.CDNBaseURL
	}
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return cfg.FontCDNBaseURL
	}
	return cfg.FontCDNBaseURL
}
