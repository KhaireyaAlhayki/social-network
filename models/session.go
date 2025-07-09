package models

type Session struct {
	ID        string
	UserID    int
	ExpiresAt int64 // Unix timestamp
}
