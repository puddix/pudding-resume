package handlers

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

func RegisterIdentityRoutes(auth, user *gin.RouterGroup, cfg *config.Config) {
	if cfg.GitHubEnabled {
		auth.POST("/github/start", githubStart(cfg))
		user.POST("/github/start", githubStart(cfg))
		auth.GET("/github/callback", githubCallback(cfg))
	}
	if cfg.PasskeyEnabled {
		registerPasskeys(auth, user, cfg)
	}
	user.GET("/identities", listIdentities)
	user.DELETE("/identities/:id", removeIdentity(cfg))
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
	if database.DB.Where("user_id = ?", uid).Find(&identities).Error != nil || database.DB.Where("user_id = ?", uid).Order("created_at").Find(&keys).Error != nil {
		respondError(c, 500, "无法加载登录方式")
		return
	}
	c.JSON(200, gin.H{"identities": identities, "passkeys": keys})
}

func removeIdentity(cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		uid, id := middleware.GetUserID(c), c.Param("id")
		err := database.DB.Transaction(func(tx *gorm.DB) error {
			var u models.User
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&u, "id = ?", uid).Error; err != nil {
				return err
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
		if err != nil {
			respondError(c, 409, "无法解绑，请确保至少保留一种可用的登录方式")
			return
		}
		c.JSON(200, gin.H{"ok": true})
	}
}
