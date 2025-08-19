package handlers

import (
	"encoding/json"
	"net/http"
	"io"
	"os"
	"path/filepath"

	"social-network/internal/auth"

	"github.com/gorilla/mux"
)

// User handlers
func (s *Server) HandleGetUsers(w http.ResponseWriter, r *http.Request) {
	users, err := s.UserRepo.GetAll()
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get users")
		return
	}

	auth.WriteJSON(w, http.StatusOK, users)
}

func (s *Server) HandleSearchUsers(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	query := r.URL.Query().Get("q")
	if query == "" {
		auth.WriteJSON(w, http.StatusOK, []interface{}{})
		return
	}

	users, err := s.UserRepo.SearchUsers(query, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to search users")
		return
	}

	auth.WriteJSON(w, http.StatusOK, users)
}

func (s *Server) HandleGetUser(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["id"]

	user, err := s.UserRepo.GetByID(userID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "User not found")
		return
	}

	auth.WriteJSON(w, http.StatusOK, user)
}

func (s *Server) HandleUpdateUser(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	userID := vars["id"]

	if currentUser.ID != userID {
		auth.WriteError(w, http.StatusForbidden, "Can only update own profile")
		return
	}

	contentType := r.Header.Get("Content-Type")
	if contentType != "" && (contentType == "application/json" || contentType[:16] == "application/json") {
		// JSON request (no avatar upload)
		var req struct {
			FirstName string `json:"first_name"`
			LastName  string `json:"last_name"`
			Nickname  string `json:"nickname"`
			AboutMe   string `json:"about_me"`
			IsPublic  bool   `json:"is_public"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}
		currentUser.FirstName = req.FirstName
		currentUser.LastName = req.LastName
		currentUser.Nickname = &req.Nickname
		currentUser.AboutMe = &req.AboutMe
		currentUser.IsPublic = req.IsPublic
	} else {
		// multipart/form-data (possibly with avatar upload)
		err := r.ParseMultipartForm(10 << 20) // 10MB max memory
		if err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid multipart form")
			return
		}
		firstName := r.FormValue("first_name")
		lastName := r.FormValue("last_name")
		nickname := r.FormValue("nickname")
		aboutMe := r.FormValue("about_me")
		isPublic := r.FormValue("is_public") == "true" || r.FormValue("is_public") == "1"
		currentUser.FirstName = firstName
		currentUser.LastName = lastName
		currentUser.Nickname = &nickname
		currentUser.AboutMe = &aboutMe
		currentUser.IsPublic = isPublic

		file, handler, err := r.FormFile("avatar")
		if err == nil && file != nil {
			defer file.Close()
			// Save avatar to static/uploads/avatars/{userID}_{filename}
			avatarDir := "static/uploads/avatars/"
			if err := os.MkdirAll(avatarDir, 0755); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to create avatar directory")
				return
			}
			avatarFilename := userID + "_" + handler.Filename
			avatarPath := filepath.Join(avatarDir, avatarFilename)
			f, err := os.Create(avatarPath)
			if err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to save avatar")
				return
			}
			defer f.Close()
			if _, err := io.Copy(f, file); err != nil {
				auth.WriteError(w, http.StatusInternalServerError, "Failed to write avatar file")
				return
			}
			// Store relative path for serving
			relPath := "/static/uploads/avatars/" + avatarFilename
			currentUser.AvatarPath = &relPath
		}
	}

	if err := s.UserRepo.Update(currentUser); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to update user")
		return
	}
	auth.WriteJSON(w, http.StatusOK, currentUser)
}

func (s *Server) HandleGetUserPosts(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	userID := vars["id"]

	posts, err := s.PostRepo.GetByUserID(userID, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get posts")
		return
	}
	auth.WriteJSON(w, http.StatusOK, posts)
}

func (s *Server) HandleGetUserPostCount(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	userID := vars["id"]

	count, err := s.PostRepo.GetPostCountByUserID(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get post count")
		return
	}
	auth.WriteJSON(w, http.StatusOK, map[string]int{"count": count})
}
