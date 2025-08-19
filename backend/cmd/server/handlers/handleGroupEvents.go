package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
	"social-network/internal/auth"

	"social-network/internal/groups"


	"github.com/gorilla/mux"
)

// Event handlers
func (s *Server) HandleGetGroupEvents(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]
	log.Printf("[DEBUG] handleGetGroupEvents called for group: %s", groupID)

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Printf("[ERROR] handleGetGroupEvents: No authenticated user")
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}
	log.Printf("[DEBUG] handleGetGroupEvents: User %s requesting events for group %s", currentUser.ID, groupID)

	// Get events for the group
	events, err := s.GroupRepo.GetEventsByGroupID(groupID, currentUser.ID)
	if err != nil {
		log.Printf("[ERROR] handleGetGroupEvents: GetEventsByGroupID failed: %v", err)
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can view events")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get events: "+err.Error())
		return
	}

	log.Printf("[DEBUG] handleGetGroupEvents: Found %d events for group %s", len(events), groupID)
	auth.WriteJSON(w, http.StatusOK, events)
}

func (s *Server) HandleCreateGroupEvent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]
	log.Printf("[DEBUG] handleCreateGroupEvent called for group: %s", groupID)

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Printf("[ERROR] handleCreateGroupEvent: No authenticated user")
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}
	log.Printf("[DEBUG] handleCreateGroupEvent: User %s creating event for group %s", currentUser.ID, groupID)

	// Parse request body
	var reqBody struct {
		Title       string   `json:"title"`
		Description string   `json:"description"`
		EventDate   string   `json:"event_date"`
		Options     []string `json:"options"`
	}
	if err := json.NewDecoder(r.Body).Decode(&reqBody); err != nil {
		log.Printf("[ERROR] handleCreateGroupEvent: Failed to decode request body: %v", err)
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}
	log.Printf("[DEBUG] handleCreateGroupEvent: Parsed request body: %+v", reqBody)

	// Parse the datetime-local format and treat it as Bahrain time (UTC+3)
	eventDate, err := time.Parse("2006-01-02T15:04", reqBody.EventDate)
	if err != nil {
		log.Printf("[ERROR] handleCreateGroupEvent: Failed to parse event date '%s': %v", reqBody.EventDate, err)
		auth.WriteError(w, http.StatusBadRequest, "Invalid event date format")
		return
	}
	// Convert to UTC by subtracting 3 hours (Bahrain is UTC+3)
	eventDate = eventDate.Add(-3 * time.Hour)

	req := groups.CreateEventRequest{
		Title:       reqBody.Title,
		Description: reqBody.Description,
		EventDate:   eventDate,
		Options:     reqBody.Options,
	}
	log.Printf("[DEBUG] handleCreateGroupEvent: Converted request: %+v", req)

	// Validate required fields
	if req.Title == "" {
		auth.WriteError(w, http.StatusBadRequest, "Title is required")
		return
	}

	if req.EventDate.IsZero() {
		auth.WriteError(w, http.StatusBadRequest, "Event date is required")
		return
	}

	// Validate event date is in the future
	if req.EventDate.Before(time.Now()) {
		auth.WriteError(w, http.StatusBadRequest, "Event date must be in the future")
		return
	}

	// Validate options
	if len(req.Options) < 2 || len(req.Options) > 4 {
		auth.WriteError(w, http.StatusBadRequest, "Event must have between 2 and 4 options")
		return
	}

	// If no options provided, use defaults
	if len(req.Options) == 0 {
		req.Options = []string{"Going", "Not Going"}
	}

	// Create the event
	event, err := s.GroupRepo.CreateEvent(groupID, currentUser.ID, req)
	if err != nil {
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can create events")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create event: "+err.Error())
		return
	}

	// Get group information for notifications
	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		log.Printf("Failed to get group info for notifications: %v", err)
	} else {
		// Get all group members to notify them about the new event
		members, err := s.GroupRepo.GetMembersByGroupID(groupID)
		if err != nil {
			log.Printf("Failed to get group members for event notifications: %v", err)
		} else {
			creatorName := currentUser.FirstName + " " + currentUser.LastName

			// Send notifications to all group members except the creator
			for _, member := range members {
				if member.UserID != currentUser.ID {
					// Create database notification
					err := s.NotifRepo.CreateGroupEventNotification(
						member.UserID,
						groupID,
						group.Name,
						req.Title,
						creatorName,
					)
					if err != nil {
						log.Printf("Failed to create event notification for user %s: %v", member.UserID, err)
					}

					// Send real-time WebSocket notification
					notification := map[string]interface{}{
						"type": "group_event",
						"data": map[string]interface{}{
							"group_id":     groupID,
							"group_name":   group.Name,
							"event_title":  req.Title,
							"creator_name": creatorName,
							"message":      creatorName + " in " + group.Name + " made an event \"" + req.Title + "\"",
						},
					}
					notificationBytes, _ := json.Marshal(notification)
					s.WsHub.SendToUser(member.UserID, notificationBytes)
				}
			}
		}
	}

	auth.WriteJSON(w, http.StatusCreated, event)
}

func (s *Server) HandleRespondToEvent(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["groupId"]
	eventID := vars["eventId"]

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	var err error
	var message string

	if r.Method == "DELETE" {
		// Remove vote
		err = s.GroupRepo.RemoveEventResponse(eventID, currentUser.ID)
		message = "Vote removed successfully"
	} else {
		// Add/change vote (POST method)
		// Parse request body
		var req struct {
			OptionID string `json:"option_id"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
			return
		}

		if req.OptionID == "" {
			auth.WriteError(w, http.StatusBadRequest, "Option ID is required")
			return
		}

		// Respond to the event
		err = s.GroupRepo.RespondToEvent(eventID, currentUser.ID, req.OptionID)
		message = "Response recorded successfully"
	}

	if err != nil {
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can respond to events")
			return
		}
		if err.Error() == "event not found" {
			auth.WriteError(w, http.StatusNotFound, "Event not found")
			return
		}
		if err.Error() == "invalid option ID" || err.Error() == "option does not belong to this event" {
			auth.WriteError(w, http.StatusBadRequest, "Invalid option")
			return
		}
		if err.Error() == "no response found" {
			auth.WriteError(w, http.StatusNotFound, "No response to remove")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to handle event response: "+err.Error())
		return
	}

	// Get updated events to return fresh data
	events, err := s.GroupRepo.GetEventsByGroupID(groupID, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get updated events: "+err.Error())
		return
	}

	auth.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"message": message,
		"events":  events,
	})
}

func (s *Server) HandleGetEventVoters(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	eventID := vars["eventId"]

	// Get current user from context (set by auth middleware)
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Get voter details for the event
	voterDetails, err := s.GroupRepo.GetEventVoterDetails(eventID, currentUser.ID)
	if err != nil {
		if err.Error() == "user is not a member of this group" {
			auth.WriteError(w, http.StatusForbidden, "Only group members can view event results")
			return
		}
		if err.Error() == "event not found" {
			auth.WriteError(w, http.StatusNotFound, "Event not found")
			return
		}
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get voter details: "+err.Error())
		return
	}

	auth.WriteJSON(w, http.StatusOK, voterDetails)
}
