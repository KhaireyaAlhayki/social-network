package sessions

import (
	"database/sql"
	"time"
)

type Repository struct {
	db *sql.DB
}

func NewRepository(db *sql.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) CreateSession(userID, token string) error {
	_, err := r.db.Exec(
		"INSERT INTO sessions (id, user_id, token, created_at) VALUES (?, ?, ?, ?)",
		token, userID, token, time.Now(),
	)
	return err
}

func (r *Repository) GetUserIDByToken(token string) (string, error) {
	var userID string
	err := r.db.QueryRow("SELECT user_id FROM sessions WHERE token = ?", token).Scan(&userID)
	return userID, err
}