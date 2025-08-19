package handlers

import (
	"encoding/json"
	"net/http"


	"social-network/internal/auth"


	"github.com/gorilla/mux"
)

// Notification handlers
func (s *Server) HandleGetNotifications(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	notifications, err := s.NotifRepo.GetByUserID(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get notifications")
		return
	}

	auth.WriteJSON(w, http.StatusOK, notifications)
}

func (s *Server) HandleMarkNotificationRead(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	notificationID := vars["id"]

	if err := s.NotifRepo.MarkAsRead(notificationID, currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to mark notification as read")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Notification marked as read"})
}

func (s *Server) HandleMarkAllNotificationsRead(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	if err := s.NotifRepo.MarkAllAsRead(currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to mark notifications as read")
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "All notifications marked as read"})
}

func (s *Server) HandleGetAllPosts(w http.ResponseWriter, r *http.Request) {
	posts, err := s.PostRepo.GetAll()
	if err != nil {
		http.Error(w, "Failed to get all posts", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(posts)
}