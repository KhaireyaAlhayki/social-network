package groups

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type Group struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	CreatorID   string    `json:"creator_id"`
	CreatedAt   time.Time `json:"created_at"`
	Creator     *User     `json:"creator,omitempty"`
	Members     []*Member `json:"members,omitempty"`
	Posts       []*Post   `json:"posts,omitempty"`
	Events      []*Event  `json:"events,omitempty"`
}

type Member struct {
	ID        string    `json:"id"`
	GroupID   string    `json:"group_id"`
	UserID    string    `json:"user_id"`
	Status    string    `json:"status"` // pending, accepted, declined
	CreatedAt time.Time `json:"created_at"`
	User      *User     `json:"user,omitempty"`
}

type Post struct {
	ID        string    `json:"id"`
	GroupID   string    `json:"group_id"`
	UserID    string    `json:"user_id"`
	Content   string    `json:"content"`
	ImagePath *string   `json:"image_path,omitempty"`
	CreatedAt time.Time `json:"created_at"`
	User      *User     `json:"user,omitempty"`
}

type Event struct {
	ID          string           `json:"id"`
	GroupID     string           `json:"group_id"`
	Title       string           `json:"title"`
	Description string           `json:"description"`
	EventDate   time.Time        `json:"event_date"`
	CreatedBy   string           `json:"created_by"`
	CreatedAt   time.Time        `json:"created_at"`
	Responses   []*EventResponse `json:"responses,omitempty"`
}

