package auth

import (
	"context"
	"encoding/json"
	"net/http"

	"social-network/internal/users"

	"github.com/gorilla/sessions"
)

const (
	SessionName = "social-network-session"
	UserKey     = "user_id"
)

type Service struct {
	store *sessions.CookieStore
	users *users.Repository
}

func NewService(secretKey string, userRepo *users.Repository) *Service {
	return &Service{
		store: sessions.NewCookieStore([]byte(secretKey)),
		users: userRepo,
	}
}

func (s *Service) Login(w http.ResponseWriter, r *http.Request, email, password string) (*users.User, error) {
	user, err := s.users.GetByEmail(email)
	if err != nil {
		return nil, err
	}

	if !users.CheckPassword(password, user.PasswordHash) {
		return nil, ErrInvalidCredentials
	}

	// Create session
	session, err := s.store.Get(r, SessionName)
	if err != nil {
		return nil, err
	}

	session.Values[UserKey] = user.ID
	session.Options = &sessions.Options{
		Path:     "/",
		MaxAge:   86400 * 7, // 7 days
		HttpOnly: true,
		Secure:   false, // Set to true in production with HTTPS
		SameSite: http.SameSiteLaxMode,
	}

	err = session.Save(r, w)
	if err != nil {
		return nil, err
	}

	return user, nil
}

func (s *Service) Logout(w http.ResponseWriter, r *http.Request) error {
	session, err := s.store.Get(r, SessionName)
	if err != nil {
		return err
	}

	session.Values[UserKey] = ""
	session.Options = &sessions.Options{
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   false,
		SameSite: http.SameSiteLaxMode,
	}

	return session.Save(r, w)
}

func (s *Service) GetCurrentUser(r *http.Request) (*users.User, error) {
	session, err := s.store.Get(r, SessionName)
	if err != nil {
		return nil, err
	}

	userID, ok := session.Values[UserKey].(string)
	if !ok || userID == "" {
		return nil, ErrNotAuthenticated
	}

	user, err := s.users.GetByID(userID)
	if err != nil {
		return nil, err
	}

	return user, nil
}

func (s *Service) IsAuthenticated(r *http.Request) bool {
	_, err := s.GetCurrentUser(r)
	return err == nil
}

// Middleware to require authentication
func (s *Service) RequireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, err := s.GetCurrentUser(r)
		if err != nil {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}

		// Add user to request context
		ctx := r.Context()
		ctx = context.WithValue(ctx, "user", user)
		next.ServeHTTP(w, r.WithContext(ctx))
	}
}

// Helper function to get user from context
func GetUserFromContext(r *http.Request) *users.User {
	if user, ok := r.Context().Value("user").(*users.User); ok {
		return user
	}
	return nil
}

// Error types
var (
	ErrInvalidCredentials = &AuthError{Message: "Invalid email or password"}
	ErrNotAuthenticated   = &AuthError{Message: "Not authenticated"}
)

type AuthError struct {
	Message string
}

func (e *AuthError) Error() string {
	return e.Message
}

// Response helpers
func WriteJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func WriteError(w http.ResponseWriter, status int, message string) {
	WriteJSON(w, status, map[string]string{"error": message})
}
