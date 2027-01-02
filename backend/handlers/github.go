package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/github"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

const githubPath = "/api/auth/github/callback"
const githubCookie = "pudding_github"

func githubOAuth(cfg *config.Config) *oauth2.Config {
	return &oauth2.Config{
		ClientID:     cfg.GitHubClientID,
		ClientSecret: cfg.GitHubClientSecret,
		Endpoint:     github.Endpoint,
		RedirectURL:  cfg.GitHubOrigin + githubPath,
		Scopes:       []string{"user:email"},
	}
}

func githubStart(cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.GetHeader("Origin") != cfg.GitHubOrigin {
			respondError(c, 403, "来源不匹配")
			return
		}
		state, verifier := oauth2.GenerateVerifier(), oauth2.GenerateVerifier()
		if saveFlow(c, digest([]byte(state+verifier)), "github", "") != nil {
			respondError(c, 500, "无法启动 GitHub 授权")
			return
		}
		c.SetSameSite(http.SameSiteLaxMode)
		c.SetCookie(githubCookie, verifier, 300, githubPath, "", strings.HasPrefix(cfg.GitHubOrigin, "https://"), true)
		c.JSON(200, gin.H{"url": githubOAuth(cfg).AuthCodeURL(state, oauth2.S256ChallengeOption(verifier))})
	}
}

func githubGet(ctx context.Context, client *http.Client, path string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.github.com"+path, nil)
	if err != nil {
		return err
	}
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return errors.New("github request failed")
	}
	return json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(out)
}

type githubEmail struct {
	Email             string
	Primary, Verified bool
}

func primaryEmail(emails []githubEmail) string {
	for _, e := range emails {
		mail := normalizeEmail(e.Email)
		if e.Primary && e.Verified && len(mail) <= 128 && emailRegex.MatchString(mail) {
			return mail
		}
	}
	return ""
}

func githubCallback(cfg *config.Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.Header("Referrer-Policy", "no-referrer")
		redirect := func(status string) {
			path := "/"
			if status == "linked" {
				path = "/profile?tab=security&github=" + status
				c.Redirect(303, cfg.GitHubOrigin+path)
				return
			}
			c.Redirect(303, cfg.GitHubOrigin+path+"?github="+status)
		}
		verifier, err := c.Cookie(githubCookie)
		if err != nil || verifier == "" || c.Query("state") == "" {
			redirect("failed")
			return
		}
		flow, err := consumeFlow(digest([]byte(c.Query("state")+verifier)), "github")
		if err != nil {
			redirect("failed")
			return
		}
		c.SetCookie(githubCookie, "", -1, githubPath, "", strings.HasPrefix(cfg.GitHubOrigin, "https://"), true)
		if c.Query("code") == "" {
			redirect("failed")
			return
		}
		ctx, cancel := context.WithTimeout(c.Request.Context(), 15*time.Second)
		defer cancel()
		oauth := githubOAuth(cfg)
		token, err := oauth.Exchange(ctx, c.Query("code"), oauth2.VerifierOption(verifier))
		if err != nil {
			redirect("failed")
			return
		}
		client := oauth.Client(ctx, token)
		var account struct {
			ID    int64
			Login string
		}
		if githubGet(ctx, client, "/user", &account) != nil || account.ID <= 0 || account.Login == "" {
			redirect("failed")
			return
		}
		identity := models.UserIdentity{Provider: "github", Subject: strconv.FormatInt(account.ID, 10), Label: account.Login}
		var user models.User
		db := database.DB
		if flow.UserID != nil {
			err = db.Transaction(func(tx *gorm.DB) error {
				if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&user, "id = ? AND token_version = ?", *flow.UserID, flow.Version).Error; err != nil {
					return err
				}
				identity.UserID = user.ID
				return tx.Create(&identity).Error
			})
			if err != nil {
				redirect("conflict")
				return
			}
			redirect("linked")
			return
		}
		err = db.First(&identity, "provider = ? AND subject = ?", identity.Provider, identity.Subject).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			var emails []githubEmail
			if githubGet(ctx, client, "/user/emails", &emails) != nil {
				redirect("failed")
				return
			}
			mail := primaryEmail(emails)
			if mail == "" {
				redirect("email")
				return
			}
			now := time.Now()
			name := account.Login
			if len(name) > 10 {
				name = name[:10]
			}
			if len(name) < 2 {
				name += "_"
			}
			user = models.User{Username: name, Email: mail, EmailVerifiedAt: &now}
			err = db.Transaction(func(tx *gorm.DB) error {
				var count int64
				if err := tx.Model(&models.User{}).Where("LOWER(email) = ?", mail).Count(&count).Error; err != nil {
					return err
				}
				if count != 0 {
					return gorm.ErrDuplicatedKey
				}
				if err := initializeUser(tx, &user); err != nil {
					return err
				}
				identity.UserID = user.ID
				return tx.Create(&identity).Error
			})
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				redirect("existing")
				return
			}
		} else if err == nil {
			err = db.First(&user, "id = ?", identity.UserID).Error
		}
		if err != nil {
			redirect("failed")
			return
		}
		if _, err = generateAndSetTokens(c, &user, cfg); err != nil {
			redirect("failed")
			return
		}
		db.Model(&user).Update("last_login_at", time.Now())
		redirect("success")
	}
}