type EventResponse struct {
	ID       string `json:"id"`
	EventID  string `json:"event_id"`
	UserID   string `json:"user_id"`
	Response string `json:"response"` // going, not_going
	User     *User  `json:"user,omitempty"`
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

// Group methods
func (r *Repository) Create(group *Group) error {
	group.ID = uuid.New().String()
	group.CreatedAt = time.Now()

	query := `
		INSERT INTO groups (id, name, description, creator_id, created_at)
		VALUES (?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query, group.ID, group.Name, group.Description, group.CreatorID, group.CreatedAt)
	if err != nil {
		return err
	}

	// Add creator as accepted member
	member := &Member{
		GroupID:   group.ID,
		UserID:    group.CreatorID,
		Status:    "accepted",
		CreatedAt: time.Now(),
	}

	return r.AddMember(member)
}

func (r *Repository) GetByID(id string) (*Group, error) {
	group := &Group{}
	query := `
		SELECT g.id, g.name, g.description, g.creator_id, g.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM groups g
		JOIN users u ON g.creator_id = u.id
		WHERE g.id = ?
	`

	user := &User{}
	err := r.db.QueryRow(query, id).Scan(
		&group.ID, &group.Name, &group.Description, &group.CreatorID, &group.CreatedAt,
		&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
	)

	if err != nil {
		return nil, err
	}

	group.Creator = user

	// Get members
	members, err := r.GetMembersByGroupID(id)
	if err != nil {
		return nil, err
	}
	group.Members = members

	return group, nil
}

func (r *Repository) GetAll() ([]*Group, error) {
	query := `
		SELECT g.id, g.name, g.description, g.creator_id, g.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM groups g
		JOIN users u ON g.creator_id = u.id
		ORDER BY g.created_at DESC
	`

	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var groups []*Group
	for rows.Next() {
		group := &Group{}
		user := &User{}

		err := rows.Scan(
			&group.ID, &group.Name, &group.Description, &group.CreatorID, &group.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		group.Creator = user
		groups = append(groups, group)
	}

	return groups, nil
}

func (r *Repository) GetByUserID(userID string) ([]*Group, error) {
	query := `
		SELECT g.id, g.name, g.description, g.creator_id, g.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM groups g
		JOIN users u ON g.creator_id = u.id
		JOIN group_members gm ON g.id = gm.group_id
		WHERE gm.user_id = ? AND gm.status = 'accepted'
		ORDER BY g.created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var groups []*Group
	for rows.Next() {
		group := &Group{}
		user := &User{}

		err := rows.Scan(
			&group.ID, &group.Name, &group.Description, &group.CreatorID, &group.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		group.Creator = user
		groups = append(groups, group)
	}

	return groups, nil
}

// Member methods
func (r *Repository) AddMember(member *Member) error {
	member.ID = uuid.New().String()

	query := `
		INSERT INTO group_members (id, group_id, user_id, status, created_at)
		VALUES (?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query, member.ID, member.GroupID, member.UserID, member.Status, member.CreatedAt)
	return err
}

func (r *Repository) AcceptMemberRequest(groupID, userID string) error {
	query := `
		UPDATE group_members 
		SET status = 'accepted' 
		WHERE group_id = ? AND user_id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, groupID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrMemberRequestNotFound
	}

	return nil
}

func (r *Repository) DeclineMemberRequest(groupID, userID string) error {
	query := `
		UPDATE group_members 
		SET status = 'declined' 
		WHERE group_id = ? AND user_id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, groupID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrMemberRequestNotFound
	}

	return nil
}

func (r *Repository) RemoveMember(groupID, userID string) error {
	query := `DELETE FROM group_members WHERE group_id = ? AND user_id = ?`

	result, err := r.db.Exec(query, groupID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return ErrMemberNotFound
	}

	return nil
}

func (r *Repository) GetMembersByGroupID(groupID string) ([]*Member, error) {
	query := `
		SELECT gm.id, gm.group_id, gm.user_id, gm.status, gm.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM group_members gm
		JOIN users u ON gm.user_id = u.id
		WHERE gm.group_id = ? AND gm.status = 'accepted'
		ORDER BY gm.created_at ASC
	`

	rows, err := r.db.Query(query, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var members []*Member
	for rows.Next() {
		member := &Member{}
		user := &User{}

		err := rows.Scan(
			&member.ID, &member.GroupID, &member.UserID, &member.Status, &member.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		member.User = user
		members = append(members, member)
	}

	return members, nil
}

func (r *Repository) GetPendingRequests(groupID string) ([]*Member, error) {
	query := `
		SELECT gm.id, gm.group_id, gm.user_id, gm.status, gm.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM group_members gm
		JOIN users u ON gm.user_id = u.id
		WHERE gm.group_id = ? AND gm.status = 'pending'
		ORDER BY gm.created_at ASC
	`

	rows, err := r.db.Query(query, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var members []*Member
	for rows.Next() {
		member := &Member{}
		user := &User{}

		err := rows.Scan(
			&member.ID, &member.GroupID, &member.UserID, &member.Status, &member.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		member.User = user
		members = append(members, member)
	}

	return members, nil
}

func (r *Repository) IsMember(groupID, userID string) (bool, error) {
	query := `
		SELECT COUNT(*) FROM group_members 
		WHERE group_id = ? AND user_id = ? AND status = 'accepted'
	`

	var count int
	err := r.db.QueryRow(query, groupID, userID).Scan(&count)
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

// Post methods
func (r *Repository) CreatePost(post *Post) error {
	post.ID = uuid.New().String()
	post.CreatedAt = time.Now()

	query := `
		INSERT INTO group_posts (id, group_id, user_id, content, image_path, created_at)
		VALUES (?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query, post.ID, post.GroupID, post.UserID, post.Content, post.ImagePath, post.CreatedAt)
	return err
}

func (r *Repository) GetPostsByGroupID(groupID string) ([]*Post, error) {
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

		err := rows.Scan(
			&post.ID, &post.GroupID, &post.UserID, &post.Content, &post.ImagePath, &post.CreatedAt,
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

// Event methods
func (r *Repository) CreateEvent(event *Event) error {
	event.ID = uuid.New().String()
	event.CreatedAt = time.Now()

	query := `
		INSERT INTO group_events (id, group_id, title, description, event_date, created_by, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query, event.ID, event.GroupID, event.Title, event.Description, event.EventDate, event.CreatedBy, event.CreatedAt)
	return err
}

func (r *Repository) GetEventsByGroupID(groupID string) ([]*Event, error) {
	query := `
		SELECT ge.id, ge.group_id, ge.title, ge.description, ge.event_date, ge.created_by, ge.created_at
		FROM group_events ge
		WHERE ge.group_id = ?
		ORDER BY ge.event_date ASC
	`

	rows, err := r.db.Query(query, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var events []*Event
	for rows.Next() {
		event := &Event{}

		err := rows.Scan(
			&event.ID, &event.GroupID, &event.Title, &event.Description, &event.EventDate, &event.CreatedBy, &event.CreatedAt,
		)
		if err != nil {
			return nil, err
		}

		// Get responses for this event
		responses, err := r.GetEventResponses(event.ID)
		if err != nil {
			return nil, err
		}
		event.Responses = responses

		events = append(events, event)
	}

	return events, nil
}

func (r *Repository) CreateEventResponse(response *EventResponse) error {
	response.ID = uuid.New().String()

	query := `
		INSERT INTO event_responses (id, event_id, user_id, response)
		VALUES (?, ?, ?, ?)
	`

	_, err := r.db.Exec(query, response.ID, response.EventID, response.UserID, response.Response)
	return err
}

func (r *Repository) GetEventResponses(eventID string) ([]*EventResponse, error) {
	query := `
		SELECT er.id, er.event_id, er.user_id, er.response,
		       u.id, u.first_name, u.last_name, u.avatar_path
		FROM event_responses er
		JOIN users u ON er.user_id = u.id
		WHERE er.event_id = ?
		ORDER BY er.id ASC
	`

	rows, err := r.db.Query(query, eventID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var responses []*EventResponse
	for rows.Next() {
		response := &EventResponse{}
		user := &User{}

		err := rows.Scan(
			&response.ID, &response.EventID, &response.UserID, &response.Response,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		response.User = user
		responses = append(responses, response)
	}

	return responses, nil
}

// Error types
var (
	ErrMemberRequestNotFound = &GroupError{Message: "Member request not found"}
	ErrMemberNotFound        = &GroupError{Message: "Member not found"}
)

type GroupError struct {
	Message string
}

func (e *GroupError) Error() string {
	return e.Message
}
