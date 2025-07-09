package repository

import (
	"social-network/models"
	"social-network/server/db/sqlite"
)

func CreateSession(session models.Session) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`, session.ID, session.UserID, session.ExpiresAt)
	return err
}

func GetSession(id string) (models.Session, error) {
	db := sqlite.GetDB()
	row := db.QueryRow(`SELECT id, user_id, expires_at FROM sessions WHERE id = ?`, id)
	var s models.Session
	err := row.Scan(&s.ID, &s.UserID, &s.ExpiresAt)
	if err != nil {
		return models.Session{}, err
	}
	return s, nil
}

func DeleteSession(id string) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`DELETE FROM sessions WHERE id = ?`, id)
	return err
}

func UpdateSession(session models.Session) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`UPDATE sessions SET id = ?, expires_at = ? WHERE user_id = ?`, session.ID, session.ExpiresAt, session.UserID)
	return err
}

func GetSessionByUserID(userID string) (models.Session, error) {
	db := sqlite.GetDB()
	row := db.QueryRow(`SELECT id, user_id, expires_at FROM sessions WHERE user_id = ?`, userID)
	var s models.Session
	err := row.Scan(&s.ID, &s.UserID, &s.ExpiresAt)
	if err != nil {
		return models.Session{}, err
	}
	return s, nil
}
