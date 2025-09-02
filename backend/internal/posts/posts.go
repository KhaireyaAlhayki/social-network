package posts

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type Post struct {
	ID           string     `json:"id"`
	UserID       string     `json:"user_id"`
	GroupID      *string    `json:"group_id,omitempty"`
	Content      string     `json:"content"`
	ImagePath    *string    `json:"image_path,omitempty"`
	Privacy      string     `json:"privacy"` // public, almost_private, private
	CreatedAt    time.Time  `json:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at"`
	User         *User      `json:"user,omitempty"`
	Comments     []*Comment `json:"comments,omitempty"`
	CommentCount int        `json:"comment_count"`
}

// GetGroupPostByID returns a single group-scoped post by its ID.
// It does not enforce membership; callers should validate access.
func (r *Repository) GetGroupPostByID(id string) (*Post, error) {
    query := `
        SELECT gp.id, gp.group_id, gp.user_id, gp.content, gp.image_path, gp.created_at,
               u.id, u.first_name, u.last_name, u.avatar_path
        FROM group_posts gp
        JOIN users u ON gp.user_id = u.id
        WHERE gp.id = ?
    `

    post := &Post{}
    user := &User{}
    var groupID string

    err := r.db.QueryRow(query, id).Scan(
        &post.ID, &groupID, &post.UserID, &post.Content, &post.ImagePath, &post.CreatedAt,
        &user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
    )
    if err != nil {
        return nil, err
    }

    post.User = user
    post.GroupID = &groupID
    // group_posts table does not track updated_at; mirror created_at for consistency
    post.UpdatedAt = post.CreatedAt

    // Load comments for the post
    comments, err := r.GetCommentsByPostID(id)
    if err != nil {
        return nil, err
    }
    post.Comments = comments

    return post, nil
}

type Comment struct {
	ID        string    `json:"id"`
	PostID    string    `json:"post_id"`
	UserID    string    `json:"user_id"`
	Content   string    `json:"content"`
	ImagePath *string   `json:"image_path,omitempty"`
	CreatedAt time.Time `json:"created_at"`
	User      *User     `json:"user,omitempty"`
}

type User struct {
	ID         string  `json:"id"`
	FirstName  string  `json:"first_name"`
	LastName   string  `json:"last_name"`
	AvatarPath *string `json:"avatar_path,omitempty"`
}

type Repository struct {
	db *sql.DB
}

