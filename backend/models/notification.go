package models

import "time"

// Notification is a site-wide announcement managed from the admin console.
// PublishedAt also allows announcements to be scheduled for a future time.
type Notification struct {
	ID          UUID       `json:"id" gorm:"type:uuid;primaryKey"`
	Title       string     `json:"title" gorm:"size:120;not null"`
	Content     string     `json:"content" gorm:"type:text;not null"`
	Category    string     `json:"category" gorm:"size:24;not null;default:'notice';index"`
	Status      string     `json:"status" gorm:"size:16;not null;default:'draft';index"`
	PublishedAt *time.Time `json:"published_at,omitempty" gorm:"index"`
	ExpiresAt   *time.Time `json:"expires_at,omitempty" gorm:"index"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

func (Notification) TableName() string { return "notification" }
