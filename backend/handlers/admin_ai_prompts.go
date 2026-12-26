package handlers

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

type adminPrompt struct {
	models.AIPrompt
	Default string `json:"default"`
	Rules   string `json:"rules"`
}

func promptView(d promptDefinition, row models.AIPrompt) adminPrompt {
	row.PromptKey = d.Key
	if row.Version == 0 {
		row.Version = 1
	}
	if !validPrompt(row.Published) {
		row.Published = d.Default
	}
	return adminPrompt{row, d.Default, d.Rules}
}

func ListAIPrompts(c *gin.Context) {
	var rows []models.AIPrompt
	if err := database.DB.Find(&rows).Error; err != nil {
		respondError(c, 500, "无法读取提示词")
		return
	}
	byKey := make(map[string]models.AIPrompt, len(rows))
	for _, row := range rows {
		byKey[row.PromptKey] = row
	}
	items := make([]adminPrompt, 0, len(promptDefinitions))
	for _, d := range promptDefinitions {
		items = append(items, promptView(d, byKey[d.Key]))
	}
	official, _ := officialConfig()
	c.JSON(200, gin.H{"items": items, "official_model": official.Model})
}

func AIPromptHistory(c *gin.Context) {
	key := c.Param("key")
	if _, ok := findPrompt(key); !ok {
		respondError(c, 404, "未知提示词")
		return
	}
	var versions []models.AIPromptVersion
	if err := database.DB.Where("prompt_key = ?", key).Order("version DESC").Find(&versions).Error; err != nil {
		respondError(c, 500, "无法读取版本")
		return
	}
	c.JSON(200, versions)
}

type promptChange struct {
	Action   string `json:"action"`
	Revision *int64 `json:"revision"`
	Content  string `json:"content"`
	Version  int64  `json:"version"`
}

var errPromptConflict = errors.New("prompt revision changed")
var errPromptVersion = errors.New("invalid prompt version")

func UpdateAIPrompt(c *gin.Context) {
	d, ok := findPrompt(c.Param("key"))
	if !ok {
		respondError(c, 404, "未知提示词")
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 128<<10)
	var req promptChange
	if c.ShouldBindJSON(&req) != nil || req.Revision == nil || *req.Revision < 0 {
		respondError(c, 400, "无效的提示词请求")
		return
	}
	req.Content = strings.TrimSpace(req.Content)
	switch req.Action {
	case "draft", "publish":
		if !validPrompt(req.Content) {
			respondError(c, 400, "提示词长度须为 1 到 12000 个字符")
			return
		}
	case "rollback", "discard":
	default:
		respondError(c, 400, "未知操作")
		return
	}
	var row models.AIPrompt
	err := database.DB.Transaction(func(tx *gorm.DB) error {
		// Create lazily. Take the same lock for the first edit and every subsequent edit.
		initial := models.AIPrompt{PromptKey: d.Key, Version: 1}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&initial).Error; err != nil {
			return err
		}
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("prompt_key = ?", d.Key).Take(&row).Error; err != nil {
			return err
		}
		if row.Revision != *req.Revision {
			return errPromptConflict
		}
		row.Revision++
		switch req.Action {
		case "draft":
			row.Draft = req.Content
		case "discard":
			row.Draft = ""
		default:
			if req.Action == "rollback" {
				if req.Version < 1 || req.Version >= row.Version {
					return errPromptVersion
				}
				var previous models.AIPromptVersion
				if err := tx.Where("prompt_key = ? AND version = ?", d.Key, req.Version).Take(&previous).Error; err != nil {
					return err
				}
				req.Content = previous.Content
				if !validPrompt(req.Content) {
					return errPromptVersion
				}
			}
			if row.Version == 1 {
				baseline := models.AIPromptVersion{PromptKey: d.Key, Version: 1, Content: d.Default}
				if err := tx.Create(&baseline).Error; err != nil {
					return err
				}
			}
			row.Version++
			row.Published = req.Content
			if row.Published == d.Default {
				row.Published = ""
			}
			row.Draft = ""
			snapshot := models.AIPromptVersion{PromptKey: d.Key, Version: row.Version, Content: req.Content, Author: middleware.GetUsername(c)}
			if err := tx.Create(&snapshot).Error; err != nil {
				return err
			}
		}
		return tx.Save(&row).Error
	})
	switch {
	case errors.Is(err, errPromptConflict):
		respondError(c, 409, "提示词已被其他管理员更新，请刷新后重试")
	case errors.Is(err, errPromptVersion):
		respondError(c, 400, "无效的历史版本")
	case err != nil:
		respondError(c, 500, "无法保存提示词")
	default:
		c.JSON(200, promptView(d, row))
	}
}
