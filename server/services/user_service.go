package services

import (
	"context"
	"errors"
	"fmt"
	"log"
	"social-network/models"
	"social-network/repository"

	"database/sql"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

type SignupRequest struct {
	FirstName   string `json:"first_name"`
	LastName    string `json:"last_name"`
	Username    string `json:"username"`
	Email       string `json:"email"`
	Gender      string `json:"gender"`
	DateOfBirth string `json:"date_of_birth"`
	Password    string `json:"password"`
	Avatar      string `json:"avatar"`
	Nickname    string `json:"nickname"`
	AboutMe     string `json:"about_me"`
}

type LoginRequest struct {
	UsernameOrEmail string
	Password        string
}

func RegisterUser(ctx context.Context, req SignupRequest) (models.User, error) {
	log.Printf("RegisterUser request: %+v", req)
	missingFields := []string{}
	if req.FirstName == "" {
		missingFields = append(missingFields, "firstName")
	}
	if req.LastName == "" {
		missingFields = append(missingFields, "lastName")
	}
	if req.Username == "" {
		missingFields = append(missingFields, "username")
	}
	if req.Email == "" {
		missingFields = append(missingFields, "email")
	}
	if req.Gender == "" {
		missingFields = append(missingFields, "gender")
	}
	if req.DateOfBirth == "" {
		missingFields = append(missingFields, "dateOfBirth")
	}
	if req.Password == "" {
		missingFields = append(missingFields, "password")
	}
	if len(missingFields) > 0 {
		return models.User{}, errors.New("missing required fields: " + fmt.Sprintf("%v", missingFields))
	}
	// Hash password
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return models.User{}, err
	}
	user := models.User{
		ID:          uuid.New().String(),
		FirstName:   req.FirstName,
		LastName:    req.LastName,
		Username:    req.Username,
		Email:       req.Email,
		Gender:      req.Gender,
		DateOfBirth: req.DateOfBirth,
		Password:    string(hash),
		Avatar:      req.Avatar,
		Nickname:    req.Nickname,
		AboutMe:     req.AboutMe,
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
		if err == sql.ErrNoRows {
			return models.User{}, errors.New("user not found")
		}
		return models.User{}, err
	}
	user, ok := result.(models.User)
	if !ok {
		return models.User{}, errors.New("user not found")
	}
	// Compare password
	err = bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(password))
	if err != nil {
		return models.User{}, errors.New("invalid password")
	}
	return user, nil
}

func LogoutUserBySession(ctx context.Context, sessionToken string) error {
	return repository.ClearSessionByToken(ctx, sessionToken)
}
