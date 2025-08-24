package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"regexp"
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

	// Validate password: min 8, includes letter, number, and special character
	if len(req.Password) < 8 {
		auth.WriteError(w, http.StatusBadRequest, "Password must be at least 8 characters long")
		return
	}
	if !regexp.MustCompile(`[A-Z]`).MatchString(req.Password) {
		auth.WriteError(w, http.StatusBadRequest, "Password must include at least one uppercase letter")
		return
	}
	if !regexp.MustCompile(`\d`).MatchString(req.Password) {
		auth.WriteError(w, http.StatusBadRequest, "Password must include at least one number")
		return
	}
	if !regexp.MustCompile(`[^A-Za-z0-9]`).MatchString(req.Password) {
		auth.WriteError(w, http.StatusBadRequest, "Password must include at least one special character")
		return
	}

	// Validate names: letters only, no spaces/hyphens, max 10
	nameRe := regexp.MustCompile(`^[A-Za-z]{1,10}$`)
	if !nameRe.MatchString(req.FirstName) {
		auth.WriteError(w, http.StatusBadRequest, "First name must be letters only (A-Z), no spaces or hyphens, max 10 characters")
		return
	}
	if !nameRe.MatchString(req.LastName) {
		auth.WriteError(w, http.StatusBadRequest, "Last name must be letters only (A-Z), no spaces or hyphens, max 10 characters")
		return
	}

	// Validate nickname if provided: 5-20 alphanumeric
	if req.Nickname != "" {
		nickRe := regexp.MustCompile(`^[A-Za-z0-9]{5,20}$`)
		if !nickRe.MatchString(req.Nickname) {
			auth.WriteError(w, http.StatusBadRequest, "Nickname must be 5-20 characters and contain only letters and numbers")
			return
		}
	}

	// Validate About Me (Markdown source) max length 1000 if provided
	if req.AboutMe != "" && len(req.AboutMe) > 1000 {
		auth.WriteError(w, http.StatusBadRequest, "About me must be 1000 characters or less")
		return
	}

	// Parse date
	dateOfBirth, err := time.Parse("2006-01-02", req.DateOfBirth)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid date format")
		return
	}

	// Enforce minimum age: 13 years
	cutoff := time.Now().AddDate(-13, 0, 0)
	if dateOfBirth.After(cutoff) {
		auth.WriteError(w, http.StatusBadRequest, "You must be at least 13 years old to register")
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

func (s *Server) HandleLogin(w http.ResponseWriter, r *http.Request) {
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
