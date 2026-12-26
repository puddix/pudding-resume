package models

import "time"

// Empty Published tracks the built-in default. Revision protects both drafts and releases.
type AIPrompt struct {
	PromptKey string `gorm:"primaryKey;size:40" json:"key"`
	Revision  int64  `json:"revision"`
	Version   int64  `json:"version"`
	Published string `gorm:"type:text" json:"published"`
	Draft     string `gorm:"type:text" json:"draft"`
}

type AIPromptVersion struct {
	PromptKey string    `gorm:"primaryKey;size:40" json:"-"`
	Version   int64     `gorm:"primaryKey;autoIncrement:false" json:"version"`
	Content   string    `gorm:"type:text" json:"content"`
	Author    string    `gorm:"size:255" json:"author"`
	CreatedAt time.Time `json:"created_at"`
}
