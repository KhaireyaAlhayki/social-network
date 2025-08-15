package groups

import (
	"log"
	"time"
)

// AcceptInvitationAsCreator accepts an invitation/join request as the group creator
// This adds the inviter (person who requested to join) as a member
func (r *Repository) AcceptInvitationAsCreator(invitationID, creatorID string) error {
	log.Printf("AcceptInvitationAsCreator called with invitationID: %s, creatorID: %s", invitationID, creatorID)
	
	// Get the invitation details
	invitation, err := r.GetInvitationByID(invitationID)
	if err != nil {
		log.Printf("Error getting invitation by ID: %v", err)
		return err
	}
	log.Printf("Found invitation: %+v", invitation)

	// Verify that the current user is the invitee (group creator)
	if invitation.InviteeID != creatorID {
		log.Printf("Authorization failed: invitation.InviteeID (%s) != creatorID (%s)", invitation.InviteeID, creatorID)
		return &GroupError{Message: "You are not authorized to accept this invitation"}
	}
	log.Printf("Authorization successful")

	// Update the invitation status to accepted
	query := `
		UPDATE group_invitations 
		SET status = 'accepted' 
		WHERE id = ? AND status = 'pending'
	`

	result, err := r.db.Exec(query, invitationID)
	if err != nil {
		log.Printf("Error updating invitation status: %v", err)
		return err
	}
	log.Printf("Invitation status updated successfully")

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		log.Printf("No rows affected when updating invitation status")
		return &GroupError{Message: "Invitation not found or already processed"}
	}
	log.Printf("Rows affected: %d", rowsAffected)

	// Add the inviter (person who requested to join) as a member
	member := &Member{
		GroupID:   invitation.GroupID,
		UserID:    invitation.InviterID, // The person who requested to join
		Status:    "accepted",
		CreatedAt: time.Now(),
	}
	log.Printf("Adding member: %+v", member)

	err = r.AddMember(member)
	if err != nil {
		log.Printf("Error adding member: %v", err)
		return err
	}
	log.Printf("Member added successfully")
	return nil
}
