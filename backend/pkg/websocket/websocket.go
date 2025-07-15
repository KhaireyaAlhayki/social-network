package websocket

import (
	"encoding/json"
	"log"
	"net/http"
	"social-network/internal/followers"
	"social-network/internal/groups"
	"sync"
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
	clients    map[*Client]bool
	broadcast  chan []byte
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
	FollowRepo *followers.Repository
	GroupRepo  *groups.Repository
}

type Message struct {
	Type        string      `json:"type"` // typing, private_message, group_message, follow_request, group_invite, join_request, event_created, notification
	SenderID    string      `json:"sender_id"`
	Content     string      `json:"content"`
	RecipientID string      `json:"recipient_id,omitempty"`
	GroupID     string      `json:"group_id,omitempty"`
	ChatType    string      `json:"chat_type"` // "dm" or "group"
	Timestamp   int64       `json:"timestamp"`
	Data        interface{} `json:"data,omitempty"`
	// Additional fields for different message types
	EventID    string `json:"event_id,omitempty"`
	EventTitle string `json:"event_title,omitempty"`
	EventDate  string `json:"event_date,omitempty"`
	GroupName  string `json:"group_name,omitempty"`
	RequestID  string `json:"request_id,omitempty"`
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

func NewHub() *Hub { // central point for connections
	return &Hub{
		clients:    make(map[*Client]bool),
		broadcast:  make(chan []byte),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

// func (h *Hub) run() {
// 	for {
// 		select {
// 		case client := <-h.register:
// 			h.mu.Lock()
// 			h.clients[client] = true
// 			h.mu.Unlock()
// 			log.Printf("Client registered: %s (User: %s)", client.ID, client.UserID)

// 		case client := <-h.unregister:
// 			h.mu.Lock()
// 			if _, ok := h.clients[client]; ok {
// 				delete(h.clients, client)
// 				close(client.Send)
// 			}
// 			h.mu.Unlock()
// 			log.Printf("Client unregistered: %s (User: %s)", client.ID, client.UserID)

// 		case message := <-h.broadcast:
// 			h.mu.RLock()
// 			for client := range h.clients {
// 				select {
// 				case client.Send <- message:
// 				default:
// 					close(client.Send)
// 					delete(h.clients, client)
// 				}
// 			}
// 			h.mu.RUnlock()
// 		}
// 	}
// }

func (h *Hub) Run() {
	for {
		select {

		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()
			log.Printf("Client registered: %s", client.ID)

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.Send)
			}
			h.mu.Unlock()
			log.Printf("Client unregistered: %s (User: %s)", client.ID, client.UserID)

		case messageBytes := <-h.broadcast:
			var msg Message
			if err := json.Unmarshal(messageBytes, &msg); err != nil {
				log.Printf("Error unmarshaling message: %v", err)
				continue
			}

			switch msg.Type {
			case "private_message":
				// 🔐 Private message - check follow relationship OR public profile
				isFollowing, err := h.FollowRepo.IsFollowing(msg.SenderID, msg.RecipientID)
				if err != nil {
					log.Printf("Error checking follow relationship: %v", err)
					continue
				}

				isFollowed, err := h.FollowRepo.IsFollowing(msg.RecipientID, msg.SenderID)
				if err != nil {
					log.Printf("Error checking reverse follow relationship: %v", err)
					continue
				}

				isPublic, err := h.FollowRepo.IsUserPublic(msg.RecipientID)
				if err != nil {
					log.Printf("Error checking public profile: %v", err)
					continue
				}

				// Allow if: following OR being followed OR recipient has public profile
				if !isFollowing && !isFollowed && !isPublic {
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

				h.mu.RLock()
				// Send to all group members except sender
				for client := range h.clients {
					if client.UserID != msg.SenderID {
						// Check if this client is also a member of the group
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

			default:
				log.Printf("Unknown message type: %s", msg.Type)
			}
		}
	}
}

func (h *Hub) SendToUser(userID string, message []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for client := range h.clients {
		if client.UserID == userID {
			select {
			case client.Send <- message:
			default:
				close(client.Send)
				delete(h.clients, client)
			}
		}
	}
}

func (h *Hub) SendToGroup(groupID string, message []byte, excludeUserID string) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for client := range h.clients {
		// Send to all clients in the group except the sender
		if client.UserID != excludeUserID {
			select {
			case client.Send <- message:
			default:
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

func (c *Client) readPump() {
	defer func() {
		c.Hub.unregister <- c
		c.Conn.Close()
	}()

	for {
		_, message, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			break
		}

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
		case "typing":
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
	}()

	for message := range c.Send {
		c.mu.Lock()
		err := c.Conn.WriteMessage(websocket.TextMessage, message)
		c.mu.Unlock()

		if err != nil {
			log.Printf("Error writing message: %v", err)
			return
		}
	}
	c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
}

func (c *Client) handlePrivateMessage(msg *Message) {
	// Send to specific recipient
	messageBytes, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Error marshaling private message: %v", err)
		return
	}

	c.Hub.SendToUser(msg.RecipientID, messageBytes)
}

func (c *Client) handleGroupMessage(msg *Message) {
	// Send to all group members
	messageBytes, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Error marshaling group message: %v", err)
		return
	}

	c.Hub.SendToGroup(msg.GroupID, messageBytes, c.UserID)
}

func (c *Client) handleTyping(msg *Message) {
	// Forward typing indicator to recipient
	messageBytes, err := json.Marshal(msg)
	if err != nil {
		log.Printf("Error marshaling typing message: %v", err)
		return
	}

	if msg.RecipientID != "" {
		c.Hub.SendToUser(msg.RecipientID, messageBytes)
	} else if msg.GroupID != "" {
		c.Hub.SendToGroup(msg.GroupID, messageBytes, c.UserID)
	}
}

func ServeWs(hub *Hub, w http.ResponseWriter, r *http.Request, userID string) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Error upgrading connection: %v", err)
		return
	}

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
