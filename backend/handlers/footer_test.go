package handlers

import (
	"strings"
	"testing"

	"pudding-resume-backend/models"
)

func TestNormalizeFooterSettings(t *testing.T) {
	s := models.FooterSettings{
		ExploreLinks: []models.FooterLink{
			{URL: " /templates?sort=new#items "},
			{Label: " 文档 ", URL: "https://example.org/docs"},
		},
		GitHubURL: " https://github.com/example ", Email: " team@example.org ",
		QQGroupNumber: new(" 1057051203 "),
		ICPNumber:     " 备案号 ", Copyright: strings.Repeat("布", 300),
	}
	if err := normalizeFooterSettings(&s); err != nil {
		t.Fatal(err)
	}
	if s.ExploreLinks[0].URL != "/templates?sort=new#items" || s.ExploreLinks[1].Label != "文档" ||
		s.Email != "team@example.org" || s.GitHubURL != "https://github.com/example" || s.ICPNumber != "备案号" ||
		s.QQGroupNumber == nil || *s.QQGroupNumber != "1057051203" {
		t.Fatalf("unexpected normalized settings: %+v", s)
	}
}

func TestRejectInvalidFooterSettings(t *testing.T) {
	for name, edit := range map[string]func(*models.FooterSettings){
		"missing links":     func(s *models.FooterSettings) { s.ExploreLinks = nil },
		"too many links":    func(s *models.FooterSettings) { s.ExploreLinks = make([]models.FooterLink, 11) },
		"empty link":        func(s *models.FooterSettings) { s.ExploreLinks[0].URL = " " },
		"protocol relative": func(s *models.FooterSettings) { s.ExploreLinks[0].URL = "//example.org" },
		"backslash":         func(s *models.FooterSettings) { s.ExploreLinks[0].URL = "/\\example.org" },
		"scheme":            func(s *models.FooterSettings) { s.GitHubURL = "javascript:alert(1)" },
		"relative QR":       func(s *models.FooterSettings) { s.QQGroupURL = "/group" },
		"invalid QQ number": func(s *models.FooterSettings) { s.QQGroupNumber = new("123a456") },
		"QQ number length":  func(s *models.FooterSettings) { s.QQGroupNumber = new(strings.Repeat("1", 21)) },
		"invalid record":    func(s *models.FooterSettings) { s.ICPURL = "https://" },
		"invalid port":      func(s *models.FooterSettings) { s.PoliceURL = "https://example.org:99999/" },
		"invalid email":     func(s *models.FooterSettings) { s.Email = "foo" },
		"local email":       func(s *models.FooterSettings) { s.Email = "foo@localhost" },
		"email headers":     func(s *models.FooterSettings) { s.Email = "a?b@example.org" },
		"copyright length":  func(s *models.FooterSettings) { s.Copyright = strings.Repeat("布", 301) },
	} {
		t.Run(name, func(t *testing.T) {
			s := models.FooterSettings{ExploreLinks: []models.FooterLink{{URL: "/"}}}
			edit(&s)
			if err := normalizeFooterSettings(&s); err == nil {
				t.Fatal("expected validation error")
			}
		})
	}
}
