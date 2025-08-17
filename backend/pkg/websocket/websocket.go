package websocket

import (
	"encoding/json"
	"log"
	"net/http"
	"social-network/internal/followers"
	"social-network/internal/groups"
	"social-network/internal/messages"
	"sync"
	"time"

	"github.com/google/uuid"

	"github.com/gorilla/websocket"
)

type Client struct {
	ID     string
	UserID string
	Conn   *websocket.Conn
	Send   chan []byte
	Hub    *Hub
	mu     sync.Mutex
}

type Hub struct {
	clients     map[*Client]bool
	broadcast   chan []byte
	register    chan *Client
	unregister  chan *Client
	mu          sync.RWMutex
	FollowRepo  *followers.Repository
	GroupRepo   *groups.Repository
	MessageRepo *messages.Repository
}

type Message struct {
	Type        string      `json:"type"`                 // typing, private_message, group_message, follow_request, group_invite, join_request, event_created, notification
	MessageID   string      `json:"message_id,omitempty"` // Add this field
	SenderID    string      `json:"sender_id"`
	Content     string      `json:"content"`
	RecipientID string      `json:"recipient_id,omitempty"`
	GroupID     string      `json:"group_id,omitempty"`
	ChatType    string      `json:"chat_type"` // "dm" or "group"
	Timestamp   int64       `json:"timestamp"`
	Data        interface{} `json:"data,omitempty"`
	// Additional fields for different message types
	EventID     string `json:"event_id,omitempty"`
	EventTitle  string `json:"event_title,omitempty"`
	EventDate   string `json:"event_date,omitempty"`
	GroupName   string `json:"group_name,omitempty"`
	GroupAvatar string `json:"group_avatar,omitempty"`
	RequestID   string `json:"request_id,omitempty"`
	// Sender information for real-time display
	SenderName   string `json:"sender_name,omitempty"`
	SenderAvatar string `json:"sender_avatar,omitempty"`
}

type Notification struct {
	Type    string `json:"type"`
	Title   string `json:"title"`
	Content string `json:"content"`
	UserID  string `json:"user_id"`
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins for development
	},
}

func NewHub(messageRepo *messages.Repository, followRepo *followers.Repository, groupRepo *groups.Repository) *Hub {
	return &Hub{
		clients:     make(map[*Client]bool),
		broadcast:   make(chan []byte),
		register:    make(chan *Client),
		unregister:  make(chan *Client),
		MessageRepo: messageRepo,
		FollowRepo:  followRepo,
		GroupRepo:   groupRepo,
	}
}

