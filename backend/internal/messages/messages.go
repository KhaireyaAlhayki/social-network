package messages

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type Message struct {
	ID          string    `json:"id"`
	SenderID    string    `json:"sender_id"`
	RecipientID *string   `json:"recipient_id,omitempty"`
	GroupID     *string   `json:"group_id,omitempty"`
	Content     string    `json:"content"`
	CreatedAt   time.Time `json:"created_at"`
	// Additional fields for display purposes
	SenderName   string `json:"sender_name,omitempty"`
	SenderAvatar string `json:"sender_avatar,omitempty"`
}

type Repository struct {
	db *sql.DB
}

func NewRepository(db *sql.DB) *Repository {
	return &Repository{db: db}
}

// GetDB returns the database connection for direct queries
func (r *Repository) GetDB() *sql.DB {
	return r.db
}

func (r *Repository) Create(msg *Message) error {
	msg.ID = uuid.New().String()
	msg.CreatedAt = time.Now()

	query := `
		INSERT INTO messages (id, sender_id, recipient_id, group_id, content, created_at)
		VALUES (?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query,
		msg.ID, msg.SenderID, msg.RecipientID, msg.GroupID, msg.Content, msg.CreatedAt,
	)
	return err
}

func (r *Repository) GetMessagesBetweenUsers(user1, user2 string) ([]*Message, error) {
    query := `
        SELECT id, sender_id, recipient_id, content, created_at
        FROM messages
        WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
        ORDER BY created_at ASC
    `
    rows, err := r.db.Query(query, user1, user2, user2, user1)
    if err != nil {
        return nil, err
    }
    defer rows.Close()

    var messages []*Message
    for rows.Next() {
        msg := &Message{}
        var recipientID string
        err := rows.Scan(&msg.ID, &msg.SenderID, &recipientID, &msg.Content, &msg.CreatedAt)
        if err != nil {
            return nil, err
        }
        msg.RecipientID = &recipientID
        messages = append(messages, msg)
    }
    return messages, nil
}

// GetMessagesByGroupID retrieves all messages for a specific group
func (r *Repository) GetMessagesByGroupID(groupID string) ([]*Message, error) {
    query := `
        SELECT m.id, m.sender_id, m.group_id, m.content, m.created_at,
               u.first_name, u.last_name, u.avatar
        FROM messages m
        JOIN users u ON m.sender_id = u.id
        WHERE m.group_id = ?
        ORDER BY m.created_at ASC
    `
    rows, err := r.db.Query(query, groupID)
    if err != nil {
        return nil, err
    }
    defer rows.Close()

    var messages []*Message
    for rows.Next() {
        msg := &Message{}
        var firstName, lastName, avatar string
        err := rows.Scan(&msg.ID, &msg.SenderID, &msg.GroupID, &msg.Content, &msg.CreatedAt,
                        &firstName, &lastName, &avatar)
        if err != nil {
            return nil, err
        }
        // Add sender info for frontend display
        msg.SenderName = firstName + " " + lastName
        msg.SenderAvatar = avatar
        messages = append(messages, msg)
    }
    return messages, nil
}

// CreateGroupMessage creates a new group message
func (r *Repository) CreateGroupMessage(senderID, groupID, content string) (*Message, error) {
    msg := &Message{
        SenderID: senderID,
        GroupID:  &groupID,
        Content:  content,
    }
    
    err := r.Create(msg)
    if err != nil {
        return nil, err
    }
    
    return msg, nil
}