package handlers

import (
	"encoding/json"
	"net/http"

	"social-network/pkg/websocket"
)

func (s *Server) HandleIsFollowing(w http.ResponseWriter, r *http.Request) {
	followerID := r.URL.Query().Get("follower")
	followedID := r.URL.Query().Get("followed")
	if followerID == "" || followedID == "" {
		http.Error(w, "Missing follower or followed parameter", http.StatusBadRequest)
		return
	}
	isFollowing, err := s.FollowerRepo.IsFollowing(followerID, followedID)
	if err != nil {
		http.Error(w, "Error checking follow relationship", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"isFollowing": isFollowing})
}



func (s *Server) HandleWebSocket(w http.ResponseWriter, r *http.Request) {
	// 1. Extract session_token from cookies
	cookie, err := r.Cookie("session_token")
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// 2. Look up user ID from session token
	userID, err := s.UserRepo.GetUserIDByToken(cookie.Value)
	if err != nil || userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// 3. Pass userID to the WebSocket hub
	websocket.ServeWs(s.WsHub, w, r, userID)
}