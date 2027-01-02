package models

import "time"

// Each provider subject belongs to one account. Users can link one account per provider.
type UserIdentity struct {
	ID        UUID      `gorm:"primaryKey" json:"id"`
	UserID    UUID      `gorm:"not null;uniqueIndex:idx_user_provider" json:"-"`
	Provider  string    `gorm:"size:32;not null;uniqueIndex:idx_user_provider;uniqueIndex:idx_provider_subject" json:"provider"`
	Subject   string    `gorm:"size:128;not null;uniqueIndex:idx_provider_subject" json:"-"`
	Label     string    `gorm:"size:128" json:"label"`
	CreatedAt time.Time `json:"created_at"`
}
type UserPasskey struct {
	ID             UUID      `gorm:"primaryKey" json:"id"`
	UserID         UUID      `gorm:"not null;index" json:"-"`
	Name           string    `gorm:"size:40" json:"name"`
	CredentialHash string    `gorm:"size:64;not null;uniqueIndex" json:"-"`
	Credential     string    `gorm:"type:text;not null" json:"-"`
	CreatedAt      time.Time `json:"created_at"`
}

// AuthFlow is temporary, shared across instances and consumed once.
type AuthFlow struct {
	ID        string `gorm:"size:64;primaryKey"`
	UserID    *UUID  `gorm:"index"`
	Version   int
	Kind      string    `gorm:"size:32"`
	Data      string    `gorm:"type:text"`
	ExpiresAt time.Time `gorm:"index"`
}
