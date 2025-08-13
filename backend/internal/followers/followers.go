package followers

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
	"log"
)

type Follower struct {
	ID          string    `json:"id"`
	FollowerID  string    `json:"follower_id"`
	FollowingID string    `json:"following_id"`
	Status      string    `json:"status"` // pending, accepted, declined
	CreatedAt   time.Time `json:"created_at"`
	Follower    *User     `json:"follower,omitempty"`
	Following   *User     `json:"following,omitempty"`
}

type User struct {
	ID         string  `json:"id"`
	FirstName  string  `json:"first_name"`
	LastName   string  `json:"last_name"`
	AvatarPath *string `json:"avatar_path,omitempty"`
	IsPublic   bool    `json:"is_public"`
}

type Repository struct {
	db *sql.DB
}

func NewRepository(db *sql.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) CreateFollowRequest(followerID, followingID string) error {
	// Check if already following or pending/declined
	var status string
	err := r.db.QueryRow(`SELECT status FROM followers WHERE follower_id = ? AND following_id = ?`, followerID, followingID).Scan(&status)
	if err != nil && err != sql.ErrNoRows {
		return err
	}
	if status == "accepted" || status == "pending" {
		return ErrAlreadyFollowing
	}

	// Check if target user is public
	isPublic, err := r.IsUserPublic(followingID)
	if err != nil {
		return err
	}

	newStatus := "pending"
	if isPublic {
		newStatus = "accepted" // Auto-accept for public profiles
	}

	if status == "declined" {
		// Update declined row to pending
		_, err = r.db.Exec(`UPDATE followers SET status = ?, created_at = ? WHERE follower_id = ? AND following_id = ?`, newStatus, time.Now(), followerID, followingID)
		return err
	}

	// Insert new row
	_, err = r.db.Exec(`INSERT INTO followers (id, follower_id, following_id, status, created_at) VALUES (?, ?, ?, ?, ?)`, uuid.New().String(), followerID, followingID, newStatus, time.Now())
	return err
}

func (r *Repository) AcceptFollowRequest(followerID, followingID string) error {
	query := `
		UPDATE followers 
		SET status = 'accepted' 
		WHERE follower_id = ? AND following_id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, followerID, followingID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrFollowRequestNotFound
	}

	return nil
}

func (r *Repository) DeclineFollowRequest(followerID, followingID string) error {
	query := `
		UPDATE followers 
		SET status = 'declined' 
		WHERE follower_id = ? AND following_id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, followerID, followingID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrFollowRequestNotFound
	}

	return nil
}

func (r *Repository) Unfollow(followerID, followingID string) error {
	query := `
		DELETE FROM followers 
		WHERE follower_id = ? AND following_id = ?
	`

	result, err := r.db.Exec(query, followerID, followingID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrNotFollowing
	}

	return nil
}

func (r *Repository) GetFollowers(userID string) ([]*Follower, error) {
	query := `
		SELECT f.id, f.follower_id, f.following_id, f.status, f.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path, u.is_public
		FROM followers f
		JOIN users u ON f.follower_id = u.id
		WHERE f.following_id = ? AND f.status = 'accepted'
		ORDER BY f.created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var followers []*Follower
	for rows.Next() {
		follower := &Follower{}
		user := &User{}

		err := rows.Scan(
			&follower.ID, &follower.FollowerID, &follower.FollowingID, &follower.Status, &follower.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath, &user.IsPublic,
		)
		if err != nil {
			return nil, err
		}

		follower.Follower = user
		followers = append(followers, follower)
	}

	return followers, nil
}

func (r *Repository) GetFollowing(userID string) ([]*Follower, error) {
	query := `
		SELECT f.id, f.follower_id, f.following_id, f.status, f.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path, u.is_public
		FROM followers f
		JOIN users u ON f.following_id = u.id
		WHERE f.follower_id = ? AND f.status = 'accepted'
		ORDER BY f.created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var following []*Follower
	for rows.Next() {
		follower := &Follower{}
		user := &User{}

		err := rows.Scan(
			&follower.ID, &follower.FollowerID, &follower.FollowingID, &follower.Status, &follower.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath, &user.IsPublic,
		)
		if err != nil {
			return nil, err
		}

		follower.Following = user
		following = append(following, follower)
	}

	return following, nil
}

func (r *Repository) GetPendingRequests(userID string) ([]*Follower, error) {
	query := `
		SELECT f.id, f.follower_id, f.following_id, f.status, f.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path, u.is_public
		FROM followers f
		JOIN users u ON f.follower_id = u.id
		WHERE f.following_id = ? AND f.status = 'pending'
		ORDER BY f.created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var requests []*Follower
	for rows.Next() {
		follower := &Follower{}
		user := &User{}

		err := rows.Scan(
			&follower.ID, &follower.FollowerID, &follower.FollowingID, &follower.Status, &follower.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath, &user.IsPublic,
		)
		if err != nil {
			return nil, err
		}

		follower.Follower = user
		requests = append(requests, follower)
	}

	return requests, nil
}

func (r *Repository) IsFollowing(followerID, followingID string) (bool, error) {
	query := `
		SELECT COUNT(*) FROM followers 
		WHERE follower_id = ? AND following_id = ? AND status = 'accepted'
	`

	var count int
	err := r.db.QueryRow(query, followerID, followingID).Scan(&count)
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func (r *Repository) Exists(followerID, followingID string) (bool, error) {
	query := `
		SELECT COUNT(*) FROM followers 
		WHERE follower_id = ? AND following_id = ?
	`

	var count int
	err := r.db.QueryRow(query, followerID, followingID).Scan(&count)
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func (r *Repository) IsUserPublic(userID string) (bool, error) {
	query := `SELECT is_public FROM users WHERE id = ?`

	var isPublic bool
	err := r.db.QueryRow(query, userID).Scan(&isPublic)
	if err != nil {
		return false, err
	}

	return isPublic, nil
}

// GetRelationshipStatus returns the relationship status between two users
func (r *Repository) GetRelationshipStatus(followerID, followingID string) (string, error) {
	query := `
		SELECT status FROM followers 
		WHERE follower_id = ? AND following_id = ?
	`

	var status string
	err := r.db.QueryRow(query, followerID, followingID).Scan(&status)
	if err != nil {
		if err == sql.ErrNoRows {
			return "none", nil // No relationship exists
		}
		return "", err
	}

	return status, nil
}

// Error types
var (
	ErrAlreadyFollowing      = &FollowerError{Message: "Already following this user"}
	ErrNotFollowing          = &FollowerError{Message: "Not following this user"}
	ErrFollowRequestNotFound = &FollowerError{Message: "Follow request not found"}
)

type FollowerError struct {
	Message string
}

func (e *FollowerError) Error() string {
	return e.Message
}

// In followers package
func IsPrivateMessageAllowed(followRepo *Repository, senderID, recipientID string) bool {
    isFollowing, err := followRepo.IsFollowing(senderID, recipientID)
    if err != nil {
        log.Printf("Error checking follow relationship: %v", err)
        return false
    }

    isFollowed, err := followRepo.IsFollowing(recipientID, senderID)
    if err != nil {
        log.Printf("Error checking reverse follow relationship: %v", err)
        return false
    }

    isPublic, err := followRepo.IsUserPublic(recipientID)
    if err != nil {
        log.Printf("Error checking public profile: %v", err)
        return false
    }

    return isFollowing || isFollowed || isPublic
}
