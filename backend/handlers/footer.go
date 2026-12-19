package handlers

import (
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

const footerSettingsID = 1

func GetFooterSettings(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	var settings models.FooterSettings
	err := database.DB.First(&settings, footerSettingsID).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		// Only an unconfigured site should use the bundled defaults.
		c.JSON(http.StatusOK, gin.H{"footer": nil})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "读取页脚设置失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"footer": settings})
}

func UpdateFooterSettings(c *gin.Context) {
	var settings models.FooterSettings
	if err := c.ShouldBindJSON(&settings); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": "页脚设置格式错误"})
		return
	}
	if err := normalizeFooterSettings(&settings); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"message": err.Error()})
		return
	}
	settings.ID = footerSettingsID
	if err := database.DB.Clauses(clause.OnConflict{UpdateAll: true}).Create(&settings).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "保存页脚设置失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"footer": settings})
}

func normalizeFooterSettings(s *models.FooterSettings) error {
	if s.ExploreLinks == nil || len(s.ExploreLinks) > 10 {
		return errors.New("请提供探索链接列表，最多 10 条")
	}
	for i := range s.ExploreLinks {
		link := &s.ExploreLinks[i]
		link.URL = strings.TrimSpace(link.URL)
		if !validFooterURL(link.URL, true) {
			return errors.New("探索链接须为以 / 开头的站内路径或完整的 HTTP(S) 地址")
		}
		if !normalizeFooterText(&link.Label, 60) {
			return errors.New("链接名称最多 60 个字符，且不能包含控制字符")
		}
	}
	for _, name := range []*string{&s.ExploreTitle, &s.SocialTitle, &s.InfoTitle, &s.GitHubName} {
		if !normalizeFooterText(name, 60) {
			return errors.New("栏目标题和社交链接名称最多 60 个字符，且不能包含控制字符")
		}
	}
	if !normalizeFooterText(&s.ICPNumber, 100) || !normalizeFooterText(&s.PoliceNumber, 100) ||
		!normalizeFooterText(&s.Copyright, 300) {
		return errors.New("备案号最多 100 个字符，版权信息最多 300 个字符，且不能包含控制字符")
	}
	for _, address := range []*string{&s.GitHubURL, &s.QQGroupURL, &s.ICPURL, &s.PoliceURL} {
		*address = strings.TrimSpace(*address)
		if *address != "" && !validFooterURL(*address, false) {
			return errors.New("社交和备案链接须为完整的 HTTP(S) 地址")
		}
	}
	if s.QQGroupNumber != nil {
		number := strings.TrimSpace(*s.QQGroupNumber)
		if len(number) > 20 || strings.Trim(number, "0123456789") != "" {
			return errors.New("QQ 群号只能包含数字，最多 20 位")
		}
		s.QQGroupNumber = &number
	}
	s.Email = strings.TrimSpace(s.Email)
	if s.Email != "" && (len(s.Email) > 254 || !emailRegex.MatchString(s.Email)) {
		return errors.New("请输入有效的联系邮箱")
	}
	return nil
}

func normalizeFooterText(value *string, limit int) bool {
	*value = strings.TrimSpace(*value)
	return utf8.RuneCountInString(*value) <= limit && strings.IndexFunc(*value, unicode.IsControl) == -1
}

func validFooterURL(raw string, allowPath bool) bool {
	if raw == "" || len(raw) > 2048 || strings.Contains(raw, "\\") || strings.IndexFunc(raw, unicode.IsSpace) >= 0 {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil {
		return false
	}
	if allowPath && strings.HasPrefix(raw, "/") && !strings.HasPrefix(raw, "//") {
		return true
	}
	if port := u.Port(); port != "" {
		if _, err := strconv.ParseUint(port, 10, 16); err != nil {
			return false
		}
	}
	return (u.Scheme == "https" || u.Scheme == "http") && u.Hostname() != "" && u.User == nil
}
