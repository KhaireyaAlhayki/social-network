package websocket

import(
	"github.com/google/uuid"
	"log"
	"encoding/json"
)


func (h *Hub) BroadcastStatus(userID, status string) {
	msg := Message{
		Type:     "status_update",
		SenderID: userID,
		Content:  status, // "online" or "offline"
	}
	messageBytes, _ := json.Marshal(msg)
	h.mu.RLock()
	for client := range h.clients {
		client.Send <- messageBytes
	}
	h.mu.RUnlock()
}

func (h *Hub) BroadcastNotification(notification *Notification) {
	message, err := json.Marshal(notification)
	if err != nil {
		log.Printf("Error marshaling notification: %v", err)
		return
	}

	h.SendToUser(notification.UserID, message)
}

func (c *Client) handleTyping(msg *Message) {
	// Forward typing indicator to recipient or group
	messageBytes, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Error marshaling typing message: %v", err)
		return
	}

	// Handle different types of typing indicators
	switch msg.Type {
	case "typing":
		if msg.RecipientID != "" {
			c.Hub.SendToUser(msg.RecipientID, messageBytes)
		}
	case "group_typing":
		if msg.GroupID != "" {
			msg.SenderID = c.UserID
			// Get sender's name from the database if not provided
			if msg.SenderName == "" {
				var firstName, lastName string
				query := "SELECT first_name, last_name FROM users WHERE id = ?"
				err := c.Hub.MessageRepo.GetDB().QueryRow(query, c.UserID).Scan(&firstName, &lastName)
				if err == nil {
					msg.SenderName = firstName + " " + lastName
				} else {
					msg.SenderName = "Someone"
					log.Printf("Error getting user info: %v", err)
				}
			}
			// Re-marshal with updated fields
			if updatedBytes, err := json.Marshal(msg); err == nil {
				messageBytes = updatedBytes
			}
			c.Hub.SendToGroup(msg.GroupID, messageBytes, c.UserID)
		}
	}
}

func generateClientID() string {
	return "client_" + uuid.New().String()

}