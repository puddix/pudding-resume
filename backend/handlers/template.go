package handlers

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

type templateListQuery struct {
	Page         int
	Size         int
	Category     string
	CategorySlug string
}

func parseTemplateListQuery(c *gin.Context) templateListQuery {
	return templateListQuery{
		Page:         queryInt(c, "page", 1, 1, 1000000),
		Size:         queryInt(c, "size", 8, 1, 50),
		Category:     strings.TrimSpace(c.Query("category")),
		CategorySlug: strings.TrimSpace(c.Query("category_slug")),
	}
}

func buildPublishedTemplateListQuery(db *gorm.DB, category, slug string) *gorm.DB {
	query := db.Model(&models.TemplateLibrary{}).Where("template_library.status = ?", "published")
	if category == "" && slug == "" {
		return query
	}

	categoryMatches := db.Model(&models.TemplateCategoryRelation{}).
		Select("template_category_relation.template_id").
		Joins("JOIN template_category ON template_category.id = template_category_relation.category_id").
		Where("template_category.status = ?", "enabled")
	if slug != "" {
		categoryMatches = categoryMatches.Where("template_category.slug = ?", slug)
	} else {
		categoryMatches = categoryMatches.Where("template_category.name = ?", category)
	}
	return query.Where("template_library.id IN (?)", categoryMatches)
}

func publicTemplatePreloads(query *gorm.DB) *gorm.DB {
	return query.
		Preload("DefaultTheme").
		Preload("DefaultTheme.CategoryEntries", func(db *gorm.DB) *gorm.DB {
			return db.Where("status = ?", "enabled").Order("sort_order ASC, name ASC")
		}).
		Preload("CategoryEntries", func(db *gorm.DB) *gorm.DB {
			return db.Where("status = ?", "enabled").Order("sort_order ASC, name ASC")
		})
}

func hydratePublicTemplate(entry *models.TemplateLibrary) {
	entry.HydrateCategories()
	if entry.DefaultTheme != nil {
		entry.DefaultTheme.HydrateCategories()
	}
}

// GetThemeLibraries returns all published resume themes.
// GET /api/themes
func GetThemeLibraries(c *gin.Context) {
	var entries []models.ThemeLibrary
	if err := database.DB.Preload("CategoryEntries", func(db *gorm.DB) *gorm.DB {
		return db.Where("status = ?", "enabled").Order("sort_order ASC, name ASC")
	}).Order("sort_order ASC, id ASC").Find(&entries).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "获取主题库失败"})
		return
	}
	for index := range entries {
		entries[index].HydrateCategories()
	}
	c.JSON(http.StatusOK, gin.H{"themes": entries})
}

// GetTemplateLibraries returns one page of published categorized resume templates.
// GET /api/templates
func GetTemplateLibraries(c *gin.Context) {
	request := parseTemplateListQuery(c)
	query := buildPublishedTemplateListQuery(database.DB, request.Category, request.CategorySlug)

	var total int64
	if err := query.Session(&gorm.Session{}).Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "获取模板库失败"})
		return
	}

	var entries []models.TemplateLibrary
	if err := publicTemplatePreloads(query).
		Order("sort_order ASC, id ASC").
		Offset((request.Page - 1) * request.Size).
		Limit(request.Size).
		Find(&entries).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "获取模板库失败"})
		return
	}
	for index := range entries {
		hydratePublicTemplate(&entries[index])
	}
	c.JSON(http.StatusOK, gin.H{
		"templates": entries,
		"total":     total,
		"page":      request.Page,
		"size":      request.Size,
	})
}

// GetTemplateLibrary returns one published resume template by ID.
// GET /api/templates/:id
func GetTemplateLibrary(c *gin.Context) {
	var entry models.TemplateLibrary
	err := publicTemplatePreloads(database.DB).
		Where("template_library.id = ? AND template_library.status = ?", c.Param("id"), "published").
		First(&entry).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusNotFound, gin.H{"message": "模板不存在"})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "获取模板失败"})
		return
	}

	hydratePublicTemplate(&entry)
	c.JSON(http.StatusOK, gin.H{"template": entry})
}

// GetTemplateCategories returns enabled template categories in configured order.
// GET /api/template-categories
func GetTemplateCategories(c *gin.Context) {
	var entries []models.TemplateCategory
	if err := database.DB.Preload("Aliases").
		Where("status = ?", "enabled").
		Order("sort_order ASC, name ASC").
		Find(&entries).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"message": "获取模板分类失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"categories": entries})
}
