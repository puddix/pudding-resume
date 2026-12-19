package models

// FontSettings stores the site-wide runtime font CDN override.
// A missing row means that the deployment environment value is used. An
// existing row may intentionally contain an empty URL to disable the CDN.
type FontSettings struct {
	ID         uint   `json:"-" gorm:"primaryKey;autoIncrement:false"`
	CDNBaseURL string `json:"font_cdn_base_url" gorm:"type:text;not null"`
}

func (FontSettings) TableName() string { return "font_settings" }
