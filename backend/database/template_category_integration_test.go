package database

import (
	"os"
	"testing"

	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"pudding-resume-backend/config"
	"pudding-resume-backend/models"
)

func TestTemplateCategoriesPostgres(t *testing.T) {
	if os.Getenv("TEST_TEMPLATE_POSTGRES") != "1" {
		t.Skip("requires a local PostgreSQL database")
	}
	_ = godotenv.Load("../.env")
	cfg := config.Load()
	if cfg.DatabaseDriver() != "postgres" {
		t.Skip("requires PostgreSQL")
	}
	db, err := gorm.Open(postgres.Open(cfg.DSN()))
	if err != nil {
		t.Fatal(err)
	}
	registerUUIDCreateCallback(db)
	tx := db.Begin()
	defer tx.Rollback()
	for _, sql := range []string{
		"CREATE SCHEMA template_category_test",
		"SET LOCAL search_path TO template_category_test",
		"CREATE TABLE template_category (id uuid PRIMARY KEY, name varchar(64) NOT NULL)",
		"CREATE UNIQUE INDEX idx_template_category_name ON template_category(name)",
		"INSERT INTO template_category VALUES ('00000000-0000-0000-0000-000000000001', '前端开发')",
	} {
		if err := tx.Exec(sql).Error; err != nil {
			t.Fatal(err)
		}
	}
	if err := tx.AutoMigrate(&models.TemplateCategory{}, &models.TemplateCategoryAlias{}); err != nil {
		t.Fatal(err)
	}
	if err := backfillTemplateCategorySlugs(tx); err != nil {
		t.Fatal(err)
	}
	category := models.TemplateCategory{Name: "Frontend"}
	if err := CreateTemplateCategory(tx, &category); err != nil {
		t.Fatal(err)
	}
	if category.Slug != "frontend-2" {
		t.Fatal(category.Slug)
	}
	if err := tx.Create(&models.TemplateCategoryAlias{Name: "旧名称", CategoryID: category.ID}).Error; err != nil {
		t.Fatal(err)
	}
	var found models.TemplateCategory
	if err := FindTemplateCategory(tx, "旧名称", &found); err != nil || found.ID != category.ID {
		t.Fatal(err, found.ID)
	}
	if err := tx.Delete(&category).Error; err != nil {
		t.Fatal(err)
	}
	var count int64
	if err := tx.Model(&models.TemplateCategoryAlias{}).Count(&count).Error; err != nil || count != 0 {
		t.Fatal(err, count)
	}
}
