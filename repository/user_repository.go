package repository

import (
	"context"
	"social-network/database"
	"social-network/models"
)

func InsertUser(ctx context.Context, user models.User) error {
	db, err := database.DataBase()
	if err != nil {
		return err
	}
	defer db.Close()
	return database.CreateUser(db, user)
}

func GetUserByUsernameOrEmail(ctx context.Context, usernameOrEmail string) (interface{}, error) {
	db, err := database.DataBase()
	if err != nil {
		return nil, err
	}
	defer db.Close()
	row := db.QueryRow(`SELECT id, first_name, last_name, username, email, gender, date_of_birth, password_hash, avatar, nickname, about_me FROM users WHERE username = ? OR email = ?`, usernameOrEmail, usernameOrEmail)
	var user models.User
	err = row.Scan(&user.ID, &user.FirstName, &user.LastName, &user.Username, &user.Email, &user.Gender, &user.DateOfBirth, &user.PasswordHash, &user.Avatar, &user.Nickname, &user.AboutMe)
	if err != nil {
		return nil, err
	}
	return user, nil
}
