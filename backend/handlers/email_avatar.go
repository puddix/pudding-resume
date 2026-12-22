package handlers

import (
	"bytes"
	"context"
	"crypto/sha256"
	"fmt"
	"image"
	"image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

var qqMailbox = regexp.MustCompile("^([1-9][0-9]{4,10})@qq[.]com$")

func avatarSources(email string) []string {
	email = normalizeEmail(email)
	var urls []string
	if match := qqMailbox.FindStringSubmatch(email); match != nil {
		urls = append(urls, "https://q1.qlogo.cn/g?b=qq&nk="+match[1]+"&s=100")
	}
	return append(urls, fmt.Sprintf("https://www.gravatar.com/avatar/%x?s=160&d=404", sha256.Sum256([]byte(email))))
}

func fetchAvatar(ctx context.Context, client *http.Client, url string) []byte {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, maxAvatarSize+1))
	if err != nil || len(data) > maxAvatarSize {
		return nil
	}
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width > 1024 || cfg.Height > 1024 {
		return nil
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil
	}
	// Re-encode to discard metadata and any trailing non-image content.
	var out bytes.Buffer
	if jpeg.Encode(&out, img, &jpeg.Options{Quality: 92}) != nil {
		return nil
	}
	return out.Bytes()
}

// ImportEmailAvatar only fills an empty avatar for the authenticated account.
func ImportEmailAvatar(dir string) gin.HandlerFunc {
	client := &http.Client{Timeout: 2500 * time.Millisecond, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	return func(c *gin.Context) {
		id := middleware.GetUserID(c)
		var user models.User
		if err := database.DB.Select("email", "avatar").Where("id = ?", id).First(&user).Error; err != nil {
			c.Status(http.StatusNotFound)
			return
		}
		if user.Avatar == "" && user.Email != "" {
			for _, src := range avatarSources(user.Email) {
				data := fetchAvatar(c.Request.Context(), client, src)
				if data == nil {
					continue
				}
				name := uuid.NewString() + ".jpg"
				path := filepath.Join(dir, name)
				relative := "avatars/" + name
				if err := os.WriteFile(path, data, 0644); err != nil {
					os.Remove(path)
					c.Status(http.StatusInternalServerError)
					return
				}
				// A manual upload may have completed while the network request was pending.
				result := database.DB.Model(&models.User{}).Where("id = ? AND (avatar = '' OR avatar IS NULL)", id).UpdateColumn("avatar", relative)
				if result.Error != nil || result.RowsAffected != 1 {
					os.Remove(path)
					if result.Error != nil {
						c.Status(http.StatusInternalServerError)
						return
					}
				} else {
					user.Avatar = relative
				}
				break
			}
		}
		c.JSON(http.StatusOK, AvatarResponse{AvatarURL: buildAvatarURL(user.Avatar)})
	}
}
