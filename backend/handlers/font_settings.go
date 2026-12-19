package handlers

import (
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"unicode"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm/clause"

	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

const fontSettingsID = 1

type fontSettingsPayload struct {
	CDNBaseURL string `json:"font_cdn_base_url"`
}

// CurrentFontCDNBaseURL returns the database override when one exists and
// falls back to the deployment environment value for an unconfigured site.
func CurrentFontCDNBaseURL(cfg *config.Config) string {
	return database.GetFontCDNBaseURL(cfg)
}

// GetFontSettings is public so the browser can load the CDN URL at runtime.
func GetFontSettings(cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.JSON(http.StatusOK, fontSettingsPayload{CDNBaseURL: CurrentFontCDNBaseURL(cfg)})
	}
}

func UpdateFontSettings(c *gin.Context) {
	var payload fontSettingsPayload
	if err := c.ShouldBindJSON(&payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "字体 CDN 地址格式错误"})
		return
	}

	urlValue, err := normalizeFontCDNBaseURL(payload.CDNBaseURL)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": err.Error()})
		return
	}
	settings := models.FontSettings{ID: fontSettingsID, CDNBaseURL: urlValue}
	if database.DB == nil || database.DB.Clauses(clause.OnConflict{UpdateAll: true}).Create(&settings).Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "保存字体 CDN 地址失败"})
		return
	}
	c.JSON(http.StatusOK, fontSettingsPayload{CDNBaseURL: settings.CDNBaseURL})
}

func normalizeFontCDNBaseURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", nil
	}
	if len(raw) > 2048 || strings.Contains(raw, "\\") || strings.IndexFunc(raw, unicode.IsSpace) >= 0 {
		return "", errors.New("字体 CDN 地址长度不能超过 2048，且不能包含空白字符")
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return "", errors.New("字体 CDN 地址须为不带查询参数的完整 HTTP(S) 地址")
	}
	if port := u.Port(); port != "" {
		if _, err := strconv.ParseUint(port, 10, 16); err != nil {
			return "", errors.New("字体 CDN 地址中的端口无效")
		}
	}
	return strings.TrimRight(raw, "/"), nil
}
