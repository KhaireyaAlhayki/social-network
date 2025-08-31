package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"time"

	"social-network/internal/auth"
	"social-network/pkg/websocket"

	"github.com/gorilla/mux"
)

func (s *Server) HandleFollowUser(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	targetUserID := vars["id"]

	if currentUser.ID == targetUserID {
		auth.WriteError(w, http.StatusBadRequest, "Cannot follow yourself")
		return
	}

	err := s.FollowerRepo.CreateFollowRequest(currentUser.ID, targetUserID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Create notification and real-time event depending on target user's privacy
	targetUser, _ := s.UserRepo.GetByID(targetUserID)
	followerName := currentUser.FirstName + " " + currentUser.LastName
	if targetUser != nil && targetUser.IsPublic {
		// Public account: auto-accepted follow -> New Follower
		_ = s.NotifRepo.CreateNewFollowerNotification(targetUserID, currentUser.ID, followerName)

		log.Printf("[WS] Sending new_follower to user %s from %s", targetUserID, currentUser.ID)
		wsMsg := websocket.Message{
			Type:        "new_follower",
			SenderID:    currentUser.ID,
			RecipientID: targetUserID,
			Timestamp:   time.Now().Unix(),
			SenderName:  followerName,
		}
		if currentUser.AvatarPath != nil {
			wsMsg.SenderAvatar = *currentUser.AvatarPath
		}
		wsBytes, _ := json.Marshal(wsMsg)
		s.WsHub.SendToUser(targetUserID, wsBytes)
	} else {
		// Private account: send follow request
		if targetUser != nil {
			_ = s.NotifRepo.CreateFollowRequestNotification(targetUserID, currentUser.ID, followerName)
		}

		log.Printf("[WS] Sending follow_request to user %s from %s", targetUserID, currentUser.ID)
		wsMsg := websocket.Message{
			Type:        "follow_request",
			SenderID:    currentUser.ID,
			RecipientID: targetUserID,
			Timestamp:   time.Now().Unix(),
			SenderName:  followerName,
		}
		if currentUser.AvatarPath != nil {
			wsMsg.SenderAvatar = *currentUser.AvatarPath
		}
		wsBytes, _ := json.Marshal(wsMsg)
		s.WsHub.SendToUser(targetUserID, wsBytes)
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.WsHub.SendToUser(currentUser.ID, msgBytes)
	s.WsHub.SendToUser(targetUserID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Follow request sent"})
}

func (s *Server) HandleUnfollowUser(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	targetUserID := vars["id"]

	err := s.FollowerRepo.Unfollow(currentUser.ID, targetUserID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Remove any existing notifications related to this relationship
	if s.NotifRepo != nil {
		// Best-effort deletes; ignore errors
		_ = s.NotifRepo.DeleteByRelatedID(targetUserID, currentUser.ID, "follow_request")
		_ = s.NotifRepo.DeleteByRelatedID(targetUserID, currentUser.ID, "new_follower")
	}

	// Notify target user in real time to remove the notifications from UI
	// We send for both possible types to be safe
	for _, nType := range []string{"follow_request", "new_follower"} {
		wsMsg := websocket.Message{
			Type:        "notification_remove",
			SenderID:    currentUser.ID,
			RecipientID: targetUserID,
			Timestamp:   time.Now().Unix(),
			Data: map[string]string{
				"notification_type": nType,
				"sender_id":         currentUser.ID,
			},
		}
		wsBytes, _ := json.Marshal(wsMsg)
		s.WsHub.SendToUser(targetUserID, wsBytes)
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.WsHub.SendToUser(currentUser.ID, msgBytes)
	s.WsHub.SendToUser(targetUserID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Unfollowed successfully"})
}

func (s *Server) HandleGetFollowers(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["id"]

	followers, err := s.FollowerRepo.GetFollowers(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get followers")
		return
	}

	auth.WriteJSON(w, http.StatusOK, followers)
}

func (s *Server) HandleGetFollowing(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["id"]

	following, err := s.FollowerRepo.GetFollowing(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get following")
		return
	}

	auth.WriteJSON(w, http.StatusOK, following)
}

// GET /api/users/{id}/follow-requests
func (s *Server) HandleGetPendingFollowRequests(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	vars := mux.Vars(r)
	userID := vars["id"]
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusForbidden, "Can only view your own follow requests")
		return
	}
	requests, err := s.FollowerRepo.GetPendingRequests(userID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get pending requests")
		return
	}
	auth.WriteJSON(w, http.StatusOK, requests)
}

// POST /api/users/{id}/follow-requests/{followerId}/accept
func (s *Server) HandleAcceptFollowRequest(w http.ResponseWriter, r *http.Request) {
	userID := mux.Vars(r)["id"]
	followerID := mux.Vars(r)["followerId"]

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusUnauthorized, "Not authorized")
		return
	}

	err := s.FollowerRepo.AcceptFollowRequest(followerID, userID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.WsHub.SendToUser(userID, msgBytes)
	s.WsHub.SendToUser(followerID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Follow request accepted"})
}

// POST /api/users/{id}/follow-requests/{followerId}/decline
func (s *Server) HandleDeclineFollowRequest(w http.ResponseWriter, r *http.Request) {
	userID := mux.Vars(r)["id"]
	followerID := mux.Vars(r)["followerId"]

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil || currentUser.ID != userID {
		auth.WriteError(w, http.StatusUnauthorized, "Not authorized")
		return
	}

	err := s.FollowerRepo.DeclineFollowRequest(followerID, userID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Broadcast eligible users update to both users
	msg := websocket.Message{
		Type:      "eligible_users_update",
		SenderID:  "system",
		Timestamp: time.Now().Unix(),
	}
	msgBytes, _ := json.Marshal(msg)
	s.WsHub.SendToUser(userID, msgBytes)
	s.WsHub.SendToUser(followerID, msgBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Follow request declined"})
}

func (s *Server) HandleGetRelationshipStatus(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	targetUserID := vars["id"]

	relationship, err := s.FollowerRepo.GetRelationshipStatus(currentUser.ID, targetUserID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get relationship status")
		return
	}

	auth.WriteJSON(w, http.StatusOK, relationship)
}
