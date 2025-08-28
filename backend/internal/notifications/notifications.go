package notifications

import (
	"database/sql"
	"time"
	"fmt"

	"github.com/google/uuid"
)

type Notification struct {
	ID        string    `json:"id"`
	UserID    string    `json:"user_id"`
	Type      string    `json:"type"` // follow_request, new_follower, group_invitation, group_join_request, group_event, message
	Title     string    `json:"title"`
	Content   string    `json:"content"`
	RelatedID *string   `json:"related_id,omitempty"`
	IsRead    bool      `json:"is_read"`
	CreatedAt time.Time `json:"created_at"`
}

type Repository struct {
	db *sql.DB
}

func NewRepository(db *sql.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) Create(notification *Notification) error {
	notification.ID = uuid.New().String()
	notification.CreatedAt = time.Now()

	query := `
		INSERT INTO notifications (id, user_id, type, title, content, related_id, is_read, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query,
		notification.ID, notification.UserID, notification.Type, notification.Title,
		notification.Content, notification.RelatedID, notification.IsRead, notification.CreatedAt,
	)

	return err
}

func (r *Repository) GetByUserID(userID string) ([]*Notification, error) {
	query := `
		SELECT id, user_id, type, title, content, related_id, is_read, created_at
		FROM notifications
		WHERE user_id = ?
		ORDER BY created_at DESC
	`

	fmt.Printf("Fetching notifications for user %s\n", userID)
	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, fmt.Errorf("error querying notifications: %v", err)
	}
	defer rows.Close()

	var notifications []*Notification
	for rows.Next() {
		notification := &Notification{}

		err := rows.Scan(
			&notification.ID, &notification.UserID, &notification.Type, &notification.Title,
			&notification.Content, &notification.RelatedID, &notification.IsRead, &notification.CreatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("error scanning notification: %v", err)
		}

		fmt.Printf("Fetched notification %s: type=%s, is_read=%v\n", 
			notification.ID, notification.Type, notification.IsRead)

		notifications = append(notifications, notification)
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating notifications: %v", err)
	}

	fmt.Printf("Total notifications fetched for user %s: %d\n", userID, len(notifications))
	return notifications, nil
}

func (r *Repository) GetUnreadByUserID(userID string) ([]*Notification, error) {
	query := `
		SELECT id, user_id, type, title, content, related_id, is_read, created_at
		FROM notifications
		WHERE user_id = ? AND is_read = FALSE
		ORDER BY created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var notifications []*Notification
	for rows.Next() {
		notification := &Notification{}

		err := rows.Scan(
			&notification.ID, &notification.UserID, &notification.Type, &notification.Title,
			&notification.Content, &notification.RelatedID, &notification.IsRead, &notification.CreatedAt,
		)
		if err != nil {
			return nil, err
		}

		notifications = append(notifications, notification)
	}

	return notifications, nil
}

func (r *Repository) GetByID(notificationID string) (*Notification, error) {
	query := `
		SELECT id, user_id, type, title, content, related_id, is_read, created_at
		FROM notifications
		WHERE id = ?
	`

	n := &Notification{}
	err := r.db.QueryRow(query, notificationID).Scan(
		&n.ID,
		&n.UserID,
		&n.Type,
		&n.Title,
		&n.Content,
		&n.RelatedID,
		&n.IsRead,
		&n.CreatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, ErrNotificationNotFound
	}

	if err != nil {
		return nil, err
	}

	return n, nil
}

func (r *Repository) MarkAsRead(notificationID, userID string) error {
	// First, get the current state for debugging
	var currentIsRead bool
	err := r.db.QueryRow("SELECT is_read FROM notifications WHERE id = ? AND user_id = ?", notificationID, userID).Scan(&currentIsRead)
	if err != nil && err != sql.ErrNoRows {
		return fmt.Errorf("error checking current read status: %v", err)
	}

	fmt.Printf("Marking notification %s as read (current is_read=%v)...\n", notificationID, currentIsRead)

	query := `
		UPDATE notifications 
		SET is_read = 1 
		WHERE id = ? AND user_id = ?
	`

	result, err := r.db.Exec(query, notificationID, userID)
	if err != nil {
		return fmt.Errorf("error updating read status: %v", err)
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("error getting rows affected: %v", err)
	}

	if rowsAffected == 0 {
		return ErrNotificationNotFound
	}

	// Verify the update
	err = r.db.QueryRow("SELECT is_read FROM notifications WHERE id = ? AND user_id = ?", notificationID, userID).Scan(&currentIsRead)
	if err != nil {
		return fmt.Errorf("error verifying update: %v", err)
	}
	fmt.Printf("Successfully updated notification %s read status to: %v\n", notificationID, currentIsRead)

	return nil
}

