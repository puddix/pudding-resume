package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
	"pudding-resume-backend/services"
	"pudding-resume-backend/utils"
)

// Send to any valid address: the response and delivery path do not disclose account existence.
func SendPasswordResetCode(cfg *config.Config, codes EmailCodeService) gin.HandlerFunc {
	return func(c *gin.Context) {
		if codes == nil {
			respondError(c, 503, "密码找回服务暂不可用，请联系管理员")
			return
		}
		var req SendRegistrationCodeRequest
		if c.ShouldBindJSON(&req) != nil || !emailRegex.MatchString(normalizeEmail(req.Email)) || len(req.Email) > 254 {
			respondError(c, 400, "请输入有效的邮箱地址")
			return
		}
		if err := codes.SendRegistrationCode(c.Request.Context(), normalizeEmail(req.Email), c.ClientIP()); err != nil {
			var limit *services.RateLimitError
			if errors.As(err, &limit) {
				seconds := max(1, int(limit.RetryAfter/time.Second))
				c.Header("Retry-After", strconv.Itoa(seconds))
				c.JSON(429, gin.H{"message": "发送过于频繁，请稍后重试", "retry_after": seconds})
				return
			}
			respondError(c, 503, "验证码发送失败，请稍后重试")
			return
		}
		cooldown, err := time.ParseDuration(cfg.EmailCodeCooldown)
		if err != nil || cooldown <= 0 {
			cooldown = time.Minute
		}
		c.JSON(200, gin.H{"message": "验证码已发送，请检查邮箱", "retry_after": max(1, int(cooldown/time.Second))})
	}
}

func VerifyPasswordResetCode(cfg *config.Config, codes EmailCodeService) gin.HandlerFunc {
	return func(c *gin.Context) {
		if codes == nil {
			respondError(c, 503, "密码找回服务暂不可用，请联系管理员")
			return
		}
		var req VerifyRegistrationCodeRequest
		if c.ShouldBindJSON(&req) != nil || !emailRegex.MatchString(normalizeEmail(req.Email)) || !verificationCodeRegex.MatchString(req.Code) {
			respondError(c, 400, "请填写有效邮箱和 6 位验证码")
			return
		}
		ticket, err := codes.ExchangeRegistrationCode(c.Request.Context(), normalizeEmail(req.Email), req.Code)
		if err != nil {
			if errors.Is(err, services.ErrCodeInvalid) || errors.Is(err, services.ErrCodeAttemptsExceeded) {
				respondError(c, 400, "验证码错误或已过期，请重新获取")
				return
			}
			respondError(c, 503, "验证服务暂不可用，请稍后重试")
			return
		}
		ttl := parseExpiration(cfg.RegistrationTicketTTL, 10*time.Minute)
		c.Header("Cache-Control", "no-store")
		c.JSON(200, gin.H{"reset_ticket": ticket, "expires_in": int(ttl / time.Second)})
	}
}

func ResetForgottenPassword(cfg *config.Config, codes EmailCodeService) gin.HandlerFunc {
	return func(c *gin.Context) {
		if codes == nil {
			respondError(c, 503, "密码找回服务暂不可用，请联系管理员")
			return
		}
		var req struct {
			Email    string `json:"email"`
			Ticket   string `json:"reset_ticket"`
			Password string `json:"new_password"`
		}
		if c.ShouldBindJSON(&req) != nil || !emailRegex.MatchString(normalizeEmail(req.Email)) || strings.TrimSpace(req.Ticket) == "" {
			respondError(c, 400, "请先完成邮箱验证")
			return
		}
		if utf8.RuneCountInString(req.Password) < 6 || len(req.Password) > 72 {
			respondError(c, 400, "新密码至少 6 个字符，且不超过 72 字节")
			return
		}
		email := normalizeEmail(req.Email)
		// Consume the email-bound proof atomically before changing the password.
		if err := codes.ConsumeRegistrationTicket(c.Request.Context(), email, req.Ticket); err != nil {
			if errors.Is(err, services.ErrRegistrationTicketInvalid) {
				respondError(c, 410, "验证已失效，请重新获取验证码")
			} else {
				respondError(c, 503, "验证服务暂不可用，请稍后重试")
			}
			return
		}
		var user models.User
		if err := database.DB.Where("LOWER(email) = ?", email).First(&user).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				respondError(c, 400, "该邮箱没有可重置的账号，请先注册")
				return
			}
			respondError(c, 500, "重置失败，请重新获取验证码后重试")
			return
		}
		hash, err := utils.HashPassword(req.Password)
		if err != nil {
			respondError(c, 500, "重置失败，请重新获取验证码后重试")
			return
		}
		result := database.DB.Model(&models.User{}).Where("id = ? AND token_version = ?", user.ID, user.TokenVersion).Updates(map[string]any{
			"password": hash, "token_version": gorm.Expr("token_version + 1"),
		})
		if result.Error != nil || result.RowsAffected != 1 {
			respondError(c, 409, "账号状态已变化，请重新获取验证码后重试")
			return
		}
		clearRefreshTokenCookie(c, cfg.CookieSecure)
		c.JSON(http.StatusOK, gin.H{"message": "密码重置成功，请使用新密码登录"})
	}
}
