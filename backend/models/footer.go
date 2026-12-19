package models

type FooterLink struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

// FooterSettings holds the public homepage footer in a single row.
type FooterSettings struct {
	ID            uint         `json:"-" gorm:"primaryKey;autoIncrement:false"`
	ExploreTitle  string       `json:"explore_title" gorm:"size:60;not null"`
	ExploreLinks  []FooterLink `json:"explore_links" gorm:"serializer:json;type:json;not null"`
	SocialTitle   string       `json:"social_title" gorm:"size:60;not null"`
	GitHubName    string       `json:"github_name" gorm:"size:60;not null"`
	GitHubURL     string       `json:"github_url" gorm:"type:text;not null"`
	QQGroupNumber *string      `json:"qq_group_number" gorm:"size:20"` // nil for legacy settings, empty when explicitly hidden
	QQGroupURL    string       `json:"qq_group_url" gorm:"type:text;not null"`
	Email         string       `json:"email" gorm:"size:254;not null"`
	InfoTitle     string       `json:"info_title" gorm:"size:60;not null"`
	ICPNumber     string       `json:"icp_number" gorm:"size:100;not null"`
	ICPURL        string       `json:"icp_url" gorm:"type:text;not null"`
	PoliceNumber  string       `json:"police_number" gorm:"size:100;not null"`
	PoliceURL     string       `json:"police_url" gorm:"type:text;not null"`
	Copyright     string       `json:"copyright" gorm:"size:300;not null"`
}

func (FooterSettings) TableName() string { return "footer_settings" }