func NewRepository(db *sql.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) Create(post *Post) error {
	post.ID = uuid.New().String()
	post.CreatedAt = time.Now()
	post.UpdatedAt = time.Now()

	query := `
		INSERT INTO posts (id, user_id, content, image_path, privacy, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query,
		post.ID, post.UserID, post.Content, post.ImagePath, post.Privacy,
		post.CreatedAt, post.UpdatedAt,
	)

	return err
}

func (r *Repository) GetByID(id string) (*Post, error) {
	post := &Post{}
	query := `
		SELECT p.id, p.user_id, p.content, p.image_path, p.privacy, p.created_at, p.updated_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM posts p
		JOIN users u ON p.user_id = u.id
		WHERE p.id = ?
	`

	user := &User{}
	err := r.db.QueryRow(query, id).Scan(
		&post.ID, &post.UserID, &post.Content, &post.ImagePath, &post.Privacy, &post.CreatedAt, &post.UpdatedAt,
		&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
	)

	if err != nil {
		return nil, err
	}

	post.User = user

	// Get comments
	comments, err := r.GetCommentsByPostID(id)
	if err != nil {
		return nil, err
	}
	post.Comments = comments

	return post, nil
}

func (r *Repository) GetByIDForUser(id, userID string) (*Post, error) {
	post := &Post{}
	query := `
		SELECT p.id, p.user_id, p.content, p.image_path, p.privacy, p.created_at, p.updated_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM posts p
		JOIN users u ON p.user_id = u.id
		WHERE p.id = ?
	`

	user := &User{}
	err := r.db.QueryRow(query, id).Scan(
		&post.ID, &post.UserID, &post.Content, &post.ImagePath, &post.Privacy, &post.CreatedAt, &post.UpdatedAt,
		&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
	)

	if err != nil {
		return nil, err
	}

	post.User = user

	// Privacy enforcement (owner can always see)
	if post.UserID != userID {
		switch post.Privacy {
		case "public":
			// allowed
		case "almost_private":
			// ensure viewer follows author (accepted)
			var count int
			err := r.db.QueryRow(
				"SELECT COUNT(*) FROM followers WHERE follower_id = ? AND following_id = ? AND status = 'accepted'",
				userID, post.UserID,
			).Scan(&count)
			if err != nil || count == 0 {
				return nil, ErrPostNotFound
			}
		case "private":
			allowed, err := r.IsUserAllowedForPost(post.ID, userID)
			if err != nil || !allowed {
				return nil, ErrPostNotFound
			}
		default:
			return nil, ErrPostNotFound
		}
	}

	// Get comments
	comments, err := r.GetCommentsByPostID(id)
	if err != nil {
		return nil, err
	}
	post.Comments = comments

	return post, nil
}

func (r *Repository) GetFeedForUser(userID string) ([]*Post, error) {
	query := `
		SELECT DISTINCT p.id, p.user_id, p.content, p.image_path, p.privacy, p.created_at, p.updated_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM posts p
		JOIN users u ON p.user_id = u.id
		WHERE (p.privacy = 'public') OR
		      (p.privacy = 'almost_private' AND EXISTS (
		          SELECT 1 FROM followers f 
		          WHERE f.follower_id = ? AND f.following_id = p.user_id AND f.status = 'accepted'
		      )) OR
		      (p.privacy = 'private' AND EXISTS (
		          SELECT 1 FROM post_privacy pp WHERE pp.post_id = p.id AND pp.follower_id = ?
		      )) OR
		      (p.user_id = ?)
		ORDER BY p.created_at DESC
	`

	rows, err := r.db.Query(query, userID, userID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []*Post
	for rows.Next() {
		post := &Post{}
		user := &User{}

		err := rows.Scan(
			&post.ID, &post.UserID, &post.Content, &post.ImagePath, &post.Privacy, &post.CreatedAt, &post.UpdatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		post.User = user

		// Fetch comment count
		countQuery := "SELECT COUNT(*) FROM comments WHERE post_id = ?"
		err = r.db.QueryRow(countQuery, post.ID).Scan(&post.CommentCount)
		if err != nil {
			post.CommentCount = 0
		}

		posts = append(posts, post)
	}

	return posts, nil
}

func (r *Repository) GetByUserID(userID, currentUserID string) ([]*Post, error) {
	// Check if current user can see posts from target user
	canSee, err := r.canUserSeePosts(userID, currentUserID)
	if err != nil {
		return nil, err
	}

	if !canSee {
		return []*Post{}, nil // Return empty array if can't see posts
	}

	query := `
        SELECT DISTINCT p.id, p.user_id, p.content, p.image_path, p.privacy, p.created_at, p.updated_at,
               u.id, u.first_name, u.last_name, u.avatar_path
        FROM posts p
        JOIN users u ON p.user_id = u.id
        WHERE p.user_id = ? AND (
              (p.privacy = 'public') OR
              (p.privacy = 'almost_private' AND EXISTS (
                  SELECT 1 FROM followers f 
                  WHERE f.follower_id = ? AND f.following_id = p.user_id AND f.status = 'accepted'
              )) OR
              (p.privacy = 'private' AND EXISTS (
                  SELECT 1 FROM post_privacy pp WHERE pp.post_id = p.id AND pp.follower_id = ?
              )) OR
              (p.user_id = ?)
        )
        ORDER BY p.created_at DESC
    `

	rows, err := r.db.Query(query, userID, currentUserID, currentUserID, currentUserID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []*Post
	for rows.Next() {
		post := &Post{}
		user := &User{}

		err := rows.Scan(
			&post.ID, &post.UserID, &post.Content, &post.ImagePath, &post.Privacy, &post.CreatedAt, &post.UpdatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		post.User = user

		// Fetch comment count
		countQuery := "SELECT COUNT(*) FROM comments WHERE post_id = ?"
		if err := r.db.QueryRow(countQuery, post.ID).Scan(&post.CommentCount); err != nil {
			post.CommentCount = 0
		}

		posts = append(posts, post)
	}

	return posts, nil
}

func (r *Repository) GetPostCountByUserID(userID string) (int, error) {
	query := `SELECT COUNT(*) FROM posts WHERE user_id = ?`
	var count int
	err := r.db.QueryRow(query, userID).Scan(&count)
	if err != nil {
		return 0, err
	}
	return count, nil
}

func (r *Repository) canUserSeePosts(targetUserID, currentUserID string) (bool, error) {
	// If same user, can see all posts
	if targetUserID == currentUserID {
		return true, nil
	}

	// Check if target user is public
	query := `SELECT is_public FROM users WHERE id = ?`
	var isPublic bool
	err := r.db.QueryRow(query, targetUserID).Scan(&isPublic)
	if err != nil {
		return false, err
	}

	if isPublic {
		return true, nil
	}

	// Check if current user is following target user
	followQuery := `
		SELECT COUNT(*) FROM followers 
		WHERE follower_id = ? AND following_id = ? AND status = 'accepted'
	`
	var count int
	err = r.db.QueryRow(followQuery, currentUserID, targetUserID).Scan(&count)
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func (r *Repository) Update(post *Post) error {
	post.UpdatedAt = time.Now()

	query := `
		UPDATE posts 
		SET content = ?, image_path = ?, privacy = ?, updated_at = ?
		WHERE id = ? AND user_id = ?
	`

	result, err := r.db.Exec(query, post.Content, post.ImagePath, post.Privacy, post.UpdatedAt, post.ID, post.UserID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrPostNotFound
	}

	return nil
}

func (r *Repository) Delete(postID, userID string) error {
	query := `DELETE FROM posts WHERE id = ? AND user_id = ?`

	result, err := r.db.Exec(query, postID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrPostNotFound
	}

	return nil
}

// Comment methods
func (r *Repository) CreateComment(comment *Comment) error {
	comment.ID = uuid.New().String()
	comment.CreatedAt = time.Now()

	query := `
		INSERT INTO comments (id, post_id, user_id, content, image_path, created_at)
		VALUES (?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query,
		comment.ID, comment.PostID, comment.UserID, comment.Content, comment.ImagePath, comment.CreatedAt,
	)

	return err
}

