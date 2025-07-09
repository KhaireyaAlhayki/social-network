package database

import (
	"database/sql"
	"social-network/models"
)

const (
	InsertUserQuery               = `INSERT INTO users (first_name, last_name, username, email, gender, date_of_birth, password_hash, avatar, nickname, about_me) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	GetUserByUsernameOrEmailQuery = `SELECT id, first_name, last_name, username, email, gender, date_of_birth, password_hash, avatar, nickname, about_me FROM users WHERE username = ? OR email = ?`
	InsertSessionQuery            = `INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`
	DeleteSessionQuery            = `DELETE FROM sessions WHERE id = ?`
	UpdateOnlineStatusQuery       = `INSERT OR REPLACE INTO online_status (user_id, status, last_seen) VALUES (?, ?, ?)`
	GetOnlineUsersQuery           = `SELECT user_id FROM online_status WHERE status = 'online'`
)

func CreateUser(db *sql.DB, user models.User) error {
	_, err := db.Exec(InsertUserQuery,
		user.FirstName, user.LastName, user.Username, user.Email, user.Gender, user.DateOfBirth, user.PasswordHash, user.Avatar, user.Nickname, user.AboutMe)
	return err
}
