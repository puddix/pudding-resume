package models

import "time"

type PuddingWallet struct {
	LastCheckIn string `json:"-" gorm:"size:10;not null;default:''"`
	UserID      UUID   `json:"-" gorm:"primaryKey"`
	Balance     int64  `json:"balance" gorm:"not null"`
	Frozen      int64  `json:"frozen" gorm:"not null"`
}

type PuddingTransaction struct {
	ID         UUID      `json:"id" gorm:"primaryKey"`
	UserID     UUID      `json:"-" gorm:"uniqueIndex:pudding_request;index:pudding_history"`
	RequestID  UUID      `json:"-" gorm:"uniqueIndex:pudding_request;not null"`
	OperatorID UUID      `json:"-"`
	Feature    string    `json:"feature" gorm:"size:32;not null"`
	Amount     int64     `json:"amount" gorm:"not null"`
	Status     string    `json:"status" gorm:"size:16;not null"`
	CreatedAt  time.Time `json:"created_at" gorm:"index:pudding_history"`
}

type PuddingPrice struct {
	Feature string `json:"feature" gorm:"primaryKey;size:32"`
	Price   int64  `json:"price" gorm:"not null"`
}
