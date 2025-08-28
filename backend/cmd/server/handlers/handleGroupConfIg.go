package handlers

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"social-network/internal/auth"
	"social-network/internal/groups"
	"social-network/pkg/websocket"

	"github.com/gorilla/mux"
)

// Group handlers
func (s *Server) HandleGetGroups(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Get groups visible to the current user based on following relationships and profile privacy
	groups, err := s.GroupRepo.GetVisibleGroups(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get groups")
		return
	}

	auth.WriteJSON(w, http.StatusOK, groups)
}

func (s *Server) HandleGetMyGroups(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	groups, err := s.GroupRepo.GetByUserID(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get groups")
		return
	}

	auth.WriteJSON(w, http.StatusOK, groups)
}

func (s *Server) HandleCreateGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	// Parse multipart form for avatar upload support
	err := r.ParseMultipartForm(10 << 20) // 10 MB limit
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Failed to parse form")
		return
	}

	name := r.FormValue("name")
	description := r.FormValue("description")

	if name == "" {
		auth.WriteError(w, http.StatusBadRequest, "Group name is required")
		return
	}

	// Check if group name already exists
	existingGroup, err := s.GroupRepo.GetByName(name)
	if err == nil && existingGroup != nil {
		auth.WriteError(w, http.StatusBadRequest, "A group with this name already exists")
		return
	}

	group := &groups.Group{
		Name:        name,
		Description: description,
		CreatorID:   currentUser.ID,
	}

	// Handle avatar upload if provided
	file, header, err := r.FormFile("avatar")
	if err == nil {
		defer file.Close()

		// Validate file type
		if !strings.HasPrefix(header.Header.Get("Content-Type"), "image/") {
			auth.WriteError(w, http.StatusBadRequest, "Avatar must be an image file")
			return
		}

		// Create group first to get ID
		if err := s.GroupRepo.Create(group); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to create group")
			return
		}

		// Generate unique filename
		ext := filepath.Ext(header.Filename)
		filename := fmt.Sprintf("%d%s", time.Now().UnixNano(), ext)

		// Ensure upload directory exists
		uploadDir := filepath.Join(".", "static", "uploads", "groups", group.ID)
		if err := os.MkdirAll(uploadDir, 0755); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to prepare upload directory")
			return
		}

		// Save file
		filePath := filepath.Join(uploadDir, filename)
		dst, err := os.Create(filePath)
		if err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to create avatar file")
			return
		}
		defer dst.Close()

		if _, err := io.Copy(dst, file); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to save avatar")
			return
		}

		// Update group with avatar path
		avatarPath := filepath.ToSlash(filepath.Join("/static", "uploads", "groups", group.ID, filename))
		if err := s.GroupRepo.UpdateGroupAvatar(group.ID, avatarPath); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to update group avatar")
			return
		}
		group.AvatarPath = &avatarPath
	} else {
		// No avatar provided, create group normally
		if err := s.GroupRepo.Create(group); err != nil {
			auth.WriteError(w, http.StatusInternalServerError, "Failed to create group")
			return
		}
	}

	auth.WriteJSON(w, http.StatusCreated, group)
}

func (s *Server) HandleGetGroup(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	groupID := vars["id"]

	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Group not found")
		return
	}

	// Check if current user is a member (if authenticated)
	currentUser := auth.GetUserFromContext(r)
	if currentUser != nil {
		log.Printf("[DEBUG] Checking membership for user %s in group %s", currentUser.ID, groupID)
		isMember, err := s.GroupRepo.IsMember(groupID, currentUser.ID)
		if err != nil {
			log.Printf("[DEBUG] Error checking membership: %v", err)
			// If there's an error checking membership, assume not a member
			isMember = false
		} else {
			log.Printf("[DEBUG] IsMember result: %v", isMember)
		}

		// Check for pending join request
		hasPendingRequest := false
		if !isMember && currentUser.ID != group.CreatorID {
			existingInvitation, err := s.GroupRepo.GetInvitationByUserAndGroup(currentUser.ID, groupID)
			if err == nil && existingInvitation != nil && existingInvitation.Status == "pending" {
				hasPendingRequest = true
			}
		}

		// Always add is_member property to response for authenticated users
		response := map[string]interface{}{
			"id":                  group.ID,
			"name":                group.Name,
			"description":         group.Description,
			"creator_id":          group.CreatorID,
			"avatar_path":         group.AvatarPath,
			"created_at":          group.CreatedAt,
			"creator":             group.Creator,
			"members":             group.Members,
			"member_count":        len(group.Members),
			"is_member":           isMember,
			"is_creator":          currentUser.ID == group.CreatorID,
			"has_pending_request": hasPendingRequest,
		}
		auth.WriteJSON(w, http.StatusOK, response)
		return
	}

	// Fallback for unauthenticated users
	auth.WriteJSON(w, http.StatusOK, group)
}

