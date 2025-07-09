package repository

import (
	"social-network/database"
	"social-network/models"
)

func CreateSession(session models.Session) error {
	db, err := database.DataBase()
	if err != nil {
		return err
	}
	defer db.Close()
	_, err = db.Exec(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`, session.ID, session.UserID, session.ExpiresAt)
	return err
}

func GetSession(id string) (models.Session, error) {
	db, err := database.DataBase()
	if err != nil {
		return models.Session{}, err
	}
	defer db.Close()
	row := db.QueryRow(`SELECT id, user_id, expires_at FROM sessions WHERE id = ?`, id)
	var s models.Session
	err = row.Scan(&s.ID, &s.UserID, &s.ExpiresAt)
	if err != nil {
		return models.Session{}, err
	}
	return s, nil
}

func DeleteSession(id string) error {
	db, err := database.DataBase()
	if err != nil {
		return err
	}
	defer db.Close()
	_, err = db.Exec(`DELETE FROM sessions WHERE id = ?`, id)
	return err
}
