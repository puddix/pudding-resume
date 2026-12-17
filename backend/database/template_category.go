package database

import (
	"fmt"
	"regexp"
	"strings"

	"github.com/mozillazg/go-pinyin"
	"gorm.io/gorm"
	"pudding-resume-backend/models"
)

var builtInSlugs = map[string]string{
	"互联网通用": "internet", "前端开发": "frontend", "后端开发": "backend",
	"C++": "cpp", "校招": "campus", "实习": "internship", "社招": "experienced",
}

var slugSeparators = regexp.MustCompile(`[^a-z0-9]+`)

func templateSlugBase(name string) string {
	if slug := builtInSlugs[name]; slug != "" {
		return slug
	}
	var text strings.Builder
	args := pinyin.NewArgs()
	for _, r := range strings.ToLower(name) {
		if r < 128 {
			text.WriteRune(r)
		} else if syllables := pinyin.SinglePinyin(r, args); len(syllables) > 0 {
			text.WriteString("-" + syllables[0] + "-")
		} else {
			text.WriteByte('-')
		}
	}
	base := strings.Trim(slugSeparators.ReplaceAllString(text.String(), "-"), "-")
	if base == "" {
		return "category"
	}
	if len(base) > 86 {
		base = base[:86]
	}
	return strings.TrimRight(base, "-")
}

func AvailableTemplateSlug(db *gorm.DB, name string) (string, error) {
	base := templateSlugBase(name)
	var existing []string
	if err := db.Model(&models.TemplateCategory{}).Where("slug = ? OR slug LIKE ?", base, base+"-%").Pluck("slug", &existing).Error; err != nil {
		return "", err
	}
	used := make(map[string]bool, len(existing))
	for _, slug := range existing {
		used[slug] = true
	}
	slug := base
	for n := 2; used[slug]; n++ {
		slug = fmt.Sprintf("%s-%d", base, n)
	}
	return slug, nil
}

func backfillTemplateCategorySlugs(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var categories []models.TemplateCategory
		if err := tx.Where("slug IS NULL OR slug = ''").Order("sort_order, name").Find(&categories).Error; err != nil {
			return err
		}
		for _, category := range categories {
			slug, err := AvailableTemplateSlug(tx, category.Name)
			if err != nil {
				return err
			}
			if err := tx.Model(&category).UpdateColumn("slug", slug).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func FindTemplateCategory(db *gorm.DB, name string, category *models.TemplateCategory) error {
	aliases := db.Model(&models.TemplateCategoryAlias{}).Select("category_id").Where("name = ?", name)
	return db.Where("name = ? OR id IN (?)", name, aliases).First(category).Error
}

func CreateTemplateCategory(db *gorm.DB, category *models.TemplateCategory) error {
	if category.Slug == "" {
		slug, err := AvailableTemplateSlug(db, category.Name)
		if err != nil {
			return err
		}
		category.Slug = slug
	}
	return db.Create(category).Error
}