func (s *Server) HandleJoinGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Create join request as invitation
	invitation, err := s.GroupRepo.CreateJoinRequest(currentUser.ID, groupID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Get group details for notification
	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group details")
		return
	}

	// Send notification to group creator
	err = s.NotifRepo.CreateGroupJoinRequestNotification(
		group.CreatorID,
		groupID,
		group.Name,
		currentUser.FirstName+" "+currentUser.LastName,
	)
	if err != nil {
		log.Printf("Failed to create join request notification: %v", err)
	}

	// Send real-time notification via WebSocket
	notification := map[string]interface{}{
		"type": "join_request",
		"data": map[string]interface{}{
			"invitation_id": invitation.ID,
			"group_id":      groupID,
			"group_name":    group.Name,
			"requester":     currentUser.FirstName + " " + currentUser.LastName,
			"message":       currentUser.FirstName + " " + currentUser.LastName + " requested to join " + group.Name,
		},
	}
	notificationBytes, _ := json.Marshal(notification)
	s.WsHub.SendToUser(group.CreatorID, notificationBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"message":       "Join request sent!",
		"invitation_id": invitation.ID,
	})
}

func (s *Server) HandleCancelJoinRequest(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Get group details to find the creator
	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group details")
		return
	}

	// Cancel the join request
	err = s.GroupRepo.CancelJoinRequest(currentUser.ID, groupID)
	if err != nil {
		auth.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Delete the related notification for the group creator
	err = s.NotifRepo.DeleteByRelatedID(group.CreatorID, groupID, "group_join_request")
	if err != nil {
		log.Printf("Failed to delete join request notification: %v", err)
		// Don't fail the request if notification deletion fails
	}

	// Send real-time WebSocket notification to group creator about cancellation
	notification := map[string]interface{}{
		"type": "join_request_cancelled",
		"data": map[string]interface{}{
			"group_id":   group.ID,
			"group_name": group.Name,
			"requester":  currentUser.FirstName + " " + currentUser.LastName,
			"message":    currentUser.FirstName + " " + currentUser.LastName + " cancelled their request to join " + group.Name,
		},
	}
	notificationBytes, _ := json.Marshal(notification)
	s.WsHub.SendToUser(group.CreatorID, notificationBytes) // Send to group creator

	auth.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Join request cancelled!",
	})
}

func (s *Server) HandleLeaveGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Not authenticated")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	// Check if user is a member of the group
	isMember, err := s.GroupRepo.IsMember(groupID, currentUser.ID)
	if err != nil || !isMember {
		auth.WriteError(w, http.StatusBadRequest, "You are not a member of this group")
		return
	}

	// Get group details
	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group details")
		return
	}

	// Prevent group creator from leaving their own group
	if currentUser.ID == group.CreatorID {
		auth.WriteError(w, http.StatusForbidden, "Group creators cannot leave their own group")
		return
	}

	// Remove user from group
	log.Printf("[DEBUG] Removing user %s from group %s", currentUser.ID, groupID)
	err = s.GroupRepo.RemoveMember(groupID, currentUser.ID)
	if err != nil {
		log.Printf("[ERROR] Failed to remove user %s from group %s: %v", currentUser.ID, groupID, err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to leave group")
		return
	}
	log.Printf("[DEBUG] Successfully removed user %s from group %s", currentUser.ID, groupID)

	// Clean up any invitation records for this user and group to prevent unique constraint violations
	log.Printf("[DEBUG] Cleaning up invitations for user %s in group %s", currentUser.ID, groupID)
	err = s.GroupRepo.CleanupUserInvitations(currentUser.ID, groupID)
	if err != nil {
		// Log the error but don't fail the leave operation since the user is already removed from members
		log.Printf("[ERROR] Failed to cleanup invitations for user %s in group %s: %v", currentUser.ID, groupID, err)
	} else {
		log.Printf("[DEBUG] Successfully cleaned up invitations for user %s in group %s", currentUser.ID, groupID)
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Successfully left the group",
	})
}

