package groups

import (
	"database/sql"
	"log"
	"time"

	"github.com/google/uuid"
)

type Group struct {
	ID                 string    `json:"id"`
	Name               string    `json:"name"`
	Description        string    `json:"description"`
	CreatorID          string    `json:"creator_id"`
	CreatedAt          time.Time `json:"created_at"`
	Creator            *User     `json:"creator,omitempty"`
	Members            []*Member `json:"members,omitempty"`
	Posts              []*Post   `json:"posts,omitempty"`
	Events             []*Event  `json:"events,omitempty"`
	IsMember           bool      `json:"is_member"`
	HasPendingRequest  bool      `json:"has_pending_request"`
	MemberCount        int       `json:"member_count"`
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

type GroupInvitation struct {
	ID        string    `json:"id"`
	GroupID   string    `json:"group_id"`
	InviterID string    `json:"inviter_id"`
	InviteeID string    `json:"invitee_id"`
	Status    string    `json:"status"` // pending, accepted, declined
	CreatedAt time.Time `json:"created_at"`
	Group     *Group    `json:"group,omitempty"`
	Inviter   *User     `json:"inviter,omitempty"`
	Invitee   *User     `json:"invitee,omitempty"`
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
	memberID := uuid.New().String()
	createdAt := time.Now()
	
	memberQuery := `
		INSERT INTO group_members (id, group_id, user_id, status, created_at)
		VALUES (?, ?, ?, ?, ?)
	`
	
	_, err = r.db.Exec(memberQuery, memberID, group.ID, group.CreatorID, "accepted", createdAt)
	return err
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
		       u.id, u.first_name, u.last_name, u.avatar_path,
		       COALESCE(member_counts.count, 0) as member_count
		FROM groups g
		JOIN users u ON g.creator_id = u.id
		LEFT JOIN (
			SELECT group_id, COUNT(*) as count
			FROM group_members
			WHERE status = 'accepted'
			GROUP BY group_id
		) member_counts ON g.id = member_counts.group_id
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
			&group.MemberCount,
		)
		if err != nil {
			return nil, err
		}

		group.Creator = user
		groups = append(groups, group)
	}

	return groups, nil
}

// GroupMessage represents a message in a group chat
type GroupMessage struct {
	ID        string    `json:"id"`
	SenderID  string    `json:"sender_id"`
	GroupID   string    `json:"group_id"`
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"created_at"`
	// Sender information
	SenderName   string `json:"sender_name"`
	SenderAvatar string `json:"sender_avatar"`
}

// CreateGroupMessage creates a new message in a group
func (r *Repository) CreateGroupMessage(message *GroupMessage) error {
	message.ID = uuid.New().String()
	message.CreatedAt = time.Now()

	query := `
		INSERT INTO messages (id, sender_id, group_id, content, created_at)
		VALUES (?, ?, ?, ?, ?)
	`
	_, err := r.db.Exec(query, message.ID, message.SenderID, message.GroupID, message.Content, message.CreatedAt)
	return err
}

// GetGroupMessages retrieves all messages for a specific group
func (r *Repository) GetGroupMessages(groupID string) ([]*GroupMessage, error) {
	query := `
		SELECT m.id, m.sender_id, m.group_id, m.content, m.created_at,
		       u.first_name, u.last_name, u.avatar_path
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

	var messages []*GroupMessage
	for rows.Next() {
		message := &GroupMessage{}
		var firstName, lastName, avatarPath sql.NullString

		err := rows.Scan(
			&message.ID, &message.SenderID, &message.GroupID, &message.Content, &message.CreatedAt,
			&firstName, &lastName, &avatarPath,
		)
		if err != nil {
			return nil, err
		}

		// Build sender name
		message.SenderName = firstName.String
		if lastName.Valid {
			message.SenderName += " " + lastName.String
		}
		if avatarPath.Valid {
			message.SenderAvatar = avatarPath.String
		}

		messages = append(messages, message)
	}

	return messages, nil
}

