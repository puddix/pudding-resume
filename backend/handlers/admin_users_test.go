package handlers

import (
	"strings"
	"testing"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"pudding-resume-backend/models"
)

func TestUserListFiltersApplyBeforePagination(t *testing.T) {
	db, err := gorm.Open(postgres.Open("host=localhost dbname=gorm"), &gorm.Config{
		DryRun: true, DisableAutomaticPing: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	query := userListQuery(db, "  Li ", "deleted", "admin")
	want := "(LOWER(username) LIKE '%li%' OR LOWER(email) LIKE '%li%')"
	count := query.ToSQL(func(tx *gorm.DB) *gorm.DB { return tx.Count(new(int64)) })
	page := query.ToSQL(func(tx *gorm.DB) *gorm.DB {
		return tx.Order(userListOrder("username", "asc")).Limit(20).Offset(20).Find(&[]models.User{})
	})
	if !strings.Contains(count, want) || !strings.Contains(page, want) ||
		!strings.Contains(count, "AND deleted_at IS NOT NULL AND role = 'admin'") ||
		!strings.Contains(page, "AND deleted_at IS NOT NULL AND role = 'admin'") ||
		!strings.Contains(page, "ORDER BY LOWER(username) ASC, id DESC LIMIT 20 OFFSET 20") {
		t.Fatalf("inconsistent user query: %s / %s", count, page)
	}
	for status, predicate := range map[string]string{"": "", "active": "deleted_at IS NULL", "deleted": "deleted_at IS NOT NULL"} {
		sql := userListQuery(db, "", status, "").ToSQL(func(tx *gorm.DB) *gorm.DB { return tx.Find(&[]models.User{}) })
		if !strings.Contains(sql, predicate) || (status == "" && strings.Contains(sql, "WHERE")) {
			t.Errorf("unexpected %q filter: %s", status, sql)
		}
	}
}

func TestUserListOrder(t *testing.T) {
	for _, test := range []struct{ field, direction, want string }{
		{"", "", "created_at DESC, id DESC"},
		{"created_at", "asc", "created_at ASC, id DESC"},
		{"username", "unknown", "LOWER(username) DESC, id DESC"},
		{"last_login_at", "desc", "CASE WHEN last_login_at IS NULL THEN 1 ELSE 0 END, last_login_at DESC, id DESC"},
		{"other", "asc", "created_at DESC, id DESC"},
	} {
		if got := userListOrder(test.field, test.direction); got != test.want {
			t.Errorf("order(%q,%q) = %q, want %q", test.field, test.direction, got, test.want)
		}
	}
}
