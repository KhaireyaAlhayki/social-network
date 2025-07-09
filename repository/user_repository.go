package repository

import (
	"context"
	"social-network/models"
	"social-network/server/db/sqlite"
)

func InsertUser(ctx context.Context, user models.User) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`INSERT INTO users (id, first_name, last_name, username, email, gender, date_of_birth, password, avatar, nickname, about_me) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		user.ID, user.FirstName, user.LastName, user.Username, user.Email, user.Gender, user.DateOfBirth, user.Password, user.Avatar, user.Nickname, user.AboutMe)
	return err
}

func GetUserByUsernameOrEmail(ctx context.Context, usernameOrEmail string) (interface{}, error) {
	db := sqlite.GetDB()
	row := db.QueryRow(`SELECT id, first_name, last_name, username, email, gender, date_of_birth, password, avatar, nickname, about_me FROM users WHERE username = ? OR email = ?`, usernameOrEmail, usernameOrEmail)
	var user models.User
	err := row.Scan(&user.ID, &user.FirstName, &user.LastName, &user.Username, &user.Email, &user.Gender, &user.DateOfBirth, &user.Password, &user.Avatar, &user.Nickname, &user.AboutMe)
	if err != nil {
		return nil, err
	}
	return user, nil
}

func UpdateUserSession(ctx context.Context, userID string, sessionToken string) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`UPDATE users SET current_session = ? WHERE id = ?`, sessionToken, userID)
	return err
}

func GetUserBySessionToken(ctx context.Context, sessionToken string) (models.User, error) {
	db := sqlite.GetDB()
	row := db.QueryRow(`SELECT id, first_name, last_name, username, email, gender, date_of_birth, password, avatar, nickname, about_me, current_session FROM users WHERE current_session = ?`, sessionToken)
	var user models.User
	err := row.Scan(&user.ID, &user.FirstName, &user.LastName, &user.Username, &user.Email, &user.Gender, &user.DateOfBirth, &user.Password, &user.Avatar, &user.Nickname, &user.AboutMe, &user.CurrentSession)
	if err != nil {
		return models.User{}, err
	}
	return user, nil
}

func ClearSessionByToken(ctx context.Context, sessionToken string) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`UPDATE users SET current_session = NULL WHERE current_session = ?`, sessionToken)
	return err
}
