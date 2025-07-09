package models

type Session struct {
	ID        string
	UserID    string
	ExpiresAt int64 // Unix timestamp
}
