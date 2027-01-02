package handlers

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/go-webauthn/webauthn/webauthn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
	"pudding-resume-backend/utils"
)

func RegisterIdentityRoutes(auth, user *gin.RouterGroup, cfg *config.Config) {
	if cfg.GitHubEnabled {
		auth.POST("/github/start", githubStart(cfg))
		user.POST("/github/start", githubStart(cfg))
		auth.GET("/github/callback", githubCallback(cfg))
	}
	var wa *webauthn.WebAuthn
	if cfg.PasskeyEnabled {
		wa = registerPasskeys(auth, user, cfg)
		user.PUT("/passkeys/:id", renamePasskey)
	}
	user.GET("/identities", listIdentities)
	user.DELETE("/identities/:id", removeIdentity(cfg, wa))
}

func digest(raw []byte) string { return fmt.Sprintf("%x", sha256.Sum256(raw)) }

func saveFlow(c *gin.Context, id, kind, data string) error {
	db := database.DB
	f := models.AuthFlow{ID: id, Kind: kind, Data: data, ExpiresAt: time.Now().Add(5 * time.Minute)}
	if uid := middleware.GetUserID(c); uid != "" {
		var user models.User
		if err := db.First(&user, "id = ?", uid).Error; err != nil {
			return err
		}
		f.UserID = &user.ID
		f.Version = user.TokenVersion
	}
	db.Where("expires_at < ?", time.Now()).Delete(&models.AuthFlow{})
	return db.Create(&f).Error
}

var errInvalidFlow = errors.New("invalid or expired authentication flow")

func consumeFlow(id, kind string) (models.AuthFlow, error) {
	var f models.AuthFlow
	db := database.DB
	if db.First(&f, "id = ? AND kind = ? AND expires_at > ?", id, kind, time.Now()).Error != nil || db.Delete(&f).RowsAffected != 1 {
		return f, errInvalidFlow
	}
	return f, nil
}

func listIdentities(c *gin.Context) {
	uid := middleware.GetUserID(c)
	var identities []models.UserIdentity
	var keys []models.UserPasskey
	if database.DB.Where("user_id = ?", uid).Find(&identities).Error != nil || database.DB.Select("id", "name", "created_at").Where("user_id = ?", uid).Order("created_at").Find(&keys).Error != nil {
		respondError(c, 500, "无法加载登录方式")
		return
	}
	c.JSON(200, gin.H{"identities": identities, "passkeys": keys})
}

func renamePasskey(c *gin.Context) {
	var req struct {
		Name string `json:"name"`
	}
	if c.ShouldBindJSON(&req) != nil {
		respondError(c, 400, "名称无效")
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" || utf8.RuneCountInString(name) > 40 {
		respondError(c, 400, "名称长度应为 1 到 40 个字符")
		return
	}
	var key models.UserPasskey
	if database.DB.First(&key, "id = ? AND user_id = ?", c.Param("id"), middleware.GetUserID(c)).Error != nil {
		respondError(c, 404, "未找到通行密钥")
		return
	}
	if database.DB.Model(&key).Where("user_id = ?", key.UserID).Update("name", name).Error != nil {
		respondError(c, 500, "重命名失败")
		return
	}
	c.JSON(200, gin.H{"name": name})
}

func removeIdentity(cfg *config.Config, wa *webauthn.WebAuthn) gin.HandlerFunc {
	return func(c *gin.Context) {
		uid, id := middleware.GetUserID(c), c.Param("id")
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 128<<10)
		var proof struct {
			Password string `json:"password"`
		}
		var flow models.AuthFlow
		if challenge := c.Query("challenge"); challenge != "" {
			var err error
			flow, err = consumeFlow(challenge, "unlink")
			if err != nil || wa == nil || flow.UserID == nil || string(*flow.UserID) != uid || c.GetHeader("Origin") != cfg.PasskeyOrigin {
				respondError(c, 403, "验证失败")
				return
			}
		} else if c.ShouldBindJSON(&proof) != nil || proof.Password == "" {
			respondError(c, 403, "请验证身份")
			return
		}
		err := database.DB.Transaction(func(tx *gorm.DB) error {
			var u models.User
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&u, "id = ?", uid).Error; err != nil {
				return err
			}
			if flow.ID != "" {
				if flow.Version != u.TokenVersion || verifyUnlink(c, tx, wa, flow, id) != nil {
					return errInvalidFlow
				}
			} else if u.Password == "" || !utils.CheckPassword(proof.Password, u.Password) {
				return errInvalidFlow
			}
			var removed int64
			for _, m := range []any{&models.UserIdentity{}, &models.UserPasskey{}} {
				result := tx.Where("user_id = ? AND id = ?", uid, id).Delete(m)
				if result.Error != nil {
					return result.Error
				}
				removed += result.RowsAffected
			}
			if removed != 1 {
				return gorm.ErrRecordNotFound
			}
			if u.Password != "" {
				return nil
			}
			var github, keys int64
			if cfg.GitHubEnabled {
				if err := tx.Model(&models.UserIdentity{}).Where("user_id = ? AND provider = ?", uid, "github").Count(&github).Error; err != nil {
					return err
				}
			}
			if cfg.PasskeyEnabled {
				if err := tx.Model(&models.UserPasskey{}).Where("user_id = ?", uid).Count(&keys).Error; err != nil {
					return err
				}
			}
			if github+keys == 0 {
				return errors.New("last login method")
			}
			return nil
		})
		if errors.Is(err, errInvalidFlow) {
			respondError(c, 403, "身份验证失败")
			return
		}
		if err != nil {
			respondError(c, 409, "无法解绑，请确保至少保留一种可用的登录方式")
			return
		}
		c.JSON(200, gin.H{"ok": true})
	}
}