func (r *Repository) GetByUserID(userID string) ([]*Group, error) {
	query := `
		SELECT g.id, g.name, g.description, g.creator_id, g.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path,
		       COALESCE(member_counts.count, 0) as member_count
		FROM groups g
		JOIN users u ON g.creator_id = u.id
		JOIN group_members gm ON g.id = gm.group_id
		LEFT JOIN (
			SELECT group_id, COUNT(*) as count
			FROM group_members
			WHERE status = 'accepted'
			GROUP BY group_id
		) member_counts ON g.id = member_counts.group_id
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
			&group.MemberCount,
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

	_, err := r.db.Exec(query,
		post.ID, post.GroupID, post.UserID, post.Content, post.ImagePath, post.CreatedAt,
	)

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

// Invitation methods
func (r *Repository) CreateInvitation(invitation *GroupInvitation) error {
	invitation.ID = uuid.New().String()
	invitation.CreatedAt = time.Now()

	log.Printf("[DEBUG] Creating invitation: ID=%s, GroupID=%s, InviterID=%s, InviteeID=%s, Status=%s", 
		invitation.ID, invitation.GroupID, invitation.InviterID, invitation.InviteeID, invitation.Status)
	
	query := `
		INSERT INTO group_invitations (id, group_id, inviter_id, invitee_id, status, created_at)
		VALUES (?, ?, ?, ?, ?, ?)
	`

	_, err := r.db.Exec(query, invitation.ID, invitation.GroupID, invitation.InviterID, invitation.InviteeID, invitation.Status, invitation.CreatedAt)
	if err != nil {
		log.Printf("[ERROR] Failed to create invitation: %v", err)
		return err
	}
	
	log.Printf("[DEBUG] Invitation created successfully: ID=%s", invitation.ID)
	return nil
}

func (r *Repository) AcceptInvitation(invitationID, userID string) error {
	// First, update the invitation status
	query := `
		UPDATE group_invitations 
		SET status = 'accepted' 
		WHERE id = ? AND invitee_id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, invitationID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return &GroupError{Message: "Invitation not found or already processed"}
	}

	// Get the group ID from the invitation
	var groupID string
	err = r.db.QueryRow("SELECT group_id FROM group_invitations WHERE id = ?", invitationID).Scan(&groupID)
	if err != nil {
		return err
	}

	// Add user as accepted member
	member := &Member{
		GroupID:   groupID,
		UserID:    userID,
		Status:    "accepted",
		CreatedAt: time.Now(),
	}

	return r.AddMember(member)
}