func (h *Hub) Run() {
	for {
		select {

		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()
			log.Printf("Client registered: %s", client.ID)
			h.BroadcastStatus(client.UserID, "online")

			// Broadcast user_connected event
			userConnectedMsg := Message{
				Type:      "user_connected",
				SenderID:  client.UserID,
				Timestamp: time.Now().Unix(),
				// Optionally add more user info here if you want
			}
			msgBytes, _ := json.Marshal(userConnectedMsg)
			h.mu.RLock()
			for c := range h.clients {
				if c != client { // Don't send to the newly connected client
					c.Send <- msgBytes
				}
			}
			h.mu.RUnlock()

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.Send)
			}
			h.mu.Unlock()
			log.Printf("Client unregistered: %s (User: %s)", client.ID, client.UserID)
			h.BroadcastStatus(client.UserID, "offline")

		case messageBytes := <-h.broadcast:
			var msg Message
			if err := json.Unmarshal(messageBytes, &msg); err != nil {
				log.Printf("Error unmarshaling message: %v", err)
				continue
			}

			switch msg.Type {
			case "private_message":
				// Use the Hub method to check if private message is allowed
				if !followers.IsPrivateMessageAllowed(h.FollowRepo, msg.SenderID, msg.RecipientID) {
					log.Printf("Unauthorized private message from %s to %s", msg.SenderID, msg.RecipientID)
					continue
				}

				h.mu.RLock()
				for client := range h.clients {
					if client.UserID == msg.RecipientID {
						select {
						case client.Send <- messageBytes:
						default:
							close(client.Send)
							delete(h.clients, client)
						}
					}
				}
				h.mu.RUnlock()

			case "group_message":
				// 🔐 Group message - check membership
				isMember, err := h.GroupRepo.IsMember(msg.GroupID, msg.SenderID)
				if err != nil || !isMember {
					log.Printf("Unauthorized group message by %s to group %s", msg.SenderID, msg.GroupID)
					continue
				}

				// Enrich with group info
				if grp, err := h.GroupRepo.GetByID(msg.GroupID); err == nil && grp != nil {
					msg.GroupName = grp.Name
					if grp.AvatarPath != nil {
						msg.GroupAvatar = *grp.AvatarPath
					}
				}

				// Enrich with sender info
				var firstName, lastName string
				var avatarPath *string
				db := h.MessageRepo.GetDB()
				if db != nil {
					if err := db.QueryRow("SELECT first_name, last_name, avatar_path FROM users WHERE id = ?", msg.SenderID).Scan(&firstName, &lastName, &avatarPath); err == nil {
						msg.SenderName = firstName + " " + lastName
						if avatarPath != nil {
							msg.SenderAvatar = *avatarPath
						}
					}
				}

				// Re-marshal enriched message
				enrichedBytes, err := json.Marshal(msg)
				if err != nil {
					log.Printf("Error marshaling enriched group message: %v", err)
					continue
				}
				log.Printf("[WS] Broadcasting enriched group_message group=%s group_name=%s sender=%s", msg.GroupID, msg.GroupName, msg.SenderName)

				h.mu.RLock()
				// Send to all group members except sender
				for client := range h.clients {
					if client.UserID != msg.SenderID {
						// Check if this client is also a member of the group
						isClientMember, err := h.GroupRepo.IsMember(msg.GroupID, client.UserID)
						if err == nil && isClientMember {
							select {
							case client.Send <- enrichedBytes:
							default:
								close(client.Send)
								delete(h.clients, client)
							}
						}
					}
				}
				h.mu.RUnlock()

			case "follow_request":
				// Send follow request notification
				h.mu.RLock()
				for client := range h.clients {
					if client.UserID == msg.RecipientID {
						select {
						case client.Send <- messageBytes:
						default:
							close(client.Send)
							delete(h.clients, client)
						}
					}
				}
				h.mu.RUnlock()

			case "group_invite":
				// Send group invitation
				h.mu.RLock()
				for client := range h.clients {
					if client.UserID == msg.RecipientID {
						select {
						case client.Send <- messageBytes:
						default:
							close(client.Send)
							delete(h.clients, client)
						}
					}
				}
				h.mu.RUnlock()

			case "join_request":
				// Send join request to group creator
				h.mu.RLock()
				for client := range h.clients {
					if client.UserID == msg.RecipientID { // Group creator
						select {
						case client.Send <- messageBytes:
						default:
							close(client.Send)
							delete(h.clients, client)
						}
					}
				}
				h.mu.RUnlock()

			case "event_created":
				// Send event notification to all group members
				h.mu.RLock()
				for client := range h.clients {
					if client.UserID != msg.SenderID {
						// Check if this client is a member of the group
						isClientMember, err := h.GroupRepo.IsMember(msg.GroupID, client.UserID)
						if err == nil && isClientMember {
							select {
							case client.Send <- messageBytes:
							default:
								close(client.Send)
								delete(h.clients, client)
							}
						}
					}
				}
				h.mu.RUnlock()

			case "notification":
				// Send general notification
				h.mu.RLock()
				for client := range h.clients {
					if client.UserID == msg.RecipientID {
						select {
						case client.Send <- messageBytes:
						default:
							close(client.Send)
							delete(h.clients, client)
						}
					}
				}
				h.mu.RUnlock()

			case "eligible_users_update":
				// Broadcast to both users involved in the follow relationship
				h.mu.RLock()
				for client := range h.clients {
					// Check if this client is one of the users who should receive the update
					if client.UserID == msg.SenderID || client.UserID == msg.RecipientID {
						select {
						case client.Send <- messageBytes:
							log.Printf("Sent eligible_users_update to user %s", client.UserID)
						default:
							close(client.Send)
							delete(h.clients, client)
						}
					}
				}
				h.mu.RUnlock()

			default:
				log.Printf("Unknown message type: %s", msg.Type)
			}
		}
	}
}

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

func (h *Hub) BroadcastNotification(notification *Notification) {
	message, err := json.Marshal(notification)
	if err != nil {
		log.Printf("Error marshaling notification: %v", err)
		return
	}

	h.SendToUser(notification.UserID, message)
}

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

func (c *Client) readPump() {
	defer func() {
		c.Hub.unregister <- c
		c.Conn.Close()
		log.Printf("WebSocket connection closed for user: %s", c.UserID)
	}()

	for {
		_, message, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}

		log.Printf("Received message from user %s: %s", c.UserID, string(message))

		// Parse the message
		var msg Message
		if err := json.Unmarshal(message, &msg); err != nil {
			log.Printf("Error unmarshaling message: %v", err)
			continue
		}

		// Set sender ID from the client
		msg.SenderID = c.UserID

		// Handle different message types
		switch msg.Type {
		case "private_message":
			c.handlePrivateMessage(&msg)
		case "group_message":
			c.handleGroupMessage(&msg)
		case "typing", "group_typing":
			c.handleTyping(&msg)
		default:
			log.Printf("Unknown message type: %s", msg.Type)
		}
	}
}

func (c *Client) writePump() {
	defer func() {
		// Properly send a close frame before closing the connection
		c.mu.Lock()
		_ = c.Conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, ""))
		c.mu.Unlock()

		c.Conn.Close()
		log.Printf("WebSocket writePump closed for user: %s", c.UserID)
	}()

	for message := range c.Send {
		c.mu.Lock()
		err := c.Conn.WriteMessage(websocket.TextMessage, message)
		c.mu.Unlock()

		if err != nil {
			log.Printf("Error writing message: %v", err)
			return
		}
		log.Printf("Sent message to user %s: %s", c.UserID, string(message))
	}
	c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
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

func ServeWs(hub *Hub, w http.ResponseWriter, r *http.Request, userID string) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Error upgrading connection: %v", err)
		return
	}

	log.Printf("WebSocket connection established for user: %s", userID)

	client := &Client{
		ID:     generateClientID(),
		UserID: userID,
		Conn:   conn,
		Send:   make(chan []byte, 256),
		Hub:    hub,
	}

	client.Hub.register <- client

	// Start goroutines for reading and writing
	go client.writePump()
	go client.readPump()
}

func generateClientID() string {
	// return "client_" + string(rune(len([]byte("client"))))
	return "client_" + uuid.New().String()

}