func (r *Repository) GetCommentsByPostID(postID string) ([]*Comment, error) {
	query := `
		SELECT c.id, c.post_id, c.user_id, c.content, c.image_path, c.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM comments c
		JOIN users u ON c.user_id = u.id
		WHERE c.post_id = ?
		ORDER BY c.created_at ASC
	`

	rows, err := r.db.Query(query, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var comments []*Comment
	for rows.Next() {
		comment := &Comment{}
		user := &User{}

		err := rows.Scan(
			&comment.ID, &comment.PostID, &comment.UserID, &comment.Content, &comment.ImagePath, &comment.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		comment.User = user
		comments = append(comments, comment)
	}

	return comments, nil
}

func (r *Repository) GetCommentByID(commentID string) (*Comment, error) {
	query := `
		SELECT c.id, c.post_id, c.user_id, c.content, c.image_path, c.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM comments c
		JOIN users u ON c.user_id = u.id
		WHERE c.id = ?
	`

	comment := &Comment{}
	user := &User{}

	err := r.db.QueryRow(query, commentID).Scan(
		&comment.ID, &comment.PostID, &comment.UserID, &comment.Content, &comment.ImagePath, &comment.CreatedAt,
		&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
	)
	if err != nil {
		return nil, err
	}

	comment.User = user
	return comment, nil
}

// Add after Repository struct
func (r *Repository) SetPostAllowedFollowers(postID string, followerIDs []string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	stmt, err := tx.Prepare("INSERT INTO post_privacy (post_id, follower_id) VALUES (?, ?)")
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, fid := range followerIDs {
		if _, err := stmt.Exec(postID, fid); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *Repository) IsUserAllowedForPost(postID, userID string) (bool, error) {
	var count int
	err := r.db.QueryRow("SELECT COUNT(*) FROM post_privacy WHERE post_id = ? AND follower_id = ?", postID, userID).Scan(&count)
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

// Group posts (stored in group_posts table)
// These methods do not alter existing posts-table logic and safely add support for group-scoped posts.
func (r *Repository) CreateGroupPost(post *Post) error {
	post.ID = uuid.New().String()
	post.CreatedAt = time.Now()
	// UpdatedAt is not stored in group_posts; set to CreatedAt for consistency in responses
	post.UpdatedAt = post.CreatedAt

	// Expect GroupID to be non-nil for group posts
	var groupID string
	if post.GroupID != nil {
		groupID = *post.GroupID
	}

	query := `
		INSERT INTO group_posts (id, group_id, user_id, content, image_path, created_at)
		VALUES (?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query,
		post.ID, groupID, post.UserID, post.Content, post.ImagePath, post.CreatedAt,
	)
	return err
}

func (r *Repository) GetGroupPostsByGroupID(groupID string) ([]*Post, error) {
	query := `
		SELECT gp.id, gp.group_id, gp.user_id, gp.content, gp.image_path, gp.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM group_posts gp
		JOIN users u ON gp.user_id = u.id
		WHERE gp.group_id = ?
		ORDER BY gp.created_at DESC
	`

	rows, err := r.db.Query(query, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []*Post
	for rows.Next() {
		post := &Post{}
		user := &User{}
		var gid string

		if err := rows.Scan(
			&post.ID, &gid, &post.UserID, &post.Content, &post.ImagePath, &post.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		); err != nil {
			return nil, err
		}

		// Populate group-specific fields
		post.User = user
		post.UpdatedAt = post.CreatedAt
		post.GroupID = &gid

		// Comment count (shared comments table by post_id)
		if err := r.db.QueryRow("SELECT COUNT(*) FROM comments WHERE post_id = ?", post.ID).Scan(&post.CommentCount); err != nil {
			post.CommentCount = 0
		}

		// Get comments for group posts (same as regular posts)
		comments, err := r.GetCommentsByPostID(post.ID)
		if err != nil {
			// Don't fail the whole request if comments can't be fetched
			post.Comments = []*Comment{}
		} else {
			post.Comments = comments
		}

		posts = append(posts, post)
	}

	return posts, nil
}

// GetAll returns all posts in the database, regardless of privacy or user
func (r *Repository) GetAll() ([]*Post, error) {
	query := `
		SELECT p.id, p.user_id, p.content, p.image_path, p.privacy, p.created_at, p.updated_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM posts p
		JOIN users u ON p.user_id = u.id
		ORDER BY p.created_at DESC
	`

	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []*Post
	for rows.Next() {
		post := &Post{}
		user := &User{}

		err := rows.Scan(
			&post.ID, &post.UserID, &post.Content, &post.ImagePath, &post.Privacy, &post.CreatedAt, &post.UpdatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		post.User = user
		posts = append(posts, post)
	}

	return posts, nil
}

// Error types
var (
	ErrPostNotFound = &PostError{Message: "Post not found"}
)

type PostError struct {
	Message string
}

func (e *PostError) Error() string {
	return e.Message
}