func (r *Repository) DeclineInvitation(invitationID, userID string) error {
	query := `
		UPDATE group_invitations 
		SET status = 'declined' 
		WHERE id = ? AND invitee_id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, invitationID, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return &GroupError{Message: "Invitation not found or already processed"}
	}

	return nil
}

func (r *Repository) GetInvitationsByGroupID(groupID string) ([]*GroupInvitation, error) {
	query := `
		SELECT gi.id, gi.group_id, gi.inviter_id, gi.invitee_id, gi.status, gi.created_at,
		       inviter.id, inviter.first_name, inviter.last_name, inviter.avatar_path,
		       invitee.id, invitee.first_name, invitee.last_name, invitee.avatar_path
		FROM group_invitations gi
		JOIN users inviter ON gi.inviter_id = inviter.id
		JOIN users invitee ON gi.invitee_id = invitee.id
		WHERE gi.group_id = ?
		ORDER BY gi.created_at DESC
	`

	rows, err := r.db.Query(query, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var invitations []*GroupInvitation
	for rows.Next() {
		invitation := &GroupInvitation{}
		inviter := &User{}
		invitee := &User{}

		err := rows.Scan(
			&invitation.ID, &invitation.GroupID, &invitation.InviterID, &invitation.InviteeID, &invitation.Status, &invitation.CreatedAt,
			&inviter.ID, &inviter.FirstName, &inviter.LastName, &inviter.AvatarPath,
			&invitee.ID, &invitee.FirstName, &invitee.LastName, &invitee.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		invitation.Inviter = inviter
		invitation.Invitee = invitee
		invitations = append(invitations, invitation)
	}

	return invitations, nil
}

// GetInvitationsByUserID gets all invitations received by a user (all statuses)
func (r *Repository) GetInvitationsByUserID(userID string) ([]*GroupInvitation, error) {
	log.Printf("[DEBUG] Fetching invitations for user: %s", userID)
	
	query := `
		SELECT gi.id, gi.group_id, gi.inviter_id, gi.invitee_id, gi.status, gi.created_at,
		       g.id, g.name, g.description, g.creator_id, g.created_at,
		       inviter.id, inviter.first_name, inviter.last_name, inviter.avatar_path
		FROM group_invitations gi
		JOIN groups g ON gi.group_id = g.id
		JOIN users inviter ON gi.inviter_id = inviter.id
		WHERE gi.invitee_id = ?
		ORDER BY gi.created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var invitations []*GroupInvitation
	for rows.Next() {
		invitation := &GroupInvitation{}
		group := &Group{}
		inviter := &User{}

		err := rows.Scan(
			&invitation.ID, &invitation.GroupID, &invitation.InviterID, &invitation.InviteeID, &invitation.Status, &invitation.CreatedAt,
			&group.ID, &group.Name, &group.Description, &group.CreatorID, &group.CreatedAt,
			&inviter.ID, &inviter.FirstName, &inviter.LastName, &inviter.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		invitation.Group = group
		invitation.Inviter = inviter
		invitations = append(invitations, invitation)
	}

	log.Printf("[DEBUG] Found %d invitations for user %s", len(invitations), userID)
	return invitations, nil
}

// GetSentInvitationsByUserID gets all invitations sent by a user (all statuses)
func (r *Repository) GetSentInvitationsByUserID(userID string) ([]*GroupInvitation, error) {
	query := `
		SELECT gi.id, gi.group_id, gi.inviter_id, gi.invitee_id, gi.status, gi.created_at,
		       g.id, g.name, g.description, g.creator_id, g.created_at,
		       invitee.id, invitee.first_name, invitee.last_name, invitee.avatar_path
		FROM group_invitations gi
		JOIN groups g ON gi.group_id = g.id
		JOIN users invitee ON gi.invitee_id = invitee.id
		WHERE gi.inviter_id = ?
		ORDER BY gi.created_at DESC
	`

	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var invitations []*GroupInvitation
	for rows.Next() {
		invitation := &GroupInvitation{}
		group := &Group{}
		invitee := &User{}

		err := rows.Scan(
			&invitation.ID, &invitation.GroupID, &invitation.InviterID, &invitation.InviteeID, &invitation.Status, &invitation.CreatedAt,
			&group.ID, &group.Name, &group.Description, &group.CreatorID, &group.CreatedAt,
			&invitee.ID, &invitee.FirstName, &invitee.LastName, &invitee.AvatarPath,
		)
		if err != nil {
			return nil, err
		}

		invitation.Group = group
		invitation.Invitee = invitee
		invitations = append(invitations, invitation)
	}

	return invitations, nil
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

// GetVisibleGroups returns groups visible to the current user based on following relationships and profile privacy
func (r *Repository) GetVisibleGroups(currentUserID string) ([]*Group, error) {
	query := `
		SELECT DISTINCT g.id, g.name, g.description, g.creator_id, g.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path,
		       CASE WHEN gm.user_id IS NOT NULL THEN 1 ELSE 0 END as is_member,
		       CASE WHEN gi.id IS NOT NULL AND gi.status = 'pending' THEN 1 ELSE 0 END as has_pending_request,
		       COALESCE(member_counts.count, 0) as member_count
		FROM groups g
		JOIN users u ON g.creator_id = u.id
		LEFT JOIN group_members gm ON g.id = gm.group_id AND gm.user_id = ? AND gm.status = 'accepted'
		LEFT JOIN group_invitations gi ON g.id = gi.group_id AND gi.inviter_id = ? AND gi.status = 'pending'
		LEFT JOIN (
			SELECT group_id, COUNT(*) as count
			FROM group_members
			WHERE status = 'accepted'
			GROUP BY group_id
		) member_counts ON g.id = member_counts.group_id
		WHERE 
			-- Exclude groups where user is already a member
			gm.user_id IS NULL
			AND (
				-- Always show groups created by the current user
				g.creator_id = ?
				OR
				-- Show groups from users with public profiles that current user follows
				(u.is_public = 1 AND EXISTS (
					SELECT 1 FROM followers f 
					WHERE f.follower_id = ? AND f.following_id = g.creator_id AND f.status = 'accepted'
				))
				OR
				-- Show groups from users with private profiles that mutually follow each other
				(u.is_public = 0 AND EXISTS (
					SELECT 1 FROM followers f1 
					WHERE f1.follower_id = ? AND f1.following_id = g.creator_id AND f1.status = 'accepted'
				) AND EXISTS (
					SELECT 1 FROM followers f2 
					WHERE f2.follower_id = g.creator_id AND f2.following_id = ? AND f2.status = 'accepted'
				))
			)
		ORDER BY g.created_at DESC
	`

	rows, err := r.db.Query(query, currentUserID, currentUserID, currentUserID, currentUserID, currentUserID, currentUserID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var groups []*Group
	for rows.Next() {
		group := &Group{}
		user := &User{}
		var isMember, hasPendingRequest int

		err := rows.Scan(
			&group.ID, &group.Name, &group.Description, &group.CreatorID, &group.CreatedAt,
			&user.ID, &user.FirstName, &user.LastName, &user.AvatarPath,
			&isMember, &hasPendingRequest, &group.MemberCount,
		)

		if err != nil {
			return nil, err
		}

		group.Creator = user
		group.IsMember = isMember == 1
		group.HasPendingRequest = hasPendingRequest == 1
		groups = append(groups, group)
	}

	return groups, nil
}

// CreateJoinRequest creates a join request (invitation) from a user to join a group
// The user becomes the "inviter" and the group creator becomes the "invitee" who needs to approve
func (r *Repository) CreateJoinRequest(userID, groupID string) (*GroupInvitation, error) {
	// First, get the group to find the creator
	group, err := r.GetByID(groupID)
	if err != nil {
		return nil, err
	}

	// Check if user is already a member
	isMember, err := r.IsMember(groupID, userID)
	if err != nil {
		return nil, err
	}
	if isMember {
		return nil, &GroupError{Message: "User is already a member of this group"}
	}

	// Check if a join request already exists
	log.Printf("[DEBUG] Checking for existing invitation: userID=%s, groupID=%s", userID, groupID)
	existingInvitation, err := r.GetInvitationByUserAndGroup(userID, groupID)
	log.Printf("[DEBUG] GetInvitationByUserAndGroup result: invitation=%+v, err=%v", existingInvitation, err)
	if err == nil && existingInvitation != nil {
		if existingInvitation.Status == "pending" {
			return nil, &GroupError{Message: "Join request already pending"}
		}
		// If there's any existing invitation (declined, accepted, etc.), delete it to avoid unique constraint issues
		log.Printf("[DEBUG] Found existing invitation with status '%s', deleting it: ID=%s", existingInvitation.Status, existingInvitation.ID)
		deleteQuery := `DELETE FROM group_invitations WHERE id = ?`
		_, err := r.db.Exec(deleteQuery, existingInvitation.ID)
		if err != nil {
			log.Printf("[ERROR] Failed to delete existing invitation: %v", err)
			return nil, err
		}
		log.Printf("[DEBUG] Successfully deleted existing invitation: ID=%s", existingInvitation.ID)
	}

	// Also clean up any other invitations for this user/group combination to be extra safe
	log.Printf("[DEBUG] Cleaning up any remaining invitations for user %s in group %s", userID, groupID)
	cleanupQuery := `DELETE FROM group_invitations WHERE group_id = ? AND (inviter_id = ? OR invitee_id = ?)`
	result, err := r.db.Exec(cleanupQuery, groupID, userID, userID)
	if err != nil {
		log.Printf("[ERROR] Failed to cleanup invitations: %v", err)
		return nil, err
	}
	if result != nil {
		rowsAffected, _ := result.RowsAffected()
		log.Printf("[DEBUG] Cleaned up %d invitation records for user %s in group %s", rowsAffected, userID, groupID)
	}

	// Create new join request as invitation
	// User requesting to join is the "inviter", group creator is the "invitee"
	invitation := &GroupInvitation{
		ID:        uuid.New().String(),
		GroupID:   groupID,
		InviterID: userID,        // User requesting to join
		InviteeID: group.CreatorID, // Group creator who needs to approve
		Status:    "pending",
		CreatedAt: time.Now(),
	}

	err = r.CreateInvitation(invitation)
	if err != nil {
		return nil, err
	}

	return invitation, nil
}

// GetInvitationByUserAndGroup checks if there's an existing invitation between user and group
func (r *Repository) GetInvitationByUserAndGroup(userID, groupID string) (*GroupInvitation, error) {
	query := `
		SELECT id, group_id, inviter_id, invitee_id, status, created_at
		FROM group_invitations
		WHERE (inviter_id = ? OR invitee_id = ?) AND group_id = ?
		ORDER BY created_at DESC
		LIMIT 1
	`

	row := r.db.QueryRow(query, userID, userID, groupID)
	invitation := &GroupInvitation{}

	err := row.Scan(
		&invitation.ID, &invitation.GroupID, &invitation.InviterID,
		&invitation.InviteeID, &invitation.Status, &invitation.CreatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil // No invitation found
	}
	if err != nil {
		return nil, err
	}

	return invitation, nil
}