func (s *Server) HandleInviteToGroup(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	vars := mux.Vars(r)
	groupID := vars["id"]

	var req struct {
		UserID string `json:"user_id"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		auth.WriteError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.UserID == "" {
		auth.WriteError(w, http.StatusBadRequest, "User ID is required")
		return
	}

	// Check if the current user is a member of the group (and has permission to invite)
	isMember, err := s.GroupRepo.IsMember(groupID, currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to check group membership")
		return
	}

	if !isMember {
		auth.WriteError(w, http.StatusForbidden, "You must be a member of the group to invite others")
		return
	}

	// Check if the user is already a member
	isAlreadyMember, err := s.GroupRepo.IsMember(groupID, req.UserID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to check user membership")
		return
	}

	if isAlreadyMember {
		auth.WriteError(w, http.StatusBadRequest, "User is already a member of this group")
		return
	}

	// Check if there's already a pending invitation
	existingInvite, err := s.GroupRepo.GetPendingInvitation(groupID, req.UserID)
	if err == nil && existingInvite != nil {
		auth.WriteError(w, http.StatusBadRequest, "User already has a pending invitation to this group")
		return
	}

	// Create the invitation
	invitation := &groups.GroupInvitation{
		GroupID:   groupID,
		InviterID: currentUser.ID,
		InviteeID: req.UserID,
		Status:    "pending",
	}

	if err := s.GroupRepo.CreateInvitation(invitation); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to create invitation")
		return
	}

	// Get group info for notification
	group, err := s.GroupRepo.GetByID(groupID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group info")
		return
	}

	// Create notification
	if err := s.NotifRepo.CreateGroupInvitationNotification(req.UserID, groupID, group.Name, currentUser.FirstName+" "+currentUser.LastName); err != nil {
		log.Printf("Failed to create invitation notification: %v", err)
	}

	// Send WebSocket notification
	notification := websocket.Message{
		Type: "group_invite",
		Data: map[string]interface{}{
			"group_id":   groupID,
			"group_name": group.Name,
			"inviter":    currentUser.FirstName + " " + currentUser.LastName,
			"message":    currentUser.FirstName + " " + currentUser.LastName + " invited you to join " + group.Name,
		},
	}
	notificationBytes, _ := json.Marshal(notification)
	s.WsHub.SendToUser(req.UserID, notificationBytes)

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Invitation sent successfully"})
}

func (s *Server) HandleGetUserInvitations(w http.ResponseWriter, r *http.Request) {
	log.Println("[DEBUG] handleGetUserInvitations called")
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Println("[DEBUG] No user in context - unauthorized")
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	log.Printf("[DEBUG] Getting invitations for user: %s", currentUser.ID)
	invitations, err := s.GroupRepo.GetInvitationsByUserID(currentUser.ID)
	if err != nil {
		log.Printf("[DEBUG] Error getting invitations: %v", err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get invitations")
		return
	}

	log.Printf("[DEBUG] Returning %d invitations", len(invitations))
	auth.WriteJSON(w, http.StatusOK, invitations)
}

func (s *Server) HandleGetUserSentInvitations(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	invitations, err := s.GroupRepo.GetSentInvitationsByUserID(currentUser.ID)
	if err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get sent invitations")
		return
	}

	auth.WriteJSON(w, http.StatusOK, invitations)
}

func (s *Server) HandleAcceptInvitation(w http.ResponseWriter, r *http.Request) {
	log.Printf("handleAcceptInvitation called")

	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		log.Printf("No authenticated user found")
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}
	log.Printf("Authenticated user: %s", currentUser.ID)

	vars := mux.Vars(r)
	invitationID := vars["id"]
	log.Printf("Processing invitation ID: %s", invitationID)

	// Get invitation details to determine if it's a join request or regular invitation
	invitation, err := s.GroupRepo.GetInvitationByID(invitationID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Invitation not found")
		return
	}

	// Get group info to determine if current user is the group creator
	group, err := s.GroupRepo.GetByID(invitation.GroupID)
	if err != nil {
		log.Printf("Error getting group: %v", err)
		auth.WriteError(w, http.StatusInternalServerError, "Failed to get group information")
		return
	}

	// For join requests: inviter wants to join, invitee (current user) is the group creator
	// For regular invitations: inviter invites, invitee (current user) accepts
	if invitation.InviteeID == currentUser.ID && group.CreatorID == currentUser.ID {
		// This is a join request - current user is group creator accepting someone's request to join
		log.Printf("Calling AcceptInvitationAsCreator for join request")
		if err := s.GroupRepo.AcceptInvitationAsCreator(invitationID, currentUser.ID); err != nil {
			log.Printf("Error in AcceptInvitationAsCreator: %v", err)
			auth.WriteError(w, http.StatusInternalServerError, "Failed to accept invitation")
			return
		}
		log.Printf("AcceptInvitationAsCreator completed successfully")

		// Send notification to the user who requested to join
		if invitation.InviterID != currentUser.ID {
			// This is a join request - notify the requester that they were accepted
			group, _ := s.GroupRepo.GetByID(invitation.GroupID)
			requester, _ := s.UserRepo.GetByID(invitation.InviterID)

			// Send database notification to requester
			err = s.NotifRepo.CreateGroupJoinRequestNotification(
				invitation.InviterID,
				invitation.GroupID,
				group.Name,
				"Your request to join "+group.Name+" was accepted!",
			)
			if err != nil {
				log.Printf("Failed to create acceptance notification: %v", err)
			}

			// Send real-time WebSocket notification to requester
			requesterNotification := map[string]interface{}{
				"type": "join_request_accepted",
				"data": map[string]interface{}{
					"group_id":   group.ID,
					"group_name": group.Name,
					"message":    "Your request to join " + group.Name + " was accepted!",
				},
			}
			requesterNotificationBytes, _ := json.Marshal(requesterNotification)
			s.WsHub.SendToUser(invitation.InviterID, requesterNotificationBytes) // Send to requester

			// Send real-time WebSocket notification to group creator
			creatorNotification := map[string]interface{}{
				"type": "member_joined",
				"data": map[string]interface{}{
					"group_id":   group.ID,
					"group_name": group.Name,
					"member":     requester.FirstName + " " + requester.LastName,
					"message":    requester.FirstName + " " + requester.LastName + " is now a member of " + group.Name,
				},
			}
			creatorNotificationBytes, _ := json.Marshal(creatorNotification)
			s.WsHub.SendToUser(currentUser.ID, creatorNotificationBytes) // Send to group creator
		}
	} else if invitation.InviteeID == currentUser.ID {
		// This is a regular invitation where current user is accepting (not group creator)
		log.Printf("Calling AcceptInvitation for regular invitation")
		if err := s.GroupRepo.AcceptInvitation(invitationID, currentUser.ID); err != nil {
			log.Printf("Error in AcceptInvitation: %v", err)
			auth.WriteError(w, http.StatusInternalServerError, "Failed to accept invitation")
			return
		}
		log.Printf("AcceptInvitation completed successfully")

		// Send notification to the admin (inviter) that their invitation was accepted
		group, _ := s.GroupRepo.GetByID(invitation.GroupID)
		invitee, _ := s.UserRepo.GetByID(currentUser.ID)

		// Send database notification to inviter
		err = s.NotifRepo.CreateGroupInvitationNotification(
			invitation.InviterID,
			invitation.GroupID,
			group.Name,
			fmt.Sprintf("%s %s accepted your invitation to join %s", 
				invitee.FirstName, invitee.LastName, group.Name),
		)
		if err != nil {
			log.Printf("Failed to create acceptance notification: %v", err)
		}

		// Send real-time WebSocket notification to inviter
		notification := map[string]interface{}{
			"type": "group_invite_accepted",
			"data": map[string]interface{}{
				"group_id":   group.ID,
				"group_name": group.Name,
				"user_id":    currentUser.ID,
				"user_name":  fmt.Sprintf("%s %s", invitee.FirstName, invitee.LastName),
				"message":    fmt.Sprintf("%s %s accepted your invitation to join %s", 
					invitee.FirstName, invitee.LastName, group.Name),
			},
		}
		notificationBytes, _ := json.Marshal(notification)
		s.WsHub.SendToUser(invitation.InviterID, notificationBytes) // Send to inviter (admin)
	} else {
		log.Printf("Invalid invitation: current user (%s) is not the invitee (%s)", currentUser.ID, invitation.InviteeID)
		auth.WriteError(w, http.StatusForbidden, "You are not authorized to accept this invitation")
		return
	}

	log.Printf("Invitation acceptance completed successfully")
	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Invitation accepted successfully"})
}

func (s *Server) HandleRejectInvitation(w http.ResponseWriter, r *http.Request) {
	currentUser := auth.GetUserFromContext(r)
	if currentUser == nil {
		auth.WriteError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	vars := mux.Vars(r)
	invitationID := vars["id"]

	// Get invitation details to determine if it's a join request or regular invitation
	invitation, err := s.GroupRepo.GetInvitationByID(invitationID)
	if err != nil {
		auth.WriteError(w, http.StatusNotFound, "Invitation not found")
		return
	}

	// Decline the invitation
	if err := s.GroupRepo.DeclineInvitation(invitationID, currentUser.ID); err != nil {
		auth.WriteError(w, http.StatusInternalServerError, "Failed to reject invitation")
		return
	}

	// Send rejection notification
	group, _ := s.GroupRepo.GetByID(invitation.GroupID)

	if invitation.InviteeID == currentUser.ID && invitation.InviterID != currentUser.ID {
		// This is a join request being rejected by the group creator

		// Send database notification to requester
		err = s.NotifRepo.CreateGroupJoinRequestNotification(
			invitation.InviterID,
			invitation.GroupID,
			group.Name,
			"Your request to join "+group.Name+" was rejected",
		)
		if err != nil {
			log.Printf("Failed to create rejection notification: %v", err)
		}

		// Send real-time WebSocket notification to requester
		notification := map[string]interface{}{
			"type": "join_request_rejected",
			"data": map[string]interface{}{
				"group_id":   group.ID,
				"group_name": group.Name,
				"message":    "Your request to join " + group.Name + " was rejected",
			},
		}
		notificationBytes, _ := json.Marshal(notification)
		s.WsHub.SendToUser(invitation.InviterID, notificationBytes) // Send to requester
	} else if invitation.InviterID != currentUser.ID {
		// This is a regular invitation being rejected by the invitee
		// Send notification to the inviter (admin)
		invitee, _ := s.UserRepo.GetByID(currentUser.ID)

		// Send database notification to inviter
		err = s.NotifRepo.CreateGroupInvitationNotification(
			invitation.InviterID,
			invitation.GroupID,
			group.Name,
			fmt.Sprintf("%s %s declined your invitation to join %s",
				invitee.FirstName, invitee.LastName, group.Name),
		)
		if err != nil {
			log.Printf("Failed to create rejection notification: %v", err)
		}

		// Send real-time WebSocket notification to inviter
		notification := map[string]interface{}{
			"type": "group_invite_declined",
			"data": map[string]interface{}{
				"group_id":   group.ID,
				"group_name": group.Name,
				"user_id":    currentUser.ID,
				"user_name":  fmt.Sprintf("%s %s", invitee.FirstName, invitee.LastName),
				"message":    fmt.Sprintf("%s %s declined your invitation to join %s",
					invitee.FirstName, invitee.LastName, group.Name),
			},
		}
		notificationBytes, _ := json.Marshal(notification)
		s.WsHub.SendToUser(invitation.InviterID, notificationBytes) // Send to inviter (admin)
	}

	auth.WriteJSON(w, http.StatusOK, map[string]string{"message": "Invitation rejected successfully"})
}
