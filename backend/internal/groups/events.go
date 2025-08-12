
package groups
import (
  "database/sql"
  "fmt"
  "time"
  "github.com/google/uuid"
)
// Event represents a group event
type Event struct {
  ID          string       `json:"id"`
  GroupID     string       `json:"group_id"`
  Title       string       `json:"title"`
  Description string       `json:"description"`
  EventDate   time.Time    `json:"event_date"`
  CreatedBy   string       `json:"created_by"`
  CreatedAt   time.Time    `json:"created_at"`
  CreatorName string       `json:"creator_name"`
  Options     []EventOption `json:"options"`
  UserResponse *EventResponse `json:"user_response,omitempty"`
  ResponseCounts map[string]int `json:"response_counts"`
}
// EventOption represents a customizable option for an event
type EventOption struct {
  ID          string    `json:"id"`
  EventID     string    `json:"event_id"`
  OptionText  string    `json:"option_text"`
  OptionOrder int       `json:"option_order"`
  CreatedAt   time.Time `json:"created_at"`
}
// EventResponse represents a user's response to an event
type EventResponse struct {
  ID        string    `json:"id"`
  EventID   string    `json:"event_id"`
  UserID    string    `json:"user_id"`
  OptionID  string    `json:"option_id"`
  CreatedAt time.Time `json:"created_at"`
}
// CreateEventRequest represents the request to create an event
type CreateEventRequest struct {
  Title       string    `json:"title"`
  Description string    `json:"description"`
  EventDate   time.Time `json:"event_date"`
  Options     []string  `json:"options"`
}
// CreateEvent creates a new event for a group
func (r *Repository) CreateEvent(groupID, userID string, req CreateEventRequest) (*Event, error) {
  // Validate options (2-4 options required)
  if len(req.Options) < 2 || len(req.Options) > 4 {
    return nil, fmt.Errorf("event must have between 2 and 4 options")
  }
  // Validate that user is a member of the group
  isMember, err := r.IsMember(groupID, userID)
  if err != nil {
    return nil, fmt.Errorf("failed to check group membership: %w", err)
  }
  if !isMember {
    return nil, fmt.Errorf("user is not a member of this group")
  }
  // Start transaction
  tx, err := r.db.Begin()
  if err != nil {
    return nil, fmt.Errorf("failed to begin transaction: %w", err)
  }
  defer tx.Rollback()
  // Create event
  eventID := uuid.New().String()
  eventQuery := `
    INSERT INTO group_events (id, group_id, title, description, event_date, created_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `
  _, err = tx.Exec(eventQuery, eventID, groupID, req.Title, req.Description, req.EventDate, userID)
  if err != nil {
    return nil, fmt.Errorf("failed to create event: %w", err)
  }
  // Create event options
  var options []EventOption
  for i, optionText := range req.Options {
    optionID := uuid.New().String()
    optionQuery := `
      INSERT INTO event_options (id, event_id, option_text, option_order)
      VALUES (?, ?, ?, ?)
    `
    _, err = tx.Exec(optionQuery, optionID, eventID, optionText, i)
    if err != nil {
      return nil, fmt.Errorf("failed to create event option: %w", err)
    }
    options = append(options, EventOption{
      ID:          optionID,
      EventID:     eventID,
      OptionText:  optionText,
      OptionOrder: i,
      CreatedAt:   time.Now(),
    })
  }
  // Commit transaction
  if err = tx.Commit(); err != nil {
    return nil, fmt.Errorf("failed to commit transaction: %w", err)
  }
  // Return the created event
  event := &Event{
    ID:          eventID,
    GroupID:     groupID,
    Title:       req.Title,
    Description: req.Description,
    EventDate:   req.EventDate,
    CreatedBy:   userID,
    CreatedAt:   time.Now(),
    Options:     options,
    ResponseCounts: make(map[string]int),
  }
  return event, nil
}
// GetEventsByGroupID retrieves all events for a group
func (r *Repository) GetEventsByGroupID(groupID, userID string) ([]Event, error) {
  // Validate that user is a member of the group
  isMember, err := r.IsMember(groupID, userID)
  if err != nil {
    return nil, fmt.Errorf("failed to check group membership: %w", err)
  }
  if !isMember {
    return nil, fmt.Errorf("user is not a member of this group")
  }
  // Get events with creator information
  eventQuery := `
    SELECT ge.id, ge.group_id, ge.title, ge.description, ge.event_date, ge.created_by, ge.created_at,
           u.first_name, u.last_name
    FROM group_events ge
    JOIN users u ON ge.created_by = u.id
    WHERE ge.group_id = ?
    ORDER BY ge.event_date ASC
  `
  rows, err := r.db.Query(eventQuery, groupID)
  if err != nil {
    return nil, fmt.Errorf("failed to query events: %w", err)
  }
  defer rows.Close()
  var events []Event
  for rows.Next() {
    var event Event
    var creatorFirstName, creatorLastName string
    err := rows.Scan(&event.ID, &event.GroupID, &event.Title, &event.Description,
      &event.EventDate, &event.CreatedBy, &event.CreatedAt, &creatorFirstName, &creatorLastName)
    if err != nil {
      return nil, fmt.Errorf("failed to scan event: %w", err)
    }
    
    // Set creator name
    event.CreatorName = creatorFirstName + " " + creatorLastName
    // Get options for this event
    options, err := r.getEventOptions(event.ID)
    if err != nil {
      return nil, fmt.Errorf("failed to get event options: %w", err)
    }
    event.Options = options
    // Get user's response for this event
    userResponse, err := r.getUserEventResponse(event.ID, userID)
    if err != nil && err != sql.ErrNoRows {
      return nil, fmt.Errorf("failed to get user response: %w", err)
    }
    if err == nil {
      event.UserResponse = userResponse
    }
    // Get response counts for each option
    responseCounts, err := r.getEventResponseCounts(event.ID)
    if err != nil {
      return nil, fmt.Errorf("failed to get response counts: %w", err)
    }
    event.ResponseCounts = responseCounts
    events = append(events, event)
  }
  return events, nil
}
// RespondToEvent allows a user to respond to an event
func (r *Repository) RespondToEvent(eventID, userID, optionID string) error {
  // Validate that the option belongs to the event
  optionQuery := `SELECT event_id FROM event_options WHERE id = ?`
  var eventIDFromOption string
  err := r.db.QueryRow(optionQuery, optionID).Scan(&eventIDFromOption)
  if err != nil {
    if err == sql.ErrNoRows {
      return fmt.Errorf("invalid option ID")
    }
    return fmt.Errorf("failed to validate option: %w", err)
  }
  if eventIDFromOption != eventID {
    return fmt.Errorf("option does not belong to this event")
  }
  // Get the group ID for the event
  eventQuery := `SELECT group_id FROM group_events WHERE id = ?`
  var groupID string
  err = r.db.QueryRow(eventQuery, eventID).Scan(&groupID)
  if err != nil {
    if err == sql.ErrNoRows {
      return fmt.Errorf("event not found")
    }
    return fmt.Errorf("failed to get event: %w", err)
  }
  // Validate that user is a member of the group
  isMember, err := r.IsMember(groupID, userID)
  if err != nil {
    return fmt.Errorf("failed to check group membership: %w", err)
  }
  if !isMember {
    return fmt.Errorf("user is not a member of this group")
  }
  // Insert or update the response
  responseID := uuid.New().String()
  responseQuery := `
    INSERT OR REPLACE INTO event_responses (id, event_id, user_id, option_id)
    VALUES (?, ?, ?, ?)
  `
  _, err = r.db.Exec(responseQuery, responseID, eventID, userID, optionID)
  if err != nil {
    return fmt.Errorf("failed to save response: %w", err)
  }
  return nil
}
// getEventOptions retrieves options for an event
func (r *Repository) getEventOptions(eventID string) ([]EventOption, error) {
  query := `
    SELECT id, event_id, option_text, option_order, created_at
    FROM event_options
    WHERE event_id = ?
    ORDER BY option_order ASC
  `
  rows, err := r.db.Query(query, eventID)
  if err != nil {
    return nil, err
  }
  defer rows.Close()
  var options []EventOption
  for rows.Next() {
    var option EventOption
    err := rows.Scan(&option.ID, &option.EventID, &option.OptionText,
      &option.OptionOrder, &option.CreatedAt)
    if err != nil {
      return nil, err
    }
    options = append(options, option)
  }
  return options, nil
}
// getUserEventResponse retrieves a user's response to an event
func (r *Repository) getUserEventResponse(eventID, userID string) (*EventResponse, error) {
  query := `
    SELECT id, event_id, user_id, option_id, created_at
    FROM event_responses
    WHERE event_id = ? AND user_id = ?
  `
  var response EventResponse
  err := r.db.QueryRow(query, eventID, userID).Scan(
    &response.ID, &response.EventID, &response.UserID,
    &response.OptionID, &response.CreatedAt)
  if err != nil {
    return nil, err
  }
  return &response, nil
}
// getEventResponseCounts retrieves response counts for each option of an event
func (r *Repository) getEventResponseCounts(eventID string) (map[string]int, error) {
  query := `
    SELECT eo.option_text, COUNT(er.id) as count
    FROM event_options eo
    LEFT JOIN event_responses er ON eo.id = er.option_id
    WHERE eo.event_id = ?
    GROUP BY eo.id, eo.option_text
    ORDER BY eo.option_order ASC
  `
  rows, err := r.db.Query(query, eventID)
  if err != nil {
    return nil, err
  }
  defer rows.Close()
  counts := make(map[string]int)
  for rows.Next() {
    var optionText string
    var count int
    err := rows.Scan(&optionText, &count)
    if err != nil {
      return nil, err
    }
    counts[optionText] = count
  }
  return counts, nil
}
// RemoveEventResponse removes a user's response to an event (for toggle functionality)
func (r *Repository) RemoveEventResponse(eventID, userID string) error {
  // Get the group ID for the event to validate membership
  eventQuery := `SELECT group_id FROM group_events WHERE id = ?`
  var groupID string
  err := r.db.QueryRow(eventQuery, eventID).Scan(&groupID)
  if err != nil {
    if err == sql.ErrNoRows {
      return fmt.Errorf("event not found")
    }
    return fmt.Errorf("failed to get event: %w", err)
  }
  // Validate that user is a member of the group
  isMember, err := r.IsMember(groupID, userID)
  if err != nil {
    return fmt.Errorf("failed to check group membership: %w", err)
  }
  if !isMember {
    return fmt.Errorf("user is not a member of this group")
  }
  // Check if user has a response to remove
  checkQuery := `SELECT id FROM event_responses WHERE event_id = ? AND user_id = ?`
  var responseID string
  err = r.db.QueryRow(checkQuery, eventID, userID).Scan(&responseID)
  if err != nil {
    if err == sql.ErrNoRows {
      return fmt.Errorf("no response found")
    }
    return fmt.Errorf("failed to check existing response: %w", err)
  }
  // Remove the response
  deleteQuery := `DELETE FROM event_responses WHERE event_id = ? AND user_id = ?`
  _, err = r.db.Exec(deleteQuery, eventID, userID)
  if err != nil {
    return fmt.Errorf("failed to remove response: %w", err)
  }
  return nil
}
// EventVoterDetails represents voter information for an option
type EventVoterDetails struct {
  OptionID   string `json:"option_id"`
  OptionText string `json:"option_text"`
  Voters     []EventVoter `json:"voters"`
}
// EventVoter represents a user who voted for an option
type EventVoter struct {
  UserID    string `json:"user_id"`
  FirstName string `json:"first_name"`
  LastName  string `json:"last_name"`
  AvatarPath string `json:"avatar_path"`
}
// GetEventVoterDetails retrieves detailed voter information for each option of an event
func (r *Repository) GetEventVoterDetails(eventID, userID string) ([]EventVoterDetails, error) {
  // Get the group ID for the event to validate membership
  eventQuery := `SELECT group_id FROM group_events WHERE id = ?`
  var groupID string
  err := r.db.QueryRow(eventQuery, eventID).Scan(&groupID)
  if err != nil {
    if err == sql.ErrNoRows {
      return nil, fmt.Errorf("event not found")
    }
    return nil, fmt.Errorf("failed to get event: %w", err)
  }
  // Validate that user is a member of the group
  isMember, err := r.IsMember(groupID, userID)
  if err != nil {
    return nil, fmt.Errorf("failed to check group membership: %w", err)
  }
  if !isMember {
    return nil, fmt.Errorf("user is not a member of this group")
  }
  // Get all options and their voters
  query := `
    SELECT 
      eo.id as option_id,
      eo.option_text,
      COALESCE(u.id, '') as user_id,
      COALESCE(u.first_name, '') as first_name,
      COALESCE(u.last_name, '') as last_name,
      COALESCE(u.avatar_path, '') as avatar_path
    FROM event_options eo
    LEFT JOIN event_responses er ON eo.id = er.option_id
    LEFT JOIN users u ON er.user_id = u.id
    WHERE eo.event_id = ?
    ORDER BY eo.option_order ASC, u.first_name ASC, u.last_name ASC
  `
  rows, err := r.db.Query(query, eventID)
  if err != nil {
    return nil, fmt.Errorf("failed to get voter details: %w", err)
  }
  defer rows.Close()
  // Group results by option
  optionMap := make(map[string]*EventVoterDetails)
  for rows.Next() {
    var optionID, optionText, userID, firstName, lastName, avatarPath string
    err := rows.Scan(&optionID, &optionText, &userID, &firstName, &lastName, &avatarPath)
    if err != nil {
      return nil, fmt.Errorf("failed to scan voter details: %w", err)
    }
    // Initialize option if not exists
    if _, exists := optionMap[optionID]; !exists {
      optionMap[optionID] = &EventVoterDetails{
        OptionID:   optionID,
        OptionText: optionText,
        Voters:     []EventVoter{},
      }
    }
    // Add voter if exists (userID will be empty if no votes for this option)
    if userID != "" {
      voter := EventVoter{
        UserID:     userID,
        FirstName:  firstName,
        LastName:   lastName,
        AvatarPath: avatarPath,
      }
      optionMap[optionID].Voters = append(optionMap[optionID].Voters, voter)
    }
  }
  // Convert map to slice and maintain order
  var result []EventVoterDetails
  optionsQuery := `SELECT id FROM event_options WHERE event_id = ? ORDER BY option_order ASC`
  optionRows, err := r.db.Query(optionsQuery, eventID)
  if err != nil {
    return nil, fmt.Errorf("failed to get options order: %w", err)
  }
  defer optionRows.Close()
  for optionRows.Next() {
    var optionID string
    err := optionRows.Scan(&optionID)
    if err != nil {
      return nil, fmt.Errorf("failed to scan option ID: %w", err)
    }
    if details, exists := optionMap[optionID]; exists {
      result = append(result, *details)
    }
  }
  return result, nil
}
