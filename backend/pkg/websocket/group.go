package websocket

import(
	"github.com/google/uuid"
	"social-network/internal/messages"
	"log"
	"time"
	"encoding/json"
)

func (h *Hub) SendToGroup(groupID string, message []byte, excludeUserID string) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for client := range h.clients {
		// Skip the sender
		if client.UserID == excludeUserID {
			continue
		}

		// Check if this client is actually a member of the group
		isMember, err := h.GroupRepo.IsMember(groupID, client.UserID)
		if err != nil {
			log.Printf("Error checking group membership for user %s in group %s: %v", client.UserID, groupID, err)
			continue
		}

		// Only send to actual group members
		if isMember {
			select {
			case client.Send <- message:
				log.Printf("Sent group message to member %s in group %s", client.UserID, groupID)
			default:
				log.Printf("Failed to send message to user %s, removing client", client.UserID)
				close(client.Send)
				delete(h.clients, client)
			}
		}
	}
}

func (c *Client) handleGroupMessage(msg *Message) {
	// Check if user is a member of the group
	isMember, err := c.Hub.GroupRepo.IsMember(msg.GroupID, c.UserID)
	if err != nil || !isMember {
		log.Printf("User %s is not a member of group %s", c.UserID, msg.GroupID)
		return
	}

	// Get database connection from MessageRepo to fetch sender info
	// Access the underlying database connection
	var firstName, lastName string
	var avatarPath *string
	query := "SELECT first_name, last_name, avatar_path FROM users WHERE id = ?"
	// Access the database through the MessageRepo
	msgRepo := c.Hub.MessageRepo
	db := msgRepo.GetDB() // We need to add this method to access the db
	err = db.QueryRow(query, c.UserID).Scan(&firstName, &lastName, &avatarPath)
	if err != nil {
		log.Printf("Error fetching sender info: %v", err)
		// Continue without sender info rather than failing
		msg.SenderName = "Unknown"
		msg.SenderAvatar = ""
	} else {
		msg.SenderName = firstName + " " + lastName
		if avatarPath != nil {
			msg.SenderAvatar = *avatarPath
		}
	}

	if grp, err := c.Hub.GroupRepo.GetByID(msg.GroupID); err == nil && grp != nil {
		msg.GroupName = grp.Name
		if grp.AvatarPath != nil {
			msg.GroupAvatar = *grp.AvatarPath
		}
		log.Printf("[WS] Enriched group_message: group_id=%s group_name=%s group_avatar=%s", msg.GroupID, msg.GroupName, msg.GroupAvatar)
	}

	// Create message in DB first
	dbMsg := &messages.Message{
		ID:        uuid.New().String(),
		SenderID:  msg.SenderID,
		GroupID:   &msg.GroupID,
		Content:   msg.Content,
		CreatedAt: time.Now(),
	}

	msg.MessageID = dbMsg.ID
	msg.Timestamp = time.Now().Unix()

	if err := c.Hub.MessageRepo.Create(dbMsg); err != nil {
		log.Printf("Error saving group message: %v", err)
		return
	}

	// Send to all group members
	messageBytes, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Error marshaling group message: %v", err)
		return
	}
	log.Printf("[WS] Sending group_message to group %s (excluding %s): %s", msg.GroupID, c.UserID, string(messageBytes))
	c.Hub.SendToGroup(msg.GroupID, messageBytes, c.UserID)
}