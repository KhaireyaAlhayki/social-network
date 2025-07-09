package services

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"social-network/models"
	"social-network/repository"
	"time"
)

// GenerateToken should be implemented elsewhere and imported. Here, we assume it returns (string, error).
// import "social-network/security" and use security.GenerateToken() if available.

func GenerateToken() (string, error) {
	bytes := make([]byte, 32)
	_, err := rand.Read(bytes)
	if err != nil {
		return "", err
	}
	return hex.EncodeToString(bytes), nil
}

func CreateSession(ctx context.Context, w http.ResponseWriter, userID string) error {
	token, err := GenerateToken() // Replace with actual import if needed
	if err != nil {
		return err
	}
	expiresAt := time.Now().Add(24 * time.Hour).Unix()

	session := models.Session{
		ID:        token,
		UserID:    userID,
		ExpiresAt: expiresAt,
	}

	err = repository.CreateSession(session)
	if err != nil {
		// Try update if already exists
		err = repository.UpdateSession(session)
		if err != nil {
			return err
		}
	}

	err = repository.UpdateUserSession(ctx, userID, token)
	if err != nil {
		return err
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    token,
		Path:     "/",
		Expires:  time.Unix(expiresAt, 0),
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
		Secure:   false, // Set to true if using HTTPS
	})

	return nil
}

func DeleteSession(ctx context.Context, w http.ResponseWriter, sessionToken string) error {
	user, err := repository.GetUserBySessionToken(ctx, sessionToken)
	if err == nil && user.ID != "" {
		err = repository.UpdateUserSession(ctx, user.ID, "")
		if err != nil {
			return err
		}
	}
	err = repository.DeleteSession(sessionToken)
	if err != nil {
		return err
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    "",
		Path:     "/",
		Expires:  time.Unix(0, 0),
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})
	return nil
}

func ValidateSession(ctx context.Context, r *http.Request) (bool, string, string) {
	cookie, err := r.Cookie("session_token")
	if err != nil {
		return false, "", ""
	}
	sessionToken := cookie.Value
	session, err := repository.GetSession(sessionToken)
	if err != nil {
		return false, "", ""
	}
	if time.Now().Unix() > session.ExpiresAt {
		return false, "", ""
	}
	user, err := repository.GetUserBySessionToken(ctx, sessionToken)
	if err != nil {
		return false, "", ""
	}
	return true, user.ID, user.Username
}
