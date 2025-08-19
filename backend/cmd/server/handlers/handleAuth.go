package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"time"

	"social-network/internal/auth"
	"social-network/internal/users"

)

// Auth handlers
func (s *Server) HandleRegister(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email       string `json:"email"`
		Password    string `json:"password"`
		FirstName   string `json:"first_name"`
		LastName    string `json:"last_name"`
		DateOfBirth string `json:"date_of_birth"`
		Nickname    string `json:"nickname"`
		AboutMe     string `json:"about_me"`
		AvatarPath  string `json:"avatar_path"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	// Parse date
	dateOfBirth, err := time.Parse("2006-01-02", req.DateOfBirth)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid date format")
		return
	}

	// Hash password
	passwordHash, err := users.HashPassword(req.Password)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to hash password")
		return
	}

	user := &users.User{
		Email:        req.Email,
		PasswordHash: passwordHash,
		FirstName:    req.FirstName,
		LastName:     req.LastName,
		DateOfBirth:  dateOfBirth,
		Nickname:     &req.Nickname,
		AboutMe:      &req.AboutMe,
		IsPublic:     true, // Default to public profile
	}

	// Set avatar path if provided
	if req.AvatarPath != "" {
		user.AvatarPath = &req.AvatarPath
	}

	if err := s.UserRepo.Create(user); err != nil {
		log.Printf("Registration error: %v", err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create user")
		return
	}

	auth.WriteJSON(w, http.StatusCreated, user)
}

func (s *Server)HandleLogin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	user, err := s.AuthService.Login(w, r, req.Email, req.Password)
	if err != nil {
		auth.WriteError(w, http.StatusUnauthorized, "Invalid credentials")
		return
	}

	auth.WriteJSON(w, http.StatusOK, user)
}

func (s *Server) HandleLogout(w http.ResponseWriter, r *http.Request) {
	if err := s.AuthService.Logout(w, r); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to logout")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Logged out successfully"})
}

func (s *Server) HandleGetCurrentUser(w http.ResponseWriter, r *http.Request) {
	user, err := s.AuthService.GetCurrentUser(r)
	if err != nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	auth.WriteJSON(w, http.StatusOK, user)
}