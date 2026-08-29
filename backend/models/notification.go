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

// NotificationRead stores per-user read receipts for site notifications.
// The composite primary key makes marking a notification as read idempotent.
type NotificationRead struct {
	UserID         UUID         `json:"user_id" gorm:"type:uuid;primaryKey;comment:关联的用户ID"`
	NotificationID UUID         `json:"notification_id" gorm:"type:uuid;primaryKey;comment:关联的通知ID"`
	ReadAt         time.Time    `json:"read_at" gorm:"not null;autoCreateTime;comment:首次阅读时间"`
	User           User         `json:"-" gorm:"foreignKey:UserID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	Notification   Notification `json:"-" gorm:"foreignKey:NotificationID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
}

func (NotificationRead) TableName() string { return "notification_read" }
