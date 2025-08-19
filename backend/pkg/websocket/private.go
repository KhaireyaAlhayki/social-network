package websocket

import(
	"encoding/json"
	"log"
	"social-network/internal/messages"
	"github.com/google/uuid"
	"time"
)

func (h *Hub) SendToUser(userID string, message []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	var msg map[string]interface{}
	_ = json.Unmarshal(message, &msg)
	log.Printf("[WS] SendToUser - Looking for user %s to send message type: %s", userID, msg["type"])

	found := false
	for client := range h.clients {
		if client.UserID == userID {
			found = true
			log.Printf("[WS] Found client for user %s, sending message", userID)
			select {
			case client.Send <- message:
				log.Printf("[WS] Successfully sent message to user %s", userID)
			default:
				log.Printf("[WS] Failed to send to user %s - client buffer full, disconnecting", userID)
				close(client.Send)
				delete(h.clients, client)
			}
		}
	}

	if !found {
		log.Printf("[WS] WARNING: No active WebSocket connection found for user %s", userID)
	}
}

func (c *Client) handlePrivateMessage(msg *Message) {
	// Enrich sender info (name, avatar)
	var firstName, lastName string
	var avatarPath *string
	db := c.Hub.MessageRepo.GetDB()
	if db != nil {
		if err := db.QueryRow("SELECT first_name, last_name, avatar_path FROM users WHERE id = ?", c.UserID).Scan(&firstName, &lastName, &avatarPath); err == nil {
			msg.SenderName = firstName + " " + lastName
			if avatarPath != nil {
				msg.SenderAvatar = *avatarPath
			}
		}
	}

	// Persist message
	dbMsg := &messages.Message{
		ID:          uuid.New().String(),
		SenderID:    msg.SenderID,
		RecipientID: &msg.RecipientID,
		Content:     msg.Content,
		CreatedAt:   time.Now(),
	}
	if err := c.Hub.MessageRepo.Create(dbMsg); err != nil {
		log.Printf("Error saving message: %v", err)
		return
	}

	// Set response fields
	msg.MessageID = dbMsg.ID
	msg.Timestamp = time.Now().Unix()

	// Send to recipient
	messageBytes, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Error marshaling private message: %v", err)
		return
	}
	c.Hub.SendToUser(msg.RecipientID, messageBytes)
}