func (r *Repository) MarkAllAsRead(userID string) error {
	// First, get the count of unread notifications for this user
	var unreadCount int
	err := r.db.QueryRow("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0", userID).Scan(&unreadCount)
	if err != nil {
		return fmt.Errorf("error counting unread notifications: %v", err)
	}

	if unreadCount == 0 {
		// No unread notifications, nothing to do
		return nil
	}

	fmt.Printf("Marking all %d notifications as read for user %s\n", unreadCount, userID)

	// Use SQLite's 1 for boolean true
	result, err := r.db.Exec(`
		UPDATE notifications 
		SET is_read = 1 
		WHERE user_id = ? AND is_read = 0
	`, userID)

	if err != nil {
		return fmt.Errorf("error updating all notifications as read: %v", err)
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("error getting rows affected: %v", err)
	}

	fmt.Printf("Successfully marked %d notifications as read for user %s\n", rowsAffected, userID)
	return nil
}

// UpdateContentByRelated updates the content of an existing notification
// identified by user_id + related_id + type. It returns the number of rows affected.
func (r *Repository) UpdateContentByRelated(userID, relatedID, notificationType, newContent string) (int64, error) {
	query := `UPDATE notifications SET content = ? WHERE user_id = ? AND related_id = ? AND type = ?`
	result, err := r.db.Exec(query, newContent, userID, relatedID, notificationType)
	if err != nil {
		return 0, err
	}
	return result.RowsAffected()
}

func (r *Repository) Delete(notificationID, userID string) error {
	query := `DELETE FROM notifications WHERE id = ? AND user_id = ?`

	result, err := r.db.Exec(query, notificationID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrNotificationNotFound
	}

	return nil
}

// Helper functions for creating specific types of notifications
func (r *Repository) CreateFollowRequestNotification(targetUserID, followerID, followerName string) error {
	notification := &Notification{
		UserID:    targetUserID,
		Type:      "follow_request",
		Title:     "New Follow Request",
		Content:   followerName + " wants to follow you",
		RelatedID: &followerID,
		IsRead:    false,
	}

	return r.Create(notification)
}

func (r *Repository) CreateNewFollowerNotification(targetUserID, followerID, followerName string) error {
	notification := &Notification{
		UserID:    targetUserID,
		Type:      "new_follower",
		Title:     "New Follower",
		Content:   followerName + " followed you",
		RelatedID: &followerID,
		IsRead:    false,
	}

	return r.Create(notification)
}

func (r *Repository) CreateGroupInvitationNotification(userID, groupID, groupName, inviterName string) error {
	notification := &Notification{
		UserID:    userID,
		Type:      "group_invitation",
		Title:     "Group Invitation",
		Content:   inviterName + " invited you to join " + groupName,
		RelatedID: &groupID,
		IsRead:    false,
	}

	return r.Create(notification)
}

func (r *Repository) CreateGroupJoinRequestNotification(creatorID, groupID, groupName, requesterName string) error {
	notification := &Notification{
		UserID:    creatorID,
		Type:      "group_join_request",
		Title:     "Group Join Request",
		Content:   requesterName + " requested to join " + groupName,
		RelatedID: &groupID,
		IsRead:    false,
	}

	return r.Create(notification)
}

func (r *Repository) CreateGroupJoinStatusNotification(userID, groupID, content string) error {
	notification := &Notification{
		UserID:    userID,
		Type:      "group_join_request",
		Title:     "Group Join Request",
		Content:   content,
		RelatedID: &groupID,
		IsRead:    false,
	}

	return r.Create(notification)
}

func (r *Repository) CreateGroupEventNotification(userID, groupID, groupName, eventTitle, creatorName string) error {
	notification := &Notification{
		UserID:    userID,
		Type:      "group_event",
		Title:     "New Group Event",
		Content:   creatorName + " in " + groupName + " made an event \"" + eventTitle + "\"",
		RelatedID: &groupID,
		IsRead:    false,
	}

	return r.Create(notification)
}

func (r *Repository) CreateMessageNotification(userID, senderID, senderName string) error {
	notification := &Notification{
		UserID:    userID,
		Type:      "message",
		Title:     "New Message",
		Content:   "You have a new message from " + senderName,
		RelatedID: &senderID,
		IsRead:    false,
	}

	return r.Create(notification)
}

// Error types
var (
	ErrNotificationNotFound = &NotificationError{Message: "Notification not found"}
)

type NotificationError struct {
	Message string
}

func (e *NotificationError) Error() string {
	return e.Message
}
