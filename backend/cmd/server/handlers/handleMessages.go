package handlers

import (
	"encoding/json"
	"log"
	"net/http"


	"social-network/internal/auth"
	"social-network/internal/messages"
)

// handleSendMessage handles sending direct messages between individual users
func (s *Server) HandleSendMessage(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	var req struct {
		RecipientID string `json:"recipient_id"`
		Content     string `json:"content"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.Content == "" {
		auth.WriteError(w, http.StatusBadRequest, "Message content cannot be empty")
		return
	}

	if req.RecipientID == "" {
		auth.WriteError(w, http.StatusBadRequest, "Recipient ID cannot be empty")
		return
	}

	// Create message
	message := &messages.Message{
		SenderID:    currentUser.ID,
		RecipientID: &req.RecipientID,
		Content:     req.Content,
	}

	if err := s.MessageRepo.Create(message); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to send message")
		return
	}

	// Get sender info for WebSocket broadcast
	senderName := currentUser.FirstName + " " + currentUser.LastName
	senderAvatar := ""
	if currentUser.AvatarPath != nil {
		senderAvatar = *currentUser.AvatarPath
	}

	// Get recipient info for notification
	recipient, err := s.UserRepo.GetByID(req.RecipientID)
	if err != nil {
		log.Printf("Failed to get recipient info: %v", err)
	}

	recipientName := "Someone"
	if recipient != nil {
		recipientName = recipient.FirstName + " " + recipient.LastName
	}

	// Send WebSocket notification to recipient
	// Use type "private_message" to align with frontend listeners
	notification := map[string]interface{}{
		"type":           "private_message",
		"message_id":     message.ID,
		"sender_id":      message.SenderID,
		"sender_name":    senderName,
		"sender_avatar":  senderAvatar,
		"recipient_id":   req.RecipientID,
		"recipient_name": recipientName,
		"content":        message.Content,
		"timestamp":      message.CreatedAt.Unix(),
	}
	log.Printf("[DEBUG] Private message WebSocket - sender_name: '%s', sender_avatar: '%s'", senderName, senderAvatar)
	notificationBytes, _ := json.Marshal(notification)

	// Send to recipient
	s.WsHub.SendToUser(req.RecipientID, notificationBytes)
	// Also send to sender for real-time update
	s.WsHub.SendToUser(currentUser.ID, notificationBytes)

	auth.WriteJSON(w, http.StatusCreated, message)
}

func (s *Server) HandleGetMessages(w http.ResponseWriter, r *http.Request) {
	user1 := r.URL.Query().Get("user1")
	user2 := r.URL.Query().Get("user2")
	if user1 == "" || user2 == "" {
		http.Error(w, "Missing user1 or user2 parameter", http.StatusBadRequest)
		return
	}
	messages, err := s.WsHub.MessageRepo.GetMessagesBetweenUsers(user1, user2)
	if err != nil {
		http.Error(w, "Failed to get messages", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(messages)
}