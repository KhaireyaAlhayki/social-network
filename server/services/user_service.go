package services

import (
	"context"
	"errors"
	"social-network/models"
	"social-network/repository"

	"golang.org/x/crypto/bcrypt"
)

type SignupRequest struct {
	FirstName   string
	LastName    string
	Username    string
	Email       string
	Gender      string
	DateOfBirth string
	Password    string
	Avatar      string // file path or URL to avatar image
	Nickname    string // optional nickname
	AboutMe     string // optional about me/biography
}

type LoginRequest struct {
	UsernameOrEmail string
	Password        string
}

func RegisterUser(ctx context.Context, req SignupRequest) (models.User, error) {
	if req.Username == "" || req.Email == "" || req.Password == "" {
		return models.User{}, errors.New("missing required fields")
	}
	// Hash password
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return models.User{}, err
	}
	user := models.User{
		FirstName:    req.FirstName,
		LastName:     req.LastName,
		Username:     req.Username,
		Email:        req.Email,
		Gender:       req.Gender,
		DateOfBirth:  req.DateOfBirth,
		PasswordHash: string(hash),
		Avatar:       req.Avatar,
		Nickname:     req.Nickname,
		AboutMe:      req.AboutMe,
	}
	// Insert user into DB
	err = repository.InsertUser(ctx, user)
	if err != nil {
		return models.User{}, err
	}
	return user, nil
}

func AuthenticateUser(ctx context.Context, usernameOrEmail, password string) (models.User, error) {
	if usernameOrEmail == "" || password == "" {
		return models.User{}, errors.New("missing credentials")
	}
	// Fetch user from DB
	result, err := repository.GetUserByUsernameOrEmail(ctx, usernameOrEmail)
	if err != nil {
		return models.User{}, err
	}
	user, ok := result.(models.User)
	if !ok {
		return models.User{}, errors.New("user not found")
	}
	// Compare password
	err = bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password))
	if err != nil {
		return models.User{}, errors.New("invalid password")
	}
	return user, nil
}
