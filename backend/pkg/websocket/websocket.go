package websocket

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"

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
}

type Message struct {
	Type        string      `json:"type"`
	SenderID    string      `json:"sender_id"`
	Content     string      `json:"content"`
	RecipientID string      `json:"recipient_id,omitempty"`
	GroupID     string      `json:"group_id,omitempty"`
	Timestamp   int64       `json:"timestamp"`
	Data        interface{} `json:"data,omitempty"`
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

func NewHub() *Hub {
	return &Hub{
		clients:    make(map[*Client]bool),
		broadcast:  make(chan []byte),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client] = true
			h.mu.Unlock()
			log.Printf("Client registered: %s (User: %s)", client.ID, client.UserID)

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.Send)
			}
			h.mu.Unlock()
			log.Printf("Client unregistered: %s (User: %s)", client.ID, client.UserID)

		case message := <-h.broadcast:
			h.mu.RLock()
			for client := range h.clients {
				select {
				case client.Send <- message:
				default:
					close(client.Send)
					delete(h.clients, client)
				}
			}
			h.mu.RUnlock()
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
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			c.mu.Lock()
			err := c.Conn.WriteMessage(websocket.TextMessage, message)
			c.mu.Unlock()
			if err != nil {
				log.Printf("Error writing message: %v", err)
				return
			}
		}
	}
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
	// Simple client ID generation - in production, use UUID
	return "client_" + string(rune(len([]byte("client"))))
}
